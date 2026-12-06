# GSC 总计划 — Master Plan

> Status: `PROPOSED` · 2026-12-05
>
> 这是 GSC 研发地图的总计划入口，不是已批准的执行计划。阶段、范围和优先级需要逐项确认；
> 未确认前不按 `DECIDED` 执行。总览与领域索引见 [README.md](README.md)；现状以 2026-12-04
> 的代码/文档快照为准，细节见 [08-current-state.md](08-current-state.md)。
>
> 本文的「布局图」指系统、信息、流程、权限、状态和路线布局，不是 UI 线框图。
> 需要 UI 线框时另开文档，避免把产品界面和系统架构混在一起。

## 0. 任务卡

1. **Purpose** — 用一份文件回答「GSC 的研发全貌是什么、先后顺序是什么、每个部分怎么布局」。
2. **Scope** — 13 个领域、6 个阶段、5 个研究问题、产品模块、权限/演化/评估布局。
3. **Interacts with** — `docs/rd-map/README.md`、`01`–`08`、`IMPLEMENTATION_STATUS.md`、
   `DECISION_LOG.md`。
4. **Does not own** — 不替代各领域详述，不替代七要素任务卡，不替代代码与测试，不承诺日期。
5. **User flow** — 先看总览图 → 再看领域/依赖 → 再看阶段/决策门 → 进入分册。
6. **Minimum implementation** — 一份可读的总计划 + 关键布局图 + 索引。
7. **Test method** — 相对链接 0 断链；图中节点与 13 领域/6 阶段一致；状态标签只用
   `DECIDED` / `PROPOSED` / `OPEN` / `DEFERRED`。

## 1. 文档与阅读布局

### 图 0 — `docs/rd-map/` 文件布局

```text
docs/rd-map/
├── 00-master-plan.md              ← 本文件：总计划 + 布局图
├── README.md                      ← 地图总览与索引
├── 01-information-foundation.md   ← 01–03 信息基础设施
├── 02-context-engineering.md      ← 04–06 上下文工程
├── 03-agent-integration.md        ← 07–08 Agent 接入
├── 04-governance-evolution.md     ← 09–10 治理与演化
├── 05-research-validation.md      ← 11–13 长期研究
├── 06-product-workstreams.md      ← 当前产品工作
├── 07-priorities-and-dependencies.md
└── 08-current-state.md            ← 2026-12-04 现状快照
```

### 图 1 — 阅读路径

```mermaid
flowchart LR
  M["00 总计划"] --> R["README 索引"]
  R --> I["01–03 信息基础"]
  R --> C["04–06 上下文工程"]
  R --> A["07–08 Agent 接入"]
  R --> G["09–10 治理演化"]
  R --> S["11–13 长期研究"]
  I --> P["06 产品工作"]
  C --> P
  A --> P
  G --> P
  S --> P
  P --> N["07 优先级与依赖"]
  N --> CS["08 现状对照"]
```

**读法**：先用本文件建立全局，再按 `README` 进入分册；不要从单个领域开始，否则容易把
「研发地图」误读成「并行任务清单」。

## 2. 一页总览

### 图 2 — GSC 全景布局

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         外部 Agent / 人                              │
│   Codex    Claude Code    Cursor    Pi    Custom    Web UI           │
└───────────────────┬──────────────────────────────┬───────────────────┘
                    │ MCP / API / SDK / CLI        │
┌───────────────────▼──────────────────────────────▼───────────────────┐
│                      Agent Integration Layer                         │
│   Discover · Read · Search · Propose · Reference · Freshness         │
└───────────────────┬──────────────────────────────┬───────────────────┘
                    │                              │
┌───────────────────▼──────────────────┐  ┌────────▼───────────────────┐
│        Context Engineering           │  │    Governance & Evolution  │
│  Organization · Assembly             │  │  Identity · Permission     │
│  Retrieval · Boundary · Freshness    │  │  Version · Conflict        │
└───────────────────┬──────────────────┘  └────────┬───────────────────┘
                    │                              │
┌───────────────────▼──────────────────────────────▼───────────────────┐
│                     Information Foundation                           │
│  Raw · Chunk · Object · Relation · Cluster · Context · Meta Tag      │
│  Source · Snapshot · Event · Proposal · Provenance                   │
└──────────────────────────────────────────────────────────────────────┘

