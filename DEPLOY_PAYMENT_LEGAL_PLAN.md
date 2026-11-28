# DEPLOY_PAYMENT_LEGAL_PLAN.md — GSC 部署 / PayPal 支付 / 法律规划

Status: `PROPOSED` — 2026-11-28。依据创始人新任务；事实取自 Vercel / Supabase / PayPal /
CAC / California AG 官方文档（检索日期同日）。**本文档是规划，不是法律意见**；上线前需律师/CPA 复核。

## 0. 一句话结论

**Vercel + Supabase 可行，但不够；Railway + Supabase 可覆盖运行时全部缺口。** 前端与 REST API 可以；Supabase 正好接上已有的
`DB_ADAPTER=postgres` 适配器。但 **MCP stdio 长驻进程 Vercel 跑不了**，必须单独托管；
本地 PGlite 文件库不能原样搬上 Vercel（无状态文件系统）。PayPal 走托管 Checkout 风险最低，
但要有商户账号 + webhook + 订单/订阅表 + 退款/争议流程。法律侧至少补齐隐私政策、条款、
DPA、地区选择与税务判断。

## 1. 任务卡（AGENTS.md §3）

- **Purpose**：把本地 GSC 变成可付费使用的线上服务，路径明确、合规边界清楚。
- **Scope**：部署架构与数据迁移、PayPal 支付链路、上线所需法律材料清单。
- **Interacts with**：`server/config.ts`（postgres DSN）、`server/persistence/*`（迁移）、
  `server/mcp/index.ts`（stdio）、`server/worker.ts`（定时）、`site/`（官网）、Supabase、Vercel、PayPal。
- **Does not own**：实际支付代码、法务定稿、财税申报、MCP 协议重写的产品决策。
- **User flow**：访问官网 → 注册/登录 → 选套餐 → PayPal 托管结账 → webhook 确认 →  entitlement 落库 → 使用 API/MCP。
- **Minimum implementation**：Vercel 部署前端+API、Supabase Postgres、MCP 单独主机、PayPal 单次支付闭环、隐私政策+条款+退款政策。
- **Test method**：Supabase 迁移演练、PayPal Sandbox 端到端（成功/取消/退款/重复 webhook）、隐私与条款页面检查清单。

## 2. 部署规划

### 2.1 可行性对照（官方约束）

| 组件 | Vercel + Supabase | 说明 / 来源 |
|---|---|---|
| `site/` 官网 | ✅ 直接静态托管 | 已是零依赖静态站；GitHub Pages 与 Vercel 二选一即可 |
| REST API（`server/index.ts`） | ✅ 需改成 serverless handler | Vercel 代理超时 120s；函数默认 300s、Pro 可 800s |
| PGlite 文件库 | ❌ 不能上 Vercel | 无状态文件系统；须迁 Supabase Postgres（`DB_ADAPTER=postgres`，D-004 已有适配器） |
| MCP stdio 服务 | ❌ **Vercel 不可行** | `server/mcp/index.ts` 是 stdio 长驻 JSON-RPC；需独立常驻主机，或重写为 HTTP/SSE（产品决策） |
| `server/worker.ts` 定时任务 | ⚠️ 改造 | Vercel Cron：Hobby 只能每天一次、Pro 可每分钟（需 Pro）；或 Supabase `pg_cron` |
| 请求体 ≤4.5MB（20MiB beta） | ⚠️ 影响批量采集 | 大文件走 Supabase Storage 直传，不经 API body |
| 用户认证 | ✅ Supabase Auth 或沿用自有 PAT | 决定：是否把现有 PAT 迁到 Supabase Auth（会影响 authz/owner scoping） |
| 日志/密钥 | ⚠️ 需重接 | Hobby 运行日志仅 1 小时、Pro 1 天；密钥进 Vercel Env，禁止入库 |
| LLM 供应商 | ⚠️ 官方默认三家：**DeepSeek / GLM（智谱）/ MiMo**（ founders 决策 2026-11-28） | 三家均为中国境内服务；隐私政策需逐一披露，DPA/数据处理条款与跨境传输分析待办 |

