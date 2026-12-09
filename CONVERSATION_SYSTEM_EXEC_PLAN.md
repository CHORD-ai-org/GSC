# CONVERSATION_SYSTEM_EXEC_PLAN.md — 对话系统 v3 分步执行计划（技术版）

Status: `PROPOSED` — 2026-12-08。蓝本：`CONVERSATION_SYSTEM_DESIGN.md` v3。
承接：`GSC_CHAT_PLAN.md` v2（Step 0–10 全执行，D-110~113）；`CHAT_BENCHMARK_PLAN.md`（评分卡）。
立场不变：**不搭 agent framework**（D-111）· **提案制**（D-042）· 对话/Thylas 边界（D-110）· 执行归既有引擎。
前置：§2 的 O1–O8 拍板；**Step 8 与 Step 15 需要有效 LLM key**，其余步骤确定性可跑。

## 进度（滚动）

| 阶段 | 步骤 | 状态 | 证据 |
|---|---|---|---|
| A · V3.1 计划图 | Step 0–5 | ✅ 2026-12-08 | 迁移 `0021_plan_graph.sql` · 计划卡计划图 UI · 评论→提案 + diff 裁决 · chat 相关 21/21 测试 · E2E 真链截图 `conversation-v31-plan-graph.png` |
| B · V3.2 目录化界面 | Step 6–10 | ✅ 2026-12-08 | 迁移 `0022_uiflow_spec.sql` + `uiflow_events` · 组件目录 7 件 + spec 校验 · **D1–D3 缺陷已修** · 生成端产 spec（可回退）· FlowPanel 目录渲染 + 事件回流 · 40 例回归入 CI（100%） |
| C · V3.3 恢复与主动 | Step 11–14 | ✅ 2026-12-08 | 迁移 `0023_task_checkpoints.sql` · 检查点/回滚 · 不可逆段不重试 · 授权闸门（opt-in）· check-in（默认关，worker 每分钟） · 新增测试 8/8 |
| D · V3.4 基线 + 总账 | Step 15–16 | 🟢 mock 档完成，llm 档待 key | `bench/`（两档 + 对比器 + 自检）· **mock 基线 100.0**（12/12 用例，D9 40/40）· `bench/baseline.json` · compare PASS；采纳 D-114 基线纪律 |

**Step 0 决策落账（2026-12-08，D-124）**：O1=phase→stage（step 仅文本）；**O2 修订**——评论的
事实源是任务域提案（`task_patches`，含 `note` 原文），同时落一条 `message_blocks` note（`ref_id=stage_id`）
供对话时间线回看；语义字段（phase/assumption/acceptance）一律走提案，`name`/`steps` 保持 v2 即时。

**A 阶段对照核查（2026-12-08）**：Step 0–5 逐项核对通过（见 D-124 证据）；核查中补齐 3 处小落差
（回退明示「使用默认四段管线」、用户提案/应用的 `task_events.actor='user'`、`add_stage` 的
`stage_created` 带 actor）。**残余（已入 KNOWN_ISSUES）**：场景 A 的显式「授权执行」闸门未实现
（执行计划 Step 4 未列；待定 Step 4b 或并入 B）；`goal_type` 列已建但暂无写入方。

**B 阶段落账（2026-12-08，D-125）**：O3=目录 7 组件（每意图 1–2 个）；O7=行式 DSL **保留**为
序列化/降级格式。Step 7 的 3 个缺陷（D1 值校验 / D2 空参数 / D3 静默截断）已修复，40 例基准
从 92.5% → **100%** 并作为 CI 回归集。**残余**：FlowPanel 目录化交互待补人工截图手腿（单测/端点
已覆盖）；Step 8 的真实 LLM 出 spec 路径需 key 才能实测（当前以 mock 覆盖回退与合法规格）。

**C 阶段落账（2026-12-08，D-126）**：O4=check-in **默认关**（`checkin_minutes=0`）；O5=检查点
**每次状态迁移**一行；D5 授权闸门并入 C，落为 **opt-in**（`authorize_before_run:true` 时先停等
「授权执行」）；D7 本机 Node v24 启动问题已根治（`paypal.ts` 改显式字段，无需额外 flag）。
**残余**：授权/回滚/check-in 的 UI 手腿截图未补（TaskCard 按钮与单测已覆盖）；check-in 真实
调度需 worker 长跑；真 LLM 路径仍待 key。

