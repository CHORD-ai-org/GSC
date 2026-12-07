# AI Disclosure

Status: `DRAFT` · 提交前必须按实际填写 · Last updated: 2026-12-07
Paper: GSC — working title pending · Target: AlphaXiv AI Track

AlphaXiv 的 `publish_paper` 要求必填 `ai_disclosure`。这份文件是它的人类可读版本；
提交时两边的阶段与工具必须一致。

## 1. 阶段披露

| Stage | 分类（`ai` / `mixed` / `human`） | AI 做了什么 | 人做了什么 | 证据 / 备注 |
|---|---|---|---|---|
| `idea` | `mixed` | 参与问题拆解、领域地图、假设草案 | 确定方向、边界、优先级 | `docs/rd-map/` |
| `literature` | `mixed` | 检索、摘要、候选筛选 | 确认引用、判断相关性 | `REFERENCES.md` |
| `experiments` | `ai` | 运行实验、记录结果、生成表图 | 设定验收、审查异常 | 实验卡 / run logs |
| `analysis` | `mixed` | 统计、对照、失败模式归纳 | 解释结果、决定 claim 状态 | `CLAIM_LEDGER.md` |
| `writing` | `ai` | 起草、改写、排版 | 最终审阅、事实核对 | `paper.tex` |

> 当前只是模板；实际分类要等论文写作与实验完成后重填。不要把 `mixed` 默认写成 `human`。

## 2. 工具清单

最多 10 项；每项记录 model / harness / contribution。提交时与 `ai_disclosure.tools` 一致。

| Model | Harness | Contribution |
|---|---|---|
| `<model id>` | `<agent harness / plain chat / API>` | `<what it did>` |
| | | |

## 3. 提交字段映射

```json
{
  "stages": {
    "idea": "mixed",
    "literature": "mixed",
    "experiments": "ai",
    "analysis": "mixed",
    "writing": "ai"
  },
  "tools": [
    {
      "model": "<model id>",
      "harness": "<harness or null>",
      "contribution": "<what it did>"
    }
  ]
}
```

规则：

- `tools` 只有在所有阶段都是 `human` 时才可为空；GSC 论文不适用。
- 不把「AI 辅助排版」写成 `human`；按实际参与程度分类。
- 不把「人审阅过」写成「人做了实验」；阶段分类看实际执行。
- 披露不是免责声明：论文仍要对真实性、原创性、作者同意和元数据准确负责。

## 4. 提交前确认

- [ ] 五个 stage 都有分类，且与论文实际过程一致。
- [ ] 工具清单不超过 10 项，model / harness / contribution 可核对。
- [ ] 人类作者已审阅关键结果与最终 PDF。
- [ ] 没有把 AI 生成的引用、数字或作者信息当作已核实事实。
- [ ] 与 `SUBMISSION_CHECKLIST.md` 的 AI Track 判断一致。