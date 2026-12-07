# MODEL_DECISION_TABLE.md — 信息模型对象决策表

Status: `PROPOSED` — 领域 01 第一纵向切片，2026-12-07
Experiment: `RD-01-001` · Source: `INFORMATION_MODEL.md`、`DOMAIN_MODEL.md`、taxonomy docs、schema/code
Scope: 7 个概念：Raw Information、Chunk、Structured Object、Context、Cluster、Meta Tag、Relation

这份表不新增对象类型。它把已有概念逐项写成可检查的决策：**身份、类型、内容、来源、关系、成员、生命周期、演化**。代码能证明的写“当前实现”；没有实现的写“缺口”，不假装已经存在。

## 1. 决策表

| 对象 | Identity | Type | Content | Provenance | Relations | Membership | Lifecycle | Evolution |
|---|---|---|---|---|---|---|---|---|
| **Raw Information** | `items.id`，`raw_*`；创建时生成，永不复用 | `raw.document` / `message` / `evidence` / `filecontent`；创建后不可变 | `item_content.content_text` / `storage_ref`；原文逐字保留，更新路径不开放 raw 字段 | `origin` + `source_label` + 类型字段（`author` / `locator` / `captured_at`）；导入另有 `sources` / 快照 | 可作 `derived_from` / `references` 的 `to_id`；可作为 `related_to` 任一端；**不能**作为 `derived_from` / `references` 的 `from_id`；不参与 `supports` / `challenges` | `cluster_members` / `context_members` 显式加入；可多归属 | `active` → `archived`；软删/回收站；MVP 不硬删 | `title` / `source_label` / `status` 可改；内容修正 = 新建 Raw + `related_to`；类型不可改 |
| **Chunk** | 与所属 item 同 id；**Chunk 是统称，不是独立表** | `raw.*` 或 `object.*`，由 item 前缀区分 | 由所属 item 持有；Chunk 本身不复制内容 | 同所属 item | 同所属 item | 同所属 item | 同所属 item | 切块算法/嵌入模型变化不影响已有 id；新切块可 `derived_from` 原文 |
| **Structured Object** | `items.id`，`obj_*`；稳定、独立可寻址 | 6 种 `object.concept` / `hypothesis` / `methodology` / `decision` / `evidencereference` / `competency_question`；创建后不可变 | `item_content` 的类型化字段（`definition` / `claim` / `steps` / `statement` / `source_item_id` 等）；不以通用 JSONB 为系统记录 | `origin` + `source_label`；`derived_from` 最多 1 条；`references` 可多条；EvidenceReference 的 `source_item_id` 必须指向 Raw | 可发出 `derived_from` / `references` / `supports` / `challenges` / `related_to`；可作这些边的目标 | `cluster_members` / `context_members`；可多归属 | `draft` → `active` → `superseded` / `outdated`；Agent 创建默认 `draft`；旧对象保留可寻址 | 类型化字段可编辑；新类型 = 新对象；`superseded` 保留历史，不静默覆盖 |
| **Context** | `contexts.id`，`ctx_*`；稳定 | Context View；`subject` / `scope` / `purpose` 是必填语义；MVP 只有一种 Context | 内容 = `context_members` 引用；不复制成员内容 | `owner_id` + `created_at` / `updated_at`；成员变更当前**不写** `events`（缺口） | MVP 只有 membership；Context ↔ Context 的引用/派生/替代关系尚未实现（领域 04） | `context_members` 复合主键；同一 item 可属于多个 Context；重复添加被拒绝 | 无 `status` 字段；归档/合并/拆分未实现（领域 04） | `title` / `subject` / `scope` / `purpose` 可更新；成员可增删；无版本链 |
| **Cluster** | `clusters.id`，`clu_*`；稳定 | 关联分组；`title` / `description`；MVP 无子类型 | 内容 = `cluster_members` 引用；不复制成员内容 | `owner_id` + `created_at` / `updated_at`；成员变更当前**不写** `events`（缺口） | MVP 只有 membership；Cluster ↔ Cluster 关系未实现（领域 04） | `cluster_members` 复合主键；同一 item 可属于多个 Cluster；重复添加被拒绝 | 无 `status` 字段；`deleteCluster` 是硬删除（缺口；MVP 允许删除 Cluster，但成员 item 不删） | `title` / `description` 可更新；成员可增删；无版本链 |
| **Meta Tag** | `tag_definitions.id` / `tag_values.id`；组 `meta_groups.id`；参数 `assignment_params.id` | 定义 ≠ 赋值；组 → 标签 → 类型化参数；`scope` 支持 `global` / `project:` / `context:` | `value` + `scope` + `confirmed` + typed params；定义有 `name` / `description` | `owner_id` + `confirmed` + `created_at`；没有统一的 `origin` / `created_by` 字段（缺口） | 赋值通过 `tag_values.item_id` 指向 item；组关系在 `meta_tag_groups`；不建模为 `relations` 类型化边 | 标签赋值不是 Cluster/Context 成员；它是独立语义层 | 无 `status`；`confirmed` 0/1 表示是否用户确认；无归档 | 组重命名/合并、层级/继承未完成；置信度 `DEFERRED`；scope 可改 |
| **Relation** | `relations.id`；稳定边 id | 5 种：`derived_from` / `references` / `related_to` / `supports` / `challenges` | `note`（可选人类解释）；不嵌入对象行 | `from_id` / `to_id` + `created_by` + `created_at` | 这条记录本身就是关系；不作为 Cluster/Context 成员 | 不是成员；不参与 membership | 无 `status`；add/remove 即生命周期；删除边会移除记录 | 可新增/删除；不发散遍历、不做推理、不做图查询；唯一约束 `(kind, from_id, to_id)` |

