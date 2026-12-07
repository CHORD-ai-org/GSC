# AUTHZ_TENANCY_10X_PLAN.md — 授权与租户隔离 10× 计划

Status: `PROPOSED` · 2026-12-07 · 依据 `BACKEND_EVAL_2026-12-07.md`
未拍板前不动 repo 层与路由表。

## 0. 先把「十倍」变成能量的一次数

上一轮说「十倍」，量出来是 4.5–6×（性能）。这一轮说的是**安全覆盖面**，同样必须可量。

| 指标 | 今天（实测） | 目标 | 怎么算 |
|---|---|---|---|
| 带 `:id` 却未判授权的 handler | 0 / 40（静态门禁绿） | 0 / 40 | 门禁 |
| **body 里带 id 却未判授权的 handler** | **未知（门禁扫不到）** | 0 | 新门禁 |
| 已复现的跨租户路径 | **9 条**（A-1..A-9） | **0** | 逐条真跑 |
| 路由总数 / 声明了访问类别的路由 | 103 / **0** | 103 / **103** | 启动即拒启动 |
| 租户隔离断言数 | **0**（420 个测试里没有一条测「B 碰不到 A 的用户/token/回收站/标签」） | **≥ 412**（103 路由 × 4 身份） | 矩阵测试 |
| 漏写的发现时机 | 线上或人工 review | **启动失败 / 测试红** | 结构保证 |

**能诚实说的十倍**：租户隔离断言 0 → 412+；漏写发现从「线上」提前到「`npm start` 起不来」。
**不能说的**：这不是性能计划，不谈加速倍数。

## 1. 根因：不是 9 个 bug，是一个结构缺陷

三条都指向同一件事——**授权没有「位置」**，它散在 137 个 handler 的函数体里：

1. **声明缺失**：路由表只有 `pattern + method + handler`，没有任何一处写着「这条路由需要什么权限」。
   要判断一条路由是否安全，只能读 handler 实现。
2. **检查对象错位**：`hClusterMemberAdd` 有 `authz.clusterRole()`，问的是「我对这个分组有没有写权限」，
   **没问「我要塞进去的这个条目属于谁」**。存在检查 ≠ 检查对了。
3. **门禁只认函数名**：`authz_static_gate.test.ts` 扫 handler 源码里有没有出现授权调用。
   `hUsersList`、`hTrashGet`、`hTagValuesCreate` 没 `:id`、id 在 body 里，**扫不到**。

一句话：**今天的正确性靠「每个写代码的人每次都记得」。** 这就是要拆掉的东西。

## 2. 目标形态：授权声明进路由表，由 dispatch 统一执行

### 2.1 一条路由长这样

```ts
// 现在
{ pattern: /^\/api\/users\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hUserDelete, idem: true }] },

// 之后
{
  pattern: /^\/api\/users\/([^/]+)$/,
  access: { kind: 'self', from: 'param0' },            // ← 新增，必填
  ops: [{ method: 'DELETE', handler: hUserDelete, idem: true }],
},
```

`access` 是一个**封闭枚举**，只有五种，全部在 `dispatch()` 里执行，handler 不再自己判：

| `access.kind` | 含义 | 判定 | 用于 |
|---|---|---|---|
| `public` | 无需身份 | 无 | `/healthz`、`/api/docs` |
| `session` | 有合法 viewer 即可，数据按 viewer 过滤 | `authz` 已建 | `/api/items`（列表内部用谓词）、`/api/profile` |
| `ops` | 运维面（当前 = 仅 `usr_local` / 显式 admin） | `viewerId === DEFAULT_USER_ID`（GSC_AUTH_REQUIRED=0）| `/api/users`、`/api/tokens` |
| `owner` | 资源归属者 | 解析 `resource` 的 owner，与 viewer 比 | `/api/items/:id`（写/销毁）、`/api/captures/:id` |
| `scopeRole` | 共享角色 | `authz.scopeRole(type, id)` 至少 view | `/api/clusters/:id/*` |

`resource` 与 `action` 分开声明，因为同一条路由不同方法不同要求：

```ts
access: { kind: 'owner', resource: { type: 'item', from: 'param0' }, action: 'write' }
```

`action ∈ {read, write, destroy}`。`destroy` 要求 owner（`itemDestroyDenied` 已是这个语义），
`write` 允许 owner/edit/manage，`read` 允许 owner/view。

### 2.2 对象级：body 里的 id 也要判

这是 A-3..A-7 的公共成因。光声明 `access` 不够——`POST /api/clusters/:id/members` 的组是 `scopeRole`，
但 `body.item_id` 是一次**额外的**对象访问。所以路由表再加一个字段：

