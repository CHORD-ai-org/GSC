# GSC — Technical R&D Map

> Status: `PROPOSED` · 2026-12-05
>
> 这是 GSC 的研发地图，不是已批准的执行计划。阶段顺序、范围和优先级需要逐项确认；
> 未确认前，不按 `DECIDED` 执行。现有实现以代码为准；本文与代码冲突时，先记录到
> `KNOWN_ISSUES.md`，再修正文档。

## 0. 一句话

GSC 的目标不是「把信息存进 PostgreSQL」，而是让信息成为 Agent 能够**理解、调取、使用、更新和共享**的 Context。

## 1. 主线

```text
Information → Structure → Context → Retrieval → Agent Integration → Evolution → Shared Intelligence
```

| 阶段 | 一句话 | 关键问题 |
|---|---|---|
| Information | 保留原始信息与来源 | 信息以什么形式存在？ |
| Structure | 给信息身份、类型、关系和标签 | 如何让信息可寻址、可理解？ |
| Context | 围绕 Subject / Scope / Purpose 组织信息 | 哪些信息属于同一个 Context？ |
| Retrieval | 为具体任务找到正确的信息 | Agent 如何找到、并知道自己找到了什么？ |
| Agent Integration | 让外部 Agent 持续使用 GSC | 如何让 GSC 成为 Context Foundation，而不只是一个工具？ |
| Evolution | 让 Context 随认知、项目和环境变化 | 新信息与旧信息冲突时怎么办？ |
| Shared Intelligence | 让人和多个 Agent 围绕同一份 Context 协作 | 不同 Agent 如何共享同一份 Context？ |

## 2. 五个层次

| 层 | 领域 | 回答的问题 |
|---|---|---|
| 信息基础设施 | 01–03 | 信息以什么形式存在，如何可靠地进来、存住、追溯 |
| 上下文工程 | 04–06 | 如何组织、构建、检索真正有用的 Context |
| Agent 接入 | 07–08 | 外部 Agent 如何发现、理解、使用、回写 GSC |
| 治理与演化 | 09–10 | 谁可以用、如何长期可靠地变化 |
| 长期研究 | 11–13 | 如何评估、共享，并走向机器认知基础设施 |

## 3. 十三个研发领域

其中 **01–10 是核心研发领域，11–13 是长期研究方向**；Part I–V 对应五个层次，
Part VI–VII 对应产品工作与优先级，08 是现状对照。

| # | 领域 | 核心问题 | 主要产出 | 阶段 | 现状 |
|---|---|---|---|---|---|
| 01 | **Information Modeling** 信息建模 | 不同来源的信息如何统一表示？ | 统一对象模型 + 演进规则 | Phase 01 | 部分落地 |
| 02 | **Data Management** 数据管理 | 如何长期存在且可追溯、可修改、可演化？ | Schema / 存储 / 版本 / 生命周期 | Phase 01 | 部分落地 |
| 03 | **Information Ingestion** 信息采集与导入 | 信息如何进入 GSC？ | 采集 / 导入 / 同步 / 切块 / 标准化 | Phase 01 | 部分落地 |
| 04 | **Context Organization** 上下文组织 | Context 应该如何构建？ | Context / Cluster / Tag / 成员关系 | Phase 01 | 部分落地 |
| 05 | **Context Construction & Assembly** 上下文构建与组装 | 如何为具体任务构建真正有用的 Context？ | 选择 / 过滤 / 排序 / 压缩 / 分层 | Phase 02 | 早期 |
| 06 | **Context Retrieval** 上下文检索 | Agent 如何找到正确的信息？ | 关键词 / 全文 / 语义 / 关系 / 混合检索 | Phase 02 | 部分落地（关键词基线） |
| 07 | **Agent Integration Layer** Agent 接入层 | 如何让 Agent 持续把 GSC 当作 Context Foundation？ | API / MCP / SDK / CLI / 适配器 / 工作流 | Phase 03 | 部分落地 |
| 08 | **Agent-side Context Runtime** 端侧上下文工具 | GSC 如何进入 Agent 的实际工作环境？ | 本地绑定 / 上下文包 / 缓存 / 变更检测 | Phase 03 | 早期 |
| 09 | **Context Governance** 上下文治理 | 谁可以读取、修改和共享某个 Context？ | 身份 / 权限 / 审计 / 撤销 | Phase 04 | 部分落地 |
| 10 | **Context Evolution** 上下文演化 | Context 如何长期可靠地变化？ | 版本 / 冲突 / 过时 / 确认 | Phase 04 | 部分落地 |
| 11 | **Context Evaluation** 上下文质量评估 | Context 是否真正帮助 Agent 完成任务？ | 基准 / 指标 / 实验 | Phase 02 + 长期 | 未开始（有评估底座） |
| 12 | **Shared Context & Multi-Agent Collaboration** 共享上下文与多 Agent 协作 | 不同 Agent 如何共享同一份 Context？ | 共享上下文 / 语义兼容 / 冲突解决 | Phase 05 | 早期 |
| 13 | **Context Infrastructure for Machine Cognition** 机器认知基础设施 | Context Infrastructure 的长期价值是什么？ | 持久认知上下文 / 外部认知状态 | Phase 06 | 未开始（概念方向） |

