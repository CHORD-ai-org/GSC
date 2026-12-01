# CREDITS_PLAN.md — AC 额度界面规划

Status: `PROPOSED` — 2026-11-30。创始人拍板范围：**现有 AC 额度的用户界面**，不引入新货币。
本轮只规划、不写代码。实施需单独批准。配套 `PRICING_PLAN.md` v4（AC 口径）、
`PAYMENT_SYSTEM_PLAN.md`（支付四批，已 EXECUTED）。

## 1. 这份计划解决什么

用户已经能在设置 → 账单看到套餐与两根用量条（BT / AC），但三件场面说不清：

| 场面 | 现在会发生什么 | 用户会问 |
|---|---|---|
| 按量用户（无订阅）打开账单 | `entitlement=null`，只显示「$3/1,000 AC」价目，**看不到自己还有多少 AC**、花了多少 | 「我买的积分去哪了？」 |
| agent 调用 LLM 产生费用 | `recordAcUsage()` 钩子存在（`server/payments/ac.ts`），但全仓库**无调用点** → `usage_ledger` 的 ac 行不会增长 | 「AC 怎么一直在涨/不动？」 |
| 买了一个 credit pack | checkout 能下单（`kind=credit_pack`），但 webhook 成功分支只 `grantEntitlement()`（`server/payments/handler.ts:47`）→ **钱收了，AC 没入账** | 「我付了钱，额度呢？」 |

核心问题不是「显示一个数字」，而是**账本还没闭环就先做了界面**。
本计划把账本闭环与界面一起规划，避免再出现「界面说有、系统没记」的假绿（E1 的教训）。

## 2. 口径（沿用已定，不新增决策）

- **1 AC = $0.001 实际模型供应商费用**（`PRICING_PLAN.md` §2.2，`DECIDED`）。
- 换算代码：`src/lib/providerPricing.ts` 的 `priceFor` / `usageToAc`；服务端价格表版本化。
- 订阅：PLANS 里 `ac` 为周期内含额度（free 500 / pro 1,500 / max 8,000 / business 6,000），
  按 `period_start` 重置。
- 按量：`entitlements` 无记录时按价目计费；credit pack 的入账方式**本计划提出，待拍板**（§7）。
- BT 计量 middleware 已在 `router.ts:2162` 接线；AC 硬停检查在 `router.ts:2144-2157`，但只比对
  `usage_ledger`，不比对钱包余额。

## 3. 现状事实（代码审计，非推测）

| 能力 | 状态 | 位置 |
|---|---|---|
| 套餐/账单 API | ✅ `GET /api/billing/plans`、`GET /api/billing/entitlement`、`POST /api/billing/checkout` | `server/router.ts:1735-1739` |
| 订阅额度查询 | ✅ 用 `usageSince` 现算 `used_ac` / `ac_ratio` | `server/router.ts:243-261` |
| 账单 UI | ✅ 订阅显示两根 meter；按量只显示价目 | `src/views/pages.tsx:775-850` |
| AC 换算与记账函数 | ✅ `recordAcUsage()` 写 `usage_ledger(kind='ac')` | `server/payments/ac.ts` |
| AC 记账调用点 | ❌ 全仓库无调用（`chatComplete` 第 4 参未接） | grep 无结果 |
| credit_pack 入账 | ❌ webhook 成功分支只发订阅权益 | `server/payments/handler.ts:47` |
| 按量余额字段 | ❌ `entitlements` 只有订阅额度，无钱包余额列 | `server/persistence/schema.ts:428` |
| 流水查询 API | ❌ 无 `GET /api/billing/usage` | 路由表无此项 |
| 额度不足提示 | ⚠️ 只有 agent 429 + `x-gsc-limit`；浏览器侧无提示 | `server/router.ts:2144-2157` |

## 4. 账本设计（待批准的提案，不是现行事实）

### 4.1 三种余额，不要混成一个数

| 名称 | 含义 | 数据来源 | 生命周期 |
|---|---|---|---|
| **订阅 AC 额度** | 套餐周期内可用 | `entitlements.ac_allowance` | 每周期重置 |
| ** credit pack 余额** | 额外买的、不过期的 AC | 新增账本（§4.2） | 用完为止 |
| **已用 AC** | 当前周期真实消耗 | `usage_ledger(kind='ac')` 求和 | 永久留痕 |

界面显示：**可用 = 订阅额度 − 周期已用 + pack 余额**。三个数分开列，不合并成一个假总额。

### 4.2 credit pack 入账（关键缺口）

两种方案，尚未拍板：