```ts
{
  pattern: /^\/api\/clusters\/([^/]+)\/members$/,
  access: { kind: 'scopeRole', scope: 'cluster', from: 'param0', minRole: 'edit' },
  bodyRefs: [{ field: 'item_id', as: { type: 'item', action: 'read' } }],   // ← 新增
  ops: [{ method: 'POST', handler: hClusterMemberAdd, body: true, idem: true }],
},
```

`bodyRefs` 在 `dispatch()` 里、handler 之前执行：body 里的每个被点名 id 都要过一遍授权，
不过就 403/404。约定字段名固定（`item_id` / `target_id` / `from_id` / `to_id` / `source_id` / `item_ids`），
**新增字段必须显式声明，不声明就当没有**——这一点由第 5 节的代码扫描测试兜住。

## 3. 为什么这能「挡住下一类漏写」

因为**不写就起不来**。

```ts
// server/pipeline.ts
export function assertRouteAccessDeclared(routes: RouteSpec[]): void {
  const missing = routes.filter((r) => !r.access).map((r) => r.pattern.source);
  if (missing.length > 0) {
    throw new Error(`Routes missing access declaration (fail-closed):\n  ${missing.join('\n  ')}`);
  }
}
```

`index.ts` 在 `listen()` 之前调用它。**103 条路由，任何一条没声明 → 进程拒绝启动。**
这比任何 code review 都硬：review 会漏，启动不会。

三道闸的分工：

| 闸 | 时机 | 挡住什么 |
|---|---|---|
| `assertRouteAccessDeclared` | 启动 | 新增路由没声明 access / bodyRefs |
| `dispatch()` 执行 access + bodyRefs | 每个请求 | 声明了但判错、或漏判 body id |
| 103×4 矩阵测试 | CI | 声明对了但语义错（比如 `read` 误写成 `public`） |

## 4. 分阶段（按「先止血、后结构」排序）

### C7-0 止血：先把 9 条已复现的补上（0.5 天）

不重构，只加判定，与评估报告 A-1..A-9 一一对应。**当天就能让 9 条从 200/201 变 403/404。**

| 编号 | 路由 | 加什么 |
|---|---|---|
| A-1 | `DELETE /api/users/:id` | `ownerOnly(ctx, id, ...)` + `ops` 语义：只有 `usr_local` 或 admin 可删 |
| A-2 | `GET /api/users`、`GET /api/tokens` | 改为 `ops`：非运维面只返回自己那一条 |
| A-3 | `GET /api/trash` | `listDeletedItems(db, ctx.viewerId)` |
| A-4 | `POST /clusters/:id/members` | `bodyRefs: item_id → item/read` |
| A-5 | `POST /api/tags/values` | `body.item_id` 走 `canViewItem`（至少 read；写属性用 write） |
| A-6 | `DELETE /api/relations/:id` | 关系归属：`from_id` 与 `to_id` 双方都要 `canViewItem`，写操作要求至少一方可写 |
| A-7 | `POST /api/relations` | `from_id`/`to_id` 都要 `item/read` |
| A-8 | `POST /api/proposals` | `target_id` 要 `item/read` |
| A-9 | 幂等占位 TTL | 启动清一次 + 每 10 分钟清 `status IS NULL AND created_at < now()-1h` |

**验收**：把 `BACKEND_EVAL_2026-12-07.md` §6 的 11 行复现命令写成 `authz_cross_tenant.test.ts`，
全部从「当前返回值」变成「403/404」。这 11 条是回归。

### C7-1 声明：给 103 条路由填 `access` 与 `bodyRefs`（1 天）

机械但必须逐条读。分类原则：

- 带 `param0` 且资源是条目 → `owner` / `action` 按方法
- 带 `param0` 且资源是分组 → `scopeRole`
- 资源在 body（`item_id` 等）→ 用 `bodyRefs`，主 `access` 用 `session`
- 列表/画像/概览 → `session`（内部已用 `visibleItemPredicate()`）
- 用户/token/运维 → `ops`
- 静态资源（`/api/docs`、`/openapi.json`、`/foragents.md`）→ `public`
- 连接器名（`/api/auth/:name/*`）→ `session`（名字不是资源）

同时**删掉 handler 里重复的手写判定**——否则两处会漂移。这一步会让 `router.ts` 净减少代码。

### C7-2 执行：dispatch 统一判 + 启动 fail-closed（0.5 天）

`pipeline.ts` 里加 `enforceAccess()` 与 `enforceBodyRefs()`，`index.ts` 调用 `assertRouteAccessDeclared`。
`RouteCtx` 增加 `access` 方便 handler 读（如 `owner` 判定已把 owner 查过，handler 不必再查）。

**这一步完成后，`authz_static_gate.test.ts` 的源码扫描门禁可以退役**——它存在的唯一理由是
「授权不在结构里」。结构里有了，静态扫描就是次优解。

### C7-3 矩阵测试：103 × 4 身份（1.5 天）

