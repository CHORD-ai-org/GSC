# PLAN-8 · CHORD 云端数据库（Supabase）落地清单

> 目标：把 CHORD 的身份后端配置好，让 GSC 能以**资源服务器**身份验证 CHORD 签发的令牌。
> 边界：**GSC 不连接 Supabase**，不读它的表，只做三件事——拿 JWKS 验签、看 `scope`、把 `sub` 映射成本地用户。
> 上游：`DECISION_LOG.md` D-127 · `GOALS` G11 理解口径 · `plans/PLAN-7-agent-integration.md`（A3）。
> 状态：`PROPOSED` —— 这是给你在 Supabase 控制台执行的清单，不是代码任务。

---

## 0. 先看一张图：谁负责什么

```
用户 ──登录──► CHORD（Supabase Auth）──签发 JWT──► 用户浏览器
                                   │
                                   └─ JWKS（公钥）◄── GSC 拉取并缓存 5 分钟
用户把 JWT 交给 Agent ──► Agent 带 Bearer 调 GSC ──► GSC 验签 + 查 scope + 映射 sub
```

**GSC 侧已有的实现**（`server/auth/chord.ts`，已提交）：
JWKS 拉取与 5 分钟缓存 → RS256 验签 → 校验 `iss` / `aud` / `exp` / `sub` →
从 `scope`（空格分隔字符串）取权限 → `chord_subject → users.id` 映射（`chord_identities` 表）。

---

## 1. 三个必须先对齐的契约（做错这三个，后面全白做）

| # | 契约 | GSC 代码的硬要求 | Supabase 侧怎么做 |
|---|---|---|---|
| **K1** | **算法必须是 RS256** | `if (header.alg !== 'RS256') return null;` —— 只认 RS256 | 生成 **RSA 2048** 密钥。**不要用 ES256**（Supabase 推荐 ES256，但 GSC 现在不支持；选 ES256 就得改代码） |
| **K2** | **`aud` 必须是 `authenticated`** | 校验 `aud` 数组包含 `GSC_CHORD_AUDIENCE` | Supabase 默认 `aud=authenticated`，**不要改它**（改了会影响 PostgREST）。把 GSC 的 `GSC_CHORD_AUDIENCE` 配成 `authenticated` |
| **K3** | **`scope` 是空格分隔字符串** | `(claims.scope ?? '').split(/\s+/)`，且只接受 `gsc.read` / `gsc.propose` | 用 Custom Access Token Hook 注入 `"gsc.read gsc.propose"` |

**为什么 K2 不改 aud**：`aud` 在 Supabase 里参与 API 网关的受众判定，改它会让 Data API 出问题。
受众隔离我们改用 `iss`（必须是我们这个项目的 issuer）+ `scope`（必须显式授予）来保证，够用。

---

## 2. 执行清单

### C1 · 建项目（5 分钟）

- [ ] Supabase 新建项目，记下 **Project URL**（形如 `https://<ref>.supabase.co`）与 **region**；
- [ ] 选区域时靠近使用者（国内访问建议 Singapore / Tokyo）。

**验收**：浏览器能打开 `https://<ref>.supabase.co/auth/v1/health`。

### C2 · 开 Auth 与登录方式（10 分钟）

- [ ] **Authentication → Providers**：至少开 **Email**（OTP 或 Magic Link，避免自建密码）；
- [ ] **Authentication → URL Configuration**：填 `Site URL` 与 `Redirect URLs`（将来 Cursor/Claude Code 的回调不在这里，它们在 OAuth 流里各自处理；这里只需 CHORD 自己的 Web 回调）；
- [ ] **Authentication → Sessions**：确认 access token 有效期（默认 1 小时，够用）。

**验收**：能用一个测试邮箱收到 OTP 并登录，拿到一个 access token（可在浏览器 DevTools 的 Network 里看到 `access_token`）。

### C3 · 生成非对称签名密钥（15 分钟，最关键）

- [ ] 打开 **Settings → JWT signing keys**（`/settings/jwt`）；
- [ ] 点 **Migrate JWT secret**（把旧 secret 纳入管理系统）；
- [ ] 在 **Create new standby key** 时选择/导入 **RSA 2048**（**不要 ES256**）；
   - 若用 CLI 生成：`supabase gen signing-key --algorithm RS256`（若 CLI 只给 ES256，就选 Dashboard 的 RSA 选项）；
- [ ] 点 **Rotate keys** 让新 RSA 键成为 current；
- [ ] 确认 JWKS 可访问：`curl https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` 应看到含 `"kty":"RSA"` 的 keys 数组；
- [ ] **记下 `kid`**（JWKS 里每个 key 的 `kid`）——将来 GSC 靠它在多键时选对公钥。

