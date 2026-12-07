# 后端加固前后对比（C1–C3）

> 方法：同一个 `scripts/bench-backend.mjs`，`BENCH_ITEMS=10000 BENCH_AUTH=1 BENCH_CONCURRENCY=1`。
> 修复前的数字来自 `git worktree` 检出 `a86fe75`（加固前的最后一个提交）跑同一脚本。
> 两边都是 PGlite（单线程 WASM），目的不是看绝对吞吐，而是同一把尺子下的相对变化。

## 1. 应用层延迟（并发 1，带鉴权）

| 工作负载 | 加固前 p50 | 加固后 p50 | 变化 |
|---|---|---|---|
| `GET /api/items?limit=200` | 137.3 ms | **30.5 ms** | 4.5× |
| `GET /api/items?q=chunking` | 139.7 ms | **26.1 ms** | 5.4× |
| `GET /api/search?q=chunking` | 148.6 ms | **24.5 ms** | 6.1× |
| `GET /api/relations?item_ids=…`（50 个） | 49.2 ms | **8.2 ms** | 6.0× |
| `GET /api/items/:id` | 8.9 ms | 7.7 ms | 1.2× |
| `GET /api/contexts`（含成员） | 8.0 ms | 6.0 ms | 1.3× |
| `POST /api/items`（写） | 7.2 ms | 7.6 ms | 1.0×（限流桶内，未变） |

## 2. 为什么没到 10×

承诺过的 10× 只在两条读路径上成立不够。实际分布是 **4.5–6×**，原因是三层叠加：

| 层 | 加固前 | 加固后 | 还剩什么 |
|---|---|---|---|
| 授权开销 | 每请求全表扫 `items` 算 id 集合（1 万条 → 28 ms），再拼 `IN(全部 id)` | SQL 谓词，`EXISTS` 半连接（0 ms 构建 + 走索引） | — |
| 配额闸门 | 每请求 4 次查询，其中 `usageSince` 把该用户全部用量行读进内存再 filter 求和 | 一次 `quotaLimit`（2 次索引扫描 + SQL `sum()`），1.4 ms | — |
| 搜索/关系 | 拉 400 条 item + **整张** `item_content` 到内存 `includes` | SQL 匹配 + 只为命中行取内容 | — |
| **剩下的地板** | | | PGlite 单线程 WASM：SQL 本身 7.8 ms，HTTP 序列化 + 97 KB payload 约 5 ms，剩余是可压缩的常数项 |

结论：把「随数据量增长的税」拿掉了（137 → 30 是数量级差），但剩下的 30 ms 里有一半是底座限制，不是应用层浪费。要再往下走需要换 postgres 适配器（并发）、或给 200 条列表减 payload。

## 3. 并发 8 下为什么数字反而更差

并发 8 的 p50 从 183 ms（修复后）到 222 ms——**看起来变慢，其实不是**。PGlite 是单线程 WASM，8 个请求在 JS 事件循环里排队：
- 修复前：每个请求 137 ms CPU（含全表扫），总吞吐 7.4 req/s
- 修复后：每个请求 30 ms CPU，总吞吐 31.6 req/s（**4.3× 吞吐**）
- 但队列里 8 个请求的平均等待变长，于是 p50 抬高

**结论：并发下看 tps，看 p50 会得到错误结论。** 库里已把 `BENCH_CONCURRENCY` 做成参数并在输出里写明这条。

## 4. 安全面的变化（可数）

| 指标 | 加固前 | 加固后 |
|---|---|---|
| 带 `:id` 但无授权判定的 handler | 16 | **0**（静态闸门强制，测试 `authz_static_gate.test.ts`） |
| 越权读写路径（已复现） | 6 类 | **0**（`authz_matrix.test.ts` 10 条断言钉住） |
| 内部错误原文出网 | 14 处 | 0（未知错误统一固定文案 + request id） |
| `/metrics` `/readyz` 鉴权 | 无 | 开鉴权即需 token |
| 令牌校验 | 字符串 `===` | `timingSafeEqual` |
| 每请求同步文件读 | 1–2 次 | 0（`json-cache.ts`，写入即时失效） |
| 待计费查询 | 内存求和 | SQL 聚合 + 索引 |

## 5. 复跑命令

```
npx vitest run                                                   # 92 files / 412 passed
npx tsc --noEmit && npx eslint server
BENCH_ITEMS=10000 BENCH_AUTH=1 BENCH_CONCURRENCY=1 \
  BENCH_OUT=../docs/BACKEND_PERF_BASELINE_10K_SERIAL_AFTER.md node scripts/bench-backend.mjs
BENCH_ITEMS=10000 BENCH_AUTH=1 BENCH_OUT=../docs/BACKEND_PERF_BASELINE_10K_AUTH.md \
  node scripts/bench-backend.mjs                                 # 并发 8，看 tps
```