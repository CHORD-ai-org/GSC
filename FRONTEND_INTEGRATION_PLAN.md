# FRONTEND_INTEGRATION_PLAN.md — 新前端集成计划（并集口径）

Status: `IN PROGRESS` — 2026-12-10。Q1/Q2/Q3 已确认；**FI-0/FI-1 完成，FI-2（a～f）全部完成（D-159～D-164）**，下一步 FI-3 页面迁移。

依据文档（按 AGENTS.md 顺序）：`THINKING.md` · `README.md` · `PROJECT_CONTEXT.md` ·
`DESIGN_BOUNDARIES.md` · `DEVELOPMENT_ROADMAP.md` · `IMPLEMENTATION_STATUS.md` ·
`DECISION_LOG.md` · `KNOWN_ISSUES.md`；契约面 `API_CONTRACT.md`。

相关交付：视觉风格标准文件夹 `docs/design-system/`（见 §6）。

---

## 0. 执行摘要

团队交付的新前端位于工作区 `frontend/`（当前为**未提交、未纳入本仓**的独立工程）。
它是一个**纯前端、零网络请求**的演示产品：所有数据预置在 `src/data/*.json`，状态由
`src/store/store.ts`（`useSyncExternalStore` + `localStorage`）驱动，AI 交互由本地
确定性状态机驱动，不接任何后端（`frontend/docs/PLAN.md` §1「明确不做的事」）。

本仓后端（`server/`）已经是一门**相当完整的真实 API**（`API_CONTRACT.md` 冻结 v1，
`server/router.ts` 的 `ROUTES` 表近 90 条路径），且现有前端 `src/` 已将其接了大半。

因此本次任务的本质**不是「把演示页接上后端」这么简单**，而是三件事叠加：

1. **换装**：用新前端的视觉语言与信息架构，替换现有 `src/` 的界面层。
2. **求并集**：新前端有的（UI/交互/概念）与后端有的（能力/数据/契约）不完全重合，
   需要逐项对账，补齐「前端有后端无」与「后端有前端无」，并对齐「两侧口径不一致」。
3. **定标准**：把新前端沉淀的视觉语言固化成 `docs/design-system/`，作为后续所有
   本地前端（含本轮及未来）的强制基线。

> ⚠️ 本次交付**只是计划与标准文档**，不含实现代码。实现须在本计划经确认后按 §5 阶段推进。

---

## 1. 决策前提

| # | 决策点 | 结论 | 影响面 |
|---|---|---|---|
| Q1 | 换装方式 | **`DECIDED`（2026-12-10）并存迁移**：新前端先进本仓 `frontend/`，与旧 `src/` 并存，逐页迁移，最后切换入口 | §5 阶段划分与回滚策略 |
| Q2 | 数据层 | **`DECIDED`（2026-12-10）后端为唯一事实源**；新前端 `store` 降级为「API 适配层 + 本地 UI 偏好」；seed 仅开发/空态，禁入生产库 | §4.1 数据桥设计 |
| Q3 | 技术栈通行 | **`DECIDED`（2026-12-10）放行 Tailwind v4 + motion，移除 `@google/genai` 前端直调**（实测前端源码从未引用它，故直接删依赖）；收敛到 `docs/design-system/` 令牌 | 依赖与安全边界 |
| Q4 | Project Home 视觉风格 `homeStyle` | 建议入库（产品要求）；**待 FI-4 定** | §3 A5 |
| Q5 | 浏览器扩展是否本轮范围 | 建议后置；**待确认** | §3 A4 |
| Q6 | B 类后端独有是否本轮补 UI | 建议部分（高价值先做）；**待确认** | §5 FI-6 |
| Q7 | D 类旧功能保留清单 | 逐条评审；**进行中** | `FRONTEND_RECONCILIATION.md` §D |

---

## 2. 现状盘点

### 2.1 新前端（`frontend/`）

