# AGENT_INTEGRATION_RESEARCH.md — Agent 集成层研究与规划

Status: `PROPOSED`（研究结论） / `EXECUTED`（§12 P1 MVP + §13 P2 GSC 侧）— 2026-12-01。P1 四项 + P2 GSC 侧（Streamable HTTP / RFC 9728 / CHORD bearer+scope+subject 映射 / CLI --transport=http）已落地。P2 剩余：CHORD 真实上线 + 远程部署 + 在 Cursor/Codex 云端做真机 OAuth（本仓库无法验证）。P3（Skills over MCP：skills/list/get + skill:// 资源）与 P4（Tasks：gsc_draft_brief 异步句柄 + tasks/get/list/result/cancel）已落地；P5（Push/subscriptions）仍待评审（宿主支持未确认）。
范围：GSC 如何被**外部 Agent**（跑在自己的执行环境里）发现、理解、检索、使用、回写、维护上下文。
身份前提（2026-12-01 定）：**OAuth 接 CHORD，GSC 不自建账号体系**；本地单人仍走 PAT。
前置文档：`AGENT_ACCESS_DESIGN.md`（数据契约，`DECIDED`）、`docs/agents/foragents.md`（对外契约面）。
本文只做研究与方案，不动代码。

---

## 1. Executive Summary

**现状**：GSC 有一个能跑的 MCP 服务器（9 个工具 + 2 个 prompt + 2 个 resource，stdio 传输，
单一 Bearer PAT），以及一层 `/api/v1` 别名契约面。它解决的是「Agent 能调到 GSC 的工具」。
它没解决的是：Agent 怎么知道**该调什么**、调到的东西**够不够用**、用完**怎么留下痕迹**、
下次**还能不能接上**。

**三个必须承认的事实**（均已核实，见 §3）：

1. **MCP 协议已经换代。** 当前规范版本是 `2026-07-28`：无状态、按请求协商能力
   （每次请求带 `_meta.io.modelcontextprotocol/*`），**服务器不再主动发起 JSON-RPC 请求**。
   我们的实现仍是 `initialize` → `tools/list` → `tools/call` 的会话模型，属于规范里的
   「旧纪元」，需要向后兼容处理，不是修 bug，而是选一条升级路线。
2. **能力面比我们用的宽。** 规范已有 `outputSchema`/`structuredContent`（结构化输出）、
   `subscriptions`（变更订阅）、以及三个扩展：**Tasks**（长任务）、**Skills over MCP**
   （把工作流指令作为可发现、带校验的资源分发）、**Apps**（内联 UI）。我们的 9 个工具
   全部只有 `content: text`，等于把结构化数据降级成字符串给模型。
3. **宿主差异比想象大。** Cursor 支持 tools/prompts/resources/roots/elicitation/apps，
   允许 `.cursor/mcp.json` 做**项目级**配置与 `${env:...}` 插值；Codex **只有用户级**
   `~/.codex/config.toml`（个别场景可项目级），靠 `enabled_tools` 收窄工具面，OAuth 走
   `codex mcp login`；Claude Code 有 local/project/user 三作用域，项目级 `.mcp.json` 可提交，
   同名冲突按 local > project > user **整份覆盖**（不合并字段）。任何「一套配置通吃」的想法都会失败。

**建议**（§4 详述）：

| 决定 | 内容 | 理由 |
|---|---|---|
| D1 | **不重写 MCP，补三处**：资源模板、结构化输出、HTTP 传输 + OAuth | 已有 9 工具与真链测试可用，重写是浪费 |
| D2 | **Skills over MCP 分发「怎么用 GSC」** | 比 prompts 强：可发现、带清单与摘要、宿主负责校验与审批 |
| D3 | **本地只留凭据 + 项目绑定 + 只读缓存**，不建第二套记忆 | 与创始人「不要本地记忆库」一致 |
| D4 | **Bootstrap 走「生成项目内上下文文件」**，Push 延后 | 所有 coding agent 都读项目文件，这是跨宿主最可靠的注入点 |
| D5 | **写只有一条路**：proposal；challenge 也是 proposal | 提案制是产品铁律，不给 agent 直写能力 |
| D6 | **MVP 只做 4 件事**：资源模板 / 结构化输出 / CLI init / 上下文包 | 其余（Tasks、Apps、Push、OAuth 全流程）排后 |

---

## 2. 任务卡（AGENTS.md §3）

1. **Purpose** — 让任意 coding agent 在不改自己架构的前提下，把 GSC 当作可信的上下文来源与提案出口。
2. **Scope** — 现有 MCP 审计、集成机制比较（MCP/REST/SDK/适配器/CLI）、访问模型、读写流程、
   主动投递、本地边界、集成体验、评估方法、MVP 与路线图。
3. **Interacts with** — `server/mcp/{index,tools}.ts`、`server/router.ts`（v1 别名）、
   `server/authz.ts`、`server/storage/tokens.ts`、`docs/agents/foragents.md`、`AGENT_ACCESS_DESIGN.md`。
4. **Does not own** — Agent 的推理/规划/记忆；任何 Agent 框架；数据库直连；自动落库；外网部署。
5. **User flow** — 用户在项目里跑 `npx gsc init` → 选择要接入的宿主 → 生成配置与上下文包 →
   Agent 启动时读到项目上下文 → 需要更深信息时调 MCP 工具 → 想改 GSC 时提 proposal → 人在 GSC 里裁决。
