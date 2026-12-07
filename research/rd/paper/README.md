# GSC Paper Plan

Status: `PROPOSED`（论文计划） · 论文正文: 未开始 · 结果: 0 · 目标: AlphaXiv AI Track
Last updated: 2026-12-07

## 1. 这篇论文是什么

**一篇论文，不是十三篇。** 13 个研发领域不是 13 个独立故事，而是同一套主张的不同证据面：

> GSC 是一个持久、可治理、可共享的 Context Infrastructure；它能否为具体任务构建
> 比朴素检索更有用的 Context，并在长期使用与多 Agent 共享中保持可追溯、可控制。

论文的每一节都必须能追溯到 `research/rd/experiments/` 中的实验卡和
`research/rd/paper/CLAIM_LEDGER.md` 中的 claim。没有证据的章节不写；没有论文贡献的实验
必须标记 `NON-PAPER` 并说明原因。

## 2. 当前状态

| 项 | 状态 |
|---|---|
| 论文计划 | `PROPOSED`，本文件 |
| 论文正文 `paper.tex` | 未创建；等第一批 L4 结果 |
| 结果 | 6 个 `ANSWERED`（`RD-01-001/002/003`、`RD-02-001`、`RD-03-001`、`RD-04-001`，L3）；0 个 L4 对照结果 |
| Claim ledger | 11 条主张；C1 / C2 / C9 / C10 为 `IN_PROGRESS` / L3，其余 `PLANNED` / `CONCEPTUAL`；0 个 `SUPPORTED` |
| 参考文献 | 未开始系统检索 |
| AI disclosure | 模板已建，提交前必须按实际填写 |
| AlphaXiv 提交 | 未提交；当前不具备条件 |

## 3. 汇总规则

1. **每个研究必须有成果**：至少一个 durable output（结果表、报告、图/表、负结果、契约/设计、
   fixture/dataset、工具），不能只留聊天记录或截图。
2. **每个成果必须映射**：实验卡必须写 `Claim ID` 与 `Paper section`；不映射的写
   `NON-PAPER` + 原因。
3. **没有 L4 不写效果结论**：设计稿 / fixture / demo 只能支持 L1/L2；负结果也是结果。
4. **一个 claim 可以有多个实验**：但每个实验只能有一个主 claim，避免一果多报。
5. **论文只汇总已冻结的实验**：`ANSWERED` 后不再改实验分支；新结果开子实验。
6. **没有 orphan**：`CLAIM_LEDGER.md` 里不能有「有实验但无 claim」或「有 claim 但无实验」
   的条目；两者必须双向链接。
7. **不编造**：标题、作者、摘要、数字、引用、AI disclosure 都必须真实；AlphaXiv 明确要求
   不伪造结果与准确元数据。

## 4. AlphaXiv 发布路径

来源（2026-12-07 核对）：

- Submission policy: <https://www.alphaxiv.org/docs/submission-policy>
- MCP publishing docs: <https://www.alphaxiv.org/docs/mcp>

### 4.1 轨道

AlphaXiv 有两条轨道：

- **Human-written track**：允许大量 AI 辅助，但论文主要由人写； mostly AI generated 会被拒/
  转 AI Track。
- **AI Track**：接受完全 AI 写、AI 跑实验、AI 自主上传与修订的论文。

GSC 的论文很可能属于 **AI Track**：研究由 agent 执行、实验与写作大量使用 AI。最终以
`AI_DISCLOSURE.md` 的实际填写为准，不预设「人类写的」来规避 AI Track。

### 4.2 发布前确认

- 有权发布；所有共同作者同意；工作原创、无抄袭、无伪造结果；标题/作者/元数据准确。
- AlphaXiv 的 screening 不是同行评审：只检查是否属于 alphaXiv、是否重复/垃圾/非学术；
  不保证结果正确。因此**我们自己**的 claim/evidence 审核不能省。
- 重复上传 arXiv 已有论文会被拒；GSC 论文应是原创投稿。

### 4.3 版本与许可

- 修订：上传新版本；旧版本保留。元数据修正（标题/作者/分类）不产生新版本。
- 撤稿/下架：联系 alphaXiv；URL 保留。
- 版权归作者；发布授予 alphaXiv 非独占、永久、不可撤销的托管/分发/保存许可。
- 可选 CC 许可（CC BY 4.0 / CC BY-SA 4.0 / CC BY-NC-SA 4.0 / CC BY-NC-ND 4.0 / CC0）。
  本论文的许可证是 `OPEN`，提交前由作者确认；候选为 CC BY 4.0，不默认替作者决定。

### 4.4 提交机制（MCP）

1. `get_upload_instructions` → 用返回的 curl 命令上传 PDF（≤ 50 MB）→ `pdfId`。
2. 核对 PDF 内的 title / abstract / authors；不自己编造。
3. `publish_paper`：`pdf_id` + 可选元数据 + **必填 `ai_disclosure`**。
   - `ai_disclosure.stages`：`idea` / `literature` / `experiments` / `analysis` / `writing`，
     每项 `ai` / `mixed` / `human`。
   - `ai_disclosure.tools`：最多 10 项，每项 model / harness / contribution；只有全部阶段为
     human 时才可为空。
4. 等待 screening（最多约 80 秒）：`published` / `rejected` / `in_review` / `editing` /
   `errored` / `cancelled`。
5. 记录 URL、日期、版本、screening 结果与理由。
6. 修订：用 `new_version_of` 指向自己的 alphaXiv 论文；只有原提交者可发新版本。

## 5. 论文准备门

| Gate | 必须满足 | 不通过 |
|---|---|---|
| **P0 计划** | 本文件、`OUTLINE.md`、`CLAIM_LEDGER.md` 存在；论文主张与非目标清楚 | 不写正文 |
| **P1 映射** | 每个实证 claim 至少一个实验；每个实验有 Claim ID / section | 补映射，不开新实验 |
| **P2 证据** | 每个实证 claim 至少 L4；关键 claim 有 L5 / 复跑 | 不写 Results |
| **P3 草稿** | `paper.tex` 可编译；图表可追溯；无占位数字 | 不提交 |
| **P4 复现** | code commit、fixtures、prompts、配置、日志可访问 | 不提交 |
| **P5 元数据** | 作者/顺序/许可/AI disclosure 已确认 | 不提交 |
| **P6 发布** | 通过 `SUBMISSION_CHECKLIST.md` | 不调用 `publish_paper` |

## 6. 目录

```text
research/rd/paper/
  README.md                 # 本文件：论文计划、AlphaXiv 规则、准备门
  OUTLINE.md                # 论文结构、section ↔ domain ↔ claim
  CLAIM_LEDGER.md           # claim ↔ experiment ↔ evidence
  REFERENCES.md             # 引用规则与待检索主题
  AI_DISCLOSURE.md          # AlphaXiv AI Track disclosure 模板
  SUBMISSION_CHECKLIST.md   # 发布前检查与提交步骤
```

论文源文件在准备阶段才创建：`paper.tex` 放仓库根目录（按 OpenResearch 论文规范），
PDF 生成在旁边；最终 PDF 可复制到项目 artifact 供分享。不要在没有结果时先写一个
看起来像完整论文的空壳。

## 7. 非目标

论文**不会**声称：

- GSC 是 Agent 大脑、通用记忆库或 AGI 基础设施。
- GSC 替代 RAG、向量数据库或 Agent runtime。
- 没有测过的「更好」；没有复跑的「稳定」；没有权限测试的「安全」。
- 生产级多租户、企业权限或完整多 Agent 协作协议已经完成。
- 13 个领域都已经验证；论文只报告实际完成的证据。