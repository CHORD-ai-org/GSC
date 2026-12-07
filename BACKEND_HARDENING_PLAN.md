# BACKEND_HARDENING_PLAN.md — 十倍修复计划

Status: `PARTIALLY EXECUTED` · 2026-12-06 起草，2026-12-07 执行 C0/C1/C2/C3
依据 `BACKEND_EVAL_2026-12-06.md`（读码 + 真跑复现）

## 执行状态（2026-12-07）

| 战役 | 状态 | 证据 |
|---|---|---|
| C0 靶场 | ✅ 完成 | `bench-backend.mjs` 加 `BENCH_AUTH` / `BENCH_CONCURRENCY`；`authz_matrix.test.ts`（10 条真 HTTP）；`authz_static_gate.test.ts`（静态闸门 3 条） |
| C1 铁壁 | ✅ 完成 | 6 类越权闭合 + 静态扫出的 9 处补判；`D-137/138` |
| C2 拆骨 | ✅ 完成 | json-cache（每请求文件读归零）、`quotaLimit` 一次查询、`usageSince` 改 SQL 聚合；`D-139` |
| C3 换引擎 | ✅ 完成 | `visibleItemPredicate` 下推；搜索/事件/关系/聚合全改；迁移 0033 索引；`D-137` |
| C5 定海 | ❌ 未开始 | 乐观锁 / 幂等占位 / webhook 重投 —— 下一批 |
| C4 双保险 | ❌ 未开始 | RLS（PGlite 支持性未验） |

**实测结论：4.5–6×，不是 10×**。原因见 `BACKEND_PERF_BEFORE_AFTER.md` §2：剩余不在应用层，
在 PGlite 单线程 WASM 底座与 97 KB 列表载荷。要再往下走需 postgres 适配器（并发）或减 payload。

决策：D-A 取「全部 repo 走统一谓词」（已执行）；D-B（RLS）仍 `OPEN`；D-C（契约破坏性变更）仍 `OPEN`。

## 0. 先把「十倍」变成能验收的数

十倍不是形容词，是同一把尺子前后各量一次。尺子已经存在：`scripts/bench-backend.mjs`（零新依赖，自动写 `docs/BACKEND_PERF_BASELINE*.md`），基线也已经在 `docs/BACKEND_PERF_BASELINE_10K.md` 里（PGlite，1 万条，并发 8）。

| 指标 | 今天（10k 基线实测） | 目标 | 倍数 | 10x 靠什么 |
|---|---|---|---|---|
| `GET /api/items` p50 | 166.6 ms | **≤ 16 ms** | 10× | 授权下推 SQL，删掉全表算 id + `IN(全部 id)` |
| `GET /api/items?q=` p50 | 256.5 ms | **≤ 25 ms** | 10× | 同上 + `pg_trgm` 索引 + 去掉相关子查询 |
| `GET /api/search` p50 | 649.1 ms | **≤ 60 ms** | 10× | 不再拉 400 条 + 整张 `item_content`；改 SQL 侧匹配 + 独立 limit |
| `GET /api/items/:id` p50 | 33.7 ms | **≤ 12 ms** | 3×（**诚实上限**） | 去掉每请求 2 次同步文件读 + 1 次身份查询 + 7 次授权查询；HTTP+序列化地板约 4 ms，10× 是假的，不承诺 |
| 写 p95 | 57.4 ms | ≤ 40 ms | 1.4× | 受 token bucket（60/min）约束，吞吐是策略不是缺陷 |
| 每请求同步文件读 | 1 次（开鉴权时 2 次） | **0** | — | `readLocalUserId` + `verifyApiToken` 改内存缓存 |
| 单条详情 DB 查询数 | 认证用户 8–11 / 浏览器会话 4 | **3** | 2–3× | 合并身份、配额、授权三组查询 |
| 无授权端点 | **6 类**（已复现 4） | **0** | — | 静态门禁 + 角色矩阵 |

安全十倍的验收口径（同样是数）：**135 个 handler × 3 种角色 × 5 类动作 = 2025 条断言全绿**，其中今天至少 6 条是红的。