6. **Minimum** — `gsc init` 生成配置 + `.gsc/context.md`；MCP 补 3 个资源模板与 outputSchema。
7. **Test method** — 三家宿主（Cursor / Codex / Claude Code）各跑一遍 §11 的 E1–E3 实验，
   记录集成耗时、检索精度、token 开销；不以「演示能跑」为验收。

---

## 3. 现有 MCP 实现审计（Research Area A）

### 3.1 实测事实

| 项 | 现状 | 来源 |
|---|---|---|
| 传输 | 仅 **stdio**（`readline` 逐行 JSON-RPC，stdout 保留给协议，日志走 stderr） | `server/mcp/index.ts` |
| 启动方式 | `npm run mcp`（`node --env-file-if-exists=.env.local server/mcp/index.ts`） | `package.json` |
| 工具 | **9 个**：`gsc_get_chunk`/`gsc_list_chunks`/`gsc_search`/`gsc_browse_clusters`/`gsc_get_cluster`/`gsc_browse_contexts`/`gsc_get_context`/`gsc_get_user_profile`/`gsc_propose` | `server/mcp/tools.ts` |
| 工具标注 | 8 读标 `readOnlyHint+idempotentHint`；`gsc_propose` 标非只读、非幂等、非破坏 | 同上 |
| 输出 | **只有 `content: [{type:'text'}]`**，无 `outputSchema`、无 `structuredContent` | `index.ts` 调用回包 |
| prompts | 2 个（`summarize_item`、`review_proposals`） | `index.ts` `MCP_PROMPTS` |
| resources | 2 个（`gsc://profile`、`gsc://proposals/pending`），无模板、无分页 | `index.ts` `MCP_RESOURCES` |
| 认证 | 单一 `Bearer` PAT，从 env 读，所有请求共用一个身份 | `index.ts` `createMcpHandler` |
| 权限 | 依赖 HTTP 层的 `authz`（viewer 由 token 决定）；MCP 侧不做细粒度判定 | `createMcpHandler` → `/api` |
| 错误 | `{kind,message}` → `McpToolError(code)`，HTTP 非 200 与 `ok:false` 都转成工具错误 | `index.ts` |
| 版本面 | `/api/v1` 别名已存在（`router.ts:2034-2035`，`/^\/api\/v1(?=\/|$)/` → `/api`） | `router.ts` |
| 协议版本 | 声明 `capabilities: {tools, prompts, resources}`，走 `initialize` 握手 | `index.ts:106-135` |
| 测试 | `mcp.test.ts`（mock fetch）、`mcp_real.test.ts`（真 router）、`mcp_stdio_e2e.test.ts`（真子进程） | `server/mcp/*.test.ts` |

### 3.2 已经解决的问题（不要动）

- **工具面收敛得对**：9 个工具覆盖「单条 / 列表 / 搜索 / 组 / 组详情 / 视图 / 视图详情 / 画像 / 提议」，
  没有把 CRUD 铺成 30 个工具。
- **唯一写是 proposal**：`gsc_propose` 只产 `pending`，人裁决后才有事实。这与产品铁律一致，且
  让「Agent 能不能写」这个问题在协议层就消失了。
- **stdio 实现干净**：stdout 只走协议、日志走 stderr，这是很多 MCP server 翻车的地方。
- **真链测试存在**：`mcp_real` 用真 router、`mcp_stdio_e2e` 用真子进程，不是全 mock。

### 3.3 未解决的问题（本文要答的）

| # | 问题 | 影响 | 严重度 |
|---|---|---|---|
| A1 | **协议世代落后**：仍是 `initialize` 会话模型，2026-07 规范为无状态按请求协商 | 新宿主按新规范探测时会走兼容分支；`_meta` 字段缺失 | 中（有兼容矩阵兜底） |
| A2 | **输出无结构**：所有结果塞进 text | 模型要自己解析 JSON 字符串；SDK/宿主无法校验；token 浪费 | **高** |
| A3 | **资源面太薄**：只有 2 个固定 URI，没有 `cluster/{id}`、`context/{id}`、条目模板 | Agent 只能靠工具凑，无法「按 URI 引用一份上下文」 | **高** |
| A4 | **无 HTTP 传输**：远程/多用户/云端宿主连不上 | Cursor Cloud、Codex 云端、团队共享全部不可用 | 高 |
| A5 | **单 token 单身份**：无 OAuth、无按用户授权、无 scope 细分 | 多用户场景下所有 agent 共享一个身份，审计失效 | 高 |
| A6 | **无版本契约文档**：v1 别名存在但没写进对外文档与 openapi 标注 | 集成方不知道哪个面是稳定的 | 中 |
| A7 | **无变更感知**：Agent 无法知道「上次读的上下文变了」 | 长期会话里用陈旧上下文，且无提示 | 中 |
| A8 | **无集成引导**：没有 CLI、没有配置生成、没有健康检查 | 接入要手写 JSON，靠文档抄 | **高**（体验） |
| A9 | **工具描述面向人，不面向模型**：描述短、无使用场景、无「什么时候不该用」 | 模型选错工具或重复调用 | 中 |

---

## 4. 集成机制比较（Research Area B）

### 4.1 MCP（保留为主通道）

**规范现状（2026-07-28，已核实）**：

- 基础协议改为**无状态**：每个请求自带 `_meta.io.modelcontextprotocol/protocolVersion`、
  `clientInfo`、`clientCapabilities`；服务器**不再发起** JSON-RPC 请求。
