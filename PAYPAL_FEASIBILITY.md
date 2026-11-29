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
| 提现到国内 | ✅ | PayPal 跨境收款：结汇成**人民币**到境内银行账户；单笔最低 $20，最快 4 小时 |
| 美元原币打到国内 Visa 卡 | ❌ | 国内 Visa 卡多为信用卡（付款工具，非收款账户）；中国账户提现按 PayPal 汇率换成人民币。详见 §2A |
| PCI 合规 | ✅ 低范围 | 托管 Checkout 下卡数据不进我们系统；最终 SAQ 表需向 PayPal/收单方确认（通常 SAQ A） |
| 争议风险 | ⚠️ 可控 | 数字服务属 Seller Protection 可覆盖的「intangible goods/services」，但**必须提供交付证据** |
| 成本 | ⚠️ 需重算 | 跨境 = 标准费率 + 国际附加费 + 货币转换价差 + 固定费；不能只按 3% 估 |

## 2. 账户准备（顺序不可乱）

1. 在 **PayPal.cn** 注册并接受《PayPal 中国跨境支付服务用户协议》——官方明确：全球收单、账单、卖家保障等都属于「PayPal 全球服务」，须先完成这一步。
2. 注册 **Business（企业）账户**：验证邮箱/企业名、绑定银行账户、完成 KYC；PayPal 官方称注册免费。
   ⚠️ 中国协议明确「企业账户并非支付账户，目前不支持在中国境内进行储值、记录资金余额及发起相关支付指令等功能」——收款先记为**待结算资金**（非余额，不可消费/转账），需经跨境收款结算到境内银行账户。见 §2A。
3. 账户设置 → Payment preferences → 解除「Block payments from non-U.S. PayPal accounts」，否则海外买家付不进来。
4. 选择币种策略：自动换成美元，或持有最多 21 种外币、自行择时兑换（跨境销售总成本 = 标准费 + 跨境费 + 转换价差 + 固定费）。
5. 开发者后台创建 REST app，拿 client ID / secret；Sandbox 与 Live 分开。
6. 配置 webhook：订阅 `PAYMENT.CAPTURE.COMPLETED`、`PAYMENT.CAPTURE.REFUNDED`、`BILLING.SUBSCRIPTION.*`、`RISK.DISPUTE.CREATED` 等；每个 app 最多 10 个 URL。

## 2A. 能否把美元收到自己的 Visa 卡上？（2026-11-29 补）

**结论：中国账户不行；美国账户 + Visa 借记卡可以，但钱最终进的是卡关联的银行账户。**

| 场景 | 判定 | 官方口径 |
|---|---|---|
| 国内 Visa **信用卡**收美元 | ❌ | 信用卡是付款工具；全球条款明确「无法使用信用卡对 PayPal 余额进行充值」。退款原路退回≠收款 |
| 美元**原币**进国内卡 | ❌ | 全球条款：可提现币种只能是开户币种或 PayPal 支持提现的币种；其他币种提现时按 PayPal 交易汇率（含兑换费）强制兑换 |
| 人民币到国内银行卡 | ✅ | PayPal 跨境收款：资金结算至**境内银行账户**（结汇为人民币）。企业可绑公司账户或法人名下银行卡，个人绑个人银行卡；单笔最低 $20，13 点前提交最快 4 小时到账 |
| 美元到美国 Visa **借记卡** | ✅ 有条件 | 美国 PayPal 帮助中心：可转到符合条件的 Visa/Mastercard/Discover **借记卡**。Instant Transfer 约 30 分钟、收费、$1 起、$5,000/笔/日、$5,000/周、$15,000/月；Standard Transfer 约 48 小时、免费、仅符合条件的 Visa 借记卡。官方措辞是「把钱送到该卡关联的银行账户」 |

**对中国主体的实际路径**：PayPal 余额 →「跨境收款」→ 人民币到境内银行卡（最快 4 小时）。要「美元形态」则需另开美国 PayPal 账户 + 美国银行账户/借记卡（或香港账户），额外 KYC 与税务成本，早期项目不值得。全球条款虽列出「提现至借记卡或信用卡（如适用）」，但**是否可用由账户注册地与市场决定**，中国账户实际以跨境收款为主。

**GSC 建议**：收美元、提人民币到国内储蓄卡；不要在定价/财务模型里假设「美元直接进 Visa 信用卡」。

**能不能只留在 PayPal 账户里？** 分账户类型：

