# Part V — Research & Validation（科研与验证）

> Status: `PROPOSED` · 领域 11–13 · 对应总览 [README.md](README.md)
>
> 前十个领域主要定义研发工作；这三个方向需要长期持续研究。它们不是产品承诺，
> 也不应该用「感觉更好」来验收。

## 1. 为什么需要这一层

GSC 的核心主张是：

> 持久、结构化、可治理的 Context 能让 Agent 更好地完成任务。

这个主张必须被验证，否则 GSC 只是一个更复杂的文档库。验证不能只问
「能不能检索到」，还要问：

- 这些信息是否真正帮助 Agent 完成任务？
- 多个 Agent 能否共享同一份 Context？
- Context Infrastructure 的长期价值是什么？

---

## 11. Context Evaluation — 上下文质量评估

### 定位

判断 Context 是否真正帮助 Agent 完成任务，而不只是「检索到了」。

### 研究方向

- **Context Relevance**：内容是否与任务相关。
- **Context Completeness**：是否缺少完成任务所需的信息。
- **Context Consistency**：材料之间是否矛盾。
- **Context Freshness**：信息是否过时。
- **Context Retrieval Accuracy**：检索是否找对了。
- **Context Assembly Quality**：组装出的 Context 是否好用。
- **Context Utilization**：Agent 实际用了多少、怎么用。
- **Context Efficiency**：达到同样效果需要多少 token / 调用。

### 核心问题

1. 如何定义「任务完成质量」，而不依赖主观评分？
2. 如何区分「Context 不够」与「模型能力不够」？
3. 如何衡量「遗漏」：Agent 不知道自己缺什么，怎么测？
4. 如何衡量「错误决策」：是 Context 误导，还是模型推理错误？
5. 如何让评估可复现：同一任务、同一模型、同一 Context 条件？
6. 如何避免 benchmark 过拟合？

### 建议的 Benchmark 设计

同一 Agent、同一任务，在不同 Context 条件下比较：

| 条件 | Context 来源 | 目的 |
|---|---|---|
| **No Context** | 不给 GSC 信息 | 基线 |
| **Naive Retrieval** | 子串/全文检索 top-k | 对照 |
| **Assembled Context** | GSC 组装的 Context Pack | 实验组 |
| **Assembled + Boundary** | 组装 + 缺失/时效声明 | 验证「知道自己缺什么」 |

指标：

- 任务完成质量（rubric / 可验证答案）；
- 关键信息遗漏数；
- 错误决策数；
- token 使用；
- 引用准确率（引用的条目是否真的支持结论）；
- 人工裁决耗时（如果涉及提案）。

### 当前基础

- 已有评估底座：`research/golden/handover.json`、`scripts/eval-generator.ts`、
  `research/eval-reports/2026-12-02-handover.md`。
- 但现有评估主要针对「项目生成器」（CQ 起草、实体抽取），不是 Context 评估。
- 已有 MCP 工具调用日志、提案接受率等可采集信号。

### 主要缺口

- 没有 Context 评估任务集。
- 没有「无 Context / 朴素检索 / 组装 Context」的对照实验。
- 没有统一的指标定义与报告格式。
- 没有评估结果的回归基线。

### 建议的第一个纵向切片

先做 5 个任务 × 3 个条件的小型实验：

1. 选 5 个真实任务（写方案、做取舍、查来源、发现冲突、交接）。
2. 为每个任务准备 golden answer / rubric。
3. 跑 No Context / Naive Retrieval / Assembled Context 三组。
4. 记录质量、遗漏、错误、token、引用准确率。
5. 把报告放进 `research/eval-reports/`，保留原始日志。

`Assembled + Boundary` 作为第四条件，等前三组有基线后再加，单独验证 boundary 的增量价值。

### 验证信号

- 实验可复跑，结果不依赖某次模型随机性（至少 3 次）。
- 报告包含原始数据、指标定义、失败案例。
- 能回答「组装 Context 相对朴素检索提升了什么、代价是什么」。
- 评估结论能反向指导 Context Assembly 的设计。

### 风险

- **主观评分**：让几个人打分，无法复现。
- **任务不代表性**：只测 GSC 自己熟悉的场景。
- **LLM judge 偏差**：用模型评模型，偏差被放大。
- **过拟合**：针对 benchmark 调参，真实任务没提升。
- **只测检索**：忽略完整性、时效性、冲突和 token 成本。

---

## 12. Shared Context & Multi-Agent Collaboration — 共享上下文与多 Agent 协作

### 定位

研究多个独立 Agent 如何围绕同一 Context 工作。

### 研究方向

- Shared Context。
- Cross-Agent Context Exchange。
- Shared Mental Models。
- Semantic Compatibility。
- Context Consistency。
- Multi-Agent Knowledge Contribution。
- Conflict Resolution。
- Collaborative Context Evolution。

### 核心问题

**不同 Agent 使用不同模型、不同框架、不同内部状态时，如何共享同一份 Context，
而不要求它们拥有相同的内部认知架构？**

拆开来看：

1. 共享的是什么：原文、投影、摘要、引用，还是「结论」？
2. 不同 Agent 对同一词/关系的理解不同，如何对齐？
3. 一个 Agent 的写入如何被另一个 Agent 理解，而不破坏其上下文？
4. 冲突由谁裁决：用户、Agent、规则，还是投票？
5. 如何避免「共享」变成「互相污染」？
6. 如何衡量协作效果：重复劳动减少、冲突减少、交接更快？

### 当前基础

