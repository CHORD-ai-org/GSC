# CONTEXT_CONTRACT.md — 上下文契约

Status: `PROPOSED` — 领域 04 第一纵向切片，2026-12-07
Experiment: `RD-04-001` · Source: `contexts` schema/repo、`CONTEXT_VIEWS.md`、`INFORMATION_MODEL.md` §8

这份契约规定一个 Context 对外的九个字段：**Subject / Scope / Purpose / Owner / Members /
Boundary / Freshness / Access / Relations**。目标不是再写一个端点，而是让 Context 可解释：
为什么这些成员在这里、缺什么、是否过时、谁能读写。

## 1. 字段

| 字段 | 回答什么 | 当前实现 | 约束 |
|---|---|---|---|
| **Subject** | 这个 Context 关于什么？ | `contexts.subject`（必填） | 一句话主题；不替代 title |
| **Scope** | 包含什么、不包含什么？ | `contexts.scope`（必填） | 自由文本；尚未结构化 |
| **Purpose** | 为哪类任务服务？ | `contexts.purpose`（必填） | 更新 purpose 不得复制/丢失成员 |
| **Owner** | 谁负责维护？ | `contexts.owner_id`（默认 `usr_local`） | 所有权；不等于完整 ACL |
| **Members** | 哪些对象 / Cluster 在里面？ | `context_members` 显式行，复合主键 | 只存引用，不复制内容；重复添加拒绝 |
| **Boundary** | 哪些信息明确缺失？ | `contexts.boundary_covers[]` / `boundary_missing[]` / `boundary_as_of`（`RD-04-002`，L3）；DTO 派生 `boundary.declared` | 未声明时 `declared=false`，不能假装"完整"；只写这三列，不动成员 |
| **Freshness** | 最后更新、过期策略 | `updated_at` + `src/lib/contextFreshness.ts`（`RD-04-003`，L2）；尚未接入 DTO/projection | 需要 caller 提供 `as_of` / TTL；`stale` 未进入 API |
| **Access** | 谁可以读、写、共享？ | `owner_id` + 显式 `shares(scope_type='context')`（`RD-04-004`，L3）；`Authz.canViewContext` | 独立授权；Cluster share 不放宽 Context；写角色/审计属领域 09 |
| **Relations** | 与哪些 Context 相关/派生/替代？ | `context_relations` typed edge（`RD-04-005`，L3）：`reference`/`derived_from`/`supersede`/`related` | 显式边；不复制成员、不靠 title 猜、无图数据库 |

## 2. 不变量

- **C1 — 显式成员**：成员必须显式加入；不从标签、嵌入、关系遍历推断。
- **C2 — 不复制内容**：Context 只存 `context_members` 引用；同一 item 可属于多个 Context，
  item/content 仍只有一份。
- **C3 — 复合主键防重复**：同一 Context 不允许重复成员；重复添加返回 `duplicate`。
- **C4 — 任务无关的成员身份**：更新 title/subject/scope/purpose 不改变成员；一个 Context
  可被多个任务消费者读取，不需要复制成员。
- **C5 — View 不是存储层**：Context 是 Context Space 上的显式视图，不拥有成员内容。
- **C6 — 删除成员不删除 item**：移除 membership 只删关系行；成员仍可寻址。
- **C7 — 边界显式且不改成员**（`RD-04-002`）：Boundary 由 `boundary_covers[]` / `boundary_missing[]` /
  `boundary_as_of` 三列派生；未设置时 DTO 明确 `declared=false`，不能默认"完整"；设置/清空 Boundary
  不改变 `context_members`。
- **C8 — 访问独立且可撤销**（`RD-04-004`）：Context 访问 = owner 或显式 `context` 授权；
  Cluster share 不隐式放宽 Context；撤销授权即时生效。完整权限矩阵（写角色、审计）仍属领域 09。
- **C9 — 关系是显式 typed edge**（`RD-04-005`）：Context 间关系是 `context_relations` 里的一行
  `(kind, from, to)`；不复制成员、不自环、不允许重复边；不在 MVP 里做传递推断。

