# AUTH_AND_PIPELINES_PLAN — 上手门槛 · 登录计划 · Pipeline 总账 · CHORD 账户方案

Status: `PROPOSED` — 2026-11-28（v2：合并重复清单，pipeline 总账按域重排；CHORD 账户方案入正文）。
依据：VISION_MVP_AUDIT（三承重）+ Thylas 身份契约（`src/lib/session.ts`）+ 本仓实测。

## 0. 结论先行

1. **登录不要自己做**：Thylas 已立原则——「CHORD owns sign-in. 产品永不实现密码流，只读会话 cookie」。
   GSC 原有登录页是**假验证**（收密码但不存不验）——已修成"诚实入口"（§2.4 G0）。
2. **数据库：共享身份，不共享业务数据**。一个已验证邮箱 = 一个 CHORD 账户；各产品只存
   `chord_account_id` + 自己的 profile，业务表（items/clusters/proposals）留在各自库（§2.2/§4.6）。
3. **上手门槛的真源头不是登录页，是"进去之后什么都没有"**：空库 + LLM 401 + 无导入向导。
   登录只是第一道，首启与导入才是主战场（§1 排序、§3 待设计 13 条）。

## 1. 上手门槛诊断（按实际影响排序，附今日证据）

| # | 卡点 | 今天的实际行为 | 现状 |
|---|---|---|---|
| 1 | **进去没东西** | 新用户落在 3 条 items / 0 个确认画像的空仪表盘 | 未解（需首启引导 + 数据） |
| 2 | **第一次生成就失败** | 任何 Agent 动作 `LLM 401 → fallback`，任务卡写「失败(LLM 不可用)」 | 未解（key 实锤无效：mimo 401 / anthropic 403） |
| 3 | **登录是假的** | 收密码但不存不验；`POST /api/users` 只收 name；无 session | ✅ **已修**（G0 诚实入口，DOM 探针 hasPassword=false） |
| 4 | **数据进不来** | 唯一进口是 CLI/API；文件导入曾"裸建 item"不走管线 | 🟡 **部分已修**：文件导入改走真 ingest（切块/来源/归块提案）；缺多文件/URL 向导 |
| 5 | **概念门槛** | Cluster/Tag/Context 三概念，Context 已撤 UI（D-116）但 API 在 | 未解（§5 路径用"从哪开始"消解） |

## 2. 登录计划

### 2.1 一条原则（沿用 Thylas，不另起一套）

> 「CHORD owns sign-in. Thylas never implements password flows; it only reads a session cookie.
> Until the IdP is reachable an explicit dev stand-in is used.」 —— `Thylas/src/lib/session.ts`

GSC 照抄：**不做密码流、不做找回密码、不存密码哈希**。产品只做两件事：① 读会话（`/api/session`）
② 没会话时给诚实入口页（CHORD 跳转 / 本地预览）。

### 2.2 数据共享决策

| 方案 | 共享什么 | 好处 | 代价 | 判 |
|---|---|---|---|---|
| A 单库多租户（加 product 列） | 身份 + 全部业务表 | 跨产品 join 最直接 | **爆炸半径=全产品** · GSC 存全量个人信息，隐私等级与画布不同 · 发布节奏被绑死 | ✗ |
| **B 身份共享 · 业务分离** | **只共享 CHORD 账户** | 边界清晰 · 独立发布/部署/可私有化 · 隐私最小化 · 换 IdP 不改产品 | 跨产品读走 API+授权（正是想要的边界） | **✓ 推荐** |
| C 完全独立 | 无 | 零耦合 | 用户每产品一套账号；未来联动重做身份 | ✗ |

**统一邮箱：要，但只做身份锚点**——一个**已验证**邮箱=一个 CHORD 账户（唯一约束）；
OAuth 全绑到该账户；**产品内不存 email、不存密码**；各产品有自己的 profile（显示名/头像/偏好）。

### 2.3 GSC 身份契约（镜像 Thylas，未来换 CHORD 实现不动产品）

