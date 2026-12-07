# 现状对照 — 2026-12-04 快照

> Status: `PROPOSED` · 现状快照，不是决策，也不是承诺。
>
> 这份对照基于 2026-12-04 对仓库文档与代码的检查，用于回答「研发地图里的 13 个领域，
> 今天各自站在哪里」。它不替代 `IMPLEMENTATION_STATUS.md`；代码与测试优先。
> 如果发现文档与代码不一致，记录到 `KNOWN_ISSUES.md`，再修正本文。

## 1. 状态口径

| 状态 | 含义 |
|---|---|
| **已落地** | 有可运行代码、路由/表/测试，核心链路可用 |
| **部分落地** | 核心链路可用，但研发地图要求的完整能力还缺 |
| **早期** | 有原型/局部实现/研究稿，尚未形成闭环 |
| **未开始** | 没有实现；可能有设计或评估底座 |

## 2. 十三个领域现状

| # | 领域 | 状态 | 已经有什么 | 主要缺口 |
|---|---|---|---|---|
| 01 | Information Modeling | **部分落地** | 概念模型、4 raw + 6 object 类型、items/item_content、relations、clusters、contexts、tags；`MODEL_DECISION_TABLE.md`（`PROPOSED`）+ `RD-01-001` 组合不变量 + `RD-01-002` 全类型/Raw 不可变 + `RD-01-003` 生命周期守卫（L3） | 决策表待评审；PGlite only；状态转移图未完整定义；仍缺统一 Schema 演进策略；taxonomy 文档未同步 competency_question |
| 02 | Data Management | **部分落地** | PGlite/PG、迁移到 0032、events、idempotency、soft delete、备份/恢复脚本、sources、assets retention（D-128）；`DATA_CLASSIFICATION_RETENTION_MATRIX.md`（`PROPOSED`）+ `RD-02-001` PGlite 备份/恢复演练（L3） | 缺统一版本模型、Object Storage 层、整体保留/归档策略、迁移回滚演练；PostgreSQL 备份/并发写入未验证 |
| 03 | Information Ingestion | **部分落地** | Light Up、文件导入、URL ingest、GitHub sync、Drive/Dropbox 连接器（后端）、gsc-push、detector、规则切块；`INGESTION_ENVELOPE.md`（`PROPOSED`）+ `RD-03-001` batch 幂等回归（L3） | 统一 Envelope 只覆盖 batch 路径；chunk/proposal 回溯字段、失败状态、更多连接器、OAuth 真链/UI、同步冲突、语义切块仍缺 |
| 04 | Context Organization | **部分落地** | contexts + members、clusters + members、meta tags、shares/share links；`CONTEXT_CONTRACT.md`（`PROPOSED`，5/9 字段）+ `RD-04-001` 多消费者成员测试（L3）+ `RD-04-003` freshness 纯分类器（L2） | Boundary/Access/Relations 仍是 `PLANNED`；freshness 未接入 DTO/API；缺 Context 间关系、生命周期、任务维度；Context 级 shares/ACL 未实现 |
| 05 | Context Construction & Assembly | **早期** | 四问投影 + boundary、项目 brief、导出与自检、显式 Context View | 缺 task-aware assembly pipeline、选择/过滤/排序/压缩、理由与 token 预算 |
| 06 | Context Retrieval | **部分落地（关键词基线）** | 子串搜索（items/clusters/contexts/tags，扫描上限 400/200/200/300）、分页、metadata filter、关系读取 | 缺 FTS、语义/向量/混合、temporal、agent-aware、检索评估集 |
| 07 | Agent Integration Layer | **部分落地** | API v1、MCP 11 工具、资源模板、outputSchema、stdio/HTTP、SDK、CLI、宿主适配器 | 缺 Context Interface v1、宿主一致性测试、OAuth/CHORD 全流程、Push |
| 08 | Agent-side Context Runtime | **早期** | `.gsc/project.json`、`.gsc/context.md`、init/link/sync-context/doctor、watch_changes | 缺本地缓存/ETag、自动发现、任务启动注入、变更检测、离线行为 |
| 09 | Context Governance | **部分落地** | PAT read/rw、owner_id、shares（view/edit/manage）、share links、events.actor_id、CHORD 资源服务器校验 | 缺 object-level ACL、权限矩阵、读取审计、撤销后的缓存语义、Agent 身份闭环；manage 不能管理 shares；提案裁决未按 cluster 角色收口 |
| 10 | Context Evolution | **部分落地** | 提案制、events、confirmed tags、superseded/outdated、cluster 冲突检测、软删 | 缺统一版本模型、通用冲突检测、belief revision、temporal context、结构破坏检查 |
| 11 | Context Evaluation | **未开始（有评估底座）** | eval-generator、golden handover、评估报告格式 | 缺 Context 任务集、三条件对照、指标定义、回归基线 |
| 12 | Shared Context & Multi-Agent | **早期** | shared clusters、角色、share links、MCP 多客户端 | 缺跨 Agent 语义兼容、共享实验、冲突/一致性数据 |
| 13 | Cognitive Context Infrastructure | **未开始** | 概念方向、相关研究稿 | 缺立场论文、可证伪问题、非目标清单 |

## 3. 已经稳固的部分

这些是 GSC 的现有优势，不应在研发地图推进中被破坏：

