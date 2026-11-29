# EXECUTION_PLAN_2026-11-29.md — 收口计划（对照 GOALS 实测缺口）

Status: `EXECUTED` — 2026-11-29。E1/E2/E3/E4/E5/E6/E7/E8/E9 全部完成；全量测试 308 passed + 1 skipped（71 文件，串行）。三决策：E1 现代化方案（单一有效配置+世代缓存+验证状态）、E2 只批量拒绝、E7 本地邀请码。
来源：GOALS_2026-11-23.md 十目标 + 2026-11-29 实测（items 31 / sources 2 / schedules 0 / profile 0 /
pending 提案 40 / LLM 探针 401 而 agent 调用成功）。
原则：**先修「让人误判的系统」，再修「让人没事干的功能」**。每项都有可跑的验收。

## 0. 总览

| # | 事项 | 为什么排这个位置 | 成本 | 依赖 |
|---|---|---|---|---|
| E1 | 统一 LLM 配置源 | 不修，后面每次验证都被 401 干扰 | 0.5h | 无 |
| E2 | 提案积压治理 | 40 条 pending，提案制在体验上已不可用 | 1d | E1 |
| E4 | 画像内容填起来 | confirmed=0，G8 是空壳 | 0.5d | E1 |
| E3 | 采集调度跑一个周期 | 唯一能证明 G2「闭环」的动作 | 0.5d | E1 |
| E6 | G7 智能面复验 + benchmark 首跑 | key 通了没复验，等于没验收 | 0.5d | E1 |
| E5 | G6 context 投影同构 | 结构性欠债，MCP 出口不一致 | 1d | 无 |
| E8 | G10 M4/M5 | 新功能，不挡日常使用 | 2d | E2 |
| E7 | G9 C1 邀请 | 卡 CHORD 登录，需拍板 | 待定 | 决策 |
| E9 | 文档订正 | 过期状态会持续误导 | 0.5h | 无 |

## E1 — 统一 LLM 配置源（P0，先做）

**问题**：存在两份 key。设置页存 `mimo / tp-c…`（401 失效），`.env.local` 是 DeepSeek（有效）。
`/api/llm/check` 走 `resolveLlmConfig`（设置页优先）→ 报 401；
而 `detector / proposer / titler / project-brief` 等 agent 直接用 `RouteCtx.config`（env）→ 实际能用。
结果是「界面说不能用，系统一半在正常跑」。

**做法**（一处改，全局生效）：
1. `createApiRouter` 构造 `RouteCtx` 时，把 `config` 换成 `resolveLlmConfig(config, secretsDir)`。
   `secretsDir` 需提前算出（它已由 `dirname(config.pgliteDir)` 推导，见 `server/router.ts` 的 401 分支）。
2. 加 5s 内存缓存，避免每请求读 `llm.json` + key 文件。
3. 探针失败时**不写 `key_status=true`**；`llmPublicConfig` 的 `key_status` 只反映「有密文」，
   另加 `key_verified: boolean` 由最近一次 check 结果决定，UI 区分「已配置」与「已验证」。

**用户拍板（2026-11-29）**：不要「设置页 vs env 二选一」的旧思路，要更现代化的方案。

**现代化方案：单一有效配置 + 世代缓存 + 显式验证状态**（任务卡）
1. Purpose：消除「界面说不能用、agent 实际能用」的分裂——全链路只用一份有效配置。
2. Scope：请求入口解析一次 effective config 注入 ctx；handler 不再各自 resolve；世代计数器缓存；
   `key_set`（有密文）与 `key_verified`（最近 check 成功）分离；设置页显示两种状态。
3. Interacts with：`server/stor/../storage/settings.ts`、`server/router.ts`、设置页前端、`settings.test.ts`。
4. Does not own：不自动切换服务商、不绕过用户选中的 provider、不改密钥存储格式（AES-GCM 不动）。
5. User flow：设置页显示「已配置：DeepSeek · 未验证」→ 点验证 → 变「已验证 · 2026-11-29 20:xx」→
   agent 调用与探针共用同一份配置，不再出现分歧。
6. Minimum：入口解析 + ctx 注入 + 世代缓存 + key_verified 字段 + UI 状态标签。
7. Test：settings 单测（缓存失效/验证状态）+ CDP/API 实测（坏 key check 401 且 verified=false；

**改哪里**：`server/router.ts`（ctx 构造 + hLlmCheck）、`server/storage/settings.ts`（缓存 + verified）。
**验收**：
- 设置页保持 mimo 坏 key → `/api/llm/check` 401，且 `/api/llm/config` 显示 `key_verified:false`；
- 把设置页切到 deepseek 并写入同一把有效 key → check 返回 OK，项目页「用材料起草」也用它；
- 清空设置页 key → 回落 env 的 DeepSeek，check 仍 OK。
**风险**：每请求 IO（用缓存压掉）；缓存失效需在写设置后主动 clear。

## E2 — 提案积压治理（P0）

**问题**：pending 40 条（association 17 / meta_tag 10 / semantic_name 10 / dedupe 1 / metadata 1 / brief 1）。
逐条裁决不现实，用户会直接放弃提案制。

