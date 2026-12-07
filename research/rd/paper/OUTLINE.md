# Paper Outline

Status: `PROPOSED` · 正文: 未开始 · 结果: 0 · Last updated: 2026-12-07
Parent: [`README.md`](README.md) · Claims: [`CLAIM_LEDGER.md`](CLAIM_LEDGER.md)

## 1. 工作标题

候选（提交前由作者确认）：

1. **Global Shared Context: A Persistent, Governed Context Infrastructure for Human–AI Collaboration**
2. **Beyond Retrieval: Evaluating Task-Aware, Governed Context Assembly for AI Agents**
3. **Context That Outlives the Session: Identity, Governance, and Sharing in GSC**

工作副标题固定强调：**infrastructure + evaluation**，不是「一个更好的 RAG」。

## 2. 一句话论点

GSC 把 Context 从「一次检索结果」变成**持久、可寻址、可治理、可共享的基础设施**；
论文要证明这种基础设施在任务完成、检索、Agent 接入、长期演化和多 Agent 共享上，
相对朴素检索/临时上下文有可测量价值，并说明它的代价与边界。

## 3. 摘要骨架（暂无数值）

> Human–AI work produces context that dies with each session. Existing retrieval systems
> return relevant passages, but do not provide persistent identity, explicit membership,
> provenance, governance, or shared evolution. We present GSC, a local-first context
> infrastructure that separates raw information, structured objects, contexts, and
> proposals. We evaluate GSC on [N] tasks under no-context, naive-retrieval, and
> assembled-context conditions, and report [results pending]. We further evaluate
> retrieval baselines, agent integration across [N] hosts, permission and change
> semantics, and a two-agent sharing experiment. Our results show [to be filled];
> we discuss [costs, failure modes, and boundaries]. GSC is not a model memory,
> a RAG replacement, or an agent runtime.

**规则**：摘要里的每个数字必须在 Results 里有对应表格/图；没有结果时保留
`[results pending]`，不得编造。

## 4. Section ↔ Domain ↔ Claim

| Section | 作用 | 领域 | Claims | 主要实验 | 状态 |
|---|---|---|---|---|---|
| 1 Introduction | 问题、缺口、贡献 | 00 | C0 | — | `PLANNED` |
| 2 Related Work | RAG、Context Engineering、Agent Memory、多 Agent | — | C0 / C8 | 文献综述 | `PLANNED` |
| 3 GSC Design | 信息模型、Context 组织、组装、检索、接口、治理、演化 | 01–04, 05, 06, 07, 09, 10 | C1 / C2 / C4 / C5 / C6 / C9 | 设计 + 契约测试 | `IN_PROGRESS`（C1 L3） |
| 4 Research Questions | 5 个问题与可证伪假设 | 01–13 | C1–C10 | — | `PLANNED` |
| 5 Experimental Setup | fixtures、条件、指标、模型、复现 | 05 / 06 / 11 / 12 | C3–C7 | 全部实证实验 | `PLANNED` |
| 6 Results | 对照结果、负结果、代价 | 05 / 06 / 07 / 09 / 10 / 11 / 12 | C1–C7 | 全部实证实验 | `PLANNED` |
| 7 Discussion | 什么成立、什么不成立、为什么 | 全部 | C1–C8 | — | `PLANNED` |
| 8 Threats to Validity | 样本、LLM judge、宿主差异、过拟合 | 11 / 12 | — | — | `PLANNED` |
| 9 Conclusion | 贡献与边界 | 全部 | C0–C8 | — | `PLANNED` |
| Appendix A | 契约与数据模型 | 01–04, 09, 10 | C1 / C2 / C6 | 设计 | `PLANNED` |
| Appendix B | Prompts / fixtures / 复现命令 | 05 / 06 / 11 / 12 | C3–C7 | 全部 | `PLANNED` |
| Appendix C | 负结果与失败案例 | 全部 | — | 全部 | `PLANNED` |

## 5. 各节写什么

### 1 Introduction

- 问题：会话结束，Context 消失；文档库只存内容，不存身份、边界、治理和演化。
- 缺口：RAG 解决「找一段」，不解决「为任务构建、长期维护、授权共享」。
- 贡献（按证据最终确定）：
  1. 一个持久 Context 的信息模型与 Context Contract；
  2. 一个 task-aware assembly pipeline 与可解释的 Context Pack；
  3. 一个可复现的 Context 评估协议（5 任务 × 3 条件）；
  4. 一个跨宿主 Agent Interface 与本地 artifact 规则；
  5. 权限 / 变更语义与两 Agent 共享实验。
- 明确非目标：不是 Agent 大脑、不是通用记忆、不是 RAG 替代。

### 2 Related Work

按主题组织，不按论文流水账：

1. Retrieval-Augmented Generation / retrieval evaluation.
2. Context engineering / prompt context / long-context agents.
3. Agent memory / persistent memory / external cognitive state.
4. Knowledge bases, information models, provenance, versioning.
5. Multi-agent collaboration, shared context, conflict resolution.
6. Evaluation of agent tasks, LLM judges, reproducibility.

每个主题至少回答：GSC 借了什么、不同在哪、论文要验证哪一点。
引用必须来自真实检索；规则见 [`REFERENCES.md`](REFERENCES.md)。

### 3 GSC Design

- 3.1 Design goals and non-goals.
- 3.2 Information model: Raw / Chunk / Structured Object / Context / Cluster / Meta Tag / Relation.
- 3.3 Context Contract: Subject / Scope / Purpose / Owner / Members / Boundary / Freshness / Access.
- 3.4 Context Assembly: intent → candidate → filter → rank → compress → package → deliver;
  reason / why_not / boundary / ref.