| 方案 | 做法 | 优点 | 代价 |
|---|---|---|---|
| **A（建议）** 独立 pack 账本 | 新表 `credit_packs(user_id, granted_ac, used_ac, order_id, expires_at)`；webhook 收款成功后按订单金额换算 AC 写入 | 与订阅解耦、不过期可配、审计清楚 | 新表 + 迁移 + hard-stop 改读两个源 |
| **B** 复用 entitlement | 把 pack 记成一个特殊 entitlement 周期 | 不新增表 | 语义混淆：pack 不过期、订阅会重置；界面难讲清 |

倾向 A。理由：账本必须能回答「这笔 AC 从哪来」，复用 entitlement 会把「买的」和「送的」混成一行。

### 4.3 AC 扣费接线

`recordAcUsage()` 需要接到所有计费 LLM 调用点。当前已知调用点（来自 `IMPLEMENTATION_STATUS.md` LLM 总账）：
`agent/organizer.ts`、`proposer.ts`（两处）、`titler.ts`、`detector.ts`、`project-brief.ts`、
`profile-init.ts`、`uispec.ts`、`orchestrator.ts`、`router.ts` 的 check 探针（探针不应计费，需排除）。
接线方式：给 `chatComplete()` 的第 4 参传 observer；或在这些调用方显式 `await recordAcUsage()`。
失败策略：`usage_ledger` 写入失败不能阻塞用户请求，但要留错误日志（与现有降级契约一致）。

## 5. 界面范围（本计划的主体）

### 5.1 账单页三块

1. **额度卡（改造现有）**：订阅用户保留两根 meter；按量用户新增「AC 余额：N」数字卡，
   不再只显示价目。三个余额分列（订阅剩余 / pack 余额 / 周期已用）。
2. **流水列表（新增）**：按时间倒序列 `usage_ledger`，每条显示
   `时间 · AC 数 · 模型 · 关联 request_id`。空态写「还没有用量记录」。
3. **购买入口（改造现有）**：credit pack 按钮沿用 `createBillingCheckout(kind='credit_pack')`；
   支付成功后回跳账单页能立即看到余额（依赖 §4.2 入账）。

### 5.2 Agent 侧额度提示

`429` + `x-gsc-limit` 已有。补两点：
- 响应体带 `remaining_ac`（数字），让 agent 能告诉用户「还剩多少」。
- 浏览器界面的 composer / agent 调用失败时显示「AC 不足，去账单充值」链接，而不是通用错误。

### 5.3 明确不做

- 不做新货币、不做积分兑换、不做贡献积分（创始人已排除）。
- 不做账单 PDF / 发票（属 `DEPLOY_PAYMENT_LEGAL_PLAN.md`）。
- 不做实时扣费推送（SSE）。
- 不做多币种显示（价格固定 USD，沿用 v4）。

## 6. 批次计划（A 前半已执行，余下待批准）

| 批次 | 内容 | 出口条件（可验收） |
|---|---|---|
| A 账本闭环 | credit pack 入账（§4.2）+ AC 记账钩子接线（§4.3）+ 单元测试 | 真实 LLM 调用后 `usage_ledger` 有 ac 行；模拟 PayPal webhook 后 pack 余额增加；重复 webhook 不重复入账 |
| B 查询 API | `GET /api/billing/usage`（分页流水）+ `GET /api/billing/balance`（三余额） | API 返回与 DB 对账一致；按量用户也能拿到余额而非 null |
| C 账单 UI | 额度卡改造 + 流水列表 + 购买回跳刷新 + 额度不足提示 | CDP 截图：订阅与按量两态都有余额；买 pack 后回跳能看到新余额 |
| D 全链验收 | Sandbox 支付 → webhook → 余额 → agent 消耗 → 429 | 全链无 JS 错误；硬停在额度耗尽时真返回 429；测试全绿 |

**顺序理由**：先 A 后 C。没有真实账本就先做界面，等于重演「界面说能用、系统不记」的假绿。

## 7. 关键待决策（拍板后才能进入批次 A）

1. ~~**pack 账本方案 A 还是 B**~~ **已决（2026-12-01）**：方案 A，独立表。已执行（§9.1）。
2. **pack 是否过期**：不过期 / 固定 12 个月 / 跟随订阅周期。倾向不过期。
3. **AC 扣费归属**：agent 调用算在发起者用户上还是项目 owner 上？倾向发起者。
4. **硬停是否把 pack 余额算进去**：应算（否则买了 pack 仍被 429），但需要先确认 §4.1 公式。
5. **免费额度**：`free` 500 AC 是否需要显式 entitlement 行，还是作为默认 fallback 常量。
6. **价格表更新时机**：provider 调价时 AC 换算按调用时刻还是账单时刻。沿用 `providerPricing.ts` 版本化，倾向调用时刻。

## 8. 任务卡（按 AGENTS.md §3）

