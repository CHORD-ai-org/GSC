# Part II — Context Engineering（上下文工程）

> Status: `PROPOSED` · 领域 04–06 · 对应总览 [README.md](README.md)
>
> 这是 GSC 最核心的技术领域。GSC 不只是储存信息，而是要研究如何把信息组织成
> 真正有用的 Context。如果 GSC 只是返回一堆相关文档，它就是一个 RAG 后端；
> GSC 的差异在于：它知道信息属于哪个 Context、为什么被选中、还缺什么、是否新鲜。

## 1. 这一层要解决什么

「上下文」不是「检索结果」的同义词。一个真正有用的 Context 至少包含：

- **成员**：哪些信息被选中；
- **结构**：它们之间是什么关系；
- **目的**：为什么为这个任务选择它们；
- **边界**：哪些信息没有、为什么没有；
- **时效**：这些信息是什么时候的，是否已经过时；
- **可解释性**：Agent 能否知道「为什么给我这些」。

这一层要研究的是：如何从长期积累的信息中，为具体任务构建这样的 Context。

---

## 04. Context Organization — 上下文组织

### 定位

研究 Context 如何被创建、组织、关联和维护。

### 要解决的问题

- Context 应该如何构建？
- 如何判断两条信息是否属于同一个 Context？
- 如何让一个 Context 同时服务多个任务？
- 如何处理跨 Cluster 的信息关系？
- 如何避免 Context 变成一个不断膨胀的文件夹？

### 具体工作

- Context 创建与管理。
- Cluster System。
- 多对多信息关联。
- Context Membership。
- Meta Tag System。
- 信息分类与语义组织。
- Context Scope 与 Purpose。
- Context 之间的关联。
- Context 的生命周期。

### 关键研究问题

1. Context 的边界由谁决定：用户、Agent、规则，还是三者协作？
2. 成员资格是「显式添加」还是「规则匹配」？两者如何共存？
3. 一个 Context 能否同时服务「研究」「决策」「写作」三种任务？
4. Context 之间是嵌套、引用、还是平级关联？
5. Context 的归档、合并、拆分如何不破坏历史？
6. Meta Tag 是 Context 的组织轴，还是独立的语义层？

### 当前基础

- `contexts` + `context_members`：显式成员，`item_id` 关联。
- `clusters` + `cluster_members`：多归属，复合主键。
- `tag_definitions` / `tag_values`：三层标签（组 → 标签 → 类型化参数）。
- `shares`（0023 起泛化，scope_type/scope_id）/ `share_links`：共享与角色。
- `CONTEXT_VIEWS.md` 定义 Context Space 与 Context View 的边界。

### 主要缺口

- 已有 `CONTEXT_CONTRACT.md`（`PROPOSED`）与 `RD-04-001` 多消费者成员测试；9 字段中
  Subject/Scope/Purpose/Owner/Members 已实现，Freshness 有纯分类器（`RD-04-003`，L2，未接入），
  Boundary/Access/Relations 仍是缺口。
- Context 之间的关系（引用、派生、替代）还没有系统化。
- Context 的生命周期（草案 → 活跃 → 归档 → 合并）没有定义。
- 「一个 Context 服务多个任务」缺少任务维度的建模。
- Meta Tag 与 Context 的关系仍是实现层的，不是模型层的。

### 建议的第一个纵向切片

写一份 **Context Contract**，并在一个真实 Context 上落地：

| 字段 | 要回答什么 |
|---|---|
| Subject | 这个 Context 关于什么？ |
| Scope | 包含什么、不包含什么？ |
| Purpose | 为哪类任务服务？ |
| Owner | 谁负责维护？ |
| Members | 哪些对象/Cluster 在裡面？ |
| Boundary | 哪些信息明确缺失？ |
| Freshness | 最后更新时间、过期策略 |
| Access | 谁可以读、写、共享？ |
| Relations | 与哪些 Context 相关/派生/替代？ |

然后用一个真实项目验证：同一个 Context 能否服务「写方案」和「做决策」两个任务，
而不需要复制成员。

### 验证信号

