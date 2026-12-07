# Part III — Agent Integration（外部 Agent 接入）

> Status: `PROPOSED` · 领域 07–08 · 对应总览 [README.md](README.md)
>
> 这是 GSC 从一个独立的信息管理产品变成基础设施的关键。MCP 主要解决 Agent
> 如何调用工具，并不足以覆盖 Agent 如何持续理解和使用 GSC。

## 1. 这一层要解决什么

一个 Agent 接入 GSC，不只是「能调到一个搜索接口」。它还要回答：

1. 我怎么知道 GSC 里有可用的 Context？
2. 我怎么理解这个 Context 的结构和边界？
3. 我现在应该调用哪个接口？
4. 我拿到的内容够不够、新不新、能不能引用？
5. 我的工作成果怎么写回 GSC？
6. 下次我还能不能接上之前的 Context？
7. 不同 Agent 如何遵循一致的 Context 使用规范？

这一层要研究的是：如何让外部 Agent 把 GSC 当作一个**持续存在的 Context Foundation**，
而不是一个偶尔调用的工具。

---

## 07. Agent Integration Layer — Agent 接入层

### 定位

把协议、接口、工具、身份和工作流整合起来的完整接入体系。

### 需要特别区分

| 概念 | 是什么 | 不是什么 |
|---|---|---|
| **MCP** | 一种接入协议和工具调用适配方式 | 不是完整的接入体系 |
| **API** | GSC 对外提供的稳定服务契约 | 不是 Agent 的工作流 |
| **SDK** | 开发者使用 GSC 的编程接口 | 不是最终用户的接入体验 |
| **CLI** | 本地 Agent 与开发环境中的操作入口 | 不是远程服务契约 |
| **Agent Integration Layer** | 接口 + 工具 + 身份 + 工作流 + 诊断的完整体系 | 不是「再加几个 MCP tools」 |

### 具体工作

#### A. Protocol & Interface

- GSC API。
- MCP Adapter。
- SDK。
- CLI。
- Agent-specific Adapters。
- 标准化 Context Interface。

#### B. Agent-side Tools

- Context Search。
- Context Retrieval。
- Context Inspection。
- Context Creation。
- Context Update。
- Context Contribution。
- Cluster Navigation。
- Context Subscription / Sync。

#### C. Agent Integration Experience

- Codex Integration。
- Claude Code Integration。
- Cursor Integration。
- Pi Agent Integration。
- Custom Agent Integration。
- 本地 Agent 自动配置。
- Authentication 与授权。
- Connection Diagnostics。

#### D. Agent Context Workflow

- Agent 如何发现可用 Context？
- Agent 如何理解 Context 的结构？
- Agent 如何判断应该调用什么接口？
- Agent 如何将工作成果写回 GSC？
- Agent 如何持续使用之前的 Context？
- 如何让不同 Agent 遵循一致的 Context 使用规范？

### 关键研究问题

**如何让外部 Agent 不只是调用 GSC 的工具，而是真正把 GSC 当作一个持续存在的
Context Foundation？**

拆开来看：

1. 发现：Agent 如何知道某个项目/主题在 GSC 里有 Context？
2. 理解：Agent 如何知道这份 Context 的结构、边界、时效和权限？
3. 选择：Agent 如何判断该用 `get_cluster`、`get_context`、`search` 还是资源模板？
4. 引用：Agent 如何引用具体条目，而不是复述一段无法追溯的摘要？
5. 回写：Agent 如何提交 proposal，而不是直接写事实？
6. 续接：Agent 下次如何知道「上次读到哪、哪些变了」？
7. 一致性：不同宿主、不同模型如何遵循同一套使用规范？

### 当前基础

- **API**：`/api` + `/api/v1` 别名；`API_CONTRACT.md` 定义 v1 冻结面；错误 envelope。
- **MCP**：`server/mcp/tools.ts` 注册 11 个工具：
  `gsc_get_chunk`、`gsc_list_chunks`、`gsc_search`、`gsc_browse_clusters`、
  `gsc_get_cluster`、`gsc_browse_contexts`、`gsc_get_context`、
  `gsc_get_user_profile`、`gsc_watch_changes`、`gsc_draft_brief`、`gsc_propose`。
