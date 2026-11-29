# ONBOARDING_PIPELINE_PLAN.md — Onboarding 采集真实化完善计划

Status: `EXECUTED` — 2026-11-29「开始执行」（三待决策取默认：GitHub PAT 表单 / Notion 类置灰 / 上限 10）。批次 A/B/C 完成（7e95693…），实测：新 URL capture → imported 1 / proposals 3 / item_ids 返回；屏 1 实拍三占位置灰、假绿勾清零。依据：onboarding 真实性审计（同日，见当日日志）。
配套：`USER_PROFILE_INIT_PLAN`（U1–U4 已完成）、`PAYMENT_SYSTEM_PLAN`（billing 已落地）。

## 0. 审计结论（本计划要修什么）

实测（2026-11-29，`pglite-billing` 库）：

| 能力 | 现状 |
|---|---|
| URL 粘贴采集 → 真实抓取 → 建条目 | ✅ 真（`/api/ingest/url` SSRF 防护 + `POST /api/items`） |
| **采集的数据进理解管线** | ❌ **onboarding 轻量路径不触发 `processSnapshot`**——采进来的只有裸文本，无结构化/检测/语义标题 |
| **屏 1「源连接」按钮** | ❌ **占位绿勾**（`toggleSource` 注释明说 U4 后置），点了不连任何东西 |
| Capture 任务全链 / GitHub sources 同步 | ✅ 真（实测 fetched 1 / imported 1 / proposals 3；`runGithubSync` + 定时调度已接线） |

矛盾点：**同样的 URL，capture 路径产出 3 条语义提案，onboarding 路径产出 0 条**。用户第一次接触产品时拿到的恰是质量差的那条。

## 1. 原则

- 一条数据只允许一条质量标准：**onboarding 采集 = capture 采集**，不养第二条弱管线。
- 占位 UI 必须诚实：没实现的数据源显示「即将支持」，不装绿勾。
- onboarding 全程在登录态（有 `viewerId`），沿用现有鉴权与 SSRF 防护，不开新口子。

## 2. 批次计划

| 批次 | 内容 | 出口条件 |
|---|---|---|
| A 采集接管线 | OnboardingFlow 采集改为调 `POST /api/capture`（fetch+import+intel 一条链）；条目与提案直接出现在工作区 | onboarding 粘 URL 后提案面出现 ≥1 条语义提案（修前为 0） |
| B 源连接真实化 | GitHub 按钮接真表单（owner/repo + PAT）→ `POST /api/sources` + secret → 立即触发一次同步；X 按钮复用 U4 OAuth 管线；Notion/Drive 改诚实占位 | 真实 GitHub repo 数据同步进 onboarding；假绿勾消失 |
| C 验收 + 守门 | onboarding 全链 CDP 实拍 + 守门测试 | 采集→提案断言、secret 不回显断言、假勾清零 |

### 批次 A — 采集接理解管线（最小改动，收益最大）

- `src/views/onboarding/OnboardingFlow.tsx`：采集函数从「先 `/api/ingest/url` 拿文本再 `POST /api/items`」改为直接 `POST /api/capture`（后端一条链：fetch → import → `processSnapshot` → `maybeDetectOnIngest` → 语义提案）。
- 条目带 `source_label: 'onboarding'`；捕获失败（SSRF/超时）沿用现有错误行展示。
- **接线点**：只改前端采集函数 + 屏 2 的 NOTE_STEPS 文案（加一条「已生成 N 条理解提案」）；后端零改动。
- **测试**：`server/repo/payments.test.ts` 之外新增 `server/onboarding/onboarding.test.ts`——capture 后断言 proposals > 0 且 item `source_label === 'onboarding'`。

### 批次 B — 源连接真实化

- **GitHub**：屏 1 的 GitHub 卡片点开真表单（`owner/repo` + Personal Access Token）→
  `POST /api/sources {kind:'github', label:'owner/repo'}` + secret 存储（复用 `writeSecret`）→
  立即 `POST /api/sources/:id/sync` → 真实 issues 导入，卡片显示真实计数与同步时间。
- **X**：复用 U4 已落地的 OAuth PKCE 管线（`/api/auth/x/status|start|callback` + `oauth_tokens` 表）——按钮改为真实状态（已连接/未配置）。
- **Notion / Drive**：卡片显示「即将支持」（disabled 态 + 说明），**不再装绿勾**。
- **接线点**：`OnboardingFlow.tsx` 屏 1 + 少量 `strings.ts` 文案；后端 sources API 零改动（已齐备）。
- **测试**：source 创建后 secret 不出现在任何 GET 响应（守门断言）。

### 批次 C — 验收 + 守门

- CDP 实拍：onboarding 三屏 + 采集产生提案 + GitHub source 真计数；截图入 `ui-prototype/shots/`。
- 守门：vitest 全绿；`grep` 自查 onboarding 无「绿勾假状态」残留。

## 3. 具体例子（修完后用户看到什么）

1. 用户在 onboarding 屏 1 粘贴一篇博客 URL → 进度条走完 → 屏 3 的提示从「初始画像已在提案面待你校准」变成
   同时显示「**已为你的 3 篇内容生成 12 条理解提案**」——打开工作区，原始信息已带语义标题和结构化提案，
   不是裸文本。
2. 用户点 GitHub 卡片 → 填 `octocat/Hello-World` + PAT → 卡片变绿并显示「已同步 27 条 issues · 刚刚」——
   数据真的进了库，且每天定时增量同步（`startSyncScheduler` 已接线）。
3. 用户点 Notion 卡片 → 显示「即将支持」的置灰态，不再假装已连接。

## 4. 需要改变什么

- **改**：`src/views/onboarding/OnboardingFlow.tsx`（采集函数 + 屏 1 源卡 + 屏 2 文案）、`src/lib/strings.ts`（少量键）、新 `server/onboarding/onboarding.test.ts`。
- **不动**：后端 capture/sources/intel 管线（已齐备，本轮纯接线）；U4 的 X OAuth；USER_PROFILE_INIT 画像流程。
- **风险**：onboarding 采集走 capture 全链会触发 LLM 调用（提案生成）——无 key 时 401 降级已内建（capture 生命周期里 `processSnapshot` 的 LLM 失败只跳过不炸），需在验收时确认无 key 场景采集仍然成功入库。

## 5. 待决策（P0）

1. **GitHub 接入方式**：建议 PAT 表单（最快、零注册；备选 GitHub OAuth App，正规但要注册应用 + client secret）。
2. **Notion/Drive 占位口径**：置灰「即将支持」是否可以，还是直接从屏 1 隐藏？
3. **onboarding 采集上限**：是否限制屏 1 最多采集 N 条（防首次滥用），建议 N=10。