> 现状是 2026-12-04 的快照，详细证据与缺口见 [08-current-state.md](08-current-state.md)。
> 「早期」表示已有原型或局部实现，但尚未形成完整闭环；「未开始」表示只有方向、设计或评估底座，没有对应实现。
> 领域 05 设计稿：[`../../CONTEXT_ASSEMBLY_DESIGN.md`](../../CONTEXT_ASSEMBLY_DESIGN.md)（`PROPOSED`，2026-12-05）。

## 4. 研发阶段

| 阶段 | 目标 | 领域 | 退出信号 |
|---|---|---|---|
| **Phase 01 — Information Foundation** | 建立可靠的信息对象、数据模型和 Context 组织基础 | 01–04 | 能保留、寻址、组织、追溯；模型不依赖某个 Agent 框架 |
| **Phase 02 — Context Engine** | 证明 GSC 能根据实际任务构建有用的 Context | 05–06 + 11 | 同一任务在不同 Context 条件下有可测量的质量差异 |
| **Phase 03 — Agent Integration** | 让外部 Agent 真正接入并持续使用 GSC | 07–08 | 至少 3 个宿主完成真实任务；写操作只走 proposal |
| **Phase 04 — Governance & Evolution** | 保证 Context 在长期运行和多 Agent 使用中可靠演化 | 09–10 | 权限矩阵、变更语义、冲突处理可测试 |
| **Phase 05 — Shared Agent Context** | 验证不同 Agent 如何围绕共同 Context 协作 | 12 | 两个 Agent 共享一个 Cluster，冲突可见、可裁决 |
| **Phase 06 — Cognitive Context Infrastructure** | 探索 GSC 更长期的基础设施价值 | 13 | 立场论文 + 可证伪的研究问题，不是产品承诺 |

**重要**：13 个方向是研发地图，不是 13 个并行开发任务。阶段顺序和依赖见
[07-priorities-and-dependencies.md](07-priorities-and-dependencies.md)。

## 5. 最需要优先解决的五个研究问题

| 优先级 | 研究问题 | 为什么重要 | 第一个实验 |
|---|---|---|---|
| 01 | Context 应该如何表示和组织？ | 决定整个数据模型 | 为 3 类对象写「模型不变量」与生命周期表，跑一组跨类型引用测试 |
| 02 | 如何根据任务动态构建 Context？ | 决定 GSC 是否真正有用 | 同一任务跑「无上下文 / 朴素检索 / 组装上下文」三组对比 |
| 03 | Agent 如何高效发现和调取 Context？ | 决定外部接入能力 | 20 条真实查询的检索基线 + 一家宿主真机接入 |
| 04 | Context 如何在长期使用中演化？ | 决定系统能否持续可靠运行 | 定义 append / correct / supersede / conflict 四种变更并各写一个案例 |
| 05 | 多个 Agent 如何共享 Context？ | 决定 GSC 的基础设施价值 | 两个 Agent 围绕同一 Cluster 工作，统计重复、冲突、越权 |

## 6. 三条边界

1. **GSC 不等于 WAM。** GSC 必须能够独立运行；WAM 只是未来可以使用 GSC 的 Agent Framework 之一。
2. **GSC 不等于 RAG。** 检索只是其中一个环节；核心是持久化、组织、构建、治理和共享 Context。
3. **GSC 不等于 Agent。** GSC 提供 Context Infrastructure，不负责替 Agent 决定如何推理、规划和行动。

补充：**Global 描述的是环境范围，不是无限制访问。** 权限模型可以分阶段实现，但数据模型不能暗示「所有人可见」。

## 7. 怎么读这个文件夹

**先看总计划建立全局，再看分册。** 总计划用布局图回答「全貌、先后、依赖、边界」；
分册展开每个领域的具体工作、缺口和第一个纵向切片。

