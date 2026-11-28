# AUTH_AND_PIPELINES_PLAN — 上手门槛 · 登录计划 · Pipeline 总账

Status: `PROPOSED` — 2026-11-28。三部分：① 上手门槛诊断 ② 登录计划（含 CHORD 身份/数据共享决策）
③ Pipeline 汇总（已有 13 条 / 待设计 8 条）。依据：VISION_MVP_AUDIT（三承重）+ Thylas 身份契约 + 本仓实测。

## 0. 结论先行

1. **登录不要自己做**：Thylas 已立原则——「CHORD owns sign-in. 产品永不实现密码流，只读会话 cookie」。
   GSC 当前的登录页是**假验证**（收密码但不存不验，注册只存 name）——先修成"诚实入口"，再接 CHORD 会话。
2. **数据库：共享身份，不共享业务数据**。一个已验证邮箱 = 一个 CHORD 身份；各产品只存 `chord_user_id`，
   业务表（items/clusters/proposals）留在各自库。理由见 §2.2 对比表。
3. **上手门槛的真源头不是登录页，是"进去之后什么都没有"**：空库 + LLM 401 + 无不导入向导——
   登录只是第一道，首启和数据导入才是主战场。优先级见 §4。

## 1. 上手门槛诊断（按实际影响排序，全部附今日证据）

| # | 卡点 | 今天的实际行为 | 证据 |
|---|---|---|---|
| 1 | **进去没东西** | 新用户落在一个 3 条 items / 0 个确认画像的空仪表盘 | VISION_MVP_AUDIT §2 |
| 2 | **第一次生成就失败** | 任何 Agent 动作走 `LLM 401 → fallback`，任务卡上写「分析融合 失败(LLM 不可用)」 | `/api/llm/check` 401 |
| 3 | **登录是假的** | 登录页要邮箱+密码，但 `POST /api/users` 只收 name；密码不存不验；无 session 校验 | `server/router.ts:1421` · `LoginPage.tsx:40` |
| 4 | **数据进不来** | 唯一进口是 CLI（gsc-push）或 API；没有拖拽/粘贴/连接来源的向导 | schedules 0 / sources 0 |
| 5 | **概念门槛** | Cluster/Tag/Context 三组织概念，Context 已从 UI 撤（D-116）但 API 还在 | D-116 |

## 2. 登录计划

### 2.1 一条原则（沿用 Thylas，不另起一套）

> 「CHORD owns sign-in. Thylas never implements password flows; it only reads a session cookie.
> Until the IdP is reachable an explicit dev stand-in is used.」 —— `Thylas/src/lib/session.ts`

GSC 照抄这条：**不做密码流、不做找回密码、不存密码哈希**。产品只做两件事：
① 读会话（`/api/session`）② 没会话时给一个诚实的入口页（CHORD 跳转 / 本地预览）。

### 2.2 CHORD 数据共享决策（你正在考虑的）

| 方案 | 共享什么 | 好处 | 代价 | 判 |
|---|---|---|---|---|
| A 单库多租户（加 product 列） | 身份 + 全部业务表 | 跨产品 join 最直接 | **爆炸半径=全产品**（一条坏迁移全挂）· GSC 存的是用户全量个人信息，与画布的隐私等级不同 · 发布节奏被绑死 | ✗ |
| **B 身份共享 · 业务分离** | **只共享 CHORD 身份**（user_id + 唯一 email） | 边界清晰 · 各产品独立发布/独立部署/可私有化 · 隐私最小化 · 身份可演进（换 IdP 不改产品） | 跨产品读数据要走 API + 用户授权（这本来就是想要的边界） | **✓ 推荐** |
| C 完全独立 | 无 | 零耦合 | 用户每个产品一套账号；未来联动要重做身份 | ✗（除非产品线永不联动） |

**统一邮箱的判断：要，但只做"身份锚点"**
- 一个**已验证邮箱 = 一个 CHORD 身份**（唯一约束）；Google/GitHub/X 等 OAuth 都绑定到这个身份上。
- 同一邮箱的两种登录方式 → 同一人（前提：邮箱已验证，否则可被抢注）。
- **产品内不重复存 email**：只存 `chord_user_id`；展示用值时从身份服务取（或存一份只读快照，随身份变更刷新）。
- 每个产品有自己的 **product profile**（显示名/头像/偏好），不放进身份库。

