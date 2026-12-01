# PLAN-9 · 上线：GSC 跑在 Supabase Postgres + Railway

> 决策（2026-12-01，创始人）：**Railway 部署** · **持久卷存文件** · **PAT 先行、CHORD 后接** · **线上空库起步**。
> 形态：开发用本地 PGlite（互不影响），生产用 Supabase Postgres；两套环境各自独立，不互写、不回流。
> 边界：Supabase 只当 **Postgres**——不用它的 Auth / Data API / Storage / RLS（身份归 CHORD，权限在 GSC 的 `authz`）。
> 状态：`READY` —— 按 R1→R7 执行，预计 2 小时。

---

## 0. 目标形态

```
浏览器 / 外部 Agent
        │ HTTPS
        ▼
Railway（容器：node server/index.ts，监听 $PORT）
        │  ├─ Volume 挂 /data  → files/、settings.json、api-tokens.json、secrets/
        │  └─ 环境变量：DB_ADAPTER=postgres / DATABASE_URL / GSC_AUTH_REQUIRED=1 / LLM key
        ▼
Supabase（Postgres，Session Pooler 5432）
        └─ 30 张业务表 + schema_migrations
```

**开发环境**：`DB_ADAPTER=pglite`（默认），数据在 `./.data/pglite-api`，与线上完全隔离。

---

## 1. 为什么这样切（三个判断）

| 判断 | 理由 |
|---|---|
| **Railway 用 Volume 而不是对象存储** | GSC 的 `storage/local.ts` 直接写 `STORAGE_DIR`；挂卷零代码改动。代价：Volume 不支持多副本，**只能单实例**（当前流量够用） |
| **PAT 先行** | 空库 + 单实例下，PAT 存在卷上最简单；CHORD 配好后再并行接入，不阻塞上线 |
| **线上空库** | 不搬 31 条本地数据。迁移 `0005` 已插入 `usr_local` 用户，空库跑完迁移即可直接写 |

---

## 2. 执行清单

### R1 · Supabase 建项目（你，10 分钟）

- [ ] 新建项目（region：Singapore / Tokyo），记 **Project Ref**；
- [ ] Project Settings → Database → **Connection string → Session pooler**，形如：
  ```
  postgresql://postgres.<ref>:<pwd>@aws-0-<region>.pooler.supabase.com:5432/postgres
  ```
- [ ] **不要用 Direct 连接**（免费层走 IPv6，Railway 与本地都可能连不上）；
- [ ] 本地先测：`psql "<session pooler 串>" -c 'select version()'`。

**验收**：能连上并返回版本号。

### R2 · 建运行角色（你，5 分钟）

在 Supabase **SQL Editor** 执行：

```sql
create role gsc_app with login password '<强密码>';
grant usage on schema public to gsc_app;
grant select, insert, update, delete on all tables in schema public to gsc_app;
grant usage, select on all sequences in schema public to gsc_app;
alter default privileges in schema public
  grant select, insert, update, delete on tables to gsc_app;
alter default privileges in schema public
  grant usage, select on sequences to gsc_app;
```

**验收**：用 `gsc_app.<ref>` 的连接串 `select 1` 成功；`create table t(x int)` 报权限不足（说明只给了 DML）。

> 若想省一步：空库期可以先用 `postgres` 角色跑运行时，上线稳定后再切 `gsc_app`。但**别长期这样**。

### R3 · 跑迁移（你，10 分钟）

在本地对云端 DSN 跑一次（比让容器首次启动自动跑更可控，出错能立刻看到）：

```bash
DB_ADAPTER=postgres \
DATABASE_URL='<postgres 角色的 session pooler 串>' \
npm run db:migrate
```

- [ ] 期望：30 个文件依次 applied；
- [ ] 再跑一次：`0 pending`（幂等）；
- [ ] 抽查：`select count(*) from items;` = 0；`select id, name from users;` 应有一条 `usr_local`。

**验收**：`select count(*) from schema_migrations;` = 30，`users` 里有 `usr_local`。

### R4 · Railway 部署（你 + 我，30 分钟）

- [ ] Railway 新建 Project → Deploy from GitHub repo（用现有 `Dockerfile`）；
- [ ] **Volumes → New Volume**，挂载路径填 `/data`；
- [ ] **Variables** 按下面整段粘贴（除 `<...>` 外不要改）：