### 2.2 目标架构

```
Vercel:  site/ 静态站 + /api/* serverless（无状态）
              ↓ DATABASE_URL (pooled, Supavisor)
Supabase: Postgres（单一主区域，选区不可改）+ Auth + Storage + pg_cron/备份
              ↕ webhook / 轮询
独立主机（Fly.io / Railway / 一台 VPS）: 常驻 MCP stdio 服务 + 需要长连接的 worker
PayPal: 托管 Checkout + webhook → Vercel /api/billing/paypal/webhook
```

Supabase 事实：Free 500MB、闲置一周暂停、无自动备份；Pro $25/月含 8GB、7 天日备；
每项目**单一区域且创建后不可更改**；若要求数据留在欧盟，选具体 EU 区域（如 Frankfurt），
不要选笼统的「Europe」组（含伦敦/苏黎世）。提供 DPA，但备份/日志/子进程/外部导出会影响数据驻留分析。

### 2.3 迁移步骤（顺序固定）

1. 定区域与套餐（Pro 起，避免暂停 + 要备份）→ 建 Supabase 项目。
2. 用现有 `server/persistence/migrations/*.sql` 在 Supabase 跑一遍；PGlite→PG 差异逐项验证（类型、索引、触发器）。
3. `DATABASE_URL` + `DB_ADAPTER=postgres` 切流；双写/回放校验（items/events/proposals 行数与哈希）。
4. API 改 serverless handler：去掉常驻进程假设；每请求建/复用 pooled client；超时与 4.5MB 限制适配。
5. MCP 独立部署：同一份代码放到常驻主机，指向同一 DATABASE_URL；客户端配置换成远端地址。
6. worker 改 Vercel Cron（Pro）或 pg_cron；幂等键必须落在 DB（已有 idempotency_keys 表）。
7. 观测：结构化日志 + 外部错误上报（Vercel 日志留存短）。

## 3. PayPal 支付规划

### 3.1 产品选择

| 选项 | 适用 | 建议 |
|---|---|---|
| 托管 Checkout（PayPal Checkout） | 一次性买断/积分包 | ✅ 首选：PayPal 管风控、争议、合规报告；我们只存订单状态，不碰卡号 |
| Subscriptions / Recurring Payments | 月费/年费 | 二期；需续费失败重试、宽限期、降级流程 |
| Expanded Checkout（自建收单体验） | 需要完全自定义 | ❌ 现阶段不要：自行承担风控与合规报告 |

费率（PayPal 官网标准费率，可能变动）：美国境内卡 2.99%+$0.49、PayPal 余额 3.49%+$0.49；
托管 Checkout 比 Expanded 略贵但换来风控/争议处理。需 PayPal 商户账号、企业银行账户、KYC。

### 3.2 系统链路

```
定价页 → POST /api/billing/checkout（创建订单，status=pending）
       → PayPal 托管页面（不收集卡信息）
       → webhook PAYMENT.CAPTURE.COMPLETED → 验签 → 幂等落库 → status=paid → entitlement 生效
       → 失败/取消 → status=failed/cancelled（不授权）
       → 退款/争议 → status=refunded/disputed → 撤销 entitlement
```

新增表（建议）：`paypal_orders`（id、user_id、amount、currency、paypal_order_id、status）、
`paypal_webhook_events`（event_id 唯一，原始 body，received_at，处理状态）、
`entitlements`（user_id、plan、valid_until）。金额用最小货币单位整数，避免浮点。

必做：webhook 签名校验（PayPal API 验证）、`event_id` 唯一约束做幂等、只对 `COMPLETED` 授权、
Sandbox 全流程测试（成功/取消/重复投递/退款/争议）、对账任务（每日拉 PayPal 交易比对）。
不要在日志里存完整 webhook body（含 PII）。

