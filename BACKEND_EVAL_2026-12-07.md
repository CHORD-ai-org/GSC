# BACKEND_EVAL_2026-12-07.md — 后端严苛评估（第二轮·加固后）

> 方法：读码 + 真跑。系统测指标为本轮实测；越权问题全部用临时探针跑真 router 复现，探针已删除。
> 基线：`npx vitest run` → **93 文件 / 420 通过 / 1 跳过 / 66.7s**；`tsc --noEmit` → **0 错**；`eslint server` → **0 错**。

## 0. 结论先行

**上一轮修的 6 类越权是真的修好了**（有回归测试钉住）。但它们只覆盖了「条目」与「分组」这两类资源，
**另外 9 条跨租户路径仍然敞开**，其中 2 条能造成实质破坏：

| 编号 | 问题 | 后果 |
|---|---|---|
| **A-1** | 任何 rw token 可删除**任意用户** | `DELETE /api/users/:id` 把别人删掉，其全部数据级联消失 |
| **A-2** | 任何 rw token 可列出**全库用户与全部 token** | 拿到别人的 userId、token id、scope |
| A-3 | 回收站跨租户 | B 能看到 A 删掉的条目标题与正文 |
| A-4 | 分组可以塞入**别人的条目**，再经 export 读出全文 | 已复现：`TOP SECRET PAYLOAD A` 原样出现在 B 的导出里 |
| A-5 | 标签值可写到**别人的条目**上 | 已复现：B 注入 `INJECTED`，A 在自己的条目上看到它 |
| A-6 | 可删除**别人创建的关系边** | 已复现：A 删掉 B 建的关系，200 |
| A-7 | 可给**别人的条目**建关系 | 已复现：B → A 的边 201 |
| A-8 | 提案可针对**别人的条目**创建 | 已复现：201 |
| A-9 | 幂等键遗留 `in_progress` 无 TTL 清理 | 进程崩溃后同键永久 409 |

**为什么上一轮的门禁没拦住**：`authz_static_gate.test.ts` 只检查「handler 里有没有出现授权调用」。
`hUsersList`、`hTrashGet`、`hTagValuesCreate` 这类函数**签名里连 `:id` 都没有**（或者 id 在 body 里），
扫不到；而 `hClusterMemberAdd` 有 `authz.clusterRole()`——它检查的是「我能不能改这个分组」，
**没有检查「我要塞进去的这个条目我能不能看」**。这是「授权检查存在但检查错了对象」。

| 维度 | 分 | 变化 |
|---|---|---|
| 授权与租户隔离 | **3 / 10** | 5→3：条目/分组那层守住了，但用户/token/回收站/标签/关系/提案六层没守住，且新增两条破坏性 |
| 数据完整性 | 6 / 10 | 4→6：乐观锁、幂等占位、webhook 重投都真的修好了；但幂等无 TTL、32 处多写无事务 |
| 性能与可扩展 | 6 / 10 | 3→6：4.5–6× 是真的；但分页 `limit=abc` 返回全表 |
| 架构与可维护 | 4 / 10 | 持平：`router.ts` 2872 行 / 137 handler，比上轮更长 |
| 测试 | 6 / 10 | 持平：420 绿，但**没有一个测试覆盖"B 碰不到 A 的用户/token/回收站/标签"** |
| 输入校验 | 5 / 10 | 新增维度：`limit=abc` → 返回全部行 |
| 可观测性 | 6 / 10 | 持平：有 RED 指标 + reqId + 脱敏；`/metrics` 已加鉴权 |
| 文档一致性 | 5 / 10 | 4→5：本轮回收了四行，但 `IMPLEMENTATION_STATUS` 内仍有 4 处历史段写「16 tests」 |

**一句话**：骨架是好的，但**租户隔离只做了两条资源**。现在的测试套件能证明「条目不会串」，
不能证明「用户不会互相删除」。这比上一轮更危险——因为加固的叙事已经写进了文档。

---

## 1. 阻断级（P0）

### P0-1 `DELETE /api/users/:id` —— 任何人可删除任何用户（已复现）

```ts
// server/router.ts:2244
async function hUserDelete(ctx: RouteCtx) {
  const removed = await deleteUser(db, params[0]);   // 无任何归属判定
```

实测：B（普通 rw token）`DELETE /api/users/{A}` → **200 `{deleted:true}`**，随后 A 从用户列表消失。
`users.id` 是 `items.owner_id` / `entitlements.user_id` 等十余处的外键，删用户会级联带走数据。

