# G2_CAPTURE_LOOP_OPTIMIZATION_PLAN.md — 三端采集闭环 完善/优化/重构 计划

Status: `DONE` — 2026-12-09（**P0–P3 已落地**，见 `DECISION_LOG.md` D-163/D-164；余 P2-9 词面语义去重 / P3-13 三端触发复验 / P3-14 定时兜底，均为 Deferred）。承接：`G2_CAPTURE_LOOP_PLAN.md`（`PROPOSED`，D-103/D-104）· `LOCAL_SIM_PLAN.md`（`DECIDED`，D-101）· `GOALS_2026-11-23.md` G2/G3 · `AUTH_AND_PIPELINES_PLAN.md` §3 · `WEB_INTELLIGENCE_IMPLEMENTATION_PLAN.md`。
触发：G2 的**代码与三端真链已通**（D-103/D-104），但对照 MVP 验收暴露三个「通了但没立起来」的问题——**运行时空转**（应用库 `schedules=0`，没有一个实跑周期）· **② 变更同步是壳**（同一文档改一版会变成**新条目**而非版本提案）· **归一/字段/质量没有约束**（去重顺序敏感、字段映射错位、无质量门）。本计划只处理这三类，不扩边界。

---

## 0. 一句话结论

管线**通了但没在跑**：三端推送、批量入料、Light Up、归块提案都在，但**没有任何一条周期在运行**（`schedules=0`），且 `processSnapshot` 对每份文档**永远 `createItem`**（`server/intel/pipeline.ts:44`）——文档一旦变更就会被当成新条目重复入库，没有「更新提案/版本/冲突」。三端触发也**不均**（WorkBuddy 全过；codex 触发待验；opencode run 待验，D-104）。**先把「跑起来 + 改得对 + 字段不乱」补上，再谈去重质量与度量。**

---

## 1. 现状与证据（代码事实 + 实测）

| # | 事实 | 证据 |
|---|---|---|
| F1 | **运行时空转**：应用库实测 `sources=3 · schedules=0`，无一条定时/周期在跑 | 实测 `D:/github projects/GSC/.data/pglite-api`（2026-12-09）；`AUTH_AND_PIPELINES_PLAN.md` §3.1「采集调度 ✅ 代码 · 0 条 schedule」 |
| F2 | **三端触发不齐**：WorkBuddy 全过；codex plumbing pass（notify 槽被桌面占用，已加转发 dispatcher）；opencode plugin pass·run 待验（无头 `opencode run` 挂起） | `DECISION_LOG.md` D-104；`integrations/codex/notify-dispatcher.mjs`；`integrations/opencode/gsc-push.js` |
| F3 | **② 变更同步是壳**：`processSnapshot` 对每份文档**总是 `createItem`**，无 diff/update/supersede/版本提案；改一版=重复条目 | `server/intel/pipeline.ts:44`；`GOALS_2026-11-23.md:308`（② = 📋 壳有 … 现为全量重拉） |
| F4 | **幂等顺序敏感**：默认 `externalId` 把**数组下标**编进去，文档重排即新身份；只有显式 `external_id` 稳定 | `server/intel/batch.ts:50`（`…:${i}`）；`server/ingest.test.ts:104-146` |
| F5 | **无质量门 / 无 sufficient**：服务端只校验 1..50 条 + 非空文本；过滤全在客户端 | `src/lib/ingest.ts:31-45`；`integrations/gsc-push.mjs:65-72`（`worthSaving`） |
| F6 | **字段映射错位**：`url/author/captured_at` 未规范化落库；`captured_at` 只进快照 metadata，跨端字段丢失 | `server/intel/pipeline.ts:44-56`（fields=`content_text/author/locator`）；`server/intel/batch.ts:57-62` |
| F7 | **provenance 标签叠字**：item `source_label` = `sync:agent:agent:<client>:<project>:<session>:<i>`（两层前缀重复 client） | `server/intel/pipeline.ts:43` + `server/intel/batch.ts:50`；`server/repo/memory.ts:23` 用两前缀 `like` 补偿 |
| F8 | **归块 LLM-only 且 fail-open**：无规则兜底；无 key/失败即 0 提案；无归块质量度量 | `server/agent/organizer.ts:17-48`；`server/intel/batch.ts:76-91`（try/catch 跳过） |
| F9 | **schedule ≠ source sync（两套模型）**：`schedules` 只驱动 folder/web 适配器；source 自动同步是另一套 `sync/scheduler.ts`，且 `frequency` 只映 `daily`、`manual` 永不自动跑 | `server/intel/scheduler.ts:10-18`；`server/sync/scheduler.ts:20-34`；`server/repo/sources.ts:117-125` |
| F10 | **64KB body cap**：单批 JSON ≤64KB，~20 篇真文档即触顶；无流式/分页 | `server/http.ts:5`；`AUTH_AND_PIPELINES_PLAN.md` §7.1（202） |
| F11 | **无采集健康面 / 无基准**：`capture_tasks` 队列在，但没有统一「最近成功/失败/增量/耗时」面；`bench/` 无采集维度 | `server/persistence/schema.ts:408-423`（captureTasks）；`bench/run.ts`（D1–D10，无采集项） |