1. **信息核心完整**：Raw / Structured Object / Cluster / Context / Meta Tag / Relation /
   Provenance 都有实现，且不是单一 JSONB。
2. **提案制是铁律**：机器写入只进入 `proposals`，人工裁决后生效；MCP 也只有
   `gsc_propose`，没有直写工具。
3. **显式成员关系**：`context_members.item_id`、`cluster_members.item_id` 不依赖隐式
   标签匹配，Context/Cluster 的成员可解释。
4. **来源与历史**：`sources`、`item_content`、`events` 支持「从哪里来、改了什么」。
5. **本地优先**：PGlite 开箱可用；不需要外部数据库即可跑起来。
6. **已有对外面**：API v1、SDK、MCP 11 工具、CLI、宿主适配器，不是从零开始。
7. **真链测试**：MCP 有 `mcp_real` / `mcp_stdio_e2e` / `http.test`，不是全 mock。

## 4. 最大的五个缺口

按对 GSC 核心主张的影响排序：

| # | 缺口 | 影响 | 对应领域 |
|---|---|---|---|
| 1 | **Task-aware Context Assembly 还没有** | GSC 仍更像「可浏览的信息库 + 检索」，不是「为任务构建 Context」 | 05 |
| 2 | **检索只有子串基线** | 无法证明相关性、完整性、时效性；Agent 找不到正确信息 | 06 |
| 3 | **没有 Context Evaluation Benchmark** | 无法证明 GSC 真的帮助 Agent 完成任务 | 11 |
| 4 | **演化语义不统一** | 版本、冲突、过时、认知修正各自为政，长期运行风险高 | 10 |
| 5 | **多 Agent 共享没有实验** | 无法证明 GSC 的基础设施价值；共享可能变成互相污染 | 12 |

治理（09）和端侧运行时（08）也很重要，但它们的缺口更偏「接入与安全」；上面五个
更直接决定 GSC 的核心主张是否成立。

## 5. 证据索引

| 主题 | 证据 |
|---|---|
| 概念模型 | `INFORMATION_MODEL.md`、`DOMAIN_MODEL.md`、`RAW_INFORMATION_TAXONOMY.md`、`STRUCTURED_OBJECT_TAXONOMY.md`、`RELATIONSHIP_MODEL.md`、`src/lib/items.ts` |
| 数据层 | `server/persistence/schema.ts`、`server/persistence/migrations/`、`server/persistence/migrate.ts` |
| 备份/恢复 | `scripts/db-backup.mjs`、`scripts/db-restore.mjs` |
| 采集 | `server/ingest/html.ts`、`server/ingest/ssrf.ts`、`server/sync/github.ts`、`integrations/gsc-push.mjs` |
| 云盘连接器 | `server/connectors/`、`plans/PLAN-11-cloud-connectors.md` |
| 资产保留 | `server/assets/retention.ts`、`server/assets/registry.ts`、`docs/ASSET_MODEL.md` |
| Light Up | `src/lib/lightup.ts`、Light Up 审阅视图、`proposals` 表 |
| Context / Cluster | `server/repo/contexts.ts`、`server/repo/clusters.ts`、`0001_contexts.sql`、`0002_clusters.sql` |
| Meta Tag | `server/repo/tags.ts`、`0006_meta_tags.sql`、`0014_meta_tags.sql` |
| 投影 / 组装 | `server/agent/projection.ts`、`server/agent/project-brief.ts`、`server/agent/export.ts` |
| 检索 | `server/repo/search.ts`、`server/repo/items.ts` |
| MCP | `server/mcp/tools.ts`、`server/mcp/index.ts`、`server/mcp/http.ts`、`server/mcp/skills.ts`、`server/mcp/tasks.ts` |
| SDK / CLI | `sdk/gsc.mjs`、`scripts/gsc-cli.ts`、`server/cli/gsc.ts` |
| 治理 | `server/storage/tokens.ts`、`server/authz.ts`、`server/auth/chord.ts`、`server/repo/share-links.ts`、`SECURITY_MODEL.md` |
| 演化 | `server/agent/entities.ts`（冲突检测）、`server/agent/export.ts`、`proposals` / `events` 表 |
| 评估 | `scripts/eval-generator.ts`、`research/golden/handover.json`、`research/eval-reports/2026-12-02-handover.md` |
| Agent 接入研究 | `AGENT_INTEGRATION_RESEARCH.md`、`AGENT_ACCESS_DESIGN.md`、`docs/agents/foragents.md` |

## 6. 如何更新这份快照

1. 只在**代码/测试事实发生变化**时更新，不因为文档改写而更新。
2. 更新时写清楚日期、证据路径、状态变化的原因。
3. 状态升级必须有可验证证据：
   - `已落地`：有测试/真链；
   - `部分落地`：核心路径可用，但缺口仍存在；
   - `早期`：有原型，但没有闭环；
   - `未开始`：没有实现。
4. 如果某个领域从「早期」升级到「部分落地」，在 `IMPLEMENTATION_STATUS.md` 记录对应阶段。
5. 如果发现文档与代码冲突，先记录到 `KNOWN_ISSUES.md`，不要静默修改结论。

> 这份快照的价值是「诚实定位」，不是「证明进度」。宁可低估，不要高估。