- 服务端能力：resources / prompts / tools；客户端能力：**elicitation**（服务器向用户要补充信息）。
- 工具：`tools/list` 支持分页与缓存（`ttlMs`、`cacheScope`），**工具集可按请求的授权变化**
  （「返回调用者 scope 允许的工具」是被允许的），且**应确定性排序**以提升 prompt cache 命中。
- 结构化输出：`outputSchema` + `structuredContent`；有 schema 时服务器**必须**返回符合的结果。
- 错误分两类：协议错误（JSON-RPC error，模型改不了）vs 执行错误（`isError: true` 且带可纠正信息）。
- 传输：`stdio` 与 `Streamable HTTP`（单端点，POST 携带消息，响应为 JSON 或请求级 SSE）。
- 扩展：**Tasks**（长任务，带轮询/中途输入/持久句柄）、**Skills over MCP**（`skills/list` +
  `skills/get` + `resources/read`，SKILL.md + 清单 + sha256）、**Apps**（内联 UI）。

**对我们的意义**：

- A2 可以用 `outputSchema` 直接修，且**画像投影本来就是 schema 化的**（`four_asks` + `boundary`），
  一拍即合。
- A3 用 **resource templates** 解决：`gsc://cluster/{id}`、`gsc://context/{id}`、`gsc://item/{id}`。
- **Skills over MCP 是 D2 的依据**：把「怎么用 GSC」写成 SKILL.md，宿主能发现、能显示、能审批，
  比 prompts（需要用户手动选）更自动。
- **Tasks 扩展**对应 GSC 的长操作（项目定义起草、批量导入、重算覆盖率），第二阶段再做。

**MCP 的固有局限（必须承认）**：

- 它只解决「模型能调什么」，不解决「模型知不知道要调」。工具发现是被动的（列表塞进上下文）。
- 上下文体积由宿主控制，服务器无法保证「该读的读到了」。
- 跨会话连续性不在协议层，宿主重启即失忆——必须靠外部载体（§7）。

### 4.2 REST API

已有 `/api/*` 与 `/api/v1/*` 别名。价值不在给 agent 用（agent 不会自己发 HTTP），而在：

- 宿主插件 / 自研 agent 的底层；
- `gsc init` 的健康检查与诊断；
- Web UI 与 MCP 共用同一层（已经如此）。

**建议**：把 `/api/v1` 在 `foragents.md` 与 openapi 里**宣布为冻结面**（A6），并加一条守门测试。
不再新增第二套对外 REST。

### 4.3 SDK（要谨慎）

**核心判断：SDK 不是给「Agent」用的，是给「写 Agent 的人」用的。** LLM 不会 import SDK；
它只会看工具描述。所以 SDK 的价值边界是：

| 用 SDK 的人 | 真实收益 |
|---|---|
| 自研 agent / 宿主插件作者 | 类型化调用、重试、分页、错误映射，省 200 行胶水 |
| GSC 自己的 CLI 与 MCP server | 复用同一客户端，避免两套请求逻辑 |
| Agent 使用者 | **零收益**（他们不写代码） |

**结论**：做一个**薄** TypeScript 客户端（`@gsc/client`），Python SDK **不做**——除非出现真实的
Python 侧调用者。理由是 AGENTS.md §7「不无理由加依赖」与「不为一版过度设计」。
SDK 的核心内容：`getContext(id)` / `search(q)` / `propose(...)` / `waitForProposal(id)` + 分页迭代器 +
`GscError`（kind 映射）+ 无状态重试（只对 GET 与幂等写）。

### 4.4 Agent 适配器（逐家核实，2026-12 现状）

| 宿主 | 配置位置 | 传输 | 关键细节 | 对 GSC 的接入动作 |
|---|---|---|---|---|
| **Cursor** | `.cursor/mcp.json`（项目）/ `~/.cursor/mcp.json`（全局）。**Cloud Agents 不读 home** | stdio / SSE / Streamable HTTP | 支持 tools/prompts/resources/roots/**elicitation**/apps；`${env:NAME}`、`${workspaceFolder}` 插值；OAuth 用 PKCE + RFC 9728/8707 + 动态注册；支持静态 `auth.CLIENT_ID`；工具默认需批准；团队可下发 | 项目级配置 + `${env:GSC_TOKEN}`，**绝不写明文 token** |
| **Codex CLI** | `~/.codex/config.toml` 的 `[mcp_servers.NAME]`（用户级；受信任项目可用项目级 `.codex/config.toml`） | stdio / Streamable HTTP | `command/args/env/env_vars/cwd`；`url/bearer_token_env_var/http_headers`；`enabled_tools`/`disabled_tools` 收窄；`required`（缺了会让会话失败）；`startup_timeout_sec`/`tool_timeout_sec`；`codex mcp login` 走 OAuth；skills 在 `~/.codex/skills` 与 `.codex/skills`，`$skill-name` 调用 | 生成 TOML 片段 + `bearer_token_env_var` 指向环境变量；配 `enabled_tools` 只放只读工具 |
| **Claude Code** | local `~/.claude.json`（按项目）/ **project `.mcp.json`（可提交）** / user `~/.claude.json` 顶层 | HTTP（推荐）/ stdio / SSE（弃用）/ ws | 作用域冲突 local > project > user，**整份取用不合并**；`.mcp.json` 里远程必须写 `"type": "http"`；项目服务器首次需批准；OAuth 用会话内 `/mcp` | 写 `.mcp.json` + `"type":"http"`；token 走 header 从 env 取 |
| **通用/自研** | 各自 | 建议 Streamable HTTP | 无统一标准 | 提供 `foragents.md` 一页接入说明 |