```
GET /api/session
  cookie: gsc_session（CHORD 签发；开发态 dev stand-in = dev:<userId>）
  → { ok: true, user: { id, email?, workspaceIds? } }
  → 401 unauthorized（无会话）/ 503 not_configured（IdP 未接）
```
前端 gate 改用 session 判定（替换 `localStorage['gsc.session']`）；dev stand-in 必须显式
（`gsc_session=dev:usr_local` + 界面标注「本地预览」），不假装已登录。

### 2.4 四阶段

| 阶段 | 做什么 | 验收 | 状态 |
|---|---|---|---|
| **G0 诚实入口** | 去密码框/校验；"Local preview — CHORD sign-in is coming…"；收据改 Local preview identity | DOM hasPassword=false · local-login.png | ✅ 2026-11-28 |
| **G1 读会话** | `GET /api/session`（dev stand-in）；gate 换 session；本地绑定文件退役为 dev 种子 | 清 cookie→401→登录页；dev 可继续 | 待做（1 天） |
| **G2 数据归属** | items/tag_values/proposals 加 `owner_id`（回填 usr_local）；查询按 viewer 过滤；PAT 绑 user；clusterShares 扩通用 share | 两 user 互不可见（新测试） | 待做（2–3 天） |
| **G3 CHORD SSO** | 接真 CHORD 身份（OIDC / 共享 cookie 域） | 跨产品一次登录 | 待 CHORD IdP |

安全底线：密码永不落地；cookie `httpOnly + SameSite=Lax`；PAT 按 user 可撤销；本地预览显式标注。

## 3. Pipeline 总账（按域）

### 3.1 已有 10 条（代码在；状态按 11-28 本地实测）

| 域 | Pipeline | 输入 → 输出 | 状态 |
|---|---|---|---|
| 入口 | 采集 ingest（batch/URL/CLI） | 文档/URL → source + item + 归块提案 | ✅ 代码 · 运行空转（sources 0） |
| 入口 | 采集调度（schedules→worker） | 定时 → 增量 ingest | ✅ 代码 · 0 条 schedule |
| 理解 | Light Up 五步 | 原文 → 切块/命名/分类/关联/提案 | ✅（LLM 腿 401 降级） |
| 理解 | 语义标题 titler | 节点 → 三态标题（规则名→提案→确认） | ✅ 代码 · LLM 401 |
| 理解 | 五维检测 | 检测轮 → dedupe/metadata/association/meta_tag/discovery 提案 | ✅ 规则腿 · LLM 腿 401 |
| 理解 | 归块 cluster | 同名归并 + 归块提案 | ✅ |
| 画像 | 初始画像 init | 源条目 → 锚点/伴灵名/打标提案 | ✅ |
| 画像 | 画像投影 | cluster → 四问 + boundary | 🟡 仅 cluster（context 未同构） |
| 供给 | 对话管线 | 指令 → 计划 → 任务卡 → 阶段 → DSL → 写前确认 | ✅ 骨架 · fallback 计划 |
| 供给 | MCP/REST + @ 引用 | 9 工具读出 / @ 引用 + 提案裁决卡 | ✅ |

### 3.2 待设计 15 条（按挡住上手门槛排序）