### 2.3 GSC 身份契约（镜像 Thylas，未来换 CHORD 实现不动产品）

```
GET /api/session
  cookie: gsc_session（CHORD 签发；开发态 dev stand-in = dev:<userId>）
  → { ok: true, user: { id, email?, workspaceIds? } }
  → 401 unauthorized（无会话）/ 503 not_configured（IdP 未接）
```
- 前端 gate 改用 session 判定（替换今天的 `localStorage['gsc.session']`）。
- **dev stand-in 必须显式**：`gsc_session=dev:usr_local`，界面上标注「本地预览模式」，不能假装已登录。

### 2.4 四阶段（每阶段可上线、可回退）

| 阶段 | 做什么 | 验收 | 量 |
|---|---|---|---|
| **G0 诚实入口** | ✅ 已落（2026-11-28）：登录页移除密码框与密码必填校验；加 "Local preview — CHORD sign-in is coming. Data stays on this machine; identities are local only."；收据改名 "Local preview identity created" | 无密码输入（DOM 探针 hasPassword=false）· local-login.png | 0.5 天 |
| **G1 读会话** | 新增 `GET /api/session`（dev stand-in）；前端 gate 换成 session；本地绑定文件退役为 dev 种子 | 清 cookie→401→进登录页；dev 可继续 | 1 天 |
| **G2 数据归属** | items / tag_values / proposals 加 `owner_id`（默认回填 `usr_local`）；所有查询按 viewer 过滤；PAT 绑定 user；clusterShares 扩为通用 share | 两个 user 数据互不可见（新测试） | 2–3 天 |
| **G3 CHORD SSO** | 接真实 CHORD 身份（共享 cookie 域或 OIDC）；`gsc_session` 换成 CHORD 签发 | 跨产品一次登录 | 待 CHORD IdP |

安全底线：密码永不落地；会话 cookie `httpOnly + SameSite=Lax`；PAT 按 user 绑定可撤销；
本地预览模式显式标注"不可远程访问"。

## 3. Pipeline 总账

### 3.1 已有（13 条，状态按 11-28 实测）

| # | Pipeline | 触发 | 现状 |
|---|---|---|---|
| 1 | 采集 ingest（batch + gsc-push CLI） | API/CLI | ✅ 代码 · **运行空转**（sources 0） |
| 2 | Light Up 五步（切块→命名→分类→关联→提案） | 手动/采集 | ✅（LLM 腿 401 降级） |
| 3 | 语义标题 titler（三态：规则名→提案→确认） | ensure-titles | ✅ 代码 · LLM 401 降级 |
| 4 | Meta-tag 检测五维轮（dedupe/metadata/association/meta_tag/discovery） | detect/ingest 钩子 | ✅ 规则腿跑 · LLM 腿 401 |
| 5 | 归块 cluster（同名归并 + 提案） | 检测/手动 | ✅ |
| 6 | 初始画像（锚点/伴灵名/打标提案） | `/api/profile/init` | ✅ |
| 7 | 画像投影（四问 + boundary） | `/api/v1/clusters/:id/profile` | 🟡 仅 cluster · context 未同构 |
| 8 | 对话（指令→计划→任务卡→阶段→DSL→写前确认） | chat 发送 | ✅ 骨架 · fallback 计划 |
| 9 | 采集调度（schedules → worker） | 定时 | ✅ 代码 · 0 条 schedule |
| 10 | 导出 / 同步 | sync 页 | ✅ |
| 11 | 分享 / 权限（cluster shares） | 详情页 | ✅（仅 cluster 级） |
| 12 | 语音 TTS / X OAuth | 屏 3 / 屏 1 | ✅ 管线 · 两把 key 未配 |
| 13 | 模型配置健康（check + 状态灯） | Composer | ✅（但 401 时仍可能显示灰/绿，见审计 P0-1） |

### 3.2 待设计（8 条，按上手门槛优先级排序）