- Shared Cluster：`shares`（view / edit / manage）、`share_links`。
- MCP 多客户端：Codex / Claude Code / Cursor 等可以同时接入。
- 提案制：不同 Agent 的写入都进入 proposal，人工裁决。
- `events.actor_id` 可以区分操作者。

### 主要缺口

- 没有跨 Agent 的语义兼容层：不同 Agent 看到的投影是同一份，但理解可能不同。
- 没有多 Agent 共享实验：重复、冲突、一致性没有数据。
- 没有「共享 Context」的正式契约：共享成员、边界、时效、权限如何组合。
- 没有协作演化的模型：多个 Agent 同时提案时如何排序/合并/冲突。
- 没有「共享心智模型」的可操作定义，容易停留在比喻。

### 建议的第一个纵向实验

让两个 Agent（不同模型/宿主）围绕同一个 Cluster 完成一个任务：

1. Agent A 先读 Context，产出方案/提案。
2. Agent B 在不知道 A 的内部推理、只知道 GSC 的情况下，继续任务。
3. 记录：
   - B 是否需要重复读取；
   - B 是否理解 A 的提案；
   - 是否产生冲突提案；
   - 是否出现越权/重复劳动；
   - 交接时间与 token。
4. 对比「只共享原文」与「共享投影 + 边界 + 引用」两种条件。

### 验证信号

- 两个 Agent 可以在不共享内部状态的情况下，围绕同一 Context 继续工作。
- 冲突以 proposal/flag 呈现，不静默覆盖。
- 越权访问为 0。
- 共享后的重复劳动、交接时间、token 有可测量变化。
- 「语义兼容」有可操作定义（例如同一关系的命名/方向/约束一致）。

### 风险

- **假设共享心智**：以为 Agent 之间自然理解一致。
- **语义漂移**：同一标签/关系在不同 Agent 中有不同含义。
- **协调开销**：为了共享引入复杂协议，反而降低效率。
- **责任不清**：多 Agent 写入后，无法追溯谁改了什么。
- **过度自动化**：Agent 之间自动合并，绕过人类确认。

---

## 13. Context Infrastructure for Machine Cognition — 机器认知基础设施

### 定位

GSC 最长期的研究方向：探索 Context Infrastructure 如何从信息管理和 Agent 接入，
逐渐发展为更广义的机器认知基础设施。

### 研究方向

- Persistent Context。
- Long-term Knowledge Continuity。
- Dynamic Context Representation。
- Context-dependent Reasoning。
- External Cognitive State。
- Machine Self-Model Integration。
- Context-aware Agent Systems。
- Cognitive Context Infrastructure。

### 核心问题

1. 「持久 Context」与「模型记忆」的边界在哪里？
2. GSC 是否应该承载「外部认知状态」，还是只提供可检索的信息？
3. 如何表示「当前任务相关的世界状态」，而不变成另一个 Agent runtime？
4. Context 如何随任务动态变化，同时保持长期连续性？
5. 机器自模型（self-model）与 GSC 的关系是什么？
6. 如何验证「认知基础设施」的价值，而不陷入拟人化叙事？

### 边界

GSC **不直接替代**模型的内部认知、Memory 或推理机制。它研究的是：

> 如何为这些机制提供持续、结构化、可访问的外部上下文基础。

这条边界必须写进产品叙事，否则 GSC 会被误解为「Agent 大脑」或「通用记忆库」。

### 当前基础

- 只有概念方向；没有专门实现。
- 相关的长期能力：持久化、Context 组织、Agent 接入、治理与演化。
- 现有研究：`AGENT_INTEGRATION_RESEARCH.md`、`docs/research/malleable-context-space/`。

### 主要缺口

- 没有正式的研究问题清单与立场论文。
- 没有与认知科学/Agent Memory 文献的系统对照。
- 没有可证伪的实验设计。
- 没有明确的「不做什么」清单。

### 建议的第一个纵向切片

先做 **文献综述 + 立场论文**，不写代码：

1. 梳理 Agent Memory、RAG、Context Engineering、Cognitive Architecture 的相关工作。
2. 明确 GSC 的差异：外部、持久、结构化、可治理、可共享。
3. 提出 3–5 个可证伪的研究问题。
4. 写清楚「GSC 不做什么」：不替代模型推理、不做通用记忆、不做自主认知。
5. 设计一个最小实验：同一 Agent 在「有持久 Context」与「无持久 Context」下的长期任务连续性。

### 验证信号

- 有明确的术语、边界和非目标。
- 研究问题可以被实验验证或推翻。
- 不与产品承诺混淆：这是长期研究，不是近期 roadmap。
- 能解释 GSC 与模型 Memory / RAG / Agent Runtime 的区别。

### 风险

- **范围蔓延**：从 Context Infrastructure 滑向「通用人工智能基础设施」。
- **拟人化**：用「认知」「心智」包装普通的数据管理。
- **不可证伪**：提出宏大叙事，但无法设计实验。
- **产品误导**：对外承诺 GSC 能「让 Agent 拥有记忆」，实际做不到。
- **忽视工程**：只做概念，不反哺前面的领域。

---

## 这一层的完成标准

这三个方向不应有「完成」的一天，但可以有阶段性产出：

| 方向 | 阶段性产出 |
|---|---|
| 11 Context Evaluation | 可复跑的 Context benchmark + 第一份对照报告 |
| 12 Shared Context | 两个 Agent 的共享实验 + 冲突/一致性数据 |
| 13 Cognitive Context | 立场论文 + 可证伪问题 + 非目标清单 |

> 长期研究不等于「以后再说」。评估应该从 Phase 02 就开始，共享实验可以在
> Phase 05 启动，认知方向保持小规模、可证伪的探索。
