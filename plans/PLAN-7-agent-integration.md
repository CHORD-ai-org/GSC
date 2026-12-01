# PLAN-7 · Agent 集成层与 OAuth 落地（2026-12-01）

> 命名说明：`PLAN-3` 已被 `PLAN-3-sync-sources.md` 占用，本计划顺号为 PLAN-7。
> 上游：`AGENT_INTEGRATION_RESEARCH.md`（研究稿）、`GOALS_2026-11-23.md` G11、`DECISION_LOG.md` D-127。
> 状态：`PROPOSED`，等待评审后按 A0 → A1 → A2 顺序执行。

## 0. 先说清楚现状：代码已经做完大半

今天 09:39–12:47 有另一路提交把研究稿的路线图几乎全部实现了（`git log`：`ff866a0` P1、`995e50f` P2、`73971c7` P3/P4、`77b2d13` P5）。已核实：

| 能力 | 代码位置 | 状态 |
|---|---|---|
| 资源模板（cluster/context/item/index） | `server/mcp/index.ts` | 已提交 |
| 结构化输出（4 个工具带 `outputSchema`） | `server/mcp/tools.ts` | 已提交 |
| Streamable HTTP（`POST /api/mcp`） | `server/mcp/http.ts` | 已提交 |
| **CHORD 资源服务器**（JWKS 验签 + scope + subject→user + 缓存） | `server/auth/chord.ts` | 已提交 |
| `chord_identities` 表 | `migrations/0026` | 已提交 |
| Skills over MCP / Tasks 扩展 | `server/mcp/skills.ts` / `tasks.ts` | 已提交 |
| CLI（init/link/sync-context/doctor） | `scripts/gsc-cli.ts`（`bin.gsc`） | 已提交 |
| 本地邀请码（G9 C1 的替代） | `server/repo/invites.ts` + `POST /api/invites/redeem` | 已提交 |
| 测试基线 | — | **330 passed / 1 skipped（76 文件）** |

我修了一处会让 `npm run check` 变红的类型错误（`invites.test.ts` 未收窄联合类型就取 `.reason`）。

**结论：不需要从零做 OAuth。缺的是「让它真的能跑起来」。**

## 1. 真实缺口（代码 ≠ 可用）

| # | 缺口 | 证据 | 严重度 |
|---|---|---|---|
| N1 | **CHORD 三键没进任何环境文件** | `.env.example` / `.env.local` 搜 `CHORD` 均无 | 高（等于没启用） |
| N2 | **无 CHORD 可连，端到端未验证** | 只有单测注入 verifier；真机 0 次 | 高 |
| N3 | **`gsc doctor` 不检查 OAuth** | 只查 API/binding/tools/包/token | 中 |
| N4 | **CLI 未实测** | `bin.gsc` 已声明，但没跑过 init→doctor 全链 | 中 |
| N5 | **三家宿主未真机接一次** | G11 验收要求，实际 0 家 | 高 |
| N6 | **邀请码没有创建入口**（只有 redeem 路由） | `router.ts` 只有 `/api/invites/redeem` | 中 |
| N7 | **数据仍薄**：`schedules=0`、`profile=[]` | 12-01 实测 | 中（影响验证素材） |

## 2. 关于 CHORD 与 Supabase 的关系（先消除一个误解）

GSC **不需要**连接 Supabase，也不需要知道 CHORD 用什么存用户。GSC 只认三个值：

| 变量 | 含义 | CHORD（Supabase）就绪后从哪来 |
|---|---|---|
| `GSC_CHORD_ISSUER` | 令牌签发者，JWT 的 `iss` | CHORD 的公开 base URL，如 `https://chord.example.com` |
| `GSC_CHORD_JWKS_URL` | 公钥集地址 | 通常是 `${issuer}/.well-known/jwks.json`（Supabase Auth 是 `${project}/auth/v1/.well-known/jwks.json`） |
| `GSC_CHORD_AUDIENCE` | 期望的 `aud` | 约定值，默认 `gsc`；需 CHORD 签发时带上 |

所以「CHORD 的 Supabase 还没配」**不阻塞**我们：可以用本地假 issuer 把整条链跑通，等真 issuer 有了只换 URL。

## 3. 分批计划

### A0 · 修红与基线（0.5h）

- 已完成：`invites.test.ts` 类型收窄。
- 待做：跑 `npm run check` 全绿 + `npx tsc --noEmit` 干净，作为后续所有提交的基线。

**验收**：`npm run check` 0 错；`npm test` 330 passed / 1 skipped。

### A1 · 把 OAuth 的配置面补上（0.5h）

- ` .env.example` 增加三键（占位值 + 注释说明来源）；
- `.env.local` 增加三键（注释掉，等 CHORD 就绪再填）；
- `docs/agents/foragents.md` 增一节「OAuth（资源服务器模式）」：三键 + 令牌 scope + 失败语义（401 vs 404）。

**验收**：`grep CHORD .env.example` 三条命中；foragents 文档能被外部读者照着配。

### A2 · 本地假 issuer，端到端跑通（0.5–1 天）★ 这就是「现在能做的 OAuth」

- 新增 `scripts/dev-chord.mjs`：
  - 启动时生成 RSA 密钥对（仅内存）；
  - `GET /jwks.json` 暴露公钥；
  - `POST /token` 用 `{ sub, scope }` 签一个 5 分钟有效的 JWT（`iss` 指向自己，`aud=gsc`）；
  - 打印 `GSC_CHORD_*` 三行，供复制。
