# CONTEXT_ASSEMBLY_DESIGN.md — 领域 05 第一纵向切片（规则版）

Status: `ACCEPTED` — 2026-12-05；评审通过 2026-12-10（D-147，交付面=函数+MCP 工具）。

来源：`docs/rd-map/02-context-engineering.md` §05。边界参照 `CONTEXT_VIEWS.md`、
`AGENT_ACCESS_DESIGN.md`、`DESIGN_BOUNDARIES.md`。

## 0. 一句话

GSC 的 Context Assembly 不是「检索结果列表」，而是**为任务选择、排除、分层、压缩，
并声明边界**的可解释产物。第一版用规则实现：每个成员有 `reason`，每个高相关落选有
`why_not`，输出带 `boundary` 与 `ref`。

## 1. 任务卡（七要素）

### 1.1 Purpose

解决一个具体问题：Agent 现在能拿到「某个 Cluster / Context 的静态投影」或「子串检索
结果」，但拿不到「为当前任务组装、每个选择可解释、缺失有声明」的 Context。

第一片要证明的不是「组装一定比检索好」，而是：

1. 同一任务可以稳定地产生同一份 Context Pack；
2. 每个被选中的条目都能说出为什么；
3. 每个高相关落选都能说出为什么不；
4. Agent 能读到「这份 Context 缺什么」，而不是误以为完整。

### 1.2 Scope

规则版、只读、可复现的组装管线：

```text
request
  → intent（任务类型、关键词、约束）
  → candidates（检索 + 显式成员 + 一跳关系 + 标签）
  → filter（可见性、类型、状态、去重、冲突标记）
  → rank（关键词、成员亲和、新鲜度、关系支持、溯源完整度）
  → compress（摘要 / 证据 / 原文三层，按字符预算截断）
  → package（members + excluded + boundary + conflicts + ref）
  → deliver（第一片只到库内函数与测试）
```

包含：

- `AssemblyRequest` 与 `ContextPack` 的 TypeScript 契约；
- 七段管线的规则与失败模式；
- `reason` / `why_not` 的封闭词表；
- 三个 fixture 与可自动断言的不变量；
- 与领域 11 评估的接缝（只定义接口，不实现评估）。

### 1.3 Interacts with

| 对象 | 用途 |
|---|---|
| `server/repo/search.ts` | 候选来源：现有子串检索 |
| `server/repo/items.ts` | 条目读取、类型、状态、`updated_at` |
| `server/repo/relations.ts` | 一跳关系扩展、`supports` / `challenges` 冲突标记 |
| `server/repo/clusters.ts` | Cluster 成员与标题 |
| `server/repo/contexts.ts` | Context View 成员与 subject/scope/purpose |
| `server/repo/tags.ts` | 标签值与标签定义（第一片可只读、可关闭） |
| `server/agent/projection.ts` | 复用 boundary 的 coverage / freshness / scope 口径 |
| `server/agent/export.ts` | 复用「来源标注」「CQ 答案」自检口径 |
| `server/agent/detector.ts` | 中文 bigram 切分的参考实现（不直接依赖） |
| `server/agent/assembly.ts` | **拟新增**：纯函数 `assembleContext(db, request)` |
| `server/agent/assembly.test.ts` | **拟新增**：fixture 与不变量测试 |

### 1.4 Does not own

- **权限模型**（领域 09）：不新增 ACL、不判定 share 角色；可见性由调用层传入。
- **检索算法与索引**（领域 06）：不做 FTS、向量、混合检索；只消费现有候选。
- **Context 成员治理**（领域 04）：不自动增删 `context_members` / `cluster_members`。
- **评估体系**（领域 11）：不建任务集、不跑三条件对照、不宣称质量提升。
- **LLM 推理与 Agent 运行时**（WAM / 外部 provider）：不调用模型。
- **持久化**：不新增表、不写 `items` / `relations` / `events` / `proposals`、不做缓存表。

第一片明确不做：向量库、图数据库、队列、微服务、自动抽取、自动裁决。

