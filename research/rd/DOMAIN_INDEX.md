# Domain Index — 13 个领域到第一份产出

Status: `PROPOSED`（研发地图） · 工作区: `ACTIVE`
Source: [`docs/rd-map/`](../../docs/rd-map/README.md) · Last updated: 2026-12-09

这张表只做一件事：把研发地图里的领域，翻译成「第一份产出是什么、第一个实验是什么、依赖谁」。它不是新的路线图；细节以对应文档为准。

## 1. 一眼看顺序

```text
01 模型不变量
  → 02 保留矩阵
  → 03 Ingestion Envelope
  → 04 Context Contract
  → 06 检索基线 + 11 评估 Harness v0
  → 05 Context Pack v0 + 07 Context Interface v1 + 08 Local Artifact Contract
  → 09 权限矩阵 + 10 变更语义
  → 12 两 Agent 实验
  → 13 立场论文
```

说明：

- 06 与 05 可以并行，但都依赖 04；11 从 Phase 02 就开始。
- 07/08 可以提前做接入原型，正式验收要等 Context 质量有基线。
- 09/10 的模型扩展点应在 01–03 保留，实现可以后置。
- 12/13 不阻塞前四个阶段。

## 2. 13 个领域

| ID | 领域 | 阶段 | 轨道 | 第一份产出 | 第一个实验 / 测试 | 依赖 | 当前状态 |
|---|---|---|---|---|---|---|---|
| 01 | [Information Modeling](../../docs/rd-map/01-information-foundation.md) | P01 | 设计 | Model Decision Table | 跨 Cluster 引用测试 | 无 | 部分落地 |
| 02 | [Data Management](../../docs/rd-map/01-information-foundation.md) | P01 | 工程 | Data Classification & Retention Matrix | 备份 → 删除 → 恢复演练 | 01 | 部分落地 |
| 03 | [Information Ingestion](../../docs/rd-map/01-information-foundation.md) | P01 | 工程 | Ingestion Envelope | 同一来源重复采集幂等测试 | 02 | 部分落地 |
| 04 | [Context Organization](../../docs/rd-map/02-context-engineering.md) | P01 | 设计 | Context Contract | 同一 Context 服务两个任务 | 01 / 03 | 九字段最小实现（L3） |
| 05 | [Context Construction & Assembly](../../docs/rd-map/02-context-engineering.md) | P02 | 研究 | Context Pack v0 | 无 Context / 朴素检索 / 组装 三条件 | 04 / 06 / 11 | 组装管线已做（L3，C12） |
| 06 | [Context Retrieval](../../docs/rd-map/02-context-engineering.md) | P02 | 研究 | Retrieval Baseline | 20 条查询，子串 vs FTS | 04 / 11 | 子串 0.30 → FTS 0.45（C4 SUPPORTED） |
| 07 | [Agent Integration Layer](../../docs/rd-map/03-agent-integration.md) | P03 | 设计 + 真机 | Context Interface v1 | 一家宿主真实任务，退出前三家 | 05 / 06 | 部分落地 |
| 08 | [Agent-side Context Runtime](../../docs/rd-map/03-agent-integration.md) | P03 | 设计 + 对照 | Local Artifact Contract | 只读 context.md vs 读包 + MCP | 07 | 早期 |
| 09 | [Context Governance](../../docs/rd-map/04-governance-evolution.md) | P04 | 设计 + 拒绝测试 | Permission Matrix | 未授权 / 越权 / 撤销后访问 = 0 | 01–03（扩展点） | 部分落地 |
| 10 | [Context Evolution](../../docs/rd-map/04-governance-evolution.md) | P04 | 设计 + 案例 | Change Semantics | Append / Correct / Supersede / Conflict 各一例 | 09 | 部分落地 |
| 11 | [Context Evaluation](../../docs/rd-map/05-research-validation.md) | P02 | 研究 | Evaluation Harness v0 | 5 任务 × 3 条件，至少 3 次复跑 | 04 / 05 / 06 | Harness 已做（L3 代理）；任务质量待测 |
| 12 | [Shared Context & Multi-Agent](../../docs/rd-map/05-research-validation.md) | P05 | 研究 | Two-Agent Experiment | 同一 Cluster，两个不同 Agent | 07 / 09 / 10 | 早期 |
| 13 | [Cognitive Context Infrastructure](../../docs/rd-map/05-research-validation.md) | P06 | 研究 | Position Paper | 3–5 个可证伪问题 + 非目标 | 05 / 07 / 12 | 未开始 |

## 3. 五个优先研究问题

| 优先级 | 问题 | 第一个实验 | 对应领域 |
|---|---|---|---|
| Q1 | Context 应该如何表示和组织？ | 为 3 类代表对象写模型不变量 + 跨类型引用测试 | 01 / 04 |
| Q2 | 如何根据任务动态构建 Context？ | 同一任务跑「无 Context / 朴素检索 / 组装」三组 | 05 |
| Q3 | Agent 如何高效发现和调取 Context？ | 20 条真实查询基线 + 一家宿主真机接入 | 06 / 07 |
| Q4 | Context 如何在长期使用中演化？ | 四种变更语义 + 各一个真实案例 | 10 |
| Q5 | 多个 Agent 如何共享 Context？ | 两 Agent 同一 Cluster 实验 | 12 |

来源：[`docs/rd-map/07-priorities-and-dependencies.md`](../../docs/rd-map/07-priorities-and-dependencies.md) §3。

## 4. 六个阶段与退出信号

