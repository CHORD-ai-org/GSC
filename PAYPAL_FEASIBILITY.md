# PAYPAL_FEASIBILITY.md — PayPal 收款可行性详析

Status: `PROPOSED` — 2026-11-28。事实来自 PayPal 官方页面/开发者文档（检索同日）。
结论：**可行**。GSC 的数字订阅/按量收费完全能走 PayPal 托管 Checkout；但需要企业账户、
跨境协议、webhook 验签与幂等、交付证据、退款/争议流程，且费率比「3%+$0.49」的单一数字复杂。
本文档不是法律/税务意见。

## 1. 可行性结论

| 维度 | 判定 | 说明 |
|---|---|---|
| 产品形态（订阅/钱包） | ✅ | 托管 Checkout（一次性）+ Subscriptions（订阅）都支持数字服务 |
| 中国主体收款 | ✅ 有条件 | 先在 PayPal.cn 注册并接受**中国跨境支付服务用户协议**，再申请全球收单/卖家保障等服务 |
| 中国企业账户 | ✅ | 需企业名、邮箱验证、银行账户、KYC；个人卖家账户可收单但不适合 API 化订阅 |
| 提现到国内 | ✅ | PayPal 提供跨境人民币提现通道；具体费率/时限以账户后台为准 |
| PCI 合规 | ✅ 低范围 | 托管 Checkout 下卡数据不进我们系统；最终 SAQ 表需向 PayPal/收单方确认（通常 SAQ A） |
| 争议风险 | ⚠️ 可控 | 数字服务属 Seller Protection 可覆盖的「intangible goods/services」，但**必须提供交付证据** |
| 成本 | ⚠️ 需重算 | 跨境 = 标准费率 + 国际附加费 + 货币转换价差 + 固定费；不能只按 3% 估 |

## 2. 账户准备（顺序不可乱）

1. 在 **PayPal.cn** 注册并接受《PayPal 中国跨境支付服务用户协议》——官方明确：全球收单、账单、卖家保障等都属于「PayPal 全球服务」，须先完成这一步。
2. 注册 **Business（企业）账户**：验证邮箱/企业名、绑定银行账户、完成 KYC；PayPal 官方称注册免费。
3. 账户设置 → Payment preferences → 解除「Block payments from non-U.S. PayPal accounts」，否则海外买家付不进来。
4. 选择币种策略：自动换成美元，或持有最多 21 种外币、自行择时兑换（跨境销售总成本 = 标准费 + 跨境费 + 转换价差 + 固定费）。
5. 开发者后台创建 REST app，拿 client ID / secret；Sandbox 与 Live 分开。
6. 配置 webhook：订阅 `PAYMENT.CAPTURE.COMPLETED`、`PAYMENT.CAPTURE.REFUNDED`、`BILLING.SUBSCRIPTION.*`、`RISK.DISPUTE.CREATED` 等；每个 app 最多 10 个 URL。

## 3. 技术链路（Orders v2 + webhook）

```
前端定价页 → PayPal JS SDK 渲染按钮
  → POST /api/billing/checkout（服务端 create order, intent=CAPTURE）
  → PayPal 批准 → 前端回跳 → 服务端 POST /v2/checkout/orders/{id}/capture
  → webhook PAYMENT.CAPTURE.COMPLETED（验签 + 幂等）→ entitlement 生效
  → 退款/订阅取消/争议 webhook → entitlement 撤销/暂停
```

官方细节：
- Order 创建后 **3 小时**内可 capture/修改（可按场景延长到 72h）；`AUTHORIZE` 模式的授权有效期 **29 天**。
- 服务端必须调 API，不要在浏览器里直接拿 token  capture。
- webhook 接收端必须返回 **2xx**；非 2xx 会在 3 天内重试最多 **25 次** → 幂等是硬要求。
- 验签：把回调头 `PAYPAL-AUTH-ALGO` / `PAYPAL-CERT-URL` / `PAYPAL-TRANSMISSION-ID` /
  `PAYPAL-TRANSMISSION-SIG` / `PAYPAL-TRANSMISSION-TIME` + webhook_id + 原始 body
  POST 到 `/v1/notifications/verify-webhook-signature`，返回 `SUCCESS` 才处理。
- 用 `event_id` 做唯一键（我们已有 `idempotency_keys` 表模式）；不要记录完整 body（含 PII）。
- Sandbox 有 webhook simulator，可直接测成功/失败/重复投递。

## 4. 费率：为什么不能按「3% + $0.49」算

PayPal 官方口径（以欧洲商户页为例，2026-02/11 更新）：
- 标准商业交易费率约 **3.4% + 固定费**（不同市场不同）；无账户的卡支付可能低至 1.8%。
- **跨境附加费**：收款人与付款人位于不同市场时，在标准费之上加收百分比（EEA 商户收「其他市场」为 **+1.99%**，英国 +1.29%）。
- **货币转换价差**：PayPal 换汇时叠加汇率加点；持有外币余额可延后转换但不消除成本。
- 固定费按收款币种计，小额订单影响最大。

