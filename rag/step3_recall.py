# -*- coding: utf-8 -*-
"""RAG 第 3 步：召回 —— 用向量相似度从知识库召回候选片段，查不到时关键词兜底。"""
import re
from pathlib import Path
from typing import List

from .step2_index import embed_chunk, get_vectorstore

KNOWLEDGE_DIR = Path(__file__).resolve().parent / "knowledge"
CHROMA_DIR = Path(__file__).resolve().parent / "chroma_policy"


def faq_search(knowledge_dir: Path, query: str, k: int = 3) -> List[str]:
    """关键词兜底检索：按中文单字/二元组和英文词的重合度打分。"""
    q = (query or "").strip()
    if not q:
        return []
    tokens: set[str] = set(re.findall(r"[a-z0-9]+", q.lower()))
    zh = "".join(re.findall(r"[\u4e00-\u9fff]", q))
    tokens.update(zh)
    tokens.update(zh[i:i + 2] for i in range(len(zh) - 1))
    tokens.discard("")
    if not tokens:
        return []
    scored: list[tuple[int, str]] = []
    for p in sorted(knowledge_dir.rglob("*.md")):
        text = p.read_text(encoding="utf-8").strip()
        if not text:
            continue
        for block in re.split(r"\n(?=## )", text):
            b = block.strip()
            if not b:
                continue
            low = b.lower()
            score = sum(1 for t in tokens if t in low)
            if score > 0:
                scored.append((score, f"[{p.name}] {b[:500]}"))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [s for _, s in scored[:k]]


def retrieve(
    query: str,
    top_k: int = 3,
    threshold: float | None = None,
    collection=None,
) -> List[str]:
    """向量检索知识库片段；向量库不可用或没有命中时走关键词兜底。"""
    q = (query or "").strip()
    if not q:
        return []
    try:
        if collection is None:
            store = get_vectorstore(KNOWLEDGE_DIR, CHROMA_DIR)
            collection = getattr(store, "_collection", None) if store is not None else None
        if collection is not None:
            query_embedding = embed_chunk(q)
            results = collection.query(
                query_embeddings=[query_embedding],
                n_results=top_k,
                include=["documents", "metadatas", "distances"],
            )
            docs = (results.get("documents") or [[]])[0]
            metadatas = (results.get("metadatas") or [[]])[0]
            distances = (results.get("distances") or [[]])[0]
            if threshold is not None and distances:
                kept = [
                    (d, m)
                    for d, m, dist in zip(docs, metadatas, distances)
                    if (1.0 - dist) >= threshold
                ]
            else:
                kept = list(zip(docs, metadatas))
            hits: List[str] = []
            for doc, meta in kept:
                source = meta.get("source", "政策文档") if isinstance(meta, dict) else "政策文档"
                hits.append(f"[{source}] {str(doc).strip()[:500]}")
            if hits:
                return hits
    except Exception:
        pass
    return faq_search(KNOWLEDGE_DIR, q, top_k)


if __name__ == "__main__":
    query = "智能手表 S3 保修多久？"
    retrieved_chunks = retrieve(query, 5)
    for i, chunk in enumerate(retrieved_chunks):
        print(f"[{i}] {chunk}\n")