| 阶段 | 领域 | 退出信号 |
|---|---|---|
| P01 Information Foundation | 01–04 | 能保留、寻址、组织、追溯；模型不依赖 Agent 框架 |
| P02 Context Engine | 05 / 06 / 11 | 同一任务在不同 Context 条件下有可测量差异 |
| P03 Agent Integration | 07 / 08 | 3 个宿主完成真实任务；写只走 proposal |
| P04 Governance & Evolution | 09 / 10 | 权限矩阵、变更语义、冲突处理可测试 |
| P05 Shared Agent Context | 12 | 两 Agent 共享实验；冲突可见、可裁决 |
| P06 Cognitive Context Infrastructure | 13 | 立场论文 + 可证伪问题 + 非目标 |

来源：[`docs/rd-map/07-priorities-and-dependencies.md`](../../docs/rd-map/07-priorities-and-dependencies.md) §2 与 [`docs/rd-map/00-master-plan.md`](../../docs/rd-map/00-master-plan.md)。

### 4.1 论文映射

所有领域最终汇总为**一篇**论文。每个实验必须选一个 Claim ID；完整表在
[`paper/CLAIM_LEDGER.md`](paper/CLAIM_LEDGER.md)。

| 领域 | 论文 section | Claim |
|---|---|---|
| 01–03 | 3 Design / 6.1 | C1 |
| 04 | 3.3 / 6.1 | C2 |
| 05 / 11 | 5 / 6.2 | C3 |
| 06 | 5.4 / 6.3 | C11（基线）/ C4（FTS，已 SUPPORTED） |
| 07 / 08 | 3.6 / 6.3 | C5 |
| 09 / 10 | 3.7 / 6.4 | C6 |
| 12 | 5.7 / 6.5 | C7 |
| 13 | 2 / 7 / 9 | C8（conceptual） |

## 5. 现在能开什么

- **已完成**：`RD-01-001` Model Decision Table + 组合不变量；`RD-01-002` 全 10 类型 +
  Raw 不可变；`RD-01-003` 生命周期状态守卫 + PATCH 400。修掉 Raw 正文覆盖、project-brief
  覆盖 Raw、非法状态写入三个问题（L3；C1 仍 `IN_PROGRESS`，仍 PGlite）。
- **已完成**：`RD-02-001` 保留矩阵 + PGlite 备份/丢失/恢复演练通过（L3；C9 `IN_PROGRESS`）。
- **已完成**：`RD-03-001` Ingestion Envelope + batch 重复采集幂等（L3；C10 `IN_PROGRESS`）；
  3 tests pass。
- **已完成**：`RD-04-001` Context Contract + 多消费者成员测试（L3）；`RD-04-002` Boundary
  （`covers[]`/`missing[]`/`as_of`，不改成员，L3）；`RD-04-003` freshness 纯分类器（L2，未接入）；
  `RD-04-004` Access（显式 `context` 授权，Cluster share 不泄漏，撤销即时，L3）；`RD-04-005`
  Relations（typed edge，不复制成员，L3）。**九个 Contract 字段全部最小实现**（C2 仍
  `IN_PROGRESS`，Freshness 未接入 DTO/API）。
- **已完成**：`RD-06-001` 检索基线——32 条 `raw.document` + 20 条查询，真实跑 `searchAll`，
  recall@5 = precision@5 = MRR = 0.30，token 估计 5.9，延迟 ≈2.2ms（L3；C11 `IN_PROGRESS`）。
  结论：子串检索只在查询词是原文逐字子串时命中。
- **已完成**：`RD-06-002` FTS 对比——同一 fixture，PostgreSQL `to_tsvector('english')` +
  `ts_rank` 把 recall@5 / precision@5 / MRR 从 0.30 提到 **0.45**（+0.15，L4）。FTS 修好 4 条、
  丢掉 Q10「多归属」（中文整块 token），9/20 vs 6/20。**C4 升 `SUPPORTED`**。边界：0.45 仍弱，
  CJK 分词是限制。
- **已完成**：`RD-05-001` Context Pack v0（规则版 `assembleContext`）：只读、确定性、每个成员有理由、
  高相关落选有 why_not、budget 诚实；交付面 = `POST /api/v1/context/assemble` + MCP 工具
  `gsc_assemble_context`（L3；C12 `IN_PROGRESS`）。边界：不测质量提升。
- **已完成**：`RD-11-001` Context 评估 Harness v0（5 任务 × 3 条件 + keyword/FTS 敏感性，零 LLM）：
  整句检索覆盖 0；keyword 基线覆盖 1.0 @786 字符；组装覆盖 1.0 @222.6 字符、冲突 5/5、边界 5/5；
  确定性通过（L3 代理；C3 升 `IN_PROGRESS`）。
- **可以开始设计**：`RD-11-002`（Agent / LLM judge + 错误决策指标 → 任务质量 L4）；或 07/08 宿主接入、
  09/10 治理演化、12 共享。
- **可以并行准备**：11 的 rubric 与真实任务（06 检索、05 组装已完成）。
- **需要先评审**：05 的 `CONTEXT_ASSEMBLY_DESIGN.md`（`PROPOSED`）仍有待评审问题；评审前不改代码。
- **暂不启动**：09/10 的实现（等 01–03 的模型扩展点）、12（等 07/09/10）、13（等 05/07/12 或独立研究）。

> 这里的「可以开始」是依赖判断，不是排期批准。每个实验仍要先写实验卡并通过评审。