### 1.5 User flow

1. 调用方给出任务：`task` 文本，可选 `cluster_id` / `context_id`，可选预算。
2. 组装器返回 `ContextPack`。
3. 调用方先读 `intent` 与 `boundary`：这份 Context 覆盖什么、缺什么、可能过时什么。
4. 再按 `summary → evidence → source` 三层读 members；每个成员带 `reason` 与 `ref`。
5. 高相关落选在 `excluded` 里，带 `why_not`；冲突在 `conflicts` 里，不自动裁决。
6. `ref` 用于变更检测：同一任务重建时，`ref` 变化说明成员、内容或边界变了。

人类侧第一片通过测试输出查看同一份结构；交付面（MCP / HTTP / CLI）在评审后决定。

### 1.6 Minimum implementation

一个纯函数：

```ts
assembleContext(db: Database, request: AssemblyRequest): Promise<ContextPack>
```

约束：

- 不落库、不缓存、不发网络请求、不调用 LLM；
- `now` 可注入，保证测试可复现；
- 同输入、同数据库快照、同 `now` → 同 `ref` 与同顺序；
- 第一片只做 `chars` 预算，不做 token 精确计数；
- 第一片只做单用户本地可见性：`visible_ids` 可选，缺省表示全可见；不复制领域 09 的 ACL。

### 1.7 Test method

```bash
npm test -- server/agent/assembly.test.ts
npm run check
```

测试用内存 PGlite（与 `server/views-projections.test.ts` 同法）灌入三个 fixture，
断言见 §6.2。测试失败必须能指出是「选择、排除、边界、预算、确定性、只读」中的哪一类，
不允许只断言「返回非空」。

## 2. 现状与差距

| 能力 | 现状 | 证据 |
|---|---|---|
| 静态投影 | Cluster / Context 有四问 + boundary | `server/agent/projection.ts` |
| 项目 brief | 从材料起草项目定义（提案） | `server/agent/project-brief.ts` |
| 导出与自检 | 交接 markdown + 三项自检 | `server/agent/export.ts` |
| 显式 Context View | 成员由用户 / 提案确定 | `server/repo/contexts.ts` |
| 候选检索 | 子串匹配，上限 400 / 200 / 200 | `server/repo/search.ts` |
| 交付面 | MCP `gsc_search` / `gsc_get_cluster` / `gsc_get_context` | `server/mcp/index.ts` |
| 本地 context pack | 单个 Cluster 投影渲染为 `.gsc/context.md` | `server/cli/gsc.ts` |
| 任务感知组装 | **没有** | — |
| 选择 / 过滤 / 排序 / 压缩模块 | **没有** | — |
| `reason` / `why_not` 结构 | **没有** | — |
| 字符 / token 预算 | **没有** | — |
| 三条件对照评估 | **没有**（领域 11 未开始，有评估底座） | `docs/rd-map/08-current-state.md` |

关键区别：

- **投影**回答「这个 Cluster / Context 里有什么」；
- **检索**回答「哪些条目命中了关键词」；
- **组装**回答「为这个任务，应该给哪些、按什么顺序、为什么、还缺什么」。

三者不能互相替代。第一片只做组装，不重写投影与检索。

## 3. 契约

### 3.1 `AssemblyRequest`

```ts
type AssemblyRequest = {
  task: string;                     // 必填，自然语言任务
  cluster_id?: string;              // 可选，限定主 Cluster
  context_id?: string;              // 可选，限定显式 Context View
  budget?: { unit: 'chars'; max: number }; // 可选，默认 8000 chars
  visible_ids?: string[];           // 可选，调用层已授权的条目 id；缺省=全可见
  intent_hint?: IntentKind;         // 可选，测试或调用方覆盖规则分类
  now?: string;                     // 可选，ISO 时间；缺省=当前时间
};
```

错误形状：

```ts
class AssemblyError extends Error {
  constructor(
    public code: 'invalid_request' | 'not_found' | 'internal',
    message: string,
  ) { super(message); }
}
```

规则：

