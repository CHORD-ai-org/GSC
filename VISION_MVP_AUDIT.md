# VISION_MVP_AUDIT — 愿景 × MVP 大检查

Date: 2026-11-28 · 方法：**不看承诺看实测**——每个结论附真实探针/测试/代码定位。
愿景源：GOALS_2026-11-23（G1–G8）· THINKING 状态链 · INFORMATION_MODEL · D-042 提案制红线。

## 0. 一句话结论

**骨架 100% 真实可跑（59 测试文件 / 266 通过）· 门窗齐全（MCP 9 工具真链 / v1 冻结面 / foragents）·
但「愿景赖以成立的三根承重」有两根没立起来：LLM 全链路假活（key 配了但 401）· 库里只有 3 条信息（产品
无法被感受）· 采集循环 0 调度（G2 闭环没在跑）。**

愿景原文（G2 口径）：「把碎片信息变成持久、可寻址、可复用的 context；外部 agent 查询任一 context
单元即获完整画像」。→ 今天的实际：**管道、契约、UI 都在，但「信息」本身几乎不存在，且「智能」全降级。**

## 1. 支柱对照（全部实测）

| 愿景支柱 | 应有 | 实测证据 | 判定 |
|---|---|---|---|
| **进口（采集）** | 三端按组上传→切块→提案→确认 | `/api/ingest/batch` 代码在（router:479）；**schedules=0 · sources=0**（采集循环未运行） | 🟡 代码✅ 运行✗ |
| **组织层** | Chunk/Cluster/Tag/Context 可寻址 | items 3 · clusters 3 · tags 定义 7 · contexts API 200 · 22 迁移 | ✅ 结构齐（量极小，见 §2） |
| **红线：提案制** | 机器产物必须人确认 | 检测/Agent 写全落 pending（D-115）· MCP 唯一写=`gsc_propose` · resolve 落库实证（AT-3 测试） | ✅ 硬 |
| **画像投影（四问）** | info/trajectory/vision/position + boundary | `GET /api/v1/clusters/:id/profile` 真链：four_asks 四问齐 · vision=`inferred` 标注 · boundary 三档；**context 级未同构**（gsc_get_context 仍原始聚合） | 🟡 cluster ✅ / context ✗ |
| **用户画像（D-066 出口）** | 只出人裁决过的值 | `GET /api/profile` → **`[]`**（库里无 confirmed 断言） | 🟡 通路✅ 内容空 |
| **外部 agent 消费** | MCP/REST 双面 + 契约文档 | 9 工具真链（mcp_real 3/3）· v1 冻结面实测 200 · `/api/foragents.md` 200 · codex mcp get=gsc enabled | ✅ |
| **对话工作面（G7）** | 消息块流/任务卡/写前确认 | 块流转/任务卡/裁决卡真跑；**LLM 401 → 计划全走 fallback 默认管线**（真链消息里 "分析融合 失败(LLM 不可用)" 可见） | 🟡 骨架✅ 智能✗ |
| **初始画像三屏（G8）** | 源连接→合成→Tau 引导 | `/onboarding` 三屏（截图实证）· init 端点 201 · 伴灵名持久化；语音/X OAuth 未配 | ✅ 骨架（内容空） |
| **G4 缩放** | 多级缩放 + 语义标题 | 画像页四级（L0 肖像→L3 证据链，v4 真交互）· D-107 标题三态 | ✅ |
| **对话质量基线** | benchmark 跑过 | CHAT_BENCHMARK_PLAN / EXEC **均 PROPOSED，未跑** | ❌ |

## 2. 数据真实度（这是最刺眼的）

| 实体 | 数量 | 意味着 |
|---|---|---|
| items | **3** | 一个「信息基础设施」里只有 3 条信息 |
| conversations | 7 | 多为验证对话 |
| clusters | 3 | GoatBed/Novbee/个人知识工作流（演示数据） |
| tag 定义 | 7 | 预置 seed |
| pending 提案 | 1 | 检测在转但不产粮（无 LLM 维、无新增量） |
| schedules / sources | **0 / 0** | 采集调度器与来源均未配置 |
| confirmed 画像值 | **0** | 所以 `/api/profile` 空、画像画布全是占位/推断 |

