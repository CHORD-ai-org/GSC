# References and Related Work

Status: `PLANNED` · 已收集引用: **0** · Last updated: 2026-12-07
Parent: [`README.md`](README.md) · Outline: [`OUTLINE.md`](OUTLINE.md)

## 1. 规则

1. **不编造引用。** 没有读过的论文不写；没有确认的作者/年份/标题不写。
2. 每条引用记录：ID（arXiv / DOI / URL）、作者、年份、标题、venue、为什么相关、用在哪一节。
3. 优先使用 AlphaXiv / OpenAlex / bioRxiv / PubMed 等真实检索；需要原文时读 PDF，不靠标题猜结论。
4. 引用要服务于论证：每个 Related Work 小节至少回答「GSC 借了什么、不同在哪、要验证什么」。
5. 论文使用内联 `thebibliography`（见 OpenResearch 论文规范），每条 `\bibitem[Author(Year)]{key}`。
6. 如果论文还要投双盲 venue，引用/致谢/仓库链接可能破坏匿名；AlphaXiv 公开版与双盲版分开处理。

## 2. 待检索主题

| 主题 | 要回答什么 | 对应 section | 状态 |
|---|---|---|---|
| Retrieval-Augmented Generation | RAG 的典型假设、评估方式、局限 | 2.1 | `PLANNED` |
| Context Engineering / Long Context | Context 选择、压缩、分层、任务感知 | 2.2 | `PLANNED` |
| Agent Memory / Persistent State | 模型记忆、外部记忆、长期连续性 | 2.3 | `PLANNED` |
| Information Models / Provenance | 身份、关系、来源、版本、知识库 | 2.4 | `PLANNED` |
| Multi-Agent Collaboration | 共享上下文、冲突、语义兼容、交接 | 2.5 | `PLANNED` |
| Evaluation / LLM Judges | 任务质量、rubric、偏差、复现 | 2.6 | `PLANNED` |

## 3. 检索流程

1. 用 `orx-lit-review` / `discover_papers` 做一个覆盖全部 facet 的宽检索。
2. 只对候选论文用 `answer_pdf_queries` 读相关页，记录原文片段。
3. 每篇候选写一行「支持/反对/边界」判断；不相关的丢弃并写原因。
4. 把确认的引用填入 §4；未确认的留在候选区，不进入论文。
5. 在 `OUTLINE.md` 对应 section 标注引用 key；没有引用的断言降级为「our design choice」。

## 4. 已确认引用

| Key | 作者 / 年份 | 标题 | Venue / ID | 用在哪 | 支持什么 |
|---|---|---|---|---|---|
| — | — | 还没有 | — | — | — |

## 5. 候选（未确认，不进入论文）

| 候选 | 来源 | 为什么可能相关 | 待确认 |
|---|---|---|---|
| — | — | — | — |

## 6. 引用与 claim 的关系

- Related Work 的引用不能替代 Results 的证据。
- 用别人论文支持「RAG 不够」时，要写清是哪个限制；不要用一句「RAG 有局限」概括全部工作。
- 论文的贡献句必须能区分「已有工作做了什么」与「GSC 新增了什么」。
- 如果找不到直接相关工作，写「we are not aware of...」，不要编一个引用。

## 7. 当前状态

- 0 条已确认引用；文献检索尚未开始。
- 在 P1（claim 映射）之后、P3（草稿）之前完成第一轮 Related Work。
- 引用数量不是目标；每个 section 的关键论断有 1–3 条真正相关的来源即可。