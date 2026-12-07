# R&D Output Rules

Status: `ACTIVE` · 适用范围: `research/rd/`、`RD-*` 实验分支、实验产出
Last updated: 2026-12-06

这些规则的目的不是增加流程，而是让每个结论都能回答三个问题：**从哪来、怎么跑、为什么算数。**

## 1. 事实来源与目录归属

| 内容 | 放在哪 | 是否提交 |
|---|---|---|
| 研发地图、领域定义、优先级 | `docs/rd-map/` | 是 |
| 跨领域设计决策 | `DECISION_LOG.md`（D-xxx） | 是 |
| 实施状态、验证记录 | `IMPLEMENTATION_STATUS.md` | 是 |
| 已知限制、口径差异 | `KNOWN_ISSUES.md` | 是 |
| 实验设计、运行记录、结果摘要、决策 | `research/rd/experiments/<ID>-<slug>/experiment.md` | 是 |
| 小型 fixture | `research/rd/fixtures/<ID>/` | 是（有许可、无秘密） |
| 仓库内短报告 | `research/rd/reports/` | 是 |
| 方法论 / 工作区决策 | `research/rd/decisions/`（RD-D-xxx） | 是 |
| 大体积日志、原始数据、模型输出 | OpenResearch 项目 artifact 目录或外部存储 | 否（只提交索引） |
| 生成式管线输出 | `output/`（现有约定） | 视大小与敏感性而定 |
| 真正跑过的代码 | 实验分支上的 commit | 是 |
| 论文计划、claim ledger、AI disclosure、投稿检查 | `research/rd/paper/` | 是 |
| 论文源文件 / PDF | 仓库根 `paper.tex` / `paper.pdf`；最终 PDF 可复制到项目 artifact | `paper.tex` 是；大 PDF 视情况 |

**不要**把实验结论只写在聊天里、截图里或某个人的本地目录里。仓库里至少要有实验卡、结果摘要和证据链接。

### 1.1 成果义务

每个 `RD-*` 研究必须至少产出一个 durable output：

- 结果表 / 负结果 / 失败案例；
- 评估报告；
- 图或表；
- 契约 / 设计决策；
- fixture / dataset；
- 可复用工具或脚本。

聊天、截图、一次 demo 不算 output。每个 output 必须写进实验卡 `Outputs` 段，并映射到
`research/rd/paper/CLAIM_LEDGER.md` 的一个 Claim ID / Paper section；不服务论文的写
`NON-PAPER` 并说明原因。**没有 output 或没有 claim 映射，不能标 `ANSWERED`。**

## 2. 实验 ID 与命名

### 2.1 ID

```text
RD-<domain>-<NNN>
```

- `domain`：两位领域号，`01`–`13`。
- `NNN`：该领域内的三位序号，从 `001` 开始。
- 例：`RD-05-001`、`RD-06-001`、`RD-11-001`。

一个 ID 只对应一个实验；不要复用、不要改号。被取代的实验改状态为 `ARCHIVED`，不删除。

### 2.2 目录

```text
research/rd/experiments/RD-05-001-context-assembly-baseline/
  experiment.md
```

目录名 = `<ID>-<slug>`；slug 用小写字母、数字和连字符。

### 2.3 分支

- **git-only 实验**：`experiment/RD-05-001-context-assembly-baseline`。
- **OpenResearch 实验节点**：由 `orx create-experiment` 生成 `orx/<slug>`；不要手改这个分支名。
- 一个分支只承载一个实验；不要在同一分支混入无关修改。

### 2.4 报告

```text
YYYY-MM-DD-<ID>-<slug>.md
```

例：`2026-12-08-RD-06-001-retrieval-baseline.md`。短报告放 `research/rd/reports/`；长报告放项目 artifact，仓库里留摘要和链接。

## 3. 每个实验的必需文件

```text
experiments/<ID>-<slug>/
  experiment.md      # 必需：设计、运行记录、结果、决策
  artifacts.md       # 可选：外部 artifact / 日志 / 图表的索引
  fixtures/          # 可选：只放小型、可提交的 fixture
```

`experiment.md` 使用 [`templates/EXPERIMENT_CARD.md`](templates/EXPERIMENT_CARD.md)。最低字段：

- `Status`
- `Domain`
- `Question`
- `Hypothesis`
- `Baseline`
- `Intervention`
- `Fixtures / data`
- `Metrics`（主指标、护栏、代价）
- `Procedure`
- `Stopping rule`
- `Evidence`（run id / commit / log / report）
- `Decision`
- `Outputs`（至少一个 durable output，含路径与状态）
- `Paper contribution`（Claim ID / Paper section / evidence level / figure-table target）

缺任何一项，实验可以存在，但不能标记为 `ANSWERED`。

## 4. 状态词

只用以下七个状态：

| 状态 | 含义 | 允许的下一步 |
|---|---|---|
| `PLANNED` | 已选领域，实验卡未完成 | 补设计 |
| `READY` | 设计完整，等待评审 / 运行 | 评审通过后运行 |
| `RUNNING` | 已启动，结果未收齐 | 收结果或标记阻塞 |
| `ANSWERED` | 已产生能回答问题的结果（含负结果） | promote / refute / archive |
| `INCONCLUSIVE` | 结果不足或不可信 | 修设计，不修结论 |
| `BLOCKED` | 缺依赖、数据、权限或环境 | 回到依赖领域 |
| `ARCHIVED` | 被后续实验取代 | 只读保留 |

