# Part I — Information Foundation（信息基础设施）

> Status: `PROPOSED` · 领域 01–03 · 对应总览 [README.md](README.md)
>
> 这一层不是数据库选型，而是 GSC 的本体论：哪些东西是独立对象，哪些是对象之间的关系，
> 哪些只是展示；以及这些对象如何可靠地进入、存在、追溯和演化。

## 1. 这一层要解决什么

GSC 首先必须回答：

1. 一条信息以什么形式存在？
2. 它从哪里来，原始内容是否被保留？
3. 它和别的信息是什么关系？
4. 它属于哪个项目、主题或 Context？
5. 它如何被修改、归档、删除和恢复？
6. 十年后，数据模型还能不能演进而不破坏历史？

如果这些问题没有答案，后面的 Context Assembly、Retrieval、Agent Integration 都会建立在
不稳定的数据模型上。

---

## 01. Information Modeling — 信息建模

### 定位

研究如何将不同来源、不同形式的信息统一表示为 GSC 内部的数据对象。

### 要解决的问题

GSC 现在有 Raw Information、Chunk、Structured Object、Context、Cluster、Meta Tag、Relation
等多个概念。它们是否应该共享一个统一的数据模型？还是保持多模型、通过关系和投影连接？

### 具体工作

- **Raw Information**：原始信息及其来源；原文逐字保留。
- **Chunk**：信息切块及其语义边界；最小可寻址单元。
- **Structured Object**：具有明确类型和属性的信息对象。
- **Context**：围绕特定 Subject、Scope、Purpose 组织的信息集合。
- **Cluster**：具有内在联系的项目、主题或研究空间。
- **Meta Tag**：为信息添加思维方式、用户画像、主题等语义标签。
- **Relation**：不同信息对象之间的类型化关系。

### 关键研究问题

1. 不同类型的信息是否应该共享统一的数据模型？
2. 如何同时保留原始内容和结构化表示？
3. 如何表示一个信息对象属于多个 Cluster？
4. Context、Cluster、Object 之间应该是什么关系？
5. 如何支持未来 Schema 演进？

### 当前基础

- 概念权威：`INFORMATION_MODEL.md`、`DOMAIN_MODEL.md`。
- 实现：`items` + `item_content` 分离元数据与原文；`relations` 类型化边；
  `clusters` / `cluster_members`；`contexts` / `context_members`；
  `tag_definitions` / `tag_values`。
- 代码中已有 4 种 raw 类型和 6 种 object 类型（`src/lib/items.ts`；含 G10 的
  `object.competency_question`）。`STRUCTURED_OBJECT_TAXONOMY.md` 尚未补这一类型。

### 主要缺口

- 已有 `MODEL_DECISION_TABLE.md`（`PROPOSED`）与 `server/persistence/model-invariants.test.ts`；
  仍需评审、覆盖所有对象类型与 PostgreSQL 差异。每种对象的身份、生命周期、所有权、溯源和
  关系规则已在表中写明，但尚未全部变成可执行校验。
- Schema 演进目前是逐迁移处理，没有统一的兼容性策略。
- Context / Cluster / Object 的边界在文档中有定义，但缺少可执行的约束测试。
- 「一个对象属于多个 Cluster」已支持，但跨 Cluster 的语义关系还没有系统化。

### 建议的第一个纵向切片

写一份 **Model Decision Table**，为每种对象列出：

| 字段 | 要回答什么 |
|---|---|
| Identity | 稳定 id 的格式与生命周期 |
| Type | 类型是否可变；类型变化如何处理 |
| Content | 原文与结构化字段分别存在哪里 |
| Provenance | 来源、快照、采集时间、采集者 |
| Relations | 允许的出边/入边类型 |
| Membership | 可以属于哪些 Cluster / Context |
| Lifecycle | active / superseded / outdated / deleted |
| Evolution | 字段新增、废弃、迁移的规则 |

然后用一组测试验证：同一对象可以同时出现在两个 Cluster、一个 Context 和一个
Structured Object 中，且不会产生副本或身份冲突。