**共同点（可直接利用）**：三家都支持 Streamable HTTP、都支持从环境变量取凭据、都能收窄工具集。
**不同点（不能假设一致）**：配置文件位置、作用域语义、是否支持 resources/prompts、
是否支持 elicitation。**这决定了 §9 的适配策略必须是「生成配置」而不是「统一配置」。**

### 4.5 本地运行时 / CLI（要做，但要克制）

**判断：CLI 必须有，但它不是「本地服务」。** 它是一次性命令 + 可选的长驻诊断，不做本地数据库。

| 职责 | 是否属于 CLI | 理由 |
|---|---|---|
| 登录 / 凭据管理 | ✅ | 凭据不能写进仓库；`gsc login` 存到系统密钥链或 `~/.gsc/credentials`（0600） |
| 项目绑定（project → cluster） | ✅ | 一次 `gsc link <cluster>`，写进 `.gsc/project.json`（不含秘密） |
| 生成宿主配置 | ✅ | 读宿主类型，写 `.cursor/mcp.json` / `.codex/config.toml` 片段 / `.mcp.json` |
| 上下文包生成（bootstrap） | ✅ | 生成 `.gsc/context.md`，见 §7.3 |
| 健康检查 / 诊断 | ✅ | `gsc doctor`：连通性、token scope、工具可见性、上下文包是否过期 |
| 本地缓存 | ⚠️ 有限 | 只缓存「上一次的上下文包 + ETag」，用于离线读与快速 diff；不做实体库 |
| 同步 / 后台进程 | ❌ 初期 | 需要常驻就有生命周期问题；先靠命令触发 |
| 检索 / 语义搜索 | ❌ | 检索在服务端，本地不复制索引 |

---

## 5. 建议架构（Research Area C 的前置）

### 5.1 分层

```mermaid
flowchart TB
  subgraph Hosts["Agent 宿主（各自环境）"]
    C[Cursor]:::h
    X[Codex CLI]:::h
    L[Claude Code]:::h
    O[自研 / 其他]:::h
  end

  subgraph Local["本地（每项目）"]
    CLI["gsc CLI<br/>init / link / doctor"]
    CFG[".cursor/mcp.json<br/>.codex/config.toml<br/>.mcp.json"]
    CTX[".gsc/context.md<br/>（bootstrap 包）"]
    CRED["~/.gsc/credentials<br/>（0600，不入库）"]
  end

  subgraph GSC["GSC（本机或远端）"]
    direction TB
    MCP["MCP 端点<br/>stdio / Streamable HTTP"]
    API["/api/v1（冻结面）"]
    AUTHZ["authz<br/>scope + owner + share"]
    PROJ["投影层<br/>four_asks + boundary"]
    DB[(PGlite / Postgres)]
  end

  subgraph Human["人"]
    UI[GSC 界面<br/>提案裁决]
  end

  C -->|stdio| MCP
  X -->|stdio / http| MCP
  L -->|http| MCP
  O -->|http| MCP
  MCP --> AUTHZ --> PROJ --> DB
  API --> AUTHZ
  CLI -->|签配置| CFG
  CLI -->|写包| CTX
  CLI -->|读 token| CRED
  CLI -->|doctor| API
  MCP -->|proposal| UI
  UI -->|裁决| DB
  CTX -.->|启动时读| C
  CTX -.->|启动时读| X
  CTX -.->|启动时读| L
  classDef h fill:#fff,stroke:#bbb
```

### 5.2 三条通道，各管一段

| 通道 | 解决 | 不解决 |
|---|---|---|
| **项目内上下文包**（`.gsc/context.md`） | Agent 启动即知道「这个项目在 GSC 里对应什么、有哪些约定、先看哪几条」 | 实时性、深层检索 |
| **MCP 工具/资源** | 按需深挖：搜索、取单条、取投影、提提案 | 启动时的「知道要调」 |
| **CLI** | 装、连、诊断、升级 | 运行时数据交换 |

**关键设计**：三者共用一个身份（`~/.gsc/credentials` 里的 token），CLI 生成配置时**不复制 token**，
只写 `${env:GSC_TOKEN}` 之类的引用——这样配置文件可以进仓库。

### 5.3 交互序列：一次典型的「Agent 用 GSC」

```mermaid
sequenceDiagram
  participant U as 用户
  participant CLI as gsc CLI
  participant A as Coding Agent
  participant M as GSC MCP
  participant H as 人在 GSC 界面

  U->>CLI: gsc init（选宿主）
  CLI->>CLI: 写 .gsc/project.json + 宿主配置 + context.md
  U->>A: 开始任务
  A->>A: 读 AGENTS.md / .gsc/context.md
  Note over A: 知道项目对应 cluster，含 3 条能力问题
  A->>M: gsc_get_cluster(cluster_id)
  M-->>A: 投影（four_asks + boundary + coverage）
  A->>M: gsc_search("报价口径")
  M-->>A: 命中 3 条（带来源与时间）
  A->>M: gsc_get_chunk(id)
  M-->>A: 正文 + 来源 + 关系
  Note over A: 发现两条材料对同一问题结论冲突
  A->>M: gsc_propose(kind=association, 说明冲突)
  M-->>A: proposal_id, status=pending
  A-->>U: 「我提了一条冲突提案，需要你在 GSC 里裁决」
  U->>H: 看见提案，接受/拒绝
  H-->>M: 落库
```

