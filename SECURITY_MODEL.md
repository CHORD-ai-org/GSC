# SECURITY_MODEL.md — 安全模型

> 2026-11-20 · 与实现一一对应；每项标注验证方式。

## 1. 威胁面与对策（spec §8 清单逐项）

| 威胁 | 对策 | 实现 | 验证 |
|---|---|---|---|
| 注入 | 参数化查询（drizzle 全程无字符串拼 SQL） | schema.ts/repo/* | 代码审阅 + 400 校验测试 |
| 恶意输入 | 契约层校验 + INPUT_LIMITS + body 64KB 上限 | src/lib/*、http.ts | 73 tests（含超限拒绝） |
| SSRF | 地址分类 + DNS 校验 + 重定向逐跳复检 | ingest/ssrf.ts | ssrf.test.ts（5 用例） |
| 越权读写 | 角色分档：owner 全权 / edit·manage 可改 / view 只读 / 非成员不可见（404）<br>**销毁（delete·purge·restore）只有 owner**——edit 也不行 | `authz.ts`（`itemWriteDenied` / `itemDestroyDenied` / `visibleItemPredicate`）；`router.ts` 的 `ownerOnly` 守卫 | `authz_matrix.test.ts`（10 条真 HTTP 断言）<br>`authz_static_gate.test.ts`（静态闸门，带 `:id` 无授权即红） |
| 凭据窃取 | token sha256 存储 + **恒定时间比较**；第三方密钥 AES-256-GCM（keyfile/`GSC_SECRETS_KEY`） | tokens.ts/secrets.ts | secrets.test.ts（密文落盘/换钥 fail-closed）；tokens.test.ts |
| 暴力/滥用 | token-bucket 限流（写 60/ingest 10/agent 5 每分钟）+ 429 | ratelimit.ts | ratelimit.test.ts + 活体 |
| CSRF | Bearer token 头认证（浏览器无法跨站附加）；CORS 显式白名单 + 同源判定（D-072） | router.ts | router.test.ts CORS 三用例 |
| 响应泄露 | DTO 与表解耦；密钥/哈希不出库；安全响应头（nosniff/DENY/no-referrer/no-store）<br>**内部错误原文不出网**：未知异常回固定文案 + request id，详情只进日志 | http.ts、pipeline.ts | router.test.ts CORS 三用例；authz_matrix「内部错误不回原文」 |
| 运维面 | `/metrics`、`/readyz` 在开了鉴权时需要 Bearer；`/healthz` 保持公开（只回 uptime） | router.ts（鉴权前置块） | authz_matrix「运维面」用例 |
| 日志泄露 | JSON 行日志 + **敏感字段脱敏**（title/content/token/authorization 不落日志） | log.ts | 代码审阅（denylist） |
| 文件处理 | 上传文件走 `storeTextFile`（文本限定、目录隔离 data/files）；无执行路径 | storage/local.ts | — |
| 误删/不可恢复 | 级联删除可预测 + `db:backup`/`db:restore` 恢复演练通过；软删除 DEFERRED-O4-1 | scripts/db-*.mjs | 演练记录（drill-keep 恢复成功） |
| 重复操作 | Idempotency-Key（items/relations/resolve）；tag 唯一约束 | idempotency.ts、0007 | hardening.test.ts |

## 2. 授权模型（与 UI 解耦）

- **身份**：PAT token 绑定 `userId`（`usr_local` 默认种子）。无 token 时=本机开放模式（D-058：`GSC_AUTH_REQUIRED=1` 才强制）。
- **资源策略**：
  - 读：owner，或所在分组被共享给 viewer（`visibleItemPredicate` 作为 SQL 谓词进查询，不再把 id 全集拉到进程）。
  - 写：owner / edit / manage；view → 403。
  - 销毁（软删除 · purge · restore）：**只有 owner**。edit 也不行——不可逆操作与写权限不是一档。
  - 不可见：一律 404（不泄露存在性，D-092）。
  - 回收即时：每个请求重新求值，无缓存授权结果。
- **归属覆盖**：items / contexts / sources / clusters / schedules / captures / conversations / tasks（沿 task→message→conversation 链）/ tag values（归属以条目为准）。
- **两道闸**：应用层谓词（第一道）+ 静态闸门（`authz_static_gate.test.ts`：带 `:id` 的路由若没有授权调用就红，第二道）。
- **外部 Agent**：经 MCP/REST 只拿到显式授权面（token scope read/rw），无全空间特权。
- 不做：RBAC/多租户策略引擎（DEFERRED，spec §8 明示不提前做）；RLS 未启用（C4 待做）。

## 3. 残余风险（诚实清单）

1. DNS-rebinding TOCTOU（SSRF resolve-then-fetch）——已在 KNOWN_ISSUES。
2. 单进程限流/幂等/json-cache 存储——多实例需共享存储。
3. keyfile 与密文同机（非 HSM）。
4. 本机开放模式（默认关鉴权）适合单机使用，**部署到多用户环境必须 `GSC_AUTH_REQUIRED=1`**——
   现已由 SEC-2 生产门强制（`GSC_ENV=production` 下未开鉴权即拒启，D-098 F-4）。
5. 无速率限制的 401 路径（未认证洪泛只耗认证检查）。
6. SEC-2 生产门（D-096/D-098）：`GSC_ENV=production` 拒绝 `GSC_INGEST_ALLOW_PRIVATE` 逃生舱与
   未鉴权配置，启动 fail-fast 报因。
7. **DB TLS 默认校验证书**（C1）：`GSC_PG_SSL_NO_VERIFY=1` 是显式降级开关，`GSC_ENV=production` 下拒启。
8. **token/settings 走进程内缓存**（C2）：同进程写入即时失效，跨进程改动最长 1 秒生效——单机可接受，
   多代用部署须换共享存储（见 KNOWN_ISSUES 2026-12-07 §1）。
9. **未做 RLS**：隔离靠应用层谓词 + 静态闸门两重，不是数据库强制。漏写仍可能，只是被测试拦住。
