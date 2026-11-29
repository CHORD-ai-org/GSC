# PAYMENT_SYSTEM_PLAN.md — GSC 支付系统开发计划

Status: `EXECUTED` — 2026-11-29（D-120）。四批 A/B/C/D 全部落地（bb96b6e…48f37cb）；价格点见 PRICING_PLAN v4。配套 `PRICING_PLAN.md`（v3 双资源计费）、
`PAYPAL_FEASIBILITY.md`（收款可行性 + 双通道评估）、`DEPLOY_PAYMENT_LEGAL_PLAN.md`（部署/法律）。
本计划**只规划、不实现**；实现从批次 A 起按批执行。

## 1. 范围与原则

- **做**：PayPal 企业账户收款（订阅 + credit pack）、BT/AC 计量与额度护栏、entitlement 授权、账单 UI。
- **不做（但留技术接口）**：USDT 收款。§2 定义预留边界——数据模型与抽象层现在就分开，未来接第二通道不改业务层。
- **不做**：真实退款审批流、发票开具、税务申报、争议人工处理（这些是 PAYPAL_FEASIBILITY §9 的上线清单，不是本计划）。
- 前置条件：PayPal 企业账户 KYC + Sandbox 凭证 + 价格点定稿（见 §6）。无凭证时只能做 Sandbox/桩验收。

## 2. 渠道抽象：留 USDT 的技术，但不实现

| 预留点 | 现在就做 | 现在不做 |
|---|---|---|
| 数据模型 | `payment_orders.channel` / `payment_webhook_events.channel` 字段，值域允许 `paypal` 与 `usdt`，当前只写 `paypal` | USDT 订单、链上地址、交易哈希 |
| webhook 抽象 | `verifyWebhook(channel, req)` 接口 + PayPal 实现 | USDT 网关适配器、验签实现 |
| 金额口径 | 统一存 `amount_usd_cents`，AC 按收款时刻 $ 等值锁定 | USDT 价格源、币价波动换算 |
| entitlement | 只绑 user + plan + 周期，**不绑 channel** | 任何渠道专属权益 |
| 业务层 | 订单状态机与渠道解耦（`created→authorized→captured→refunded`） | 第二套状态机 |

一句话边界：**表结构允许第二通道，代码不产生第二通道，UI 不显示第二通道。**

## 3. 批次计划

| 批次 | 内容 | 出口条件 |
|---|---|---|
| A 数据模型 | 0020 迁移（5 表）+ schema.ts + repo + 单元测试 | 迁移可跑、约束与幂等键测试通过 |
| B PayPal 收款闭环 | Orders v2 create/capture + webhook 验签 + entitlement 落库 | Sandbox：成功支付→权益生效；重复 webhook 不重复授权 |
| C 计量与护栏 | BT middleware + AC 换算（供应商价格表）+ 额度账本 + 硬停 | 单元测试：三家价格换算正确；agent 流量计费、浏览器浏览免费；到 100% 返回 429 |
| D 账单 UI + 验收 | settings 新增「账单」分区；Sandbox 全链 + CDP 截图 | 用户能在 UI 看到套餐/额度/用量/账单；全链无 JS 错误 |

### 批次 A — 数据模型（迁移 0020）

新增 5 张表（`server/persistence/migrations/0020_payments.sql`，追加到 `schema.ts` 的 `schema` 导出）：

| 表 | 关键列 | 作用 |
|---|---|---|
| `payment_orders` | id, user_id, `channel`(paypal\|usdt), kind(subscription\|credit_pack), plan_id, status, `amount_usd_cents`, external_order_id, created_at/updated_at | 订单；unique(channel, external_order_id) 防重 |
| `payment_webhook_events` | id(provider event id), channel, type, payload_hash, received_at, status | 幂等：(channel, id) 主键，重复投递直接 2xx |
| `entitlements` | id, user_id, plan, status(active\|past_due\|canceled), bt_allowance_bytes, ac_allowance, period_start/end, external_sub_id | 权益；不绑 channel |
| `usage_ledger` | id, user_id, kind(bt\|ac), amount, model?, provider?, request_id, created_at | 用量流水，账单展示与 80%/100% 提醒的数据源 |
| `provider_prices` | version, provider, model, in_miss, out, cache_hit, effective_from | 价格表版本化（PRICING_PLAN §2.2 要求），不写死在账单里 |

**接线点**：`server/repo/payments.ts`（新文件，CRUD + 状态机）、`server/repo/entitlements.ts`、`server/repo/usage.ts`。
**测试**：`server/repo/payments.test.ts`——unique 约束、幂等键、状态机非法跃迁拒绝。

### 批次 B — PayPal 收款闭环

