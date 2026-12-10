# 06 · 无障碍与可用性（Accessibility）

> 目标：主要流程**纯键盘可达**、焦点**始终可见**、状态**不靠颜色单独表达**、明暗双模都过对比度。

## 1. 对比度

- 正文/主文字：对背景 **≥ 4.5:1**；大字（≥18px 加粗或 ≥24px）≥ 3:1。
- 发丝线/边框属于装饰，不作为唯一信息载体，可低于 3:1，但**必须伴随明度差**。
- **明暗双模都要验**：同一条文案不得只在明色过、暗色不过。
  （注意暗色的 `--gsc-ink-muted` 在 `#1b1b1b` 上仅用于辅助，不可用于正文。）
- 每次改令牌或改颜色，重跑对比度抽查（可脚本化）。

## 2. 焦点

- 统一焦点环：`:focus-visible { outline: 2px solid var(--cf-blue); outline-offset: 2px }`。
- **禁止 `outline: none`** 而不给替代焦点样式。
- 焦点顺序遵循视觉顺序；抽屉/弹窗打开时焦点进入，`Esc` 关闭并归还焦点。

## 3. 键盘

- 所有主要流程键盘可达（点击能做的，键盘也能做）。
- `Esc` 关闭**所有**浮层（modal/drawer/popover/`SegmentedControl` 外的菜单）。
- `SegmentedControl` 用 `role="tablist"` + `role="tab"` + `aria-selected`，方向键切换。
- 拖拽类交互（画布拖拽、横向甩动）必须有键盘等价路径或明确说明其非必需。

## 4. 语义与 ARIA

- 状态类用 `role="status"` / `aria-live="polite"`（如 toast 与思考光球）。
- 折叠区用 `aria-expanded`；当前导航项用 `aria-current="page"`。
- 图标按钮必须有可读名称（`aria-label` 或可见文字）；纯装饰 SVG `aria-hidden="true"`。
- 表单控件与 label 关联；必填与错误用文字表达，不只靠红色边框。

## 5. 状态编码（不靠颜色单独）

- 语义状态（原文/已确认/机器/警示）**必须文字化**：
  - 提案 → `PendingMarker`（Tau 粉点 **+ 文字**「待确认」）。
  - 成功/失败 → 图标 + 文案。
- 灰度截图下仍能辨主次（Tier 0 §1）。

## 6. 动效与感官

- 尊重 `prefers-reduced-motion` 与应用内 `reduceMotion`：关动效、直接赋值，
  但**内容仍在 DOM 可读**（见 `04-motion.md`）。
- 无声音依赖（toast 是纯视觉确认信号）。
- 加载态有占位，不靠无限旋转误导。

## 7. 响应式与密度

- 至少验 **1440 / 1280 / 390** 宽度不坍塌、无横向溢出。
- `fontDensity`（compact/comfortable/spacious）改变基线字号，行高与对照度不能被破坏。
- 触控目标不小于约 40px（行高 44px 即满足）。

## 8. 检查方式

- 键盘走查：仅用 Tab/Shift-Tab/Enter/Esc/方向键完成主流程。
- 缩放走查：200% 浏览器缩放下无剪切。
- 主题走查：明/暗两模各过一遍对比度与状态可读。
- 记录进 `07-review-checklist.md`。
