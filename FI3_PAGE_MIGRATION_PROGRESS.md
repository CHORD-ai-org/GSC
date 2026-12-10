# FI-3 · 页面迁移进度

Status: `IN PROGRESS` — 2026-12-10。信息层 3 页已验收；工作层、系统层待做。
关联：`FRONTEND_INTEGRATION_PLAN.md` §5 FI-3 · `FI2_DATA_BRIDGE_PLAN.md`（数据桥已就绪）。

## 验收方法（每页三件套，缺一不算过）

| 证据 | 怎么取 | 为什么必须有 |
|---|---|---|
| ① 数字对得上后端 | 页面显示的数量 vs `GET /api/*` 实际数量 | 排除 seed 残留——看着像真数据、其实是假的最难发现 |
| ② 页面真的发了请求 | CDP 监听 `Network.requestWillBeSent` | 证明走的是 `api.ts` 而不是本地 JSON |
| ③ 截图 | 1440 宽整页 | 布局/空态/文字溢出只有看图能发现 |

脚本：`.workbuddy/tmp/fi3-probe.mjs`（渲染 + 截图）、`.workbuddy/tmp/fi3-net.mjs`（请求）。

## 信息层（已验收）

| 页面 | 后端真值 | 页面显示 | 请求 | 截图 |
|---|---|---|---|---|
| `/raw` 原始材料 | 64 items（41 doc + 3 filecontent = 44 条原始） | **44/44** | users / clusters / items?limit=200 / proposals | `ui-prototype/shots/fi3-raw.png` |
| `/knowledge/objects` 结构化对象 | object 类 20（concept 7 · decision 1 · cq 12） | **20/20**，分类别 7/1/0/12 | 同上 | `fi3-objects.png` |
| `/clusters` Cluster | 5 | **5 张卡 + 新建卡** | 同上 | `fi3-clusters.png` |

三页均无 `EXC`（无运行时异常）、无错误文案、无空态误报。

**已验证的行为**：页面首次加载触发一次 hydrate（users / clusters / items / proposals），
之后切页不重复拉取（store 已就绪短路）——这是 FI-2d 的设计，实测符合。

## 工作层（待做）

| 页面 | 路由 | 关键动作 | 关注点 |
|---|---|---|---|
| 开始 | `/` | 输入 → 建条目/开会话 | 与 Store 的写路径 |
| 概览 | `/overview` | 数据卡 + 活动流 | stats/feed 口径 |
| 最近 | `/recent` | 列表 + 跳转 | `/api/recent` |
| 对话 | `/chat`、`/chat/:id` | 发消息 → 提案出现 | ChatBlock ↔ message_blocks |
| 对话列表 | `/chats` | 列表 + 删除 | conversations |
| 自动化 | `/automations` | 规则 CRUD + 运行 | automations |

## 系统层（待做）

`/sync`（来源/连接器/MCP/CLI）· `/settings`（9 段）· `/models` · `/docs` · `/billing` ·
`/extension` · `/user`（个人模型画布）

## 每页做之前先问一句

「这页的主要动作在后端有对应端点吗？」——没有就先诚实占位（显示"未接入"），
不要为了页面完整而伪造成功。B 类缺口（`/watch`、`/memory/recap`、`/ai-links`）按此处理。
