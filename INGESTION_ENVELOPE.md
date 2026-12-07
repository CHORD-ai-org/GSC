# INGESTION_ENVELOPE.md — 信息采集契约

Status: `PROPOSED` — 领域 03 第一纵向切片，2026-12-07
Experiment: `RD-03-001` · Source: `server/intel/batch.ts`、`server/repo/snapshots.ts`、`sources`、`ingest.test.ts`

这份契约规定：一条外部信息进入 GSC 时，**来源、来源引用、采集时间、内容哈希、原文、切块、提案**
分别是什么、存在哪、如何幂等。它不新增适配器；当前实现能证明的写“当前”，没有实现的写“缺口”。

## 1. Envelope 字段

| 字段 | 含义 | 当前实现 | 约束 |
|---|---|---|---|
| `source` | 来源类型与锚点 | `sources` 行；batch intake 用 `kind='agent'` + `label='agent:<client>:<project>'`；`scope` 记录 client/project | 同一 client×project 复用同一个 source |
| `source_ref` | 来源内稳定引用 | `FetchedDoc.externalId`：batch 为 `agent:<client>:<project>:<session>:<doc-index>`；URL / 文件各有自己的 id | 同一来源对象在同一版本下应稳定 |
| `captured_at` | 采集时间 | `doc.captured_at` → metadata；snapshot `retrieved_at` | 缺失时用采集时刻，不伪造原始发布时间 |
| `content_hash` | 原文哈希 | `contentHash(doc.content_text)` → `doc.rawHash` → `source_snapshots.content_hash` | 与 `externalId` 组成幂等键 |
| `raw_content` | 原文，逐字保留；可供对象引用 | `source_snapshots.content_text` + `processSnapshot` 创建 `items` / `item_content` | 原文不被摘要或解释覆盖 |
| `chunks` | 切块结果；可空，后续管线生成 | `processSnapshot` 的规则切块 + Light Up 流程 | 每个 chunk 应能指回 raw；语义切块尚未稳定 |
| `proposals` | 候选对象/命名/归块；只提议，不落定 | batch 的 block assignment：`createProposal(kind='cluster')`；Light Up / Detector 另有提案 | 提案必须 pending；不能自动确认 |

## 2. 幂等规则

当前快照幂等键是 **`(external_id, content_hash)`**：

- 同一 `external_id` + 同一 `content_hash` 再次采集 → `created=false`，batch 结果 `skipped += 1`，
  不新建 item/snapshot。
- 同一 `external_id` + 不同 `content_hash` → 新 snapshot（版本历史），后续可比较新旧内容。
- 同一 source 的 batch 复用同一个 `source_id`，不重复创建 source 锚点。

## 3. 当前证据

| 决策 | 代码 / 测试 |
|---|---|
| source 锚点按 client×project 复用 | `server/intel/batch.ts`；`server/ingest.test.ts` 第二次 batch `source_id` 相同 |
| `(external_id, content_hash)` 幂等 | `server/repo/snapshots.ts` `upsertSnapshot` / `hasSnapshot` |
| 同一 batch 第二次导入 0 / skipped 2 | `server/ingest.test.ts` |
| 原文写入 snapshot + item | `processSnapshot`（`server/intel/pipeline.ts`）；`item_content` |
| 提案只创建 pending cluster 提案 | `batch.ts` 的 `createProposal`；D-042 提案制 |

`RD-03-001` 复跑 `server/ingest.test.ts` 作为本契约的回归证据；它不新增生产代码。

## 4. 已知缺口

- **chunk → raw 的可追溯**：批处理测试没有逐 chunk 断言 `derived_from`；规则切块/语义切块
  仍可能产生不稳定边界。
- **proposal → chunk/raw 的可追溯**：block assignment 提案带 `target_id`，但没有统一的
  `source_ref` 字段；需要领域 03 后续补契约。
- **来源快照可查看**：数据存在，但缺少统一的 API/UI 视图（当前 sources/快照读取有限）。
- **失败处理**：batch 的 block assignment 是 best-effort，失败只 `console.error`；没有统一的
  “采集失败/failed snapshot” 状态契约。
- **URL / 文件 / 同步 / Agent 的统一性**：batch 是 agent 路径；URL/文件/Drive/Dropbox 各有
  adapter，尚未全部收敛到同一个 Envelope。
- **去重误杀**：相同 content_hash 但语义不同（模板实例）仍可能被当作重复。
- **PGlite only**：快照幂等键/唯一约束在 PostgreSQL 上的行为未验证。

## 5. 待评审问题

1. `source_ref` 是否应由 server 生成并持久化，而不是由 adapter 拼字符串？
2. `content_hash` 是否只哈希原文，还是包含标题/作者/元数据？模板实例如何避免误杀？
3. chunk 的 `derived_from` 是每个 chunk 一条边，还是 chunk 只作为 item_content 的一部分？
4. proposal 是否应带 `source_ref` / `snapshot_id`，让每个候选都能回到原文？
5. 失败采集是否写 `source_snapshots.status='failed'`，还是只写 source.last_error？
6. 是否需要一个统一的 `IngestionEnvelope` 类型，覆盖 batch / URL / file / sync / agent？

## 6. 结论

当前 batch intake 已具备 source 锚点、`source_ref`、`captured_at`、`content_hash`、原文、
规则切块和 pending cluster 提案，并用 `(external_id, content_hash)` 实现快照幂等。缺的是
chunk/proposal 的统一回溯字段、失败状态、跨 adapter 收敛和 PostgreSQL 验证。本实验先固定
契约并用现有 batch 回归测试证明最小幂等闭环。