## 4. 法律调研

### 4.1 必须准备的上线材料

| 材料 | 为什么 | 要点 |
|---|---|---|
| 隐私政策 | GDPR/CCPA/PIPL 共同要求 | 列明收集类别（账号、内容、agent 会话、支付状态、日志）、用途、第三方（Supabase/Vercel/PayPal/LLM 供应商）、留存期、数据主体权利与联系方式、更新日期 |
| 服务条款 ToS | 界定服务、免责、可接受使用、账号规则 | 与隐私政策分开；写清 AI 生成内容不保证准确、用户对其上传内容负责 |
| 退款与争议政策 | PayPal 卖家保护与消费者预期 | 试用期、退款窗口、数字服务交付后的处理、争议配合 |
| DPA（数据处理协议） | GDPR Art.28 与供应商合规 | Supabase 提供 DPA；Vercel、PayPal、LLM 供应商逐一签/接受其条款；维护子处理者清单 |
| Cookie / 分析告知 | 若加分析 | 本站当前无分析脚本；加了才需要同意机制 |
| 税务与发票 | 数字服务增值税/销售税 | 取决于主体所在地与客户所在地；需 CPA 判断，PayPal 不代缴所有税 |

### 4.2 地域判断（按是否服务对应地区）

- **欧盟/英国用户**：GDPR 适用范围；Supabase 选具体 EU 区域；公开隐私政策 + DPA + 数据主体请求通道（访问/删除/更正/可携）；跨境传输分析含备份/日志/子处理者。来源：Supabase GDPR 指南。
- **加州用户**：CCPA/CPRA 要求 conspicuous 的 Privacy 链接；政策须列过去 12 个月收集的类别、披露/出售类别与第三方类别、known/delete/correct/opt-out/limit 权利与请求方法、最近更新日期；纯线上且有直接关系可只给邮箱用于知悉/删除请求；不得因行权歧视。来源：California AG CCPA 页面与法规。
- **中国大陆用户**：PIPL 域外效力可能适用；跨境传输需满足第 38 条路径之一 + 第 39 条**单独同意**（勾选通用隐私政策不算）；走标准合同需做 PIPIA、合同生效后 10 个工作日内向省级网信部门备案；门槛：非 CIIO、处理<100 万人、累计出境一般信息<10 万人/敏感信息<1 万人；超门槛走安全评估。境外处理者还可能需境内代表（Art.53）。来源：CAC《个人信息出境标准合同办法》、PIPL 第 38/39 条解读。
- **支付合规**：PayPal 托管 Checkout 下卡数据不进入我们的系统，PCI 范围显著降低（通常 SAQ A，**向 PayPal/收单方确认最终适用表**）；仍要遵守 PayPal 商户协议与卖家保护条件（发货/服务证明、争议响应时限）。
- **AI 数据处理**：LLM 调用会把用户内容发给官方三家供应商（DeepSeek / GLM / MiMo，均为中国境内服务）；隐私政策需逐一披露供应商、地区、用途与模型档位，取得相应同意/合同条款；若托管在境外（Supabase EU/US），即构成数据出境，需按服务地区分析 GDPR 传输机制与 PIPL 单独同意/PIPIA/标准合同。「不用于训练」的承诺必须与各家条款核对后再写。

### 4.3 不做（MVP）

不自建支付网关、不存卡号、不做自动税务代缴、不擅自承诺「完全合规」、不把 PIPL/GDPR 当同一套模板复制。

## 5. 阶段与依赖

| 阶段 | 内容 | 出口 | 前置决策 |
|---|---|---|---|
| P0 决策 | 服务地区、Supabase 区域/套餐、MCP 托管方式、定价模型（买断/订阅）、主体实体 | 决策记录 | 创始人 |
| P1 部署 | Supabase 建库+迁移、Vercel API/官网、MCP 独立主机、Cron | 线上可用（无支付） | P0 |
| P2 支付 | PayPal 商户账号、Sandbox、订单/webhook/entitlement、对账 | Sandbox 端到端通过 | P0 定价 |
| P3 法务 | 隐私政策/ToS/退款政策/DPA/子处理者清单/同意流 | 律师复核清单关闭 | P0 地区 |
| P4 上线 | Prod 支付、监控、备份恢复演练、Runbook | 可对外售卖 | P1–P3 |