| 账户 | 能否把钱留在 PayPal 余额里 |
|---|---|
| 个人 PayPal（全球服务） | ✅ 可以。收款默认进余额，可同时持有多个币种（含美元），不提现就留着；代价：余额是**对 PayPal 的无担保债权、无利息、不受存款保险保护**，PayPal 可将汇总资金投资并保留收益 |
| 中国企业账户 | ❌/⚠️ 不支持。中国协议原文：「您的企业账户并非支付账户，目前不支持在中国境内进行储值、记录资金余额及发起相关支付指令等功能」；收款是**待结算资金**（非余额，不能消费或单独转账），必须走跨境收款结算到境内银行账户 |
| 美国 PayPal 商业账户 | ✅ 可持有余额（PayPal Balance Account），同样不付利息 |

**对 GSC 的影响**：按 §2 走中国企业账户时，财务模型要按「收款 → 跨境收款结汇 → 人民币入账」设计，不能假设美元余额可长期停留。若想留美元余额，需用个人 PayPal 账户或美国主体账户，但个人卖家账户不适合 API 化订阅。

**个人 PayPal 账户能否用于 GSC？——不能作为正式方案**（2026-11-29 补，官方开发者文档）：

| 能力 | 个人卖家账户 | 依据 |
|---|---|---|
| 生产 REST API（Orders v2 + webhook + entitlement 自动开通） | ❌ | PayPal 开发者文档：上线集成必须 **PayPal Business account in good standing** |
| Subscriptions 订阅自动续费 | ❌ | 集成前置条件：需 enabled for Subscriptions 的 Business account；中国官网：订阅收费在企业账户后台开启 |
| Usage-based Billing（按量计费） | ❌ | 需 Business account + **Expanded Checkout 批准** |
| 付款链接 / 二维码 / 复制粘贴付款按钮 | ✅ | 个人卖家账户支持「无编程全球收单」，适合一次性买断 + 人工开通 |
| 跨境收款到境内个人银行卡 | ✅ | 个人卖家账户支持 |

**结论**：GSC 的订阅 + 按量计费 + webhook 自动授权链路**必须企业账户**。个人卖家账户只能在 MVP 阶段用来验证付费意愿（付款链接收买断、人工开 entitlement），是临时方案，不能作为正式收款架构。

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

## 10. 双通道（PayPal + USDT）可行性（2026-11-29 评估）

**结论：技术上能，中国主体下不能。** 分两层看：

| 层面 | 判定 | 依据 |
|---|---|---|
| 工程架构（双通道并存） | ✅ 可做 | 统一订单表 + 统一 entitlement：两个 webhook 入口各自验签，事件 `event_id` 幂等，支付成功后统一按 $ 等值扣 AC；渠道差异不进入业务层 |
| USDT 作为合规收款通道 | ⚠️ 仅非中国主体 | Coinbase Business 官方：USDT 支付仅「U.S. and select jurisdictions」可用，自动转换并以 USDC 结算；中国主体不在开放范围 |
| 中国主体直接收 USDT | ❌ 不做 | 境内虚拟货币交易/兑付监管风险（2021 年十部委通知口径），且企业银行账户与外汇合规无法闭合。**需律师出具书面意见才可重新评估** |
| USDT 订阅 | ⚠️ 弱 | 主流网关是 payment link / checkout / invoice（一次性），无 PayPal Subscriptions 等价的原生自动续费；按量计费需链上授权或逐笔确认 |

**战略契合点（值得记住）**：Coinbase Business 已支持通过 **x402**（机器对机器支付开放标准）让 AI agent 直接付款，USDC 即时结算、无拒付。这对 GSC「给 agent 用的上下文基础设施」是天然契合——但**应评估 x402 + USDC，而不是 USDT**，且前提是有合规的境外主体。

**落地计划**：见 `PAYMENT_SYSTEM_PLAN.md`——渠道抽象层预留 USDT（表字段允许 `usdt`、webhook 验签接口、金额统一 USD cents、
entitlement 不绑渠道），但不写 USDT 适配器、价格源与 UI 入口。一期只实现 PayPal。

**建议分期**：
1. **P0（当前）**：只做 PayPal 企业账户 + 托管 Checkout；USDT 不进财务模型。
2. **P1（有境外主体后）**：接入合规网关（Coinbase Business 或同类）作为第二通道，订单层加 `channel` 字段，复用同一 entitlement 状态机。
3. **P2（agent 原生支付）**：评估 x402 + USDC，让 agent 自助付费——这才是「双通道」对 GSC 的真正价值，不是多一个法币入口。

**双通道会新增的工作量**（不只是接个按钮）：两套 webhook 验签与幂等、USDT 价格波动下的 AC 换算规则（按收款时刻 $ 等值锁定）、无拒付但也没有 PayPal 争议保护的退款流程、稳定币入账的财务/税务处理、以及给用户的「两种支付选哪个」引导文案。
