# Research Assets

本目录保存 GSC 的评估资产与研发工作区。研发地图本身在 [`docs/rd-map/`](../docs/rd-map/README.md)，状态仍为 `PROPOSED`；这里不重新定义地图，只定义「怎么把地图变成可复现的工作」。

## 目录

| 路径 | 用途 | 状态 |
|---|---|---|
| `golden/` | 评估用 golden fixture（现有 `handover.json`） | 已有 |
| `eval-reports/` | 评估报告，按日期命名 | 已有 |
| `rd/` | 研发操作工作区：方法论、产出规则、领域索引、实验记录模板 | `ACTIVE` |
| `rd/experiments/` | 每个实验一个目录；当前 0 个 | 空 |
| `rd/fixtures/` | 小型、可提交、无秘密的测试 fixture | 空 |
| `rd/reports/` | 仓库内的短报告；长报告放项目 artifact | 空 |
| `rd/decisions/` | 方法论 / 工作区层面的决策记录 | 空 |
| `rd/templates/` | 实验卡、评估报告、决策记录模板 | 可用 |
| `rd/paper/` | 论文计划、outline、claim ledger、引用规则、AlphaXiv AI disclosure、投稿检查 | `PROPOSED` |

## 入口

- 第一次进入：读 [`rd/README.md`](rd/README.md)。
- 想知道先做哪个领域：读 [`rd/DOMAIN_INDEX.md`](rd/DOMAIN_INDEX.md)。
- 想知道一个实验要写什么：读 [`rd/METHODOLOGY.md`](rd/METHODOLOGY.md) 和 [`rd/OUTPUT_RULES.md`](rd/OUTPUT_RULES.md)。
- 结构校验：`npm run rd:check`。

## 边界

- `research/` 只保存研究过程与证据索引；产品事实仍以 `docs/rd-map/`、`DECISION_LOG.md`、`IMPLEMENTATION_STATUS.md` 和代码为准。
- 不提交密钥、token、`.env`、用户原文或大体积原始日志。
- 没有实验记录和证据链接的结果，不进入「已完成」。