| 维度 | 事实 |
|---|---|
| 技术栈 | React 19 · Vite 8 · TypeScript · **Tailwind CSS v4**（`@tailwindcss/vite`）· `motion` · `lucide-react` · `express` + `@google/genai`（服务端脚本，见下） |
| 状态 | `src/store/store.ts` 单例 `useSyncExternalStore`，持久化键 `gsc_workspace_demo_v1` |
| 数据 | `src/data/{users,items,clusters,proposals,events,chats}.json` + `automations.ts`/`plans.ts`/`extensionPages.ts` |
| 类型 | `src/types/gsc.ts`（1077 行）：Item/Cluster/Proposal/ChatSession/PlanNode/UiFlowSpec/TaskCheckpoint/UserCanvasFragment/AppSettings/IntegrationsGateway/AutomationRule… |
| 路由 | 自研轻路由 `src/router.tsx`（`parseRoute`/`navigate`/`useRouter`，`pushState` + `popstate`） |
| 壳层 | `components/shell/AppShell.tsx`（左导航 + 顶部面包屑） |
| 页面 | 见 §2.1.1，共 16+ 视图 |
| i18n | `src/i18n/{zh-CN,zh-TW,en-US}.ts` + `locale.ts`，三语言 |
| 视觉 | `src/styles/tokens.css`（明/暗两套令牌）+ `src/index.css`（Tailwind `@theme` + `cf-*` 工具类） |
| 交付文档 | `frontend/docs/00-vision … 09-glossary` + `PLAN.md`（六个里程碑 M1–M6 + Tier 0 八条自检） |
| 明确不做 | 不搭后端、不发网络请求、不做真实账号/OAuth、不调真实大模型（`frontend/docs/PLAN.md` §1） |

#### 2.1.1 新前端页面清单（来自 `src/App.tsx` 路由表）

入口层：`/` Start · `/onboarding` · `/login` · `/register`
工作层：`/overview` · `/recent` · `/chat`、`/chat/:id` · `/chats` · `/automations`
信息层：`/raw`、`/raw/:id` · `/knowledge/{objects,contexts,lightup}`（旧 `/objects` `/contexts` `/lightup` 兼容）
组织层：`/clusters`、`/clusters/:id`
系统层：`/user`（个人模型画布）· `/sync`（tabs: `sources`/`extension`/`mcp`/`cli`/`apis`）·
`/settings`（sections: `general`/`model`/`preferences`/`tags`/`account`/`integrations`/`storage`/`docs`/`danger`）·
`/models` · `/docs` · `/billing`/`/pricing` · `/extension`、`/extension/settings`

#### 2.1.2 新前端独有、需特别对待的模块

- **浏览器扩展面**：`components/extension/*`（侧边面板、浮动选区气泡、站点图标）+ `ExtensionGatewayState`（autoRules / excludedDomains / offline 队列 / first-flight 回执）。
- **集成网关面**：`IntegrationsGatewayState`（MCP servers 多客户端 / CLI 配对与 scope 映射 / API tokens / **用户自定义 webhooks** / connectors / detectedClients / agentRuleConfig）。
- **模型路由面**：`AppSettings.taskRoutes`（drafting/chat/contrast 三档 + stance）+ `modelSuggestion` + `PlanTierId`/`ModelTierId`（fast/heavy/max）与配额。
- **Project Home 视觉风格**：`Cluster.homeStyle`（preset/density/accent/sectionOrder）——按项目定制首页排版。
- **Personal Model（个人模型）**：`UserCanvasFragment` 的关系图、历史日志、四级缩放画布。
- **Plan Graph（计划图）**：`PlanNode`/`PlanPatchOp`/`PlanDiffEntry`/`TaskCheckpoint`/`StageComment`，与 `UiFlowSpec` 目录化交互面（7 组件目录）。
- **Billing/Entitlement UI**：套餐 `free/plus/pro`、周期、支付方式（paypal/wechat/alipay）、收据。

### 2.2 现有前端（`src/`，本仓）

- 技术栈：React · **CSS Modules** · 自研零依赖路由（`src/lib/router.ts`、`src/app/routes.ts`）· i18n（`src/lib/i18n.tsx`）。
- 视图（`ViewId`）：`start · overview · recently · automations · raw · objects · lightup · clusters · contexts · sync · settings · docs · canvas · user · chat · foragents · onboarding`。
- 数据层：`src/services/api.ts` 直连真实 `/api/*`；`src/services/dataLayer.ts`。
- 已接后端：items/relations/events、contexts、clusters、proposals、sources、tags/meta、profile/fragments、overview/stats|feed、conversations/tasks/uiflows、automations、billing、connectors、tokens、integrations、trash/restore/purge、search、recent、spatial-layout、watch、news、tts、llm config 等。
- 独有：`foragents` 隐藏教程页、`canvas` 树视图、`NewsPanel`、`ReceiptPrinter`（注册回执）、`ActivityMap` 密度图、`SemTag` 语义词典（D-055）。

### 2.3 后端能力（`server/router.ts` `ROUTES`，按域归组）

