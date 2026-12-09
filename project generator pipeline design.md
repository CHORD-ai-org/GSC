# Project Generator Pipeline Design — 项目文档文件夹生成管线设计

> **Status: `PROPOSED`** — 2026-11-29
> 承接：`GOALS_2026-11-23.md` ⑫「项目文档文件夹构架（→目录树生成与维护）」
> 相邻文档：`INFORMATION_MODEL.md`（对象/关系/提案）· `AGENT_ACCESS_DESIGN.md`（读取面/边界契约）· `PRESENTATION_RESEARCH.md`（呈现法则）· `EXTERNAL_DOCS_PLAN.md`（对外文档面）
> 方法：文献检索（2026-11-29，alphaXiv / OpenAlex / ACL Anthology 范围）+ 现有代码盘点。文献结论与设计推断分开标注；标 `OPEN` 的条目需创始人确认后才进入执行。
> 本报告是设计提案，不是已拍板的实现。`DECIDED` 只用于已经存在的工程事实；本报告新增的设计一律 `PROPOSED`。

---

## 0. 一页结论

**一句话**：项目文档文件夹不是「让 LLM 写一套文档」，而是把项目材料**编译**成一份可导航、可追溯、可重建、可被 agent 按需读取的**卷宗（dossier）**——原文不动，结构是投影，生成是提案，读取带边界。

**五层管线**：

```text
源材料（items / relations / events / tags / proposals）
        │
        ▼
[E] 提取 Extract ──► 证据单元（span 锚定，不跨源合成）
        │
        ▼
[S] 语义 Semantic ──► 卷宗模型（能力问题驱动，最小本体，分面）
        │
        ▼
[C] 构建 Construct ──► manifest + 文件（确定性编译，受控生成）
        │
        ├──► [P] 呈现 Present（应用内目录树 + 索引页）
        ├──► [A] 供给 Serve（MCP resources/tools + 静态导出）
        └──► [V] 评估 Evaluate（CQ 覆盖 / 证据绑定 / 导航 / token）
```

**三条硬约束**：

1. **原文不动**：任何生成页都不能替代原文；每个断言可回到 source span。
2. **身份不动**：`item_id` 是身份，路径只是投影；移动/改名不改身份。
3. **结构是提案**：机器生成的目录树、命名、合并，必须经人 accept 才成为快照。

**五个关键设计数字**（均为提案默认值，不是文献承诺）：

| 项 | 默认 | 依据 |
|---|---|---|
| 顶层区块 | 6（上限 7±2） | 认知负荷法则 R1（`PRESENTATION_RESEARCH.md`） |
| 导航深度 | 2 级（root → section → item） | 一级渐进披露足够 [L2] |
| 每页断言 | 100% 带 `evidence_id` 或 `inferred` | 证据闭包 [L1][L5] |
| 根索引预算 | ≤ 1.5k tokens | agent 上下文预算 [L6] |
| 重建方式 | 增量 + 原子快照 | 上下文坍缩/摊销 [L3] |

**MVP 最小件**：无 LLM 的确定性导出——把一个 Cluster/Context 编成 6 个区块、2 级目录、每页 front-matter、一份 manifest；先证明「项目能被读成一份卷宗」，再谈语义提取。

**最重要的反直觉结论**：目录树越深、索引层越多，并不更好。受控实验显示，第二层更深的 routing 从不帮助，甚至会破坏准确率；一级渐进披露就够了 [L2]。所以本设计把「多维度」放在**索引视图**，而不是**目录深度**。

---

## 1. 问题定义

### 1.1 真实场面

沿用 `GOALS_2026-11-23.md` G9 的「Lemma 上线」：

- A 把 12 篇文档拖进项目；
- B 补了两条会议记录；
- C 把其中两条标成重复；
- A 隔天打开项目，想一眼看到「项目是什么、为什么做、做到哪、谁负责、下一步、哪些决策、哪些没做」；
- 一周后，一个新接手的 agent 通过 MCP 连进来，想在不读 12 篇原文的情况下，先拿到一份**可信的项目画像**，再按需下钻到证据。

今天 GSC 能列出条目、能搜索、能给 cluster 画像投影（`server/agent/projection.ts` 的 `four_asks` + `boundary`），但**没有一个「项目文档文件夹」形态**：没有目录树、没有索引页、没有 manifest、没有证据锚点、没有给 agent 的稳定路径。

### 1.2 现有雏形与缺口

| 现状 | 代码/文档 | 已有 | 缺口 |
|---|---|---|---|
| `GSC-CONTEXT.md` 导出 | `src/lib/sync.ts:108` `buildAgentContext` | 按 object/raw 两段平铺；带 id/type/provenance | 无目录树；无证据锚点；无边界；无 manifest；无增量 |
| Cluster 画像投影 | `server/agent/projection.ts:32` | 四问 + `boundary`（coverage/freshness/scope） | 只是 JSON，不是可读卷宗；无章节/索引 |
| MCP 读取面 | `server/mcp/tools.ts` 9 工具；`server/mcp/index.ts` resources | `gsc_get_cluster`/`gsc_get_context`/`gsc_search` 等 | 无 dossier 资源；无「先索引后下钻」的协议 |
| v1 契约面 | `server/router.ts:1897` | `/api/v1` 已是冻结别名 | 无 dossier 端点 |
| 目标定义 | `GOALS_2026-11-23.md` ⑫ | MVP 最小=导出按 cluster/context 组节 | 树结构生成策略、结构↔内容双向同步未设计 |

### 1.3 为什么不能「直接让 LLM 生成文件夹」

三个来自文献的硬理由：

1. **结构比词汇难。** CQ4OE 在 6 个本体、9 个模型上发现：模型恢复显式词汇的能力明显强于恢复本体结构；按能力问题（CQ）衡量的 at-least-one 覆盖 **89.2%**、平均覆盖 **54.8%**、完全覆盖只有 **23.5%**。原文结论是「models recover explicit vocabulary more reliably than ontology structure」[L5]。一个自由生成的目录树会「看起来很像」，但逐问题检查时大量答不全。
2. **文档生成会漏证据。** DoGBench 让 7 个 agent 生成/维护真实用户文档，最高分只有 **47.3/100**；失败模式中，任务完成缺口 **45.5%**、技术不准确 **36.6%**、概念/参考覆盖不全 **32.5%**；轨迹分析发现 **33.1%** 的提交是「没找到决定性证据，就用看似合理的假设补上」[L7]。所以生成必须是**证据锁定**的，不能是自由写作。
3. **构建有成本，必须摊销。** Librarian Agents 训练一个 builder 把原始文档整理成层级工作区，准确率比最强检索/预计算基线高 **33 个百分点**，但构建成本约 **179K tokens**；按查询摊销的交叉点约在 **31 次查询/语料**（bootstrap 区间 18–54）[L1]。一个每次查询都重建的文件夹是浪费；一个从不被复用的文件夹也是浪费。设计必须支持增量与摊销。

补充理由：**上下文坍缩**。ACE 指出，让 LLM 反复重写一整份上下文，会出现 brevity bias（为简洁丢掉领域细节）和 context collapse（迭代压缩侵蚀细节）；解法是结构化、增量式的 delta 更新，而不是整体重写 [L3]。这直接决定了本设计的构建方式：**编译器 + 增量 manifest**，不是「每次让模型重写整个文件夹」。

### 1.4 设计边界（Does not own）

- **不是新存储层**：卷宗是投影；系统记录仍是 `items/relations/events/tag_values/proposals`。
- **不是 RAG 索引**：不建向量库、不建 graph DB、不做 embedding 检索（MVP 不做）。
- **不是 wiki**：不追求无限交叉链接；目录树 + 索引视图足够。
- **不是聊天摘要**：不把对话记录当项目文档；对话产物要走既有提案链。
- **不是文件同步工具**：P0 是导出/快照；双向同步是 P2，且必须走提案。
- **不是自主写作者**：机器只能提议结构、命名、合并；不能直接改已确认内容。
- **不拥有**：Thylas 的通用会话/展示、WAM 的运行时、权限系统（只做 scope 可见性）、跨产品共享。

---

## 2. 文献基础：五条研究线与一条评估线

### 2.1 总表

| 研究线 | 代表工作 | 关键结论 | 对本设计的约束 |
|---|---|---|---|
| 文档解析 | OmniDocBench [L8]；Document Parsing Unveiled [L9] | 版面、阅读顺序、表格/公式是结构化提取的前置 | E1 先出 layout tree，再做 claim |
| 证据提取 | Entity-Anchored Claim Extraction [L10]；Claim-Locked Reporting [L11]；NumTrace [L12] | 断言要绑定实体/数值/期间；证据内容应先锁定再写 prose | E3 产出证据单元，不产出摘要 |
| 语义工程 | NeOn/ORSD [L13]；CQ4OE [L5]；LLM-Assisted Ontology [L14]；分面分类 [L15] | 先写能力问题；开放抽取→本体→封闭抽取；多维层级优于单一分类 | S1 先写 12 个 CQ；S2 最小本体；S4 一棵树+多索引 |
| 构建 | Librarian Agents [L1]；Docs2KG [L16]；ACE [L3]；上下文管理三分 [L4] | 预期式工作区；三层 KG（layout/metadata/semantic）；增量更新防坍缩 | C1 编译器；C4 manifest；C5 提案门 |
| 呈现 | 渐进披露 [L2]；信息觅食 [L17]；Shneiderman [L18]；认知负荷 [R1–R8] | 一级 routing 足够；信息气味决定导航；overview→zoom→details | P2 两级导航；P3 命名即气味；P4 ≤7 区块 |
| Agent 供给 | MCP 综述 [L19]；CorpusMap [L6]；`AGENT_ACCESS_DESIGN.md` | 标准工具/资源面；实体页做跨文档锚点；读取带边界 | A1 三通道；A4 实体页；A5 token 预算 |
| 评估 | CQ4OE [L5]；DoGBench [L7]；NumTrace [L12]；Librarian [L1] | 按 CQ 评、按 claim 的三判决评、按摊销评 | V1 指标矩阵；V2 金标准；V4 摊销 |