- `task` 为空或只有停用词 → 抛 `AssemblyError('invalid_request')`，不猜、不返回空包。
- `cluster_id` / `context_id` 不存在 → 抛 `AssemblyError('not_found')`，不静默当成空成员。
- `cluster_id` 与 `context_id` 同时给 → 以 `context_id` 为主，`cluster_id` 作为关系扩展范围；在 `request` 里如实记录两者。
- `visible_ids` 只做过滤，不做权限判定；调用层必须先把「不可见」判掉。
- `intent_hint` 只影响 `intent.kind`，不改变候选与排序规则。

### 3.2 `ContextPack`

```ts
type ContextPack = {
  format: 'gsc-context-pack';
  version: 1;
  ref: string;                      // sha256:<12>，内容哈希
  as_of: string;                    // ISO 时间
  request: {
    task: string;
    cluster_id?: string;
    context_id?: string;
  };
  intent: {
    kind: IntentKind;
    keywords: string[];
    constraints: {
      types: string[];
      domains: string[];
      statuses: string[];
      since?: string;
    };
    confidence: 'rule';
  };
  members: Array<{
    id: string;
    title: string;
    type: string;
    layer: 'summary' | 'evidence' | 'source';
    score: number;                  // 0..1，规则分
    reason: string;                 // 人类可读，模板生成
    reason_codes: ReasonCode[];     // 至少 1 个
    ref: string;                    // `${id}@${updated_at}`
    excerpt: string;                // 压缩后片段
    citation?: string;              // source_label / locator
  }>;
  excluded: Array<{
    id: string;
    title: string;
    why_not: string;                // 人类可读
    why_not_code: WhyNotCode;
  }>;
  conflicts: Array<{
    a: string;
    b: string;
    kind: 'challenges';
    note?: string;
  }>;
  boundary: {
    missing: string[];              // 缺什么
    stale: string[];                // 可能过时什么
    not_covered: string[];          // 任务问到但没覆盖的方面
  };
  budget: {
    unit: 'chars';
    max: number;
    used: number;
    truncated: boolean;
  };
  stats: {
    candidates: number;
    filtered: number;
    ranked: number;
    delivered: number;
  };
};

type IntentKind = 'lookup' | 'summarize' | 'decide' | 'compare' | 'plan';

type ReasonCode =
  | 'explicit_member'
  | 'keyword_hit'
  | 'relation_support'
  | 'tag_match'
  | 'fresh'
  | 'provenance'
  | 'fallback_recent';

type WhyNotCode =
  | 'access'
  | 'constraint_mismatch'
  | 'superseded'
  | 'duplicate'
  | 'low_relevance'
  | 'over_budget'
  | 'out_of_scope';
```

`excluded` 只保留**按同一 `rank` 规则打分后的前 10 个落选候选**，避免把整个库都列成
排除项。`members` 第一片上限 20 条；超出的候选进入 `excluded`，
`why_not_code = 'over_budget'`。

`stats` 口径：`candidates` = 去重后的候选数；`filtered` = 被 `filter` 移除的数量；
`ranked` = 参与打分的数量（保留 + 落选）；`delivered` = `members.length`。

### 3.3 管线七段

#### 3.3.1 `intent`

规则分类，不调用 LLM：

| 信号 | `kind` |
|---|---|
| 「是什么 / 谁 / 哪年 / 出处」 | `lookup` |
| 「总结 / 概括 / 梳理 / 综述」 | `summarize` |
| 「该不该 / 选哪个 / 决定 / 取舍」 | `decide` |
| 「比较 / 区别 / vs / 对照」 | `compare` |
| 「计划 / 步骤 / 怎么做 / 路线」 | `plan` |
| 无信号 | `lookup`（`confidence: 'rule'`） |

- `keywords`：中文按 bigram、英文按词切分，去掉停用词与任务指令词；上限 12 个。
- `constraints`：从任务里识别类型词（decision / evidence / concept / hypothesis 等）、
  domain 词、状态词（已确认 / 过时 / 已取代）和时间词（最近 / 今年 / 2024 / 7 天内）。
