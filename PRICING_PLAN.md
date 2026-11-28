# PRICING_PLAN.md — GSC 定价 v3：订阅 + 按量（三模型成本归一化）

Status: `PROPOSED` — 2026-11-28（v3 重构，取代 v2 固定 WT 权重）。
官方默认模型族：**DeepSeek / GLM（智谱）/ MiMo**（创始人决策）。配套 `DEPLOY_PAYMENT_LEGAL_PLAN.md`。

**v2 的问题**：固定权重（输入 1 / 输出 3 / 缓存 0.2）假设各家价格比例相同。实测不成立：
DeepSeek 输出/输入约 4 倍且有峰谷 2 倍差，MiMo 约 2 倍，GLM 旗舰输出约 3.5 倍。
**v3 改为按供应商实际账单金额归一化计费**，三家共用一种单位，毛利不被模型组合吃穿。

## 1. 原则

1. 两套模式：订阅 = 固定月费 + 内含额度；按量 = 无月费 + credit 钱包。
2. 只对 agent 工作计费；浏览器会话（user token）的浏览免费。
3. **成本归一化**：AI 用量按供应商真实单价折算，不用固定 token 权重猜。
4. 默认不欠费：超额默认硬停；每日上限兜底。
5. 目标毛利：≥65%。价格表随供应商调价更新，更新前不涨价。

## 2. 双资源定义

### 2.1 BT — Billable Transfer（传输字节）

计入：agent（PAT/agent token）经 `POST /api/ingest/*` 传入的请求体、MCP JSON-RPC 请求与响应体、
带 agent token 的 `/api/items/*` 与 `/api/search*` 响应体。
不计入：浏览器 user token 的浏览、静态资源、webhook、healthz、认证握手。
GB = 10⁹ bytes；同一字节读两次算两次。计量点：HTTP middleware，按 `token.kind` 分流。

### 2.2 AC — AI Credit（成本归一化 AI 额度）

**1 AC = $0.001 的实际模型供应商费用**。每次调用按响应里的 `usage` 和当前价格表计算：

```
AC = (prompt_tokens_miss × in_miss + completion_tokens × out + cached_tokens × cache_hit) / 1000
```

价格表版本化在服务端（`src/lib/providerPricing.ts`，P1 实现），不在账单里猜价格。
账单展示原始 token + 换算 AC + 使用的模型，用户可核对。

**官方三家价格表（2026-11-28 官方页面，USD/百万 token；CNY 按约 7.2 换算，实际以账单汇率为准）**

| 供应商 / 模型 | 输入未命中 | 输出 | 缓存命中 | 备注 |
|---|---|---|---|---|
| MiMo v2.6-flash | $0.14（¥1） | $0.28（¥2） | $0.0028（¥0.02） | 海外价；批量推理半价 |
| MiMo v2.6-pro | $0.435（¥3） | $0.87（¥6） | $0.0036（¥0.025） | 同上 |
| DeepSeek V4.1-Flash | $0.15 闲 / $0.30 峰 | $0.60 / $1.20 | $0.003 / $0.006 | 峰时：周一至周五 01–04、06–10 UTC，周末全天闲时 |
| DeepSeek V4-Pro | $0.66 / $1.32 | $1.98 / $3.96 | $0.022 / $0.044 | 峰谷同上 |
| GLM-5.3-Flash | ¥0.8 ≈ $0.11 | ¥2.8 ≈ $0.39 | ¥0.23 ≈ $0.032 | 限时五折期间 ¥0.4/¥1.4/¥0.115 |
| GLM-5.3 | ¥8 ≈ $1.1 | ¥28 ≈ $3.9 | ¥2 ≈ $0.28 | 旗舰，默认不用于常规 agent 任务 |

**MiMo Token Plan（当前 `tp-` key）不是按量计费**：它是套餐额度。该模式按「月费 ÷ 套餐包含 token」折算有效单价记 AC，
并在账单注明「套餐摊算」；不要同时对套餐费和 token 双重收费。

### 2.3 默认路由与护栏

- 官方三家都可配置；**常规 agent 任务默认走 Flash 档**（MiMo flash / DeepSeek flash / GLM flash），
  旗舰档需用户显式选择。
- 每用户每日上限：**2,000 AC（$2 供应商成本）或 $10 等值 BT，先到先停**；80%/100% 邮件提醒。
- 到 100% 返回 429 + `X-GSC-Limit: bt|ac`。不静默产生欠费。