### 2.2 提取：从「文档」到「证据单元」

文档解析的综述把任务定义为把非结构化/半结构化文档转成结构化、机器可读的表示，核心组件包括版面分析、阅读顺序、表格/公式/图形识别 [L9]。OmniDocBench 进一步用 9 类文档源、19 个版面类别、15 个属性标签做细粒度评测 [L8]。这告诉我们：**提取的第一层不是「总结」，而是「结构」**——标题层级、段落边界、表格单元格、图注、页码/字符偏移。没有这层，后面的 claim 无法精确回指。

第二层才是 claim。Entity-Anchored Claim Extraction 用科学实体（任务、数据集、模型）作为锚点来识别和结构化论文中的 claim [L10]。NumTrace 则把数值 claim 拆成三个独立判决：**value**（数值对不对）、**binding**（实体/概念/期间/单位/范围绑得对不对）、**support**（来源是否支持）[L12]。在它审计的三个 agent 上，「数值对、账户错」（RNWA）占各自失败 claim 的 **67.5–81.8%**。这三判决可以直接迁移到项目文档：一条「Q3 预算是 120 万」的断言，值对但绑错项目/期间，仍然是错。

Claim-Locked Reporting 给出了最强的一句设计原则：

> "the evidence-bearing content of a scientific report should be fixed by structured statistical results rather than sampled during prose generation" [L11]

翻成项目文档的语言：**先锁定证据，再写连接性文字**。生成页不是「让模型根据材料写一段」，而是「先有证据卡，模型只在卡片之间写过渡句」。

### 2.3 语义工程：能力问题先于 schema

本体工程的主流方法（NeOn、ORSD）都要求先写**能力问题（Competency Questions, CQ）**：这份知识要能回答哪些问题，再决定类、属性、关系 [L13]。CQ4OE 把这件事变成了可评测的基准：每个 CQ 显式链接到回答它所需的术语和 TBox 公理；结果显示，模型在「词汇」上强、在「结构」上弱，且**按 CQ 的完全覆盖率远低于全局词汇覆盖率** [L5]。这直接反驳了「让 LLM 设计一套目录/本体，看着合理就行」的做法。

LLM-Assisted Ontology Engineering 给了一个可复用的两阶段模式：**开放抽取 → 本体 → 封闭抽取**。第一阶段在分层样本上开放抽取 typed entities/triples，做 embedding 标签融合，归纳候选 object properties 及其 domain/range；第二阶段用得到的本体指导全量语料的封闭 triple 抽取 [L14]。对本设计的启示：不要一次让模型「设计完整目录」；先用小样本发现项目里反复出现的实体/关系，形成最小本体，再用它约束全量构建。

分面分类（faceted classification）提供了另一条关键约束：把信息组织成**多维层级**比单一的一维分类更可访问 [L15]。项目天然是多维的（工作流、阶段、类型、状态、负责人、时间），而文件夹树只能表达一维。所以：**树选一个主分面，其余分面做成索引视图**，而不是把树做成八层嵌套。

### 2.4 构建：预期式工作区，不是查询时拼装

Librarian Agents 的核心概念是 **anticipatory directed curation**：在不知道未来问题的情况下，先把语料整理成一个「面向回答的工作区」，让后续 agent 用更少的重复探索拿到证据。它给出三条 desiderata，原文是：

> "An effective anticipatory workspace should make likely queries easy to answer, preserve fallback paths to raw documents, and pay off across many downstream queries." [L1]

以及一条必须写进设计的失败条件：

> "No finite memory can anticipate every query, and synthesized artifacts can omit details that are critical in hindsight. The workspace must therefore preserve reference links and raw source paths so the answering agent can verify claims or bypass the synthesized layer when needed." [L1]

它的 builder 只做四类操作：create（从原始/合成文件生成新合成文件）、merge（合并成更高层工件）、delete（删除无用的合成文件）、stop；**原始文档永远不删**，合成文件保留到来源的 provenance link [L1]。这几乎就是本设计 C 层的操作集。区别在于：GSC 的「accept」是人，不是 RL reward。

Docs2KG 则给出了「三层 KG」的拆法：Layout KG（文档结构层级）、Metadata KG（文档属性）、Semantic KG（领域实体与关系），并强调 human-in-the-loop 验证界面 [L16]。本设计的 E/S 分层与它同构：E1=Layout，E2=Metadata，E3=Semantic/claim；C5=human-in-the-loop。

### 2.5 呈现：一级渐进披露 + 信息气味

渐进披露的受控研究给出了非常明确、甚至有些反直觉的结论：

> "A second, deeper routing level never helps and sometimes breaks accuracy outright, so one level is enough." [L2]
>
> "Progressive disclosure buys context, not intelligence: it is redundant while a strong agent can locate the right passages itself, and decisive once the corpus grows too large to navigate by reading." [L2]

对本设计：**root index → section index → item** 就是「一级 routing」（section index 是那一级）；不要再加 subsection index、sub-subsection index。多出来的维度用索引视图表达，不用目录深度表达。

信息觅食理论（Information Foraging Theory）把导航选择建模为「信息气味」驱动的随机效用选择：用户沿着 proximal cues（链接文字、标题、摘要）评估前方内容的效用 [L17]。对本设计：**文件夹名、文件名、索引行就是信息气味**。`misc/`、`notes/`、`untitled.md` 是气味为零的路径；「为什么做 / 成功标准 / 当前状态 / 关键决策」是高气味路径。

Shneiderman 的视觉信息检索箴言——"overview first, zoom and filter, then details on demand" [L18]——对应卷宗的三层阅读：根索引（overview）→ 区块索引（zoom/filter）→ 条目页（details）→ 证据锚点（on demand）。

### 2.6 Agent 供给：标准面 + 边界 + 实体锚点

MCP 把 agent 与外部系统的交互标准化为 tools/resources/prompts 等原语，使 agent 能发现、描述、调用外部能力 [L19]。GSC 已有 9 个 MCP 工具和 `/api/v1` 冻结面；本设计不需要新协议，只需要**新的资源形态**：把卷宗做成 manifest + index + item + evidence 四类资源，agent 按 URI 读取。

CorpusMap 的证据是：把语料组织成「实体页 + 文档链接」的二部图，比把语料当扁平文件集合更能帮助 agent 找到跨文档证据；原文是：

> "CorpusMap represents each recurring entity as an Entity Page that aggregates information about it and links to every document that refers to it" [L6]

对本设计：除了项目卷宗，还要为反复出现的实体（人、系统、决策、术语）生成**实体索引页**，让 agent 从一个实体跳到所有相关文档。这与 GSC 的 relations 数据天然契合。

`AGENT_ACCESS_DESIGN.md` 已经定了三条原则：agent 不读数据库、读画像投影；读自由、写提案；`boundary` 是契约的一部分，答不了必须说答不了。本设计的 A 层直接继承这三条，不另起一套。

### 2.7 评估：不要一个总分

- CQ4OE：按 CQ 报 at-least-one / mean / full 三档覆盖，并分开报词汇与结构 [L5]。
- DoGBench：按 accuracy / completeness / reader guidance / placement / repository conventions 五项评分，并要求「不需要更新时正确 abstain」[L7]。
- NumTrace：value / binding / support 三判决，专门抓「数值对但绑错」的 RNWA 错误 [L12]。
- Librarian：构建成本 vs 查询节省的交叉点，按「多少次查询回本」报告 [L1]。

本设计的 V 层因此不设单一「卷宗质量分」，而是**分层分指标**，每层有独立的通过线。

---

## 3. 总体架构

### 3.1 对象模型

| 对象 | 身份 | 来源 | 持久化 | 说明 |
|---|---|---|---|---|
| `EvidenceUnit` | `ev_...` | source item + span | 派生，可重算 | 证据单元；不跨源合成 |
| `DossierModel` | `dm_...` | scope + CQ set + ontology version | 内存/派生 | 语义模型；不是系统记录 |
| `Manifest` | `mf_...` | build id + path map + hashes | 文件工件 | 路径↔item_id↔hash；agent 契约 |
| `Snapshot` | `ds_...` | accepted manifest + version | 文件工件 + 指针 | 已接受的不可变快照 |
| `Section` | `sec_...` | CQ group / facet value | 派生 | 区块；6 个固定 |
| `Page` | `pg_...` | item / evidence | 派生 | 渲染单元 |

