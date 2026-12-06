# BACKEND_EVAL_2026-12-06.md — 后端严苛评估

> 方法：读码 + 真跑。测试/类型/lint 均为本轮实测；安全问题用临时探针跑真 router 复现，探针已删除。
> 基线：`npx vitest run` → **90 文件 / 399 通过 / 1 跳过 / 82s**；`tsc --noEmit` → **0 错**；`eslint server` → **0 错**。

## 0. 一句话结论

单机自用够了，多用户生产**不能用**。地基（校验、幂等、审计、迁移、错误契约）是真做的；但**授权只覆盖了一半资源**，聚合/提案/画像端点仍是全局裸奔，且 `purge` 存在权限判定漏写导致的越权删库。先修这五个点，再谈扩容。

| 维度 | 分 | 判据 |
|---|---|---|
| 授权与租户隔离 | **2 / 10** | 5 处跨租户读、1 处越权硬删除、1 处越权裁决，均已复现 |
| 数据完整性与并发 | 4 / 10 | 条目更新无乐观锁；幂等键跨用户共享且竞态下 500 |
| 性能与可扩展 | 3 / 10 | 每个列表请求全表扫描算可见集，再拼 `IN (全部 id)` |
| 架构与可维护 | 4 / 10 | `router.ts` 2702 行 / 135 个 handler / 103 条路由，单文件 |
| 测试 | 6 / 10 | 399 绿，但 89 个测试文件只有 15 个开鉴权；作者自承偶发红 |
| 可观测性 | 6 / 10 | 有 RED 指标 + 请求 id + 脱敏日志；`/metrics` 无鉴权 |
| 部署与运维 | 5 / 10 | 生产门禁真做了；DB TLS 不校验证书；迁移无版本表 |
| 文档一致性 | 4 / 10 | `IMPLEMENTATION_STATUS.md` 还写着「16 tests / PGlite / Phase 06 未开始」 |

---

## 1. 阻断级（P0，必须在任何外部用户之前修）

### P0-1 `POST /api/items/:id/purge` 越权硬删除 —— 已复现

`server/router.ts:493-500` 只处理了 `'hidden'`，漏掉 `'forbidden'`：

```ts
const deny = await authz.itemWriteDenied(params[0]);
if (deny === 'hidden') return fail('not_found', 'Item not found');
const purged = await purgeItem(db, params[0]);   // forbidden 也走到这里
```

`itemWriteDenied` 对「只有 view 共享」的人返回 `'forbidden'`（`authz.ts:97-98`），于是被当成放行。

实测（A 拥有条目，view 共享给 B）：

| 动作 | 结果 |
|---|---|
| B `DELETE /api/items/:id` | **403**（正确） |
| B `POST /api/items/:id/purge` | **200 `{purged:true}`** |
| A `GET /api/items/:id` | **404**（真被物理删除，级联清掉 content/relations/events） |

`hItemRestore`（`router.ts:484-491`）同一处漏写，会把「不可见」与「只读」都当放行。全仓 6 处 `'hidden'` 判断里只有这 2 处没配套 `'forbidden'`。

### P0-2 `GET /api/items/:id/outline` 零授权，陌生 token 可读任意条目全文 —— 已复现

`router.ts:421-432` 直接 `getItem` + `ensureOutlineNodes(..., content_text)`，全程没有 `canViewItem`。

实测（C 与 A 无任何共享关系）：

| 请求 | 结果 |
|---|---|
| C `GET /api/items/:id` | 404（正确隐藏） |
| C `GET /api/items/:id/outline` | **200，`title:"CONFIDENTIAL PAYLOAD"`**（正文原文） |

### P0-3 聚合/提案/画像五处端点无租户范围（跨租户读写）

同一套代码在 items/contexts/sources/clusters 上做了 B2 统一授权，但这几处没跟上：

| 端点 | 位置 | 后果 |
|---|---|---|
| `GET /api/proposals` | `router.ts:1475-1478` | 返回全库提案（标题、提案值、理由） |
| `POST /api/proposals/:id/resolve` | `router.ts:1497-1507` | **任何 rw token 可裁决他人提案**，落到 `resolveProposalApplying` 会改写 items/tags |
| `GET /api/profile/fragments` | `router.ts:1776-1778` | `buildProfileFragments(db)` 无 viewer，全库装配 |
| `GET /api/overview/stats\|feed` | `router.ts:1781-1789` | 全库统计与活动流 |
| `GET /api/profile/status` | `router.ts:1792-1799` | `listItems(db)` 全表，跨用户判断「是否已初始化画像」 |

