# Claim Ledger

Status: `PROPOSED` · 当前 `SUPPORTED`: **1** · Last updated: 2026-12-10
Parent: [`README.md`](README.md) · Outline: [`OUTLINE.md`](OUTLINE.md)

这张表是实验与论文之间唯一的桥。**没有 claim 的实验是 orphan；没有实验的实证 claim 是空话。**

## 1. Claim 状态

| 状态 | 含义 | 允许的证据 |
|---|---|---|
| `PLANNED` | 已写出可证伪主张，实验未完成 | L0–L2 |
| `IN_PROGRESS` | 已有实验在跑 / 部分结果 | L2–L3 |
| `SUPPORTED` | 结果支持主张，护栏通过 | 至少一个 `ANSWERED`，L4+ |
| `REFUTED` | 结果反对主张 | 至少一个 `ANSWERED`，L4+ |
| `INCONCLUSIVE` | 结果不足以判断 | L3 或更少 |
| `CONCEPTUAL` | 立场 / 定义性主张，不作为实证结论 | L1 设计 + 文献 |
| `CUT` | 不再进入论文，保留记录 | 任意；写明原因 |

`SUPPORTED` / `REFUTED` 不能由设计稿、fixture、demo 或单次运行直接升级。

## 2. 主张表

| ID | 主张（可证伪写法） | 论文 section | 实验 | 证据 | 状态 | 图表 | 备注 |
|---|---|---|---|---|---|---|---|
| C0 | Context 应作为持久、可寻址的一等对象，而不是一次检索的临时结果。 | 1 Intro / 2 Related | 文献 + 设计 | L1 | `CONCEPTUAL` | — | 立场性主张；不能当实证结论 |
| C1 | 统一的信息模型可以在不复制原文的前提下表示 Raw / Structured Object / Context / Cluster / Relation，并支持同一对象多 Cluster 归属。 | 3 Design / 6.1 | `RD-01-001` / `RD-01-002` / `RD-01-003`（已完成）；`RD-02-*` / `RD-03-*`（计划） | L3 | `IN_PROGRESS` | Fig 1 | 组合 + 全类型/Raw 不可变 + 生命周期守卫通过；仍 PGlite/L3，未到 L4 |
| C2 | 带 Subject / Scope / Purpose / Boundary / Freshness / Access 的 Context Contract，能让一个 Context 服务至少两类任务而不复制成员。 | 3.3 / 6.1 | `RD-04-001` / `RD-04-002`（Boundary）/ `RD-04-003`（Freshness L2）/ `RD-04-004`（Access）/ `RD-04-005`（Relations） | L3 | `IN_PROGRESS` | Fig 1 | 9/9 字段已最小实现（Freshness 未接入 DTO/API）；关系无生命周期联动 |
| C3 | 在 5 个真实任务上，task-aware assembled Context 相对 naive retrieval 提高任务完成质量，且 token 成本在预设预算内。 | 5 / 6.2 | `RD-05-001` / `RD-11-001`（仪器+代理基线）/ `RD-11-002`（待做：Agent/判官） | L3 | `IN_PROGRESS` | Fig 3 / Table 1 | 代理基线：组装与 keyword 基线同覆盖、chars 1/3.5、额外给冲突+边界；任务质量仍待测 |
| C4 | 在 20 条真实查询基线上，PostgreSQL FTS 相对子串检索有明确提升；只有 FTS 仍不足时，语义/混合检索才值得引入。 | 5.4 / 6.3 | `RD-06-001`（基线 C11）/ `RD-06-002`（FTS 对比） | L4 | `SUPPORTED` | Table 2 | FTS recall@5 0.30→0.45、precision 同增、护栏通过；「FTS 仍不足→向量」部分仍 `OPEN` |
| C5 | 六能力 Context Interface（Discover / Read / Search / Write(proposal) / Reference / Freshness）能让至少 3 个宿主完成真实任务，且写操作 100% 走 proposal。 | 3.6 / 6.3 | `RD-07-*` / `RD-08-*` | L0 | `PLANNED` | Table 3 | 宿主差异需记录；越权 = 0 |
| C6 | Permission Matrix + 拒绝优先测试能把未授权访问降到 0；四种变更语义（Append / Correct / Supersede / Conflict）能保留历史并让冲突可见。 | 3.7 / 6.4 | `RD-09-*` / `RD-10-*` | L0 | `PLANNED` | Table 4 | 治理与演化可分开报告 |
| C7 | 两个不同模型/宿主的 Agent 能围绕同一 Cluster 继续工作，不共享内部状态，重复劳动/交接成本有可测量变化，越权 = 0。 | 5.7 / 6.5 | `RD-12-*` | L0 | `PLANNED` | Table 5 | 需要「只共享原文」vs「投影+边界+引用」对照 |
| C8 | GSC 的贡献是持久、可治理、可共享的 Context Infrastructure，与模型 Memory、RAG、Agent Runtime 有明确边界。 | 2 / 7 / 9 | 文献 + 设计 + 实证 | L1 | `CONCEPTUAL` | — | 由 C1–C7 的实证结果支撑，不单独当效果结论 |
| C9 | 数据分类/保留矩阵与真实备份 → 丢失 → 恢复演练能保住 item、原文、关系与事件。 | 3.1 / 6.1 | `RD-02-001` | L3 | `IN_PROGRESS` | Table 6 / Appendix A | PGlite 目录备份；PostgreSQL/并发写入未覆盖 |
| C10 | batch ingestion 的 `(external_id, content_hash)` 幂等能避免重复 raw 与重复 source 锚点。 | 3.1 / 6.1 | `RD-03-001` | L3 | `IN_PROGRESS` | Table 7 / Appendix A | batch 3 tests pass；URL/file/sync 未全部覆盖 |
| C11 | 在当前子串检索实现上，20 条查询的 recall@5 = precision@5 = MRR = 0.30：检索只在查询词是原文逐字子串时命中。 | 5.4 / 6.3 | `RD-06-001` | L3 | `IN_PROGRESS` | Table 2 | 基线；是 C4 的比较前提，单次 fixture 尚未到 L4 |
| C12 | 规则版组装管线能为同一任务稳定产出可解释、带边界的 Context Pack（每个成员有理由、高相关落选有 why_not、boundary 必在），且只读、确定性、零 LLM。 | 3.4 / 5.2 / 6.2 | `RD-05-001` | L3 | `IN_PROGRESS` | Fig 2 / Table 1 | C3 的仪器；只证结构，不证质量提升 |