---

## 6. 上下文访问模型（Research Area C）

### 6.1 五个动作，五种形态

| 动作 | 问题 | 形态 | 实现要点 |
|---|---|---|---|
| **Discover** | 有哪些上下文可用 | `gsc://index` 资源 + `gsc_browse_*` 工具 | 返回**元数据**（标题、类型、成员数、覆盖率、最后更新时间），不返回全文 |
| **Retrieve** | 这次任务该看什么 | 两种：①显式 id（`gsc://cluster/{id}`）②搜索（`gsc_search`） | 二者都要能带 `budget`（见 6.3） |
| **Understand** | 这些信息可信吗、缺什么 | 投影里的 `boundary`（coverage/freshness/scope）+ 每条带 `source`/`status`/`as_of` | `inferred` 必须显式标注，不能混进 confirmed |
| **Continue** | 下次还接得上吗 | `context_ref`（id + version + digest） | 存引用不存快照；过期可检测（§7.4） |
| **Feedback** | 这条不对/过时/矛盾 | `gsc_propose(kind=...)` 的子集：`association`（矛盾）、`metadata`（过时） | 不允许「静默丢弃」；反馈本身是可裁决对象 |

### 6.2 返回结构（建议）

单条（`gsc_get_chunk`）与投影（`gsc_get_cluster`）分开，前者忠于原文，后者是**带边界的解读**。
投影已由 `AGENT_ACCESS_DESIGN.md §1.2` 定义，本文只补三点：

```jsonc
{
  "id": "clu_...",
  "four_asks": { "info": "...", "trajectory": "...", "vision": {"text": "...", "inferred": true} },
  "boundary": {
    "coverage": { "strong": [...], "thin": [...], "absent": [...] },
    "freshness": { "as_of": "2026-11-29T...", "stale": false, "stale_after_days": 30 },
    "scope": { "visible": "owner", "hidden_counts": 0 }
  },
  "context_ref": { "id": "clu_...", "version": "v7", "digest": "sha256:...", "as_of": "..." }
}
```

- `context_ref` 是**新增的连续性地基**：Agent 把它写进自己的会话文件，下次带上即可判断是否过期。
- `digest` 只对投影内容算（成员集合 + 每条 updated_at + 四问文本），不哈希全文——够用且便宜。

### 6.3 Token 预算（这是最容易做砸的地方）

Agent 的上下文窗口是稀缺资源。建议给检索类工具加**显式预算**：

| 参数 | 含义 | 默认 |
|---|---|---|
| `budget_tokens` | 本次返回的 token 上限（服务器粗估） | 4000 |
| `depth` | `summary`（只标题+一句话）/ `normal` / `full`（含正文） | `normal` |
| `include` | `sources` / `relations` / `events` 的开关位 | `sources` |

服务器按预算**截断并声明截断**（`truncated: true, omitted: 12`），而不是悄悄截。
这是「不幻觉式我懂你」在接口层的体现：宁可说「还有 12 条没给」，也不假装完整。

### 6.4 冲突怎么暴露

不合并、不选边。两条材料对同一能力问题给出不同结论时：

- 投影里两条都出现，各自带 `source` 与 `as_of`；
- 加一条 `conflicts: [{ a: item_x, b: item_y, on: "cq_3" }]`；
- Agent 可以据此提问或提 `association` 提案，**但不能自行裁定谁对**。

---

## 7. 读写与提案工作流（Research Area D）

### 7.1 能力分级（不是二元权限）

| 能力 | Agent 能否 | 实现 | 说明 |
|---|---|---|---|
| Read | ✅ | `gsc_get_*` | 受 `authz` 可见性约束；看不到的返回 404 而非 403（不泄露存在性） |
| Search | ✅ | `gsc_search` | 同上；结果按可见性过滤后再分页 |
| Retrieve | ✅ | 资源 URI | 同 Read |
| Propose | ✅ | `gsc_propose` | **唯一写入口**；产 pending |
| Write / Update | ❌ 直接 | — | 只能通过 proposal，人接受后由系统写 |
| Challenge | ✅（作为 proposal） | `gsc_propose(kind=association, ...)` | 「我认为这条与那条矛盾」是一种提案 |
| Confirm | ❌ | — | 确认是人或 GSC 内部管线的动作，不给 agent |

**四类信息在投影里必须可区分**（否则 agent 会一视同仁）：

| 类型 | 标记 | 来源 |
|---|---|---|
| 用户确认 | `status: "confirmed"` | 人接受过的提案 / 手工编辑 |
| 机器提议 | `status: "pending"`，不进投影正文 | proposal |
| 自动抽取 | `origin: "agent"` + `confidence`（可选） | 检测器/LLM |
| 外部来源 | `source: { kind: "web|file|mcp", id }` | ingest |

### 7.2 写回流程（已有实现，本文只补缺口）

```
Agent → gsc_propose → proposals(pending) → 人裁决 → 应用 → events 留痕（含 actor_id）
```

缺口三个：

1. **幂等**：`gsc_propose` 现在无幂等键。同一 agent 重试会造重复提案。
   建议加 `idempotency_key`（agent 生成，服务端按 `(key, target)` 去重 24h）。
