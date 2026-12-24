# 电商售后智能客服 Agent

基于 LangChain 1.x + LangGraph 的电商售后智能客服：多 Agent 分诊、RAG 知识库（政策 + 商品说明）、真实订单/物流查询、工单与转人工、SQLite 会话记忆、FastAPI 接口和网页客服界面。

## 功能特性

- **多 Agent 分诊**：`triage` 分诊 → `order` / `logistics` / `aftersales` / `knowledge` / `human`，专业 Agent 间可 handoff
- **真实数据工具**：`query_order` 查订单、`query_logistics` 查物流、`create_ticket` 建工单、`search_policy` 检索知识库
- **RAG 五步**：分片 → 索引 → 召回 → 重排 → 生成，支持政策、保修、商品介绍等问答
- **会话记忆**：`SqliteSaver` 按 `thread_id` 持久化对话；支持跨会话用户档案（姓名/偏好/地址）
- **拟人客服风格**：统一“亲 / 您 / 语气词”口吻；情绪场景先安抚并追问原因；不主动乱转人工
- **护栏**：跑题拦截、内部信息拒答、不编造订单号/金额/时效
- **接口与页面**：FastAPI `/api/chat` + `web/index.html` 在线客服界面

## 快速开始

1. 安装依赖（Python 3.11+）：
   ```powershell
   pip install -r requirements.txt
   ```
2. 配置环境变量（项目根目录 `.env`）：
   ```dotenv
   DEEPSEEK_API_KEY=你的密钥
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   CHAT_MODEL=deepseek-v4-flash
   ```
3. 构建 RAG 向量索引（首次会自动下载 `AI-ModelScope/gte-small-zh` 到 `rag/models/`）：
   ```powershell
   python -m rag.step2_index
   ```
   重排第一次使用时会自动下载 `BAAI/bge-reranker-v2-m3`；模型不可用时会自动回退。
4. 命令行启动客服 Agent：
   ```powershell
   python agent.py
   ```
5. 启动 FastAPI + 网页客服：
   ```powershell
   python -m uvicorn app:app --host 127.0.0.1 --port 8000
   ```
   浏览器打开 `http://127.0.0.1:8000/`，接口文档 `http://127.0.0.1:8000/docs`。
6. 不用启动后端也能体验网页：直接双击 `web/open_page.bat`（用 Edge 打开 `web/index.html`），页面会自动切换“离线体验”模式，常见订单/物流/保修/退换货/商品介绍由前端 `web/ui/offline_agent.js` 本地回答；后端启动后则自动走 `/api/chat`。
7. 运行测试：
6. 运行测试：
   ```powershell
   python -m unittest discover -s tests -v
   ```

## 目录结构

```
customer-service-agent/
├─ agent.py                       # 主 Agent：分诊、工具、护栏、记忆、CLI
├─ app.py                         # FastAPI 接口 + 静态页面托管
├─ requirements.txt
├─ README.md
├─ CLAUDE.md
├─ data/
│  ├─ orders.json                 # 订单数据
│  ├─ logistics.json              # 物流数据
│  └─ memory.sqlite / tickets.sqlite（运行期生成）
├─ rag/
│  ├─ step1_split_documents.py    # RAG 1 分片
│  ├─ step2_index.py              # RAG 2 索引
│  ├─ step3_recall.py             # RAG 3 召回
│  ├─ step4_rerank.py             # RAG 4 重排
│  ├─ step5_generate.py           # RAG 5 生成
│  ├─ knowledge/products/*.md     # 商品说明
│  ├─ knowledge/platform/*.md     # 平台政策与手册
│  ├─ models/                     # 模型缓存（不入 Git）
│  └─ chroma_policy/              # Chroma 向量库（不入 Git）
├─ web/
│  ├─ index.html                  # 在线客服页面
│  └─ ui/                         # badge.css / dfn.js / dfn.css
└─ tests/                         # 规则单测 + 接口测试
```