- 该阶段只产出「意图假设」，不因为分类结果丢弃候选；分类只影响排序权重与压缩层分配。

#### 3.3.2 `candidates`

四个来源，按 id 去重，记录 `source`：

1. **检索**：`searchAll(db, task, 50)` 的子串命中；
2. **显式成员**：`context_id` 的 `context_members`；`cluster_id` 的 `cluster_members`；
3. **一跳关系**：从显式成员出发，沿 `supports` / `challenges` / `derived_from` / `mentions` /
   `answers` 扩展一跳；
4. **标签**：显式成员上的 meta tag 值，按精确值匹配任务关键词（第一片可开关）。

上限 200 个候选；超出时按「显式成员 → 检索 → 关系 → 标签」优先级截断，并在 `stats`
里如实记录。每个候选保留 `source`，供 `reason_codes` 使用。

#### 3.3.3 `filter`

顺序固定：

1. **可见性**：`visible_ids` 存在时，不在集合内的候选 → `access`；
2. **类型 / domain / status 约束**：与 `intent.constraints` 冲突 → `constraint_mismatch`；
3. **已取代**：有 `superseded_by` 关系 → `superseded`；
4. **过时**：`status = 'outdated'` 或超过 180 天 → **保留**，写入 `boundary.stale`；
   不进入 `why_not`，也不静默丢弃；
5. **去重**：`title + excerpt` 的规范化哈希相同 → 保留分数更高的一条，另一条 `duplicate`；
6. **冲突**：两条通过前面过滤的候选之间存在直接 `challenges` 边 → 记入 `conflicts`，
   两条都保留；第一片不自动裁决。

`filter` 不写任何表，不修改条目状态。

#### 3.3.4 `rank`

固定权重，写进代码与测试：

```text
score =
  0.40 × keywordCoverage
+ 0.25 × memberAffinity
+ 0.15 × freshness
+ 0.10 × relationSupport
+ 0.10 × provenanceCompleteness
```

| 分量 | 规则 |
|---|---|
| `keywordCoverage` | 命中的 intent keywords / 总 keywords；无关键词时为 0 |
| `memberAffinity` | 显式成员 1.0；一跳关系 0.5；仅检索 / 标签 0 |
| `freshness` | ≤7 天 1.0；≤30 天 0.7；≤180 天 0.4；更早 0.1 |
| `relationSupport` | 被 ≥2 个成员支持 1.0；1 个 0.5；无 0 |
| `provenanceCompleteness` | `source_label` + `locator` 都有 1.0；只有一个 0.5；都没有 0 |

排序：`score` 降序 → `updated_at` 降序 → `id` 升序。第三项保证完全确定性。

`low_relevance` 阈值（0.25）只在 `intent.keywords.length > 0` 时生效。当有关键词但
没有任何候选命中时，`fallback_recent` 最多补 5 条最近更新条目；这些条目不受 0.25
阈值限制，但必须在 `reason_codes` 里标明，避免把「没有命中」误判成「没有材料」。

#### 3.3.5 `compress`

层分配：

| 层 | 条目 | 片段上限 |
|---|---|---|
| `summary` | decision / concept / hypothesis / context 摘要 | 600 chars |
| `evidence` | evidence / message / 带 `supports` 的关系材料 | 400 chars |
| `source` | document / filecontent / 外部原文 | 200 chars + citation |

预算默认 8000 chars，按 `summary 30% / evidence 40% / source 30%` 分配；某层用不完
时把余额让给下一层。超预算时从最低分开始截断，**不切断 `ref` 与 `citation`**。
`budget.truncated` 必须如实反映是否发生截断。

片段提取优先围绕关键词命中位置；没有命中时取开头。第一片不做摘要生成，只做截断与
引用保留。

#### 3.3.6 `package`

- 成员顺序：`summary → evidence → source`，层内按 `score` 降序、`id` 升序；
- `reason`：由 `reason_codes` 套模板生成，例如
  「属于当前 Context 的显式成员；命中任务关键词「X」；7 天内更新」；