2. **冲突检测**：同一 target 上已有 pending 提案时，新提案应返回 `conflict` 并附已有 id，
   而不是并存两条互相矛盾的建议。
3. **回执**：提案创建后，agent 需要一个稳定的「后续怎么看结果」的入口——
   `gsc://proposal/{id}` 资源（返回 status + 裁决时间 + 应用结果摘要）。

### 7.3 Bootstrap 上下文包（`.gsc/context.md`）

这是**跨宿主最可靠的注入方式**：所有 coding agent 都读项目文件（AGENTS.md/CLAUDE.md/规则文件）。

内容（严格控制在 1500 token 内）：

```markdown
# GSC 上下文（自动生成，勿手改）
project: clu_xxx · Novbee 项目    as_of: 2026-12-01T09:00Z    ref: v7/sha256:ab12

## 这个项目在 GSC 里是什么
一句话定义（来自项目定义卡）
边界：不做什么

## 能力问题（覆盖率 2/3）
- [已答] 为什么三个月没拿到付费用户？
- [已答] 两个被否决版本因为什么被否决？
- [未答] 只能保一条证据说明值得做，是哪条？

## 先读这三条
1. 访谈记录·第三轮（2026-11-20，用户）
2. 成本模型 v2（2026-11-24，import）
3. 决策记录：否决硬件方案（2026-11-25，用户）

## 怎么用
- 需要更多：调用 MCP 工具 gsc_search / gsc_get_cluster
- 想改 GSC：只用 gsc_propose，不要假设能直接写
- 本文件由 `gsc sync-context` 生成；过期时 `gsc doctor` 会提示
```

**它不复制正文**，只给指针与元数据。这样即使 agent 不调工具，也知道「该找谁」。

### 7.4 陈旧检测

- 包内 `ref: v7/sha256:ab12`；
- Agent 调工具时带上 `context_ref`，服务端比对当前版本：
  - 一致 → 正常返回；
  - 不一致 → 返回最新投影 + `stale: { previous: "v7", current: "v9", changed: ["members+2","cq_3 answered"] }`；
- 不做静默刷新：**告诉它变了什么**，让 agent 决定要不要重读。

---

## 8. 主动投递（Research Area E）

### 8.1 三种模式，按成本排序

| 模式 | 机制 | 成本 | 建议 |
|---|---|---|---|
| **Bootstrap** | 项目文件 `.gsc/context.md`（§7.3） | 低（一次生成，agent 自己读） | ✅ **MVP 就做** |
| **Pull** | MCP 工具 / 资源，按需 | 低 | ✅ 已有 |
| **Push** | MCP `subscriptions` + 通知；或 CLI 定时同步 | 高（宿主支持不一、token 与隐私成本） | ⏸ 延后 |

### 8.2 为什么 Push 要延后

- **宿主支持度**：`subscriptions/listen` 是新规范能力，Cursor 文档列了 tools/prompts/resources/
  roots/elicitation/apps，**未列出 subscriptions**；Codex/Claude Code 同样未确认。做了可能没人能用。
- **语义问题**：推送什么？「有变化」很容易变成骚扰；「推完整上下文」则是 token 灾难。
- **隐私**：推送等于把 GSC 的变更暴露给一个可能已经关闭的会话。
- **替代**：`gsc doctor`/`gsc sync-context` 手动触发 + Agent 每次取投影时带 `stale` 提示，
  已经覆盖 80% 需求。

### 8.3 若将来做 Push，形态建议

只推**摘要事件**，不推内容：`{ cluster_id, changed: ["members","cq"], at, ref }`，
由 agent 决定是否回来 pull。且必须有 per-agent 订阅开关与静默期。

---

## 9. 本地与远端边界（Research Area F）

| 东西 | 放哪 | 理由 |
|---|---|---|
| 条目、投影、提案、事件 | **只在 GSC** | 单一事实来源 |
| 凭据 | 本地（`~/.gsc/credentials`，0600 或系统密钥链） | 绝不进仓库 |
| 项目绑定（cluster_id ↔ 路径） | 本地 `.gsc/project.json`（可提交，无秘密） | 团队共享同一绑定 |
| 上下文包 | 本地 `.gsc/context.md`（可提交） | 让团队每个人都拿到同一份起点 |
| 缓存 | 本地，**只缓存上下文包与投影快照**，带 ETag | 离线可读、快速 diff；不做实体库 |
| 本地索引 / 向量库 | ❌ 不做 | 与「不建第二套记忆」冲突 |

**多 agent 共享**：同一台机器上的多个 agent 共用一份凭据与绑定；跨用户靠 GSC 的 `shares`
（已实现 `view/edit/manage`）。**不引入本地账号体系**。

**离线**：只读最近的上下文包；写操作一律失败并明确提示（不排队，避免产生第二套待同步队列）。

---

## 10. 集成体验（Research Area G）

### 10.1 一句话目标

```
用户在项目里说：「把这个项目接到我的 GSC，配好。」
Agent 执行：npx gsc init --agent cursor
剩下的它自己做完：绑定、生成配置、生成上下文包、跑健康检查、打印下一步。
```

### 10.2 命令面（最小）