- **MCP 能力**：stdio + HTTP transport；静态资源 `gsc://profile`、
  `gsc://proposals/pending`、`gsc://index`；资源模板 `gsc://cluster/{id}`、
  `gsc://context/{id}`、`gsc://item/{id}`；部分工具带 `outputSchema` /
  `structuredContent`；Skills over MCP；Tasks 扩展（`gsc_draft_brief`）。
- **SDK**：`sdk/gsc.mjs` 零依赖 fetch client。
- **CLI**：`gsc init` / `link` / `sync-context` / `doctor`（`scripts/gsc-cli.ts`、
  `server/cli/gsc.ts`）。
- **适配器**：Codex、Claude Code、opencode、WorkBuddy 的配置/推送适配。
- **身份**：PAT（read/rw）；CHORD 资源服务器校验已实现（JWT/JWKS、`gsc.read` /
  `gsc.propose`、subject→local user），授权服务器与客户端全流程仍未完成。
- **研究稿**：`AGENT_INTEGRATION_RESEARCH.md` 记录协议世代、宿主差异、MVP 与路线图。

### 主要缺口

- 缺少一份正式的 **Context Interface v1**：读、写、引用、订阅的最小契约和语义。
- 宿主覆盖不完整：Cursor / Codex / Claude Code 的真机全链仍需逐家验证。
- CHORD 只做到资源服务器侧；授权服务器/客户端全流程、多用户与多 Agent 身份仍不完整。
- 工具描述面向人，不完全面向模型；缺少「什么时候不该用」。
- 没有集成一致性测试（同一任务在不同宿主上的行为差异）。
- 没有正式的宿主兼容矩阵与降级策略。
- `gsc_watch_changes` 只有拉取式变更摘要，没有订阅/推送。

### 建议的第一个纵向切片

先冻结一个 **Context Interface v1**，不追求工具数量：

| 能力 | 最小契约 | 验证 |
|---|---|---|
| Discover | 列出可见的 Cluster / Context，带标题、边界、更新时间 | Agent 能选择正确的入口 |
| Read | 读取一个 Cluster / Context 的结构化投影 + 成员 + 引用 | 宿主能解析 `structuredContent` |
| Search | 查询 + 过滤 + 命中原因 + 分页 | 结果可解释、可复跑 |
| Write | 只提交 proposal，返回 pending id | 无直接写入旁路 |
| Reference | 每个条目有稳定 id / URI / 来源 | Agent 能引用而不是复述 |
| Freshness | 返回 `as_of` / `ref` / `stale` | Agent 知道是否过期 |

然后用一家宿主（例如 Codex 或 Cursor）跑一个真实任务，记录：
集成耗时、首次正确率、token 开销、提案接受率、越权次数（应为 0）。

### 验证信号

- 至少 3 个宿主完成一次真实任务，而不是「demo 能跑」。
- 写操作 100% 走 proposal；没有 Agent 直写路径。
- 结构化输出能被宿主正确解析，不需要模型自己拆 JSON 字符串。
- `gsc doctor` 能诊断连通性、scope、工具可见性、上下文包是否过期。
- 同一任务在不同宿主上的结果差异有记录，而不是假设一致。

### 风险

- **工具增殖**：为每个动作加一个 MCP tool，最后模型不会选。
- **宿主碎片化**：一套配置通吃，忽略 Cursor / Codex / Claude Code 的差异。
- **身份复杂度**：OAuth、PAT、CHORD 多套身份并存，审计混乱。
- **协议追赶**：MCP 规范演进快，追版本而不是追能力。
- **接入即结束**：只验证「能连上」，不验证「持续用得好」。

---

## 08. Agent-side Context Runtime — 端侧上下文工具

### 定位

研究 GSC 如何进入 Agent 的实际工作环境，而不只是等待 Agent 主动调用远程 MCP 工具。

### 要解决的问题

- Agent 在本地项目中工作时，如何自动发现相关 Context？
- 是否需要本地 Context Runtime？
- 如何让 Agent 在任务开始时获得必要信息，而不是每次手动搜索？
- 如何处理本地缓存与远程数据的一致性？
- 如何避免把整个 GSC Context 塞进 Agent 的 Context Window？
- 本地 Agent 是否需要专门的 Context Toolset？