| 文件 | 回答什么 |
|---|---|
| [00-master-plan.md](00-master-plan.md) | 总计划：26 张布局图覆盖系统、信息、流程、权限、状态与路线 |
| [01-information-foundation.md](01-information-foundation.md) | 信息基础设施：建模、数据管理、采集（01–03） |
| [02-context-engineering.md](02-context-engineering.md) | 上下文工程：组织、构建与组装、检索（04–06） |
| [03-agent-integration.md](03-agent-integration.md) | Agent 接入：接入层、端侧运行时（07–08） |
| [04-governance-evolution.md](04-governance-evolution.md) | 治理与演化：权限、版本、冲突（09–10） |
| [05-research-validation.md](05-research-validation.md) | 长期研究：评估、共享、机器认知（11–13） |
| [06-product-workstreams.md](06-product-workstreams.md) | 当前产品研发工作与已有基础（Part VI） |
| [07-priorities-and-dependencies.md](07-priorities-and-dependencies.md) | 阶段、依赖、启动顺序与决策门（Part VII） |
| [08-current-state.md](08-current-state.md) | 2026-12-04 的代码/文档现状对照 |

## 8. 使用规则

- **每个领域开工前**，先按 `AGENTS.md` §3 写七要素任务卡：Purpose、Scope、Interacts with、
  Does not own、User flow、Minimum implementation、Test method。
- 只用四种状态：`DECIDED` / `PROPOSED` / `OPEN` / `DEFERRED`。
- 不把 `PROPOSED` 或 `OPEN` 当作 `DECIDED` 执行。
- 每个有意义的阶段结束后，更新 `IMPLEMENTATION_STATUS.md`、受影响的领域文档、
  `DECISION_LOG.md`（决策变化时）和 `KNOWN_ISSUES.md`（出现限制时）。
- 优先做**完整纵向切片**，不先铺一个很大的未完成基础设施层。
- MVP 不引入向量库、图数据库、队列、微服务或自主抽取/验证；需要时先证明必要性并获批。
- 任何机器写入只走 proposal；提案制是产品铁律，不因 Agent 接入而放宽。

## 9. 术语速查

| 术语 | 一句话 |
|---|---|
| **Raw Information** | 原始信息及其来源；原文逐字保留 |
| **Chunk** | 最小信息单元，带语义名称；可以是 raw，也可以是 object |
| **Structured Object** | 具有明确类型和属性的信息对象（Concept / Decision / Hypothesis / Methodology / EvidenceReference） |
| **Context** | 围绕 Subject、Scope、Purpose 组织的信息集合，有显式成员和边界 |
| **Cluster** | 具有内在联系的项目、主题或研究空间；一个对象可以属于多个 Cluster |
| **Meta Tag** | 三层标签（group → tag → typed parameters），表达思维方式、用户画像、主题等语义 |
| **Relation** | 不同信息对象之间的类型化关系（如 `derived_from`、`references`、`related_to`） |
| **Context Assembly** | 根据任务从长期积累中构建一个适合当前 Agent 使用的 Context |
| **Context Retrieval** | 找到与请求相关的信息；不只是相似度，还包括完整性、时效性和可解释性 |
| **Agent Integration Layer** | 把 API、MCP、SDK、CLI、身份、工具和工作流整合起来的完整接入体系 |
| **Local Context Runtime** | Agent 端侧的上下文访问、绑定、缓存、发现和同步机制 |
| **Context Governance** | 身份、权限、审计、共享和撤销机制 |
| **Context Evolution** | Context 的更新、版本、冲突、过时和认知修正 |
| **Shared Context** | 多个授权参与者共同使用的 Context；不等于无限制访问 |
| **Context Evaluation** | 判断 Context 是否真正帮助 Agent 完成任务，而不只是「检索到了」 |

## 10. 文档维护

- **Last updated**: 2026-12-06（新增总计划 `00-master-plan.md`；三个交互式任务/研发视图 artifact
  `tasks-dashboard.html` / `tasks-checklist.html` / `research-plan.html`）。
- **交互式视图**：`tasks-dashboard.html` 按层展示 13 个领域、6 个阶段、5 个研究问题和
  6 个下一步；`tasks-checklist.html` 把 13 个领域 + 5 个研究实验 + 6 条产品线 + 5 个决策门
  共 29 项排成逐条清单；`research-plan.html` 用「研发什么 / 如何研发」两轴回答试验对象、
  第一切片、完成信号、风险与决策门。勾选 / 关注只存本机浏览器，不写仓库，也不改变
  `PROPOSED` 状态。
- **研发工作区**：[`research/rd/README.md`](../../research/rd/README.md) 把本文档集转成
  实验记录、产出规则与方法论；工作区为 `ACTIVE`，地图仍为 `PROPOSED`。
- **现状快照**：[08-current-state.md](08-current-state.md) 只代表 2026-12-04 的代码/文档状态，
  不具权威性；代码优先。
- **阶段或范围变化**：更新 [07-priorities-and-dependencies.md](07-priorities-and-dependencies.md)，
  并在 `DECISION_LOG.md` 记录。
- **术语变化**：更新本文件 §9 与 `INFORMATION_MODEL.md`，避免实现悄悄改写产品概念。
- **产品工作变化**：更新 [06-product-workstreams.md](06-product-workstreams.md)，不要只改散落的计划文档。
