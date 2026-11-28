# PRICING_PLAN.md — GSC 定价 v2：订阅 + 按量（双资源计量）

Status: `PROPOSED` — 2026-11-28（重构版，取代 v1 单字节计费）。价格数字为建议值，需创始人拍板。
配套 `DEPLOY_PAYMENT_LEGAL_PLAN.md`。**v1 致命问题：只按传输字节收费，LLM token 成本不受控——重度用户可能负毛利。v2 同时计量两种资源。**

## 1. 原则

1. **两套模式，不混着算**：订阅 = 固定月费 + 内含双资源额度；按量 = 无月费 + credit 钱包扣费。
2. **只对 agent 工作计费**：浏览器会话（user token）的浏览不计费；人工查看自己的库不该被收费。
3. **计费单位必须能对账**：GB = 10⁹ bytes；token 按加权口径（WT），账单到日、到 token kind。
4. **毛利优先**：定价必须覆盖固定基建（~$55–60/月）、LLM 可变成本、PayPal 手续费（约 3% + $0.49/笔）；目标毛利率 ≥65%。
5. **默认不欠费**：超额默认硬停，用户显式开启后才计费；每天有上限。

## 2. 双资源定义（v2 核心）

### 2.1 BT — Billable Transfer（传输量）

agent 通过 API/MCP 实际传输的字节数，按成功请求计：

| 计入 | 不计入 |
|---|---|
| `POST /api/ingest/*` 请求体（采集进来的原文） | 浏览器会话（user token）的列表/详情读取 |
| MCP JSON-RPC 请求 + 响应体 | 静态资源、官网、favicon |
| 带 PAT/agent token 的 `/api/items/*`、`/api/search*` 响应体 | PayPal webhook、healthz、认证握手 |

同一字节被读两次算两次（确实搬了两次）。计量点：HTTP middleware，按 `token.kind` 分流。

### 2.2 WT — Weighted Token（加权 token）

LLM 调用消耗，用来绑定真正在涨的可变成本：

| 类型 | 权重 | 原因 |
|---|---|---|
| 输入 token（含工具定义、上下文） | 1 | 基准 |
| 输出 token | 3 | 更贵，默认权重；供应商实际比价出来后校准 |
| 缓存命中 token | 0.2 | 若有 prompt caching |

**当前默认 LLM 端点为境内 MiMo，官方价格未公开检索到——WT 单价是暂定值，必须在第一张真实账单后校准。**
用量页显示原始 input/output/cached token 及 WT 换算，用户可核对。

### 2.3 硬护栏（防止单用户烧穿毛利）

- 默认：**每用户每天 5M WT 或 $10 等值，先到先停**；可申请提高。
- 80% / 100% 邮件提醒；到 100% 返回 429 + `X-GSC-Limit: bt|wt`。
- 不静默产生欠费；订阅超额需显式开启（默认关闭）。

## 3. 模式 A：订阅

| 档位 | 月付 | 年付 | BT/月 | WT/月 | 席位 | 超额 BT | 超额 WT |
|---|---|---|---|---|---|---|---|
| Free | $0 | — | 1 GB | 1M | 1 | 硬停 | 硬停 |
| Pro | $29 | $290（省 2 月） | 50 GB | 30M | 3 | $0.50/GB | $1.50/1M WT |
| Team | $99 | $990 | 250 GB | 150M | 10 | $0.30/GB | $1.00/1M WT |

- 年付是订阅优惠，内含额度**每月重置、不累积**。
- 席位按可登录成员数；agent token 不占席位。
- 超额按月结算，且受 §2.3 日上限约束。

## 4. 模式 B：按量（无订阅）

| 项目 | 规则 |
|---|---|
| 月费 | $0 |
| 免费额度 | 每月 5 GB BT + 2M WT |
| 单价 | BT $1/GB；WT $2/1M（高于订阅超额，覆盖支付固定成本与不确定性） |
| 钱包 | 预存 credit：$10 / $50 / $200；余额不足即停服 |
| 转换 | 随时升级订阅，剩余 credit 抵扣首月 |

## 5. 成本与毛利自检（定价依据）

| 项 | 金额/月 | 说明 |
|---|---|---|
| 固定基建 | $55–60 | Railway Pro ~$30–35 + Supabase Pro $25 |
| PayPal 手续费 | ~3% + $0.49/笔 | 托管 Checkout 标准费率 |
| 单用户变量成本（Pro 满载） | BT 50×$0.05=$2.5 + WT 30M×成本 + 手续费 | WT 成本待账单校准 |
| 回本线 | **3 个 Pro 用户** | 3×$29≈$87 覆盖固定成本；第 4 个起是利润 |

**毛利红线**：若实测 WT 成本 > $0.50/1M，Pro 的 30M 内含将吃掉大半月费 → 必须下调内含或上调超额价，不能先上线再说。

## 6. 场景核算

| 用户 | 行为 | 月用量 | 推荐 | 月费 |
|---|---|---|---|---|
| 试水 | 偶尔读几条上下文 | ~2GB / ~1M WT | 按量 | $0 |
| 独立开发者 | 2 个 agent 日常笔记/代码上下文 | ~8GB / ~12M WT | Pro | $29 |
| 小团队 | 5 人 + 4 常驻 agent | ~60GB / ~45M WT | Pro（超 10GB + 15M WT） | $29 + $5 + $22.5 ≈ $56.5 |
| 重工作流 | 多 agent 批量处理文档 | ~180GB / ~120M WT | Team | $99 |

## 7. PayPal 映射

| 模式 | PayPal 产品 | 落地 |
|---|---|---|
| 订阅 | Subscriptions（月/年 plan ID） | `BILLING.SUBSCRIPTION.*` webhook 同步 entitlement |
| 按量充值 | 托管 Checkout 一次性支付 | `paypal_orders` 记 credit 到账 |
| 订阅超额 | 二期：补充流量包 Checkout；自动追扣需 PayPal 授权，MVP 不做 | 避免争议 |

表结构见 `DEPLOY_PAYMENT_LEGAL_PLAN.md` §3，另加 `usage_daily(user_id, day, bt, wt, tokens_raw)` 与 `credit_ledger`。

## 8. 任务卡（AGENTS.md §3）

- **Purpose**：让收入与 agent 实际工作量成正比，同时保住毛利、用户可预测。
- **Scope**：定价档位、BT/WT 计量、日上限、PayPal 映射、用量页。
- **Interacts with**：`server/router.ts`（middleware）、`server/persistence/schema.ts`、`server/config.ts`（LLM）、PayPal。
- **Does not own**：支付代码、税务、企业合同价、供应商价格谈判。
- **User flow**：官网定价 → 选订阅/按量 → PayPal → 用量页看 BT/WT → 80% 提醒 → 升级或充值。
- **Minimum implementation**：BT/WT 中间件 + 日汇总 + Free/Pro 订阅 + 按量钱包 + 硬上限。
- **Test method**：Sandbox 订阅/充值/退款；固定 payload 打 1GB 与 1M WT 边界；429 回归。

## 9. 待决策（确认后执行）

1. 价格点、内含量、WT 权重（1/3/0.2）与超额单价。
2. 是否接受「读两次算两次」（备选只计 ingest）。
3. 日上限默认值（建议 5M WT / $10）。
4. 年付折扣（建议 2 个月）与 Team 席位上限。
5. LLM 供应商价格拿到后，重算 §5 毛利红线。
6. 是否做企业/自托管报价（本计划不含）。