| # | 域 | Pipeline | 挡什么 | 优先级 |
|---|---|---|---|---|
| 1 | 身份 | **本地数据认领**：首次登录把 `usr_local` 数据归到账户（merge 不丢） | 换身份丢数据 | P0 |
| 2 | 入口 | **导入向导**：多文件/粘 URL → 预览切块 → 确认入 | 数据进不来 | P0 |
| 3 | 身份 | **会话**（`/api/session` + dev stand-in，见 §2.3） | 假登录 | P0 |
| 4 | 身份 | **数据归属**（owner_id + 过滤 + PAT 绑 user） | 多用户隔离 | P0 |
| 5 | 入口 | **首启引导**：首屏「从哪开始？」三入口（拖文件/粘链接/连 X） | 进去没东西 | P0 |
| 6 | 理解 | **关系抽取**：自动发现条目间 relations（支持/挑战/派生）→ 提案 | **洞见=看见新连接，现在全靠手建（本次新发现）** | P1 |
| 7 | 画像 | **画像校准**：placeholder 点开→补全→提案；reject 留痕「禁止再犯」 | 画像从空到有 | P1 |
| 8 | 画像 | **覆盖度刷新**：boundary 的 coverage/freshness 何时重算/衰减 | 画像过期不自知 | P1 |
| 9 | 供给 | **跨产品授权 scope**（`gsc.profile.read` 等） | 跨产品读画像的边界 | P1 |
| 10 | 身份 | **CHORD SSO**（OIDC/共享 cookie） | 跨产品一次登录 | P2 |
| 11 | 质量 | **benchmark**：golden→评分→回归（两份文档仍 PROPOSED） | 对话无基线 | P2 |
| 12 | 运维 | **备份/迁移**：PGlite→PG、快照导出 | 数据安全感 | P2 |
| 13 | 运维 | **事件审计视图**：events 已有，缺统一时间线/导出 | 可解释性 | P2 |
| 14 | 协作 | **共享单元与成员**：统一 `shares(scope_type, scope_id, user_id, role)` + 类别注册（项目是第一类）+ view/edit/manage + `events.actor_id` + 动态 | 共同的项目；类别可扩展（G9；C0 不依赖登录） | P1 |
| 15 | 生成 | **项目生成器**：CQ 面 → 实体地图 → 覆盖率门 → 增量演化（`PROJECT_GENERATOR_PIPELINE_DESIGN.md`） | 项目从「一堆材料」变成「能回答问题的结构」（G10） | P1 |

## 4. CHORD 账户方案 v1（设计，落地排在本地完整化之后）

### 4.1 一句话

**一个已验证邮箱 = 一个 CHORD 账户。账户只证明"你是谁"，不存任何产品的业务数据。**

### 4.2 账户库（唯一共享库，四张表）

| 表 | 核心字段 | 说明 |
|---|---|---|
| `accounts` | `id`, `primary_email`（唯一·已验证）, `status`, `created_at` | 账户主体；邮箱是身份锚点 |
| `identities` | `account_id`, `provider`(google/github/x/wechat), `subject`, `email_at_link` | OAuth 绑定；一账户可多绑 |
| `sessions` | `account_id`, `refresh_token_hash`, `ua`, `expires_at` | 会话；cookie 只存 opaque token |
| `verifications` | `email`, `code_hash`, `purpose`, `expires_at` | 邮箱验证码（一次性） |

### 4.3 产品侧只存两样

1. `.chord_account_id`（外键引用，主键之一）
2. 产品自己的 `profile`（显示名/头像覆盖/偏好）——产品可改，账户不动

**不存**：email、密码、OAuth 密码、身份 token。产品要调第三方 API（如 X），用产品自己的
`oauth_tokens`，与登录身份解耦。

### 4.4 登录方式（CHORD owns sign-in）

- **主**：邮箱一次性验证码（magic code / OTP）——无密码、无找回、实现最便宜。
- **次**：Google / GitHub / X OAuth → 绑定到同一账户（**邮箱已验证才允许合并**，防抢注）。
- **未来**：passkey。
- **永不做**：密码、安全问题、密保。

### 4.5 跨产品体验

- 统一 auth 子域（如 `auth.chord.ai`）+ OIDC 回调；产品只做「跳转/读 token」——
  避开 Safari 第三方 cookie 限制。
- 一次登录全产品免登；登出吊销 session 全产品生效。
- 各产品 onboarding 只做自己的部分（GSC=源连接），名字/头像从账户来。

### 4.6 数据边界（回答"共享多少"）