```bash
DB_ADAPTER=postgres
DATABASE_URL=postgresql://gsc_app.<ref>:<pwd>@aws-0-<region>.pooler.supabase.com:5432/postgres
GSC_AUTH_REQUIRED=1
HOST=0.0.0.0
PORT=8788
# 关键：让 dataDir = dirname(PGLITE_DIR) = /data，settings/tokens/secrets 才落在卷上
PGLITE_DIR=/data/pglite
STORAGE_DIR=/data/files
# LLM（可选，配了「用材料起草」才可用）
GSC_LLM_BASE_URL=https://api.deepseek.com/v1
GSC_LLM_MODEL=deepseek-chat
GSC_LLM_API_KEY=<你的 key>
```

- [ ] Settings → Networking → **Generate Domain**（Railway 自动给 HTTPS）；
- [ ] 确认容器健康：`GET https://<domain>/healthz` 返回 ok。

**为什么 `PGLITE_DIR` 还要设**：代码把 `dataDir` 推导成 `dirname(config.pgliteDir)`，
`settings.json` / `api-tokens.json` / `secrets/` 都落在那里。指向 `/data/pglite`（即使不用 PGlite）
就能让这些文件进卷——**否则每次重启 PAT 与 LLM 配置全丢**。

**验收**：`/healthz` 200；Railway 日志里看到迁移执行 0 pending 与监听端口。

### R5 · 建第一个 PAT（你，5 分钟）

容器内执行（Railway → Service → **Shell**）：

```bash
PGLITE_DIR=/data/pglite node scripts/create-token.mjs prod rw
```

- [ ] 会打印一枚 token（形如 `gsc_...`），**只显示这一次**，立刻存进密码管理器；
- [ ] 验证：`curl -H "authorization: Bearer <token>" https://<domain>/api/clusters` 返回 200。

**验收**：拿 token 能读 `/api/clusters`（空数组）；不带 token 返回 401。

### R6 · 冒烟（你 + 我，15 分钟）

| # | 动作 | 期望 |
|---|---|---|
| 1 | 带 token 建一条材料 `POST /api/items` | 201，`owner_id=usr_local` |
| 2 | `GET /api/items` | 能看到刚建的那条 |
| 3 | 建一个项目 `POST /api/clusters` | 201 |
| 4 | 把材料加进项目 | 成员数变 1 |
| 5 | 在项目页「用材料起草」 | 有 LLM key 时返回 3 条问题；无 key 时返回模板草稿（不是 500） |
| 6 | 重启 Railway 服务（Deploy → Restart） | token 仍有效、数据仍在、设置未丢 |
| 7 | `POST /api/mcp` + token | `tools/list` 返回 9 个工具 |

**第 6 条是最关键的一条**：它验证 Volume 挂对了。挂错的表现是「重启后 401」。

### R7 · 上线检查（15 分钟）

- [ ] Supabase → Database → Backups 确认已开（免费层每日）；
- [ ] Railway → Metrics 看内存/CPU 是否稳定（容器 512MB 起步够用）；
- [ ] 关掉不用的公网入口（只留 443）；
- [ ] `.env.local` 里的开发 key **不要**进仓库；
- [ ] 在 `DECISION_LOG.md` 记一条「生产环境形态」，写明：Railway 单实例 + Volume、Supabase 只作 PG、PAT 先行。

---

## 3. 风险与回滚

| 风险 | 表现 | 处置 |
|---|---|---|
| 用 Direct 连接串 | 启动报 `ENETUNREACH` / 连接超时 | 换 Session pooler 地址 |
| `PGLITE_DIR` 没设或没挂卷 | **每次重启 401、设置丢失** | 确认 `/data` 已挂 + `PGLITE_DIR=/data/pglite` |
| 迁移失败（权限不足） | 启动日志报 `permission denied for schema public` | 用 `postgres` 角色跑迁移，运行时再用 `gsc_app` |
| Volume 不支持多副本 | 无法水平扩容，滚动更新有秒级中断 | 当前阶段接受；要扩容时把文件迁 S3/R2 并改 `storage` |
| Railway 额度 | 免费 $5 试用，长期约 $5–10/月 | 常驻 Node 进程会持续计费，先跑一个月看账单 |
| 空库首次打开「什么都没有」 | 用户以为坏了 | 导入第一份材料前，Start 页空态要给出「导入第一篇」的动作（已有引导，需确认线上文案） |

**回滚**：Railway 回滚到上一个 Deploy 即可；数据库不回滚（迁移是加法，无破坏性）。
真要回到无云状态：本地仍用 PGlite，完全不受影响。

---

## 4. 不在本期（避免范围膨胀）

- **CHORD OAuth 接入**：PAT 跑稳后再做（PLAN-8 收敛为「CHORD 侧配什么」）
- **多实例 / 水平扩展**：Volume 与 PAT 文件都假设单实例
- **对象存储**：文件量小，卷够用
- **PITR / 跨区容灾**：免费层每日备份够用
- **搬到线上的历史数据**：本期空库，需要时用 `db-port` 单向导入