**推论**：今天所有 UI（Overview/画像/Clusters/Chat）都是「结构真实、内容稀薄」——它能证明系统工作，
不能证明产品有用。**这是愿景与 MVP 之间最大的体积差。**

## 3. 三个 P0（按危险度排）

### P0-1 LLM 假活：`key_set: true` 但 401 Invalid API Key
- 证据：`/api/llm/config` → `key_set:true, provider:mimo, model:mimo-v2.6-pro-ultraspeed, key_hint:tp-c…2qm6`；
  `POST /api/llm/check` → `{"ok":false,"message":"LLM HTTP 401 ... Invalid API Key"}`。
- 影响：detect 的 meta_tag/discovery 两维、titler、proposer、chat 计划生成、语义命名——**全部降级或空转**。
- 危险点：配置面显示「已配置」，健康灯逻辑按 `key_status` 判断可能显示 idle 而非红——**假绿**。
- 修法（半小时）：换有效 key；或 `/api/llm/check` 失败时把 `key_status` 降为 false + 配置面显式「已配置但无效」。

### P0-2 内容真空：库里 3 条信息
- 愿景验收是「外部 agent 查询任一单元即获完整画像」——现在查得到，但画像是「产品线资料」四个字 + 3 行事件。
- 修法（半天）：跑一轮真实采集（gsc-push 推 20–50 条真实笔记/对话/文档），让画像四问与提案流有粮。

### P0-3 采集循环空转：schedules=0 · sources=0
- G2 的「持续性」不存在：没有定时抓取、没有来源登记。目前只能手动 ingest。
- 修法：接 1 个真实来源（本地文件夹或 RSS/URL 列表）+ 1 条 schedule，验证一个周期。

## 4. 三个 P1

| # | 缺口 | 证据 | 修法 |
|---|---|---|---|
| P1-1 | **G6 只通一半**：context 投影未同构 · 四问 vision/position 弱 | `INFORMATION_MODEL_V1_PLAN` 仍 `PROPOSED`（从未确认执行）；profile 端点只覆盖 cluster | 执行 V1_PLAN：context profile 同构 + 四轴显式化 |
| P1-2 | **对话无质量基线** | 两份 benchmark 文档均 PROPOSED；无 bench/ 产物 | 跑 golden 集，记录第一版分数 |
| P1-3 | **登录无鉴权**（新增登录页） | 服务端无 auth 端点；`POST /api/users` 只收 name；users 2 条（usr_local + CHORD user）；无密码/会话校验 | 对外试用前必须补；否则在界面明示「本地单人模式」 |

## 5. 两个 P2（尾巴）

- **G8 尾巴**：Fish Audio key 未配（语音如实上报未配置）· X OAuth client 未配 · 首启 onboarding 被 `gsc.onboarded` 跳过（老账号不再见）。
- **MCP 尾巴**：模型驱动 round-trip 待 codex login（本机未登录）· HTTP transport（MA-3）未做。

## 6. 红线复核（三项全过）

1. **提案制**：检测/Agent 一切写 → pending 提案；人裁决才落库（resolve 端点真实翻转状态）；MCP 唯一写是 `gsc_propose`。✅
2. **不造假**：空态如实——画像空→`[]`、placeholder 碎片、计划 fallback 标记、语音未配置报未配置。✅
3. **边界即契约**：投影带 boundary（coverage 三档/freshness/scope），absent=明确答不了。✅

## 7. 建议的下一步（按此顺序）

1. **换 LLM key + 修「假绿」**（P0-1，半小时）— 解锁一切智能面，先做，否则其他验证都失真。
2. **灌真实数据 20–50 条 + 接 1 个来源/调度**（P0-2/3，一天）— 让产品第一次「有内容」。
3. **重跑一遍本检查的 §1/§2**（半小时）— 数据与智能就位后，同一张表会从「结构真实」变成「体验真实」。
4. 然后才是 G6 V1_PLAN 执行 / benchmark / 鉴权。
