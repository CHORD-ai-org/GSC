# DATA_CLASSIFICATION_RETENTION_MATRIX.md — 数据分类与保留矩阵

Status: `PROPOSED` — 领域 02 第一纵向切片，2026-12-07
Experiment: `RD-02-001` · Source: `INFORMATION_MODEL.md`、`DATABASE_DESIGN.md`、schema、retention docs

这份矩阵回答：**哪些数据放关系型、哪些放原文/对象存储、保留多久、怎么删、怎么恢复。**
它不新增存储引擎；当前实现能证明的写“当前”，没有实现的写“缺口”。

## 1. 分类矩阵

| 数据类别 | 例子 | 存储 | 保留 | 删除 / 归档 | 当前实现 |
|---|---|---|---|---|---|
| 结构化元数据 | id、type、owner、status、timestamps | 关系表 `items` / `contexts` / `clusters` / `sources` | 长期 | 软删 → 回收站/归档；状态改 `archived`/`superseded` | 已实现 soft delete / restore / purge；无统一 retention 策略 |
| 原文 / 大文本 | 文档正文、网页快照、消息 | `item_content.content_text`；大文件走本地 `data/files` / Object Storage | 长期 | 随对象归档；Raw 内容不可变 | `item_content` 已实现；Object Storage 仍是本地目录，未独立内容寻址层 |
| 来源与快照 | URL、文件、导入来源、快照 | `sources` / `source_snapshots` / `item_content` | 长期 | 随来源/对象归档；快照保留用于追溯 | 已实现；连接器覆盖有限 |
| 关系边 | `derived_from` / `references` / `related_to` / supports/challenges | `relations` 关系表 | 随端点对象 | 端点删除时级联或保留墓碑；不做图数据库 | 端点级联；无独立墓碑/版本 |
| 事件 | 创建、更新、状态变更、提案裁决 | `events` 追加表 | 长期 | 不删除、不重写 | 已实现 append-only；无归档分区策略 |
| 提案 | semantic_name / classification / meta_tag / association / cluster / project_brief | `proposals` 关系表 | 到裁决 + 审计期 | 保留 resolved / rejected 记录；不静默删 | 已实现；无统一保留期 |
| 标签定义 / 赋值 | 组、标签、typed params、Profile | `tag_definitions` / `tag_values` / `meta_groups` / `assignment_params` | 长期 | 定义可合并/重命名；赋值可删除/撤销 | 定义/赋值已实现；组合并/层级待补 |
| 上下文 / 集群成员 | context_members / cluster_members | 复合主键关系表 | 随 Context/Cluster | 移除成员行；不删除成员内容 | 已实现；成员变更不写事件（缺口） |
| 资产原件 | 导入文件、图片 | 本地 `data/files` / 资产 registry | 按 D-128：缺快照或派生未完成不丢弃 | 可释放原件，保留快照/派生；`original_state` | `retention.ts` 已实现；全局保留期未定 |
| 临时状态 | 会话、缓存、任务句柄、同步游标 | 运行时 / 短期表 / `sources.cursor` | 短期 / TTL | TTL 或覆盖；不进备份主体 | 部分实现；无统一 TTL |

## 2. 保留与删除规则

1. **原文不可变**：Raw 正文修正 = 新 item + `related_to`，不覆盖旧原文。
2. **软删优先**：item 先 `deleted_at` 进回收站；`purge` 才硬删并级联关系/事件。
3. **事件不删除**：`events` 追加写；删除对象通过状态/回收站表达，不擦历史。
4. **关系随端点**：端点级联删除关系；跨端点历史用事件与墓碑表达（墓碑尚未实现）。
5. **资产可释放**：D-128 只在「有快照且派生完成」时允许释放原件；否则保留。
6. **备份包含主体**：PGlite 数据目录 + `data/files`；临时缓存/运行时状态不进备份。
7. **恢复优先完整**：恢复后对象、关系、事件、来源必须对得上；丢失要显式报告。

## 3. 当前实现证据

| 决策 | 代码 / 测试 |
|---|---|
| items / item_content / relations / events / proposals / sources / tags | `server/persistence/schema.ts` |
| 软删、恢复、purge 级联 | `server/repo/items.ts`；`router.test.ts` |
| 资产保留 D-128 | `server/assets/retention.ts`、`server/assets/registry.ts`、`assets.test.ts` |
| 备份 / 恢复脚本 | `scripts/db-backup.mjs`、`scripts/db-restore.mjs` |
| 迁移版本表 | `server/persistence/versioning.test.ts` |
| 本实验 | `server/persistence/backup-restore.test.ts`（备份 → 删除 → 恢复 → 校验） |

## 4. 已知缺口

- **没有统一版本模型**：item / relation / context membership 的版本语义不一致；领域 10。
- **Object Storage 未独立**：仍是本地文件目录，没有内容寻址/去重层。
- **整体 retention 策略未定义**：D-128 只覆盖「资产原件是否可释放」；冷存储/归档期未定。
- **关系/成员墓碑未实现**：端点删除后关系级联消失，历史只能靠事件推断。
- **PGlite vs PostgreSQL 差异**：备份是目录拷贝；PostgreSQL 需要 pg_dump/恢复路径，未验证。
- **备份恢复演练范围**：本实验验证对象/关系/事件/原文；不验证并发写入、跨版本迁移、大文件。

## 5. 待评审问题

1. 备份是否必须包含 `data/files` 全量，还是只包含 DB + 资产索引？
2. 删除 item 时关系边应级联、保留墓碑，还是软删关系？
3. 事件保留期是否无限？是否需要按年分区/归档？
4. PostgreSQL 部署路径是否使用 `pg_dump` / 逻辑复制，而不是目录拷贝？
5. 资产原件的全局保留期由谁决定（用户/系统/合规）？
6. 是否需要「备份恢复后自动比对」校验器，而不是人工检查？

## 6. 结论

当前实现已支持 items/item_content 分离、软删/恢复/purge、追加事件、来源快照、资产保留判定和
PGlite 目录备份。缺的是统一版本/保留策略、关系墓碑、独立 Object Storage 和 PostgreSQL
备份路径。本实验先验证「备份 → 删除 → 恢复 → 对象/关系/事件对得上」这一条最小闭环。