- 用它验证三条路径：
  1. `scope=gsc.read` → `POST /api/mcp` `tools/list` 成功、`gsc_propose` 被拒；
  2. `scope=gsc.read gsc.propose` → `gsc_propose` 成功，提案 `pending`；
  3. 签名被篡改 / `exp` 过期 → 401 + `WWW-Authenticate`。
- 顺带补：`gsc doctor` 增加两行——`OAuth: configured/unconfigured`、`JWKS: reachable/unreachable`（未配置时显示「本地 PAT 模式」，不算失败）。

**验收**：上面三条路径用 curl 各跑一次，结果贴进 `PLAN-7` 末尾的「验证记录」；`npm test` 仍全绿（新增的 dev 脚本不进测试）。

### A3 · CHORD 就绪后的切换（等 Supabase，0.5h）

CHORD 那边配好后，只做四件事：

1. `.env.local` 填三键（issuer / jwks / audience）；
2. 重启 API；
3. `gsc doctor` 应显示 `OAuth: configured`、`JWKS: reachable`；
4. 用真实 CHORD 令牌跑 A2 的三条路径（scope 两条 + 篡改一条）。

**若 CHORD 的 JWT 结构与假设不符**（比如 scope 放在 `scope` 字符串还是 `scp` 数组、`sub` 是否稳定），
改 `server/auth/chord.ts` 的 claim 解析一处，并在 `DECISION_LOG` 记一条「claim 契约」。

### A4 · 三家宿主真机验证（1 天）★ G11 的真正验收

| 宿主 | 动作 | 预期 |
|---|---|---|
| Cursor | `.cursor/mcp.json` 指向 `http://127.0.0.1:8793/api/mcp` + `${env:GSC_TOKEN}` | 工具列表出现 9 个；`gsc_get_cluster` 返回结构化内容能展开 |
| Codex | 打印 `[mcp_servers.gsc]` TOML 片段，`bearer_token_env_var` | `codex mcp list` 能看到；调一次 `gsc_search` |
| Claude Code | `.mcp.json`（`"type": "http"`） | 首次批准后调通 |

**验收**：三家各留一张截图 + 一段调用记录；任何一家失败，记录失败原因而不是跳过。

### A5 · 邀请码补创建入口（0.5 天）

`invites.ts` 已有 `createInviteCode`，但只有 redeem 路由。补：

- `POST /api/clusters/:id/invites`（owner/manage 才能建），返回 `{ code, expires_at }`；
- 项目页「共享」区块加「生成邀请链接」按钮 + 复制；
- 接受方打开 `/join/:code` → 输名字 → 落到同一 `shares` 授予（已有逻辑）。

**验收**：本机双浏览器窗口跑通「A 生成 → B 打开 → B 看到项目」，落库角色为 `edit`。

### A6 · 数据补齐（半天，非研发但必须）

- 建 1 个 schedule 跑一个周期（G2 的「闭环」唯一证据）；
- 跑一次 `profile/init` 让 `/api/profile` 非空（G8）；
- 之后 A4 的验证才有真实素材（否则所有工具都返回空列表，验证退化成「没报错」）。

## 4. 顺序与理由

```
A0 基线 → A1 配置面 → A2 假 issuer 端到端 → A6 数据 → A4 三家宿主 → A3 CHORD 切换 → A5 邀请
```

- **OAuth 排最前**（A1/A2）：用户明确要求，且它是 A4 的前置；A2 不依赖 CHORD，今天就能做完。
- **A6 插在 A4 前**：没有数据，宿主验证看不出「结构化输出有没有用」。
- **A3 等外部**：CHORD 的 Supabase 配好才做，但只改环境变量。
- **A5 独立**：不阻塞任何人，可与 A4 并行。

## 5. 每批的共同验收门槛

- `npx tsc --noEmit` 干净；
- `npm run check`（lint + 类型）0 错；
- `npm test` 全绿，且新增行为有测试（不是只加代码）；
- 文档同步：`THINKING.md` 状态行、`GOALS` G11 状态、`DECISION_LOG` 有决策时加条。

## 6. 明确不做

- **不做** GSC 自己的登录页 / 注册 / 密码找回（D-127：CHORD owns sign-in）。
- **不做** OAuth 授权服务器端点（`/.well-known/oauth-authorization-server`）与动态客户端注册；
  只暴露 `/.well-known/oauth-protected-resource`（若 CHORD 也不提供，先只在配置里写死）。
- **不做** 本地实体库 / 向量索引（D4：本地只留凭据、绑定、只读缓存）。
- **不做** push 到宿主的实时通知（P5 已做的是拉取式 change digest，够了）。

## 7. 待确认

1. **`GSC_CHORD_AUDIENCE` 的约定值**：默认 `gsc`，CHORD 签发时是否愿意带这个 `aud`？
   若不愿意，GSC 侧就得改成不校验 `aud`（安全性略降），这需要你拍板。
2. **A4 的三家宿主**：你机器上实际装了哪几家？没装的那家我跳过并标「未验证」，不假装通过。
3. **A5 邀请链接的形态**：`/join/:code` 走 Web 页面，还是只给一条命令让 agent 执行？
   （前者给人用，后者给 agent 用；我倾向两者都留，Web 优先。）

## 8. 验证记录（执行时填）

| 批 | 命令 | 结果 | 时间 |
|---|---|---|---|
| A0 | `npm run check` | 待填 | — |
| A2 | `dev-chord` 三条路径 | 待填 | — |
| A4 | Cursor / Codex / Claude Code | 待填 | — |
| A3 | 真实 CHORD 令牌 | 待填（等 Supabase） | — |
