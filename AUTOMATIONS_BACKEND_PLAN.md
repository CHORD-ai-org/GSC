# 自动化引擎 — 后端相应更新规划

> Status: `PROPOSED` — 2026-12-07。配套前端规划《自动化引擎与「最近」面板重构规划》。
> 本文只规划，不改生产代码。按 `AGENTS.md` §2，`OPEN` 项需创始人拍板。

## 0. 一句话结论

前端规划把 `automations[] / automationRuns[] / proposals[] / events[]` 全放在 localStorage。
**演示可行，产品不可行**：定时巡检、跨设备、重启后存活、试跑写真实提案，都必须后端持久化 + worker 执行。
本规划给出最小后端闭环：2 张新表 + 6 个端点 + worker 触发器 + 复用现有提案流。

## 1. 前端规划里的后端缺口

| 前端假设 | 现实 | 后端要补什么 |
|---|---|---|
| `automations[]` 存 localStorage | 换浏览器/设备即丢；无进程跑定时任务 | `automations` 表 + CRUD API |
| `automationRuns[]` 存 localStorage | 日志不可审计，重启断档 | `automation_runs` 表 + 查询 API |
| `Run Now` 追加真实 Proposal | 前端无法直接写 DB，也无 authz | `POST /api/automations/:id/run` 服务端生成提案 |
| `schedule` 触发器 | 浏览器关掉就不跑 | worker 定时扫描 due automations |
| `on_material` / `on_conflict` 触发 | 前端监听不到后台入库/冲突 | 服务端事件钩子（ingest / detector） |
| Recent 抽屉按 `lastTouchedAt` 倒序 | 前端无全局 touch 记录 | 后端提供 `GET /api/recent` 聚合 |
| 权限 / 共享 | localStorage 无隔离 | `owner_id` + 现有 authz 模式 |

## 2. 现有能力对账（可复用 vs 不可复用）

| 现有 | 能否复用 | 说明 |
|---|---|---|
| `schedules` 表（`server/persistence/schema.ts:395`） | ❌ 语义不同 | 它是**采集调度**（folder/web 抓取），字段 `kind/root_path/url_list/interval_min`；自动化需要的是 agent 指令 + 目标 cluster + 提案产出 |
| `server/worker.ts` | ✅ 直接扩展 | 已有 3s capture 轮询 + sync scheduler + `runDueSchedules`；加一个 `runDueAutomations` 即可 |
| `proposals` 表 + `createProposal()` | ✅ 复用 | 试跑产出走同一提案流，人裁决入口不变（决策 2 要求） |
| `events` 表 | ⚠️ 部分 | `events.item_id` 是 `items` FK；自动化运行日志应进新表，事件时间线只记录与 item 相关的动作 |
| `authz` 模型 | ✅ 复用 | `owner_id` + `access.kind:'owner'` 模式（参照 schedules 路由） |
| `/api/schedules/:id/run` | ✅ 参照 | Run Now 的端点形态与幂等键设计可直接照搬 |
| `/api/search` | ✅ 复用 | Recent 抽屉的即时搜索不必新写 |

## 3. 数据模型（2 张新表，显式列，不塞 JSONB）

### 3.1 `automations`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | text PK | `atm_<uuid>` |
| `owner_id` | text | 隔离主体，默认 `usr_local` |
| `name` / `description` | text | 模板标题 / 单行简介 |
| `category` | text | `gsc_pipeline` / `news` / `research` / `productivity` |
| `trigger` | text | `schedule` / `on_material` / `on_conflict` / `manual` |
| `cron_expr` | text | schedule 用；人类可读描述另存 `schedule_label` |
| `target_cluster_id` | text nullable | 限定 cluster 范围；空=全部 |
| `instruction` | text | 执行指令模板（agent prompt） |
| `status` | text | `active` / `paused` |
| `last_run_at` | timestamp nullable | 最近运行 |
| `proposal_count` | integer | 累计生成提案数 |
| `created_at` / `updated_at` | timestamp | — |

### 3.2 `automation_runs`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | text PK | `run_<uuid>` |
| `automation_id` | text FK | → automations |
| `trigger` | text | 触发方式（可能与规则默认不同） |
| `status` | text | `running` / `completed` / `failed` |
| `steps` | text (JSON array) | 分步进展：检索边界 → 提取证据 → 构造提案 |
| `summary` | text | 执行摘要 |
| `proposal_id` | text nullable | → proposals，产出提案 |
| `error` | text | 失败原因 |
| `started_at` / `finished_at` | timestamp | 耗时由两端计算（tabular-nums 展示） |
| `owner_id` | text | 便于权限过滤 |

### 3.3 不新增的表

- `proposals`：直接复用，不建「automation_proposals」。
- `events`：复用现有 item 事件时间线，运行详情进 `automation_runs.steps`。
- Recent：不建表，用聚合查询（见 §4.6）。

## 4. 端点

| # | 端点 | 方法 | 说明 |
|---|---|---|---|
| 1 | `/api/automations` | GET | 列出我的自动化（含 enable 计数、待处理提案数） |
| 2 | `/api/automations` | POST | 从模板创建 / 自定义创建（校验 instruction 非空） |
| 3 | `/api/automations/:id` | PATCH | 启停、改频率、改 cluster 范围、改指令 |
| 4 | `/api/automations/:id` | DELETE | 删除（软删或级联删 runs） |
| 5 | `/api/automations/:id/runs` | GET | 运行日志（分页，倒序） |
| 6 | `/api/automations/:id/run` | POST | **立即试跑**：创建 run → 执行 → 写 1 条 pending proposal → 返回 run + proposal_id |
| 7 | `/api/recent` | GET | 聚合最近触碰的 items / objects / clusters（按 viewer 可见性过滤） |

