# PRICING_PLAN.md — GSC 定价：订阅 + 按数据传输量

Status: `PROPOSED` — 2026-11-28。配套 `DEPLOY_PAYMENT_LEGAL_PLAN.md`（D-112 规划）。
价格数字为**建议值**，非已定决策；需创始人拍板后用 PayPal 商户后台配置。

## 1. 原则

1. **两套模式，不混收费**：订阅 = 可预测的月费 + 内含流量；按量 = 无月费 + 用多少付多少。
2. **只对「agent 真正搬动的数据」计费**：人用浏览器浏览自己的库不计费；agent 的读写才计费。
3. **单位可核对**：GB = 1,000,000,000 bytes（十进制）；账单展示明细到日、到 token。
4. **费率留 margin**：要覆盖 PayPal 手续费（约 3% + $0.49/笔，标准费率）、Supabase/Vercel 超额流量；上线后用真实账单校准。

## 2. 计费单位定义（最关键，先定死）

**Billable Transfer（BT）= agent 通过 API / MCP 实际传输的字节数**，按成功请求计：

| 计入 | 不计入 |
|---|---|
| `POST /api/ingest/*` 请求体（采集进来的原文） | 浏览器会话（user token）的列表/详情读取 |
| MCP JSON-RPC 请求 + 响应体（agent 读上下文、取结果） | 静态资源、官网、favicon |
| 带 PAT / agent token 的 `/api/items/*`、`/api/search*` 等响应体 | PayPal webhook、healthz、认证握手 |
| 失败的写入重试成功后的那一次（只算一次） | 健康检查、监控探针、运维内部调用 |

计量点：HTTP 层统一 middleware，按 `token.kind`（user / agent）分流；只统计 agent token 的字节。
同一字节被读两次算两次（它确实被搬了两次）；用户可在用量页看到按天/按 token 的明细。
超出配额时：先软提醒（80%、100% 邮件）→ 到达硬上限返回 429 + `X-GSC-Usage-Limit`；不静默产生欠费。

## 3. 模式 A：订阅（推荐主推）

| 档位 | 月付 | 年付 | 内含 BT/月 | 席位 | 超额 | 适用 |
|---|---|---|---|---|---|---|
| Free | $0 | — | 1 GB | 1 | 停止（不扣费） | 试用、个人把玩 |
| Pro | $29 | $290（省 2 月） | 50 GB | 3 | $0.50/GB | 独立开发者、小团队 |
| Team | $99 | $990 | 250 GB | 10 | $0.30/GB | 多 agent 工作流、团队 |

- 年付是**订阅优惠**，不是预付流量包；内含流量每月重置，不累积。
- 超额按日聚合、按月结算；用户可在设置里设硬上限（默认关闭超额收费，需显式开启）。
- 席位按可登录成员数；agent token 不占席位（它们是工作负载，不是人）。

## 4. 模式 B：按使用量（无订阅）

| 项目 | 规则 |
|---|---|
| 月费 | $0 |
| 免费额度 | 每月前 5 GB BT 免费 |
| 单价 | $1.00/GB（超过免费额度） |
| 充值 | 预存 credit：$10 / $50 / $200 三档，余额不足即停服（不欠费） |
| 对账 | 每日用量入账；扣 credit 用幂等键防止重复扣 |
| 转换 | 随时可升级到订阅，剩余 credit 按比例抵扣首月 |

按量单价高于订阅超额费率是刻意的：它覆盖支付通道固定成本和更高不确定性。

## 5. 场景核算（帮用户直觉理解）

| 用户 | 行为 | 月 BT | 推荐 | 月成本 |
|---|---|---|---|---|
| 独立开发者 | 2 个 agent，每天读写笔记与代码上下文 | ~8 GB | Pro | $29 |
| 小团队 | 5 人 + 4 个常驻 agent，持续采集与检索 | ~60 GB | Pro（超额 10GB=$5） | $34 |
| 重工作流 | 多 agent 批量处理文档/会话 | ~180 GB | Team | $99 |
| 试水用户 | 偶尔让 agent 读几条上下文 | ~2 GB | 按量 | $0 |

## 6. PayPal 映射

| 模式 | PayPal 产品 | 落地 |
|---|---|---|
| 订阅 | PayPal Subscriptions（月/年 plan ID） | 后台配置 plan；webhook `BILLING.SUBSCRIPTION.*` 同步 entitlement |
| 按量充值 | 托管 Checkout 一次性支付 | `paypal_orders` 记 credit 充值；到账后写 `credits` 余额 |
| 订阅超额 | 二期：先用「补充流量包」Checkout；自动扣款需 PayPal 授权（reference transaction / billing agreement，须单独审批） | MVP 不做自动追扣，避免争议 |

订单/订阅/用量/credits 四张表的关系与 webhook 幂等设计见 `DEPLOY_PAYMENT_LEGAL_PLAN.md` §3。

## 7. 任务卡（AGENTS.md §3）

- **Purpose**：让收入与 agent 实际搬运的上下文量成正比，同时给用户可预测的选择。
- **Scope**：定价档位、BT 计量口径、PayPal 映射、用量页与账单说明。
- **Interacts with**：`server/router.ts`（middleware）、`server/persistence/schema.ts`（usage/credits）、PayPal Subscriptions/Checkout、设置页。
- **Does not own**：支付代码、税务计算、企业合同价、LLM 成本分摊。
- **User flow**：官网定价 → 选订阅或按量 → PayPal 支付 → 用量页看 BT → 到达 80% 收提醒 → 升级或充值。
- **Minimum implementation**：BT 中间件 + 日汇总表 + Free/Pro 两档订阅 + 按量充值 + 用量页。
- **Test method**：Sandbox 订阅/充值/退款；计量用固定 payload 打 1GB 边界；429 与硬上限回归。

## 8. 待决策（确认后执行）

1. 价格点与内含流量（本文件数字是建议，需定稿）。
2. 是否接受「读两次算两次」（可能造成对重复读取的抵触；备选只计 ingest 字节）。
3. 超额默认关闭（硬停）还是默认开启（先扣费）——建议默认关闭。
4. 年付折扣力度（建议 2 个月）与 Team 席位上限。
5. 是否需要企业/自有部署报价（本计划不含）。