- `boundary.missing`：至少检查四项——没有成员；成员没有 `source_label` / `locator`；
  intent keyword 在 delivered 里零命中；关联 Cluster 没有 CQ 答案（若给了 `cluster_id`，
  复用 `export.ts` 口径）；
- `boundary.stale`：本次候选集中所有 `outdated` / 超过 180 天的条目（无论最终是否
  delivered），以及 `excluded` 中因 `superseded` 被排除但仍是当前显式成员的条目
  （提示「你在用的成员已有新版本」）；
- `boundary.not_covered`：intent keywords 中没有出现在任何 delivered 标题 / 片段里的词；
- `ref`：对规范化 JSON（`request` + `intent` + `members[].id@updated_at` + `boundary`）
  做 sha256，取前 12 位，形如 `sha256:ab12cd34ef56`。**不包含 `as_of`**，否则每次调用
  都会产生新 `ref`。

`ref` 的语义是「这份 Context 的内容版本」，不是数据库版本，也不是调用时间。成员、内容
时间或边界变化都会让 `ref` 变化；仅 `as_of` 变化不会。跨过新鲜度窗口导致
`boundary.stale` 变化时，`ref` 会变化，这是预期行为。

#### 3.3.7 `deliver`

第一片只到纯函数与测试，不新增交付面。评审后再在以下三者中选：

| 方案 | 优点 | 代价 |
|---|---|---|
| MCP tool `gsc_assemble_context` | Agent 直接可用 | 增加工具数量，触及领域 07 的工具增殖风险 |
| `POST /api/v1/context/assemble` | HTTP / MCP / SDK 都能复用；只读但用 POST 承载 task | 需要契约冻结与鉴权接线 |
| CLI `gsc context pack` | 不改服务端，最贴合本地优先 | 只覆盖本地场景，Agent 远程不可用 |

建议顺序：纯函数 → CLI（验证真实任务）→ MCP / HTTP（有真实使用后再冻结）。该建议
是 `OPEN`，评审时确认。

### 3.4 失败模式

| 阶段 | 失败 | 行为 |
|---|---|---|
| `intent` | `task` 为空或只有停用词 | 抛 `AssemblyError('invalid_request')`；不猜意图、不返回空包 |
| `candidates` | 检索 0 命中且无显式成员 | 返回空 `members`；`boundary.missing` 写明「没有候选」 |
| `filter` | `visible_ids` 过滤后为空 | 返回空 `members`；`boundary.missing` 写明「可见范围内没有材料」 |
| `rank` | 有关键词、所有候选 `score < 0.25`、且没有 `fallback_recent` 补位 | 返回空 `members`；`excluded` 记录 `low_relevance`，不硬塞低分材料 |
| `compress` | 预算小于最小引用开销 | 不截断 `ref` / `citation`；`members` 可为空，`truncated = true` |
| `package` | `ref` 计算失败 | 抛错，不返回假 `ref` |
| `deliver` | 第一片没有交付面 | 只返回函数结果；不静默降级为「全量导出」 |

## 4. 不变量

1. **只读**：不写 `items` / `relations` / `events` / `proposals` / `context_members`。
2. **不调用 LLM**：第一片所有判断来自规则与数据库字段。
3. **确定性**：同数据库快照、同请求、同 `now` → 同 `ref`、同成员顺序、同排除顺序。
4. **理由完备**：每个 delivered member 至少 1 个 `reason_code`，`reason` 非空。
5. **排除有界**：`excluded` ≤ 10，且每条都有封闭词表里的 `why_not_code`。
6. **边界必在**：`boundary` 三个数组始终存在；没有内容时是空数组，不是缺字段。
7. **预算诚实**：`budget.used` ≤ `budget.max`；发生截断时 `truncated = true`。
8. **引用不丢**：截断不得移除 `ref` 与 `citation`。
9. **权限不复制**：组装器不实现 ACL；`visible_ids` 是调用层的输入。
10. **可重建**：同一请求可在不缓存的情况下重建；缓存与失效不在第一片。

