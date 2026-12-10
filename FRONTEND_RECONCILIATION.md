# FRONTEND_RECONCILIATION.md — 前后端能力对账表（工作清单）

Status: `IN PROGRESS` — 2026-12-10。FI-0 的落地清单，`FRONTEND_INTEGRATION_PLAN.md` §3 的可勾选版。

用途：集成期间**唯一工作台**。每行关闭时填「结论 + 证据（文件/测试/截图）」。
`[x]` = 已关闭；`[~]` = 进行中；`[ ]` = 未开始。**不允许留空行到最后。**

图例（结论口径）：`补后端` / `补 UI` / `对齐` / `降级` / `删除` / `保留(无改动)`。

---

## A. 前端有、后端无（补后端或诚实降级）

- [ ] **A1 用户自定义 Webhook 端点**（`IntegrationsGatewayState.webhooks`，4 事件）— FI-4/FI-6
  结论：____ ｜ 方案：新增 `webhook_endpoints` 表 + 投递；MVP 先「只读 + 未配置可见」
- [ ] **A2 CLI 反向配对**（`pairingSession`/`detectedClients`/`scopeMappings`）— FI-6（可后置）
  结论：____ ｜ 方案：诚实占位（显示未接入）
- [ ] **A3 Agent 规则文件生成**（`agentRuleConfig` → CLAUDE.md/AGENTS.md/.cursorrules）— FI-6
  结论：____ ｜ 方案：后端片段端点（类比 `/api/meta/mcp`）
- [ ] **A4 浏览器扩展运行时**（autoRules/excludedDomains/离线队列/first-flight）— 后置（Q5）
  结论：____ ｜ 方案：本轮不做扩展本体；保证 `/api/capture` 兼容 + 幂等
- [ ] **A5 Project Home 视觉风格**（`Cluster.homeStyle`）— FI-4（Q4）
  结论：____ ｜ 方案：入库（cluster 加字段/表）
- [ ] **A6 三档模型路由 + modelSuggestion + 档位配额** — FI-6
  结论：____ ｜ 方案：扩展 `/api/llm/config` 三档 + 接 entitlement
- [ ] **A7 扩展首飞回执 / 集成自检卡** — 后置
  结论：____
- [ ] **A8 四轴标签**（信息/轨迹/方向/立场）— FI-3
  结论：____ ｜ 方案：对到 G6 四轴口径，否则前端派生展示

## B. 后端有、前端无展示（补 UI 或明确暂不展示）

- [ ] **B1** `/watch/*` 变更订阅 — 结论：____
- [ ] **B2** `/memory/recap` — 结论：____
- [ ] **B3** `/clusters/:id/ai-links` — 结论：____
- [ ] **B4** `/clusters/:id/invite` + `/invites/redeem` + share_links — 结论：____
- [ ] **B5** `/sources/:id/sync`(github) + `/connectors/:p/*`(google/dropbox) — 结论：____
- [ ] **B6** `/items/:id/outline`（语义标题）— 结论：____
- [ ] **B7** `/agent/detect`（Detector）— 结论：____
- [ ] **B8** `/trash` 垃圾桶列表 — 结论：____
- [ ] **B9** `/news` — 结论：____
- [ ] **B10** `/foragents.md` — 结论：____
- [ ] **B11** `/metrics` `/readyz` `/openapi.json` — 结论：____
- [ ] **B12** `/clusters/:id/export`、`/entities`、`/conflicts` — 结论：____
- [ ] **B13** `/spatial-layout` — 结论：____
- [ ] **B14** `/uiflows/:id/events`（操作回流）— 结论：____

## C. 两侧都有、口径不一致（对齐）

- [ ] **C1** Item 类型（前端 `document/conversation/file/concept/decision/hypothesis/cq` ↔ 后端）— FI-2
- [ ] **C2** Proposal kind（`group/rename/tag/definition/style/pipeline_doc/portrait/plan_patch` ↔ 后端 D-054）— FI-2/FI-5
- [ ] **C3** ChatBlock 13 类 ↔ `message_blocks.kind` 五类 — FI-5
- [ ] **C4** 提案状态（前端 pending/accepted/rejected ↔ 后端无「暂缓」）— FI-5
- [ ] **C5** 角色词（owner/editor/viewer ↔ owner/view/add/manage）— FI-2
- [ ] **C6** 套餐（free/plus/pro + fast/heavy/max ↔ entitlement）— FI-6
- [ ] **C7** 骨架术语（材料/条目、项目 ↔ items/clusters）— FI-1/FI-3（已定，见 design-system/05）

## D. 旧前端有、新前端无（回归处置）

- [ ] **D1 News 面板**（`NewsPanel`/`NewsAdmin`）— 结论：保留/合并/删除：____
- [ ] **D2 ForAgents 教程页**（`/foragents` + `/api/foragents.md`）— 结论：____
- [ ] **D3 注册回执 `ReceiptPrinter`** — 结论：____
- [ ] **D4 ActivityMap 密度图** — 结论：____
- [ ] **D5 CanvasTreeView 树视图** — 结论：____
- [ ] **D6 SemTag 语义词典**（已并入 design-system 视觉语言）— 结论：____
- [ ] **D7 CommandPalette 命令面板** — 结论：____
- [ ] **D8 OutlinePanel 大纲面板** — 结论：____
- [ ] **D9 Canvas 预加热引擎 (prefetch)** — 结论：____

---

## E. 关闭记录

| 日期 | 编号 | 结论 | 证据 |
|---|---|---|---|
| 2026-12-10 | FI-0 | 新前端导入 `frontend/`（173 文件）；移除 `@google/genai`/`express` 残留；根 ESLint 忽略 `frontend/**` | `git status` · `frontend/package.json` · `eslint.config.mjs` |
| 2026-12-10 | FI-2a | API 客户端 + 契约镜像 + 五类实体端点；前端接入 vitest | `frontend/src/api/*` · `frontend/src/api/http.test.ts`（7 测绿）· 联调 `GET /api/items` 200 |
| 2026-12-10 | FI-2b | 适配层（DTO↔域类型）；ItemKind 双射；往返测试 | `frontend/src/adapters/*` · `adapters.test.ts`（18 测绿） |
| 2026-12-10 | FI-2c | DataSource 双实现（remote/local）+ env 开关 | `frontend/src/data/*` · `source.test.ts`（11 测绿） |
| 2026-12-10 | FI-2d | store 读路径 hydrate + 持久化白名单 + 状态横幅 | `frontend/src/store/*` · `dataBridge.test.ts`（5 测绿）· 真 API 冒烟通过 |