| 命令 | 作用 | 输出 |
|---|---|---|
| `gsc init` | 交互式：选 GSC 地址、登录（浏览器回环或粘贴 token）、选宿主、选 cluster | 写 `.gsc/project.json`、宿主配置、`.gsc/context.md` |
| `gsc link <cluster>` | 只绑定 | 更新 `project.json` + context.md |
| `gsc sync-context` | 重新生成上下文包 | 更新 context.md，打印 `ref` 变化 |
| `gsc doctor` | 连通性 / scope / 工具可见性 / 包是否过期 | 人类可读的健康报告 |
| `gsc uninstall` | 移除生成的配置（保留 GSC 数据） | 干净退出 |

### 10.3 各宿主生成物

- **Cursor**：`.cursor/mcp.json`（stdio 或 http），token 用 `${env:GSC_TOKEN}`；
  另可选写 `.cursor/rules/gsc.md`（三行：先读 `.gsc/context.md`、写只用 proposal）。
- **Codex**：打印 TOML 片段供粘贴（因为我们不改用户的 `~/.codex/config.toml`），
  或 `codex mcp add` 命令行提示；同时给 `enabled_tools` 白名单（只读 7 个）。
- **Claude Code**：`.mcp.json`（`"type": "http"`）+ 提示首次批准；或 `claude mcp add-json`。
- **通用**：写 `AGENTS.md` 片段（若已存在则追加一节，不覆盖）。

### 10.4 安全红线

- 配置文件里**永不出现 token**，只出现 `${env:...}` / `bearer_token_env_var`；
- `gsc init` 打印的指引里不打印 token；
- 登录用**回环回调 + 一次性 code 换 token**，或让用户在自己的设置页复制 PAT（二选一，MVP 用后者）；
- 生成的配置若被提交，泄露的只是引用，不是秘密。

### 10.5 可复制的接入提示词（给 Agent 自己执行）

```
这个项目要接入 GSC（我的上下文基础设施）。
请执行：npx gsc init --agent cursor --project .
然后：
1) 读生成的 .gsc/context.md，把「先读这三条」里提到的条目用 GSC 工具取出来看一遍；
2) 之后凡是需要项目背景，先用 gsc_get_cluster，不要凭记忆猜；
3) 想改 GSC 里的任何内容，只用 gsc_propose，等我裁决。
不要修改 .gsc/context.md（它是生成的）。
```

---

## 11. 评估框架（Research Area H）

### 11.1 六个实验（按性价比排序）

| # | 实验 | 变量 | 主要指标 | 成本 |
|---|---|---|---|---|
| E1 | MCP-only vs MCP + 上下文包 | 有无 bootstrap | 首次任务正确率、无关上下文比例、token 开销 | 低 |
| E2 | 按需检索 vs 任务启动即全量 | 检索时机 | token / 首次正确率 | 低 |
| E3 | 纯文本 vs `structuredContent` | 输出形态 | 解析错误率、重试次数、token | 低 |
| E4 | 无 ref vs 有 `context_ref` | 连续性 | 陈旧上下文使用率、重复读取次数 | 中 |
| E5 | 只读 vs 可控回写 | 写权限 | 提案接受率、误提率、人裁决耗时 | 中 |
| E6 | 单 agent vs 多 agent 共享 | 并发 | 冲突提案数、可见性越权次数（应为 0） | 高 |

### 11.2 指标定义（可算，不靠感觉）

| 指标 | 定义 | 采集方式 |
|---|---|---|
| 集成成功率 | 首次 `gsc doctor` 全绿的比例 | CLI 上报（本地日志） |
| 集成耗时 | 从 `gsc init` 到 doctor 全绿的墙钟时间 | CLI |
| 检索精度@k | 取回条目中「被 agent 实际引用」的比例 | 工具调用日志 + 最终产物引用 |
| 无关上下文比例 | 注入但未被引用的 token / 总注入 token | 同上 |
| Token 开销 | 单任务检索类工具的总 token | 工具回包长度统计 |
| 陈旧率 | 使用 `stale=true` 上下文的会话占比 | `context_ref` 比对 |
| 越权次数 | 返回 200 但内容属于不可见的次数 | 应为 0，靠 authz 测试兜底 |
| 回写正确率 | 提案被接受 / 总提案 | proposals 表 |

### 11.3 不做什么评估

不做「主观 Demo 好看」评分；不做「让 10 个人打分」。以可复算的日志为准。

---

## 12. MVP 范围（建议）

**做（4 件，2–3 天量级）**

1. **资源模板补齐**：`gsc://cluster/{id}`、`gsc://context/{id}`、`gsc://item/{id}`、`gsc://index`（元数据索引）。
2. **结构化输出**：`gsc_get_cluster` / `gsc_get_context` / `gsc_get_user_profile` 加 `outputSchema` + `structuredContent`。
3. **`gsc` CLI 最小集**：`init` / `link` / `sync-context` / `doctor`；只生成配置与上下文包，不常驻。
4. **`/api/v1` 冻结声明**：写进 `foragents.md` + openapi 标注 + 守门测试。

**不做（本轮）**

- Streamable HTTP + OAuth 全流程（要先有远程部署与多用户需求）
- Tasks 扩展（长任务异步化；现在同步 2 秒能出结果）
- Push / subscriptions（宿主支持未确认）
- Python SDK、Apps 扩展、本地缓存实体库

**做完 MVP 的验收**

- 在 Cursor / Codex / Claude Code 三家各接一次，`gsc doctor` 全绿，`gsc_get_cluster` 返回的
  `structuredContent` 能被宿主正确解析（不再是一坨字符串）；
- 一个真实任务（「按 GSC 里这个项目的材料写一份取舍」）能跑完，且引用了上下文包里的「先读这三条」。