横切：Context Evaluation（质量/遗漏/时效/引用/成本）
边界：GSC ≠ WAM    GSC ≠ RAG    GSC ≠ Agent
```

**一句话**：下层是事实与来源，中层是 Context，上层是 Agent；治理、演化和评估横切所有层。

### 图 3 — 主线布局

```text
Information ──► Structure ──► Context ──► Retrieval ──► Agent ──► Evolution ──► Shared
   保留来源       身份/类型      成员/边界      找到/解释      持续使用      可靠变化      多 Agent
```

| 阶段 | 一句话 | 关键问题 |
|---|---|---|
| Information | 保留原始信息与来源 | 信息以什么形式存在？ |
| Structure | 给信息身份、类型、关系和标签 | 如何让信息可寻址、可理解？ |
| Context | 围绕 Subject / Scope / Purpose 组织信息 | 哪些信息属于同一个 Context？ |
| Retrieval | 为具体任务找到正确的信息 | Agent 如何找到、并知道自己找到了什么？ |
| Agent Integration | 让外部 Agent 持续使用 GSC | 如何让 GSC 成为 Context Foundation？ |
| Evolution | 让 Context 随认知、项目和环境变化 | 新信息与旧信息冲突时怎么办？ |
| Shared Intelligence | 人和多个 Agent 围绕同一份 Context 协作 | 不同 Agent 如何共享同一份 Context？ |

### 图 4 — 五层 × 13 领域

```text
┌──────────────────┬──────────────────┬──────────────────┬──────────────────┬──────────────────┐
│ 信息基础设施     │ 上下文工程       │ Agent 接入       │ 治理与演化       │ 长期研究         │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ 01 信息建模      │ 04 上下文组织    │ 07 接入层        │ 09 上下文治理    │ 11 上下文评估    │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ 02 数据管理      │ 05 构建与组装    │ 08 端侧运行时    │ 10 上下文演化    │ 12 共享上下文    │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ 03 信息采集      │ 06 上下文检索    │                  │                  │ 13 机器认知      │
└──────────────────┴──────────────────┴──────────────────┴──────────────────┴──────────────────┘
```

### 图 5 — 领域依赖布局

```mermaid
flowchart TB
  D01["01 信息建模"] --> D02["02 数据管理"]
  D01 --> D04["04 上下文组织"]
  D02 --> D03["03 信息采集"]
  D03 --> D04
  D04 --> D05["05 上下文构建与组装"]
  D04 --> D06["06 上下文检索"]
  D05 --> D11["11 上下文评估"]
  D06 --> D11
  D05 --> D07["07 Agent 接入"]
  D06 --> D07
  D07 --> D08["08 端侧运行时"]
  D07 --> D09["09 上下文治理"]
  D09 --> D10["10 上下文演化"]
  D07 --> D12["12 共享上下文"]
  D09 --> D12
  D10 --> D12
  D12 --> D13["13 机器认知基础设施"]
  D11 -.-> D05
  D11 -.-> D06
```

**注意**：这是依赖关系，不是排期。`05` 与 `06` 可以并行，`11` 应该从 Phase 02 就开始，
`07/08` 可以在 Phase 02 期间做接入原型，但正式验收要等 Context 质量有基线。

## 3. 信息基础设施布局

### 图 6 — 信息对象布局

```text
┌────────────┐       ┌────────────┐       ┌────────────┐       ┌──────────────────┐
│   Source   │──1:n─►│    Raw     │──1:n─►│   Chunk    │──1:n─►│ Structured Object│
│ 来源/快照  │       │ 原文/来源  │       │ 最小单元   │       │ 类型化属性       │
└────────────┘       └─────┬──────┘       └─────┬──────┘       └────────┬─────────┘
                           │                    │                       │
                           └──────────┬─────────┴───────────┬───────────┘
                                      ▼                     ▼
                               ┌────────────┐        ┌────────────┐
                               │  Relation  │        │   Event    │
                               │ 类型化边   │        │ 追加式记录 │
                               └────────────┘        └────────────┘

