# DEPLOYMENT.md — Railway + Supabase 部署手册

Status: `DECIDED` — 2026-12-10 首次部署成功。
拓扑：官网 `gsc.chordai.it.com`（静态）· 应用 `app.gsc.chordai.it.com`（Railway，前端+API 同进程）。

## 1. 当前线上状态

| 项 | 值 |
|---|---|
| Railway 项目 | `believable-charisma` / production / 服务 `GSC` |
| 临时域名 | `https://gsc-production-e2100a2e.up.railway.app` |
| 自定义域名 | `app.gsc.chordai.it.com`（Railway Sync = ACTIVE） |
| 卷 | `gsc-volume` → `/data` |
| DB | Supabase pooler（`aws-1-ap-northeast-1`） |
| 运行时 | `node server/index.ts`（Node 22 类型剥离），PORT 由 Railway 注入 |

验证过的：`/healthz` 200 · `/` 返回 HTML · 无 token 调 API 401 · 登录页正常显示且未登录不发数据请求。

## 2. 变量（Railway → Variables）

```bash
GSC_ENV=production
DB_ADAPTER=postgres
DATABASE_URL=postgresql://postgres.<ref>:<pwd>@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres
GSC_AUTO_MIGRATE=0
GSC_PG_SSL_CA=/app/certs/supabase-ca.crt
STORAGE_DIR=/data/files
PGLITE_DIR=/data/pglite
CRAWL_DIR=/data/crawl
GSC_AUTH_REQUIRED=1
GSC_AUTH_ISSUER=https://<ref>.supabase.co/auth/v1
GSC_AUTH_JWKS_URL=https://<ref>.supabase.co/auth/v1/.well-known/jwks.json
GSC_AUTH_AUDIENCE=authenticated
GSC_CORS_ORIGINS=https://app.gsc.chordai.it.com
GSC_KEEP_ORIGINALS=1
```

## 3. 部署

```bash
# 1) 本地构建（Vite 的 VITE_* 是**构建期内联**，必须带）
VITE_SUPABASE_URL=https://<ref>.supabase.co \
VITE_SUPABASE_ANON_KEY=sb_publishable_... \
npm run build

# 2) 上传（--no-gitignore 是必需的：dist/ 被 .gitignore 忽略）
railway up --no-gitignore --detach
```

## 4. 四个必踩的坑

**① 镜像内构建会失败**

Railway 的 Linux 构建里，rollup 解析 `react-dom` 的 CJS 包裹报
`Code is nested too deeply, reduce nesting`（Windows 本地构建正常）——平台原生包差异。

当前对策：**本地预构建 `dist/`，镜像只装运行层**。
代价：构建不可复现，发版前必须本地 `npm run build`。正解待查（锁 rollup 版本 / 查 lock 里的平台 binding）。

**② `railway up` 默认遵循 `.gitignore`**

`dist/` 被忽略 → `COPY dist ./dist` 报 `/dist: not found`。
必须 `--no-gitignore`，同时 `.railwayignore` 要堵住 `.env` / `.env.*` / `*.pem` / `*.key` / `.git`。

**③ `.railwayignore` 不支持嵌套否定**

写 `docs` + `!docs/agents/**` 无效。而 `server/agents-tutorial.ts` 在**模块加载时**读
`docs/agents/foragents.md`，缺了直接 `ENOENT` 崩溃。⇒ **不要排除 `docs`**（8.5MB，可接受）。

**④ `VITE_*` 没内联 = 登录页不出现**

不带 `VITE_SUPABASE_URL` 构建的话，`dist` 里没有 Supabase 配置 → `supabaseAuth()` 返回 null
→ `LoginGate` 直接透传 → 页面进去后所有请求 401。查法：
`grep -rl "<project-ref>" dist/assets/*.js` 应能命中。

## 5. Windows 特有

Git Bash 会把 `railway variables --set "X=/app/certs/..."` 的值转成
`C:/.../PortableGit/app/certs/...`。**设任何容器内绝对路径都要加 `MSYS_NO_PATHCONV=1`。**

## 6. 域名

```
CNAME   app.gsc   →   gsc-production-e2100a2e.up.railway.app   （Cloudflare 必须灰云）
```

三级子域在 Cloudflare 免费/Pro 版本来就无法开橙云（Universal SSL 只覆盖一级），所以灰云是唯一选择，
不是配置错误。

## 7. 首次登录

线上库初始只有 `usr_local`，`chord_identities` 为空。第一个用 Supabase Auth 登录的账号会被
**认领为 `usr_local`**（单机时代的数据都挂在它名下），第二个人起各自独立。

验证：查 `chord_identities` 是否出现映射；查 `users` 是否从 1 条变 2 条以上。