---

## 2. 问题清单（按优先级）

| # | 问题 | 影响 | 归到 |
|---|---|---|---|
| P1 | 运行时空转（无实跑周期） | MVP 验收「采集闭环」不成立 | P0 |
| P2 | 变更同步缺失（全量重拉→重复条目） | 信息会烂：改名/改版即重复，无历史 | P0 |
| P3 | 幂等顺序敏感（下标入 identity） | 三端分批/重排即重复 | P0 |
| P4 | schedule/source 两套模型（F9） | 三端 agent 源无法被调度；两套 worker 语义 | P0/P1 |
| P5 | 字段映射错位（F6） | 可寻址性/来源可信度下降 | P1 |
| P6 | provenance 叠字（F7） | 来源追溯脏；靠 like 补偿脆弱 | P1 |
| P7 | 无质量门（F5） | 低质内容入库，污染画像/归块 | P1 |
| P8 | 归块 fail-open 无度量（F8） | 无 key 即无归块，质量不可知 | P2 |
| P9 | 大 batch 触 64KB（F10） | 真批量导入失败 | P2 |
| P10 | 无健康面/基准（F11） | 无法回归与优化 | P2/P3 |

---

## 3. 目标与非目标

**目标（v1，本计划范围）**：把 G2 从「代码在」变成「**运行事实 + 增量正确 + 可度量**」：
- 一条 collection source 被一条 schedule 定时驱动，**实跑一个周期**，增量入料**零重复**；
- 文档变更 → **版本/更新提案**（不建重复条、不覆盖历史）；
- **统一采集源模型**（三端 agent source 与 folder/web 同构，都能被调度/手跑）；
- 采集**健康面** + **G2 基准（D11）**。

**非目标**：向量检索 · 浏览器扩展 · 登录墙/反爬 · 多用户共享 · 实时双向同步 · 队列中间件 · codex 模型调用注入。

---

## 4. 目标架构（采集四层 + 观测）

```
触发 Trigger ──► 采集源 Source ──► 同步 Sync ──► 归一 Normalize ──► 理解(复用) ──► 观测
schedule 定时     统一 source 表     diff/hash/版本  字段规范化+质量门   processSnapshot  健康面/基准
手动 run-now      kind=agent|folder|web  变更→更新提案  dedupe 语义      (Light Up 提案)   D11
```

**数据落点（显式列，不用 JSONB 记录系统）**：
- **统一 source**：`sources.kind` 已含 `agent`/`web`/`file`；folder/web 归一到 source，或给 `schedules` 加 `source_id` 外键（OPEN O1）。
- **版本**：复用 `source_snapshots` 版本链（`(external_id, content_hash)` 唯一，已有版本历史）+ 由「变更」生成**更新提案**（不自动改，守 D-042）。
- **冲突**：保留双版本（不覆盖），用既有状态词汇 `outdated`/`superseded`（G6）标记。