**做法**：
1. 后端加批量端点：`POST /api/proposals/batch`，body `{ kind, action: 'accept'|'reject', ids? }`，
   不传 ids 表示「该 kind 的全部 pending」；复用 `resolveProposalApplying`，逐条走事务。
2. `detector` 侧加阈值：`association` 低于置信度阈值不建提案（现无阈值，见 `server/agent/detector.ts`）。
3. 前端提案区按 kind 分组，每组一个「全部接受 / 全部拒绝」，单条仍可单独裁决。
4. 保留审计：批量操作在 rationale 里记 `bulk`，`events` 照常带 `actor_id`。

**验收**：40 条在 ≤3 次点击内清零；新建一批材料后 association 提案数 ≤5 条；批量接受后项目页内容正确。
**风险**：批量接受会一次性写入大量标签/关系——先做「批量拒绝 + 单条接受」，接受侧保守。

## E4 — 画像内容填起来（P0，G8）

**问题**：`/api/profile` 返回 `[]`，`confirmed=0`。G8 三屏与管线都在，但没有一次完整跑通。

**做法**：用现有 `POST /api/profile/init` 走一遍（key 已通），三屏选源 → 合成 → Tau 命名 → 裁决。
**验收**：`/api/profile` 非空（≥3 个字段值）；用户画像页有内容；`companion_name` 持久化。
**风险**：若合成依赖源连接而 `sources=2` 不足，先补 3–5 条真实材料。

## E3 — 采集调度跑一个周期（P0，G2）

**问题**：`schedules=0`，G2 的"闭环"从未在运行时成立。

**做法**：建 1 个 schedule（RSS 或一个可访问 URL），间隔 6h，立即手动 run 一次。
**验收**：`POST /api/schedules/:id/run` 成功；items +N；`source_snapshots` 有新记录；
条目带 `source_label`；归块提案随之产生。
**风险**：SSRF 校验会拒绝内网/不可解析域名（测试已踩过），选公网可达源。

## E6 — G7 智能面复验（P1）

**问题**：G7 状态写「智能面 LLM 401，计划全走 fallback」——现在 key 通了，但从没复验。

**做法**：跑一遍对话主链（起会话 → 任务卡 → DSL），确认不再 fallback；用 3 个真实场景做 benchmark 首跑。
**验收**：对话返回的 `uiflow` 是模型生成而非默认管线；benchmark 结果落文档。
**风险**：`uispec` 对模型输出格式敏感，可能需要收紧 prompt。

## E5 — G6 context 投影同构（P1）

**问题**：cluster 有 `four_asks + boundary` 投影，context 仍是原始聚合，MCP `gsc_get_context` 与
`gsc_get_profile` 口径不一致。

**做法**：把 projection 抽成对「任意 scope」的函数，cluster 与 context 共用；`/api/contexts/:id/profile` 上线。
**验收**：同一份数据，cluster 与 context 的四问 JSON 结构一致；MCP 两个工具出口同构。
**风险**：context 没有 owner/边界概念，boundary 需要按「无边界 = 不限」表达，不要伪造。

## E8 — G10 M4/M5（P1）

- **M4 实体地图 + 冲突检测**：从材料抽人/系统/概念/决策 → `object.*` + `relations`；同一 CQ 下两条材料冲突 → `association` 提案。验收：新增一篇冲突文档产 1 条提案，不自动改写已确认内容。
- **M5 导出与自检**：导出项目简介/交接文档，导出前自检三项（每条结论有来源 / CQ 覆盖率达阈值 / 无未裁决冲突）。

## E7 — G9 C1 邀请（需拍板）

卡在 CHORD 登录（G0–G3）。两条路：
- **A（等 CHORD）**：邀请走邮件/团队，需先有 sign-in；
- **B（本地邀请码）**：生成一次性邀请链接（token + 过期），本地即可验证「多人」体验，CHORD 落地后再切。
建议 B：它不引入新身份体系，只是把现有 `shares` 的授予动作交给一个链接。

## E9 — 文档订正（0.5h）

- GOALS 快照：items 3→31、sources 0→2；
- G7/G8 状态里「LLM key 401」改为「env 有效 / 设置页曾存坏 key，见 E1」；
- `KNOWN_ISSUES.md` 记一条：配置源分裂（现存问题，修完移到 D-127）。

## 3 个需要你拍板的点

1. **E1 的最终配置源**：以设置页为准（env 只作默认）还是以 env 为准（设置页只读）？
   我倾向「设置页为准，env 作默认」，因为界面上要能换服务商。
2. **E2 批量接受的风险**：是否允许「全部接受」？我倾向默认只给「全部拒绝」，接受仍逐条。
3. **E7 是否走本地邀请码**（B 方案），还是等 CHORD 登录再动。

## 建议排期

- **今天**：E1（0.5h）→ E9（0.5h）→ E2（1d 内先做批量拒绝）
- **两天内**：E4 → E3 → E6
- **本周**：E5 → E8
- **待拍板**：E7