**对中国主体的实际影响**：从美国买家收 $29 Pro，粗估 = 标准 3.4% + 国际 1.99% ≈ 5.4%（$1.57）
+ 固定费（~$0.49）+ 换汇价差 → **约 $2.1–2.5/笔**，比原规划按 3% 估的高。
毛利率仍可接受（$29 − $2.5 手续费 − $5 模型 − 基建分摊），但需要按真实账单重算，
不要照搬 PRICING_PLAN §5 的旧费率。

## 5. 争议与卖家保障（数字服务的真风险）

- **覆盖范围**：Seller Protection 官方明确包括 **intangible goods（数字产品）与 services**，
  也覆盖 Unauthorized Transaction 与 Item Not Received 两类买家投诉。
- **交付证据要求**：数字服务要提供「履约证据」——服务提供的日期、接收方地址/账号等。
  ⇒ 工程上必须记录：entitlement 激活时间、用户 ID、订单号、订阅周期、关键操作日志。争议时能在 Resolution Center 按时提交。
- **不覆盖**：`Significantly Not as Described`（货不对板）、买家直接向卡组织提出的 INR、
  现金等价物/礼品卡、赌博/投资类、亲友付款。
- ⇒ 产品侧对策：定价页/ToS 写清「订阅内容、额度、退款窗口、自动续费如何取消」；
  保留用户确认记录；争议 24h 内响应；设置明确的退款政策并快速退款。
- 若要更强的欺诈防护，PayPal 有 Chargeback Protection，但要求 **Expanded Checkout** 集成与
  强制字段（卡号、持卡人名、邮箱、账单地址、metadata id）——与 MVP 的托管 Checkout 不同，二期再评估。

## 6. 托管形态下的落地风险与对策

| 风险 | 对策 |
|---|---|
| Railway/Vercel 无状态，重启丢 webhook 幂等状态 | 幂等键落 Supabase，不落内存 |
| webhook 重试风暴（25 次/3 天） | 验签通过立刻 2xx；业务处理异步化/队列化 |
| 伪造 webhook | 必须走官方 verify 接口，不能只比对我们自己生成的 token |
| 重复扣款/重复授权 | `event_id` 唯一约束 + 订单状态机（created→approved→captured→paid/refunded） |
| 用户付了但 entitlement 没生效 | capture 成功后立即写 entitlement；webhook 只做确认与对账；每日对账任务 |
| 密钥泄漏 | client secret 放 Railway/Vercel Env，绝不入库或日志 |
| 退款后仍可用 | 订阅取消/退款 webhook → 撤销 entitlement；下次请求校验 |

## 7. 订阅与按量的 PayPal 产品映射

| 我们的模式 | PayPal 产品 | 关键事件 |
|---|---|---|
| Pro/Team 月付/年付 | Subscriptions（后台建 plan ID） | `BILLING.SUBSCRIPTION.ACTIVATED` / `CANCELLED` / `PAYMENT.SALE.COMPLETED` |
| 按量钱包充值 | Orders v2 托管 Checkout（一次性） | `PAYMENT.CAPTURE.COMPLETED` → credit 入账 |
| 超额补包 | 同上，二期可做自动扣款（需用户授权 billing agreement） | 争议风险高，MVP 不做 |

## 8. 法律/税务必须一并处理

- 隐私政策披露 PayPal 作为支付处理者（收集支付状态、订单号、邮箱），并列入子处理者清单。
- 中国主体跨境收款涉及外汇与人民币提现规则；公司主体、发票、增值税/销售税由 CPA 判断。
- 欧盟/加州用户适用 GDPR/CCPA 的披露与请求权；退款政策须与 ToS 一致。
- 不要写「PayPal 保障退款」这类承诺——保障有资格条件，SNAD 明确不覆盖。

## 9. Go / No-Go 清单

- [ ] PayPal.cn 跨境协议已接受、企业账户 KYC 通过、海外付款未屏蔽
- [ ] Sandbox 完成：create → capture → webhook 验签 → entitlement → 退款 → 重复投递
- [ ] 幂等键/状态机落库，webhook 2xx 快速返回
- [ ] 交付证据日志（用户 ID / 订单 / 激活时间 / 周期）可导出
- [ ] ToS、退款政策、隐私政策列明 PayPal 与数字服务特性
- [ ] 用真实费率重算 PRICING_PLAN §5 毛利红线
- [ ] CPA 确认主体、发票、税务；律师确认跨境与消费者条款

**判定**：以上清单全部打勾 → 开 Prod；任何一项未打勾 → 只跑 Sandbox。