## 2. 不变量

这些是领域 01 希望模型始终成立的条件：

- **I1 — 稳定身份**：每个 item 有创建时生成、永不复用的 `id`；类型或切块算法变化不改变已有 id。
- **I2 — 多归属不复制**：同一 item 可同时属于多个 Cluster / Context；成员关系只存引用行，不复制内容。
- **I3 — 原文不可变**：Raw 的 `content_text` / `storage_ref` 在更新路径不可编辑；修正应新建 item 并用 `related_to` 连接。
- **I4 — 类型不可变**：item 的 `type` 创建后不可改；需要另一种类型时创建新对象，不原地改类型。
- **I5 — 类型化内容**：内容字段来自该类型的白名单，存在 `item_content` 的显式列；不以一个通用 JSONB 作为系统记录。
- **I6 — 关系合法**：边端点存在；不自连；`(kind, from_id, to_id)` 唯一；`derived_from` 每个对象最多 1 条；`derived_from` / `references` 只能从 Structured Object 出发。
- **I7 — 成员显式**：Cluster / Context 成员必须显式加入；不从标签、嵌入或关系遍历推断；复合主键防重复成员。
- **I8 — 生命周期可追溯**：Raw 用 `active` / `archived`；Object 用 `draft` / `active` / `superseded` / `outdated`；MVP 不硬删 item；状态变化应留历史。
- **I9 — 演化靠新对象/新迁移**：新增字段或类型走 additive migration；不重写已有对象的语义；旧对象保持可寻址。

## 3. 当前实现证据

| 决策 | 代码 / 测试 |
|---|---|
| 统一 `items` + `item_content`；raw/object 前缀 | `server/persistence/schema.ts` §items / itemContent；`src/lib/items.ts` |
| Raw 更新路径不开放内容字段 | `src/lib/items.ts` `editableFieldsForUpdate`（raw 返回空）；`server/repo/items.ts` `updateItem` 只按该策略打补丁；`RD-01-002` 已覆盖 4 个 Raw 类型 |
| 类型不可变 | `UpdateItemBody` 没有 `type`；`updateItem` 不更新 `type` |
| 关系唯一 + 端点 | `relations` 表唯一索引；`server/repo/relations.ts`；`roundtrip.test.ts` |
| Cluster 多归属 + 防重复 | `cluster_members` 复合主键；`server/repo/clusters.ts` `addClusterMember`；`router.test.ts` `manages clusters and multi-homed members` |
| Context 显式成员 + 防重复 | `context_members` 复合主键；`server/repo/contexts.ts` `addContextMember`；`roundtrip.test.ts` |
| Meta Tag 定义/赋值/组/参数 | `server/persistence/schema.ts` tagDefinitions / tagValues / metaGroups / metaTagGroups / assignmentParams；`server/repo/tags.ts` |

本实验新增 `server/persistence/model-invariants.test.ts`，把「一个 Structured Object 同时进两个 Cluster、一个 Context，并保留一条 `derived_from` 来源边」组合成一个测试；现有测试分别覆盖多归属、Context 成员和关系，但没有覆盖这个组合。`RD-01-002` 追加 `server/persistence/item-type-invariants.test.ts`，覆盖全部 10 个类型，并验证 4 个 Raw 类型的正文无法通过更新路径覆盖。

## 4. 已知缺口

这些问题不阻塞本表，但不能假装已经解决：

- **Context / Cluster 生命周期**：没有 `status`、归档、合并、拆分；领域 04 定义。
- **Context / Cluster 成员历史**：成员增删当前不写 `events`；是否应写事件需要领域 04 决策。
- **Context / Cluster 之间的关系**：只有 membership；引用/派生/替代未实现。
- **Meta Tag 来源**：`tag_values` 没有统一 `origin` / `created_by`；`confirmed` 只表达用户确认，不表达来源。
- **Chunk 是否独立实体**：当前是统称，不是表；如果未来要单独寻址切块，需要新决策，不能直接复用 item id。
- **类型不可变只是“更新路径没有 type”**：没有一条命名的不变量校验；本表把它写成规则，后续应有测试/校验兜底。
- **`object.competency_question` 的 taxonomy 文档**：代码已有类型，`STRUCTURED_OBJECT_TAXONOMY.md` 尚未补条目（`08-current-state.md` 已记录）。

## 5. 待评审问题

1. **类型不可变**是否作为硬规则？如果对象需要改类型，是否统一“新建 + `superseded`/`related_to`”？
2. **成员变更是否写 `events`**？写的话，事件挂在 item 还是 Context/Cluster？
3. **Context / Cluster 是否需要生命周期**（草案/活跃/归档/合并）进入 MVP，还是留到领域 04？
4. **`source_item_id`** 是否应继续作为 EvidenceReference 的字段，同时保留 `derived_from` 关系？两者是否重复？
5. **Meta Tag** 是否应成为 `relations` 的一种类型化边，还是保持独立语义层？
6. **Chunk** 是否永远只是统称，还是未来需要独立 id？如果独立，如何不破坏已有 item id？
7. 本表是否需要进入 `INFORMATION_MODEL.md` 作为一节，还是保持独立文档并从那里链接？

## 6. 结论

当前实现已经支持本表的大部分结构不变量：稳定 id、原文只读、类型固定、显式多归属、复合主键防重复、类型化关系。缺的是**命名规则 + 组合测试 + 生命周期/关系的后续领域**。本实验先把规则和组合测试落地；`PROPOSED` 状态在评审前不变。