- 每个 Context 都能回答「为什么这些成员在这里」。
- 一个对象可以同时属于多个 Context / Cluster，不产生副本。
- Context 可以归档、恢复、合并，历史成员关系可追溯。
- Context 的边界（缺什么）可以被 Agent 读取。

### 风险

- **Context 变成文件夹**：只堆成员，没有目的和边界。
- **成员资格模糊**：用户以为是自动的，系统以为是手动的。
- **标签爆炸**：每个新需求加一个标签，最后无法治理。
- **Context 数量失控**：没有合并/归档机制。

---

## 05. Context Construction & Assembly — 上下文构建与组装

### 定位

当 Agent 发出一个请求时，GSC 不应该简单地返回一堆相关文档，而应该能够根据请求
构建适合当前任务的 Context。

这是本研发地图中最需要科研投入的领域之一。

### 要解决的问题

**面对一个具体任务，GSC 应该如何从长期积累的信息中，构建一个真正适合当前 Agent
使用的 Context？**

### 具体工作

- **Context Composition**：把哪些信息组合在一起。
- **Context Selection**：从候选集中选哪些。
- **Context Filtering**：排除不相关、过时、越权的内容。
- **Context Prioritization**：哪些先给、哪些后给。
- **Context Compression**：如何在有限 token 内保留关键信息。
- **Context Layering**：摘要层、证据层、原文层。
- **Task-aware Context Assembly**：按任务类型构建。
- **User-aware Context Assembly**：按用户画像、偏好、权限构建。
- **Context Freshness**：时效性判断与过期提示。

### 关键研究问题

1. 如何把自然语言请求转换为「需要什么 Context」？
2. 选择标准是什么：相关性、完整性、权威性、时效性、用户偏好？
3. 如何在有限上下文窗口内平衡「覆盖」与「精确」？
4. 如何处理相互冲突的材料？
5. 如何让 Agent 知道「这份 Context 缺什么」？
6. 如何评估「组装得好不好」，而不只是「检索得准不准」？
7. 组装结果能否解释：为什么选这条、为什么排除那条？

### 当前基础

- `server/agent/projection.ts`：为 Cluster / Context 生成四问投影
  （info / trajectory / vision / position）和 boundary（coverage / freshness / scope）。
- `server/agent/project-brief.ts`：从 Cluster 材料起草项目定义（提案）。
- 显式 Context View：成员由用户/提案确定。
- `server/agent/export.ts`：交接 markdown + 自检。

### 主要缺口

- 没有真正的 **task-aware assembly pipeline**：目前是「读取一个已存在的投影」，
  不是「根据任务动态构建」。
- 没有选择/过滤/排序/压缩的独立模块。
- 没有 token 预算管理。
- 没有「为什么选它」的解释结构。
- 没有 A/B 评估来证明组装比朴素检索更好。

### 建议的第一个纵向切片

定义一个 **Context Assembly Pipeline**，先做规则版，再做模型版：

```text
request
  → intent（任务类型、目标、约束）
  → candidate set（检索 + 关系扩展 + Cluster/Context 成员）
  → filter（权限、时效、类型、冲突）
  → rank（相关性、权威性、新鲜度、用户偏好）
  → compress（摘要 / 分层 / 引用）
  → package（Context Pack：成员 + 理由 + 边界 + 引用）
  → deliver（MCP resource / tool result / local context pack）
```

第一版只要求：

- 每个被选中的条目都有一个 `reason`；
- 每个被排除的候选都有一个 `why_not`（至少对高相关候选）；
- 输出包含 `boundary`：缺什么、可能过时什么；
- 输出包含 `ref`：这份 Context 的版本/时间戳，便于变更检测。

### 验证信号

- 同一任务，在「无 Context / 朴素检索 / 组装 Context」三种条件下，
  任务完成质量、遗漏、错误决策、token 使用有可测量差异。
- 每个被选中的条目都能解释原因。
- Agent 能读到「这份 Context 缺什么」，而不是误以为完整。
- 组装结果可以被缓存、失效、重建。

### 风险