## 1. 根因（不是 bug 清单，是三个结构缺陷）

| 缺陷 | 事实 | 后果 |
|---|---|---|
| 授权是**算出来的集合**，不是 SQL 谓词 | `authz.ts:63-73` 每请求 `select id,owner from items` 全表拉回，再 `IN(几千个 id)`（`repo/items.ts:82-85`） | 列表/搜索/事件三条路都 O(N)；N=10 万时直接不可用 |
| 授权是**手写调用**，不是结构强制 | `router.ts` 2702 行 / 135 handler；`hOutlineGet`、`hItemPurge`、`hProposalsList` 各自忘了不同的一句 | 漏写即越权，且没有编译期或测试期拦截 |
| 请求路径有**常数项债务** | 每请求 2 次 `readFileSync`、1 次 `getUser` 查询、认证用户再 3 次配额查询 | 所有端点一起慢，且与数据量无关，改一处全线受益 |

三个一起改才叫十倍；只修 P0 是止血，不是提升。

## 2. 五场战役

### C0 · 靶场（第 0 天，后面每步都靠它定输赢）

- **Purpose**：今天没有一把能证明"变快了/变严了"的尺子。
- **Scope**：`scripts/bench-backend.mjs` 加 `GSC_PG_DSN` 分支（真 Postgres 跑一遍）；新增 `scripts/authz-matrix.mjs`（3 角色 × 6 资源 × 5 动作，输出红绿表）。
- **Interacts with**：`server/config.ts`、`persistence/client.ts`、`tokens.ts`。
- **Does not own**：前端、部署流水线。
- **Minimum**：两条命令能跑出今天这张表，数字与 `BACKEND_PERF_BASELINE_10K.md` 一致（±15%）。
- **Test**：`node scripts/bench-backend.mjs` 退出码 0；矩阵脚本输出 6 行红。

### C1 · 铁壁（P0，1 天）

- **Purpose**：view 共享者能物理删库、陌生人能读正文——这是"外部用户上线前必须没有"的级别。
- **Scope**：`hItemPurge` / `hItemRestore` 补 `forbidden`；`hOutlineGet` 加 `canViewItem`；`search` 对 clusters/contexts 按 owner+share 过滤；`/api/proposals*`、`/api/profile/*`、`/api/overview/*` 全部接 `authz`；`internal` 错误改固定文案 + `reqId`（`pipeline.ts:133`）；`/metrics`、`/readyz` 移到鉴权后；DB TLS 打开证书校验（`client.ts:82`）。
- **Interacts with**：`router.ts`、`authz.ts`、`repo/proposals.ts`、`repo/overview.ts`、`agent/fragments.ts`、`pipeline.ts`。
- **Does not own**：RLS、限流多实例化。
- **User flow**：B（view 共享）点删除 → 403；点"彻底删除" → 403，条目还在；C（无关系）打开任何 id → 404。
- **Minimum**：上面 6 条断言全绿。
- **Test**：`npx vitest run server/authz.test.ts` + 新增 `authz_regression.test.ts`（把本轮探针固化，永久防回潮）。

> 本轮探针已证：`DELETE` 403 而 `purge` 200，A 事后 GET 404。修复后必须把这两条写进测试，否则下次重构会再丢。

### C2 · 拆骨（请求路径常数项，2 天）

- **Purpose**：33.7 ms 的详情里，一大半花在与数据无关的固定开销上。
- **Scope**：① `verifyApiToken` 改「启动加载 + 写时失效」的内存索引（`tokens.ts`），同步文件读归零；② `readLocalUserId` 同样缓存；③ 身份解析与配额检查合并成一次查询，且**只在真实租户**上跑（浏览器会话 `usr_local` 跳过）；④ `openThrottle` Map 加上限；⑤ JWT 校验缓存加容量上限（`auth/chord.ts:38`）。
- **Interacts with**：`storage/tokens.ts`、`storage/settings.ts`、`router.ts:2605-2676`。
- **Does not own**：限流存储、指标。
- **Minimum**：详情 p50 ≤ 12 ms，所有端点同比例下降。
- **Test**：bench 前后对比表；`tokens.test.ts` 加「铸造后立即可验、撤销后立即失效」（缓存失效不能破坏语义）。