- `POST /api/billing/checkout`（body: planId | creditPack）→ 调 PayPal Orders v2 create，返回 approve URL。
- `POST /api/billing/paypal/webhook` → 调官方 `/v1/notifications/verify-webhook-signature` 验签；订阅
  `PAYMENT.CAPTURE.COMPLETED` / `PAYMENT.CAPTURE.REFUNDED` / `BILLING.SUBSCRIPTION.*` / `RISK.DISPUTE.CREATED`；
  事件落 `payment_webhook_events`（幂等）→ 立刻 2xx → 异步写 `payment_orders` + `entitlements`。
- `GET /api/billing/entitlement` → 当前套餐与剩余额度。
- `POST /api/billing/cancel` → 取消订阅（PayPal Subscriptions cancel）。
- 配置：`server/config.ts` 加 PayPal clientId/secret/webhookId/baseUrl（Sandbox/Live 分开），缺凭证时 billing 路由返回明确降级提示。
- **接线点**：`server/router.ts` 的 `ROUTES` 数组 + `RouteCtx.viewerId`；验签走 `server/paypal/verify.ts`（新）。
- **测试**：`server/paypal/paypal.test.ts`——验签失败拒绝、event_id 重复投递幂等、COMPLETED 才授权、REFUNDED 撤权。

### 批次 C — 计量与护栏

- BT：`server/middleware/usage.ts`（新）——HTTP 层按 token.kind 分流，仅 agent token 的
  `/api/ingest/*` 请求体与 `/api/items/*`、`/api/search*` 响应体计入；浏览器 user token 浏览不计。
- AC：LLM 调用后按 `usage` × 当前价格表算 AC（`src/lib/providerPricing.ts`，PRICING_PLAN §2.2）；
  MiMo Token Plan（`tp-` key）按套餐月费÷额度摊算，避免双重收费。
- 额度账本：`usage_ledger` 流水 + entitlement 余量；80%/100% 邮件提醒（依赖事务邮件服务，见 §6）；
  到 100% 返回 429 + `X-GSC-Limit: bt|ac`，不静默欠费。
- **测试**：`src/lib/providerPricing.test.ts`（三家价格换算）、`server/middleware/usage.test.ts`（分流边界）。

### 批次 D — 账单 UI + 验收

- `src/views/pages.tsx`：`SettingsSection` 加 `'billing'`，新增账单分区——当前套餐卡、BT/AC 额度进度条、
  用量明细、升级/取消按钮；视觉沿用 `connections.module.css` 的语言（chip、徽章、10px 圆角），新建 `billing.module.css`。
- `src/lib/strings.ts` 加中英文案；`src/services/api.ts` 加 billing 接口与类型。
- **验收**：Sandbox 全链（create → approve → capture → webhook → entitlement → 用量扣减 → 80%/100% 提醒 → 429 →
  退款 → 重复 webhook → 验签失败拒绝）；CDP 截图入 `ui-prototype/shots/`。

## 4. 具体例子（用户旅程）

1. 用户在设置 › 账单点「升级 Pro（$29/月）」→ 跳 PayPal 托管结账（我们不碰卡号）。
2. 用户付完回来，PayPal 发 `PAYMENT.CAPTURE.COMPLETED` webhook → 验签通过 → 事件落库（幂等）→
   `entitlements` 写 active（50GB BT + 5,000 AC，周期 30 天）。
3. 用户的 agent 调 MCP：请求/响应字节记 BT，模型调用按 DeepSeek/GLM/MiMo 实际价格记 AC。
4. 用到 80% 发邮件提醒；到 100% 返回 429 + `X-GSC-Limit: ac`，agent 停下来，不产生欠费。
5. 用户点「取消」→ 订阅取消，当前周期结束权益到期；退款 webhook 触发撤权。

## 5. 验收口径

- tsc = 0；eslint 0；vitest 全绿（新增：repo 幂等/约束、PayPal 验签与状态机、价格换算、计量分流）。
- Sandbox 全链走通；0 JS 错误；CDP 截图（账单页三态：无套餐 / active / 超额 429）。
- USDT 预留自查：schema 允许 `usdt` 值，但全仓无 USDT 地址/验签/价格源/UI 入口。

## 6. 待决策（P0，不拍不能进批次 B）

1. ~~**价格点定稿**~~ — **已定**（2026-11-29）：Pro $0.99 / Max $3.99 / Business $2.99（团队领导人；同日 ×1/10，内含额度未减——开收款前须重调，见 PRICING_PLAN §5）。见 `PRICING_PLAN.md` v4。
2. **先做哪种**：建议先 credit pack 买断（Orders v2 单笔最简单）跑通闭环，订阅（Subscriptions）紧随；还是两个一起？
3. **Sandbox 凭证**：谁提供 PayPal 企业账户开发者凭证？无凭证时 B/C/D 只能用桩验收。
4. **事务邮件服务**：Railway Pro 以下阻断出站 SMTP——80%/100% 提醒用 SendGrid/Postmark 还是先只做 UI 红条？
5. **邮件提醒阈值**：80%/100% 两档是否够，要不要加 50%？
6. **企业账户后台**：Subscriptions 需在 PayPal 企业账户后台开启；是否已确认可开通？