## 5. 理由与排除词表

### 5.1 `ReasonCode`

| code | 触发条件 | 模板 |
|---|---|---|
| `explicit_member` | 是 `context_members` / `cluster_members` 成员 | 属于当前 Context 的显式成员 |
| `keyword_hit` | 命中 ≥1 个 intent keyword | 命中任务关键词「X」 |
| `relation_support` | 被其他候选以 `supports` 指向 | 被「A」以 supports 关系支持 |
| `tag_match` | 标签值与 keyword 精确匹配 | 标签「X」与任务匹配 |
| `fresh` | 在新鲜度窗口内 | N 天内更新 |
| `provenance` | 有 `source_label` 或 `locator` | 带来源标注 |
| `fallback_recent` | 无关键词命中，按最近更新补位 | 无关键词命中，按最近更新纳入 |

### 5.2 `WhyNotCode`

| code | 触发条件 | 模板 |
|---|---|---|
| `access` | 不在 `visible_ids` | 不在当前可见范围 |
| `constraint_mismatch` | 与类型 / domain / status 约束冲突 | 类型不符合任务约束 |
| `superseded` | 有 `superseded_by` | 已被「X」取代 |
| `duplicate` | 与更高分条目内容重复 | 与「X」内容重复 |
| `low_relevance` | `score < 0.25`（仅有关键词时） | 与任务相关性不足 |
| `over_budget` | 排名进入候选但被预算 / 上限截断 | 超出本次 Context 预算 |
| `out_of_scope` | 既非成员、也无关键词 / 关系命中 | 不在当前任务范围 |

## 6. 验收

### 6.1 Fixtures

三个 fixture，全部用内存 PGlite 与 `migrationSql` 建库，不依赖外部服务：

| fixture | 场景 | 数据 |
|---|---|---|
| **F1 lookup** | 查一个概念的定义与出处 | 10 条条目：3 条相关、1 条 `outdated`、1 条无来源、1 条完全无关 |
| **F2 decide** | 该不该采用方案 A | 1 个 Cluster：2 条 decision、1 条 supporting evidence、1 条 challenging evidence、1 条无 `source_label`；无 CQ 答案 |
| **F3 compare** | 比较两个 Context 的差异 | 两个 Context 有 2 条重叠成员；预算故意设为只够一半成员 |

### 6.2 Assertions

1. 每个 member：`reason` 非空、`reason_codes.length >= 1`、`score` 在 `[0, 1]`。
2. `excluded.length <= 10`；每条 `why_not_code` 在封闭词表内。
3. F1：`boundary.missing` 包含「无来源」与「关键词零命中」两类信息。
4. F2：`boundary.missing` 包含「没有 CQ 答案」；`conflicts` 至少 1 条
   （challenging evidence → decision 的 `challenges` 边）。
5. F3：预算减半后 `budget.truncated = true`，delivered 数下降，`ref` 与全预算时不同。
6. 确定性：同一 fixture 连续跑两次，`ref`、成员顺序、排除顺序完全一致。
7. 只读：跑前跑后 `events` 计数一致；`proposals` 无新增。
8. 引用：所有 member 都有 `ref`；有来源的 member 保留 `citation`。
9. `npm run check` 通过。

### 6.3 不在本片

- **三条件对照**（无 Context / 朴素检索 / 组装 Context）——需要领域 11 的任务集与
  判定口径；本片只保证输出可被评估消费，不宣称「组装更好」。
- token 精确计数（第一片用 chars）。
- 缓存、失效、增量重建。
- 模型版 intent / rank / compress。
- MCP / HTTP / CLI 交付面。
- 共享 / 多用户 ACL。
- 自动冲突裁决。

## 7. 评估接口（与领域 11 的接缝）

领域 11 可以直接消费 `ContextPack`，不需要再解析 markdown。建议的三种条件：