---

## 5. 分期

### P0 · 跑起来 + 增量正确（1–2 天，低风险）
1. **统一「采集源 ↔ 调度」**：一条 schedule 绑定一个 source（或 source 隐式拥有 schedule）；worker 用**单一 tick** 驱动 source 同步与 folder/web 适配器（消除 F9 两套）。
2. **接 1 条实跑**：三端任一端（WorkBuddy 最易）→ 建 source → 建 schedule → 跑完一周期；提供**一键 seed/验收脚本**（可复现，不依赖真实桌面）。
3. **变更→更新提案**：`processSnapshot` 检测同 `externalId` 已有 item 且 `content_hash` 变化 → 出**更新提案**（不建新条、不覆盖），accept 落版本（复用 snapshot 版本链）。
4. **幂等稳定化**：默认 `externalId` 去掉数组下标（用稳定键，如显式 id / 内容 hash / 会话内序号）。
**出口**：一条 schedule 周期跑通；同文档改一版 → 1 条更新提案、0 新条目；重推 0 重复。

### P1 · 归一 + 统一模型（本周）
5. **字段规范化**：`title/url/author/captured_at` 落 item/fields，跨端一致（F6）。
6. **provenance 修正**：去叠字，统一 `sync:<kind>:<externalId>`（F7）。
7. **schedule/source 统一**：三端 agent source 也能被调度/手跑（F9）。
8. **质量门（最小）**：服务端最小 `sufficient` 判据（非空/长度/信号规则），兜底客户端 `worthSaving`（F5）。

### P2 · 质量 + 度量（下周）
9. **语义去重候选**（词面近似，无向量）：同 source 内近似内容 → 合并/去重提案。
10. **归块质量**：organizer 规则兜底 + 归块**采纳率**度量（F8）。
11. **采集健康面**：`GET /api/sources/:id/health`（最近 N 次 run / 增量 / 失败 / 耗时）+ 控制台/详情展示（F11）。
12. **大 batch**：分页/流式或调 cap；>50 文档拆批（F10）。

### P3 · 触发可靠 + 基准（两周+）
13. **三端触发真实桌面验证**（opencode/codex）+ 失败可见 + 重推兜底（F2）。
14. **可选定时拉取兜底 / fs.watch**（默认关，对齐 O6）。
15. **采集基准 D11**（并入 `bench/`）：同步正确率 · 增量幂等 · 字段完整率 · 端到端 P95 · 触发覆盖。

---

## 6. 度量（v1 通过线提案）

| 指标 | 目标 |
|---|---|
| 采集周期成功率（本地） | ≥ 99% |
| 增量幂等重复率 | 0 |
| 变更识别（改一版→更新提案） | 100% |
| 字段完整率（title/url/author/captured_at） | ≥ 90% |
| 归块提案采纳率 | 人评 ≥ 4/5（沿用 G8 口径） |
| 端到端 P95（tick → 提案） | ≤ 8s（对齐画像 init） |
| 三端触发覆盖 | 各端 ≥ 1 次真触发 |

---

## 7. 任务卡（P0 最小件，AGENTS.md §3 七项）