┌────────────┐       ┌────────────┐       ┌────────────┐
│  Cluster   │──n:n─►│    Item    │◄─n:n──│  Context   │
│ 主题/项目  │       │ raw/object │       │ 目的性视图 │
└────────────┘       └─────┬──────┘       └────────────┘
                           │
                    ┌──────┴──────┐
                    ▼             ▼
             ┌────────────┐ ┌────────────┐
             │  Meta Tag  │ │  Proposal  │
             │ 语义标签   │ │ 待人工裁决 │
             └────────────┘ └────────────┘
```

实现上 Raw / Chunk / Object 都落在 `items` + `item_content`，用 `type` 区分；图中是概念关系，
不是「每类一张表」。Context / Cluster 的成员关系是显式 `item_id` 关联，不靠隐式标签匹配。

### 图 7 — 存储布局

```text
┌──────────────────────────────────────────────────────────────┐
│ 关系型：items / relations / clusters / contexts / tags       │
│         proposals / sources / events / shares / users        │
├──────────────────────────────────────────────────────────────┤
│ 原文：item_content / source_snapshots                        │
├──────────────────────────────────────────────────────────────┤
│ 文件：assets / object storage（当前本地文件，未来内容寻址层）│
├──────────────────────────────────────────────────────────────┤
│ 控制：schema_migrations / idempotency_keys / oauth_tokens    │
└──────────────────────────────────────────────────────────────┘
```

**原则**：结构化元数据进关系表，原文逐字保留，事件追加不覆盖；不把系统塞进一个 JSONB。

### 图 8 — 采集到确认的流水线

```mermaid
flowchart LR
  A["Capture<br/>text / file / URL / sync / agent"] --> B["Normalize<br/>source_ref + content_hash"]
  B --> C["Store raw<br/>item_content + source snapshot"]
  C --> D["Chunk<br/>rule / semantic"]
  D --> E["Propose<br/>name / classify / cluster"]
  E --> F{"Human review"}
  F -- accept --> G["Confirmed item<br/>membership / tags"]
  F -- reject --> H["Rejected proposal"]
  G --> I["Projection / search / export"]
  H --> I
```

**铁律**：机器只提议，人确认后才成为事实；原文永不被结构化结果覆盖。

## 4. 上下文工程布局

### 图 9 — Context Contract 布局

```text
┌──────────────────────────────────────────────────────────────┐
│ Context Contract                                             │
├──────────────────────────────────────────────────────────────┤
│ Subject      这个 Context 关于什么？                         │
│ Scope        包含什么 / 不包含什么？                         │
│ Purpose      为哪类任务服务？                                │
│ Owner        谁负责维护？                                    │
│ Members      哪些对象 / Cluster 在里面？                     │
│ Boundary     哪些信息明确缺失？                              │
│ Freshness    最后更新 / 过期策略                             │
│ Access       谁可以读 / 写 / 共享？                          │
│ Relations    与哪些 Context 相关 / 派生 / 替代？             │
└──────────────────────────────────────────────────────────────┘
```

**判断标准**：一个 Context 必须能回答「为什么这些成员在这里」和「还缺什么」。

### 图 10 — Context Assembly 管线布局

```mermaid
flowchart LR
  R["Request<br/>task + agent + user"] --> I["Intent<br/>type / goal / constraints"]
  I --> C["Candidates<br/>search + relations + members"]
  C --> F["Filter<br/>access / freshness / type / conflict"]
  F --> K["Rank<br/>relevance / authority / freshness / preference"]
  K --> P["Compress<br/>summary / layers / citations"]
  P --> G["Package<br/>Context Pack"]
  G --> D["Deliver<br/>MCP / API / local pack"]
  G -.-> B["Boundary<br/>missing / stale / conflict"]
  B -.-> D
```

**第一版只要求**：每个选中条目有 `reason`；高相关排除项有 `why_not`；输出带 `boundary`；
输出带 `ref` 供变更检测。

### 图 11 — Context Pack 内部布局

```text
Context Pack
┌──────────────────────────────────────────────────────────────┐
│ ref / as_of / task / agent / scope                           │
├──────────────────────────────────────────────────────────────┤
│ 1. Summary       一段话说明这份 Context 是什么               │
│ 2. Members       条目 / Cluster / Context                    │
│ 3. Evidence      原文引用 / 来源 / locator                   │
│ 4. Relations     成员之间的关系                              │
│ 5. Boundary      缺什么 / 可能过时 / 冲突                    │
│ 6. Why           为什么选它 / 为什么排除它                   │
│ 7. Next reads    建议继续读的 3 条                           │
└──────────────────────────────────────────────────────────────┘
```

### 图 12 — 检索演进布局

```mermaid
flowchart LR
  S["Substring<br/>current baseline"] --> B["Baseline<br/>20 queries + golden"]
  B --> F["PostgreSQL FTS"]
  F --> H["Hybrid<br/>FTS + metadata + relations"]
  H --> V{"FTS still insufficient?"}
  V -- yes --> E["Evaluate semantic / vector"]
  V -- no --> X["Stop; keep simpler stack"]