**验收**：JWKS 返回 ≥1 个 RSA key；登录拿到的 JWT 用 jwt.io 解出来，header 是 `{"alg":"RS256","kid":"..."}`。

> ⚠️ 私钥导入后**无法导出**。请把备用密钥或恢复方案记在密码管理器里。
> ⚠️ 旧 secret 先别撤销：等新键跑稳定、且超过「令牌有效期 + 15 分钟」再撤销。

### C4 · Custom Access Token Hook：注入 `scope`（20 分钟）

先建一张授权表（CHORD 侧，**不是 GSC 的库**）：

```sql
-- 谁被允许用 GSC，能用哪些 scope
create table if not exists public.gsc_grants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  scopes text not null default 'gsc.read',
  created_at timestamptz not null default now()
);

alter table public.gsc_grants enable row level security;

-- 只有 auth admin（hook 运行身份）能读
grant all on table public.gsc_grants to supabase_auth_admin;
revoke all on table public.gsc_grants from authenticated, anon, public;
```

再建 hook 函数（**必须保留全部必填 claims**，只加 `scope`）：

```sql
create or replace function public.gsc_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  granted text;
begin
  claims := coalesce(event->'claims', '{}'::jsonb);

  select g.scopes into granted
  from public.gsc_grants g
  where g.user_id = (event->>'user_id')::uuid;

  -- 未授权：不注入 scope。GSC 会因为 scope 为空而拒绝（不是 403，是 401 语义）
  if granted is not null then
    claims := jsonb_set(claims, '{scope}', to_jsonb(granted));
  end if;

  return jsonb_build_object('claims', claims);
end;
$$;

grant execute on function public.gsc_access_token_hook to supabase_auth_admin;
revoke execute on function public.gsc_access_token_hook from authenticated, anon, public;
```

- [ ] **Authentication → Hooks → Custom Access Token**：选中 `public.gsc_access_token_hook`；
- [ ] 给自己授权一行：

```sql
insert into public.gsc_grants (user_id, scopes)
select id, 'gsc.read gsc.propose' from auth.users where email = '你的邮箱@example.com'
on conflict (user_id) do update set scopes = excluded.scopes;
```

- [ ] 重新登录一次（**必须重新签发令牌**，旧令牌没有 scope），解 JWT 确认多了 `"scope":"gsc.read gsc.propose"`。

**验收**：新令牌里有 `scope` 且值为空格分隔；把 grant 改成只有 `gsc.read` 再登录，令牌里只有 `gsc.read`。

> 为什么不用 `app_metadata`：`app_metadata` 用户可以读到，改动路径多；单独一张 `gsc_grants` 表权限更干净，且能以 SQL 审计。

### C5 · 业务表与 RLS（可选，30 分钟）

如果 CHORD 还要存自己的业务数据（团队、成员、邀请），在这一步建。要点：

- [ ] 每张表 `alter table ... enable row level security`；
- [ ] 至少两条策略：`select` 限本人/本团队，`insert/update` 限 owner；
- [ ] 不要把 `service_role` key 放进任何前端；
- [ ] GSC **不需要**访问这些表——它们只在 CHORD 内部用。

**验收**：用普通用户令牌只能看到自己的行（可用 Supabase SQL Editor 模拟 `set role authenticated` 验证）。

### C6 · 备份与密钥保管（10 分钟）

- [ ] **Database → Backups**：确认自动备份开启（免费层保留有限，付费层更长）；
- [ ] 把三样东西存进密码管理器：`service_role` key、签名私钥的恢复方案、DB 连接串；
- [ ] 记录 **JWKS 的缓存行为**：边缘 10 分钟 + 客户端 10 分钟。轮换后旧键仍在 `previously used`，
      所以不会断；但**撤销旧键后**最多 15 分钟内仍可能被旧缓存接受——安全事件要同时清 GSC 的 JWKS 缓存（重启 API 即可）。

### C7 · 回填 GSC（10 分钟）

在 GSC 的 `.env.local` 填三行：

```bash
GSC_CHORD_ISSUER=https://<ref>.supabase.co/auth/v1
GSC_CHORD_JWKS_URL=https://<ref>.supabase.co/auth/v1/.well-known/jwks.json
GSC_CHORD_AUDIENCE=authenticated
```

> `issuer` 到底是 `https://<ref>.supabase.co` 还是 `.../auth/v1` —— **以 JWT 里的 `iss` 为准**，
> 解一次令牌抄过来，别猜。GSC 是字符串严格比较，差一个斜杠就全 401。

然后：

