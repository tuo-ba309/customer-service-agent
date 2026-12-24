# -*- coding: utf-8 -*-
"""RAG 第 4 步：重排 —— 用 bge-reranker-v2-m3 对召回的候选片段重新排序。"""
import re
from pathlib import Path
from typing import List

RAG_DIR = Path(__file__).resolve().parent
MODEL_CACHE_DIR = RAG_DIR / "models"
RERANKER_MODEL_NAME = "BAAI/bge-reranker-v2-m3"
_reranker = None


def _get_reranker():
    """懒加载 CrossEncoder 重排模型，首次调用时用 ModelScope 下载到 rag/models。"""
    global _reranker
    if _reranker is None:
        import torch
        from modelscope import snapshot_download
        from sentence_transformers import CrossEncoder

        reranker_dir = snapshot_download(
            RERANKER_MODEL_NAME,
            cache_dir=str(MODEL_CACHE_DIR),
        )
        _reranker = CrossEncoder(
            reranker_dir,
            device="cuda" if torch.cuda.is_available() else "cpu",
        )
    return _reranker


def _tokens(text: str) -> set[str]:
    t = (text or "").lower()
    tokens: set[str] = set(re.findall(r"[a-z0-9]+", t))
    zh = "".join(re.findall(r"[\u4e00-\u9fff]", t))
    tokens.update(zh)
    tokens.update(zh[i:i + 2] for i in range(len(zh) - 1))
    tokens.discard("")
    return tokens


def _fallback_rerank(query: str, retrieved_chunks: List[str], top_k: int) -> List[str]:
    """重排模型不可用时退回关键词重合度重排，避免整条 RAG 链路失败。"""
    q_tokens = _tokens(query)
    if not q_tokens:
        return retrieved_chunks[:top_k]
    scored = []
    for idx, chunk in enumerate(retrieved_chunks):
        overlap = len(q_tokens & _tokens(chunk))
        scored.append((overlap, -idx, chunk))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return [chunk for _, _, chunk in scored[:top_k]]


def rerank(query: str, retrieved_chunks: List[str], top_k: int = 3) -> List[str]:
    """用 CrossEncoder（bge-reranker-v2-m3）对召回片段重新打分排序，返回前 top_k 条。"""
    if not retrieved_chunks:
        return []
    try:
        pairs = [(query, chunk) for chunk in retrieved_chunks]
        scores = _get_reranker().predict(pairs)
        scored = [(chunk, float(score)) for chunk, score in zip(retrieved_chunks, scores)]
        scored.sort(key=lambda pair: pair[1], reverse=True)
        return [chunk for chunk, _ in scored][:top_k]
    except Exception:
        return _fallback_rerank(query, retrieved_chunks, top_k)


if __name__ == "__main__":
    from .step3_recall import retrieve

    query = "智能手表 S3 保修多久？"
    retrieved_chunks = retrieve(query, 5)
    reranked_chunks = rerank(query, retrieved_chunks, 3)

    for i, chunk in enumerate(reranked_chunks):
        print(f"[{i}] {chunk}\n")