## 3. 当前证据

| 决策 | 代码 / 测试 |
|---|---|
| 九字段中的 Subject/Scope/Purpose/Owner/Members | `server/persistence/schema.ts` `contexts` / `context_members` |
| 显式成员 + 复合主键 + 重复拒绝 | `server/repo/contexts.ts`；`roundtrip.test.ts` |
| 更新 purpose 不改成员 | `server/persistence/context-contract.test.ts` |
| 同一对象属于两个 Context 不复制 | `server/persistence/context-contract.test.ts` |
| 移除成员不删 item | `context-contract.test.ts`；`roundtrip.test.ts` |
| Freshness 纯分类器 | `src/lib/contextFreshness.ts` + 7 tests（L2；未集成） |
| Boundary 显式且不改成员 | `0039_context_boundary.sql`；`server/repo/contexts.ts` `setContextBoundary`；`context-boundary.test.ts`（L3） |
| Context 访问独立可撤销 | `server/scopes.ts`（`context` 类别）；`grantScopeShare`/`revokeScopeShare`；`Authz.canViewContext`；`context-access.test.ts`（L3） |
| Context 间 typed edge 不改成员 | `0040_context_relations.sql`；`server/repo/contextRelations.ts`；`context-relations.test.ts`（L3） |

`RD-04-001` 新增 `server/persistence/context-contract.test.ts`：一个 Context 被两个任务消费者
读取；改 purpose 后成员不变；同一 concept 进入第二个 Context 仍只有 1 item / 1 content；
从第一个 Context 移除后第二个 Context 仍保留。

## 4. 已知缺口

- **Relations 已最小实现，但无生命周期联动**：`RD-04-005` 有 typed edge；`supersede` 只是记录，
  不会隐藏/归档被替代的 Context；无环检测、无传递查询（领域 10）。
- **Context 级 shares 已可读写，但无审计**：`RD-04-004` 实现了 `context` 授权（读判定 +
  授予/撤销），但授权事件不写审计（`cluster_share_events` 是 Cluster 专属）；Context 授权的
  审计痕迹仍是领域 09/10 的缺口。
- **成员变更不写事件**：`addContextMember` / `removeContextMember` 只改成员行；没有
  `events` 历史（领域 04/10）。
- **生命周期缺失**：无 draft/active/archived/merged 状态；无合并/拆分。
- **Freshness 未接入**：`contextFreshness` 只做分类，`as_of`/`stale` 还没有进入
  `ContextDTO`/API；也没有产品 TTL 默认值。
- **任务维度缺失**：没有 `task` 字段；“一个 Context 服务两个任务”目前靠任务消费者读取同一
  membership，不是模型层的任务建模。
- **Context 间关系缺失**：引用/派生/替代没有 typed edge。
- **PGlite only**：Context 约束未在 PostgreSQL 验证。

## 5. 待评审问题

1. Boundary 是必填字段、可选字段，还是从成员/检索动态计算？
2. Freshness 用 `updated_at`、内容哈希、TTL，还是显式 `as_of`？
3. Context 级 Access 与 Cluster share 的关系：继承、复制，还是独立授权？
4. Context 之间的关系用 `relations` 表，还是 Context 专用边？
5. “服务两个任务”是否需要 `task` / `purpose` 多值，还是每个任务一个 Context View？
6. 成员变更是否必须写 `events`，事件挂在 Context 还是 item？
7. 是否需要 Context 生命周期（draft/active/archived/merged）进入 MVP？

## 6. 结论

当前实现已经支持全部九个字段的最小闭环：Subject / Scope / Purpose / Owner / Members
（`RD-04-001`）、Boundary（`RD-04-002`）、Freshness（`RD-04-003`，纯分类器，L2，未接入）、
Access（`RD-04-004`，显式授权）、Relations（`RD-04-005`，typed edge）。全部为 L3 契约测试，
仅 Freshness 为 L2。尚未做的：Freshness 接入 DTO/API、Context 写角色与授权审计、关系生命周期
（supersede 联动、环检测）、Context 生命周期（draft/active/archived/merged）。