`ANSWERED` 不等于「成功」。负结果、无差异、代价过高都可以是 `ANSWERED`。

## 5. 证据规则

1. **每个数字都要能回到证据**：run id、commit、日志路径、报告路径，至少有两项。
2. **观察与推断分开写**：`observed:` 是日志里的数字；`inference:` 是你的解释。
3. **报告所有运行**：如果排除了某次运行，写清排除原因；不能只报最好的一次。
4. **没有 commit 的结果不算**：运行前 `git status --short` 必须为空。
5. **失败要留痕**：OOM、超时、依赖缺失、数据错误都是结果或阻塞，不是「没发生」。
6. **不把 L1/L2 写成 L4**：设计稿、fixture、demo 不能支持「效果更好」。
7. **引用原始来源**：外部数据、论文、网页要记录来源、日期、许可。

## 6. Fixture 与数据

- 默认只提交**小型、确定性、可公开**的 fixture。
- 每个 fixture 记录：来源、许可、采集日期、hash、生成方式。
- 不提交：密钥、token、`.env`、用户原文、未脱敏对话、个人身份信息、受版权保护的大段原文。
- 大文件放项目 artifact；`fixtures/README.md` 里留索引和 hash。
- 同一实验的 fixture 版本一旦用于 `ANSWERED` 结果，不再修改；要改就新建实验。

## 7. 提交与分支规则

1. 运行前：`git status --short` 为空；记录 `git rev-parse HEAD`。
2. 一个 commit 只做这个实验需要的事；不混入格式化、重构、依赖升级。
3. 运行后：把 commit 写进 `experiment.md` 的 `Commit` 字段。
4. 已有 `ANSWERED` 结果的实验分支视为冻结；要改就开子分支 / 子实验，不改历史。
5. 不 rebase、不 force-push 已产生结果的实验分支。
6. 需要合并其他工作时，在子分支上合并，不在已冻结分支上改写。

## 8. 报告格式

短报告用 [`templates/EVALUATION_REPORT.md`](templates/EVALUATION_REPORT.md)，至少包含：

1. 问题与假设
2. 实验设置（基线、干预、fixture、运行命令）
3. 结果表（主指标、护栏、代价）
4. 效果与代价
5. 威胁与限制
6. 决策（promote / refute / inconclusive / repair / stop）
7. 论文贡献（Claim ID / section / evidence level / 能主张什么）
8. 证据链接

报告里的每个数字都要能回到日志或结果文件；图表放项目 artifact，仓库里留链接。

## 9. 完成检查

一个实验只有同时满足以下条件，才能从 `RUNNING` 变为 `ANSWERED`：

- [ ] 实验卡字段完整。
- [ ] 分支与 commit 已记录，运行前工作区干净。
- [ ] 固定 run command 与环境已记录。
- [ ] 原始日志 / 结果文件已保存并可访问。
- [ ] 主指标、护栏、代价都有数字。
- [ ] 负结果与失败案例已记录。
- [ ] `Outputs` 至少有一项真实路径与状态。
- [ ] `Claim ID` / `Paper section` 已填；不服务论文的写 `NON-PAPER` + 原因。
- [ ] 决策明确，且没有用结果反改阈值。
- [ ] 跨领域决策已进 `DECISION_LOG.md`，限制已进 `KNOWN_ISSUES.md`。
- [ ] `npm run rd:check` 通过。

## 10. 安全与保留

- 密钥只通过环境变量 / 本机密钥链提供；实验卡只写变量名，不写值。
- 用户数据先脱敏；不能脱敏就不进仓库。
- 原始日志默认保留在项目 artifact；仓库只留可复现的摘要和索引。
- 删除实验前先确认没有引用它的报告或决策；优先 `ARCHIVED`，不要直接删。

## 11. 论文产出

所有研究最终汇总为**一篇** AlphaXiv 论文，而不是每个领域一篇。

| 文件 | 作用 |
|---|---|
| `research/rd/paper/README.md` | 论文计划、AlphaXiv 规则、准备门 |
| `research/rd/paper/OUTLINE.md` | 论文结构、section ↔ domain ↔ claim |
| `research/rd/paper/CLAIM_LEDGER.md` | claim ↔ experiment ↔ evidence 的唯一桥 |
| `research/rd/paper/REFERENCES.md` | 引用规则与待检索主题 |
| `research/rd/paper/AI_DISCLOSURE.md` | AlphaXiv AI Track disclosure |
| `research/rd/paper/SUBMISSION_CHECKLIST.md` | 发布前检查与提交步骤 |

规则：

1. 实验的 `Paper contribution` 必须指向 claim ledger 的 Claim ID；没有 claim 的实验写
   `NON-PAPER` 并说明原因。
2. 论文正文 `paper.tex` 放仓库根目录；PDF 生成在旁边；最终 PDF 可复制到项目 artifact。
3. 没有 L4 证据不写效果结论；设计稿只能写 design choice；负结果进正文或附录。
4. 论文准备门 P0–P6 与 AlphaXiv 提交规则见 `paper/README.md` 和
   `paper/SUBMISSION_CHECKLIST.md`。
5. AlphaXiv 的 screening 不是同行评审；提交前必须自己完成 claim / evidence / 复现审核。