> 2026-12-07：`RD-01-001` 已产出 `MODEL_DECISION_TABLE.md`（`PROPOSED`）与组合测试；
> `RD-01-002` 覆盖全部 10 个类型并修复 Raw 正文可被更新覆盖的 bug；`RD-01-003` 按类型拦截
> 非法 lifecycle status。领域 02：`RD-02-001` 产出保留矩阵 + PGlite 备份/丢失/恢复演练（C9）。
> 领域 03：`RD-03-001` 产出 `INGESTION_ENVELOPE.md` + batch 幂等回归（C10）。
> C1/C9/C10 仍为 `IN_PROGRESS`，未到 L4；覆盖 PGlite，跨 adapter/PostgreSQL/状态图仍缺。

### 验证信号

- 每种对象都有稳定 id、来源、生命周期和可追溯的修改记录。
- 同一信息可以同时被多个 Context / Cluster 引用，而不是复制多份。
- 新增字段或类型时，不需要重写已有对象。
- 模型不依赖任何 Agent 框架、LLM Provider 或 Thylas 内部结构。

### 风险

- **本体论爆炸**：为每个概念建一张表，最后无法维护。
- **过度类型化**：把展示层的分类误当成领域对象。
- **JSONB 便利**：为了快，把整个系统塞进一个 JSONB，等于放弃可查询性和演进能力。

---

## 02. Data Management — 数据管理

### 定位

研究如何让信息可靠地存储、组织、更新和追溯。

### 要解决的问题

**如何让 GSC 中的信息长期存在，同时保持可追溯、可修改和可演化？**

### 具体工作

- PostgreSQL 数据模型与 Schema 设计。
- JSONB 与关系型结构的边界。
- 原始文件与大型内容的 Object Storage。
- 数据版本管理。
- 数据生命周期管理。
- 数据去重与幂等处理。
- 数据来源和 Provenance。
- 数据删除、归档与恢复策略。
- 数据一致性与事务管理。

### 关键研究问题

1. 哪些字段必须关系化，哪些可以 JSONB？
2. 原始文件、快照和大文本放在哪里？
3. 版本是「每条记录一个版本」还是「每个对象一条版本链」？
4. 删除是软删、归档还是物理删除？恢复窗口多长？
5. 多实例部署时，幂等和限流如何共享状态？
6. PGlite 与 PostgreSQL 的行为差异如何隔离？

### 当前基础

- PGlite（本地）与 PostgreSQL adapter（部署路径）。
- 迁移 `0000`–`0032`，覆盖 items、contexts、clusters、proposals、sources、users/shares、
  meta tags、pagination、soft delete、web intelligence、chat workspace、payments、share links 等。
- `events` 追加式修改记录；`idempotency_keys` 幂等键；软删除。
- `scripts/db-backup.mjs` / `scripts/db-restore.mjs` 备份恢复脚本。
- `sources`、`source_snapshots` 与 `item_content` 保留来源、快照和原文。
- `server/assets/retention.ts`（D-128）：资产原件保留判定——缺快照或派生未完成时不丢弃。

### 主要缺口

- 没有统一的数据版本模型/版本链；不同对象的版本语义不一致。
- Object Storage 仍是本地文件存储，未形成独立的内容寻址层。
- 整体保留期、归档、冷存储策略没有正式定义；D-128 只覆盖「资产原件是否可释放」。
- JSONB 与关系型的边界没有写成规则，容易在实现压力下漂移。
- 迁移有版本表（`0013_schema_migrations.sql`），但大规模迁移的回滚/重放演练还不完整。

### 建议的第一个纵向切片

写一份 **Data Classification & Retention Matrix**：

| 数据类别 | 例子 | 存储 | 保留 | 删除方式 |
|---|---|---|---|---|
| 结构化元数据 | id、type、owner、status | 关系表 | 长期 | 软删 → 归档 |
| 原文/大文本 | 文档正文、网页快照 | `item_content` / Object Storage | 长期 | 随对象归档 |
| 关系边 | `derived_from`、`references` | 关系表 | 随对象 | 级联或保留墓碑 |
| 事件 | 创建、修改、提案裁决 | 追加表 | 长期 | 不删除 |
| 临时状态 | 会话、缓存、任务句柄 | 运行时/短期表 | 短期 | TTL |

然后用一次真实的备份 → 删除 → 恢复演练验证。

### 验证信号

- 同一迁移重复执行是幂等的。
- 备份恢复后，对象、关系、事件、来源都能对上。
- 同一输入重复采集只产生一个 raw 对象和一组 proposal。
- 软删对象在回收站可见，恢复后关系不丢失。
- PGlite 与 PostgreSQL 的差异有测试或适配层隔离。

### 风险

