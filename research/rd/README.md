# GSC R&D Workspace

Status: `ACTIVE`（工作区与流程） · 研发地图: `PROPOSED` · 实验: `0` · 运行: `0`
Last updated: 2026-12-06

这个目录把 [`docs/rd-map/`](../../docs/rd-map/README.md) 从「研发地图」变成可执行、可复查的工作区。它不新增产品承诺，也不把建议顺序当成已批准排期。

## 1. 先用哪份文件

| 你想做什么 | 先读 |
|---|---|
| 知道 GSC 要研发什么、为什么 | [`docs/rd-map/00-master-plan.md`](../../docs/rd-map/00-master-plan.md) |
| 选一个领域开工 | [`DOMAIN_INDEX.md`](DOMAIN_INDEX.md) |
| 设计一个实验 | [`METHODOLOGY.md`](METHODOLOGY.md) |
| 知道文件放哪、怎么命名、什么算证据 | [`OUTPUT_RULES.md`](OUTPUT_RULES.md) |
| 复制一个实验记录 | [`templates/EXPERIMENT_CARD.md`](templates/EXPERIMENT_CARD.md) |
| 看领域 05 的设计样例 | [`CONTEXT_ASSEMBLY_DESIGN.md`](../../CONTEXT_ASSEMBLY_DESIGN.md)（`PROPOSED`） |

## 2. 目录

```text
research/rd/
  README.md                 # 本文件：入口与当前状态
  METHODOLOGY.md            # 研究循环、证据阶梯、实验模式
  OUTPUT_RULES.md           # 目录归属、命名、状态、证据、提交规则
  DOMAIN_INDEX.md           # 13 个领域 → 第一份产出 / 第一个实验
  templates/
    EXPERIMENT_CARD.md      # 实验设计 + 运行记录 + 结果 + 决策
    EVALUATION_REPORT.md    # 较长的评估报告
    DECISION_RECORD.md      # 工作区 / 方法论决策
  experiments/
    README.md               # 实验索引；每个实验一个目录
  fixtures/
    README.md               # 小型 fixture 的许可、来源、版本规则
  reports/
    README.md               # 仓库内短报告索引
  paper/
    README.md               # 论文计划、AlphaXiv 规则、准备门
    OUTLINE.md              # 论文结构、section ↔ domain ↔ claim
    CLAIM_LEDGER.md         # claim ↔ experiment ↔ evidence
    REFERENCES.md           # 引用规则与待检索主题
    AI_DISCLOSURE.md        # AlphaXiv AI Track disclosure
    SUBMISSION_CHECKLIST.md # 发布前检查与提交步骤
  decisions/
    README.md               # RD-D 决策索引
```

## 3. 一次实验的最小流程

1. **选领域**：从 `DOMAIN_INDEX.md` 选一个领域，确认它的依赖已满足。
2. **写实验卡**：复制 `templates/EXPERIMENT_CARD.md` 到
   `experiments/RD-<domain>-<NNN>-<slug>/experiment.md`，先写问题、假设、基线、指标、停止条件。
3. **评审后再写代码**：实验卡没有「可证伪假设 + 基线 + 指标 + 停止条件」，不进入实现。
4. **开分支**：git-only 实验用 `experiment/RD-<domain>-<NNN>-<slug>`；
   如果以后改用 OpenResearch 实验节点，用 `orx create-experiment` 生成的 `orx/<slug>`。
5. **只改这个实验需要的东西**：提交代码，记录 commit；运行前 `git status --short` 必须为空。
6. **运行并留证**：固定 run command，保存原始日志到项目 artifact，写结果表、代价、威胁与决策；
   至少产出一个 durable output，并填 `Claim ID` / `Paper section`。
7. **回写**：更新实验卡、`DOMAIN_INDEX.md`、`paper/CLAIM_LEDGER.md`；跨领域决策进
   `DECISION_LOG.md`；失败或限制进 `KNOWN_ISSUES.md`。

## 4. 当前状态

- **实验**：10 个目录（7 `ANSWERED` / 3 `PLANNED`）：`RD-01-001/002/003`、`RD-02-001`、
  `RD-03-001`、`RD-04-001`、`RD-04-003`；`RD-04-002/004/005` 仍是计划卡。0 个 `SUPPORTED`。
- **运行**：每个实验有固定 run command；项目级默认 run command 仍未设置。
- **OpenResearch 实验树**：仍为空。当前用 git 实验分支（`experiment/RD-*`）；
  等 baseline/run contract 确定后再决定是否建 orx 节点。
- **已有设计稿**：领域 05 `CONTEXT_ASSEMBLY_DESIGN.md`，状态 `PROPOSED`，评审前不改代码。
- **论文**：`paper/` 计划已建立；4 个 ANSWERED / L3、0 条引用、0 个 `SUPPORTED` claim、
  无 `paper.tex`。目标是一篇 AlphaXiv 论文（默认 AI Track），不是 13 篇。提交前必须过 P0–P6。

## 5. 硬边界

- GSC ≠ WAM；GSC ≠ RAG；GSC ≠ Agent。不要把这个工作区变成 Agent runtime 或通用记忆库。
- 机器写入只走 proposal；不要用实验便利绕过提案制、显式成员、来源保留或权限过滤。
- 当前不引入向量数据库、图数据库、队列、微服务、自主抽取 / 验证 / 合并。
- 不提交密钥、token、`.env`、用户原文、未脱敏数据或大体积原始日志。
- 没有证据链接的「完成」不算完成；负结果也是结果，必须记录。
- 没有 output 或没有 claim 映射的研究不能标 `ANSWERED`；没有 L4 证据不能写成论文效果结论。

## 6. 校验

```bash
npm run rd:check
```

它检查工作区必需文件、实验目录命名、实验卡必需字段、状态词和重复 ID；它不判断研究设计是否科学，也不替代人工评审。