---

## 13. 路线图

| 阶段 | 内容 | 依赖 | 风险 |
|---|---|---|---|
| **P1（MVP）** | 资源模板 / 结构化输出 / CLI / v1 冻结 | 无 | 低 |
| **P2** | Streamable HTTP + **OAuth（接 CHORD 作授权服务器，GSC 只做资源服务器）**；Codex/Cursor 远程接入 | 部署形态 + **CHORD sign-in 可用** | 中（令牌校验缓存与 subject 映射是新工作量，授权流本身不在 GSC） |
| **P3** | Skills over MCP：把「GSC 用法」做成 `skill://gsc/*`；宿主支持度待观察 | 宿主支持 skills | 中（支持面窄） |
| **P4** | Tasks 扩展：项目定义起草、批量导入异步化 | 长任务出现 | 低 |
| **P5** | 变更订阅（push 摘要事件）；多 agent 协作 | 宿主支持 subscriptions | 高 |

---

## 14. 开放问题

1. **协议世代**：是否升级到 2026-07 无状态模型，还是继续用 initialize（靠兼容矩阵）？
   升级要重写 handler 的会话状态，但能吃到 `_meta` 能力协商与新扩展。**建议 P2 时一并做。**
2. ~~**多用户身份**：OAuth 由 GSC 自己发令牌，还是接 CHORD？~~
   **已决（2026-12-01，创始人）**：**接 CHORD**。CHORD 是授权服务器（登录页、同意、令牌签发/刷新），
   GSC 只是资源服务器（校验 bearer → 映射 `chord_subject → users.id` → 走现有 authz）。
   本地单人仍用 PAT / `usr_local`，两条通道并存。GSC 不实现授权服务器的发现端点，只暴露
   `/.well-known/oauth-protected-resource`（RFC 9728）指向 CHORD。细节见 `GOALS_2026-11-23.md` 的
   「G11 理解口径」。
3. **`context_ref` 的粒度**：按 cluster 还是按「一次装配」？按装配更精确，但要记录装配快照（成本）。
4. **投影的 `inferred` 边界**：vision/position 目前只能靠 confirmed 或标注推断，agent 会不会误用？
   需要 E4 实验验证。
5. **Skills vs 上下文包**：两者都在做「告诉 agent 怎么用」。是否只保留一个？
   （倾向：上下文包管**项目数据**，Skills 管**操作方式**，不重叠。）

---

## 15. 参考与来源

**协议与规范（一手）**

- MCP Specification `2026-07-28`：https://modelcontextprotocol.io/specification/2026-07-28
- Tools（`outputSchema` / `structuredContent` / annotations / 错误二分）：
  https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- Transports（stdio / Streamable HTTP / 自定义）：
  https://modelcontextprotocol.io/specification/2026-07-28/basic/transports
- Skills over MCP 扩展（SEP-2640，Final）：
  https://modelcontextprotocol.io/extensions/skills/overview
- Extensions 概览（Tasks / Skills / Apps）：
  https://modelcontextprotocol.io/specification/2026-07-28#extensions

**宿主文档**

- Cursor MCP（三种传输、`mcp.json`、`${env:...}` 插值、OAuth/RFC 9728/8707、apps/elicitation）：
  https://cursor.com/docs/context/mcp
- Codex 配置（`[mcp_servers]` 字段、`enabled_tools`、`codex mcp login`、skills 目录）：
  https://developers.openai.com/codex/config-advanced · `codex mcp --help` 实测
- Claude Code MCP（三作用域、`.mcp.json`、`type: http`、`/mcp` 登录）：
  https://code.claude.com/docs/en/mcp

**本仓库**

- `AGENT_ACCESS_DESIGN.md`（数据契约、投影 schema、v1 别名）
- `docs/agents/foragents.md`（对外契约面）
- `server/mcp/{index,tools}.ts`、`server/router.ts`（v1 归一，2034–2035 行）
- `server/authz.ts`、`server/storage/tokens.ts`

**备注（诚实声明）**

- Codex 与 Claude Code 的字段级细节来自官方文档摘要与多来源交叉核对，**未逐字段实测**；
  实施前需按 AGENT_ACCESS_DESIGN §3 的「核对矩阵」再跑一遍真机。
- `subscriptions` 在三家宿主文档中均未明确列出支持，故 P5 标为高风险。

## 16. AI 链接（项目级 / 30 天 / 可撤销）— 2026-12-01 落地

普通用户不装 agent 也能用：每个项目一条只读 Markdown 链接，丢给网页版 AI 读取。
创始人拍板范围：项目级、30 天、可撤销。

| 项 | 实现 |
|---|---|
| 创建 | `POST /api/clusters/:id/ai-links`（owner/manage）；返回一次性 `token` 与 `url_path` |
| 公开页 | `GET /p/<token>` → `text/markdown`，含四问 + 边界 + 前 10 条材料 + as_of |
| 撤销 | `DELETE /api/clusters/:id/ai-links/:id`，立即 404 |
| 列表 | `GET /api/clusters/:id/ai-links`（含 access_count / last_access_at，可审计） |
| 存储 | `share_links` 表只存 token 的 SHA-256；明文只在创建时返回一次 |
| 防护 | `no-store`、`noindex, nofollow, noarchive`、`no-referrer`、每链接 60 次/分钟 |

边界：页面不含正文（只有标题与来源）、不含 pending 提案、推断内容显式标注。