## 3. 从实验到 claim

实验卡必须填写：

```text
Claim ID: C3
Paper section: 6.2 / RQ2
Contribution: 主结果 / 支持性结果 / 负结果 / 系统契约
Evidence level: L4
Figure/Table: Table 1, Fig 3
```

规则：

- 一个实验只有一个**主** Claim ID；可以有多个 `Secondary claims`，但必须写清。
- 一个 Claim 可以有多个实验；`CLAIM_LEDGER.md` 的实验列用 `RD-*` 通配或列全。
- 实验结束后，把结果写进对应 claim 的 `证据` 与 `状态`；不要新建一个「更好看」的 claim。
- 如果实验结果与 claim 相反，状态改 `REFUTED`，不要删实验；论文写负结果。
- 如果实验不再服务论文，claim 标 `CUT` 并写原因；实验仍保留在 `experiments/`。

## 4. 升级检查

一个 claim 从 `PLANNED` 升到 `SUPPORTED`，必须同时满足：

- [ ] 至少一个 `ANSWERED` 实验，且不是 `INCONCLUSIVE`。
- [ ] 证据等级 ≥ L4。
- [ ] 主指标达到实验前写死的阈值。
- [ ] 护栏指标通过（越权 = 0、冲突不静默、恢复不丢数据等）。
- [ ] 代价可接受（token / 延迟 / 人工裁决）。
- [ ] 至少一次复跑，或一个真实任务/宿主验证（关键 claim 需 L5）。
- [ ] 结果数字能回到 run log 与 commit。
- [ ] 论文 section 已写出对应段落与图表。

任何一项不满足，就不能写 `SUPPORTED`。

## 5. Orphan 检查

每次更新本表后检查：

- [ ] 每个 `SUPPORTED` / `REFUTED` claim 都有实验 ID。
- [ ] 每个 `ANSWERED` 实验都有 Claim ID 或 `NON-PAPER` 理由。
- [ ] 没有 claim 引用不存在的实验。
- [ ] 没有实验同时主报两个互相矛盾的 claim。
- [ ] `CUT` claim 的实验仍保留结果。

## 6. 当前状态

- 14 个实验目录：14 个 `ANSWERED`（`RD-01-001/002/003`、`RD-02-001`、`RD-03-001`、
  `RD-04-001/002/003/004/005`、`RD-05-001`、`RD-06-001/002`、`RD-11-001`），0 个 `PLANNED`；
  **1 个 `SUPPORTED`（C4）**。
- C1 / C2 / C3 / C9 / C10 / C11 / C12 为 `IN_PROGRESS`（C3 为 L3 代理）；RD-04-003 freshness 为 L2；
  C4 为 `SUPPORTED` / L4；C5 / C6 / C7 为 `PLANNED`；C0 / C8 为 `CONCEPTUAL`。
- 领域 04：九个 Context Contract 字段全部最小实现（C2 仍 `IN_PROGRESS`）。
- 检索：`RD-06-001` 子串基线 recall@5 = 0.30；`RD-06-002` FTS 0.45（+0.15，L4）。
- 组装：`RD-05-001` 规则版 `assembleContext`（C12，L3）；`RD-11-001` 评估 Harness 5 任务 × 3 条件
  （+ keyword/FTS 敏感性）：整句检索覆盖 0，keyword 基线覆盖 1.0 @786 字符，组装覆盖 1.0 @222.6 字符
  且冲突 5/5、边界 5/5（C3 代理，L3）。
- 下一个动作：`RD-11-002`（Agent / LLM judge + 错误决策指标 → 任务质量 L4）；或 07/08 宿主接入、
  09/10 治理演化、12 共享。