**关键决定**：P0 **不新增系统记录表**。manifest 和 snapshot 是文件工件；如果 P2 需要「当前快照指针」，加一张 `dossier_snapshots` 表，列显式（`id, scope_type, scope_id, version, manifest_path, created_at, accepted_by`），**不把 manifest 塞进 JSONB 当系统记录**。

### 3.2 与现有对象的关系

```text
Cluster / Context ──► scope（卷宗边界）
Items (raw.*/object.*) ──► sources / pages
Relations ──► edges（part_of / decided_by / evidenced_by / supersedes / blocks）
Events ──► trajectory（02-state / history）
Tag values ──► facets（area / status / owner）与 position（confirmed only）
Proposals ──► structure changes（rename / move / merge / split）
buildClusterProjection ──► four_asks + boundary（S3/P5 的直接输入）
```

### 3.3 五条不变量

| # | 不变量 | 执行方式 | 测试 |
|---|---|---|---|
| I1 | 原文不动 | renderer 只读 `items`，不写 | 构建前后 `items` 哈希一致 |
| I2 | 身份不动 | 页面 front-matter 带 `item_id`；路径不是身份 | 改名后 `item_id` 不变 |
| I3 | 证据闭包 | 每个断言块带 `evidence_ids` 或 `inferred: true` | 无来源断言 = 0 |
| I4 | 可重建 | 删掉输出，从源 + 已接受决策重建，哈希一致 | 两次构建 manifest hash 相同 |
| I5 | 范围不泄露 | manifest 只含可见成员；隐藏项计数为 0 或显式 | 未共享用户 404，路径/计数不泄露 |

---

## 4. E 层 — 科学提取

### 4.1 提取目标：证据单元，不是摘要

`EvidenceUnit` 的 schema：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `evidence_id` | string | ✓ | `ev_` + 稳定 hash |
| `source_item_id` | string | ✓ | 来源条目 |
| `anchor` | object | ✓ | `{page?, block?, char_start, char_end}` |
| `quote` | string | ✓ | 原文精确子串；validator 校验 |
| `unit_type` | enum | ✓ | `fact` / `decision` / `requirement` / `open_question` / `metric` / `artifact` |
| `entities` | string[] | ✓ | 实体 id/名称；未解析则空 |
| `modality` | enum | ✓ | `must` / `may` / `must_not` / `none` |
| `confidence` | enum | ✓ | `direct` / `inferred` / `unbound` |
| `extractor` | object | ✓ | `{name, version}` |
| `quality` | enum | ✓ | `clean` / `partial` / `ocr_risk` |
| `supersedes` | string? |  | 被替代的证据单元 |
| `created_at` | timestamp | ✓ | 提取时间 |

**规则**：`quote` 必须是来源文本的精确子串（允许空白归一化，不允许改词）。校验失败 → 该单元进入 `unbound` 队列，不进入生成页。

### 4.2 三层提取

| 层 | 对象 | 方法 | 输出 | 失败处理 |
|---|---|---|---|---|
| E1 版面 | 标题树、段落、表格、图注、阅读顺序 | 确定性解析器优先（Markdown/HTML/DOCX/PDF text） | `layout_tree` | 标记 `partial`，保留页码锚点 |
| E2 元数据 | 标题、作者、日期、类型、状态、来源 | 规则 + 文件头/属性 | `metadata` | 缺失不猜；留空 |
| E3 断言 | fact/decision/requirement/open_question/metric | 规则模板 + LLM（可选）；实体锚定 | `EvidenceUnit[]` | 无法绑定 → `unbound` |

E1 的依据是文档解析综述与 OmniDocBench：版面、阅读顺序、表格/公式是结构化提取的前置 [L8][L9]。E3 的依据是 entity-anchored claim extraction 与 NumTrace 的三判决 [L10][L12]。

### 4.3 提取 codebook（必须成文，不能只写在 prompt 里）

1. **Quote-first**：先截取精确 span，再做规范化；不允许「先总结再倒推原文」。
2. **Atomic**：一个单元一个断言；「A 且 B」拆成两条；复合句拆到最小可判定单元。
3. **Modality preserved**：`must` / `may` / `must_not` 原样保留；不把「可以考虑」写成「决定」。
4. **Numeric binding**：数值必须带单位、期间、实体、范围；缺一项 → `unbound`。这是 NumTrace 的 RNWA 教训 [L12]。
5. **No cross-source synthesis**：每个单元只属于一个来源；跨源合并发生在 S/C 层，且必须可回指到多条证据。
6. **No interpretation in quote**：`quote` 只放作者原话；解释放 `note`，并标 `inferred`。
7. **Abstain**：绑不上实体/期间/来源时，明确标记 `unbound`，不进入正文。

### 4.4 质量门

| 检查 | 方法 | 通过线 |
|---|---|---|
| Schema 合法 | JSON Schema / TS 类型 | 100% |
| Span 存在 | `source_text.slice(start,end) === quote`（空白归一化） | 100% |
| Quote 长度 | 20–500 字符 | 100% |
| 实体绑定 | alias registry + 规则；未解析标记 | ≥ 90% |
| 支持度 | 人工/LLM judge 三档；抽检 | ≥ 85% precision |
| 重复 | 归一化 hash + 近似重复 | 重复率 ≤ 5% |
| 语言 | 保留原文；翻译另存 | 100% |

### 4.5 工具与降级

- **确定性优先**：Markdown/HTML/DOCX/PDF text 的标题树、段落、表格用解析器；不把整篇丢给 LLM。
- **LLM 只做三件事**：claim 类型判定、实体链接、支持度判断；prompt 里带 schema 和 few-shot；失败降级到规则。
- **无向量库**：词面 BM25 + alias 表 + 共现；embedding 只在 P4 评估后考虑。
- **OCR/表格风险**：标 `quality=ocr_risk/partial`，不计入 `strong` coverage；在页面显示「此页提取质量有限」。

### 4.6 失败模式与对策

| 失败 | 症状 | 对策 |
|---|---|---|
| 阅读顺序错 | 段落拼接乱序 | 保留 page/block 锚点；layout tree 可视化抽检 |
| 表格错位 | 单元格串列 | 表格专用解析；标 `partial`；不把表格数值写成正文 |
| 断言切分错 | 一条里塞了三个决定 | atomicity 检查；人工复核队列 |
| 实体歧义 | 「A 项目」指两个项目 | alias registry；未解析 → `unbound` |
| 跨语言 | 中英混排掉分 | 原文保留；翻译另存；不混算相似度 |
| 看似合理的假设 | 没证据也写得很顺 | DoGBench 的头号失败模式 [L7]；强制 `evidence_ids` 或 `inferred` |

---

## 5. S 层 — 语义工程

### 5.1 先写能力问题（CQ），再写 schema

卷宗必须回答的 12 个问题（v1 提案）：

| # | 组 | 能力问题 | 对应区块 | 评估方式 |
|---|---|---|---|---|
| Q1 | 身份 | 这个项目是什么？一句话定义 | 01-intent | 人评 + 引用检查 |
| Q2 | 身份 | 为谁做？解决谁的什么问题？ | 01-intent | 人评 |
| Q3 | 身份 | 边界是什么？不做什么？ | 01-intent | 人评 |
| Q4 | 意图 | 为什么现在做？触发因素是什么？ | 01-intent | 证据检查 |
| Q5 | 意图 | 成功标准是什么？怎么算成？ | 01-intent | 证据检查 |
| Q6 | 状态 | 现在做到哪？最近发生了什么？ | 02-state | 事件时间线检查 |
| Q7 | 状态 | 有哪些里程碑？哪些延期/取消？ | 02-state | 事件检查 |
| Q8 | 决策 | 做了哪些关键决策？依据是什么？ | 03-decisions | 决策→证据链检查 |
| Q9 | 决策 | 放弃了什么？为什么放弃？ | 03-decisions | 证据检查 |
| Q10 | 工作 | 有哪些工作流/模块？谁负责？ | 04-workstreams | 成员/关系检查 |
| Q11 | 工作 | 下一步是什么？有哪些阻塞？ | 04-workstreams | 证据 + 推断标注 |
| Q12 | 证据/缺口 | 哪些说法有证据？哪些答不了/过期？ | 05-evidence / 06-gaps | coverage/boundary 检查 |

**规则**：每个区块必须对应至少一个 CQ；答不了任何 CQ 的区块删掉。CQ 是评估的单位，也是目录结构的来源——不是先有「文档模板」再找内容。依据：NeOn/ORSD 要求先写 CQ 再定 schema [L13]；CQ4OE 证明按 CQ 评能暴露「词汇对、结构错」的缺口 [L5]。

### 5.2 最小本体：7 类实体 + 8 类关系

| 卷宗类型 | GSC 表示 | 例子 | 说明 |
|---|---|---|---|
| Project | Cluster（`kind=project`）或 Context | Lemma 上线 | 卷宗 scope |
| Area | Cluster 子分组 / tag `area:*` | 计费、引导 | 主分面 |
| Decision | `object.decision` | 定价定为 9.9 | 需 `decided_by` + `evidenced_by` |
| Requirement | `object.concept`（subtype `requirement`）或 raw | 必须支持退款 | 不新造对象类型 |
| Artifact | `raw.document` / `raw.file` / `raw.message` | PRD、会议记录 | 原文 |
| Risk / OpenQuestion | `object.concept`（subtype `open_question`）或 `object.hypothesis` | 支付合规未定 | 不新造对象类型 |
| Event | `events` | 11-27 完成支付 | 轨迹 |
| Source | `raw.*` | 邮件、URL、文件 | 证据来源 |

