# Part VII — 研发优先级与依赖关系

> Status: `PROPOSED` · 对应总览 [README.md](README.md)
>
> 13 个方向是研发地图，不是 13 个并行开发任务。这一份给出建议的阶段、依赖、
> 启动顺序和决策门。任何阶段顺序调整都要记录在 `DECISION_LOG.md`。

## 1. 总原则

1. **先地基，后能力。** 信息模型、数据管理、采集没有稳定，Context 组装和 Agent
   接入会反复返工。
2. **先纵向切片，后平台化。** 一个真实任务端到端跑通，比一层未完成的基础设施更有价值。
3. **先基线，后新技术。** 检索先有评估集和子串/FTS 基线，再考虑向量/混合。
4. **研究项先写问题，不先写功能。** Context Assembly、Evaluation、Multi-Agent 要有
   可证伪的实验设计。
5. **不跳过治理与演化。** 它们会反向约束数据模型；可以分阶段实现，但不能假设
   「以后再加」。

## 2. 阶段与依赖

| 阶段 | 目标 | 领域 | 依赖 | 退出信号 |
|---|---|---|---|---|
| **Phase 01 — Information Foundation** | 可靠的信息对象、数据模型、Context 组织 | 01–04 | 无（现有代码基础） | 能保留、寻址、组织、追溯；模型不依赖 Agent 框架 |
| **Phase 02 — Context Engine** | 证明能根据任务构建有用 Context | 05–06 + 11 | Phase 01 | 同一任务在不同 Context 条件下有可测量差异 |
| **Phase 03 — Agent Integration** | 外部 Agent 持续使用 GSC | 07–08 | Phase 01–02 | 3 个宿主完成真实任务；写只走 proposal |
| **Phase 04 — Governance & Evolution** | 长期运行与多 Agent 使用可靠 | 09–10 | Phase 01–03 | 权限矩阵、变更语义、冲突处理可测试 |
| **Phase 05 — Shared Agent Context** | 多 Agent 围绕共同 Context 协作 | 12 | Phase 03–04 | 两 Agent 共享实验；冲突可见、可裁决 |
| **Phase 06 — Cognitive Context Infrastructure** | 长期基础设施价值 | 13 | Phase 05 + 独立研究 | 立场论文 + 可证伪问题 + 非目标 |

### 依赖图

```text
01 Information Modeling
        │
        ├── 02 Data Management
        │         │
        │         └── 03 Information Ingestion
        │                   │
        └───────────────────┴── 04 Context Organization
                                      │
                                      ├── 06 Context Retrieval ──┐
                                      │                          │
                                      └── 05 Context Assembly ───┼── 11 Context Evaluation
                                                                 │
                                                                 ├── 07 Agent Integration Layer
                                                                 │         │
                                                                 │         └── 08 Local Context Runtime
                                                                 │
                                                                 ├── 09 Context Governance
                                                                 │         │
                                                                 │         └── 10 Context Evolution
                                                                 │
                                                                 └── 12 Shared Context
                                                                           │
                                                                           └── 13 Cognitive Context
```

说明：

- **06 Retrieval 与 05 Assembly 可以并行启动**，但都需要 04 的 Context 组织基础。
- **11 Evaluation 应该从 Phase 02 就开始**，不是等 05/06 做完才评估。
- **07/08 可以在 Phase 02 期间做接入原型**，但正式验收要等 Context 质量有基线。
- **09/10 的模型设计应在 Phase 01 就考虑**，实现可以后置。
- **12/13 是长期方向**，不阻塞前四个阶段。

## 3. 最需要优先解决的五个研究问题

| 优先级 | 研究问题 | 为什么重要 | 第一个实验 | 主要风险 |
|---|---|---|---|---|
| 01 | **Context 应该如何表示和组织？** | 决定整个数据模型 | 为 3 类对象写模型不变量 + 跨类型引用测试 | 本体论爆炸、JSONB 化 |
| 02 | **如何根据任务动态构建 Context？** | 决定 GSC 是否真正有用 | 同一任务跑「无 Context / 朴素检索 / 组装」三组 | 过度压缩、假完整 |
| 03 | **Agent 如何高效发现和调取 Context？** | 决定外部接入能力 | 20 条真实查询基线 + 一家宿主真机接入 | 工具增殖、宿主碎片化 |
| 04 | **Context 如何在长期使用中演化？** | 决定系统能否持续可靠运行 | 四种变更语义 + 各一个真实案例 | 静默覆盖、冲突疲劳 |
| 05 | **多个 Agent 如何共享 Context？** | 决定 GSC 的基础设施价值 | 两 Agent 同一 Cluster 实验 | 语义漂移、协调开销 |

## 4. 建议的启动顺序

不是时间表，是依赖顺序。每一步都应该是一个可验证的纵向切片。

### 第一批：地基

1. **01 模型不变量**：为 Raw / Chunk / Structured Object / Context / Cluster / Meta Tag /
   Relation 写身份、生命周期、来源、关系规则。