| 域 | 端点（节选） | 表 |
|---|---|---|
| 条目/关系/事件 | `/items`(CRUD/restore/purge/file/meta-params/outline) · `/relations` · `/events` · `/trash` · `/search` | items, item_content, relations, events |
| 组织 | `/contexts`(+members/profile) · `/clusters`(+members/brief/export/entities/conflicts/ai-links/shares/invite/profile) · `/invites/redeem` | contexts, clusters, cluster_shares, shares, share_links |
| 提案 | `/proposals`(+batch-reject/resolve) | proposals, task_patches |
| 标签 | `/tags/definitions` · `/tags/values` · `/meta/groups` | tag_definitions, tag_values, meta_groups, meta_tag_groups, assignment_params, item_meta_params |
| 采集 | `/ingest/url` · `/ingest/file` · `/ingest/batch` · `/sources`(+sync) · `/capture` · `/schedules`(+run) · `/connectors/:p/{files,import}` · `/auth/:p/{status,start,callback}` | sources, source_snapshots, capture_tasks, schedules, oauth_tokens |
| Agent/对话 | `/agent/propose` · `/agent/detect` · `/conversations`(+messages/settings) · `/tasks/:id`(+advance/patch/stage-comments/stage-diff/authorize/rollback) · `/uiflows/:id`(+complete/events) | conversations, messages, message_blocks, tasks, task_stages, uiflows, uiflow_events, task_checkpoints |
| 画像 | `/profile` · `/profile/init` · `/profile/status` · `/profile/fragments` · `/profile/companion` · `/overview/stats` · `/overview/feed` · `/memory/recap` · `/recent` | （投影 + outline_nodes） |
| 自动化 | `/automations`(CRUD/templates/runs/run) | automations, automation_runs |
| 计费 | `/billing/plans|entitlement|balance|usage|checkout|capture|paypal/webhook` | payment_orders, payment_webhook_events, entitlements, usage_ledger, provider_prices, credit_packs |
| 集成/运维 | `/meta/mcp` · `/tokens` · `/integrations/status|test|files/:name` · `/llm/config|check|usage` · `/watch/changes|subscriptions` · `/news` · `/tts` · `/metrics` · `/readyz` · `/openapi.json` · `/docs` · `/foragents.md` | oauth_tokens, sponsors 等 |

> 结论：**后端不是瓶颈**。瓶颈在（a）新前端 UI 与后端语义的映射、（b）少数前端独有能力的后端缺口、（c）旧前端独有能力的回归。

---

## 3. 并集分析（核心）

`并集 = 前端能力 ∪ 后端能力`，目标是**两侧都不丢**。分四类：

### 3.1 三方对照矩阵

图例：✅ 已有且对得上 · 🟡 部分/口径不一致 · ❌ 缺失 · 🎭 仅演示态（本地假数据） · ➖ 不适用

