# FRONTEND-TO-ADD.md — 新前端暂缺、后续要补的东西

Status: `OPEN` — 2026-12-10。
决定（创始人）：页面迁移时这些**先暂缺**，等主线跑通再逐个补回来。
关联：`FRONTEND_INTEGRATION_PLAN.md` §3.5（D 类）· `DECISION_LOG.md` D-165。

## 用法

补一项就把它从这里删掉，并在 `DECISION_LOG.md` 记一笔。
**不要在迁移过程中顺手搬过来**——旧组件依赖旧样式与旧数据层，边迁边搬会把刚清干净的分层again 弄乱。

## 清单

| # | 功能 | 旧位置 | 行数 | 它解决什么 | 补的前置 |
|---|---|---|---|---|---|
| 1 | 收件箱/资讯面板 | `components/NewsPanel.tsx` | 77 | 打开就看到新进来的信息，不用先搜索 | 新前端 Info 层定稿 |
| 2 | Agent 接入教程页 | `views/ForAgentsView.tsx` | 94 | 让 Agent 知道怎么连进来（工具清单+示例） | MCP 网关 UI（FI-6） |
| 3 | 注册回执打印动画 | `components/ReceiptPrinter.tsx` | 372 | 注册完成那一刻"给你一张收据"，有仪式感 | 新前端 Onboarding 定稿 |
| 4 | 活动密度图 | `components/ActivityMap.tsx` | 47 | 一眼看出哪段时间在密集处理、哪段空白 | Overview 新版 |
| 5 | 画布树视图 | `views/CanvasTreeView.tsx` | 199 | 层级浏览（父子/挂载），与自由画布互补 | 与 User 画布合并后再定 |
| 6 | 语义词典浮层 | `components/SemTag.tsx` | 46 | 生词就地解释，不用跳走 | 术语表进 design-system |
| 7 | 命令面板 | `components/CommandPalette.tsx` | 201 | 键盘唤起，直接跳到任意位置/动作 | 新前端路由稳定后 |
| 8 | 手绘框装饰 | `components/SketchFrame.tsx` | 57 | 让某些卡片看起来"手画的"，弱化机械感 | design-system 定调 |
| 9 | 大纲面板 | `views/detail.tsx` 内联 | — | 长文按语义标题折叠跳转 | 新前端详情页重做时 |

## 三项要特别说

**#3 注册回执**：这不是纯装饰。D-089 当时就是"不要 key、自己写效果"写出来的，
它承担注册完成的第一印象。补的时候照旧自己写，不引付费组件。

**#5 画布树视图**：和新前端的 `UserCanvasFragment` 不是一回事——旧的是层级树，新的是关系图。
先决定留哪一个，别两个都做。

**#9 大纲面板**：后端 `/api/items/:id/outline` 一直可用，缺的只是界面。
它不是装饰，长文档没有大纲基本没法读，优先级建议排在前面。

## 不做的事

- 不为"补齐"而补齐：每一项补之前先问"用户现在卡在哪一步"，答不上来就继续暂缺。
- 不引入新依赖来实现视觉效果（D-089 的同一条原则）。
- 不从旧代码整段复制：旧组件依赖 `src/` 的 CSS Modules 与旧 store，直接搬会带回已废弃的耦合。