1. **Purpose** — 让「信息随时间积累」在**真实运行**中成立：周期在跑、改版正确、字段可寻址。
2. **Scope** — 统一采集源↔调度 · 一条实跑周期 + 一键 seed · 变更→更新提案 · 幂等稳定化；不改 CLI/插件协议。
3. **Interacts with** — `server/intel/pipeline.ts`（`processSnapshot` 变更分支）· `server/intel/batch.ts`（externalId）· `server/repo/sources.ts` + `server/persistence/schema.ts`（source↔schedule 绑定）· `server/intel/scheduler.ts` + `server/sync/scheduler.ts`（单 tick）· `server/router.ts`（sources/schedules 路由）。
4. **Does not own** — 语义去重/向量（P2）· 三端插件协议与触发实测（P3）· 字段规范化与质量门（P1）· MCP 出口（G3，另轨）· 多用户/登录。
5. **User flow** — 控制台/API 建一个采集源（某端/某项目）→ 建一条 schedule 绑定它 → worker 到点跑 → 新内容出语义提案、改版出更新提案 → 健康面看到最近一次（增量/失败/耗时）。
6. **Minimum implementation** — `schedule.source_id`（或 source 隐式 schedule）+ 单 tick 调度 + `processSnapshot` 变更分支（更新提案）+ 稳定 externalId + 一键 seed 脚本。
7. **Test method** — vitest：同 doc 重推 0 重复；改 hash → 1 更新提案 0 新条；schedule 到期触发一次 source 同步；显式 external_id 跨页稳定。集成：seed 一条实跑周期并断言提案计数；`tsc=0` + bench 不回归。

---

## 8. 开放问题（OPEN，实现前拍板）

| # | 问题 | 选项 | 建议默认 |
|---|---|---|---|
| O1 | 统一模型 | `schedules.source_id` 外键 / `sources` 增调度字段 / 两者并存 | 给 `schedules` 加 `source_id`（最小改动，复用现有 schedules UI） |
| O2 | 同步粒度 | source 级 diff / item 级（externalId）| item 级（已有 externalId + snapshot） |
| O3 | 版本载体 | 复用 `source_snapshots` 版本链 + 事件 / 新增 item 版本列 | 复用 snapshot 链 + 更新提案（零新表） |
| O4 | 冲突策略 | 保留双版本标 `outdated` / 覆盖 | 保留双版本（不覆盖，守可回溯） |
| O5 | 去重 | 词面近似 / 不做语义（MVP） | 词面近似，不引向量 |
| O6 | 触发 | 钩子自动为主 / 定时拉取兜底 | 钩子为主 + 定时兜底默认关 |
| O7 | 大 batch | 拆批 / 流式 | 拆批（≤50/批，前端自动分页） |

---

## 9. 不做（本批）

向量检索/embedding 去重 · 浏览器扩展 · 登录墙/反爬/代理池 · 多用户共享与权限 · 实时双向同步 · 队列/K8s · codex 模型调用注入 · MCP 出口（G3）。

---

## 10. 受影响文档（实施时同步）

`G2_CAPTURE_LOOP_PLAN.md`（补「优化重构」段并指向本计划）· `GOALS_2026-11-23.md` G2 行 · `AUTH_AND_PIPELINES_PLAN.md` §3.1 · `IMPLEMENTATION_STATUS.md` · `DECISION_LOG.md`（每期一条）· `KNOWN_ISSUES.md`（② 壳/触发不均项）· `DOCS_MAP.md` · `THINKING.md` · `bench/`（D11）· `component-list.md`（Sources & Sync 组件）。

---

## 11. 手递手报告（AGENTS.md §6）

### Completed
- 出稿 G2 采集闭环优化/重构计划：现状证据 F1–F11、问题 P1–P10、四层目标架构、P0–P3 分期、度量 v1、P0 任务卡、O1–O7 开放问题。

### Modified Files
- `G2_CAPTURE_LOOP_OPTIMIZATION_PLAN.md`（新增）· `DECISION_LOG.md`(D-162) · `DOCS_MAP.md` · `IMPLEMENTATION_STATUS.md` · `THINKING.md` · `GOALS_2026-11-23.md`。

### Design Decisions
- 先修「跑不起来/改了就重复/字段对不上」（P0，零新表 v1），再统一模型与归一（P1），再做质量与度量（P2/P3）。
- 变更走**更新提案**（守 D-042），版本复用 `source_snapshots`（不建 JSONB、不覆盖历史）。

### Assumptions
- `source_snapshots` 的 `(external_id, content_hash)` 版本链足以承载 item 级版本；`schedules` 加 `source_id` 即可统一驱动。
- 三端 CLI/插件协议不变；仅稳定默认 externalId。