### P0-2 `GET /api/users` 与 `GET /api/tokens` —— 全库枚举（已复现）

实测：B 拿到 3 个用户（含 `usr_local`）与 3 个 token 的 `id/name/scope/userId`。
token 列表不含明文（这点是对的），但**给了 B 一份「该删哪个 id」的清单**，与 P0-1 组合成完整攻击链。

### P0-3 分组可塞入他人条目，再经导出读出全文（已复现）

```ts
// server/router.ts:1441  hClusterMemberAdd
const role = await authz.clusterRole(params[0]);
if (role !== 'owner' && role !== 'edit' && role !== 'manage') return fail(...);
await addClusterMember(db, params[0], body.item_id);   // ← item_id 从未被授权检查
```

实测：B 建自己的分组 → `POST /members {item_id: A的条目}` → **201** → `GET /clusters/{B的}/export`
→ `materials[0].excerpt` = **`TOP SECRET PAYLOAD A`**。

这条是「授权检查存在但检查错对象」的典型：代码问了「你对这个分组有写权限吗」，
没问「你要塞进来的这个条目属于谁」。同类还有 `cluster/profile`（复现出 A 的标题进入 B 的 projection）。

### P0-4 标签值可写到他人条目（已复现）

```ts
// server/router.ts:1861  hTagValuesCreate —— 直接 createTagValue(db, body, viewerId)
```

实测：B `POST /api/tags/values {item_id: A的条目, value:'INJECTED'}` → **201**；
A 查自己条目的标签值，看到 `["INJECTED"]`。数据被污染，且 A 无从判断来源。

### P0-5 关系边双向越权（已复现）

- `POST /api/relations` 只校验两个 id 存在（`relations.ts:53`），不校验归属 → B 可以给 A 的条目建边。
- `DELETE /api/relations/:id` 只按 id 删（`router.ts:1041`）→ A 可以删掉 B 建的边，**200**。

后果不只是脏数据：`GET /api/items/:id` 会把 relations 一起返回（`router.ts:567`），
于是**任何一方都能通过关系边看到对方的条目 id**，且关系删除会让对方的图谱静默缺边。

### P0-6 回收站全库（已复现）

`hTrashGet` → `listDeletedItems(ctx.db)` 无 owner 过滤。B 看到 A 刚删的条目，含标题与 `content_text`。

### P0-7 提案可针对他人条目创建（已复现）

`hProposalsCreate` 无归属判定 → B 给 A 的条目创建提案，201。裁决侧上一轮已修，但**投毒侧没修**：
A 会在自己的提案列表里看到一条自己没提过的建议（且它带 `source: 'agent'`，看起来像系统生成的）。

---

## 2. 高危（P1）

### 2-1 `limit=abc` 返回全表（已复现）

```
limit=abc  → 200, count=300（全表）
limit=0    → 200, count=1
limit=-5   → 200, count=1
```

原因：`Number('abc')` = `NaN`，`Math.min(Math.max(NaN,1),200)` = `NaN`，
SQL 侧 `limit(NaN + 1)` 被 PGlite 当作无限制。**这是「非法输入被静默当成"全部"」**，
既是正确性问题也是放大攻击面（一个请求拉全库）。同一模式出现在 2 处（items、events）。

### 2-2 幂等占位无 TTL（代码确认，未构造复现）

`idempotency.ts` 只在「执行抛错」路径删占位。进程在 `exec()` 中途被 kill（部署、OOM、Ctrl-C）
→ 该 `stored_key` 永远停在 `status IS NULL` → 同键请求**永久 409**。
表里有 `created_at` 且有索引，但没有任何清理逻辑。

### 2-3 32 处多写没有事务

`db.transaction` 只在 6 处使用；repo 层有 32 处 `await db.insert`。
其中 `createTagValue`（插值 + 可能插定义）、`addClusterMember`（插边 + 更新分组时间）、
`grantCreditPack`（插入 + 改订单）都是「两条写必须一起成」的语义，现在任一条失败会留下半截状态。

### 2-4 计量失败静默吞掉

`meter.ts:34` 的 `.catch(() => {})` 吞掉所有计量写入错误——**这是收入损失且不可观测**。
注释写「metering must never break a request」是对的（不该阻塞请求），但应该计数上报，
否则对账时永远对不上。

### 2-5 `void` 异步与未处理的浮空 Promise