| # | Pipeline | 解决什么门槛 | 批 |
|---|---|---|---|
| **P1** | **首启引导**：首屏不是空仪表盘，是「从哪开始？」+ 三个入口（拖文件 / 粘链接 / 连 X） | 卡点 1 | C |
| **P2** | **导入向导**：拖文件/粘 URL/接来源 → 预览切块 → 一键进库（复用 ingest） | 卡点 4 | D |
| **P3** | **身份/会话**（§2.3-2.4） | 卡点 3 | A |
| **P4** | **数据归属**（owner_id + 过滤） | 多用户前必做 | B |
| **P5** | **采集调度**：来源登记→定时→增量→检测钩子 | 让「持久」成立 | E |
| **P6** | **画像校准**：placeholder 碎片点开→补全→提案 | 画像从空到有 | F |
| **P7** | **Benchmark**：golden 集→评分→回归（两份文档仍 PROPOSED） | 对话质量基线 | G |
| **P8** | **备份/迁移**：PGlite→PG、快照导出 | 数据安全感 | H |

## 4. 上手路径（5 分钟，具体场面——这是门槛的验收）

```
打开 → 「一个邮箱继续」（或本地预览，界面明示）
     → 首屏：「我们从哪里开始认识你？」+ 三个大按钮（拖文件 / 粘链接 / 连 X）
     → 选一个：拖进 3 个 md 文件 → 60 秒（切块+命名+归块走后台）
     → 「我看到这些」：3 张候选卡 + 画像页长出 3 条待确认断言
     → 第一张提案卡：✓ 用这个
     → 回到首页：历史记录第一行「你写下了…」，画像碎片不再全是虚线
全程零配置——不让用户填 API key（默认托管模型，见待拍板 3）
```

## 5. 待你拍板（三点）

1. **身份方案 B 确认？**（身份共享 / 业务数据分离 / 一个已验证邮箱=一个 CHORD 身份）
2. **G1 直接镜像 Thylas 的 `/api/session` 契约？**（同协议换实现，未来 CHORD 上线产品零改动）
3. **首启要不要托管默认模型？**（不填 key 就能用，是降低门槛的关键一步；涉及成本与限流策略）


---

# 附录 A：Pipeline 总账 v2（按域，2026-11-28）

**已有 10 条**（代码在；状态按本地实测）：

| 域 | Pipeline | 输入→输出 |
|---|---|---|
| 入口 | 采集 ingest（batch/URL/CLI） | 文档/URL → source + item + 归块提案 |
| 入口 | 采集调度（schedules→worker） | 定时 → 增量 ingest（0 条 schedule，未运行） |
| 理解 | Light Up 五步 | 原文 → 切块/命名/分类/关联/提案 |
| 理解 | 语义标题 titler | 节点 → 三态标题（规则名→提案→确认） |
| 理解 | 五维检测 | 检测轮 → dedupe/metadata/association/meta_tag/discovery 提案 |
| 理解 | 归块 cluster | 同名归并 + 归块提案 |
| 画像 | 初始画像 init | 源条目 → 锚点/伴灵名/打标提案 |
| 画像 | 画像投影 | cluster → 四问+boundary（context 未同构） |
| 供给 | 对话管线 | 指令 → 计划 → 任务卡 → 阶段 → DSL → 写前确认 |
| 供给 | MCP/REST + @ 引用 | 9 工具读出 / @ 引用 + 提案裁决卡 |

**待设计 13 条**（按挡住上手门槛的顺序）：

| # | 域 | Pipeline | 挡什么 | 优先级 |
|---|---|---|---|---|
| 1 | 身份 | **本地数据认领**：首次登录把 `usr_local` 的数据归到账户（merge 而非丢） | 用户换身份不丢数据 | P0 |
| 2 | 入口 | **导入向导**：多文件/粘 URL → 预览切块 → 确认入 | 数据进不来（目前单文件裸拖） | P0 |
| 3 | 身份 | **会话**（`/api/session` + dev stand-in，镜像 Thylas） | 假登录 | P0 |
| 4 | 身份 | **数据归属**（owner_id + 查询过滤 + PAT 绑 user） | 多用户隔离 | P0 |
| 5 | 入口 | **首启引导**：首屏「从哪开始？」三入口（拖文件/粘链接/连 X） | 进去没东西 | P0 |
| 6 | 理解 | **关系抽取**：自动发现条目间 relations（支持/挑战/派生）→ 提案 | 洞见=看见新连接，现在全靠手建 | P1 |
| 7 | 画像 | **画像校准**：placeholder 点开→补全→提案；reject 留痕「禁止再犯」 | 画像从空到有 | P1 |
| 8 | 画像 | **覆盖度刷新**：boundary 的 coverage/freshness 何时重算与衰减 | 画像会过期而不自知 | P1 |
| 9 | 供给 | **跨产品授权 scope**（gsc.profile.read 等） | Thylas 读 GSC 画像的边界 | P1 |
| 10 | 身份 | **CHORD SSO**（OIDC / 共享 cookie） | 跨产品一次登录 | P2 |
| 11 | 质量 | **benchmark**：golden 集→评分→回归 | 对话质量无基线 | P2 |
| 12 | 运维 | **备份/迁移**：PGlite→PG、快照导出 | 数据安全感 | P2 |
| 13 | 运维 | **事件审计视图**：events 已有，缺统一时间线/导出 | 可解释性 | P2 |