### Known Issues
- 本计划为 `PROPOSED`，未实现；G2 仍运行空转（`schedules=0`）、② 仍全量重拉、字段仍错位。

### Next Steps
- 确认 O1/O2/O4（至少 O1/O2）→ 开 P0 最小件（统一 source↔schedule + 变更→更新提案 + 一键 seed）。

### Verification
- 计划为文档改动；证据引用均指向现网代码行与 2026-12-09 应用库实测；未运行测试。

---

## 12. P0 执行结果（D-163, `DONE`）

- **变更→更新提案**：新提案 kind `source_update`；`processSnapshot` 按 `source_label` 找既有条目、内容变化 → 出更新提案（不重复建条、不覆盖；accept 经 `updateItem` 更新并留痕）。
- **稳定身份**：batch 默认 `externalId` = 标题键（去下标）；folder 适配器 = 路径键（按 schedule 作用域）；web/crawler 已按规范化 URL。
- **source↔schedule**：迁移 `0046`（`schedules.source_id` + `kind` 扩 `source`）；`kind='source'` 经共享 `syncSourceById` 与 folder/web 同 tick。
- **验收 seed**：`scripts/g2-seed.mjs` → `{first_run_items:1,rescan_items:1,after_edit_items:1,update_proposals:1,ok:true}`。
- **Verification**：`tsc=0`；ingest/schedules/intel/sync 24/24；全量 vitest **503 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）；bench mock 100；应用库迁移 0046 已应用。
- **P1–P3 未做**（见 §5）：字段归一、provenance 去叠字、单一调度器、质量门、语义去重、健康面/D11、三端触发复验。

---

## 13. P1–P3 执行结果（D-164, `DONE`）

- **P1 归一+统一**：raw.document 落 `locator`(url)+`captured_at`；provenance 去叠字（batch 默认 externalId 去 `agent:`）；`runDueSyncs` 与 `schedules.kind='source'` 共用 `syncSourceById`；`agent` 源诚实 no-op。
- **P2 质量+观测**：organizer 规则兜底（`assignByRules`）；`GET /api/sources/:id/health`（由 snapshots 派生，零新表）；`gsc-push.mjs` 拆批（`chunkDocs`）。
- **P3 基准**：`bench/capture.ts` = **D11 采集闭环**（8 项）。
- **顺手修复**：移除 `gsc-push.mjs` shebang，修复既有 vitest `SyntaxError`（该套现 5/5）。
- **Verification**：`tsc=0`；`bench:mock` 总 **100**（D10 100 · **D11 100**）；全量 vitest **510 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）。
- **Deferred**：P2-9 词面语义去重（需合并接受语义拍板）· P3-13 三端触发桌面复验（无桌面）· P3-14 fs.watch/定时拉取兜底（默认关）· 单一调度入口。

---

## 14. 完成轮执行结果（D-165, `DONE`）

- **P2-9 语义去重（词面，无向量）**：`server/intel/dedupe.ts`（`textSimilarity` / `findNearDuplicate`）；入料同源近似（标题+正文 bigram-Jaccard ≥0.9）→ `dedupe` 提案；accept 建 `related_to` 边并把重复条目 archived（不删除）。
- **真实健康历史**：迁移 `0047` + `source_runs`；push/manual/schedule/frequency 每次运行落库；`GET /api/sources/:id/health` 返回最近 10 次；`POST /api/sources/:id/sync` 统一到 `syncSourceById`。
- **离线重推兜底**：`gsc-push.mjs` spool + `flushSpool`（`--spool`/`GSC_SPOOL`）。
- **D11 扩到 10 项**（+ `dedupe-proposal`、`run-history`）。
- **Verification**：`tsc=0`；`bench:mock` 总 **100**（D10 100 · D11 10/10）；全量 vitest **513 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）；`gsc-push` 套 6/6；迁移 `0047` 已应用。
- **接受设计**：两个调度入口（schedules tick / frequency timer）并存但共用实现；P3-13 三端真实桌面触发本环境无法复验（如实记录，不伪造）。