四个身份：`owner` / `shared-view` / `shared-edit` / `stranger`。每条路由至少断言：

| 身份 | 期望 |
|---|---|
| owner | 2xx |
| shared-view | 读 2xx，写 403 |
| shared-edit | 读/写 2xx，destroy 403 |
| stranger | 404（不可见即不存在，D-092） |

生成方式：路由表驱动（不手写 412 条），但**每条资源要能自动造 fixture**（item / cluster / capture / conversation）。
新增 `server/authz_matrix_generated.test.ts`，与手写的 `authz_matrix.test.ts` 并存（手写的那 10 条守住具体历史 bug）。

### C7-4 文档纠偏（0.5 天）

`SECURITY_MODEL.md` 现在写「6 类越权全部闭合」。**这句在第二轮评估里被推翻了。** 改成：

> 条目与分组两层已闭合（有矩阵断言）。用户/token/回收站/标签/关系/提案六层在 2026-12-07 评估中复现了 9 条跨租户路径，
> 修复见 `AUTHZ_TENANCY_10X_PLAN.md` C7-0..C7-3。

并把 `THINKING.md`、`IMPLEMENTATION_STATUS.md`、`DECISION_LOG.md` 里对应的过度声明同步降级。
**这是必做项，不是收尾项**——文档替代码担保是比代码缺陷更危险的东西。

## 5. 防回潮：三个「不写就红」的检查

| 检查 | 文件 | 触发 |
|---|---|---|
| 路由无 `access` | `pipeline.ts` 启动断言 | 进程起不来 |
| body 里出现约定 id 字段但路由未声明 `bodyRefs` | 新测试「扫描所有 handler 源码里的 `body.xxx_id`」 | CI 红 |
| `access` 声明的 `resource.from` 指向了不存在的 param 下标 | `dispatch()` 首次执行 + 测试 | 500 / CI 红 |

第三条特别要写：`from: 'param3'` 但路由只有两个捕获组，是**最容易犯的复制粘贴错**。
`assertRouteAccessDeclared` 顺带校验 `from` 的下标不超过 `pattern` 的捕获组数——启动即可发现。

## 6. 风险与不做什么

**风险**

1. **C7-1 是体力活且易错**：103 条逐条判，判错一条就是一条越权。对策：C7-0 先把已知 9 条用旧写法修好，
   C7-1 填表后**立刻跑矩阵**，判错的会在矩阵里红。
2. **删掉 handler 里的手写判定有回归风险**：`itemDestroyDenied` 的 owner-only 语义要完整搬进 `access`。
   对策：C7-1 期间两套并存，矩阵绿了才删。
3. **`ops` 语义现在依赖 `GSC_AUTH_REQUIRED=0`**：开了鉴权就没人能调 `/api/users`。
   对策：显式引入 `admin` 标记（`users.is_admin`），不靠「是不是默认用户」这种间接判据。

**不做**

- 不做 RLS。已证 PGlite 可行（`docs/RLS_FEASIBILITY.md`），但要把 `pipeline.ts` 全请求包事务，
  与 C7 的改动冲突，先后顺序会打架。C7 之后单独评估。
- 不做 ABAC / 策略引擎。五类 `access.kind` 够用，多一类就是多一条没人读的规则。
- 不动性能。这轮不加索引、不改 SQL。

## 7. 验收（全部可真跑）

```
# 1. 结构
npm start                                  # 故意删一条 access → 必须拒启动
# 2. 已知 9 条
npx vitest run server/authz_cross_tenant.test.ts    # 11 条，全绿（今天是 9 红）
# 3. 矩阵
npx vitest run server/authz_matrix_generated.test.ts # ≥ 412 条断言
# 4. 全量
npx vitest run && npx tsc --noEmit && npx eslint server
```

**完成判据**：`authz_cross_tenant.test.ts` 11 条全绿，且把其中任意一条路由的 `access` 删掉，
`npm start` 起不来、矩阵测试红。**证明的是机制，不是这 11 条。**

## 8. 时间与优先级

| 阶段 | 内容 | 天 | 价值 |
|---|---|---|---|
| C7-0 | 9 条止血 + 11 条回归 | 0.5 | 立刻关掉已知漏洞 |
| C7-1 | 103 条声明 | 1 | 把授权从函数体搬进结构 |
| C7-2 | dispatch 执行 + 启动 fail-closed | 0.5 | 从此漏写 = 起不来 |
| C7-3 | 412+ 矩阵 | 1.5 | 语义正确性 |
| C7-4 | 文档纠偏 | 0.5 | 停止过度声明 |
| **合计** | | **4 天** | |

**若只有 1 天**：只做 C7-0 + C7-4。前者关掉 9 条真实越权，后者停止文档说谎。
**C7-1/2/3 是唯一能让「下一类」不复现的改动，值得排在所有功能开发之前。**