**E 阶段（D 之后的收尾/集成，2026-12-09，D-128）**：E1 视觉手腿 ✅（FlowPanel + 授权闸门截图）·
E5 工程债 ✅（`goal_type` 移除）· **E4 集成待决策**：上游 `origin/main` 已含 V3.1（`0040_plan_graph.sql`）
与设计文档，但无 V3.2–V3.4；上游迁移到 0041，我们需改号 0042+ 并移植到从 `origin/main` 切出的新
worktree（本 worktree 内 rebase 有 15 文件冲突，风险高）· **E2/E3 下次会话**：key 已保存，届时
`npm run bench:llm` 出真分基线。

**D 阶段落账（2026-12-09，D-127）**：`bench/` 两档落地（`bench:mock` / `bench:llm` / `bench:compare`）·
9 维评分（D6/D7 mock 不计，其余按权重归一）· **mock 基线 100.0**（12/12 用例、D9 40/40、D8 结构性通过）·
`bench/baseline.json` 入库 · 对比器自检（回归红标/容差）· 采纳 **D-114**：动 `agent/`/`uiflow*`
必须 `bench:mock` + compare 不降。**残余**：B2 真 LLM 基线需有效 key（`bench:llm` 会明确 blocked）；
B3 优化循环未做；两处 UI 视觉手腿仍未补。

## 0. 目标（跑通即验收）

**场景 A · 计划图（V3.1）**：发「把智能床垫项目的数据整理一下，先弄 onboarding」→ 计划卡按 phase 分组
展开 → 点 `confirm` 节点，展开假设/验收 → 评论「先按主题分类，再融合」→ 出现 diff 预览
（`~ update_stage`）→ 接受 → 计划更新 → 授权执行 → 旧四段链照跑、旧任务不迁移。

**场景 B · 目录化界面（V3.2）**：推进到 onboarding → 右侧流程面由 **spec + 组件目录**渲染
（`table.review` / `choice.single` / `form.fields` / `confirm.write`）→ 改值 → 补充 → 确认 →
提案落库；每一步写入 `uiflow_events`；注入用例产生 **0 个执行节点**；旧行式 DSL 仍可解析。

**场景 C · 恢复与主动（V3.3）**：合成段失败 → 回滚到最近检查点重跑成功；不可逆段需二次确认；
开启 check-in 后静置到点收到一条 note + 三选项（继续 / 先审阅 / 停止），任何动作**重置计时**，无自动写。

**场景 D · 真 LLM 基线（V3.4）**：`npm run bench:llm` 出 D1–D9 评分卡 → `baseline.json` 入库 →
`npm run bench:compare` 无回归（换有效 key 后）。

## 1. 承接与红线

| 决策 | 关系 |
|---|---|
| D-042 提案制 | 所有写入仍走提案/确认；UI confirm 只是提案的对话化入口 |
| D-110 边界 | 对话工作面归 GSC，通用会话/展示归 Thylas |
| D-111 薄编排器 | 仍不搭框架；计划图只是更强的计划表示 |
| D-113 已落骨架 | 数据层 0015/0016/0019、编排器、路由、ChatView/TaskCard/FlowPanel、DSL 解析器**沿用**，不重写 |
| 项目卷宗（G10） | 独立轨道，不并入本计划 |

**纪律**（AGENTS.md §7）：不新增 JSONB 记录系统；`steps` 保持受限字符串数组；新增语义字段独立列；
不删既有功能；不改已 `DECIDED` 的口径。

## 2. 前置条件与开放问题（来自设计 §12）