## 6. 明确需要的额外资源（回答「是否要更多东西」）

1. **MCP 常驻主机**（Vercel 不可行）：Fly.io / Railway / VPS，或决定把 MCP 改 HTTP/SSE。
2. **Supabase Pro**（$25/月起）：Free 会暂停且无自动备份，不适合付费服务。
3. **PayPal 商户账号 + 企业银行账户 + KYC**；Webhook 端点与签名校验。
4. **域名 + 邮件服务**（注册/收据/争议通知；Vercel 不提供事务邮件）。
5. **律师（隐私/条款/PIPL 跨境）与 CPA（税务/发票）**——本规划不替代专业意见。
6. **三家 LLM 供应商（DeepSeek / GLM / MiMo）各自的 DPA / 数据处理条款**，以及境外托管 + 中国模型端点并存时的跨境合规分析。
7. **备份与恢复演练**：Supabase 日备 ≠ 已经验证过恢复。

## 2A. Railway + Supabase 替代方案（2026-11-28 评估）

结论：**运行时层面 100% 覆盖，且比 Vercel 方案少一个额外主机**。Railway 官方能力：
按秒计费的常驻服务（默认不休眠）、持久 Volume、Cron（Hobby 50 / Pro 100 个，最小 5 分钟，UTC）、
私有网络、Docker 部署、DPA（含 EU SCC / UK Addendum，基础设施在 GCP）。
计费：Hobby $5/月最低用量、Pro $20/月最低用量；CPU $20/vCPU/月、RAM $10/GB/月、
Egress $0.05/GB、Volume $0.15/GB/月。

| 需求 | Vercel 方案 | Railway 方案 |
|---|---|---|
| 官网静态站 | ✅ Vercel | ✅ Railway，或继续放 GitHub Pages（零成本） |
| REST API | ✅ serverless（有 120s/300s/4.5MB 限制） | ✅ 常驻 Node 服务，无上述限制 |
| MCP stdio | ❌ 需另找主机 | ✅ 常驻服务，指向同一 Supabase DATABASE_URL |
| worker / cron | ⚠️ Vercel Cron（Hobby 仅每天一次） | ✅ 常驻 worker + Railway Cron（≥5 分钟） |
| 持久文件 | ❌ 无状态 | ✅ Volume（但主库仍用 Supabase，volume 只放临时文件） |
| 区域 / DPA | Vercel 有 DPA | ✅ 可选区域 + DPA（EU SCC） |
| 事务邮件 | 需外部服务 | ⚠️ **Railway 在 Pro 以下阻断出站 SMTP**；Pro 也要配 SendGrid/Postmark 类服务 |

**成本估算（Railway Pro + Supabase Pro）**：Railway $20 起步 + API/MCP/worker 常驻内存
（约 0.3+0.3+0.2 GB ≈ $8）+ 平均 CPU ≈ $3 + 50GB egress ≈ $2.5 ≈ **$30–35/月**；
Supabase Pro $25/月；合计 **约 $55–60/月**。与 Vercel Pro $20 + Supabase $25 + MCP 另托管
$5–15 基本同档，但 Railway 少一个运维面。

**仍不满足的（与托管商无关）**：PayPal 商户账号 + webhook、订单/entitlement 代码、隐私政策/
ToS/退款政策、律师与 CPA、LLM 供应商 DPA、备份恢复演练。即：**托管层面 Railway+Supabase
够了；上线层面上述 P2/P3 工作一件都不能省。**

**建议**：若不想引入第三个主机，选 Railway + Supabase；官网可继续留在 GitHub Pages。