### 具体工作

- Local Context Access。
- Context Cache。
- Context Index。
- Local Context Discovery。
- Context Injection。
- Context-aware Workspace。
- Context Change Detection。
- Local Agent Configuration。
- Context Synchronization。
- Local-to-Remote Context Coordination。

### 关键研究问题

1. 本地应该常驻一个 runtime，还是只生成静态上下文包？
2. 缓存什么：投影、成员、原文，还是只缓存引用？
3. 如何判断缓存过期：时间、事件、`ref`、ETag？
4. 任务开始时注入多少信息才合适？
5. 本地索引与远程检索的职责边界是什么？
6. 离线时哪些操作可以只读，哪些必须失败？
7. 如何避免本地形成「第二套记忆库」？

### 当前基础

- `.gsc/project.json`：项目与 Cluster 的绑定，不含秘密。
- `.gsc/context.md`：由 `gsc sync-context` 生成的上下文包，可提交。
- `gsc init` / `link` / `sync-context` / `doctor`。
- `gsc_watch_changes`：按时间拉取 Cluster 级变更摘要，不返回内容。
- MCP 资源模板：按 URI 读取 Cluster / Context / Item。
- `AGENT_INTEGRATION_RESEARCH.md` §9 明确本地边界：凭据、绑定、只读缓存；
  不做本地索引/向量库，不建第二套记忆。

### 主要缺口

- 没有本地缓存层（只缓存上下文包，没有投影快照/ETag）。
- 没有自动发现机制：需要用户/Agent 显式 `gsc link`。
- 没有任务启动时的自动注入策略；依赖 Agent 自己读 `.gsc/context.md`。
- 没有本地变更检测，只能手动 `sync-context` 或调用 `watch_changes`。
- 没有多 Agent 共享本地绑定/凭据的正式约定。
- 没有离线只读的正式行为定义。

### 建议的第一个纵向切片

先定义 **Local Artifact Contract**，不要急着做 daemon：

| 文件/能力 | 内容 | 是否可提交 | 过期策略 |
|---|---|---|---|
| `.gsc/project.json` | API URL、cluster_id、host、linked_at | 可以（无秘密） | 手动 `link` 更新 |
| `.gsc/context.md` | 投影 + 边界 + 先读条目 + `ref` | 可以 | `sync-context` / `doctor` 检查 |
| 凭据 | token / OAuth | 不可以 | 系统密钥链 |
| 缓存 | 投影快照 / ETag | 不可以 | TTL + `ref` 比对 |

然后做一个实验：同一任务，Agent 只读 `.gsc/context.md` vs 读包 + 按需调用 MCP，
比较首次正确率、token、重复读取次数。

### 验证信号

- Agent 在任务开始时拿到「先读这三条」，而不是整个 GSC 库。
- 上下文包带 `ref` / `as_of`，能判断是否过期。
- 远程变化后，`doctor` 或 `sync-context` 能提示并更新。
- 离线时只读最近上下文包；写操作明确失败，不排队。
- 本地没有形成第二套实体库或向量库。

### 风险

- **本地/远程分叉**：缓存长期不更新，Agent 使用陈旧 Context。
- **上下文窗口洪水**：把所有内容注入，反而降低任务质量。
- **隐私**：本地缓存包含敏感内容，提交到仓库或共享给其他 Agent。
- **运行时蔓延**：从 CLI 变成 daemon、索引、向量库，最后变成另一个 GSC。
- **多 Agent 冲突**：同一台机器上多个 Agent 共用绑定/凭据，互相覆盖。

---

## 这一层的完成标准

Phase 03 结束时，至少应能证明：

1. 外部 Agent 能发现、理解、读取、引用 GSC 的 Context，而不是只调一个搜索接口。
2. 写操作只走 proposal；没有直写旁路。
3. 至少 3 个宿主完成真实任务，且行为差异有记录。
4. 本地上下文包能提供任务起点，且不会把整个库塞进上下文窗口。
5. 变更检测、过期提示、离线只读有明确行为。

> 这一层的关键不是「工具数量」，而是「Agent 是否真的把 GSC 当作持续存在的 Context
> Foundation」。评估必须看真实任务，不看 demo。