| 条件 | 输入 | 用途 |
|---|---|---|
| **C0 无 Context** | 只给任务，不给 GSC 材料 | 下界 |
| **C1 朴素检索** | `searchAll` 的 top-N 原始结果 | 现有基线 |
| **C2 组装 Context** | 本设计产出的 `ContextPack` | 待验证 |

可记录的量：`stats.candidates / filtered / ranked / delivered`、`budget.used`、
`boundary.missing.length`、`boundary.not_covered.length`、任务完成质量、遗漏事实数、
错误决策数、人工阅读时间。判定口径由领域 11 定义；本片不替它下结论。

## 8. 风险与缓解

| 风险 | 表现 | 缓解 |
|---|---|---|
| 过度压缩 | 为省预算丢掉关键证据 | 引用不丢；预算分层；F3 专门测截断 |
| 上下文洪水 | 把所有相关材料都塞进去 | 成员上限 20；`low_relevance` 阈值；`boundary.not_covered` |
| 假完整 | 没声明缺失，Agent 误以为完整 | `boundary` 必填；F1/F2 强制检查 missing |
| 模型依赖 | 组装质量取决于某个 LLM | 第一片零 LLM；规则权重固定 |
| 评估困难 | 用主观 demo 代替证据 | 只定义接缝，不宣称提升；三条件留给领域 11 |
| 规则僵化 | 关键词分类错，选错材料 | `intent_hint` 可覆盖；`reason_codes` 可审计；后续再做模型版 |
| 权限越界 | 组装器自己判权限，复制领域 09 | `visible_ids` 由调用层传入；组装器不实现 ACL |

## 9. 待评审的 OPEN 问题

1. **交付面**：先 CLI、先 MCP，还是先 HTTP？建议 CLI → MCP/HTTP。
2. **预算单位**：第一片只用 chars；默认 8000 是否合适？是否需要 `tokens` 估算？
3. **`outdated` 处理**：保留并标记（本稿）还是直接排除？保留会让 Agent 看到旧信息，
   排除会让 `boundary.stale` 失去证据。
4. **冲突位置**：`conflicts` 独立字段（本稿）还是并入 `boundary`？独立字段更利于
   领域 10 后续裁决。
5. **标签候选**：第一片是否启用 `tag_match`？启用会增加召回，也会增加噪声。
6. **模块位置**：`server/agent/assembly.ts`（本稿）还是 `server/context/assembly.ts`？
7. **`visible_ids` 缺省语义**：缺省「全可见」只适用于本地单用户；接入 HTTP 前必须
   改成必填，否则会默认放行。

## 10. 评审后的执行顺序

1. 确认 §9 的 7 个问题，尤其是交付面与 `visible_ids` 缺省语义。
2. 实现 `server/agent/assembly.ts` + `server/agent/assembly.test.ts`，不加端点。
3. 用 F1–F3 人工读一遍输出，确认 `reason` / `why_not` / `boundary` 真的可读。
4. 选交付面，做一个只读入口（CLI 优先）。
5. 把真实任务跑一遍，记录 `stats` 与 `boundary`，交给领域 11 做三条件对照。
6. 更新 `IMPLEMENTATION_STATUS.md`、`DECISION_LOG.md`、`KNOWN_ISSUES.md`。

## 11. 与现有文档的关系

| 文档 | 关系 |
|---|---|
| `docs/rd-map/02-context-engineering.md` §05 | 领域来源；本稿是它的第一纵向切片 |
| `CONTEXT_VIEWS.md` | Context View 是显式选择；组装是任务感知的动态选择，不替代 View |
| `AGENT_ACCESS_DESIGN.md` | L3 投影是「读一个已存在的视图」；组装是「为任务构建一份新包」 |
| `MVP_EVALUATION.md` | 评估问题与场景；本稿只定义包契约与评估接缝 |
| `DESIGN_BOUNDARIES.md` | 非目标与归属；本稿不新增存储、权限、LLM 依赖 |
| `AGENTS.md` | 七要素任务卡与决策状态规则；本稿状态 `PROPOSED`，评审前不实现 |