关系（复用 `RELATIONSHIP_MODEL.md` 的 kind，必要时加子类）：

| 关系 | 语义 | 例子 |
|---|---|---|
| `part_of` | 工作流属于项目 | 计费 → Lemma |
| `about` | 页面/证据关于某实体 | 决策 → 定价 |
| `decided_by` | 决策由谁/什么做出 | 决策 → 会议记录 |
| `evidenced_by` | 断言由证据支持 | 成功标准 → PRD 段落 |
| `supersedes` | 新决策替代旧决策 | 定价 v2 → v1 |
| `blocks` | 风险阻塞工作流 | 合规 → 上线 |
| `next_step` | 下一步指向 | 当前状态 → 任务 |
| `mentions` | 实体提及 | 文档 → 人名/系统 |

**原则**：能复用就不新造。GSC 已有 `object.decision`、`object.concept`、`object.hypothesis`、`object.evidence_reference`；卷宗不引入第二套本体，只引入**读法**（哪些类型进哪个区块）和**子类型**（`requirement`/`open_question`）。

### 5.3 四轴 = 语义骨架

| 轴 | 问题 | 数据来源 | 区块 | 允许的断言 |
|---|---|---|---|---|
| info | 是什么 | cluster description / members / tags | 01-intent | 直接陈述 |
| trajectory | 何以至此 | events（时间线） | 02-state | 直接陈述 |
| vision | 往哪走 | 活跃主题/最近动向 | 01-intent 的「方向」段 | 必须标 `inferred` |
| position | 立场/决策 | confirmed tag values + decisions | 03-decisions | 仅 confirmed |
| evidence | 凭什么信 | EvidenceUnit | 05-evidence | 直接引用 |

这与 `server/agent/projection.ts` 的 `four_asks` + `boundary` 完全同构：卷宗不是新算一套，而是把已有投影**渲染**成可读结构。

### 5.4 分面分类：一棵树 + 多张索引

项目是多维的，文件夹树只能表达一维。做法：

- **主分面**（决定树）：`area`（工作流/模块）。默认按 `area` 分；没有 area 时按 `status` 分。
- **次分面**（决定索引）：`type`、`status`、`owner`、`time`。
- 生成 `_index.by-type.md`、`_index.by-status.md`、`_index.by-owner.md`、`_index.timeline.md`；索引只放链接和一行摘要，不复制正文。
- 树是默认阅读路径；索引是替代视图。这样既避免「八层嵌套」，又保留多维可访问性。依据是分面分类的结论：多维层级比单一的一维分类更可访问 [L15]。

### 5.5 命名与身份

| 规则 | 说明 | 反例 |
|---|---|---|
| 语义名 | 名词短语，2–12 词，能预测内容 | `misc`、`notes`、`untitled` |
| 语言跟随正文 | 中文项目用中文名；不强制英文 | 中文项目全英文 slug 但标题英文 |
| Slug 稳定 | 小写、连字符；CJK 可用但需稳定 | 每次构建重新生成随机 slug |
| 路径 ≤ 2 级 | `section/slug.md`；area 作为 section 或索引 | `section/area/subarea/item.md` |
| 改名 = 提案 | 改名走 proposal；旧路径留 alias | 直接覆盖路径 |
| `item_id` 在 front-matter | 路径不是身份 | 用路径当主键 |

### 5.6 语义版本与漂移

- `ontology_version`：`dossier-v1`；类型/关系/区块定义变更时 bump。
- `mapping`：旧类型/旧区块 → 新类型/新块；保留映射表，不静默重定义。
- **漂移检测**：源条目更新 → 相关证据单元标 `stale`；CQ 覆盖下降 → `boundary.coverage` 降级；页面显示「源已更新，待重建」。
- **重新提取**：`extractor.version` 变更时，只重跑受影响的源，不重跑全库。

---

## 6. C 层 — 科学构建

### 6.1 构建 = 确定性编译 + 受控生成

分两段，严格分开：

1. **Compile（确定性）**：从 `DossierModel` 算出区块、路径、排序、manifest；不调用 LLM。同样的输入必须得到同样的树。
2. **Render（受控）**：模板 + 证据卡；LLM 只能填「过渡句/一句话回答」这类槽位，不能新增区块、路径、断言。

这对应 Claim-Locked Reporting 的原则：证据内容先锁定，prose 只做连接 [L11]。也对应 ACE 的教训：不要每次整体重写，要做增量 delta [L3]。

### 6.2 目录树算法

```ts
type Section = { slug: string; title: string; cqs: string[] };

const SECTIONS: Section[] = [
  { slug: '01-intent',       title: '为什么做 / 是什么', cqs: ['Q1','Q2','Q3','Q4','Q5'] },
  { slug: '02-state',        title: '现在到哪了',        cqs: ['Q6','Q7'] },
  { slug: '03-decisions',    title: '关键决策',          cqs: ['Q8','Q9'] },
  { slug: '04-workstreams',  title: '工作流与下一步',    cqs: ['Q10','Q11'] },
  { slug: '05-evidence',     title: '证据与来源',        cqs: ['Q12'] },
  { slug: '06-gaps',         title: '答不了与已过期',    cqs: ['Q12'] },
];

function compile(model: DossierModel): Manifest {
  const files: FileEntry[] = [rootIndex(model)];  // 根 _index.md
  for (const s of SECTIONS) {
    files.push(indexPage(s, model));            // 每个区块一个 _index.md
    const items = model.items
      .filter(i => i.section === s.slug)
      .sort(byUpdatedDescThenTitle);
    for (const item of items) {
      files.push(itemPage(item, model));        // section/slug.md
    }
  }
  return buildManifest(files, model);
}
```

**规则**：

- 顶层 6 个区块（上限 7±2）；顺序固定，不按内容动态增删。
- 深度 ≤ 2：`section/_index.md` + `section/item.md`；不再嵌套。
- 每个区块都有 `_index.md`；空区块保留索引并显示「薄」，不生成空文件夹。
- 排序确定：先 `updated_at desc`，再 `title`；同分用 `item_id` 打破平局。
- 路径冲突：`slug` + `-` + `item_id` 后 4 位；不覆盖。
- 没有 area 的条目进 `04-workstreams/_unsorted` 或按 status 分；不丢条目（orphan = 0 是验收线）。

**依据**：深度 ≤2、不再加子区块索引，来自渐进披露的受控结果 [L2]；固定 6 区块对应 R1 的 7±2 组块上限（`PRESENTATION_RESEARCH.md`）。

### 6.3 页面模板

```markdown
---
id: item_01H...
type: object.decision
status: active
title: 定价定为 Pro 9.9 / Max 39.9
area: billing
confidence: confirmed
evidence: [ev_a1, ev_b2]
updated_at: 2026-11-28T10:00:00Z
generator: dossier-v1
---

# 定价定为 Pro 9.9 / Max 39.9

**一句话**：Pro 9.9、Max 39.9、Business 29.9，按席位与用量分档。

## 我们知道的

- Pro 9.9/月，Max 39.9/月，Business 29.9/席/月。`[ev_a1]`
- 用量超额按折扣价计。`[ev_b2]`

## 依据

- 2026-11-27 定价会议记录。`[ev_a1]`
- 竞品价格表。`[ev_b2]`

## 我们不知道的

- 年付折扣是否沿用，尚未确认。

## 证据

| evidence | 来源 | 锚点 | 引文 |
|---|---|---|---|
| ev_a1 | 定价会议记录 | p.3 ¶2 | 「Pro 定 9.9，Max 定 39.9……」 |
| ev_b2 | 竞品价格表 | 表格 1 | 「……」 |

## 历史

- 2026-11-27 创建（user）
- 2026-11-28 更新（agent）

## 相关

- `supersedes` → 定价 v1
- `part_of` → Lemma 上线
```

**规则**：

- front-matter 必须有 `id/type/status/title/confidence/evidence/generator`。
- 「一句话」必须能独立回答对应 CQ；不能是「本文介绍了……」。
- 「我们知道的」每条带 `[ev_...]`；没有证据的进「我们不知道的」或标 `inferred`。
- 不写「综上所述」「值得注意的是」这类填充。
- 证据表放引文和锚点；引文 ≤ 500 字符；长引文用链接到原文。

### 6.4 Manifest 与增量

```json
{
  "dossier_id": "ds_01H...",
  "scope": { "type": "cluster", "id": "cl_..." },
  "generator_version": "dossier-v1",
  "ontology_version": "dossier-v1",
  "source_revision": "sha256:...",
  "built_at": "2026-11-29T...",
  "sections": [
    { "slug": "01-intent", "title": "为什么做 / 是什么", "items": ["item_..."] }
  ],
  "files": [
    {
      "path": "01-intent/why-lemma.md",
      "item_id": "item_...",
      "sha256": "...",
      "evidence_ids": ["ev_..."],
      "stale": false
    }
  ],
  "boundary": {
    "coverage": { "strong": [], "thin": [], "absent": [] },
    "freshness": { "last_event_at": "...", "stale": false },
    "scope": { "visible": "owner", "hidden_counts": 0 }
  }
}
```

**增量规则**：