# 附录 B：CHORD AI 账户方案 v1（设计，落地排在本地完整化之后）

## B1 一句话

**一个已验证邮箱 = 一个 CHORD 账户。账户只证明"你是谁"，不存任何产品的业务数据。**

## B2 账户库（独立共享，只此一处）

| 表 | 字段（核心） | 说明 |
|---|---|---|
| `accounts` | `id`, `primary_email`（**唯一、已验证**）, `status`, `created_at` | 账户主体；邮箱是身份锚点 |
| `identities` | `account_id`, `provider`(google/github/x/wechat), `subject`, `email_at_link` | OAuth 绑定；一个账户可多绑定 |
| `sessions` | `account_id`, `refresh_token_hash`, `ua`, `expires_at` | 会话；cookie 只存 opaque token |
| `verifications` | `email`, `code_hash`, `purpose`, `expires_at` | 邮箱验证码（一次性） |

## B3 产品侧只存两样

1. `.chord_account_id`（外键引用，主键之一）
2. 产品自己的 `profile`（显示名/头像覆盖/偏好）——产品可以改，账户不动

**不存**：email、密码、OAuth 密码、身份 token（产品要调第三方 API（如 X），用产品自己的 `oauth_tokens`，与登录身份解耦）。

## B4 登录方式（CHORD owns sign-in）

- **主**：邮箱一次性验证码（magic code / OTP）——无密码、无找回密码、实现最便宜。
- **次**：Google / GitHub / X OAuth → 绑定到同一账户（**邮箱已验证才允许合并**，防抢注）。
- **未来**：passkey。
- **永不做**：密码、安全问题、密保。

## B5 跨产品体验

- 统一 auth 子域（如 `auth.chord.ai`）+ OIDC 回调，各产品只做「跳转/读 token」，避免第三方 cookie 限制（Safari ITP）。
- 一次登录，各产品免登（SSO）；登出吊销 session 全产品生效。
- 产品 onboarding 只做**产品自己的部分**（GSC=源连接），名字/头像从账户来。

## B6 数据边界（回答"共享多少"）

- **账户库共享**（accounts/identities/sessions）——这是唯一共享库。
- **业务库不共享**：GSC 的 items/clusters/画像留在 GSC 库；Thylas 的画布留 Thylas。
- **跨产品读**：走产品 API + 用户授权 scope（如 `gsc.profile.read`），**不共享 DB**。
- 理由：爆炸半径/隐私等级（GSC 是全量个人信息）/发布节奏独立。

## B7 迁移与风险

| 事项 | 方案 |
|---|---|
| 本地数据 → 账户 | **认领 pipeline**（附录 A #1）：首次登录弹「把本机数据归到这个账户？」→ 迁移 owner_id |
| 账户删除 | 产品数据 soft-delete 30 天，账户 hard-delete 后不可恢复 |
| 邮箱抢注 | 邮箱必须验证；OAuth 合并要求已验证 |
| 开发态 | `dev:<userId>` stand-in 显式标注，永不上线生产 |
| 计价（未来） | 计费主体=账户（credits/订阅挂账户，不挂产品） |

## B8 与现码的距离

今天：`users(id,name)` · 无 email/密码/会话 · viewer=本地绑定文件 · 业务表零 owner 列。
落地顺序：G1 session 契约 → G2 owner_id → G3 CHORD OIDC → 认领 pipeline（#1）。
