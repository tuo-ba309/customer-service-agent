# -*- coding: utf-8 -*-
"""RAG 第 1 步：分片 —— 加载知识库文档并按标题/段落切成适合检索的片段。"""
import re
from pathlib import Path

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

KNOWLEDGE_DIR = Path(__file__).resolve().parent / "knowledge"


def load_documents(knowledge_dir: Path = KNOWLEDGE_DIR) -> list[Document]:
    """递归加载 knowledge_dir 下的 *.md 文件，空文件跳过。"""
    docs: list[Document] = []
    if knowledge_dir.exists():
        for p in sorted(knowledge_dir.rglob("*.md")):
            text = p.read_text(encoding="utf-8").strip()
            if text:
                docs.append(Document(page_content=text, metadata={"source": p.name}))
    return docs


def split_into_chunks(doc_file: str | Path) -> list[str]:
    """读取单个 Markdown 文档，按二级标题（## ）切分成文本片段；一级标题并入首个片段。"""
    content = Path(doc_file).read_text(encoding="utf-8").strip()
    if not content:
        return []
    blocks = [block.strip() for block in re.split(r"\n(?=## )", content) if block.strip()]
    if len(blocks) > 1 and blocks[0].startswith("# ") and "\n" not in blocks[0]:
        blocks = [blocks[0] + "\n\n" + blocks[1]] + blocks[2:]
    return blocks


def split_knowledge_base(knowledge_dir: Path = KNOWLEDGE_DIR) -> list[dict]:
    """遍历知识库 products/、platform/ 下全部 .md 文档，返回带来源的片段列表。"""
    chunks: list[dict] = []
    for doc_file in sorted(knowledge_dir.rglob("*.md")):
        for idx, chunk in enumerate(split_into_chunks(doc_file)):
            chunks.append(
                {
                    "source": doc_file.name,
                    "path": doc_file,
                    "index": idx,
                    "content": chunk,
                }
            )
    return chunks


def split_documents(docs: list[Document]) -> list[Document]:
    """按标题/段落/句子切块，块大小 400、重叠 60。"""
    if not docs:
        return []
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=400,
        chunk_overlap=60,
        separators=["\n## ", "\n\n", "\n", "。", "；", " "],
    )
    return splitter.split_documents(docs)


if __name__ == "__main__":
    all_chunks = split_knowledge_base()
    print(f"共切出 {len(all_chunks)} 个片段：\n")
    for i, item in enumerate(all_chunks):
        print(f"[{i}] ({item['source']}) {item['content']}\n")
