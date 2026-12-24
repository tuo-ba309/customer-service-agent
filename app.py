# -*- coding: utf-8 -*-
r"""电商售后智能客服 FastAPI 接口。

启动：
    conda activate deepseek
    cd /d "D:\vs code-practice\customer-service-agent"
    uvicorn app:app --host 127.0.0.1 --port 8000

接口：
    POST /api/chat  {"message": "...", "session_id": "可选", "user_id": "可选"}
    GET  /api/health
    GET  /          web/index.html 静态页面
"""
import threading
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from langchain_core.messages import HumanMessage
from pydantic import BaseModel

import agent

BASE_DIR = agent.BASE_DIR
WEB_DIR = BASE_DIR / "web"

app = FastAPI(title="电商售后智能客服", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_graph = None
_graph_lock = threading.Lock()


def _get_graph():
    """懒加载 LangGraph 客服图（首次请求时构建，复用同一实例）。"""
    global _graph
    if _graph is None:
        with _graph_lock:
            if _graph is None:
                _graph = agent.build_graph()
    return _graph


class ChatRequest(BaseModel):
    message: str
    session_id: str | None = None
    user_id: str | None = None


class ChatResponse(BaseModel):
    reply: str
    session_id: str


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
def chat(payload: ChatRequest):
    message = (payload.message or "").strip()
    if not message:
        raise HTTPException(status_code=400, detail="message 不能为空")

    session_id = (payload.session_id or "").strip() or uuid.uuid4().hex
    user_id = (payload.user_id or "").strip()

    if user_id:
        facts = agent._extract_profile_facts(message)
        if facts:
            agent._save_user_profile(user_id, facts)
        profile = agent._profile_text(agent._load_user_profile(user_id))
    else:
        profile = ""

    oid = agent._extract_order_id(message)
    payload_text = message if not oid else f"（系统识别到订单号：{oid}）\n{message}"

    try:
        config = {"configurable": {"thread_id": session_id}}
        out = _get_graph().invoke(
            {"messages": [HumanMessage(content=payload_text)], "profile": profile},
            config,
        )
        msgs = out.get("messages", [])
        reply = out.get("reply") or (agent._text_of(msgs[-1]) if msgs else "")
        reply = agent._polish_reply(reply)
    except Exception:
        reply = "亲，系统暂时出了点问题呢，请您稍后再试哈。"

    if not reply:
        reply = "亲，这边暂时没处理好呢，请您再说一遍可以吗？"
    return ChatResponse(reply=reply, session_id=session_id)


# 放在 API 路由之后：根路径托管 web/ 下的静态页面和 ui 资源
app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="web")