| # | 问题 | 默认（若批准） | 阻塞步骤 |
|---|---|---|---|
| O1 | 计划图深度 | phase→stage（step 仅文本） | Step 1、3 |
| O2 | 评论载体 | 复用 `message_blocks(ref_id=stage_id)` | Step 2、4 |
| O3 | 组件目录规模 | 每意图 1–2 个组件 | Step 7 |
| O4 | check-in 默认 | 关 | Step 13 |
| O5 | 检查点粒度 | 每次状态迁移 | Step 11、12 |
| O6 | diff 粒度 | 节点级 + 字段变更列表 | Step 4 |
| O7 | 行式 DSL 去留 | 保留为序列化/降级 | Step 7 |
| O8 | D8/D9 基线终审 | 我起草、创始人终审 | Step 15 |

另需：**有效 `GSC_LLM_API_KEY`**（Step 8 生成质量、Step 15 基线）；缺失时 Step 8 走 fallback spec、Step 15 标 blocked。

## 3. 数据层（3 个迁移）

### 0021_plan_graph.sql（V3.1）

```sql
ALTER TABLE tasks ADD COLUMN plan_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tasks ADD COLUMN goal_type TEXT;                       -- 可空，应用层枚举
ALTER TABLE task_stages ADD COLUMN phase TEXT NOT NULL DEFAULT '';
ALTER TABLE task_stages ADD COLUMN assumption TEXT NOT NULL DEFAULT '';
ALTER TABLE task_stages ADD COLUMN acceptance TEXT NOT NULL DEFAULT '';
```

- 旧行默认 `''`，渲染与今天一致；`phase` 应用层约束 ≤3 个不同值。
- 计划 diff / 提案复用 `task_patches`（已有 `proposed/accepted/rejected`）。

### 0022_uiflow_spec.sql（V3.2）

```sql
ALTER TABLE uiflows ADD COLUMN spec_version TEXT NOT NULL DEFAULT 'ui-v1';
ALTER TABLE uiflows ADD COLUMN catalog_version TEXT NOT NULL DEFAULT 'cat-2026-12';
CREATE TABLE uiflow_events(
  id TEXT PRIMARY KEY, uiflow_id TEXT NOT NULL, node_key TEXT NOT NULL,
  event_kind TEXT NOT NULL CHECK (event_kind IN ('change','select','confirm','cancel')),
  value TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE INDEX uiflow_events_flow_idx ON uiflow_events(uiflow_id, created_at);
```

### 0023_task_checkpoints.sql（V3.3）

```sql
CREATE TABLE task_checkpoints(
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL, stage_id TEXT NOT NULL,
  state_hash TEXT NOT NULL, snapshot TEXT NOT NULL DEFAULT '',
  reversible INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
ALTER TABLE task_stages ADD COLUMN checkpoint_id TEXT;
ALTER TABLE task_stages ADD COLUMN reversible INTEGER NOT NULL DEFAULT 1;
ALTER TABLE conversations ADD COLUMN checkin_minutes INTEGER NOT NULL DEFAULT 0;
```

- `snapshot` 只放受控小快照（stage 状态摘要 JSON ≤2KB），**不是**记录系统；默认不存正文。

## 4. 步骤（16 步，四阶段）

### 阶段 A · V3.1 计划图（Step 0–5）

**Step 0 · 决策落账**
O1–O8 结论写入 `DECISION_LOG`（D-123，`PROPOSED`）；`GOALS` G7 引用本计划；`THINKING`/`DOCS_MAP` 同步。
**验**：四处文档一致。

**Step 1 · 迁移 0021 + 类型**
`server/persistence/migrations/0021_plan_graph.sql`；`server/repo/chat.ts` 的 `StageDTO` 增 `phase/assumption/acceptance`。
**验**：vitest（旧行默认值 / 新列读写 / CHECK 不回归）。

**Step 2 · 仓储与算子**
`createTask` 接受阶段带 `phase/assumption/acceptance`；`getTaskWithStages` 返回并按 `phase` 分组友好；
`PatchOp.update_stage` 允许更新这三字段；仍走"纯增即时 / 改删走提案"规则。
**验**：vitest（update_stage 带新字段的 op_hash 幂等 / 旧 op 兼容 / 非法字段拒绝）。