## 3. 模式 A：订阅

| 档位 | 月付 | 年付 | BT/月 | AC/月（内含成本） | 席位 | 超额 BT | 超额 AC |
|---|---|---|---|---|---|---|---|
| Free | $0 | — | 1 GB | 500（$0.5） | 1 | 硬停 | 硬停 |
| Pro | $29 | $290 | 50 GB | 5,000（$5） | 3 | $0.50/GB | $2.50/1,000 AC |
| Team | $99 | $990 | 250 GB | 20,000（$20） | 10 | $0.30/GB | $2.00/1,000 AC |

- 内含额度每月重置、不累积；席位按人，agent token 不占席位。
- 超额需显式开启，且仍受日上限约束。

## 4. 模式 B：按量

| 项目 | 规则 |
|---|---|
| 月费 | $0 |
| 免费额度 | 每月 5 GB BT + 500 AC |
| 单价 | BT $1/GB；AC $3/1,000（约 3 倍成本，覆盖支付固定成本与波动） |
| 钱包 | 预存 $10 / $50 / $200 |
| 转换 | 升级订阅时剩余 credit 抵扣首月 |

## 5. 成本与毛利自检

| 项 | 金额 |
|---|---|
| 固定基建 | $55–60/月（Railway Pro ~$30–35 + Supabase Pro $25） |
| PayPal 费用 | 跨境约 5.4% + 固定费 + 换汇价差（见 `PAYPAL_FEASIBILITY.md` §4；原 3% 假设已作废） |
| Pro 内含模型成本 | $5/月（5,000 AC） |
| 回本线 | **3 个 Pro**：$87 收入 − $15 模型 − ~$4 支付 − $60 基建 = **+$8**；4 个起明显盈利 |
| 毛利红线 | 若实测模型成本 > $8/用户/月，必须下调 AC 内含或涨价（不能硬扛） |

## 6. 场景核算

| 用户 | 月用量 | 推荐 | 月费 |
|---|---|---|---|
| 试水 | ~2GB / ~600 AC | 按量 | $0 |
| 独立开发者（2 agent 日常） | ~8GB / ~3,000 AC | Pro | $29 |
| 小团队（5 人 + 4 agent） | ~60GB / ~12,000 AC | Pro（超 10GB + 7,000 AC） | $29 + $5 + $17.5 ≈ $51.5 |
| 重工作流 | ~180GB / ~35,000 AC | Team | $99 |

## 7. PayPal 映射

订阅 → PayPal Subscriptions（月/年 plan ID），`BILLING.SUBSCRIPTION.*` webhook 同步 entitlement；
按量 → 托管 Checkout 充值 `paypal_orders`；订阅超额 MVP 用补充包 Checkout，不做自动追扣。
新增表：`usage_daily(user_id, day, bt, ac, provider_breakdown)`、`credit_ledger`、`provider_price_versions`。
细节见 `DEPLOY_PAYMENT_LEGAL_PLAN.md` §3。

## 8. 任务卡（AGENTS.md §3）

- **Purpose**：三家模型成本不同，定价必须与实际账单挂钩，同时保持用户可预测。
- **Scope**：BT/AC 计量、官方三家路由与价格表、订阅/按量档位、硬护栏、PayPal 映射。
- **Interacts with**：`src/lib/providers.ts`、`server/agent/llm.ts`（usage 捕获）、`server/router.ts`（middleware）、PayPal。
- **Does not own**：支付代码、税务、供应商合同谈判、企业报价。
- **User flow**：选套餐 → PayPal → agent 工作 → 用量页看 BT/AC 与模型明细 → 80% 提醒 → 升级/充值。
- **Minimum implementation**：价格表版本化 + AC 换算 + BT 计量 + 日上限 + 两档订阅 + 按量钱包。
- **Test method**：对三家各打固定 prompt，核对 usage→AC 与供应商账单差值 <5%；峰谷切换回归；429 测试。

## 9. 待决策

1. 价格点与内含 BT/AC（本文件为建议值）。
2. 超额 AC 单价（$2.5 / $2 每 1,000 AC）是否留足 margin。
3. 日上限 2,000 AC 是否过紧（重度用户需申请提高）。
4. 是否把 DeepSeek 峰谷时段纳入调度（夜间批量降压），以及 GLM 旗舰是否单独计价。
5. MiMo Token Plan 摊算口径（需拿到套餐 token 额度）。
6. 年付折扣、Team 席位上限、企业报价。
