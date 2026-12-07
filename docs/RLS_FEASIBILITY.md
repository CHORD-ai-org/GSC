# RLS_FEASIBILITY.md — PGlite 上的行级安全可行性（C4 探针结论）

Status: `PROPOSED` · 2026-12-07 · D-B（是否上 RLS）**仍未拍板**
本文件只记「能不能做、怎么做、代价」，不作为已决定实施。

## 1. 探针做了什么

在真实 PGlite（本仓库依赖的 `@electric-sql/pglite`）上按顺序验证四件事：

1. `CREATE ROLE` / `GRANT` / `ALTER TABLE … ENABLE ROW LEVEL SECURITY` / `CREATE POLICY` 能否执行
2. 超户是否绕过策略（预期：绕过）
3. `SET ROLE` 后策略是否真的过滤行
4. `SET LOCAL` 与会话级 `SET` 的作用域差异

## 2. 结论表

| 步骤 | 结果 | 判据 |
|---|---|---|
| DDL（角色/授权/启用 RLS/建策略） | ✅ 支持 | 全量执行无报错 |
| 超户查询 | ✅ 绕过策略（返回全部行） | RLS 对超户不生效——**这是正确的 SQL 语义，不是缺陷** |
| `SET ROLE app_user` + 会话级 `SET app.user_id` | ✅ 策略生效 | `bob` 看到 `[a,b]`、`alice` 只看到 `[a]`（`a` 是 alice 的、且经 `c1` 共享给 bob） |
| `SET LOCAL` **在事务外** | ❌ 不生效 | 两次查询都返回 `[]`——`SET LOCAL` 只在事务块内有效，事务外被静默忽略 |
| `BEGIN` + `SET LOCAL` | ✅ 生效 | 事务内 `bob` 正确看到 `[a,b]` |

## 3. 要落地必须满足的三个前提（都不是自动的）

1. **每个请求都要切到非超户连接**。用超户连接（默认 `postgres` 用户）跑应用，
   RLS 等于不存在。这要求连接池使用专用角色，且 `GRANT` 面要精确到表与列。
2. **每请求一个事务，`SET LOCAL app.user_id` 必须在 `BEGIN` 之后**。
   本仓库当前的 `dispatch` 没有按请求包事务——这一条是最大改动
   （`server/pipeline.ts` 的 `dispatch` 要包 `db.transaction`，且所有 repo 函数要走 `tx`）。
3. **策略要写对**。授权谓词与 `authz.visibleItemPredicate()` 必须是同一份规则，
   否则应用层与数据库层会给出不同答案——那比只有一层更糟（无法归因）。

## 4. 代价估算（基于本仓库结构）

| 项 | 改动面 | 风险 |
|---|---|---|
| 连接角色分离 | `persistence/client.ts` + 部署配置 | 中：现有 DSN 是超户，生产要新角色并 `GRANT` 全表 |
| 每请求事务 | `pipeline.ts` `dispatch` + 全部 repo 函数签名 | **高**：`db` 要变成「已开事务的 handle」，改动铺满 repo 层 |
| 策略 DDL | 迁移 0039（items / clusters / cluster_members / shares / contexts / sources / captures / conversations） | 中：策略写错会静默空集，必须有对账测试 |
| 对账测试 | 应用层谓词 vs RLS 结果逐条比对（影子双跑） | 低：可以按现有 `authz_matrix` 扩展 |

## 5. 我的建议（供 D-B 拍板用）

**不建议现在做。**

- 当前两道闸（应用层谓词 + 静态门禁测试）已经把 6 类越权全部钉住，且**有回归测试**。
  RLS 的价值是「漏写也安全」，但代价是把 `pipeline.ts` 的请求路径改成事务包裹，
  这会影响全部 93 个测试文件里对 `db` 的假定。
- 真正需要 RLS 的时机是「多团队共用一套库」。现在还是单机原型（`GSC_AUTH_REQUIRED` 默认关）。
- 如果做，顺序应是：**先补 C5 剩余项**（已完成）→ **先上 postgres 适配器**（连接池支持角色切换更干净）
  → 再做 RLS。在 PGlite 上先做会把事务包裹的成本付两次。

## 6. 复验方式

探针已删（不留仓库文件）。若要复验，按 §1 的四步在 `scripts/` 下重写一个 `.mjs`，
用 `@electric-sql/pglite` 的 `create()` + `exec()`/`query()`，期望得到 §2 的表。
关键一条：**`SET LOCAL` 必须在 `BEGIN` 之后**，否则会得到空集且不报错。