# Part VI — 当前产品研发工作

> Status: `PROPOSED` · 对应总览 [README.md](README.md)
>
> 前面的十个领域定义研发地图；这一份把它落到当前 GSC 产品。原则：**已有基础不重新
> 从零设计**，新工作必须说明它服务于哪个研发领域。

## 1. 当前产品模块

| 模块 | 当前研发重点 | 对应领域 | 当前状态 |
|---|---|---|---|
| **Light Up 2.0** | 信息捕获、切块、审阅、确认、来源追溯 | 01 / 03 / 10 | 核心链路可用；更多来源与语义切块待补 |
| **Cluster System** | Cluster 创建、成员管理、多对多关联 | 04 | 已落地；跨 Cluster 关系与生命周期待补 |
| **Meta Tag System** | Thinking Style、User Profile 等语义标签 | 04 | 已落地；层级/置信度/组管理待补 |
| **Sync Infrastructure** | 外部来源同步与更新 | 03 / 10 | GitHub + Drive/Dropbox 后端（代码已落）+ 调度；Notion/X、OAuth 真链/UI 与冲突处理待补 |
| **GSC API** | 稳定的 Context 访问接口 | 07 | v1 契约 + SDK 已落地；版本治理待补 |
| **MCP** | 基于 API 的 Agent 工具适配 | 07 | 11 工具 + 资源 + 结构化输出 + HTTP 已落地 |
| **Agent Integration Layer** | 完整外部 Agent 接入体系 | 07 / 08 | CLI + 适配器 + 研究稿；宿主覆盖与一致性待补 |
| **Local Context Runtime** | 端侧 Context 访问与工具 | 08 | `.gsc` 绑定 + 上下文包 + doctor；缓存/变更检测待补 |
| **Agent & Detector** | 信息发现、候选生成、辅助组织 | 03 / 05 / 10 | detector + 提案 + LLM 管线；评估与覆盖待补 |
| **Shared Clusters** | 跨用户、跨 Agent 的授权共享 | 09 / 12 | 共享/角色/链接已落地；跨 Agent 语义待研究 |

## 2. 各模块的具体说明

### Light Up 2.0

**目标**：让信息以最小的摩擦进入 GSC，同时保留原文、来源和人的确认。

**当前能力**：

- 文本捕获、文件导入、URL 捕获（含 SSRF 防护）。
- 规则切块、合并/拆分/重命名段。
- Light Up 审阅屏；Proposed → Confirmed 流程。
- 原文逐字保留（`item_content`）；来源元数据。
- 机器命名/归类走 proposal。

**下一步**：

- 统一 Ingestion Envelope（见 [01-information-foundation.md](01-information-foundation.md) 领域 03）。
- 更多来源类型与语义切块。
- 采集失败、重复、冲突的可见反馈。
- 审阅体验：批量裁决、来源高亮、切块边界调整。

### Cluster System

**目标**：让相关信息围绕项目/主题/研究空间形成可浏览、可共享的单元。

**当前能力**：

- `clusters` + `cluster_members`；多归属。
- 创建、成员管理、详情页、搜索添加。
- 共享角色（view / edit / manage）与 share links。
- 归块履历/事件。

**下一步**：

- Cluster 之间的关系（引用、派生、替代）。
- Cluster 生命周期（草案、活跃、归档、合并）。
- 跨 Cluster 的成员语义：同一对象在多个 Cluster 中的角色是否不同？
- 与 Context 的边界：Cluster 是「主题空间」，Context 是「目的性视图」，两者不能混用。

### Meta Tag System

**目标**：让信息带上可理解、可筛选、可治理的语义标签。

**当前能力**：

- 三层标签：`tag_definitions` → `tag_values` → typed parameters。
- 预置组：画像 / 经历 / 日志 / 项目。
- `confirmed` 治理；User Profile 只输出 confirmed。
- 标签筛选与组 chips。

**下一步**：

- 标签层级与继承。
- 置信度/来源（人工确认 vs Agent 提议）。
- 组管理、重命名、合并。
- 与 Context 组织的关系：标签是组织轴，还是独立语义层？
- 跨应用输出（User Profile）的稳定契约。

### Sync Infrastructure

**目标**：让外部来源的变化持续、可靠地进入 GSC。

**当前能力**：

- `sources` 表；GitHub 适配器（issues → raw）。
- Google Drive / Dropbox 云盘连接器（PLAN-11 M2/M3，后端代码已落；Drive 真链需
  GCP OAuth client 与 UI）。