```

**顺序不能反**：先有评估集和基线，再决定是否引入 FTS / 混合 / 向量；否则无法证明收益。

## 5. Agent 接入布局

### 图 13 — Agent 接入架构

```mermaid
flowchart TB
  subgraph Hosts [Agent Hosts]
    CX["Codex"]
    CC["Claude Code"]
    CU["Cursor"]
    PI["Pi / Custom"]
  end

  subgraph Access [Access Layer]
    MCP["MCP<br/>stdio / HTTP"]
    API["REST API v1"]
    SDK["SDK"]
    CLI["CLI"]
  end

  subgraph Core [GSC Core]
    CTX["Context Interface"]
    PROP["Proposal"]
    ID["Identity / Authz"]
  end

  CX --> MCP
  CC --> MCP
  CU --> MCP
  PI --> MCP
  MCP --> CTX
  API --> CTX
  SDK --> API
  CLI --> API
  CTX --> PROP
  CTX --> ID
```

**区分**：MCP 是接入协议，不是完整接入体系；API 是稳定契约，SDK 是开发者接口，
CLI 是本地入口；四者不能互相替代。

### 图 14 — Agent 会话时序

```mermaid
sequenceDiagram
  participant A as Agent
  participant M as MCP
  participant G as GSC
  participant H as Human

  A->>M: discover / list clusters
  M->>G: GET /api/v1/clusters
  G-->>M: index + boundary
  M-->>A: candidates
  A->>M: read cluster profile
  M->>G: GET /clusters/{id}/profile
  G-->>M: projection + members + ref
  M-->>A: context pack
  A->>M: propose change
  M->>G: POST /proposals
  G-->>H: pending proposal
  H-->>G: accept / reject
  G-->>M: changes since ref
  M-->>A: updated context pack
```

### 图 15 — 本地 / 远程边界

```text
┌──────────────────────────────────┐         ┌──────────────────────────────────┐
│ Local project                    │         │ GSC server                       │
│                                  │         │                                  │
│ .gsc/project.json  ──────────────┼────────►│ clusters / contexts              │
│ .gsc/context.md    ◄─────────────┼─────────│ projection / boundary / ref      │
│ credentials        ──────────────┼────────►│ PAT / CHORD                      │
│ cache (future)     ◄─────────────┼─────────│ ETag / snapshot                  │
│                                  │         │                                  │
│ 不做：实体库 / 向量库 / daemon   │         │ 唯一事实源                       │
└──────────────────────────────────┘         └──────────────────────────────────┘
```

**边界**：本地只放绑定、上下文包、凭据和只读缓存；不做第二套记忆库，不复制服务端索引。

## 6. 治理与演化布局

### 图 16 — 权限布局

```text
                  read    write    share    adjudicate
Owner              ✓       ✓        ✓         ✓
View share         ✓       -        -         -
Edit share         ✓       ✓        -         -
Manage share       ✓       ✓        ✓         ✓
Agent read         ✓       -        -         -
Agent rw           ✓    propose     -         -
```

**说明**：这是目标权限矩阵，不是当前实现。`write` 指内容写入；所有机器写入都走
proposal，不存在 Agent 直写旁路。目标上 `share` / `adjudicate` 对 owner / manage 开放；
当前代码只有 owner 能管理 shares，提案裁决的 cluster 级权限仍未收口（见
`KNOWN_ISSUES.md`）。

### 图 17 — 变更状态机

```mermaid
stateDiagram-v2
  state "草案" as Draft
  state "活跃" as Active
  state "被替代" as Superseded
  state "已过时" as Outdated
  state "已归档" as Archived
  state "已删除" as Deleted
  state "冲突待裁决" as Conflict

  [*] --> Draft
  Draft --> Active: 确认
  Active --> Superseded: 新决策替代
  Active --> Outdated: 时效规则
  Active --> Archived: 归档
  Active --> Deleted: 软删除
  Deleted --> Active: 恢复
  Active --> Conflict: 冲突证据
  Conflict --> Active: 人工裁决
  Conflict --> Superseded: 替代
  Superseded --> Archived
  Outdated --> Archived
  Archived --> [*]