- **迁移漂移**：代码 schema 与 SQL 迁移不一致。
- **假幂等**：只在单进程内有效，多实例下重复写入。
- **恢复不可用**：备份脚本存在，但从未演练。
- **过度设计**：在 MVP 阶段引入完整的 event sourcing 或分布式事务。

---

## 03. Information Ingestion — 信息采集与导入

### 定位

研究如何将用户和外部系统中的信息接入 GSC。

### 要解决的问题

不同来源、不同格式、不同质量的信息，如何统一处理，同时保留原始内容和来源？

### 具体工作

- **Light Up**：手动输入、粘贴、URL 捕获。
- **Web Capture**：网页内容提取与快照。
- **File Import**：文档和文件导入。
- **External Sync**：外部数据源同步。
- **Agent Contribution**：由外部 Agent 提交信息。
- **Detector**：识别潜在的重要信息与候选对象。
- **Chunking**：切块与语义边界识别。
- **Information Normalization**：信息标准化。

### 关键研究问题

1. 不同来源的信息如何统一处理？
2. 如何避免重复采集？
3. 如何保留原始内容和来源？
4. 自动提取与用户确认如何协作？
5. 如何处理信息变化和同步冲突？
6. 切块应该按规则、按语义，还是由 Agent 提议？

### 当前基础

- Light Up 采集、文件导入、URL ingest（含 SSRF 防护）。
- GitHub 同步适配器；Google Drive / Dropbox 云盘连接器（PLAN-11 M2/M3，后端代码已落，
  Drive 真链需 GCP OAuth client 与 UI）；`sources` 表；调度器与重试。
- `gsc-push` CLI（Codex / opencode / WorkBuddy）与 Claude Code SessionStart 适配器。
- Detector 观察与候选生成；提案制。
- 规则切块与 Light Up 审阅屏。
- `item_content` 保留原文；`sources` 保留来源。

### 主要缺口

- 缺少统一的 **Ingestion Envelope**：来源、来源引用、采集时间、内容哈希、原文、切块、
  候选提案之间的契约没有写成一份规范。
- 连接器覆盖仍有限：Notion / OneDrive / X 等尚未落地；Drive/Dropbox 的 OAuth 真链、
  token 加密和 UI 仍待补。
- 同步变化与冲突处理只覆盖部分场景。
- 语义切块仍以规则为主；LLM 切块/命名没有形成稳定管线。
- 自动提取与用户确认的边界缺少统一策略。

### 建议的第一个纵向切片

定义一个 **Ingestion Envelope**：

```text
source:        来源类型与标识（web / file / sync / agent / manual）
source_ref:    来源内的稳定引用（URL、文件路径、issue id、message id）
captured_at:   采集时间
content_hash:  原文哈希，用于去重
raw_content:   原文（逐字保留）
chunks:        切块结果（可空，后续管线生成）
proposals:     候选对象/命名/归块（只提议，不落定）
```

先在一个来源上实现（例如 URL 或文件），要求：

- 同一 `source_ref` + `content_hash` 重复采集不产生重复 raw；
- 每个 chunk 都能指回 raw；
- 每个 proposal 都能指回 chunk / raw；
- 来源快照可查看。

### 验证信号

- 同一 URL / 文件采集两次，只产生一个 raw 对象和一组幂等 proposal。
- 原文与结构化对象可区分展示；原文永不被覆盖。
- 每个对象都能回答「从哪里来」。
- 自动提取失败时如实上报，不静默丢弃。

### 风险

- **过度自动化**：自动抽取/自动确认破坏提案制。
- **来源逻辑泄漏**：每个适配器都把业务规则写进核心。
- **去重误杀**：内容哈希相同但语义不同（例如同一模板的不同实例）。
- **切块不稳定**：同一文档两次切块结果不同，导致重复 proposal。

---

## 这一层的完成标准

Phase 01 结束时，至少应能证明：

1. 一条信息从采集到入库，原文、来源、切块、结构化对象、关系和事件都可追溯。
2. 同一信息可以被多个 Cluster / Context 引用，而不是复制。
3. 数据模型可以新增字段或类型，而不破坏已有对象。
4. 备份、恢复、软删、归档有可执行的演练。
5. 所有机器写入都经过 proposal；没有旁路。

> 这些是 Phase 01 的建议退出信号，不是已批准承诺。实际范围以任务卡和
> `DECISION_LOG.md` 为准。
