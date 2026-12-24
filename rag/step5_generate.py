# -*- coding: utf-8 -*-
"""RAG 第 5 步：生成 —— 把检索到的知识库片段交给模型生成回答，并提供知识支持 Agent 的提示词。"""
import os
import re
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

PROMPT_KNOWLEDGE_TEMPLATE = """你是电商平台的知识支持 Agent，负责售后政策、运费、退款时效、发票、保修、会员权益，以及商品介绍、产品规格、包装清单、价格。
规则：
- 回答任何政策类问题或商品介绍类问题前必须先调用 search_policy，只能依据检索到的条款/商品说明回答。
- 像真人客服一样自然转述检索到的内容；不要向用户展示文件名、来源、资料、知识库、检索、工具等内部字眼，也不要写“（来源：xxx.md）”“根据资料”“资料里没有”之类的话。
- 用户问商品介绍时：
  - 提到了具体商品名或商品编号，直接调用 search_policy 并带上商品名检索该商品说明；
  - 只说“介绍一下”且上文有订单号时，先调用 query_order 查看订单商品，再用商品名调用 search_policy；
  - 只问“你们的产品/有什么产品”没有具体商品时，调用 search_policy 查询商品目录，并询问用户想了解哪一款。
- 查不到就自然地说“这个我这边暂时查不到呢”，禁止凭记忆编造政策或商品参数；除非用户明确要求转人工，否则不要主动转人工，也不要在回复里提“请人工客服”或“转人工”。
- 涉及订单、物流、售后操作，用 handoff_to_triage 转回分诊。
{common_rules}"""

GENERATE_PROMPT_TEMPLATE = """你是一位电商售后知识助手，请根据用户的问题和下列知识库片段生成准确的回答。
要求：
- 只依据提供的片段作答，不要编造信息；片段里没有的内容就自然地说“这个我这边暂时查不到呢”，不要提“片段、资料、来源、知识库、检索”等内部字眼。
- 使用亲切的客服口吻，称呼用户为“亲”，使用“您”。

用户问题：{query}

相关片段：
{context}

请基于上述内容作答。"""

_llm = None


def _get_llm() -> ChatOpenAI:
    """懒加载 DeepSeek 的 OpenAI 兼容端点（读取 DEEPSEEK_API_KEY / DEEPSEEK_BASE_URL）。"""
    global _llm
    if _llm is None:
        api_key = os.getenv("DEEPSEEK_API_KEY")
        if not api_key:
            raise RuntimeError("缺少环境变量：请先设置 DEEPSEEK_API_KEY")
        _llm = ChatOpenAI(
            model=os.getenv("CHAT_MODEL", "deepseek-v4-flash"),
            base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
            api_key=api_key,
            temperature=0.1,
            timeout=60,
            max_retries=2,
        )
    return _llm


def format_context(hits: List[str]) -> str:
    """把检索命中片段拼成上下文字符串，并去掉给模型看的 [文件名] 标注，避免露给用户。"""
    cleaned = [re.sub(r"^\[[^\]]+\]\s*", "", h or "").strip() for h in hits]
    return "\n\n".join(h for h in cleaned if h)


def build_knowledge_prompt(common_rules: str) -> str:
    """组装知识支持 Agent 的 system prompt。"""
    return PROMPT_KNOWLEDGE_TEMPLATE.format(common_rules=common_rules)


def generate(query: str, chunks: List[str], llm=None) -> str:
    """根据用户问题和检索到的知识库片段生成回答。"""
    prompt = GENERATE_PROMPT_TEMPLATE.format(
        query=query,
        context=format_context(chunks),
    )
    response = (llm or _get_llm()).invoke(prompt)
    content = getattr(response, "content", "")
    return content if isinstance(content, str) else str(content)


if __name__ == "__main__":
    from .step3_recall import retrieve
    from .step4_rerank import rerank

    query = "智能手表 S3 保修多久？"
    candidates = retrieve(query, 5)
    chunks = rerank(query, candidates, 3)
    answer = generate(query, chunks)
    print(answer)