### P0-4 `GET /api/search` 只过滤条目，分组与上下文标题全出 —— 已复现

`router.ts:507` 的三元表达式对 `clusters` / `contexts` 一律返回 `true`。实测 B 搜到 A 的分组「K」，含 id。

### P0-5 幂等键是全局的，且竞态下二次执行 + 500

`idempotency.ts:51-72`：先 `select` 再 `exec` 再 `insert`，无占位、无事务、无 `onConflict`。两个并发同键请求都会执行；后到的 `insert` 撞 `PRIMARY KEY(key,endpoint)` 抛出，`pipeline.ts:128-135` 兜成 500 —— 客户端拿到 500，但写入已经发生两次。键也无 `viewerId` 维度（`schema.ts:301-310`），跨用户可撞。

---

## 2. 高危（P1）

### 2-1 内部错误原文回给客户端

`pipeline.ts:133-134`：`sendApiError(res, apiError('internal', error.message))`。SQL 报错、文件路径、DSN 片段会直接出网。生产环境必须变成固定文案 + `reqId`。

### 2-2 认证面三件事

- `tokens.ts:59-62` 用 `record.sha256 === digest` 字符串比较，非恒定时间；`auth/chord.ts` 里已有 `constantEqual` 却没复用。
- 每个请求 `readFileSync` 读 `.data/api-tokens.json`（`router.ts:2620` + `tokens.ts:24-30`），同步阻塞事件循环，且 O(n) 遍历。
- `createApiToken` / `revokeApiToken` 读-改-写整文件，无锁无 fsync，并发铸造会丢 token。

### 2-3 CHORD 只接在 MCP 上，REST 不认

`auth/chord.ts` 只被 `server/mcp/http.ts:68` 使用；`router.ts:2617-2632` 只认本地 PAT。G11 P2 文档写的「资源服务器」只对 `/api/mcp` 成立，agent 拿 CHORD token 调 `/api/v1/*` 一律 401。

### 2-4 支付 webhook 会被自己的「失败标记」毒死

`payments/handler.ts:43-49` + `79-81`：先 `recordWebhookEvent`，失败时 `markWebhookEvent(..., 'failed')` 再抛出。provider 重投同一 event id 时 `recordWebhookEvent` 返回非 fresh → 短路 `duplicated: true, effect:'none'`，**这条支付永久丢失**。另外 `userIdFromResource` 从 `reference_id` 解析 userId/plan，`grantEntitlement` 前不核对订单金额与币种。

### 2-5 DB TLS 不校验证书

`persistence/client.ts:82`：非本地 DSN 一律 `ssl: { rejectUnauthorized: false }`。Supabase 链路可被中间人。文件里已有 TODO，但没有到期日期。

### 2-6 `/metrics` 与 `/readyz` 在鉴权之前

`router.ts:2506-2525`。`/metrics` 无鉴权暴露路由基数、状态码分布；`/readyz` 失败时回 `e.message`（可能含 DSN/驱动错误）。

### 2-7 条目更新无并发控制

`repo/items.ts:214-260`：`getItem` → 拼新值 → `update`，中间没有 version 条件。两个并发 PATCH 后写覆盖先写，静默丢更新；正文和事件表还会不一致。会话任务那边做了 `version` 乐观锁（`repo/chat.ts`），条目没做——同一个库里两套标准。

---

## 3. 性能与可扩展（P2，决定了能不能过千条）

| 问题 | 位置 | 实测含义 |
|---|---|---|
| 可见集全表扫描 | `authz.ts:63-73` 每次 `select id,owner from items` 再 `sharedItemIds` | 1 万条 = 每请求拉 1 万个 id 进内存 |
| `IN (全部可见 id)` | `repo/items.ts:82-85` | 列表 SQL 带几千个参数，plan 不可控 |
| 逐条 N+1 求角色 | `authz.ts:44-55` 每条 membership 一次 `shareFor` | 详情页一次授权 = 1+N 次查询 |
| 无 `cluster_members(item_id)` 索引 | 迁移 0002 只建了 `cluster_id` | 上面那次查询是顺序扫描 |
| `search` 全表 + 全 content | `repo/search.ts:28-30` 拉 400 条 item 和**整张** `item_content` | 与 `listItems` 同一类旧病（DB-4 已修列表，没修搜索） |
| `hOutlineGet` 每次读全部 pending 提案 | `router.ts:428-430` + `repo/proposals.ts:38-42`，`proposals` 无 `status` 索引 | 详情页每开一次 = 全表扫提案 |
| 字节数无上限 | `ingest/html.ts:57` `Buffer.from(await res.arrayBuffer())` | 先整包进内存再截 2MB |

