# -*- coding: utf-8 -*-
"""RAG 第 2 步：索引 —— 从 ModelScope 加载中文向量模型，把分片向量化并存入 Chroma。"""
from pathlib import Path

from langchain_chroma import Chroma
from langchain_core.embeddings import Embeddings

from .step1_split_documents import load_documents, split_documents

RAG_DIR = Path(__file__).resolve().parent
MODEL_CACHE_DIR = RAG_DIR / "models"
CHROMA_DIR = RAG_DIR / "chroma_policy"
EMBEDDING_MODEL_NAME = "AI-ModelScope/gte-small-zh"
COLLECTION_NAME = "policy"
_embedder = None


def load_embedding_model(
    model_name: str = EMBEDDING_MODEL_NAME,
    cache_dir: str | Path = MODEL_CACHE_DIR,
):
    """从 ModelScope 下载并加载中文向量模型（首次调用会下载模型）。"""
    try:
        from modelscope import snapshot_download
        from sentence_transformers import SentenceTransformer
    except ImportError as exc:
        raise RuntimeError(
            "缺少向量模型依赖，请先在当前环境执行：pip install modelscope sentence-transformers"
        ) from exc

    model_dir = snapshot_download(
        model_name,
        revision="master",
        cache_dir=str(cache_dir),
    )
    return SentenceTransformer(model_dir)


class SentenceTransformerEmbeddings(Embeddings):
    """使用 SentenceTransformer 中文向量模型做向量化。"""

    def __init__(
        self,
        model=None,
        model_name: str = EMBEDDING_MODEL_NAME,
        cache_dir: str | Path = MODEL_CACHE_DIR,
    ) -> None:
        self._model = model or load_embedding_model(model_name, cache_dir)

    def _encode(self, texts: list[str]) -> list[list[float]]:
        vectors = self._model.encode(texts, normalize_embeddings=True)
        result: list[list[float]] = []
        for v in vectors:
            result.append(v.tolist() if hasattr(v, "tolist") else [float(x) for x in v])
        return result

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._encode(texts)

    def embed_query(self, text: str) -> list[float]:
        return self._encode([text])[0]


def _get_embedder() -> SentenceTransformerEmbeddings:
    """懒加载并复用同一个向量模型，避免重复下载/加载。"""
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformerEmbeddings()
    return _embedder


def embed_chunk(chunk: str) -> list[float]:
    """把单个文本片段转向量。"""
    return _get_embedder().embed_query(chunk)


def embed_chunks(chunks: list[str]) -> list[list[float]]:
    """批量把每个片段转向量。"""
    return _get_embedder().embed_documents(chunks)


def save_embeddings(
    chunks: list[str],
    embeddings: list[list[float]],
    metadatas: list[dict] | None = None,
    chroma_dir: Path = CHROMA_DIR,
    collection_name: str = COLLECTION_NAME,
) -> None:
    """把片段和向量持久化到 rag/chroma_policy 的 Chroma 集合中（重复运行会覆盖同 id 记录）。"""
    import chromadb

    client = chromadb.PersistentClient(path=str(chroma_dir))
    collection = client.get_or_create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"},
    )
    ids = [str(i) for i in range(len(chunks))]
    payload = {"documents": chunks, "embeddings": embeddings, "ids": ids}
    if metadatas:
        payload["metadatas"] = metadatas[: len(chunks)]
    collection.upsert(**payload)


_vectorstore = None


def get_vectorstore(knowledge_dir: Path, chroma_dir: Path):
    """加载或构建 chroma_dir 向量库；知识库为空或向量模型不可用时返回 None。"""
    global _vectorstore
    if _vectorstore is not None:
        return _vectorstore
    docs = load_documents(knowledge_dir)
    if not docs:
        return None

    try:
        embeddings = _get_embedder()
        if chroma_dir.exists() and any(chroma_dir.iterdir()):
            _vectorstore = Chroma(
                collection_name="policy",
                embedding_function=embeddings,
                persist_directory=str(chroma_dir),
                collection_metadata={"hnsw:space": "cosine"},
            )
            return _vectorstore
        chunks = split_documents(docs)
        if not chunks:
            return None
        _vectorstore = Chroma.from_documents(
            chunks,
            embeddings,
            collection_name="policy",
            persist_directory=str(chroma_dir),
            collection_metadata={"hnsw:space": "cosine"},
        )
        return _vectorstore
    except Exception:
        _vectorstore = None
        return None


if __name__ == "__main__":
    from .step1_split_documents import split_knowledge_base

    items = split_knowledge_base()
    chunks = [item["content"] for item in items]
    metadatas = [{"source": item["source"]} for item in items]
    print("知识库切片数量:", len(chunks))

    embeddings = embed_chunks(chunks)
    print("向量数量:", len(embeddings))
    if embeddings:
        print("第一段向量长度:", len(embeddings[0]))

    save_embeddings(chunks, embeddings, metadatas)
    print("已入库:", len(chunks), "段")