- **Purpose**：让 AC 额度可见、可查、可买、可用——闭环账本 + 对得上的界面。
- **Scope**：账单页额度卡/流水/购买回跳、查询 API、credit pack 入账、AC 钩子接线、额度不足提示。
- **Interacts with**：`server/router.ts`、`server/repo/payments.ts`、`server/payments/{handler,ac}.ts`、
  `server/persistence/schema.ts`（仅批次 A 若选方案 A 才新增表）、`src/views/pages.tsx`、
  `src/services/api.ts`、`src/lib/strings.ts`。
- **Does not own**：不改定价、不改 AC 定义、不做新货币、不做发票、不动 LLM 调用语义。
- **User flow**：设置 → 账单 → 看余额/流水 → 买 pack → 支付回跳 → 看到余额 → agent 消耗 → 流水更新 → 不足时看到提示。
- **Minimum implementation**：批次 A+B+C；D 是验收不是新功能。
- **Test method**：见 §6 各批出口条件；全量 vitest + CDP 真渲染截图 + Sandbox 支付链。

## 9. 实施记录

### 9.1 决策 A 已拍（2026-11-30）· pack 账本独立表

创始人拍板 §7 决策 1 = **方案 A（独立表）**。本轮范围只到「建表 + 收款入账闭环」，
不含 AC 扣费钩子接线、查询 API 与 UI（它们属于批次 A 后半 / B / C，需再确认）。

**已落地（2026-11-30，提交见 git log）**：迁移 0025 + `creditPacks` schema +
`grantCreditPack`/`creditPackBalance`/`listCreditPacks`/`getOrderByExternalId` repo 函数 +
webhook 成功分支按 `kind=credit_pack` 分派入账（幂等：`order_id` 唯一 + webhook 事件去重）+
PayPal `reference_id` 第四段携带 order id + 3 条测试。全量 311 passed + 1 skipped（72 文件串行）。
**未做**：AC 扣费钩子接线、查询 API、UI（需再确认后进入批次 A 后半 / B / C）。

任务卡（AGENTS.md §3）：
1. **Purpose**：让 `credit_pack` 收款后真正产生 AC 余额——钱收了，账上必须有。
2. **Scope**：新迁移 0025 + `schema.ts` 表 + repo 入账/查询函数 + webhook 成功分支调用 + 幂等测试。
3. **Interacts with**：`server/persistence/migrations/0025_credit_packs.sql`、`schema.ts`、
   `server/repo/payments.ts`、`server/payments/handler.ts`、`src/lib/providerPricing.ts`（换算口径）。
4. **Does not own**：不改定价、不改 AC 定义、不改 UI、不接 AC 扣费钩子、不动订阅 entitlement 流程。
5. **User flow**：买 pack → PayPal 付款成功 → webhook → 按订单金额换算 AC → 写入独立账本 →
   重复 webhook 不重复入账；用户查余额时能读到这笔 AC。
6. **Minimum implementation**：新表 + `grantCreditPack()`（幂等）+ `creditPackBalance()` +
   webhook 一处分派（kind=credit_pack）+ 单测。
7. **Test method**：`npx vitest run server/payments/payments.test.ts`；实测 mock webhook 两次 →
   余额只加一次；退款分支不处理 pack 回收（留 §7 待决）。

## 10. 与现有文档的关系

- `PRICING_PLAN.md` v4：AC 定义与价格点（`DECIDED`）——本计划不改。
- `PAYMENT_SYSTEM_PLAN.md`：支付四批（`EXECUTED`）——本计划补它留下的 AC 缺口。
- `DEPLOY_PAYMENT_LEGAL_PLAN.md`：收款合规与发票——本计划不碰。
- `KNOWN_ISSUES.md`：实施时若发现「credit pack 收款无入账」仍存在，应记一条开放问题；
  本轮只规划，不改该文档。


## 11. 剩余工作计划（2026-12-01 审计后重排）

### 11.1 已完成 vs 未完成

| 批次 | 状态 | 证据 |
|---|---|---|
| A1 pack 入账 | ✅ 完成 | 迁移 0025 + `grantCreditPack` + webhook 分派 + 3 测试（提交 `d0b33d6`） |
| A2 AC 扣费 | ✅ 完成（2026-12-01） | 请求级 `withAcContext` + `chatComplete` 统一观察器；`server/agent/ac-context.ts`；4 测试通过 |
| B 查询 API | ✅ 完成（2026-12-01） | `GET /api/billing/balance` + `GET /api/billing/usage`；4 测试通过 |
| C1 额度卡+流水 | ✅ 完成（2026-12-01） | 三余额卡 + 流水列表 + 分页加载；CDP 截图验证 |
| C2 回跳+不足提示 | ✅ 完成（2026-12-01） | 支付回跳清参数+4 次重试刷新；429 全局 toast 带「去账单」 |
| D1 硬停含 pack | ✅ 完成（2026-12-01） | `getAcBalance().available` 口径；3 router 级测试通过 |