架构上真正的病根：**授权是应用层算出来的集合**，不是 SQL 谓词。写成 `EXISTS` 半连接或 Postgres RLS 后，前三条会同时消失。

---

## 4. 工程与流程

- `router.ts` 2702 行、135 个 handler、103 条路由、线性 `for` 正则匹配（`pipeline.ts:94`）。B1/B2 抽出了 `pipeline.ts`/`authz.ts`，但入口文件没随之拆分——授权漏写（P0-1/2/3）就是这个结构的直接产物：没有类型或中间件能强制「每个 `:id` 路由必须调用一次授权」。
- 57 处 `catch {}`（非测试）。多数是刻意的降级，但没有一处记录降级原因，排障时无法区分「可接受降级」与「吞掉 bug」。
- `log.ts:9` 脱敏是**顶层键名精确匹配**，`payload`/`body`/`email`/`api_key` 都不在名单里。
- 测试：399 绿是真成绩，但 `authz.test.ts` 只覆盖「陌生人 → 404」，恰好漏掉 view 共享的 `forbidden` 分支；89 个文件 15 个开鉴权，说明默认 `unrestricted` 模式掩盖了整类越权。
- 文档漂移最严重：`IMPLEMENTATION_STATUS.md` 第 2 节还写着 16 tests、PGlite、Phase 06 NOT STARTED，与现状（399 tests / postgres 适配器 / 支付 / MCP / 积分）完全脱节——违反 `AGENTS.md` §5。
- `KNOWN_ISSUES.md` 里「迁移无版本表，启动幂等重放」与现状不符：`applyPendingMigrations` 已存在且 0000-0032 共 33 个迁移，靠 `IF NOT EXISTS` 硬扛。手改表结构那天会炸。

---

## 5. 该给的分（避免只骂）

真做对了的：契约层校验（类型/长度/必填按 type 分派）、409/413/422 语义（O1-1）、幂等回放设计、SSRF 含重定向逐跳复检、`secrets.ts` 的 AES-256-GCM + 随机 IV + 0600 + fail-closed、生产门禁 fail-fast（`config.ts:73-81`）、share-link 32 字节随机 + 只存哈希、请求 id/RED 指标、级联删除的 FK 设计（38 处 CASCADE）、`pg.Pool` 的 `error` 监听（避免进程崩溃）。

这些不是抄来的，是踩过坑补的——地基质量明显高于同类原型。

---

## 6. 修复顺序（按影响/成本）

1. **半天**：`hItemPurge`/`hItemRestore` 补 `forbidden`；`hOutlineGet` 加 `canViewItem`；`search` 对 clusters/contexts 也按 owner+share 过滤。
2. **一天**：`/api/proposals*`、`/api/profile/*`、`/api/overview/*` 统一走 `authz`，并补「view 共享不能裁决/不能 purge」的测试。做法上不要再手写分支——加一个 `withScopedViewer` 包装，让漏写变成类型错误。
3. **一天**：`internal` 错误改为固定文案 + `reqId`；`/metrics`、`/readyz` 移到鉴权后或加 token；`ssl` 打开证书校验。
4. **两天**：`idempotency` 改「先 `insert` 占位 + `onConflict` + 键含 viewerId」；`updateItem` 加 `version` 列与条件更新。
5. **两天**：授权改成 SQL 谓词（`visibleItemIds` 删掉，改 `EXISTS`/RLS），补 `cluster_members(item_id)`、`proposals(status)`、`items(owner_id)` 索引。
6. **持续**：`router.ts` 按域拆文件；webhook 失败态改「可重投」；`IMPLEMENTATION_STATUS.md` 重写。

---

## 7. 验证方式（可复跑）

```
npx vitest run                                   # 399 通过 / 1 跳过
npx tsc --noEmit                                 # 0 错
npx eslint server                                # 0 错
```

P0-1/P0-2/P0-4 的复现路径：建两个用户 → A 建条目/分组 → 分组 view 共享给 B → B `purge` 返回 200、C（无共享）读 `outline` 返回 200、B `search` 拿到 A 的分组。本轮探针已删除，未在仓库留文件。