- 每个源条目算 `source_hash`；证据集算 `evidence_hash`；任一变化 → 只重建受影响页面。
- 删除源 → 页面标 `stale`，不立即删除；下一次 accept 时才移除。
- 用户编辑 → 与 manifest 的 `sha256` 比对；三方合并（base=上次快照，ours=用户，theirs=新生成）；冲突 → 提案，不覆盖。
- 构建时间 / token 成本记入 manifest 的 `build_stats`（可选），用于摊销评估。

### 6.5 提案与接受

```text
build → dossier_proposal（manifest + diff）
      → UI 显示 added/moved/renamed/removed
      → accept → snapshot（不可变 manifest + 文件）
      → reject → 无变化，记录理由
      → 用户编辑 → 下次 build 产生 content divergence 提案
```

**规则**：

- 机器不能直接写已接受的快照；只能追加新快照。
- 结构 diff 必须人类可读：`+ 新增 03-decisions/pricing-v2.md`、`~ 改名 ...`、`- 移除 ...`。
- 每个 diff 行带「为什么」：CQ、facet、证据数。
- 接受/拒绝进 `events`，带 `actor_id`（G9 的痕迹要求）。

### 6.6 维护

| 任务 | 触发 | 动作 | 失败处理 |
|---|---|---|---|
| 增量重建 | 源变更 / 定时 | 重算受影响页 | 保留旧快照 |
| 过期检测 | 源 `updated_at` > 页面 `built_at` | 标 `stale`，页面横幅 | 不自动改正文 |
| 孤儿检测 | 构建时 | scope 内条目不在任何区块 | 进 `_unsorted`，报警 |
| 链接检查 | 构建后 | 内部链接/证据锚点 | 失败页不进快照 |
| 体积检查 | 构建后 | 索引 token 预算 | 超限 → 分页/摘要 |
| 漂移检查 | 每次构建 | CQ 覆盖、类型映射 | 降级 coverage，出提案 |

### 6.7 失败与回滚

- **原子构建**：写到临时目录 → 校验（schema/links/evidence/scope）→ 通过后原子换指针。
- **快照不可变**：旧快照只读；回滚 = 指针切回旧快照。
- **部分失败**：保留上一个快照；报告失败页；不产生半成品树。
- **校验门**：任一硬门失败（证据闭包、scope 泄露、链接断裂）→ 整个 build 失败，不 accept。

---

## 7. P 层 — 呈现给用户

### 7.1 两个表面，一个清单

| 表面 | 用户 | 形态 | 数据源 |
|---|---|---|---|
| 应用内 | 人浏览/审计 | 目录树 + 索引页 + 条目页 + 证据抽屉 | 同一 manifest |
| 磁盘/导出 | 人 + agent | 文件夹 + Markdown + `manifest.json` | 同一 manifest |

**规则**：两个表面必须渲染同一快照；不允许应用内和导出内容不一致。导出是快照的序列化，不是第二次生成。

### 7.2 一级渐进披露

```text
项目根
├── _index.md                 ← 根索引：6 个区块，一行一个，带计数/新鲜度
├── 01-intent/
│   ├── _index.md             ← 区块索引：条目列表，一行一个
│   ├── why-lemma.md          ← 条目页：一句话 + 证据 + 边界
│   └── success-criteria.md
├── 02-state/
├── 03-decisions/
├── 04-workstreams/
├── 05-evidence/
├── 06-gaps/
└── manifest.json
```

- **根索引**：6 个区块，每块一行：`[标题] — 回答什么问题 · n 条 · 最后更新 · 覆盖度`。
- **区块索引**：条目列表，每行：`[标题] — 一句话 · 状态 · 证据数 · 更新时间`。
- **条目页**：正文 + 证据表 + 历史 + 相关。
- **不再有**子区块索引、子子区块索引；需要更多维度 → 用 `_index.by-*.md`，不是更深目录。
- 依据：一级 routing 足够；第二层更深 routing 从不帮助 [L2]。

### 7.3 信息气味

| 位置 | 好气味 | 坏气味 |
|---|---|---|
| 文件夹名 | `03-decisions`、`why-lemma` | `misc`、`notes`、`stuff` |
| 索引行 | `定价定为 Pro 9.9 / Max 39.9 — 已确认 · 3 条证据 · 11-28` | `文档 1` |
| 区块描述 | 「回答：为什么做、为谁做、成功标准」 | 「这里放意图相关的内容」 |
| 空态 | 「还没有成功标准的证据；添加 PRD 或会议记录」 | 「暂无内容」 |

依据：信息觅食理论——导航选择由 proximal cues 的信息气味驱动 [L17]。

### 7.4 认知负荷

| 法则 | 落地 | 检查 |
|---|---|---|
| R1 ≤7±2 组块 | 顶层 6 个区块 | 根索引截图计数 |
| R2 双码 | 状态=颜色+图标+文字；类型=图标+标签 | 去色后仍可读 |
| R3 砍外在负荷 | 无装饰图、无渐变噪音 | 每个视觉元素有功能 |
| R6 层级锚点 | root → section → item → evidence | 面包屑始终可见 |
| R8 不碰也讲得通 | 静态 Markdown 可完整阅读 | 禁用 JS 后仍可读 |
| R9 链源文档 | 每条断言 → 证据 | 证据表覆盖率 100% |

（R1–R10 的完整定义见 `PRESENTATION_RESEARCH.md`。）

### 7.5 信任与边界

每个条目页必须显示：

- **置信度**：`confirmed` / `inferred` / `unbound`；`inferred` 用不同底色 + 文字标注。
- **证据抽屉**：引文 + 来源 + 锚点 + 提取器版本。
- **覆盖度卡**：`strong` / `thin` / `absent` 三档；absent 明确写「本卷宗答不了」。
- **新鲜度**：最后事件时间；`stale` 横幅「源已更新，待重建」。
- **「我们不知道的」**：独立区块，不允许藏。

这是 GSC 与「AI 生成文档」的差异点：不是更像人写，而是**更清楚哪里不可信**。

### 7.6 空态与薄态

| 状态 | 显示 | 不显示 |
|---|---|---|
| 空区块 | 「还没有证据」+ 添加入口 + 该区块要回答的 CQ | 编造的概述 |
| 薄区块 | 「仅 1 条证据，覆盖不足」+ 缺什么 | 「已完成」 |
| 过期页 | 横幅 + 源更新时间 + 重建按钮 | 静默旧内容 |
| 未绑定证据 | 「待复核」队列 | 混进正文 |
| 无 area | `_unsorted` + 提示归组 | 丢弃 |

### 7.7 交互

- **接受/拒绝结构 diff**：树形 diff，逐行「为什么」。
- **改名/移动**：走提案；预览旧路径→新路径；接受后旧路径留 alias。
- **「为什么在这个文件夹？」**：点击显示 CQ + facet + 证据数 + 决策记录。
- **导出**：下载 zip / 复制 manifest / 在应用中打开。
- **搜索**：复用现有 search；结果带路径和证据。
- **重建**：手动/定时；显示上次构建时间、耗时、失败页。

---

## 8. A 层 — 外部 Agent 调取

### 8.1 三种通道

| 通道 | 用途 | 协议 | 鉴权 | 阶段 |
|---|---|---|---|---|
| MCP resources | 按已知路径读取 | `gsc://v1/dossier/...` | 本地 stdio / PAT（HTTP） | P3 |
| MCP tools | 查询/搜索/取页 | JSON-RPC | 同上 | P3 |
| 静态导出 | 离线/无 GSC 环境 | zip + Markdown | 无 | P0 |
| HTTP API | 程序化访问 | `/api/v1/dossiers/...` | PAT | P2/P3 |

### 8.2 资源 URI

```text
gsc://v1/dossier/{scope_type}/{scope_id}/manifest.json
gsc://v1/dossier/{scope_type}/{scope_id}/index.md
gsc://v1/dossier/{scope_type}/{scope_id}/sections/{slug}.md
gsc://v1/dossier/{scope_type}/{scope_id}/items/{item_id}.md
gsc://v1/dossier/{scope_type}/{scope_id}/evidence/{evidence_id}.json
gsc://v1/dossier/{scope_type}/{scope_id}/entities/{entity_id}.md
```

规则：`v1` 冻结；身份在路径里用 `item_id`，不用 slug；查询参数只用于分页/过滤，不用于身份。

### 8.3 工具面

| 工具 | 输入 | 输出 | 写？ | 说明 |
|---|---|---|---|---|
| `gsc_get_dossier` | `scope_type, scope_id` | manifest + root index + boundary | 否 | 入口；先读这个 |
| `gsc_get_dossier_section` | `slug, cursor?, limit?` | section index + items | 否 | 分页 |
| `gsc_get_dossier_item` | `item_id` | page + evidence | 否 | 下钻 |
| `gsc_search_dossier` | `q, limit?` | evidence cards + paths | 否 | 搜索证据，不返回 prose |
| `gsc_propose_dossier_change` | `kind, target, value, rationale` | proposal | 是（提案） | rename/move/merge/split |

**兼容策略**：P0/P1 不加工具，只加资源 + HTTP；P3 再加 3 个只读工具 + 1 个提案工具。现有 9 工具不变；`gsc_get_cluster` 可加 `view=dossier` 参数作为轻量入口（`PROPOSED`，待确认）。工具总数变化必须同步 `docs/agents/foragents.md` 和 `AGENT_ACCESS_DESIGN.md`。