`index.ts` 里的 `setInterval` 都包了 `.catch`，但 `intel/scheduler` 与 `sync/scheduler`
内部的 `void` 调用链没有统一兜底；一个 reject 在 Node 22 下会触发
`unhandledRejection`（默认行为随版本变化，当前是崩溃）。

---

## 3. 中危（P2）

| 问题 | 位置 | 影响 |
|---|---|---|
| `router.ts` 2872 行 / 137 handler | `server/router.ts` | 比上轮多了 170 行；授权漏写靠测试而非结构 |
| 授权检查散落在 6 种形态 | `authz.*` / `ownerOnly` / `clusterOwnerOnly` / `contextHidden` / `sourceHidden` / 直接手写 | 新增路由时选错形态的概率高 |
| 49 处空 `catch {}` | 全仓 | 降级不可观测，排障靠猜 |
| 关系表无 `owner_id` | `relations` 表 | 「谁建的边」只在 events 里有，删除权限无从判定 |
| 标签定义全局共享 | `tag_definitions` | 可能是有意（受控词表），但注释里没说清 |
| `listDeletedItems` 拉整张 `item_content` | `repo/items.ts:407` | 与 DB-4 修过的列表同一个旧病，只是没改这里 |
| 文档内仍有 4 处「16 tests」 | `IMPLEMENTATION_STATUS.md:166/182/196/233` | 历史段未标注 as-of，读者会误以为现状 |

---

## 4. 该给的分（诚实部分）

真做对了、这轮验证过的：

- **条目层授权**：`authz_matrix.test.ts` 10 条断言全绿，包括「view 共享 purge → 403」（上一轮 P0）
- **乐观锁**：5 并发严格模式 1 成功 4 冲突，版本推进次数与写入次数相等（`integrity_c5.test.ts`）
- **幂等**：并发 6 请求只执行 1 次、跨租户同键不互撞、抛错后可重试（3 条断言）
- **webhook 三态**：failed 可重投（这条确实需要专门写测试才说得清）
- **性能**：同脚本同并发 4.5–6×，且拒绝把 30ms 说成 3ms
- **生产门禁**：`GSC_ENV=production` 拒绝未鉴权、拒绝 TLS 跳过校验
- **输入上限**：70KB 字段 → 413、600 字标题 → 400、原型污染 body 不炸

这些不是纸面声明，每一条都有对应的真跑证据。地基质量高于绝大多数同类原型。

---

## 5. 修复顺序（第二批）

| 批次 | 内容 | 半天/天 |
|---|---|---|
| **C6-a** | P0-1..P0-7 全部：users/tokens/trash/tags/relations/proposals 六层补归属；**并且**给 `addClusterMember` 加「条目可写性」检查 | 1.5 天 |
| **C6-b** | 扩展静态门禁：不只查「有没有授权调用」，还查「**body 里的 id 是否被授权**」（识别 `body.item_id` / `body.target_id` 等约定字段） | 0.5 天 |
| **C6-c** | `limit` 解析统一成 `parseLimit()`：非整数/≤0 → 400 而不是静默全表 | 0.5 天 |
| **C6-d** | 幂等占位 TTL（启动清理 + 定期清理 >1h 的 `status IS NULL`）；计量失败计数 | 0.5 天 |
| **C6-e** | 32 处多写包事务（按 repo 函数逐个加，每加一个跑一次对账测试） | 2 天 |

**前 2 天（C6-a + C6-b）拿到**：跨租户问题归零 + 门禁升级为「对象级」。
这两天的价值高于后面所有：它是**唯一能把「下一类漏写也挡住」的改动**。

---

## 6. 复现方式

探针已删除。复现骨架：建两个用户 A/B（root token 造），A 建条目 → 用 B 的 token 打以下端点，
期望从「当前返回值」变成「403/404」：

```
DELETE /api/users/{A}                         200 → 应 403/404
GET    /api/users                             200（含 A）→ 应只返回自己或运维面
GET    /api/tokens                            200（含 A 的）→ 应只返回自己的
GET    /api/trash                             200（含 A 的条目）→ 应为空
POST   /api/clusters/{B的分组}/members  {item_id: A的}   201 → 应 403
GET    /api/clusters/{B的分组}/export        200（含 A 正文）→ 应为空
POST   /api/tags/values {item_id: A的}        201 → 应 403
POST   /api/relations {to_id: A的}            201 → 应 403
DELETE /api/relations/{B建的}                 200 → 应 403
POST   /api/proposals {target_id: A的}        201 → 应 403
GET    /api/items?limit=abc                   200 全表 → 应 400
```