- **共享：账户库**（accounts/identities/sessions）——唯一共享库。
- **不共享：业务库**——GSC 的 items/clusters/画像留 GSC；Thylas 的画布留 Thylas。
- **跨产品读**：走产品 API + 用户授权 scope，不共享 DB。
- 理由：爆炸半径 / 隐私等级（GSC 是全量个人信息）/ 发布节奏独立。

### 4.7 迁移与风险

| 事项 | 方案 |
|---|---|
| 本地数据 → 账户 | **认领 pipeline**（§3.2 #1）：首次登录弹「把本机数据归到这个账户？」→ 迁移 owner_id |
| 账户删除 | 产品数据 soft-delete 30 天，账户 hard-delete 后不可恢复 |
| 邮箱抢注 | 邮箱必须验证；OAuth 合并要求已验证 |
| 开发态 | `dev:<userId>` stand-in 显式标注，永不上线生产 |
| 计价（未来） | 计费主体=账户（credits/订阅挂账户，不挂产品） |

### 4.8 与现码的距离

今天：`users(id,name)` · 无 email/密码/会话 · viewer=本地绑定文件 · 业务表零 owner 列。
落地顺序：G1 会话契约 → G2 owner_id → G3 CHORD OIDC → 认领 pipeline。

## 5. 上手路径（5 分钟，具体场面——门槛的验收）

```
打开 → 「一个邮箱继续」（或本地预览，界面明示）
     → 首屏：「我们从哪里开始认识你？」+ 三个大按钮（拖文件 / 粘链接 / 连 X）
     → 选一个：拖进 3 个 md 文件 → 60 秒（切块+命名+归块走后台）
     → 「我看到这些」：3 张候选卡 + 画像页长出 3 条待确认断言
     → 第一张提案卡：✓ 用这个
     → 回到首页：历史记录第一行「你写下了…」，画像碎片不再全是虚线
全程零配置——不让用户填 API key（默认托管模型，见 §6-3）
```

## 6. 待拍板（三点）

1. **身份方案 B 确认？**（身份共享 / 业务数据分离 / 一已验证邮箱=一 CHORD 账户）
2. **G1 直接镜像 Thylas 的 `/api/session` 契约？**（同协议换实现，CHORD 上线产品零改动）
3. **首启要不要托管默认模型？**（不填 key 就能用——门槛关键一步；涉及成本与限流）

## 7. 落地记录（2026-11-28）

- G0 诚实入口：登录页去假密码 + Local preview 明示（`local-login.png`，DOM 探针 hasPassword=false）。
- 文件导入改走真 ingest 管线（`/api/ingest/batch` client=manual）——真链 1 篇 → item + source，
  新条目出现在「原始信息」（`local-raw.png`）。
- 全量 266+1skip/267 绿 · lint 0。

### 7.1 检测管线修复（同日，实测驱动）

真实材料 20 条导入后，检测报告与数据不一致，查出三个断点（都在 `server/agent/detector.ts`）：

| 断点 | 现象 | 修法 |
|---|---|---|
| 中文按整句当 token | 任意两篇中文文档相似度恒 0，association 对中文用户结构性失效 | CJK 走 bigram，拉丁走词 |
| 候选枚举与 LLM 共用一个 try | key 401 时报告 `candidates: 0`，数字不诚实 | 规则步拆出独立 try，只计数不落低质提案 |
| 剪枝与打分口径不一 | 门按 df≥50% 剪 pair，分却用含通用词的原始集合 | 先 `stripUbiquitous`，两侧统一 `similarityOfSets` |

实测（24 条真实文档）：修复前 0 提案；修复后 **19 条 pending**（17 association + 1 dedupe + 1 semantic_name）。
另有两条待办记在下面，不在本轮：

- `POST /api/ingest/batch` 请求体上限 64KB —— 20 篇真实文档就撞墙，导入必须分批（或提高上限/改流式）。
- LightUp 的 `persistSegments` 仍未登记 source（条目有 source_label 但「来源」页看不到），
  且重复确认会重复建条目（无 snapshot 幂等），见待设计清单 #2。