| 能力域 | 新前端 UI | 现有前端 | 后端 | 结论 |
|---|---|---|---|---|
| 原始信息 Raw / 条目 CRUD | ✅ | ✅ | ✅ | 直接 |
| 结构化对象 Objects（concept/decision/hypothesis/cq） | ✅ | ✅ | ✅ | 直接；注意 `cq` 类型映射 |
| 关系 relations（object↔source, object↔object） | 🟡 | ✅ | ✅ | 新前端 `ItemRelation{label}` 需映射后端 `kind` |
| 事件/痕迹 events | ✅ | ✅ | ✅ | 直接 |
| Clusters（项目） | ✅ | ✅ | ✅ | 直接 |
| **Cluster 来源勾选=上下文边界** | ✅ | 🟡 | 🟡 | 后端有 members，但「未选即边界外」语义需后端确认 |
| **能力问题 CQ + 覆盖率 + 重算** | ✅ | 🟡 | 🟡 | 后端有 competency_question + cluster_profile；覆盖率/needsRecompute 需对齐 |
| Contexts（上下文集合） | ✅ | ✅ | ✅ | 直接 |
| Lightup（三步点亮） | ✅ | ✅ | ✅ | 直接 |
| 提案 Proposal（待确认/裁决，横切四处） | ✅ | ✅ | ✅ | 直接；新前端 proposal `type` 更细，需映射 |
| Tags / Meta Tags（三层） | 🟡 | ✅ | ✅ | 新前端 `settings.tags` 是简单键值，需对到后端三层模型 |
| Chat / 对话工作面 | ✅ | ✅ | ✅ | 直接；新前端 `ChatBlock` 类型多于后端 `message_blocks.kind`，需扩或降级 |
| Plan Graph（计划图/补丁/检查点） | ✅ | 🟡 | ✅ | 后端有 tasks/uiflows/checkpoints/stage-diff；新前端 diff/undo UI 需对账 |
| UI Flow 目录化交互面（7 组件） | ✅ | ✅ | ✅ | 直接 |
| Personal Model 画布 | ✅ | ✅ | 🟡 | 后端有 `/profile/fragments`；碎片「关系/历史/拖拽持久化」需核对 |
| Overview（数据卡/活动流/横滑） | ✅ | ✅ | ✅ | 直接（stats/feed） |
| Recently | ✅ | ✅ | ✅ | 直接（recent） |
| Start 入口 + Composer | ✅ | ✅ | ✅ | 直接 |
| Onboarding 三屏 + Tau | ✅ | ✅ | ✅ | 直接（profile/init/status/companion/tts） |
| Sync 来源 | ✅ | ✅ | ✅ | 直接（sources/sync） |
| Automations | ✅ | ✅ | ✅ | 直接（automations） |
| Billing / 套餐 / 配额 | ✅ | 🟡 | ✅ | 直接（billing/*）；前端 `wechat/alipay` 需确认后端支持度 |
| Settings（通用/模型/偏好/标签/账户/存储/危险区） | ✅ | ✅ | 🟡 | 「存储/危险区清空」需对到 trash/purge/reset |
| Docs | ✅ | ✅ | ✅ | 直接（/docs、/foragents.md） |
| Login / 账号 | ✅🎭 | ✅ | ✅ | 后端 Supabase/CHORD；前端 localStorage 账户需换 |
| **MCP / CLI / Webhook / API tokens / connectors 网关** | ✅🎭 | 🟡 | 🟡 | 后端有 meta/mcp、tokens、integrations、connectors；**用户 webhook、CLI 配对、detectedClients、scopeMappings、agentRuleConfig 后端无** |
| **浏览器扩展（capture/autoRules/离线队列）** | ✅🎭 | ❌ | 🟡 | 后端有 `/capture`；扩展运行时/规则/离线队列为前端独有 |
| **模型路由（drafting/chat/contrast + stance）** | ✅🎭 | 🟡 | 🟡 | 后端有 `/llm/config`；三档路由与 modelSuggestion 需新增或降级 |
| **Project Home 视觉风格（homeStyle）** | ✅🎭 | ❌ | ❌ | 前端独有；需后端持久化或明确按本地偏好 |
| **first-flight 回执 / CLI 配对会话** | ✅🎭 | ❌ | ❌ | 前端独有；建议后置 |
| News 面板 | ❌ | ✅ | ✅ | **旧前端回归项**：新前端无 |
| ForAgents 教程页 | ❌ | ✅ | ✅ | **旧前端回归项**：新前端无 |
| Canvas 树视图 | 🟡（User 画布） | ✅ | 🟡 | 新旧形态不同，需决定合并 |
| ReceiptPrinter 注册回执 | ❌ | ✅ | ➖ | **旧前端回归项**：新前端无 |
| ActivityMap 密度图 | ❌ | ✅ | ✅（events） | **旧前端回归项** |
| SemTag 语义词典 | ➖ | ✅ | ➖ | 后端无字段；设计资产，可并入 design-system |
| i18n 三语言 | ✅（zh-CN/zh-TW/en-US） | 🟡 | ➖ | 直接；以新前端为准 |
| TTS 语音 | 🟡（onboardingVoice） | ✅ | ✅ | 直接（/tts） |
| X / Google / Dropbox OAuth | 🟡 | ✅ | ✅ | 直接（connectors/xoauth/google-oauth） |
| Trash / 还原 / 彻底删除 | ✅（danger 区） | 🟡 | ✅ | 直接（trash/restore/purge） |
| Search | ✅ | ✅ | ✅ | 直接（/search） |
| Watch 订阅 | ❌ | ❌ | ✅ | **后端独有**：决定是否补 UI |
| Memory recap | 🟡 | ❌ | ✅ | **后端独有**：决定是否补 UI |
| Share links / 邀请码 | 🟡（share 有，invite 无） | 🟡 | ✅ | 后端有 invite/redeem/share_links；前端需补 |
| ai-links（AI 直连链接） | ❌ | ❌ | ✅ | **后端独有**：决定是否补 UI |

### 3.2 A 类 — 前端有、后端无（需补后端或诚实降级）

| # | 能力 | 建议处置 |
|---|---|---|
| A1 | 用户自定义 **Webhook 端点**（`IntegrationsGatewayState.webhooks`，4 事件类型） | 补只读+写端点表 `webhook_endpoints` + 投递；MVP 可先「只读展示 + 明确显示未配置」 |
| A2 | **CLI 反向配对**（`pairingSession`/`detectedClients`/`scopeMappings`） | 后置；先做诚实占位（显示本机探测未接入） |
| A3 | **agentRuleConfig**（写 CLAUDE.md/AGENTS.md/.cursorrules） | 后端生成片段即可（类似 `/api/meta/mcp`），落 `docs/agents/` 真文件 |
| A4 | **浏览器扩展运行时**（autoRules/excludedDomains/离线队列/first-flight） | 扩展是独立载体；后端只需保证 `/capture` 幂等与来源回填。扩展本体不在本仓 MVP |
| A5 | **Project Home 视觉风格**（`Cluster.homeStyle`） | 决策 Q：入库（cluster 加字段/表）或降为本地偏好。建议入库（产品要求「项目主页可定制」） |
| A6 | **三档模型路由 + modelSuggestion + 配额档位**（fast/heavy/max） | 后端 `/llm/config` 扩展三档；配额接 entitlement |
| A7 | **扩展首飞回执 / 集成自检卡** | 后置 |
| A8 | 前端 `AxisType`（信息/轨迹/方向/立场）四轴标签 | 后端 G6 四轴口径是否落库需核对；否则作为前端展示派生 |

### 3.3 B 类 — 后端有、前端无展示（需补 UI 或明确暂不展示）

| # | 能力 | 处置 |
|---|---|---|
| B1 | `/watch/*` 变更订阅 | 补 Settings 卡片，或标 DEFERRED |
| B2 | `/memory/recap` | 补 Overview 或 Start 卡片 |
| B3 | `/clusters/:id/ai-links` | 补 Cluster Detail 的「AI 直连」区 |
| B4 | `/clusters/:id/invite` + `/invites/redeem` + share_links | 补共享面（新前端只有 share，无 invite） |
| B5 | `/sources/:id/sync`（github 等）、`/connectors/:p/*`（google/dropbox） | 补 Sync 页来源类型（新前端 Sync 是演示来源） |
| B6 | `/items/:id/outline`（语义标题） | 补详情大纲面板（旧前端有 OutlinePanel） |
| B7 | `/agent/detect`（Detector） | 补提案队列「运行 Detector」 |
| B8 | `/trash` 完整垃圾桶视图 | 新前端只有 danger 清空；补垃圾桶列表 |
| B9 | `/news` | 旧前端 NewsPanel；新前端无 |
| B10 | `/foragents.md` | 旧前端 foragents 页；新前端无 |
| B11 | `/metrics`、`/readyz`、`/openapi.json` | 运维面，新前端「docs」节可链 |
| B12 | `/clusters/:id/export`、`/entities`、`/conflicts` | 补 Cluster Detail 出口 |
| B13 | `/spatial-layout` | 新前端 User 画布有本地布局；对到后端持久化 |
| B14 | `/uiflows/:id/events`（操作回流） | 对到新前端 `UiFlowEvent` |

### 3.4 C 类 — 两侧都有但口径不一致（需对齐）

| # | 前端口径 | 后端口径 | 对齐动作 |
|---|---|---|---|
| C1 | `Item.category: raw|object`；`kind: document/conversation/file/concept/decision/hypothesis/cq` | 后端 `items` 类型集合 + `cq` | 建映射表，前端类型做适配层 |
| C2 | `Proposal.type: group/rename/tag/definition/style/pipeline_doc/portrait/plan_patch` | 后端 proposal kind（D-054 应用语义） | 逐 kind 对账，缺的后端补或前端降级 |
| C3 | `ChatBlockType`（13 类：uiflow/comparison/object_preview/checklist/artifact…） | `message_blocks.kind`（五类） | 大块映射；多出的块用 content JSON 或新 kind |
| C4 | 提案状态 `pending/accepted/rejected` | 后端 `accepted/rejected`（暂缓不入 schema） | 前端去掉「暂缓」或后端补 |
| C5 | 角色 `owner/editor/viewer` | 后端 `owner/view/add/manage`（scopeRole） | 统一角色词表 |
| C6 | 套餐 `free/plus/pro` + 档位 `fast/heavy/max` | entitlement 模型 | 对齐商品定义 |
| C7 | 骨架术语「材料/条目」「项目」 | 后端 `items`/`clusters` | 以 `docs/design-system/05-copy-and-terminology.md` 为准 |

### 3.5 D 类 — 旧前端有、新前端无（回归风险，必须显式处理）

`NewsPanel` · `ForAgentsView` · `ReceiptPrinter`（注册回执）· `ActivityMap`（密度图）·
`CanvasTreeView` · `SemTag` · `CommandPalette` · `SketchFrame` · `OutlinePanel` · `Canvas` 预热引擎（缩放）。
处置：**`DECIDED`（2026-12-10）统一暂缺**——迁移时不搬，清单、理由与补齐前置条件
记在 **`FRONTEND-TO-ADD.md`**；补一项就删一行，并在 `DECISION_LOG.md` 记一笔。
不允许静默丢失，也不允许边迁边搬（旧组件依赖旧样式与旧 store，会带回刚清掉的耦合）。

---

## 4. 集成架构

### 4.1 数据层桥（关键设计）

新前端目前是 `store.ts` 单例 + localStorage。集成后：

```
新前端组件
   │ useGscStore()/gscActions
   ▼
store.ts（保留为「视图状态 + 本地 UI 偏好」）
   │  adapter（新增 src/frontend/adapters/*.ts）
   ▼
真实 /api/*（src/services/api.ts 复用现有 request()）
```

规则：
- **真实实体**（items/clusters/proposals/chats/sources/automations/billing…）→ 走后端，
  store 只在内存做视图缓存与乐观更新。
- **纯 UI 偏好**（theme/fontDensity/reduceMotion/sidebar 折叠）→ 保留 localStorage。
- **演示 seed JSON** → 仅用于「后端为空时的空态兜底」与开发期，**不得写入生产库**（呼应「全真数据红线」）。
- 所有机器写入仍走**提案制**，前端不得直改事实库。

### 4.2 路由与壳层

- 采用新前端 `router.tsx` 语义（`base/paramId/subId/query`）替换 `src/lib/router.ts`，
  但**保留 deep-link 兼容**：旧路径 `/recently` `/canvas` `/foragents` 需 301/映射。
- 新前端已内置旧路径兼容（`/objects` `/contexts` `/lightup` → `/knowledge/*`），沿用该策略。

### 4.3 鉴权

- 新前端无鉴权（本地账户 🎭）。集成后接后端 Supabase/CHORD：`request()` 自动带 Bearer
  （现有 `src/services/api.ts` 已有 `currentAccessToken`）。新前端 `LoginPage` 换为现有 `LoginGate` 语义。

### 4.4 i18n

- 以新前端三语言文件为准（`zh-CN` 559 行 / `en-US` 584 行）；旧 `src/lib/i18n.tsx` 词条做迁移补差。
- 术语统一到 `docs/design-system/05-copy-and-terminology.md`。

### 4.5 构建与部署

- 二选一（Q1/Q3 后定）：
  - **方案 A（推荐）**：新前端进本仓 `src/frontend/` 或整体替换 `src/`，沿用现有 Vite 配置与
    `npm run build` → `dist/` → `server/static.ts` 同域托管（与 D-129 部署一致）。
  - **方案 B**：新前端作为独立包 `frontend/`，`npm run build` 产出被后端静态托管；
    代价：双 Vite 配置、双依赖树、i18n 与 API 客户端重复。
- 依赖纪律（AGENTS.md §7）：新增依赖需记录；**移除 `@google/genai` 前端直调**（密钥不得进浏览器）。
- Tailwind v4 与现有 CSS Modules 可短期并存，但**新代码一律走 design-system 令牌**。

---

## 5. 分阶段计划（任务卡七要素）

编号 `FI-0 … FI-7`（Frontend Integration）。每张卡含：Purpose / Scope / Interacts with /
Does not own / User flow / Minimum implementation / Test。

### FI-0 · 立项与基线（对齐）
- **Purpose**：把新前端纳入版本控制，冻结对账基线，确认 §10 决策。
- **Scope**：`frontend/` 入库或迁入 `src/frontend/`；产出「前后端能力对账表」（§3 落地为可勾选表）。
- **Interacts with**：`.gitignore`、`package.json`、`FRONTEND_INTEGRATION_PLAN.md`。
- **Does not own**：任何业务逻辑改动。
- **User flow**：无（工程动作）。
- **Minimum**：新前端 `npm install && npm run dev` 可跑；`npm run lint`（tsc）通过。
- **Test**：仓库能构建；对账表覆盖 §3.1 全部行，无空行。

### FI-1 · 视觉基线提取
- **Purpose**：把新前端设计语言固化为标准，保护后续前端。
- **Scope**：`docs/design-system/` 全套（见 §6）。
- **Interacts with**：新前端 `styles/tokens.css`、`index.css`、`components/ui/Primitives.tsx`。
- **Does not own**：实现代码。
- **User flow**：无。
- **Minimum**：令牌表 + 组件表 + 动效表 + 评审清单。
- **Test**：任一新页面可仅凭该文件夹复现同款外观。

### FI-2 · 数据桥接入（不动 UI）
> 详细执行计划：`FI2_DATA_BRIDGE_PLAN.md`（FI-2a…FI-2f 分步 + 契约映射 + 开放问题）。
- **Purpose**：让新前端读到真实数据。
- **Scope**：`store.ts` → adapter；items/clusters/proposals/contexts/events 五类先通。
- **Interacts with**：`src/services/api.ts`、`store.ts`、后端 `/api/*`。
- **Does not own**：页面重排。
- **User flow**：登录后打开 Raw/Objects/Clusters，看到真实数据而非 seed。
- **Minimum**：五类实体读写通，机器写入仍为提案。
- **Test**：真库端到端（创建→列表→详情→裁决→落库）；`vitest` 绿。

### FI-3 · 页面迁移（逐页，按 M3→M4→M5 顺序）· 🟡 信息层 3 页已过（D-166）

> 进度与验收证据：`FI3_PAGE_MIGRATION_PROGRESS.md`。每页三件套：数量对后端 / 真实请求 / 截图。
- **Purpose**：把新前端页面替换旧 `src/` 页面，保留后端接线。
- **Scope**：信息层 → 工作层 → 系统层。
- **Interacts with**：`src/views/*`、新前端 `pages/*`、`src/services/api.ts`。
- **Does not own**：后端端点。
- **User flow**：逐页对照 §3.1 验收。
- **Minimum**：每页可读真数据、可走主流程。
- **Test**：每页截图 + 关键动作 CDP 脚本。

### FI-4 · 并集补齐（A/B/C 类）
- **Purpose**：双侧能力不丢。
- **Scope**：A 类后端补齐/降级；B 类补 UI；C 类口径对齐；D 类回归处置。
- **Interacts with**：按 §3 明细。
- **Does not own**：范围外新功能。
- **User flow**：见各条。
- **Minimum**：每条有明确「已补/已降级/已删」结论并在册。
- **Test**：对账表全部关闭。

### FI-5 · 对话/计划/提案闭环对齐
- **Purpose**：ChatBlock 与后端五类块、Plan Graph 与 tasks、提案横切四处一致。
- **Scope**：C3/C4 映射；FI 的对话页。
- **Interacts with**：`conversations/tasks/uiflows/proposals` 端点。
- **Test**：§3.4 C3/C4 全对齐；一轮真对话走通。

### FI-6 · 系统层与集成面
- **Purpose**：Sync/Settings/Billing/Automations/集成网关接真后端。
- **Scope**：B1–B14、A1–A3、A6。
- **Test**：各系统页真数据 + 危险区二次确认。

### FI-7 · 收口与切换
- **Purpose**：切入口、删旧、写文档、回归。
- **Scope**：删除或归档 `src/` 旧视图；更新 `README`/`IMPLEMENTATION_STATUS`/`DECISION_LOG`。
- **Test**：全量 `tsc`/`lint`/`vitest`/`build` + 截图集；旧路径 deep-link 全通。

---

## 6. 视觉风格标准（`docs/design-system/`）

用户要求「根据这个前端单独做一个文件夹，里面写上我们的视觉风格标准」。已建立：

| 文件 | 内容 |
|---|---|
| `docs/design-system/README.md` | 文件夹索引 + 使用方式 + 强制性声明 |
| `docs/design-system/01-visual-language.md` | 设计原则、气质、色彩用法、布局与密度、术语 |
| `docs/design-system/02-design-tokens.md` | 明/暗令牌全表、命名规则、字号/间距/圆角/动效/阴影 |
| `docs/design-system/03-components.md` | 组件清单与规格（ActionButton/ListRow/ProposalTag/卡片/状态灯…） |
| `docs/design-system/04-motion.md` | 动效曲线与时长、reduced-motion 降级、手势 |
| `docs/design-system/05-copy-and-terminology.md` | 文案铁律（动词按钮/零「确定」）、术语表、i18n |
| `docs/design-system/06-accessibility.md` | 对比度、焦点、键盘、语义、状态不靠颜色单独编码 |
| `docs/design-system/07-review-checklist.md` | PR 评审门禁清单（Tier 0 八条 + 反例） |

**强制**：此后所有本地前端变更，合入前须过 `07-review-checklist.md`。

---

## 7. 验收标准

1. **数据真实性**：所有实体页读真实后端；seed JSON 不写入生产库（呼应「全真数据红线」）。
2. **并集闭合**：§3.1 矩阵每一行有结论；§3.2/3.3/3.4/3.5 每条在册且关闭。
3. **提案制不变**：任何机器写入仍为 pending，人工裁决后落库；无静默改写。
4. **视觉一致**：新页面 100% 使用 design-system 令牌，无裸色值/裸字号。
5. **工程门禁**：`tsc` 0 · `eslint` 0 · `vitest` 全绿 · `npm run build` 通过。
6. **回归**：D 类旧功能逐条有归属；旧 deep-link 兼容。
7. **诚实**：每个交付附「Completed / Modified Files / Design Decisions / Assumptions / Known Issues / Next Steps / Verification」（AGENTS.md §6）。

---

## 8. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 新前端与旧前端技术栈冲突（Tailwind vs CSS Modules） | 样式回退、体积膨胀 | FI-1 先定标准；新代码只走令牌；旧模块限期迁移 |
| 新前端「演示数据」被误当真数据 | 违背产品红线 | store 拆「真实实体」与「本地偏好」；seed 仅空态兜底 |
| `@google/genai` 密钥暴露 | 安全 | Q3：移除前端直调，改后端代理 |
| 并集导致范围爆炸 | 无限延期 | §3 四分类 + 每类「补/降级/删」三选一，禁止悬空 |
| 旧功能静默丢失 | 回归 | §3.5 D 类显式处置，写入任务卡 |
| 后端无对应能力的交互（webhook/扩展） | 假活 | 诚实降级：显示「未接入」并标注，不伪造成功 |
| i18n 三语翻译缺口 | 体验 | 以新前端为准 + 旧词条补差；缺口记 KNOWN_ISSUES |

---

## 9. 明确不做的事（本次及集成期）

- 不引入向量库/图数据库/队列/微服务（`DESIGN_BOUNDARIES.md` §3）。
- 不让前端直改事实库、不让前端持有 LLM 密钥。
- 不把演示 seed JSON 当生产数据。
- 不在本轮实现浏览器扩展运行时本体（仅保证后端 `/capture` 兼容）。
- 不重排/跳过 §5 阶段；如需调整记 `DECISION_LOG.md` 并等确认。

---

## 10. 需要确认的开放决策

| # | 问题 | 状态 |
|---|---|---|
| Q1 | 并存迁移 vs 整体替换 | ✅ **已确认：并存迁移**（2026-12-10） |
| Q2 | 后端是否为唯一事实源 | ✅ **已确认：是**（2026-12-10） |
| Q3 | 放行 Tailwind+motion / 移除 `@google/genai` 直调 | ✅ **已确认：放行 + 移除**（2026-12-10，已删依赖） |
| Q4 | `homeStyle` 入库还是本地偏好 | ⏳ 待定（FI-4）；默认入库 |
| Q5 | 浏览器扩展是否本轮范围 | ⏳ 待定；默认后置 |
| Q6 | B 类后端独有是否本轮补 UI | ⏳ 待定；默认部分（高价值先做） |
| Q7 | D 类旧功能哪些保留 | ⏳ 逐条评审中（`FRONTEND_RECONCILIATION.md` §D） |

---

## 11. 文档更新义务（本计划推进期间）

- 每完成一个 FI 阶段：更新 `IMPLEMENTATION_STATUS.md`、`DECISION_LOG.md`（决策变更）、
  `KNOWN_ISSUES.md`（新限制）、`THINKING.md`。
- 术语/视觉规则变更：同步 `docs/design-system/`。
- 契约变更：同步 `API_CONTRACT.md`（仅增量）。

## 12. 变更记录

- 2026-12-10 — 初稿（`PROPOSED`）。基于对 `frontend/`、`src/`、`server/router.ts` 的实地勘察；
  建立 `docs/design-system/` 标准文件夹。等待 §10 确认后进入 FI-0。