```

**要求**：历史可重建；冲突不静默合并；旧信息仍可寻址；Agent 不能通过「更新」绕过提案制。

## 7. 共享与研究布局

### 图 18 — 多 Agent 共享

```mermaid
flowchart LR
  A["Agent A<br/>model / host"] -->|read| C["Shared Cluster / Context"]
  B["Agent B<br/>model / host"] -->|read| C
  A -->|propose| P["Proposal queue"]
  B -->|propose| P
  P --> H{"Human adjudication"}
  H -->|accept| C
  H -->|reject| R["Rejected / archived proposal"]
  C -->|watch changes| A
  C -->|watch changes| B
```

**实验**：两个不同 Agent 围绕同一 Cluster 工作，记录重复读取、冲突提案、越权次数和交接时间。

### 图 19 — 评估矩阵

```text
                     No Context   Naive Retrieval   Assembled Context   Assembled + Boundary
Task 1 写方案             ✓              ✓                  ✓                    ✓
Task 2 做取舍             ✓              ✓                  ✓                    ✓
Task 3 查来源             ✓              ✓                  ✓                    ✓
Task 4 发现冲突           ✓              ✓                  ✓                    ✓
Task 5 交接               ✓              ✓                  ✓                    ✓

指标：任务质量 / 关键遗漏 / 错误决策 / token / 引用准确率 / 人工裁决耗时
```

**目标**：证明「组装 Context」相对「朴素检索」提升了什么、代价是什么，而不是只证明「能检索到」。

**第一版**：先跑前三列（No Context / Naive Retrieval / Assembled Context）；第四列
（Assembled + Boundary）作为增量条件，单独验证 boundary 的价值。

## 8. 执行布局

### 图 20 — Phase 01–06 路线图

```mermaid
gantt
  title GSC 研发阶段（建议顺序，不是日期承诺）
  dateFormat YYYY-MM-DD
  axisFormat %m-%d
  section Phase 01
  信息基础设施 :p1, 2026-12-08, 21d
  section Phase 02
  上下文引擎 :p2, after p1, 28d
  section Phase 03
  Agent 接入 :p3, after p2, 21d
  section Phase 04
  治理与演化 :p4, after p3, 21d
  section Phase 05
  共享上下文 :p5, after p4, 21d
  section Phase 06
  机器认知 :p6, after p5, 30d
```

**注意**：图中的日期只用于展示顺序，不是承诺；每阶段开始前仍需任务卡和确认。

### 图 21 — 决策门

```mermaid
flowchart LR
  P1["Phase 01<br/>信息基础"] --> G1{"G1<br/>对象稳定？<br/>采集幂等？"}
  G1 -- yes --> P2["Phase 02<br/>上下文引擎"]
  G1 -- no --> P1
  P2 --> G2{"G2<br/>Context Pack v0？<br/>评估基线？"}
  G2 -- yes --> P3["Phase 03<br/>Agent 接入"]
  G2 -- no --> P2
  P3 --> G3{"G3<br/>3 个宿主？<br/>只走 proposal？"}
  G3 -- yes --> P4["Phase 04<br/>治理与演化"]
  G3 -- no --> P3
  P4 --> G4{"G4<br/>权限矩阵？<br/>变更语义？"}
  G4 -- yes --> P5["Phase 05<br/>共享上下文"]
  G4 -- no --> P4
  P5 --> G5{"G5<br/>共享实验？<br/>明确非目标？"}
  G5 -- yes --> P6["Phase 06<br/>机器认知"]
  G5 -- no --> P5