**Step 3 · 计划 schema（编排器）**
`server/agent/orchestrator.ts`：`PlanStage` 增 `phase?/assumption?/acceptance?`；`validatePlan` 校验
（phase ≤3、assumption/acceptance ≤200 字）；`defaultPipeline` 给四段默认 phase（收集 / 整理 / 写入）
与一句默认 assumption；回退时 note 明示。
**验**：vitest（合法计划 / 超限拒绝 / 回退默认管线含 phase）。

**Step 4 · 计划卡 UI（计划图）**
`src/views/chat/TaskCard.tsx` + `chat.module.css`：phase 分组、节点展开（assumption / acceptance / steps）、
节点评论框 → 生成 `update_stage` 提案；`task_patches` 呈现 **diff 预览**（旧→新，+ / ~ / −）。
**验**：手动腿（场景 A）+ 截图；vitest（评论→算子映射）。

**Step 5 · V3.1 收口**
场景 A 端到端（含旧任务兼容）+ 全量回归 + 文档三件套更新。
**验**：`tsc=0`、`lint=0`、vitest 全绿；截图对照。

### 阶段 B · V3.2 目录化界面（Step 6–10）

**Step 6 · 迁移 0022 + 事件端点**
`POST /api/uiflows/:id/events`（body `{node_key, event_kind, value}`）、`GET` 回读；
handler 在 `server/router.ts` 路由表新增（沿用 RouteSpec + idem）。
**验**：vitest（事件落库 / 枚举拒绝 / 幂等）。

**Step 7 · 组件目录 + spec 校验 + 修缺陷**
新增 `src/lib/uiflowCatalog.ts`（六意图组件与 props schema）与 `src/lib/uiflowSpec.ts`
（`parseSpec` / `serializeSpec` / `toFlow` / `fromFlow`）；**同时修 3 个已复现缺陷**：
① `SAFE_VALUE` 改全串匹配（`src/lib/uiflow.ts:46,78`）；② `confirm` 空参数拒绝；③ `choose` >12 选项
必须 `degraded=true` 并在界面提示。未知组件 → 整份降级纯表单。
**验**：vitest（spec 合法/降级/未知组件；D1–D3 各一条回归；`experiments/conversation/dsl-bench.mjs` 40 例全绿）。

**Step 8 · 生成端产 spec**
`server/agent/uispec.ts`：LLM 产 spec JSON（schemaHint=目录），失败 → fallback spec；
`uiflows.dsl_text` 存 `serializeSpec` 结果以兼容与检索。
**验**：vitest（mock：出 spec / 失败回退 / round-trip 稳定）。

**Step 9 · FlowPanel 渲染目录组件 + confirm→提案**
`src/views/chat/FlowPanel.tsx` 按组件渲染（review / collect / choose / confirm.diff / note / refs）；
操作写 `uiflow_events`；confirm 仍复用既有 `completeFlow` 映射提案。
**验**：手动腿（场景 B）+ 截图；vitest（事件回流 / confirm 提案对账）。

**Step 10 · V3.2 收口 + 回归集入 CI**
把 `experiments/conversation` 的 40 例提升为 vitest 用例（D2 合规 / D9 安全）；
场景 B 端到端；文档更新。
**验**：回归绿；注入用例 0 执行节点。

### 阶段 C · V3.3 恢复与主动（Step 11–14）

**Step 11 · 迁移 0023**
检查点表 + `task_stages.checkpoint_id/reversible` + `conversations.checkin_minutes`。
**验**：vitest（表约束 / 默认值）。

**Step 12 · 检查点 / 回滚 / 不可逆守卫**
`orchestrator.ts`：状态迁移处写检查点（`state_hash`）；失败从最近可逆检查点续跑；
`reversible=0` 的段（如发布/删除类）必须二次确认，失败回滚。
**验**：vitest（失败→回滚→重跑成功；不可逆守卫拒绝直推）。

**Step 13 · check-in（混合主动）**
`server/worker.ts` 增加 `conversation_checkin` 扫描（`checkin_minutes>0` 且静置超时）→ 插一条 note 块
+ `task_events`；设置面 `PATCH /api/conversations/:id {checkin_minutes}`；三选项动作即原 API 调用；
**绝不自动写**。
**验**：vitest（到点一次 / 动作重置 / 关闭不触发）；手动腿（场景 C）。