### 11.2 A2 — AC 扣费接线（必须先做）

`chatComplete()` 已留第 4 参 `onUsage`（`server/agent/llm.ts:162-168`），`structuredCall()` 内部也走它。
接线清单（9 处真实调用点）：

| 文件 | 行 | 计费归属 |
|---|---|---|
| `server/agent/detector.ts` | 319 | 发起者 |
| `server/agent/organizer.ts` | 37 | 发起者 |
| `server/agent/project-brief.ts` | 174 | 发起者 |
| `server/agent/proposer.ts` | 38 / 96 | 发起者 |
| `server/agent/structured.ts` | 31 | 透传 observer |
| `server/agent/titler.ts` | 41 | 发起者 |
| `server/agent/uispec.ts` | 35 | 发起者 |
| `server/agent/orchestrator.ts` | 100 / 173 | 经 `structuredCall` 透传 |
| `server/router.ts` | 1398（LLM check 探针） | **不计费**（健康探针） |

**已落地（改实现方式）**：不逐个改 9 处签名，改用 `AsyncLocalStorage` 在 router 请求入口
注入 `{db, userId, skip}`，`chatComplete()` 成功后统一调 `observeAcUsage()`（`server/agent/ac-context.ts`）。
好处：修复重试、未来新调用点自动覆盖。浏览器会话（DEFAULT_USER_ID）与健康探针 skip。
写账失败只记 `ac_meter_failed`，不阻塞用户请求。

**出口（已验）**：4 测试通过——真实调用写 1 条 ac 行；skip 上下文不写；无请求上下文不写；
未知模型不猜价。全量 336 passed + 1 skipped（78 文件串行）。

### 11.3 B — 查询 API

| 端点 | 返回 | 对账口径 |
|---|---|---|
| `GET /api/billing/balance` | `{subscription_remaining, pack_balance, used_this_period, available}` | `ac_allowance − usageSince(period_start) + creditPackBalance` |
| `GET /api/billing/usage?limit=&cursor=` | 分页流水（时间 / AC / 模型 / request_id / kind） | `usage_ledger` |

按量用户无 entitlement 时也要返回余额（pack 余额），不能是 `null`。

**出口（已验）**：4 测试通过——free 默认 500 / 订阅剩余+pack 分列 / pack-only 也有余额 / 分页游标不重复；
真机 API 返回 free 余额与空流水。

### 11.4 C — 账单 UI（`src/views/pages.tsx:776` BillingSection）

1. 额度卡：订阅两根 meter 保留；按量态改成「AC 余额」数字卡。
2. 三余额分列：订阅剩余 / pack 余额 / 周期已用，不合并成一个假总额。
3. 流水列表：时间倒序，空态写「还没有用量记录」。
4. 购买回跳刷新：`?section=billing&checkout=return` 时重新拉 balance。
5. 额度不足提示：composer / agent 调用失败时显示「AC 不足」链接到账单。

**出口**：CDP 截图两态都有余额；买 pack 回跳后数字增长。

### 11.5 D — 硬停与全链验收

**已落地**：`server/router.ts` 硬停改用 `getAcBalance().available <= 0`；BT 仍按 entitlement 单独判。
不再出现「买了 pack 仍被 429」。免费用户（无 entitlement）也可能因 500 AC 用尽而 429。

**出口**：Sandbox 支付 → webhook → 余额增长 → agent 消耗 → 流水增长 → 耗尽 429，全链无 JS 错误。

### 11.6 还需拍板的 5 项（不阻塞 A2/B，阻塞 C/D 的口径）

| # | 问题 | 建议 | 卡在哪 |
|---|---|---|---|
| 1 | pack 是否过期 | 不过期 | C 显示文案 |
| 2 | AC 扣费归属 | 发起者 | A2 接线 |
| 3 | 免费 500 AC 怎么表示 | 默认 fallback 常量，不建 entitlement 行 | B 余额口径 |
| 4 | 价格表更新按调用时刻还是账单时刻 | 调用时刻 | A2 换算 |
| 5 | 退款是否回收 pack | 回收（标 void） | D 边界 |

### 11.7 顺序与依赖

```
A1 ✅ → A2（接线）→ B（API）→ C（UI）→ D（硬停+全链）
              ↑ 决策 2/4 需先定   ↑ 决策 1/3 需先定   ↑ 决策 5
```

A2 不依赖 CHORD、不依赖远程部署，可以先做。