2. **02 数据分类与保留矩阵**：关系型 / JSONB / Object Storage 的边界；备份恢复演练。
3. **03 Ingestion Envelope**：来源、来源引用、内容哈希、原文、切块、提案的统一契约。

**完成信号**：同一信息采集两次不重复；对象可跨 Cluster 引用；恢复演练通过。

### 第二批：Context 组织与检索基线

4. **04 Context Contract**：Subject / Scope / Purpose / Owner / Members / Boundary /
   Freshness / Access。
5. **06 Retrieval Baseline**：20 条查询、golden 结果、子串基线、FTS 对比。
6. **11 Evaluation Harness v0**：5 个任务、3 个条件、指标定义、报告格式。

**完成信号**：一个真实 Context 能服务两个任务；检索有基线数字；评估可复跑。

### 第三批：组装与 Agent 接入

7. **05 Context Pack v0**：候选 → 过滤 → 排序 → 压缩 → 理由/边界/引用。
8. **07 Context Interface v1**：Discover / Read / Search / Write(proposal) / Reference /
   Freshness；一家宿主真机验证，Phase 03 退出前补齐三家。
9. **08 Local Artifact Contract**：绑定、上下文包、`ref`、过期检测；不做 daemon。

**完成信号**：Agent 在任务开始时拿到「先读三条」；写只走 proposal；一家宿主可复现，
Phase 03 退出前三家可复现。

### 第四批：治理与演化

10. **09 Permission Matrix**：principal × resource × action；拒绝优先测试。
11. **10 Change Semantics**：Append / Correct / Supersede / Conflict；各一个案例。

**完成信号**：未授权访问 0；冲突不静默合并；历史可重建。

### 第五批：共享与长期研究

12. **12 Two-Agent Experiment**：同一 Cluster，两个不同 Agent，记录重复/冲突/越权/交接。
13. **13 Position Paper**：文献综述 + 可证伪问题 + 非目标。

**完成信号**：共享实验有数据；认知方向有边界，不变成产品承诺。

## 5. 决策门

在进入下一阶段前，至少回答：

| 决策门 | 必须回答 | 不通过时 |
|---|---|---|
| **G1 → Phase 02** | 信息对象是否稳定？采集是否幂等？Context 成员是否可解释？ | 回到 01–04，不启动 Assembly |
| **G2 → Phase 03** | 是否有 Context Pack v0？是否有评估基线？ | 继续 05/06/11，不扩大 Agent 接入 |
| **G3 → Phase 04** | 是否有至少 3 个宿主的真实任务数据？写是否只走 proposal？ | 修接入，不启动治理扩展 |
| **G4 → Phase 05** | 权限矩阵是否可执行？变更语义是否可测试？ | 补 09/10，不启动多 Agent 共享 |
| **G5 → Phase 06** | 是否有共享实验数据？是否有明确非目标？ | 保持研究，不做产品承诺 |

## 6. 可以并行的产品线

研发地图不等于「停掉产品」。以下工作可以并行，但不能违反研究结论：

- Light Up 的采集体验、来源类型、审阅流程。
- Cluster / Meta Tag 的组织体验。
- Sync 的连接器与调度。
- API / MCP / CLI 的稳定性与诊断。
- 共享/权限的现有能力完善。
- 文档、测试、可观测性、备份恢复。

**不能并行绕过**：

- 不要在 01 模型不变量未定时，新增大量对象类型。
- 不要在 06 检索基线未定时，引入向量库。
- 不要在 05 组装契约未定时，让 Agent 直接依赖某个投影字段。
- 不要在 09 权限矩阵未定时，扩大共享范围。
- 不要在 10 变更语义未定时，允许 Agent 直接更新事实。

## 7. 现在明确不做

除非有明确需求和批准，当前阶段不做：

- 向量数据库、图数据库。
- 队列、微服务、分布式基础设施。
- 自主抽取/自主验证/自主合并。
- 完整多 Agent 协作协议。
- 企业级权限/组织/审批流。
- 「让 Agent 拥有记忆」这类不可证伪的产品承诺。
- 本地第二套记忆库/索引/daemon。

## 8. 把一个领域变成工作：七要素任务卡

每个领域开工前，按 `AGENTS.md` §3 写：

1. **Purpose** — 解决什么真实问题。
2. **Scope** — 包含什么。
3. **Interacts with** — 具体文件/模块/对象。
4. **Does not own** — 明确边界。
5. **User flow** — 具体动作，屏幕到屏幕。
6. **Minimum implementation** — 最小可用版本。
7. **Test method** — 命令或手动检查，预期结果。

模板：

```markdown
### <领域/任务名>

1. Purpose:
2. Scope:
3. Interacts with:
4. Does not own:
5. User flow:
6. Minimum implementation:
7. Test method:
```

> 没有任务卡，不开始写代码。没有验证，不声称完成。
