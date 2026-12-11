# Sprint Plan — Index

Status: `OPEN` — 2026-12-11。
**这个文件夹只回答一个问题：现在在跑什么、卡在哪。**
根目录已有 192 个 `.md`（含 100+ `*_PLAN.md`）。历史计划留在原处，不要往这里搬——
这里只放**当前活跃的几个 Sprint**，做完就从表里删掉。

## 当前活跃 Sprint

| # | Sprint | 状态 | 卡点 | 详细文档 |
|---|---|---|---|---|
| S1 | **FI-3 页面迁移收尾** | 🟡 18/18 页渲染通过 | 4 条数据缺口 | `FI3_PAGE_MIGRATION_PROGRESS.md` |
| S2 | **积分系统（AC）** | 🟡 3 个记账修复已上线 | 2 项待决策 | `docs/PRICING_RESEARCH.md` · `CREDITS_PLAN.md` |
| S3 | **线上运维** | 🟢 运行中 | 等首个用户登录 | `docs/DEPLOYMENT.md` |
| S4 | **浏览器扩展迁移** | ⬜ 未启动 | **原型位置未确认** | `GSC Browser Extension/Sprint Plan/` |

## S1 · FI-3 页面迁移

已完成：18 个路由全部无异常、无空页；修了 `/clusters/:id` 整页崩溃、`/automations` seed 假数据、`/chats` 会话列表、静态页 chunked 超时。

剩 4 条：

| # | 缺口 | 归属 |
|---|---|---|
| 1 | billing/pricing 价格硬编码，且前后端两档位体系不一致 | **待决策** |
| 2 | `automationRuns` / `syncSources` / `canvasFragments` 仍是 seed | 照 automations 模式接 |
| 3 | `syncSources` 缺 `itemCount`（后端不返回） | 后端补字段 |
| 4 | 会话 blocks 未映射（当前 8 条会话都 0 消息，暂不影响） | 等有真实对话 |

## S2 · 积分系统

已修并上线（`b898b6d` / `e9ef50e` / `61c85648`）：

1. `acSkip` 判据（原按 `usr_local` 跳过 → 第一个登录用户全免费）
2. 未知模型静默不记账 → 加 `warn`
3. **响应模型名 ≠ 价目名**（`deepseek-chat` 响应回 `deepseek-flash`）→ 所有 deepseek 调用不记账 → 加别名归一

端到端实测：调用前 `used=0` → LLM 200 → `used=1`，台账记 `{kind:ac, amount:1}`。

剩 2 项待决策：

| # | 决策 | 选项 |
|---|---|---|
| 1 | 席位是否真限制 | 拒绝邀请 / 照收不追究 / 只提示升级（已做「可见」） |
| 2 | 前端 3 档 vs 后端 4 档 | 以哪边为准（`docs/PRICING_RESEARCH.md` §5 有四个建议） |

## S3 · 线上运维

域名 `app.gsc.chordai.it.com`（Railway `Sync=ACTIVE`）、PayPal webhook 验签就绪、数据库 47 表 / 46 迁移。

**等首个用户登录**才能验证：数据认领、登录后记账、邀请流程。

## S4 · 浏览器扩展

在独立仓 `D:\github projects\GSC Browser Extension`（有自己的 `Sprint Plan/`）。
当前卡在「UI/UX 原型在哪」——主仓 4 处位置都查过没有扩展原型。

## 每个 Sprint 的验收口径

1. `tsc` 0 错 · `vitest` 全绿 · `build` 通过
2. 改动有**证据**：截图 / 网络请求 / 数据库前后对比（三选一以上）
3. 文档同步：`IMPLEMENTATION_STATUS` / `DECISION_LOG` / `KNOWN_ISSUES` 按需更新
4. 完成即从本表删除，不做"完成清单"堆积

## 不做

- 不把根目录历史计划搬进来
- 不为凑数新建 Sprint（没人在跑的不列）