- 云端文件与本地导入共用 `ingestFileBatch` 路径；`sources.cursor` 支持增量（0032）。
- 调度器与重试；同步状态/错误/重试按钮。
- 同步内容溯源：`origin: import` + `source_label`。
- 文件夹/网页适配器（本地模拟/采集）。

**下一步**：

- 更多连接器（Notion / OneDrive / X 等，按 OAuth 可行性排序）。
- Drive/Dropbox 的 OAuth 真链、token 加密与 UI 完善。
- 同步范围编辑、增量游标、变更检测。
- 同步冲突：远程删除/修改 vs 本地修改。
- 调度可观测性：上次运行、下次运行、失败原因。

### GSC API

**目标**：提供稳定、可版本化、可被任何 Agent 消费的 Context 访问接口。

**当前能力**：

- `/api` + `/api/v1` 别名；`API_CONTRACT.md` 冻结 v1 面。
- 错误 envelope；分页；幂等键；鉴权。
- `sdk/gsc.mjs` 零依赖客户端。
- MCP 通过 API 读取，不直连数据库。

**下一步**：

- 版本治理：弃用策略、兼容窗口、变更日志。
- OpenAPI/机器可读契约。
- 更多 Context 资源（projection、context pack、change feed）。
- 访问审计与速率限制的产品化。

### MCP

**目标**：让 Agent 以标准协议调用 GSC 的 Context 能力。

**当前能力**：

- 11 个工具（读、搜索、浏览、提案、brief、变更）。
- 静态资源：`gsc://profile`、`gsc://proposals/pending`、`gsc://index`；
  资源模板：`gsc://cluster/{id}`、`gsc://context/{id}`、`gsc://item/{id}`。
- 部分工具 `outputSchema` / `structuredContent`。
- stdio + HTTP transport；Skills over MCP；Tasks（`gsc_draft_brief`）。
- 真链测试：`mcp_real`、`mcp_stdio_e2e`、`http.test`。

**下一步**：

- 宿主兼容矩阵与降级策略。
- OAuth/CHORD 身份与 scope。
- Push/subscriptions（待宿主支持确认）。
- 工具描述面向模型优化：何时用、何时不用、失败如何纠正。
- 与 CLI/本地上下文包的协同，而不是互相替代。

### Agent Integration Layer

**目标**：把 API、MCP、SDK、CLI、身份、工具和工作流整合成完整接入体系。

**当前能力**：

- `gsc init` / `link` / `sync-context` / `doctor`。
- 宿主配置生成：Cursor / Codex / Claude Code / generic。
- `.gsc/project.json` + `.gsc/context.md`。
- 适配器：Codex、Claude Code、opencode、WorkBuddy。
- 研究稿：`AGENT_INTEGRATION_RESEARCH.md`（协议世代、宿主差异、MVP、路线图）。

**下一步**：

- Context Interface v1 冻结 + 一致性测试。
- 三家宿主真机全链验证（不是只生成配置）。
- 集成诊断：连通性、scope、工具可见性、包过期。
- 接入体验：一条命令完成绑定、配置、上下文包、健康检查。
- 多 Agent 共享同一项目绑定的约定。

### Local Context Runtime

**目标**：让 GSC 进入 Agent 的实际工作环境，而不是等待远程调用。

**当前能力**：

- 项目绑定（cluster_id ↔ 路径），无秘密。
- 上下文包（投影 + 边界 + 先读条目 + `ref`）。
- `gsc sync-context` 重新生成；`gsc doctor` 检查连通性、绑定、工具数与包是否存在
  （尚不判断包是否过期）。
- `gsc_watch_changes` 拉取变更摘要。

**下一步**：

- 本地缓存/ETag；过期检测。
- 任务启动时的最小注入策略。
- 离线只读行为。
- 多 Agent 共享绑定/凭据的约定。
- 明确不做：本地实体库、向量库、第二套记忆。

### Agent & Detector

**目标**：让机器帮助发现、命名、归类、起草，但不替人做决定。

**当前能力**：

- Detector 观察与候选生成。
- Proposer：命名/分类/标签/关联/Cluster 提案。
- LLM 管线：归块分配、Light Up 命名、语义标题、五维检测、meta-tag、初始画像、
  对话计划/DSL、项目 brief。
- 实体地图、冲突检测（同一 CQ 答案材料）、导出与自检。

**下一步**：

- 检测规则多样性（命名漂移、标签冲突、过时、重复）。
- 评估：准确率、召回率、提案接受率、人工裁决耗时。
- 降级契约：无 key / 失败时如实上报，不静默。
- Agent 贡献审查：结构破坏检查、来源检查、冲突检查。

### Shared Clusters

**目标**：让 Cluster 可以被真人/Agent 安全共享和协作。