### 8.4 返回契约

```json
{
  "dossier_id": "ds_...",
  "scope": { "type": "cluster", "id": "cl_..." },
  "manifest_version": "dossier-v1",
  "source_revision": "sha256:...",
  "content": { "format": "markdown", "body": "..." },
  "evidence": [
    {
      "evidence_id": "ev_...",
      "quote": "...",
      "source": { "item_id": "item_...", "title": "...", "type": "raw.document" },
      "anchor": { "page": 3, "block": 2, "char_start": 120, "char_end": 260 }
    }
  ],
  "boundary": {
    "coverage": { "strong": [], "thin": [], "absent": [] },
    "freshness": { "last_event_at": "...", "stale": false },
    "scope": { "visible": "owner", "hidden_counts": 0 }
  },
  "next_links": [
    { "rel": "section", "href": "gsc://v1/dossier/cluster/cl_.../sections/03-decisions.md" }
  ],
  "tokens_estimate": 1234
}
```

规则：

- `content.body` 中的断言以 `[ev_...]` 行内标记；`evidence` 数组给出 id→引文/来源/锚点的映射。没有标记的断言，agent 应视为不可信。
- `boundary` 永远存在；`absent` 是「明确答不了」。
- `next_links` 是导航建议；agent 不需要自己拼 URI。
- `tokens_estimate` 用于预算；不保证精确。

### 8.5 Token 预算与分页

| 资源 | 预算 | 超限处理 |
|---|---|---|
| 根索引 | ≤ 1.5k tokens | 只保留区块摘要 + 计数 |
| 区块索引 | ≤ 2k tokens | 分页，`cursor` |
| 条目页摘要 | ≤ 800 tokens | 正文折叠，证据按需 |
| 证据引文 | ≤ 500 字符 | 截断 + 原文链接 |
| 搜索返回 | ≤ 20 条 | `cursor` + `total` |

默认分页 20；`limit` 上限 50；`cursor` 不透明。

### 8.6 版本与缓存

- `manifest_version`：卷宗 schema 版本（`dossier-v1`）。
- `source_revision`：源集合哈希；源变则变。
- `ETag` = manifest `sha256`；`If-None-Match` → 304。
- `generator_version`：构建器版本；agent 可据此判断行为变化。
- 弃用策略：v1 冻结；v2 新路径；至少 6 个月重叠；`docs/agents/foragents.md` 同步。

### 8.7 权限

- scope 可见性：owner / shared；manifest 只含可见成员。
- 未授权 → **404**，不是 403（沿用 D-092）；不泄露存在、路径、计数。
- MCP 工具标注：只读工具 `readOnlyHint: true`；`gsc_propose_dossier_change` 单独标注写/提案。
- 不提供直接写；所有写走 proposal，人类 accept。

### 8.8 Agent 导航协议（写进 foragents.md）

```text
1. 先读 gsc://v1/dossier/{scope}/{id}/index.md。
2. 按区块的一行描述选 1–2 个区块；不要一次拉全部。
3. 读区块索引，选最多 3 个条目。
4. 每个断言引用 evidence_id；boundary.absent 覆盖的问题，直接说答不了。
5. 需要改结构时，调用 gsc_propose_dossier_change；不要直接写。
6. 需要原文时，沿 evidence.source.item_id 读 gsc_get_chunk。
```

这个协议的目标不是「让 agent 更聪明」，而是**让 agent 少读、读对、知道自己不知道**。渐进披露的结论是「买的是上下文，不是智能」[L2]；协议要顺着这个结论设计。

---

## 9. V 层 — 评估

### 9.1 指标矩阵

| 层 | 指标 | 方法 | 通过线（v1 提案） |
|---|---|---|---|
| E 提取 | quote fidelity | 精确子串校验 | 100% |
| E 提取 | span validity | 锚点存在 | 100% |
| E 提取 | binding precision | 人工金标准抽检 | ≥ 0.90 |
| E 提取 | support precision | 人工/LLM judge 抽检 | ≥ 0.85 |
| E 提取 | abstention rate | 统计 `unbound` | 报告，不设线 |
| S 语义 | CQ at-least-one | 20 CQ/项目，人评 | ≥ 0.90 |
| S 语义 | CQ mean | 同上 | ≥ 0.70 |
| S 语义 | CQ full | 同上 | ≥ 0.50 |
| S 语义 | orphan rate | 构建检查 | 0 |
| C 构建 | determinism | 同输入两次构建 hash | 100% |
| C 构建 | incremental correctness | 改 1 条源，只重建相关页 | 100% |
| C 构建 | diff precision | 结构 diff 人工复核 | ≥ 0.90 |
| P 呈现 | navigation success | 5 用户 × 8 任务，≤2 步 | ≥ 90% |
| P 呈现 | comprehension | 5 用户 × 8 问题 | ≥ 80% |
| A 供给 | answer accuracy | 20 CQ × 3 agent | 对比基线 |
| A 供给 | evidence recall | 金标准证据集 | ≥ 0.80 |
| A 供给 | tokens / correct answer | 计量 | 对比基线 |
| A 供给 | tool calls / answer | 计量 | ≤ 5 |
| A 供给 | boundary correctness | 答不了的问题是否正确拒答 | ≥ 0.90 |
| 维护 | stale rate | 构建检查 | 报告 |
| 维护 | rebuild time | 计时 | 报告 |

**注意**：S 层的 0.90/0.70/0.50 是**设计目标**，不是文献数字；CQ4OE 的实测是 89.2%/54.8%/23.5% [L5]，说明「full」很难，先把 at-least-one 做上去，再谈 full。

### 9.2 金标准与标注

- **3 个 fixture**：小（10 条）、中（50 条）、大（200 条）；覆盖文档、消息、决策、事件、标签。
- **20 个 CQ/fixture**：从 §5.1 的 12 个扩展；每个 CQ 有期望答案要点和证据集。
- **证据金标准**：100 条 claim，人工标 span + support（3 档）。
- **标注协议**：2 名标注者 + 1 名裁决；Krippendorff's α ≥ 0.80；分歧进裁决记录。
- **结构金标准**：期望区块/条目集合，不要求精确路径（路径是投影）。

### 9.3 基线

| 基线 | 内容 | 用途 |
|---|---|---|
| B0 | 当前 `GSC-CONTEXT.md` 平铺 | 证明树/索引有价值 |
| B1 | 树，但无证据/边界 | 证明证据闭包有价值 |
| B2 | 树 + 证据 + 边界（本设计） | 主方案 |
| B3 | RAG over raw items（可选） | 对照「不建卷宗」 |

指标：answer accuracy、evidence recall、tokens、latency、tool calls。B3 只在 P3 之后做，不作为 MVP 阻塞。

### 9.4 摊销

- 记录 `build_tokens`、`build_time`、`query_tokens`、`query_time`。
- 交叉点 = 构建成本 / 每次查询节省；报告「多少次查询回本」。
- Librarian 的 31 次是参考点，不是承诺 [L1]；如果项目只被查询 3 次，按需装配可能更划算。
- 结论写进 `IMPLEMENTATION_STATUS.md`，不写在营销文案里。

### 9.5 回归与守门

| 测试 | 断言 |
|---|---|
| snapshot | manifest hash、文件列表、front-matter 稳定 |
| links | 每个内部链接可达 |
| evidence | 每个断言有 evidence 或 inferred |
| scope | 隐藏项不出现在 manifest/路径/计数 |
| drift | 源变更 → stale 标记 |
| incremental | 改 1 条源，未受影响页 hash 不变 |
| determinism | 同输入两次构建 hash 相同 |
| token | 根索引 ≤ 1.5k tokens |

CI 用 fixture 项目跑；任何硬门失败 → 红。

---

## 10. MVP 分期

| 阶段 | 范围 | 出口 | 依赖 | 预估 |
|---|---|---|---|---|
| **P0** | 确定性导出：6 区块、2 级树、索引页、front-matter、manifest；无 LLM、无新表 | 一个真实 cluster 导出 zip，能读、能回源 | 无 | 3–5 天 |
| **P1** | 证据单元、claim 提取（规则 + 可选 LLM）、coverage/boundary、CQ 评估 harness | 20 CQ 的 at-least-one ≥ 0.90；证据闭包 100% | P0 | 1–2 周 |
| **P2** | 结构提案 + diff + accept、增量重建、三方合并、过期检测 | 改 1 条源只重建相关页；冲突走提案 | P1 | 1–2 周 |
| **P3** | MCP resources/tools、实体页、token 预算、ETag、agent 导航协议 | 外部 agent 按协议在 ≤5 次工具调用内回答 20 CQ | P1 | 1–2 周 |
| **P4** | 多项目组合、跨项目链接、语义检索、embedding（仅评估后） | 组合视图可用 | P3 | 后置 |

**与 GOALS ⑫ 的口径关系**：P0 已包含 ⑫ 的 MVP 最小（导出按 cluster/context 组节），并多出 manifest、front-matter、索引页；多出部分是 `PROPOSED`，不改变 ⑫ 既定的验收口径，也不把 ⑫ 升级为 `DECIDED`。

### 10.1 P0 任务卡（AGENTS.md §3 七项）