```

### 图 22 — 产品模块映射

```mermaid
flowchart TB
  subgraph Input [输入]
    LU["Light Up 2.0"]
    SY["Sync"]
    DE["Detector"]
  end

  subgraph Organize [组织]
    CL["Cluster"]
    MT["Meta Tag"]
    CX["Context"]
  end

  subgraph Serve [服务]
    API["API v1"]
    MCP["MCP"]
    CLI["CLI / SDK"]
    AG["Agent Integration"]
  end

  subgraph Govern [治理]
    SH["Shared Clusters"]
    PR["Proposal"]
    EV["Events / Version"]
  end

  LU --> CL
  SY --> LU
  DE --> PR
  CL --> CX
  MT --> CX
  CX --> API
  API --> MCP
  API --> CLI
  MCP --> AG
  CX --> SH
  PR --> EV
```

### 图 23 — 当前状态热力图

```text
领域                         状态
01 信息建模                  ████████░░  部分落地
02 数据管理                  ████████░░  部分落地
03 信息采集                  ████████░░  部分落地
04 上下文组织                ████████░░  部分落地
05 上下文构建                ███░░░░░░░  早期
06 上下文检索                ██████░░░░  部分落地（关键词基线）
07 Agent 接入                ████████░░  部分落地
08 端侧运行时                ███░░░░░░░  早期
09 上下文治理                ████████░░  部分落地
10 上下文演化                ████████░░  部分落地
11 上下文评估                █░░░░░░░░░  未开始（有评估底座）
12 共享上下文                ███░░░░░░░  早期
13 机器认知                  ░░░░░░░░░░  未开始（概念方向）
```

**说明**：这是「诚实定位」，不是进度证明。升级状态必须有代码/测试/真链证据。

### 图 24 — 研究 / 工程双轨

```mermaid
flowchart LR
  subgraph E [工程轨]
    E1["Light Up / Cluster / Tag"] --> E2["Sync / API / MCP / CLI"] --> E3["Governance / Evolution"]
  end

  subgraph R [研究轨]
    R1["Context Assembly"] --> R2["Retrieval beyond keyword"] --> R3["Context Evaluation"] --> R4["Multi-Agent / Cognitive"]
  end

  E1 -.-> R1
  E2 -.-> R2
  E3 -.-> R4
  R2 -.-> E2
  R3 -.-> E3
```

**原则**：工程项按任务卡和纵向切片推进；研究项先写问题、基线和实验设计，不直接写产品代码。

### 图 25 — 最近六个动作

```mermaid
flowchart LR
  S1["01 模型不变量"] --> S2["02 保留矩阵"] --> S3["03 Ingestion Envelope"] --> S4["04 Context Contract"] --> S5["06 检索基线"] --> S6["11 评估 Harness v0"]
```

**顺序理由**：先把信息对象和采集稳定，再定义 Context 契约和检索基线，同时启动评估底座；
不要先上向量库或 Agent 工具增殖。

## 9. 边界与非目标

1. **GSC ≠ WAM**：GSC 必须能独立运行；WAM 只是未来可以使用 GSC 的 Agent Framework 之一。
2. **GSC ≠ RAG**：检索只是其中一个环节；核心是持久化、组织、构建、治理和共享 Context。
3. **GSC ≠ Agent**：GSC 提供 Context Infrastructure，不替 Agent 决定如何推理、规划和行动。
4. **Global 不是无限制访问**：权限可以分阶段实现，但数据模型不能暗示「所有人可见」。
5. **当前不做**：向量数据库、图数据库、队列、微服务、自主抽取/验证/合并、完整多 Agent
   协作协议、企业级权限/组织/审批流、本地第二套记忆库。

## 10. 总计划验收标准

- 13 个领域都能在五层布局中找到位置，且依赖关系没有循环矛盾。
- 6 个阶段都有退出信号和决策门，不是「做完再说」。
- 每个领域都能落到一个产品模块或研究问题。
- 三条边界在架构图、权限图和产品叙事中一致。
- 现状图与 `08-current-state.md` 一致；升级状态有证据。
- 任何新工作开始前，有七要素任务卡。

## 11. 下一步

1. 确认 Phase 01 的范围和退出信号。
2. 为领域 01、02、03 分别写七要素任务卡。
3. 定义 Context Contract，并在一个真实 Context 上落地。
4. 建立 20 条查询的检索基线，再决定是否引入 FTS。
5. 设计 Context Evaluation 的任务集、指标和「无 Context / 朴素检索 / 组装 Context」三条件实验。