### C3 · 换引擎（授权下推 SQL，3 天，10× 主来源）

- **Purpose**：授权不再算集合，而是**每条查询自带谓词**。
- **Scope**：
  1. 新增 `repo/visibility.ts`：`visibleItemsWhere(viewerId): SQL`，形态为
     `owner_id = ${viewer} OR EXISTS (SELECT 1 FROM cluster_members cm JOIN shares s ON s.scope_id = cm.cluster_id WHERE cm.item_id = items.id AND s.user_id = ${viewer})`。
  2. `listItemsPaged` / `searchAll` / `listEventsForItems` / `listItems` 全部改用该谓词；**删除 `visibleItemIds()` 与 `canViewItem()` 的全表分支**。
  3. 索引：`cluster_members(item_id)`（主键是 `(cluster_id,item_id)`，按 item 反查用不上，而这是授权最热的一条）、`items(owner_id)`、`proposals(status, created_at)`、`item_content` 的 trigram（`pg_trgm`，PGlite 需验证，见风险）。`shares` 的点查已被主键覆盖，只有 JOIN 路径需要再评估。
  4. 分页补齐：`contexts` / `clusters` / `proposals` / `sources` 列表统一 `?cursor&limit`（items 已有样板）。
  5. `search` 改为「SQL 匹配 + 每类 limit」，不再拉整张 `item_content`。
- **Interacts with**：`repo/*.ts`、`persistence/schema.ts`、新迁移 0033。
- **Does not own**：RLS（C4）、缓存层（不做 Redis）。
- **Minimum**：10k 数据集上列表/搜索 p50 达标，`total` 与可见集一致（现有 `F8` 断言不能退化）。
- **Test**：`list`/`search` 的 before/after `EXPLAIN (ANALYZE, BUFFERS)` 入库；`visibleIds` 语义等价性用「影子双跑」验证（旧实现与新实现结果集 diff = 0）。

### C4 · 双保险（RLS，2 天，**待 D-B 拍板**）

- **Purpose**：让"忘了写授权"变成数据库层拒绝，而不是静默泄漏。
- **Scope**：迁移加 `ENABLE ROW LEVEL SECURITY` + policy（`app.user_id = owner_id OR EXISTS(分享)`）；每次请求在事务里 `SET LOCAL app.user_id`；连接角色与 DDL 角色分离（生产已有此前提，`GSC_AUTO_MIGRATE=0`）。
- **Interacts with**：`pipeline.ts`（请求事务包装）、`persistence/client.ts`、全部 repo 查询。
- **Does not own**：C3 的谓词（RLS 是第二道，不替代第一道）。
- **Minimum**：故意删掉 `hOutlineGet` 的授权调用，测试仍返回 404。
- **Test**：`rls.test.ts` 直接对 `db` 发裸 `select * from items`，断言只见自己的行。
- **风险**：PGlite 是否支持 `SET LOCAL` + policy 需先做 30 分钟验证（`scripts/` 加一个 probe），不支持则只在 postgres adapter 启用、PGlite 走谓词。

### C5 · 定海（数据完整性，2 天）

- **Purpose**：并发丢更新、幂等键重复执行、支付事件被自己毒死——这三类 bug 不会报警，只会让用户觉得"系统会吃数据"。
- **Scope**：① `items` 加 `version` 列，`updateItem` 改条件更新 + 409（会话任务已有同款，照抄）；② 幂等改「先 `insert` 占位 + `onConflict`」，键拼上 `viewerId`，加 24h 清理；③ webhook 失败态改为可重投（`failed` 允许再次处理，而不是被 `duplicated` 短路）；④ `grantEntitlement` 前核对订单金额与币种。
- **Interacts with**：`repo/items.ts`、`idempotency.ts`、`payments/handler.ts`、迁移 0033/0034。
- **Does not own**：退款风控策略。
- **Minimum**：并发 50 个 PATCH 同一 item，`409` 有且仅有冲突的那些，最终内容等于胜者的提交。
- **Test**：`concurrency.test.ts`（Promise.all 50 次）、`idempotency.test.ts`（并发同键只落一条）、`payments/handler.test.ts`（失败后重投能成功）。