- 3.5 Retrieval: substring baseline → FTS → semantic/hybrid only if justified.
- 3.6 Agent Interface: Discover / Read / Search / Write(proposal) / Reference / Freshness.
- 3.7 Governance and evolution: permission matrix, deny-first tests, four change semantics.
- 3.8 What GSC deliberately does not do.

**注意**：设计节只描述已实现/已冻结的契约；`PROPOSED` 设计稿要标出来，不能写成已上线。

### 4 Research Questions

| RQ | 问题 | Claim | 实验 |
|---|---|---|---|
| RQ1 | Context 如何表示和组织？ | C1 / C2 | 01 / 04 |
| RQ2 | 如何根据任务动态构建 Context？ | C3 | 05 / 11 |
| RQ3 | Agent 如何发现和调取 Context？ | C4 / C5 | 06 / 07 / 08 |
| RQ4 | Context 如何在长期使用中演化？ | C6 | 09 / 10 |
| RQ5 | 多个 Agent 如何共享 Context？ | C7 | 12 |

### 5 Experimental Setup

- 5.1 Tasks: 写方案、做取舍、查来源、发现冲突、交接（5 个）。
- 5.2 Conditions: No Context / Naive Retrieval / Assembled Context；第四条件
  Assembled + Boundary 在基线后加。
- 5.3 Metrics: 任务完成质量、关键遗漏、错误决策、token、引用准确率、人工裁决耗时。
- 5.4 Retrieval baseline: 20 条查询、golden、recall@k / precision@k / MRR / token。
- 5.5 Agent hosts: 至少 3 家；集成耗时、首次正确率、token、提案接受率、越权次数。
- 5.6 Governance: 权限矩阵、拒绝优先测试、撤销后访问、跨 Cluster 推断。
- 5.7 Sharing: 两 Agent、同一 Cluster、重复读取/冲突/越权/交接时间。
- 5.8 Reproducibility: code commit、fixtures、prompts、模型版本、seeds、raw logs。

### 6 Results

按 claim 组织，不按实验流水账：

- 6.1 RQ1: information model / Context Contract (C1 / C2).
- 6.2 RQ2: assembly vs naive retrieval (C3).
- 6.3 RQ3: retrieval baseline + agent interface (C4 / C5).
- 6.4 RQ4: governance and evolution (C6).
- 6.5 RQ5: two-agent sharing (C7).
- 6.6 Negative results and failure modes.
- 6.7 Cost: token, latency, human adjudication.

每个表/图必须标注：实验 ID、run ID、commit、fixture 版本。

### 7 Discussion

- 哪些 claim 成立、哪些被削弱、哪些不成立。
- 为什么：是 Context 的问题、模型能力的问题，还是任务/评估的问题。
- 代价：token、集成成本、人工裁决、权限复杂度。
- 与 RAG / Agent Memory / Agent Runtime 的边界。

### 8 Threats to Validity

- 任务数量与代表性；单模型/单宿主偏差。
- LLM judge 偏差；rubric 主观性。
- 过拟合 benchmark；只测熟悉场景。
- 实现与环境差异；PGlite vs PostgreSQL。
- 共享实验的样本量；语义兼容的操作化。

### 9 Conclusion

- 回到一句话论点：GSC 作为持久、可治理、可共享的 Context Infrastructure 是否成立。
- 只写有证据的部分；未验证的写进 future work，不写进结论。

## 6. 图表计划

| ID | 类型 | 内容 | 来源实验 | 状态 |
|---|---|---|---|---|
| Fig 1 | 方法图 | GSC 信息模型与 Context 生命周期 | 01–04 | `PLANNED` |
| Fig 2 | 方法图 | Assembly 七段管线与 Context Pack | 05 | `PLANNED` |
| Fig 3 | 结果图 | 三种 Context 条件的任务质量 / token | 11 | `PLANNED` |
| Table 1 | 结果表 | 5 任务 × 3 条件主指标 | 11 | `PLANNED` |
| Table 2 | 结果表 | 20 查询检索基线 vs FTS | 06 | `PLANNED` |
| Table 3 | 结果表 | 3 宿主接入与提案/越权 | 07 | `PLANNED` |
| Table 4 | 结果表 | 权限拒绝测试与变更语义 | 09 / 10 | `PLANNED` |
| Table 5 | 结果表 | 两 Agent 共享重复/冲突/交接 | 12 | `PLANNED` |

图表规范：读 `orx-figures`；矢量优先；图题放 caption，不放图内标题；每个图能由
fixture + 脚本复现。没有结果的图不画假曲线。

## 7. 写作顺序

1. 先写 Design 与 Experimental Setup（不依赖结果）。
2. 每个实验 `ANSWERED` 后，立即写对应 Results 小节与图表。
3. 结果稳定后写 Discussion / Threats。
4. 最后写 Introduction / Abstract / Conclusion（避免提前承诺）。
5. 所有 claim 在 `CLAIM_LEDGER.md` 变成 `SUPPORTED` / `REFUTED` / `INCONCLUSIVE` 后，
   才进入 P3 草稿门。

## 8. 论文不写什么

- 不写没有 run 的数字。
- 不写没有实验支撑的「更好」。
- 不写 13 个领域都已解决。
- 不把 `PROPOSED` 设计写成已实现产品。
- 不把 AlphaXiv screening 说成同行评审。
- 不把 GSC 写成 Agent 大脑、通用记忆库或 RAG 替代品。