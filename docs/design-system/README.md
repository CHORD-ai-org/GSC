# GSC 设计系统（Design System）

> 状态：`PROPOSED` — 2026-12-10。本轮从团队交付的新前端（工作区 `frontend/`）提取。
> 强制执行：**此后所有本地前端变更，合入前必须通过本文件夹的标准与 `07-review-checklist.md`。**

## 这个文件夹是什么

GSC 的前端会**长期在本地开发**。为了避免每个页面各写一套颜色、圆角、动效，
我们把新前端沉淀的视觉语言、令牌、组件规格、动效、文案与无障碍要求**固化为唯一基线**，
任何页面都必须向它对齐，而不是各自发明。

## 使用方式

1. 写任何界面前，先读 `01-visual-language.md` 与 `02-design-tokens.md`。
2. 用组件前，查 `03-components.md`；不要绕过规格自造控件。
3. 加动效前，查 `04-motion.md`。
4. 写文案前，查 `05-copy-and-terminology.md`（术语与动词按钮是硬约束）。
5. 覆盖键盘与对比度，按 `06-accessibility.md`。
6. 提交前逐条过 `07-review-checklist.md`。

## 文件索引

| 文件 | 回答什么 |
|---|---|
| `01-visual-language.md` | 我们长什么样、为什么这样、气质与反模式 |
| `02-design-tokens.md` | 颜色/字号/间距/圆角/阴影/动效的全部令牌与命名规则 |
| `03-components.md` | 基础原语与关键组件规格 |
| `04-motion.md` | 何时动、动多快、用什么曲线、如何降级 |
| `05-copy-and-terminology.md` | 文案铁律、术语表、i18n 规则 |
| `06-accessibility.md` | 对比度、焦点、键盘、语义、状态编码 |
| `07-review-checklist.md` | 合入前门禁清单（Tier 0 八条 + 反例） |

## 令牌的唯一真源

- 颜色/尺寸/动效令牌的**代码真源**：新前端 `frontend/src/styles/tokens.css`。
- 全局工具类与 `@theme` 映射：`frontend/src/index.css`。
- 本文件夹是**规格与解释**；当代码与本文件冲突时，先修本文件并同步代码，不允许两处长期漂移。

## 与旧前端的过渡

现有 `src/styles/tokens.css`（旧前端）与新前端令牌**并存**，过渡期内：
- 新页面/新组件 → 只用本文件夹的令牌；
- 旧页面迁移时逐步替换；
- 禁止在新代码里引用旧令牌名（如 `--bg-app`/`--accent`），改用新令牌（`--gsc-*`/`--cf-*`）。
