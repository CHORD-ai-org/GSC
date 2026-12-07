# R&D Decisions

这里记录**工作区 / 方法论 / 实验设计层面**的决策（`RD-D-xxx`）。

## 什么时候放这里

- 改变实验命名、状态词、证据标准、目录结构。
- 改变某个领域的实验顺序，但不改变产品概念。
- 一个实验内部的取舍，影响后续实验设计。

## 什么时候放 `DECISION_LOG.md`

- 改变产品概念、数据模型、权限、API、边界。
- 改变 `PROPOSED` / `DECIDED` 状态。
- 需要跨领域或用户批准的决策。

规则：实验内部决策写在 `experiment.md` 的 Decision 段；跨实验但不改产品的决策写 `RD-D-xxx`；改产品 / 架构的决策必须进 `DECISION_LOG.md`（D-xxx），并在 `RD-D` 里链接。

## 索引

| ID | 决策 | 状态 | 日期 | 关联实验 |
|---|---|---|---|---|
| — | — | — | — | — |

模板见 [`../templates/DECISION_RECORD.md`](../templates/DECISION_RECORD.md)。