---

## 5. 时间

| 阶段 | 谁 | 时长 |
|---|---|---|
| R1–R2 | 你 | 15 分钟 |
| R3 | 你（一条命令） | 10 分钟 |
| R4 | 你 + 我 | 30 分钟 |
| R5–R6 | 你 + 我 | 20 分钟 |
| R7 | 你 | 15 分钟 |
| **合计** | | **约 1.5 小时** |

## 6. 需要我做的

1. **R4 的 Variables 与 Volume 挂载**：你建好后把服务名告诉我，我可以远程核对配置（只看不改）。
2. **R6 第 6 条（重启不丢）**：这是最容易被忽略的验收，我会跟着你一起过一遍。
3. 上线后补：`THINKING.md` 状态、`GOALS` 里「云端形态」一行、`DECISION_LOG` 一条。

**还有别的问题吗**——只有一个待确认：**Railway 用 GitHub 自动部署，还是本地 `railway up`？**
前者每次 push 自动上线（方便但有失控风险），后者手动控制。我建议先手动，稳定后开自动。

---

## 7. 执行记录（2026-12-01 19:40）

| 阶段 | 结果 | 证据 |
|---|---|---|
| R1 建项目 | ✅ | `iguzbidtgxgfdhrphwpp`，**Tokyo (AWS ap-northeast-1)** |
| 连接方式 | ✅ 已定位 | Direct 只有 AAAA（`2406:da14:…`），本机无 IPv6 → 必须走 pooler；正确主机：`aws-1-ap-northeast-1.pooler.supabase.com`（**`aws-0-` 前缀会报 tenant not found**） |
| R2 建角色 | ✅ | `gsc_app` 创建；DML 可用、`create table` 被拒（`permission denied for schema public`） |
| R3 跑迁移 | ✅ | **30 migrations applied**；二次执行 `0 migrations applied (30 total)`（幂等） |
| 库结构 | ✅ | 43 张 public 表；`users` 有 `usr_local`；`items` 的 CQ 字段在 `item_content` 而非 `items` |
| 数据 | 空库 | items 0 / clusters 0 / proposals 0（按计划不搬历史数据） |

**密码坑（已解决）**：原密码含 `@`，后又含 `&`。连接串里必须 percent-encode
（`@`→`%40`、`&`→`%26`），否则 URL 解析会切断。现在 `.env.local` 存的是编码后的串。

**两条连接串（都在 `.env.local`，勿提交）**：

| 变量 | 角色 | 用途 |
|---|---|---|
| `SUPABASE_DSN` | `postgres` | 只在跑迁移时用（需要 DDL） |
| `SUPABASE_APP_DSN` | `gsc_app` | Railway 的 `DATABASE_URL` 用这条（只 DML） |

下一步是 R4（Railway 变量与 Volume），待用户建好服务后进行。

---

## 8. 联调发现（2026-12-01 20:20）

用云端库真正启动 API 时，暴露了三个**上线必踩**的缺陷，已全部修复（测试 340 通过 / lint 0 / tsc 干净）：

| # | 缺陷 | 现象 | 修复 |
|---|---|---|---|
| 1 | 启动无条件跑迁移 | `gsc_app` 无 DDL 权限 → `permission denied for schema public` → **进程直接退出** | 新增 `GSC_AUTO_MIGRATE`（默认开）；生产设 `0`，迁移由部署步骤用 `postgres` 角色跑。同时复用已有 handle，不再新开第二个连接 |
| 2 | pg.Pool 没开 SSL | 查询挂 **20 秒**后失败（Supavisor 等 TLS 握手） | 非本地 DSN 自动 `ssl: { rejectUnauthorized: false }`；本地 docker PG 不受影响 |
| 3 | 身份解析异常未兜底 | 一次 `ECONNRESET` 就让**整个进程崩溃** | `getUser` 包 try/catch，回落默认身份并记 warn（授权仍由 authz/token 决定） |

**另外**：连接池加 `keepAlive: true` + `idleTimeoutMillis: 8000`，避免复用到被 Supavisor 回收的死连接。

**当前阻塞（非配置问题）**：本机到 `aws-1-ap-northeast-1.pooler.supabase.com:5432/6543` 的 **TCP 全部超时**，
`https://supabase.com` 也需 10 秒。同一套配置在 19:40 曾成功跑完 30 个迁移，所以是**本地出站网络**问题
（VPN / 代理 / 宽带），不是 Supabase 侧。网络恢复后重跑 R6 冒烟即可。

**验收状态**：R1–R3 完成（43 表 / 30 迁移 / 幂等 / 双角色权限正确）；R4–R6 待网络恢复。