权限：全部 `access.kind:'session'` 或 `'owner'`（自动化属主隔离）。
幂等：Run Now 带 `Idempotency-Key`，同键重放返回同一 run。

## 5. 执行引擎（worker）

### 5.1 Run Now（同步路径）

```
POST /api/automations/:id/run
  → 校验 owner + status
  → 插入 automation_runs(status=running)
  → 执行管道：
      1) 检索边界：按 target_cluster_id 收集可见 items
      2) 提取证据：调用现有 detector / search / profile 能力
      3) 构造提案：createProposal(kind, target_id, proposed_value, rationale, source='automation')
  → 更新 run(status=completed, proposal_id, steps, finished_at)
  → 返回 { run, proposal_id }
```

三步进展写入 `steps`，前端按阶段展示。
失败：`status=failed` + `error`，不产生提案。

### 5.2 定时触发（worker 路径）

在 `server/worker.ts` 加 `runDueAutomations(db, config)`，与 `runDueSchedules` 并列：
- 每 60s 扫描 `status=active AND trigger=schedule AND due` 的规则
- 复用 §5.1 的同一个执行函数（不重复实现）
- 并发上限 + 单规则执行超时，避免 worker 卡死

### 5.3 事件触发

| 触发器 | 挂接点 | 说明 |
|---|---|---|
| `on_material` | `ingestBatch` 成功后 | 新素材入库 → 自动归类类模板 |
| `on_conflict` | `runDetection` 产出冲突后 | 冲突哨兵类模板 |

这两类**挂接在执行点尾部的轻量 hook**，不做事件总线（AGENTS.md §7 禁队列/微服务）。

## 6. 模板目录（服务端定义，前端只读）

12 个精选模板按前端四类分组，定义在 `server/automations/catalog.ts`：

| 分类 | 模板 |
|---|---|
| gsc_pipeline | Cluster 冲突哨兵 / 每日情境简报 / 个人模型演化探测 / 新材料自动归类 |
| news | AI News Digest / X Trends Digest |
| research | Deep Research Digest / Weekly Review |
| productivity | Morning Brief / Task Extractor / Schedule Audit / Proposal Triage |

每个模板 = `{id, name, description, category, default_trigger, default_instruction, icon, tint}`。
前端「添加」= `POST /api/automations` with `template_id`，服务端复制默认值，不信任前端指令。

## 7. Recent 抽屉（后端部分）

`GET /api/recent?limit=20&scope=all|raw|object|cluster`：
- 数据源：`items.updated_at` / `clusters.updated_at` / `contexts.updated_at`
- 可见性：复用 `authz.visibleItemIds()`，绝不泄露不可见条目
- 返回：`{id, kind, title, updated_at, cluster_id}` + `next_cursor`
- `@引用` 由前端用返回 id 拼 mention，后端不改消息协议

## 8. 分期

| 期 | 交付 | 出口 | 依赖 |
|---|---|---|---|
| B1 | 2 张表 + CRUD + 模板目录 | 能建/改/删/列自动化；旧数据不受影响 | 无 |
| B2 | Run Now + 提案写回 + 运行日志 | 试跑产出真实 pending proposal，可从日志跳转裁决 | B1 |
| B3 | worker 定时 + 事件 hook | 关掉浏览器仍按频率运行；入库/冲突触发可用 | B2 |
| B4 | `/api/recent` | Recent 抽屉拉真实数据，权限隔离 | 无（可与 B1 并行） |

前端 localStorage 版可作为 B1 之前的演示态；B2 起必须切后端 API，否则「试跑写真实提案」不成立。

## 9. 待拍板（OPEN）

| # | 问题 | 选项 | 建议 |
|---|---|---|---|
| O1 | 试跑是否真调 LLM | 调 / 用规则模拟 | 有 key 时调，无 key 时确定性降级并标注 |
| O2 | 自动化提案的 `target_id` | 必须有 item / 允许 cluster 级 | 先必须有 item，cluster 级用其下代表性 item |
| O3 | 定时最小粒度 | 1 分钟 / 5 分钟 | 5 分钟，与现有 schedules 一致 |
| O4 | 运行日志保留期 | 30 天 / 永久 | 30 天，定期清理 |
| O5 | 模板指令是否可由用户改 | 可改 / 只读 | 可改（自定义规则） |
| O6 | Recent 是否需服务端 | 需要 / 前端足够 | 需要（权限与跨设备） |

## 10. 风险

| 风险 | 对策 |
|---|---|
| 自动化静默写正式库 | 只产 pending proposal，人裁决；与 D-042 一致 |
| worker 与 API 双写提案 | 提案 creation 幂等键 = `automation_id + run_id` |
| 定时风暴 | 并发上限 + 单规则超时 + 失败退避 |
| 提案无 target item | O2 约束：必须有 item，否则不产提案只记日志 |
| 权限泄露 | 所有列表按 `owner_id` 过滤；Recent 走 authz |

## 11. 验收

| 阶段 | 验收 |
|---|---|
| B1 | 建/改/删/列 API 全绿；换 viewer 看不到他人自动化 |
| B2 | Run Now 返回 run + proposal_id；提案在概览可见且可裁决；重放不重复产提案 |
| B3 | 关掉浏览器，定时规则仍运行；入库/冲突触发产生日志 |
| B4 | Recent 返回可见条目；不可见 item 不出现在结果 |

## 12. 不做

- 事件总线 / 队列服务（AGENTS.md §7）
- 自动化之间的依赖编排
- 前端直接写 DB（所有写走 API）
- 付费墙 / 配额限制（按前端决策 1，默认全开放）
- 实时协同 / 多用户共享自动化
