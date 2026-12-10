# 02 · 设计令牌（Design Tokens）

> 代码真源：`frontend/src/styles/tokens.css`（明/暗成对）与 `frontend/src/index.css`（`@theme` + 工具类）。
> 本文件是其规格化转写；冲突时以代码为准并回填本表。

## 1. 命名规则

- `--gsc-*`：GSC 自有语义令牌（表面、墨色、边界、状态、Tau/Gamma）。
- `--cf-*`：动作与强调（沿用「Cloudflare 风」命名，实际是 GSC 品牌蓝）。
- `--space-*` `--text-*` `--radius-*` `--dur-*` `--ease-*` `--shadow-*`：通用刻度。
- **禁止**在组件里写裸色值/裸 px 字号；必须引用令牌（特殊像素级微调需在 PR 说明理由）。

## 2. 表面与墨色

| 令牌 | 明（Light） | 暗（Dark） | 用途 |
|---|---|---|---|
| `--gsc-rail` | `#f2f3f5` | `#141414` | 外用轨道（页面背景） |
| `--gsc-canvas` | `#fafafa` | `#1b1b1b` | 主画布 |
| `--gsc-surface` | `#ffffff` | `#212121` | 卡片/面板表面 |
| `--gsc-surface-muted` | `#f4f4f5` | `#282828` | 次级表面 |
| `--gsc-surface-elevated` | `#ffffff` | `#242424` | 抬升表面 |
| `--gsc-surface-glass` | `rgba(250,250,250,.86)` | `rgba(27,27,27,.84)` | 磨砂玻璃条 |
| `--gsc-ink-primary` | `#141414` | `#ececec` | 主文字 |
| `--gsc-ink-secondary` | `#52525b` | `#9b9b9b` | 次文字 |
| `--gsc-ink-muted` | `#71717a` | `#6b6b6b` | 辅助/占位 |

## 3. 边界（发丝线三级）

| 令牌 | 明 | 暗 | 用途 |
|---|---|---|---|
| `--gsc-border` | `rgba(15,23,42,.08)` | `rgba(255,255,255,.072)` | 默认 1px 发丝线 |
| `--gsc-border-strong` | `rgba(15,23,42,.16)` | `rgba(255,255,255,.14)` | hover/强调边界 |
| `--gsc-border-subtle` | `rgba(15,23,42,.055)` | `rgba(255,255,255,.045)` | 最弱分隔 |

## 4. 动作与语义色

| 令牌 | 明 | 暗 | 用途 |
|---|---|---|---|
| `--cf-orange` | `#0285ff` | `#3898ff` | **唯一主行动色** |
| `--cf-orange-hover` | `#006fe6` | `#1a82ff` | 主按钮 hover |
| `--cf-orange-soft` | `rgba(2,133,255,.11)` | `rgba(56,152,255,.14)` | 主色浅底 |
| `--cf-orange-glow` | `rgba(2,133,255,.16)` | `rgba(56,152,255,.2)` | 主色光晕 |
| `--cf-stage-wash` | `rgba(2,133,255,.032)` | `rgba(255,255,255,.022)` | 舞台顶光洗色 |
| `--cf-blue` | `#0051c3` | `#79a8e8` | 焦点环/次级 |
| `--gsc-tau` | `#e35d94` | `#e57da8` | Tau / 机器提案（专属） |
| `--gsc-gamma` | `#4f46e5` | `#818cf8` | Gamma 对照 |
| `--gsc-emerald` | `#059669` | `#5ab88c` | 成功/已确认 |
| `--gsc-amber` | `#4f46e5` ⚠️ | `#818cf8` ⚠️ | 警示（**色值疑点，待修正**） |
| `--gsc-crimson` | `#dc2626` | `#e05d5d` | 危险/错误 |

## 5. 字号刻度（4 级）