- **过度压缩**：为了省 token 丢掉关键证据。
- **上下文洪水**：把所有相关材料都塞进去，反而降低效果。
- **假完整**：没有声明缺失，Agent 误以为信息完整。
- **模型依赖**：组装质量完全依赖某个 LLM，无法复现。
- **评估困难**：没有 ground truth，容易用主观 demo 代替证据。

> 设计稿：[`../../CONTEXT_ASSEMBLY_DESIGN.md`](../../CONTEXT_ASSEMBLY_DESIGN.md)（`PROPOSED`，2026-12-05）：
> 规则版七段管线、`ContextPack` 契约、reason/why_not 词表、F1–F3 fixture 与 7 个待评审问题。

---

## 06. Context Retrieval — 上下文检索

### 定位

研究 Agent 如何找到正确的信息。

### 要解决的问题

- Agent 的自然语言请求如何转换为检索条件？
- 如何识别用户真正想要的上下文？
- 如何平衡相关性、完整性和信息量？
- 如何避免检索结果之间相互冲突？
- 如何让检索结果具有可解释性？

尤其要关注 **Agent-aware Retrieval**：检索机制不应只理解用户查询，还应该考虑
Agent 的身份、任务、能力和权限。

### 具体工作

- Keyword Search。
- Full-text Search。
- Semantic Search。
- Vector Retrieval。
- Metadata Filtering。
- Relationship-based Retrieval。
- Hybrid Retrieval。
- Temporal Retrieval。
- Context-aware Retrieval。
- Agent-aware Retrieval。

### 当前基础

- `server/repo/search.ts`：对 items、clusters、contexts、tag values 做大小写不敏感的
  子串匹配；带 snippet；扫描上限为最近 400 items / 200 clusters / 200 contexts /
  300 tag values。
- 分页与游标；`listItems` 支持 type/domain/q。
- 关系读取：详情页/投影可以展开成员和关系。
- MCP `gsc_search` / `gsc_list_chunks` / `gsc_get_cluster` / `gsc_get_context`。

### 主要缺口

- 没有 PostgreSQL Full-text Search（`tsvector` / `tsquery`）。
- 没有语义检索、向量检索、混合检索。
- 没有 temporal retrieval（按时间/版本检索）。
- 没有 agent-aware 过滤（身份、任务、权限作为检索条件）。
- 没有检索评估集与基线指标。
- 搜索结果冲突检测、去重、可解释性都还是空白。

### 建议的第一个纵向切片

先建立 **Retrieval Baseline**，不要直接上向量库：

1. 选 20 条真实查询，标注期望结果（至少 3 条/查询）。
2. 测当前子串检索的 recall@k、precision@k、MRR、token 成本。
3. 加 PostgreSQL FTS，重测。
4. 只有当 FTS 仍明显不足时，才评估语义/混合检索。
5. 每次检索返回 `why`（命中字段、匹配类型、来源）和 `boundary`（可能缺失）。

### 验证信号

- 有可复跑的检索评估集和基线数字。
- 新检索方式相对基线有明确提升，而不是「感觉更好」。
- 检索结果包含来源、命中原因、时效信息。
- 越权内容返回 0 次。
- Agent 可以根据 `boundary` 决定是否继续检索。

### 风险

- **向量库 cargo cult**：没有基线就上向量库，无法证明收益。
- **相关性 ≠ 有用性**：检索到相似文本，但不是任务需要的证据。
- **结果冲突**：返回互相矛盾的材料，Agent 无法判断。
- **不可解释**：Agent 不知道为何返回这些结果，难以纠错。
- **评估集偏差**：只测自己熟悉的查询。

---

## 这一层的完成标准

Phase 02 结束时，至少应能证明：

1. 一个真实任务可以从 GSC 得到一个有结构、有边界、有引用的 Context。
2. 同一任务在「组装 Context」与「朴素检索」之间有可测量的质量差异。
3. 检索有基线、有评估集、有可解释的输出。
4. Agent 能知道「这份 Context 缺什么、是否过时」。
5. Context 的构建过程可以被复现、缓存和失效。

> 这些是建议退出信号，不是已批准承诺。Context Assembly 是研究课题，不应当作
> 「再写一个端点」来对待。