1. **Purpose** — 证明「一个项目可以被读成一份卷宗」，而不是一列条目；给后续提取/提案/agent 供给一个稳定的落点。
2. **Scope** — `buildDossier(scope)` 纯函数；6 区块；2 级目录；`_index.md`；front-matter；`manifest.json`；zip 导出；无 LLM、无新表。
3. **Interacts with** — `src/lib/sync.ts`（复用 `ExportSource`/artifact 形状）· `server/agent/projection.ts`（`buildClusterProjection` 提供 four_asks/boundary）· `server/router.ts`（新端点 + v1 别名）· `src/views/collections.tsx`/`pages.tsx`（入口 + 预览）· `server/mcp/index.ts`（资源注册，P3）。
4. **Does not own** — 证据提取、LLM、提案流、MCP 工具、权限系统、PDF OCR、向量检索。
5. **User flow** — 打开 cluster → 点「生成项目卷宗」→ 预览树（6 区块）→ 下载 zip / 接受快照 → 打开 `_index.md` → 点区块 → 点条目 → 看证据表 → 回原文。
6. **Minimum implementation** — `src/lib/dossier/compile.ts` + `render.ts` + `manifest.ts`；`GET /api/v1/clusters/:id/dossier`；`GET /api/v1/clusters/:id/dossier/export?format=zip`；UI 一个按钮 + 一个预览抽屉。
7. **Test method** — fixture cluster（5 条：1 决策、1 需求、2 文档、1 事件）；断言：6 区块、深度 ≤2、每个 `_index.md` 存在、manifest 路径与文件一致、内部链接可达、隐藏项不出现、两次构建 hash 相同。

### 10.2 不做（本批）

- 向量库 / embedding / graph DB。
- 自动接受结构提案。
- 实时同步 / CRDT / 多人并发编辑。
- 细粒度 ACL（只做 scope 可见性）。
- PDF OCR 全流程（先用文本提取，标 `ocr_risk`）。
- 自定义本体编辑器。
- 跨项目组合视图（P4）。

### 10.3 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| LLM key 401/无效 | 提取/生成降级 | P0 不用 LLM；P1 规则 fallback；诚实报错 |
| 提取错误 | 证据不可信 | 证据门 + 抽检 + `quality` 标记 |
| 目录树反复改 | 用户迷失 | 固定 6 区块；多维度走索引；改名走提案 |
| Token 膨胀 | agent 读不下 | 预算 + 分页 + 摘要 |
| scope 泄露 | 安全问题 | manifest 过滤 + 404 + 守门测试 |
| 维护负担 | 卷宗腐烂 | 增量 + stale 标记 + 定时重建 |
| 过度设计 | MVP 拖延 | P0 无 LLM、无新表、无 MCP 工具 |

---

## 11. 与现有系统的接口

### 11.1 文件级改动

| 文件 | 改动 | 阶段 |
|---|---|---|
| `src/lib/sync.ts` | 保留 `buildAgentContext` 作为 B0；新增 `buildDossier` 入口 | P0 |
| `src/lib/dossier/types.ts` | 新：`EvidenceUnit`/`DossierModel`/`Manifest`/`Section`/`Page` | P0 |
| `src/lib/dossier/compile.ts` | 新：确定性树编译 | P0 |
| `src/lib/dossier/render.ts` | 新：页面模板 + 证据表 | P0 |
| `src/lib/dossier/manifest.ts` | 新：manifest + hash + 增量 | P0/P2 |
| `server/router.ts` | 新：`/api/v1/clusters/:id/dossier*` | P0 |
| `server/agent/projection.ts` | 复用 `buildClusterProjection`；不改四问口径 | P0 |
| `server/dossier/extract.ts` | 新：证据单元提取 | P1 |
| `server/dossier/propose.ts` | 新：结构 diff → proposal | P2 |
| `server/persistence/schema.ts` | 可选：`dossier_snapshots`（显式列） | P2 |
| `server/mcp/index.ts` | 新：dossier resources | P3 |
| `server/mcp/tools.ts` | 新：3 只读 + 1 提案工具 | P3 |
| `src/views/collections.tsx` / `pages.tsx` | 树预览 + diff + 接受 | P0/P2 |
| `docs/agents/foragents.md` | 导航协议 + 资源 URI + 工具清单 | P3 |
| `GOALS_2026-11-23.md` | ⑫ 引用本报告 | 本次 |
| `IMPLEMENTATION_STATUS.md` | 记录 PROPOSED + 无代码 | 本次 |

### 11.2 API 端点（P0）

```text
GET  /api/v1/clusters/:id/dossier                  → manifest + root index
GET  /api/v1/clusters/:id/dossier/sections/:slug   → section index + items
GET  /api/v1/clusters/:id/dossier/items/:itemId    → page + evidence
GET  /api/v1/clusters/:id/dossier/export?format=zip|md
```

P2 追加：

```text
POST /api/v1/clusters/:id/dossier/proposals        → 结构提案
POST /api/v1/dossier/proposals/:id/accept|reject
GET  /api/v1/clusters/:id/dossier/snapshots
```

### 11.3 MCP 资源（P3）

```text
gsc://v1/dossier/{scope_type}/{scope_id}/manifest.json
gsc://v1/dossier/{scope_type}/{scope_id}/index.md
gsc://v1/dossier/{scope_type}/{scope_id}/sections/{slug}.md
gsc://v1/dossier/{scope_type}/{scope_id}/items/{item_id}.md
gsc://v1/dossier/{scope_type}/{scope_id}/evidence/{evidence_id}.json
```

### 11.4 UI 入口

- Cluster 详情页：`生成项目卷宗` 按钮 + 树预览抽屉。
- 卷宗页：根索引 + 区块 + 条目 + 证据抽屉。
- 结构 diff：树形 diff + 逐行「为什么」+ 接受/拒绝。
- 设置：重建频率、导出路径、语言。

---

## 12. 待确认（OPEN）

| # | 问题 | 选项 | 默认（若确认） |
|---|---|---|---|
| O1 | 主分面用 `area` 还是 `lifecycle`？ | area / lifecycle | `area`；没有 area 时按 status |
| O2 | 树深度 2 还是 3？ | 2 / 3 | 2；多维度走索引 |
| O3 | 快照存文件还是表？ | 文件+指针 / 表 | 文件+指针；P2 再加表 |
| O4 | P0 是否用 LLM？ | 不用 / 用 | 不用；P1 再评估 |
| O5 | 导出目标：下载还是写仓库目录？ | 下载 / 写路径 | 下载；写路径 P2 再议 |
| O6 | 命名语言：跟随正文还是英文？ | 跟随 / 英文 | 跟随正文 |
| O7 | 证据粒度：段落还是句子？ | 段落 / 句子 | 版面用段落，claim 用句子 |
| O8 | 工具面：新工具还是扩 `gsc_get_cluster`？ | 新工具 / 扩参 | P3 新 3+1；P0 只资源 |
| O9 | 是否把 `06-gaps` 独立成区块？ | 独立 / 并入 05 | 独立；「答不了」是差异点 |
| O10 | 是否生成实体页（人/系统/术语）？ | 是 / 否 | P3 是；P0 否 |

**这些是 `OPEN`，不是 `DECIDED`。** 未确认前，实现按「默认」做也只能标 `PROPOSED`，不能写进 `DECIDED`。

---

## 13. 参考文献

> 检索日期：2026-11-29。以下链接为论文页/DOI/PDF；引用页码以实际阅读为准，未逐页核对的只标到论文级。