## 3. 防回潮（比修复更值钱）

| 闸门 | 形态 | 拦截什么 |
|---|---|---|
| 授权静态检查 | 遍历 `ROUTES`，`pattern` 含捕获组而 handler 函数体无 `authz.` 调用 → 测试红 | 下一次 `hXxxGet` 漏写 |
| 角色矩阵 | 3 角色 × 6 资源 × 5 动作真 HTTP | 逻辑漏判（如只判 `hidden`） |
| 性能预算 | bench p50 超目标 20% → 红 | 悄悄引入 N+1 / 全表扫描 |
| 契约门 | 新增路由缺 OpenAPI → 红（已有 `openapi.test.ts`，扩到响应） | 契约漂移 |

## 4. 批次与可停点

| 批 | 内容 | 交付即停也能用 | 预估 |
|---|---|---|---|
| 1 | C0 + C1 | 是：越权清零 | 1.5 天 |
| 2 | C2 | 是：全线约 2× | 2 天 |
| 3 | C3 | 是：列表/搜索达 10× | 3 天 |
| 4 | C5 | 是：不再吃数据 | 2 天 |
| 5 | C4 + 文档回收 | 是：漏写也不越权 | 2 天 |

**前 3.5 天（批 1+2）拿到**：越权 0、全线 2×。**达到完整十倍在第 3 批结束时**。

## 5. 不做（守住 AGENTS.md §7）

不做 RBAC 策略引擎、不引 Redis、不拆微服务、不引向量库、不做多租户计费重构。限流/幂等保持单进程语义，多实例化随部署形态另行决定（`SRE-4` 仍未做，本计划不吞下它）。

## 6. 需要拍板的三点

| 编号 | 问题 | 选项 | 建议 |
|---|---|---|---|
| **D-A** | 授权是否全面下推 SQL | A) 只下推 list/search（改动小）  B) 全部 repo 走统一谓词（改动大、收益 10×） | **B**。A 只能拿一半，且留两套语义。 |
| **D-B** | 是否上 RLS | A) 不上，靠静态门禁 B) postgres 上 RLS，PGlite 退化为谓词 | **B**，PGlite 兼容性先 30 分钟探针再定 |
| **D-C** | 契约是否允许破坏性变更 | A) 不动，全兼容 B) 分页默认值/错误体可改，v1 标废弃 | **B**，否则分页与错误收敛永远做不完 |

## 7. 过期文件（必须先认领，否则后面按旧文档做会返工）

| 文件 | 状态 | 处理 |
|---|---|---|
| `SECURITY_MODEL.md` §1 | 写"owner-only 写"——实测 view 共享可 purge，**与实现不符** | C1 完成后重写该行并附测试名 |
| `BACKEND_OPTIMIZATION_PLAN.md` | 已执行大半：DB-1~DB-4 完成、API-1 只做了 items、SRE-1/3/4 未做 | 未完成部分并入本计划 C2/C3/C5，原文标 `SUPERSEDED (部分)` |
| `IMPLEMENTATION_STATUS.md` | 还写着 16 tests / Phase 06 未开始 | 第 5 批重写 |
| `THINKING.md` | 末行是官网任务 | 开工前补本计划一行 |

## 8. 验证命令

```
npx vitest run                      # 现 399 通过；C1 后应 405+（新增回归）
npx tsc --noEmit && npx eslint server
node scripts/bench-backend.mjs      # 输出 docs/BACKEND_PERF_BASELINE*.md 前后对照
node scripts/authz-matrix.mjs       # 6 行红 → 全绿
```