```bash
# 1) 重启 API（让新 env 生效）
# 2) 用真令牌验证
TOKEN='<粘贴登录拿到的 access_token>'
curl -s -X POST http://127.0.0.1:8793/api/mcp \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -c 400
```

**期望**：返回 9 个工具的列表。
若返回 `401`，按顺序查：`iss` 是否一字不差 → `aud` 是否 `authenticated` → JWKS 是否含 RSA 键 → `exp` 是否过期。

---

## 3. 验收清单（全绿才算「云端数据库搞定」）

| # | 检查 | 命令 / 动作 | 期望 |
|---|---|---|---|
| 1 | JWKS 可达且是 RSA | `curl <jwks-url>` | 有 `"kty":"RSA"` |
| 2 | JWT 算法正确 | jwt.io 解 token | `alg: RS256`，有 `kid` |
| 3 | `iss` 与 GSC 配置一致 | 对比 token 的 `iss` 与 env | 完全一致 |
| 4 | `aud` 正确 | 解 token | `authenticated` |
| 5 | `scope` 已注入 | 解 token | `gsc.read gsc.propose` |
| 6 | GSC 认这个令牌 | `POST /api/mcp` `tools/list` | 200 + 9 工具 |
| 7 | 无 scope 被拒 | 删 grant → 重新登录 → 同一请求 | 401（不是 500） |
| 8 | 提案路径可用 | `tools/call` 调 `gsc_propose` | 返回 `proposal_id`，状态 `pending` |

---

## 4. 风险与回滚

| 风险 | 后果 | 处置 |
|---|---|---|
| 选了 ES256 而不是 RS256 | GSC 全部 401（代码只认 RS256） | 回 Dashboard 换 RSA 键；或改 `chord.ts` 加 ES256（改动小，但要加测试） |
| `issuer` 抄错（带/不带 `/auth/v1`） | 401，且错误信息只有「invalid」 | 以 JWT 的 `iss` 为准；GSC 侧加一条启动日志打印期望 issuer |
| 改动 `aud` | Supabase Data API 可能异常 | **不要改**；GSC 配 `authenticated` |
| 轮换后立刻撤销旧键 | 旧令牌在缓存窗口内仍被接受（最多 15 分钟） | 撤销前等「令牌有效期 + 15 分钟」 |
| hook 函数删了必填 claim | Auth 直接报错，所有登录失败 | 用 `jsonb_build_object('claims', claims)` 原样返回，只做 `jsonb_set` |
| 把 `service_role` 写进前端 | 整库暴露 | 只存在服务端；`.env.local` 不提交 |

**回滚**：JWT signing keys 除「永久删除」外都可逆（revoked → standby → rotate）。
Hook 可以随时在 Dashboard 里取消绑定，取消后令牌恢复原样（无 `scope`）。

---

## 5. 时间与顺序

| 阶段 | 内容 | 预计 |
|---|---|---|
| C1–C2 | 建项目、开 Auth、收到第一封 OTP | 15 分钟 |
| **C3** | **RSA 签名密钥 + JWKS 可用** | 15 分钟（最关键） |
| C4 | `gsc_grants` 表 + hook + 自我授权 + 重新登录 | 20 分钟 |
| C5 | 业务表与 RLS（可选） | 30 分钟 |
| C6 | 备份与密钥保管 | 10 分钟 |
| C7 | 回填 GSC 三键 + 冒烟 | 10 分钟 |
| **合计** | | **约 2 小时**（不含 C5） |

建议一次做完 C1–C4，先在 jwt.io 上把令牌内容验对，再做 C7 接 GSC——
否则 GSC 报 401 时，你分不清是令牌不对还是 GSC 配置不对。

---

## 6. 做完之后

1. 把 `GSC_CHORD_ISSUER` 的真实值更新到 `docs/agents/foragents.md`（外部读者要知道填什么）；
2. 回到 `PLAN-7` 执行 **A2**（本地假 issuer 的三条路径）——现在可以换成真令牌跑；
3. **A4 三家宿主**：Cursor/Claude Code 的 OAuth 会跳到 CHORD 登录页，这是 D-127 的预期行为；
4. 在 `DECISION_LOG.md` 补一条「CHORD JWT claim 契约」（实际 `iss` 值、`aud`、`scope` 格式），
   避免下一个人再猜。

## 7. 需要你确认的两点

1. **RS256 vs ES256**：我按 GSC 现有代码要求 RS256。如果你更想用 Supabase 推荐的 ES256，我可以改
   `chord.ts` 支持两种算法（约 30 分钟 + 测试），这样 Supabase 侧按它的推荐来。
2. **CHORD 的业务表要不要现在就建**（C5）：如果 CHORD 只是个身份服务，可以先跳过，等团队/邀请功能真做时再建。