**Step 14 · V3.3 收口**
场景 C 端到端 + 回归 + 文档。
**验**：全绿；截图。

### 阶段 D · V3.4 基线 + 总账（Step 15–16）

**Step 15 · 真 LLM 基线（需 key）**
新建 `bench/`（`types.ts` / `cases.json` / `run.ts` 两档 / `compare.ts`），按 `CHAT_BENCHMARK_PLAN` 的
D1–D7 + v3 的 D8 计划局部性 / D9 界面安全；`npm run bench:mock` 零成本、`npm run bench:llm` 需 key；
首份 `baseline.json` 入库；采纳 **D-114 纪律**（动 `agent/` 或 `uiflow` 判分面必须跑 compare 不降）。
**验**：mock 出分；llm 首份 scorecard（key 后）；compare 红标正确。

**Step 16 · V3 总账**
`GOALS` G7 状态、`DECISION_LOG` 总账、`IMPLEMENTATION_STATUS`、`DOCS_MAP`、HTML 重新生成。
**验**：五处文档一致。

## 5. 验收门（汇总）

| 门 | 口径 |
|---|---|
| 计划图 | phase 分组可用；节点评论 → diff 预览 → 接受后计划更新；旧任务渲染不变 |
| 目录化界面 | 六意图全部映射目录组件；未知组件整份降级不丢输入；旧行式 DSL 仍解析 |
| 缺陷修复 | D1 值全串校验、D2 空参数拒绝、D3 截断显式降级；40 例回归全绿 |
| 事件回流 | 每次界面操作写 `uiflow_events`；confirm 仍走提案（D-042 对账） |
| 恢复 | 失败从最近可逆检查点续跑；不可逆段需二次确认 |
| 混合主动 | check-in 默认关；到点一次；动作重置；无自动写 |
| 基线 | mock 出分 + compare 红标正确；llm 基线（换 key 后） |
| 回归 | `tsc=0` `lint=0` vitest 全绿（含新增） |

## 6. 不做（本期）

agent framework · 自由画布 / 任意代码生成 · 通用前端 DSL · CRDT 实时协同 · 多用户云同步 · 语音 ·
会话运营 · 自定义组件目录编辑器 · intra-task 并行。

## 7. 残余确认点

1. **O1**：计划图深度 = phase→stage（step 仅文本）——ok？
2. **O2**：评论复用 `message_blocks(ref_id=stage_id)`，不建新表——ok？
3. **O4**：check-in 默认关闭、只在用户开启后生效——ok？
4. **评论→提案**：节点评论一律走提案（含 assumption 改写），纯增 steps 才即时——ok？
5. 迁移编号 **0021 / 0022 / 0023** 与三批（A/B/C）对齐——ok？

## 8. 任务卡（V3.1 最小件，AGENTS.md §3 七项）

1. **Purpose** — 让计划第一次可局部审阅与授权，解决设计 §1.3 的 B1；为目录化界面提供稳定节点。
2. **Scope** — 迁移 0021；`task_stages` 三字段；`update_stage` 扩展；计划卡 phase 分组 + 节点评论 + diff 预览。
3. **Interacts with** — `server/persistence/migrations/0021_plan_graph.sql` · `server/repo/chat.ts` ·
   `server/agent/orchestrator.ts` · `server/router.ts`（无新路由，仅扩 PATCH 契约）· `src/views/chat/TaskCard.tsx`、`chat.module.css`。
4. **Does not own** — LLM 计划质量（Step 15 评）· 目录化界面（阶段 B）· 检查点（阶段 C）· 权限/共享 · 实时协同。
5. **User flow** — 发指令 → 计划卡（phase 折叠）→ 点节点展开假设/验收 → 评论 → diff 预览 → 接受 →
   授权执行 → 旧四段链照跑。
6. **Minimum implementation** — 迁移 + repo 字段 + `update_stage` 扩展 + TaskCard 节点与评论 + diff 展示；
   **不碰执行引擎**。
7. **Test method** — vitest：迁移默认值 / 新字段读写 / op_hash 幂等 / 旧计划兼容；
   手动：对 confirm 节点加一条评论并看到 diff（场景 A 截图）。
