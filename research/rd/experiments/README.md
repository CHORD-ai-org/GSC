# Experiments

当前实验数：**14**（14 `ANSWERED` / 0 `PLANNED`）。这里每个目录对应一个 `RD-<domain>-<NNN>` 实验。

## 索引

| ID | 实验 | 领域 | 状态 | 分支 | Claim | 结果 |
|---|---|---|---|---|---|---|
| `RD-01-001` | Model invariants and cross-membership identity | 01 | `ANSWERED` | `experiment/RD-01-001-model-invariants` | C1 | 1 test pass; L3 |
| `RD-01-002` | Raw immutability and all item-type invariants | 01 | `ANSWERED` | `experiment/RD-01-002-all-types-invariants` | C1 | 10/10 pass; L3; fixed raw mutation |
| `RD-01-003` | Lifecycle status transitions by item type | 01 | `ANSWERED` | `experiment/RD-01-003-status-transitions` | C1 | 22/22 pass; L3; invalid statuses rejected |
| `RD-02-001` | Data retention matrix and backup/restore drill | 02 | `ANSWERED` | `experiment/RD-02-001-retention-backup` | C9 | 1 drill pass; L3; PGlite |
| `RD-03-001` | Ingestion Envelope and batch idempotency | 03 | `ANSWERED` | `experiment/RD-03-001-ingestion-envelope` | C10 | 3 tests pass; L3; batch dedupe |
| `RD-04-001` | Context Contract and multi-consumer membership | 04 | `ANSWERED` | `experiment/RD-04-001-context-contract` | C2 | 1 test pass; L3; 5/9 fields |
| `RD-04-002` | Boundary declaration | 04 | `ANSWERED` | `experiment/RD-04-002-boundary` | C2 | 1 test pass; L3; declared/missing, no member change |
| `RD-04-003` | Context freshness | 04 | `ANSWERED` | `experiment/RD-04-003-context-freshness` | C2 | 7/7 pass; L2; pure classifier |
| `RD-04-004` | Context access boundary | 04 | `ANSWERED` | `experiment/RD-04-004-context-access` | C2 | 1 test pass; L3; explicit grant, cluster share no leak |
| `RD-04-005` | Context relations | 04 | `ANSWERED` | `experiment/RD-04-005-context-relations` | C2 | 1 test pass; L3; typed edges, no member copy |
| `RD-05-001` | Context Pack v0 (rule-based assembly) | 05 | `ANSWERED` | `experiment/RD-05-001-context-assembly` | C12 | 5/5 pass; L3; deterministic, explainable, boundary; MCP tool |
| `RD-11-001` | Context evaluation harness v0 (5 tasks × 3 conditions) | 11 | `ANSWERED` | `experiment/RD-11-001-eval-harness` | C3 | deterministic; assembled 1.0 @223 chars vs keyword 1.0 @786; L3 proxy |
| `RD-06-001` | Retrieval baseline (substring, 20 queries) | 06 | `ANSWERED` | `experiment/RD-06-001-retrieval-baseline` | C11 | recall@5 = precision@5 = MRR = 0.30; L3 |
| `RD-06-002` | FTS vs substring retrieval | 06 | `ANSWERED` | `experiment/RD-06-002-fts-comparison` | C4 | FTS 0.45 vs string 0.30 (+0.15); L4; C4 SUPPORTED |

## 新建一个实验

1. 从 [`../DOMAIN_INDEX.md`](../DOMAIN_INDEX.md) 选一个领域，确认依赖满足。
2. 复制 [`../templates/EXPERIMENT_CARD.md`](../templates/EXPERIMENT_CARD.md) 到
   `experiments/RD-<domain>-<NNN>-<slug>/experiment.md`。
3. 填完问题、假设、基线、指标、停止条件后再写代码。
4. 开分支 `experiment/RD-<domain>-<NNN>-<slug>`（或使用 orx 生成的 `orx/<slug>`）。
5. 运行后把结果、证据、至少一个 durable output、Claim ID 和决策写回 `experiment.md`，
   并更新本索引与 `../paper/CLAIM_LEDGER.md`。

## 规则

- 一个目录只放一个实验。
- 目录名必须匹配 `RD-<两位领域>-<三位序号>-<slug>`。
- `experiment.md` 是唯一事实来源；报告、图表、日志都是它的证据。
- 已 `ANSWERED` 的实验不改写；要改就新建子实验。
- 运行 `npm run rd:check` 校验目录与字段。