## 接口说明

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/chat` | 请求 `{"message": "...", "session_id": "可选", "user_id": "可选"}`，返回 `{"reply": "...", "session_id": "..."}` |
| GET | `/api/health` | 健康检查，返回 `{"status": "ok"}` |
| GET | `/` | 网页客服界面（静态文件） |

- `session_id` 不传会自动生成，传了按该会话续聊
- `user_id` 传入时启用跨会话用户档案
- 空消息返回 `400`

## RAG 五步

| 步骤 | 文件 | 说明 |
|------|------|------|
| 1. 分片 | `rag/step1_split_documents.py` | 加载 `rag/knowledge` 下 Markdown 并切分片段 |
| 2. 索引 | `rag/step2_index.py` | 用 `gte-small-zh` 向量化，写入 Chroma `rag/chroma_policy/` |
| 3. 召回 | `rag/step3_recall.py` | 向量相似度召回，失败时关键词兜底 |
| 4. 重排 | `rag/step4_rerank.py` | `bge-reranker-v2-m3` 重排，失败时规则重排兜底 |
| 5. 生成 | `rag/step5_generate.py` | 拼接检索片段 + 提示词生成回答 |

## 对话记忆

### 实现方式

- 基于 LangGraph 的 `SqliteSaver` 作为 checkpointer，在 `build_graph()` 中绑定 `data/memory.sqlite`
- 会话隔离通过 `config = {"configurable": {"thread_id": session_id}}` 实现
- 每次 `graph.invoke` 结束后自动写入 checkpoint，保存该会话的消息历史和 Agent 图状态
- 同一 `thread_id` 下次启动仍可接着聊；不同 `thread_id` 之间互不影响

### 存储位置

| 文件 | 说明 |
|------|------|
| `data/memory.sqlite` | 记忆数据库（二进制 SQLite，已在 `.gitignore` 中通过 `*.sqlite` 忽略） |
| `data/memory.sqlite-wal` / `-shm` | SQLite WAL 模式运行期产生的伴随文件 |

数据库包含两张表：

- `checkpoints`：每个检查点保存的会话状态快照
- `writes`：检查点对应的中间写入记录

### 使用方式

1. 启动：
   ```powershell
   python agent.py
   ```
2. 启动后直接进入 `用户：` 输入循环，无需输入会话 ID；默认会话 ID 为 `default`
3. 可通过环境变量自定义会话与用户：`SESSION_ID`（默认 `default`）、`USER_ID`（默认 `default`）
4. 验证方式：先问订单，再问“这个订单的用户叫什么？”；输入 `exit` 退出后重新运行，Agent 仍能记住上文

### 跨会话用户档案

- 用户 ID 默认取环境变量 `USER_ID`（未设置时为 `default`）
- 规则从用户消息提取姓名/偏好/地址，存入 `data/memory.sqlite` 的 `user_profiles` 表（`user_id` / `profile` JSON / `updated_at`）
  - 姓名：`我叫…`、`我的名字是…`、`以后叫我…`、`你可以叫我…`
  - 偏好：`我喜欢…`、`我的偏好是…`、`我偏好…`、`我习惯…`
  - 地址：`我住在…`、`我的地址是…`、`我的收货地址是…`
- 每轮把档案压缩成一行 `（用户档案：…）` 注入专业 Agent 上下文，token 开销很小
- 不同用户 ID 档案隔离；换会话 ID 但用户 ID 相同仍能带上长期档案

### 查看与清理

```powershell
python -c "import sqlite3; c=sqlite3.connect('data/memory.sqlite'); print(c.execute('select thread_id, count(*) from checkpoints group by thread_id').fetchall())"
```

删除某个会话的记忆（先退出 `agent.py`）：

```powershell
python -c "import sqlite3; c=sqlite3.connect('data/memory.sqlite'); c.execute('delete from checkpoints where thread_id=?', ('test01',)); c.execute('delete from writes where thread_id=?', ('test01',)); c.commit(); print('done')"
```

注意：`*.sqlite` 是二进制数据库文件，不要用文本编辑器直接打开，请使用 Python `sqlite3` 或 SQLite 可视化工具。

## 测试与评测

```powershell
python -m unittest discover -s tests -v
```

- `tests/test_agent_rules.py`：口吻统一、情绪安抚场景、转人工边界、上下文继承、商品介绍、真人客服提示词等规则测试
- `tests/test_api.py`：FastAPI 健康检查、静态页、空消息校验、`/api/chat` 问候接口测试
- 当前共 28 个用例，全部通过（无需调用真实大模型）

## 已知限制

- 新增的 USB-C 数据线、空气炸锅、机械键盘、鼠标商品规格为演示数据，需按真实商品资料替换
- 情绪识别与用户档案提取基于规则词表，仍可能有极少数误判
- 模型生成的回复风格依赖提示词约束，不能保证每次都完全一致

## 上游参考与许可

本项目思路参考 [openai/openai-cs-agents-demo](https://github.com/openai/openai-cs-agents-demo)（MIT License，Copyright (c) 2025 OpenAI）：分诊 + 专业 Agent 分工、guardrail 挡跑题等设计。

本实现使用 LangChain 1.x / LangGraph 重写，未复制其源代码，亦未使用 OpenAI Agents SDK；按 MIT License 要求保留原项目署名与许可证说明。