- **[L1]** Singh, A., Zhang, T., Lee, Y., Nair, R. S., Kumar, A., Finn, C. *Librarian Agents: Training LLMs to Curate Long-Context Workspaces that Anticipate Future Queries.* arXiv:2610.22273. https://www.alphaxiv.org/abs/2610.22273
- **[L2]** He, Y., Zhao, Y., Wang, J., Chen, H. *Is Progressive Disclosure All You Need for Long-Context Agents?* 2026. arXiv:2607.17598. https://arxiv.org/abs/2607.17598 · DOI: https://doi.org/10.18653/2026.realm-1.14
- **[L3]** Zhang, Q., Hu, C., et al. *Agentic Context Engineering: Evolving Contexts for Self-Improving Language Models.* arXiv:2510.04618. https://www.alphaxiv.org/abs/2510.04618
- **[L4]** Mei, L., Yao, J., Ge, Y., et al. *A Survey of Context Engineering for Large Language Models.* arXiv:2507.13334. https://www.alphaxiv.org/abs/2507.13334 —— 本报告用其「检索/生成 → 处理 → 管理」三分，作为卷宗增量维护的框架依据。
- **[L5]** Li, J., Wang, Z., Garijo, D., Poveda-Villalón, M. *CQ4OE: A Benchmark for Assessing LLM-Assisted Ontology Generation from Competency Questions.* arXiv:2609.26029. https://www.alphaxiv.org/abs/2609.26029
- **[L6]** Jeong, S., Jauhar, S. K., Nam, A. J., Hwang, S. J. *Follow the Entities: A Corpus Map for Agentic Search.* arXiv:2609.37226. https://www.alphaxiv.org/abs/2609.37226
- **[L7]** Liu, F., Silva, M., Calvert, P., Adiati, A., Sanders, S. *DoGBench: Can Agents Meet Expert Standards for User-Facing Documentation?* arXiv:2609.39909. https://arxiv.org/abs/2609.39909
- **[L8]** Ouyang, L., Qu, Y., Zhou, H., et al. *OmniDocBench: Benchmarking Diverse PDF Document Parsing with Comprehensive Annotations.* CVPR 2025. DOI: https://doi.org/10.1109/cvpr52734.2025.02313
- **[L9]** Zhang, Q., Wang, B., Huang, V. S.-J., et al. *Document Parsing Unveiled: Techniques, Challenges, and Prospects for Structured Information Extraction.* arXiv:2410.21169. https://doi.org/10.48550/arxiv.2410.21169
- **[L10]** Verma, B., Lüking, A., Marreddy, M., Hammerla, L. L., Mehler, A. *Towards Full-Text Scholarly Argument Mining using Entity-Anchored Claim Extraction.* arXiv:2610.40196. https://www.alphaxiv.org/abs/2610.40196
- **[L11]** Fan, X., Li, J., Guo, H., Han, Y., Zhang, Y. *Provenance Before Prose: Claim-Locked Reporting for Statistical Text Generation.* arXiv:2608.25336. https://www.alphaxiv.org/abs/2608.25336
- **[L12]** Zhu, T., White, M., Liu, X., Liu, X.-Y. *NumTrace: Auditing the Number Provenance of Financial Analyst Agents.* arXiv:2610.34887. https://www.alphaxiv.org/abs/2610.34887
- **[L13]** Suárez-Figueroa, M. C. *NeOn Methodology for Building Ontology Networks: Specification, Scheduling and Reuse.* 2010. https://doi.org/10.20868/upm.thesis.3879；ORSD 写法见 Suárez-Figueroa, M. C., Gómez-Pérez, A., Villazón-Terrazas, B. *How to Write and Use the Ontology Requirements Specification Document.* 2009. https://doi.org/10.1007/978-3-642-05151-7_16
- **[L14]** Montenegro, G., Billami, M. B., Faron, C., Gandon, F., Monnin, P. *LLM-Assisted Ontology Engineering and Construction of a French Legal Knowledge Graph.* arXiv:2607.24551. https://www.alphaxiv.org/abs/2607.24551
- **[L15]** Nasir Uddin, M., Janecek, P. *Faceted classification in web information architecture: A framework for using semantic web tools.* 2007. DOI: https://doi.org/10.1108/02640470710741340
- **[L16]** Sun, Q., Luo, Y., Zhang, W. J., Li, S., Li, J., Niu, K., Kong, X., Liu, W. *Docs2KG: A Human-LLM Collaborative Approach to Unified Knowledge Graph Construction from Heterogeneous Documents.* 2025. DOI: https://doi.org/10.1145/3701716.3715309
- **[L17]** Fu, W.-T., Pirolli, P. *SNIF-ACT: A Cognitive Model of User Navigation on the World Wide Web.* 2007. DOI: https://doi.org/10.1080/07370020701638806；亦见 *Rational Analyses of Information Foraging on the Web.* https://doi.org/10.1207/s15516709cog0000_20
- **[L18]** Shneiderman, B. *The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations.* 1996. DOI: https://doi.org/10.1109/vl.1996.545307
- **[L19]** Singh, A., Ehtesham, A., Kumar, S., Khoei, T. T. *A Survey of the Model Context Protocol (MCP): Standardizing Context to Enhance Large Language Models (LLMs).* 2025. https://doi.org/10.20944/preprints202504.0245.v1

**引用说明**：本报告的直接引文均来自实际阅读的论文全文或摘要；标注为「报告/推断」的句子是本设计的综合，不是论文原话。CQ4OE 的覆盖率、Librarian 的 33pp/179K/31 次、DoGBench 的 47.3/失败率均来自论文原文或摘要；其他数字若未逐页核对，按论文级引用处理。

**2026-12-01 复核**：逐条回原文核对关键数字与引文——Librarian 构建成本 178,926 tokens、交叉点 31 questions/corpus（paired-bootstrap 18–54）、33pp 增益；CQ4OE 89.2% at-least-one / 54.8% mean / 23.5% full；DoGBench 最高 47.3/100、失败率 45.5%/36.6%/32.5%、33.1% 用「看似合理的假设」补缺；L2 的「second, deeper routing level never helps…one level is enough」为摘要原句。均一致。

---

## 14. 手递手报告（AGENTS.md §6）

### Completed

- 完成 `project generator pipeline design.md`：五层管线（E/S/C/P/A）+ 评估层；文献基础 19 条；对象模型、五条不变量、CQ 表、最小本体、分面策略、目录算法、页面模板、manifest、提案门、呈现规则、MCP 契约、指标矩阵、MVP 分期、P0 任务卡、开放问题。
- 在 `GOALS_2026-11-23.md` ⑫ 增加本报告引用，并在进度记录加一条。
- 在 `IMPLEMENTATION_STATUS.md` 记录本报告状态（PROPOSED，无代码）。
- 在 `DECISION_LOG.md` 增加 D-120（PROPOSED，设计方向），不改变任何已 `DECIDED` 的决策。

### Modified Files

- `project generator pipeline design.md`（新增）
- `GOALS_2026-11-23.md`（⑫ 行引用 + 进度记录）
- `IMPLEMENTATION_STATUS.md`（状态记录）
- `DECISION_LOG.md`（D-120，PROPOSED）
- `DOCS_MAP.md`（文档地图登记）

### Design Decisions

1. **卷宗是投影，不是存储**：不新增系统记录表；P0 只产出文件工件 + manifest。
2. **证据优先于 prose**：证据单元是原子；生成页只做受控渲染；每条断言带 `evidence_id` 或 `inferred`。
3. **CQ 驱动结构**：6 个区块来自 12 个能力问题；没有 CQ 的区块删掉。
4. **一棵树 + 多索引**：主分面 `area` 决定树；type/status/owner/time 做索引视图；深度 ≤2。
5. **一级渐进披露**：root → section → item；不再加子区块索引；依据 [L2]。
6. **结构是提案**：机器生成树/命名/合并必须人 accept；已接受快照不可变。
7. **manifest 是 agent 契约**：路径↔item_id↔hash↔evidence；ETag/版本/分页。
8. **边界是载荷的一部分**：每个返回带 coverage/freshness/scope；答不了要说答不了。
9. **P0 不用 LLM**：先证明确定性导出；LLM 只在 P1 做 claim 提取，且可降级。
10. **不引入向量库/graph DB**：MVP 用词面 + alias + 共现；embedding 后置评估。

### Assumptions

- 项目的主要载体是 Cluster（`kind=project`）或 Context；两者都能作为 scope。
- 现有 `buildClusterProjection` 的 `four_asks` + `boundary` 足以支撑 P0 的语义骨架；P1 再补证据单元。
- 用户能接受「6 个固定区块」而不是自定义目录；自定义通过索引/提案后置。
- 外部 agent 愿意先读索引再下钻，而不是一次拉全量；协议会写进 foragents。
- P0 的导出格式以 Markdown + JSON manifest 为主；zip 只是打包。

### Known Issues

- 本报告未实现任何代码；所有阶段、指标、通过线都是 `PROPOSED`。
- 文献检索以 alphaXiv/OpenAlex 为主，未做系统性综述（PRISMA）；19 条是设计相关抽样，不是领域全量。
- CQ4OE/DoGBench 的证据来自论文全文/摘要；未对每个数字做独立复现。
- 现有 `GSC-CONTEXT.md` 的 `buildAgentContext` 没有证据锚点；P0 只能复用其 artifact 形状，不能复用其语义。
- LLM key 401 的环境问题仍未解决（见 `VISION_MVP_AUDIT.md`）；P1 的 LLM 提取可能降级。
- `DOCS_MAP.md` 已有多处过期标注；本次只登记新文档，不清理历史债。

### Next Steps

1. 创始人确认 §12 的 O1–O10；至少确认 O1（主分面）、O2（深度）、O4（P0 是否用 LLM）。
2. 确认后，按 P0 任务卡开 `src/lib/dossier/*` + `GET /api/v1/clusters/:id/dossier`。
3. 用 3 个 fixture 项目跑 P0 验收（6 区块、深度、manifest、链接、scope、determinism）。
4. P1 再引入证据单元与 CQ 评估 harness；不要跳过 P0 直接做 LLM 生成。

### Verification

- 文献：19 条来源已检索并阅读摘要/全文；直接引文来自实际阅读的文本（Librarian 全文、CQ4OE 全文、Progressive Disclosure 摘要、DoGBench 摘要、Docs2KG 摘要、Claim-Locked 摘要、NumTrace 摘要、CorpusMap 摘要、ACE 摘要、分面分类摘要、信息觅食摘要、Shneiderman 摘要、MCP 综述摘要）。
- 代码：核对了 `src/lib/sync.ts:108`（`buildAgentContext`）、`server/agent/projection.ts:32`（`buildClusterProjection`）、`server/router.ts:1897`（v1 别名）、`server/mcp/tools.ts`（9 工具）、`server/mcp/index.ts`（resources）。
- 测试：**未运行**（本报告是设计文档，无代码改动）；P0 的测试方法已写在任务卡第 7 项。
- 文档：`GOALS_2026-11-23.md`、`IMPLEMENTATION_STATUS.md`、`DECISION_LOG.md`、`DOCS_MAP.md` 已同步。