**当前能力**：

- `shares`（view / edit / manage；0023 起泛化）。
- share links；共享事件/审计。
- 共享视图过滤；owner-only 变更。

**下一步**：

- 跨 Agent 共享语义：同一份 Context 不同 Agent 如何理解。
- 共享 Context 的边界/时效/权限组合。
- 撤销与缓存失效。
- 多 Agent 冲突提案的排序/合并。
- 共享实验：重复劳动、冲突、越权、交接时间。

## 3. 已有基础：不要从零重设计

以下能力已经存在或有明确实现，应作为研发地图的起点：

| 基础 | 证据 | 为什么重要 |
|---|---|---|
| PostgreSQL 数据层 | `server/persistence/`、`server/persistence/migrations/0000`–`0032` | 关系、事务、迁移、PGlite/PG 双路径 |
| 云端连接器 | `server/connectors/`、`plans/PLAN-11-cloud-connectors.md` | Drive/Dropbox 与本地导入同构，复用 `ingestFileBatch` |
| 资产保留判定 | `server/assets/retention.ts`、`docs/ASSET_MODEL.md`（D-128） | 缺快照/派生未完成时不丢原件 |
| `contexts` + `context_members` | `0001_contexts.sql`、`server/repo/contexts.ts` | 显式 Context 成员关系 |
| 显式 `item_id` 关联 | `context_members.item_id`、`cluster_members.item_id` | 不依赖隐式标签匹配 |
| Web Capture Pipeline | `server/ingest/html.ts`、`server/ingest/ssrf.ts` | URL → 原文 → 切块/提案 |
| Light Up Proposed → Confirmed | `proposals` 表、Light Up 审阅屏 | 人审治理的核心流程 |
| 来源快照与 Provenance | `sources`、`source_snapshots`、`item_content`、`events` | 回答「从哪里来、改了什么」 |
| 提案制 | `server/agent/proposer.ts`、`POST /api/proposals` | 机器永不直写 |
| API v1 + SDK | `API_CONTRACT.md`、`sdk/gsc.mjs` | 稳定访问面 |
| MCP 11 工具 + 资源 | `server/mcp/tools.ts`、`server/mcp/index.ts` | Agent 接入的现有通道 |
| 共享/角色 | `shares`、`share_links` | 治理的现有起点 |

## 4. 工程工作 vs 研究工作

不是所有模块都应该按「功能开发」推进。建议区分：

| 类型 | 模块 | 推进方式 |
|---|---|---|
| **工程** | Light Up、Cluster、Meta Tag、Sync、API、MCP、CLI | 任务卡 + 纵向切片 + 测试 |
| **工程 + 研究** | Agent Integration Layer、Local Context Runtime、Governance、Evolution | 先定义契约，再做原型，再用真实任务验证 |
| **研究** | Context Assembly、Retrieval beyond keyword、Context Evaluation、Multi-Agent、Cognitive Context | 先写问题/基线/实验设计，不直接写产品代码 |

> 把研究项当工程项目做，容易得到「能跑但没用」的功能；把工程项当研究项做，
> 容易永远落不了地。

## 5. 产品模块与研发领域的映射

| 研发领域 | 主要产品模块 | 近期可交付 |
|---|---|---|
| 01 Information Modeling | Light Up、Cluster、Meta Tag | 模型不变量 + 类型/关系测试 |
| 02 Data Management | 数据层、备份恢复 | 数据分类/保留矩阵 + 恢复演练 |
| 03 Information Ingestion | Light Up、Sync、Detector | Ingestion Envelope + 幂等测试 |
| 04 Context Organization | Cluster、Context、Meta Tag | Context Contract + 真实 Context |
| 05 Context Assembly | Agent、Context View、Export | Context Pack v0 + 理由/边界 |
| 06 Context Retrieval | 搜索、MCP | 检索评估集 + FTS 基线 |
| 07 Agent Integration | API、MCP、SDK、CLI | Context Interface v1 + 3 宿主验证 |
| 08 Local Runtime | CLI、上下文包 | 本地 Artifact Contract + 过期检测 |
| 09 Governance | 账户、共享、Token | 权限矩阵 + 拒绝测试 |
| 10 Evolution | 提案、事件、冲突 | Change Semantics + 四种变更案例 |
| 11 Evaluation | 研究/评估 | 5 任务 × 3 条件对照报告 |
| 12 Shared Context | Shared Clusters、MCP | 两 Agent 共享实验 |
| 13 Cognitive Context | 研究 | 立场论文 + 非目标 |

> 这张表是「近期可交付」的建议，不是承诺。每个交付开始前仍需七要素任务卡和确认。