| 令牌 | 值 | 角色 |
|---|---|---|
| `--text-page` | 28px | 页面标题 |
| `--text-section` | 16px | 区块标题 |
| `--text-body` | 14px | 正文 |
| `--text-aux` | 12px | 辅助/说明 |

底部字号由 `--gsc-base-font-size`（13/14/15px，随 `fontDensity`）驱动 `html` 字号。
行高全局 1.58。等宽数字用 `.font-mono-tabular`。

## 6. 间距与节奏（4 倍数）

| 令牌 | 值 |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--row-height` | 44px |

## 7. 圆角

| 令牌 | 值 | 用途 |
|---|---|---|
| `--radius-stage` | 14px | 舞台/大容器 |
| `--radius-card` | 12px | 卡片/面板 |
| `--radius-control` | 8px | 按钮/输入/控件 |

## 8. 动效曲线与时长

| 令牌 | 值 |
|---|---|
| `--ease-gsc` | `cubic-bezier(.24,.08,.14,1)` |
| `--ease-detent` | `cubic-bezier(.22,1,.36,1)` |
| `--ease-glide` | `cubic-bezier(.26,.06,.14,1)` |
| `--ease-glide-lag` | `cubic-bezier(.30,.04,.12,1)` |
| `--ease-press` | `cubic-bezier(.2,0,0,1)` |
| `--ease-exit` | `cubic-bezier(.4,0,.6,1)` |
| `--dur-snap` | 110ms |
| `--dur-fast` | 150ms |
| `--dur-base` | 240ms |
| `--dur-slow` | 380ms |
| `--dur-glide` | 480ms |
| `--dur-glide-slow` | 580ms |

> 产品规格要求状态变化落在 **150–250ms**；`--dur-base` 是默认。`glide` 系留给空间转场/悬浮，
> 不用于普通状态切换。详见 `04-motion.md`。

## 9. 深度（阴影与内高光）

| 令牌 | 明 | 用途 |
|---|---|---|
| `--gsc-rim-top` | 内 1px 白高光 | 受光顶边 |
| `--gsc-well-inset` | 内凹 2px | 输入井/凹陷 |
| `--shadow-card` | 2 层极轻 | 卡片默认 |
| `--shadow-card-hover` | 抬升 | 卡片 hover |
| `--shadow-card-press` | 内凹 | 卡片按下 |
| `--shadow-btn-primary` / `-press` | 主按钮 | 键帽 |
| `--shadow-btn-tau` / `-press` | Tau 按钮 | 键帽 |
| `--shadow-btn-secondary` / `-press` | 次按钮 | 键帽 |
| `--shadow-overlay` | 浮层 | 弹窗/抽屉 |

> 暗色版本全部换成自发光边界 + 更深投影（见 `tokens.css` `.dark` 块），
> **不要在组件里写死明色阴影**。

## 10. 工具类（`frontend/src/index.css`）

| 类 | 作用 |
|---|---|
| `.cf-dot-grid` | 24px 点阵底纹（明暗各一套） |
| `.cf-stage-glow` | 单源顶光洗色（不重复） |
| `.cf-glass-bar` | 磨砂玻璃条（blur 12px） |
| `.cf-card` | 标准卡片（surface + border + shadow-card） |
| `.cf-card-interactive` | 可交互卡片（hover 上移 / press 下压） |
| `.cf-keycap` / `-primary` / `-tau` / `-secondary` | 键帽式按钮按压 |
| `.gsc-collapse-wrap[data-collapsed]` | 提案/草稿的网格折叠 |
| `.font-mono-tabular` / `.tabular-nums` | 等宽数字 |

## 11. 令牌体检（每次改动必过）

1. `:root` 与 `.dark` 的令牌**成对齐全**，无只在一侧定义的令牌。
2. 无裸色值散落在组件（除个别像素级描边，需说明）。
3. 新增令牌必须写进本文件，命名遵守 §1。
4. `--gsc-amber` 色值疑点（§4）在处理前不得被新代码依赖。
