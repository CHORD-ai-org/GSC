# 03 · 组件规格（Components）

> 代码真源：`frontend/src/components/ui/Primitives.tsx`、`components/brand/*`、`components/ui/{TypeIcon,MaterialFormatLogo}.tsx`。
> 新增组件**先查本文件是否已有同族**；不得自造与既有原语重复的控件。

## 1. 基础原语（必须复用）

### 1.1 `ActionButton`
- **形态**：`inline-flex`，圆角 **8px**（`--radius-control`），`font-medium`，`whitespace-nowrap`，禁用态 `opacity .4` + `cursor-not-allowed` 且**取消下压**。
- **尺寸**：`sm` = `h-8 px-3 text-12px`；`md`（默认）= `h-9 px-4 text-13px`。
- **变体**：

| variant | 底色 | 文字 | 键帽 | 用途 |
|---|---|---|---|---|
| `cf-primary` | `--cf-orange` | 白 | `cf-keycap-primary` | **唯一主行动** |
| `primary` | `--gsc-ink-primary` | `--gsc-canvas` | `cf-keycap-secondary` | 强对比次主行动 |
| `secondary`（默认） | `--gsc-surface-muted` | `--gsc-ink-primary` | `cf-keycap-secondary` | 常态动作 |
| `outline` | `--gsc-surface` + 发丝线 | `--gsc-ink-primary` | `cf-keycap-secondary` | 弱动作/取消 |
| `ghost` | 透明 | `--gsc-ink-secondary` | 基础 | 行内轻动作 |
| `tau` | `--gsc-tau` | 白 | `cf-keycap-tau` | **机器相关动作**（Tau） |
| `danger` | `--gsc-crimson` | 白 | `cf-keycap-secondary` | 破坏性 |

- **交互**：hover 靠 `--shadow-btn-*` 收紧；`:active` 下沉 1.5px（`cf-keycap`）。
- **文案**：一律**动词**（「采用」「不用」「挂材料」「新建」），禁止「确定/取消」。

### 1.2 `SegmentedControl`
- **形态**：圆角 8px 容器 + 内凹 `--gsc-well-inset` + 发丝线；`role="tablist"`，每项 `role="tab"`。
- **尺寸**：`xs` = `h-6 px-2.5 text-11.5px`；`sm`（默认）= `h-7 px-3 text-12px`。
- **tone**：`surface`（灰滑块）/ `orange`（主色滑块）。
- **动效**：主滑块 **420ms** `--ease-glide`，**阻尼拖尾层晚 200ms（620ms）**归位，制造真实拖尾。见 `04-motion.md`。
- **支持**：可选 `count`（等宽数字）、可选 `icon`；切换按钮有 `active:translate-y-[0.75px]`。
- **用途**：视图切换（列表/网格/表格）、标签页、筛选分段。

### 1.3 `PendingMarker`（「待确认」标牌）
- **形态**：Tau 粉圆点 + 文案，`text-12px`，**Zero-Pill（无胶囊）**。
- **约束**：**只在机器待裁决处出现**。这是全站最重要的语义标记之一，禁止挪作他用。

### 1.4 `AnimatedNumber`
- **动效**：240ms 三次缓出（cubic ease-out）计数；`prefers-reduced-motion` 直接赋值。
- **用途**：统计卡数字。等宽数字（`.tabular-nums`）。

### 1.5 `MemberDots`
- 成员首字母圆点，最多 **5** 个后接 `+N`；`ring-2 ring-[--gsc-surface]` 叠边；圆点色取用户 `color`。

### 1.6 `EmptyState`（空态规范）
- 结构：左文案 + 动词动作（主 + 可选次）+ 右侧 `CfTechIllustration`（`sm` 以上显示）。
- **硬要求**：每个空列表必须有「一句说明 + 一个可执行动作」；**零「暂无数据」**（Tier 0 §5）。

## 2. 反馈与生命周期原语

| 名称 | 作用 | 关键规格 |
|---|---|---|
| `emitTactileToast(msg, tone)` + `TactileToastHost` | 全局纯视觉确认信号（零声音） | 固定底部居中，2150ms 后收起，`--ease-glide-lag` 340ms；`aria-live="polite"`；tone `success`/`tau`/`info` |
| `useOverlayLifecycle(isOpen, exitMs=240)` | 抽屉/弹窗进退场托管 | **先播退场动画再卸载 DOM**；reduced-motion 直接切换 |
| `useInertialScroll(ref, {axis,damping=5.2,dragThrow})` | 阻尼惯性滚动 | 指数衰减、避让内嵌滚动区与 `[role=dialog]`、reduced-motion 降级、可选横向拖拽甩动 |
| `inertialScrollIntoView(el, offset=20)` | 平滑滚到目标 | 无惯性容器时退化为 `scrollIntoView({smooth})` |

> `useInertialScroll` 会给容器打 `data-inertial-scroll="y"` 标记；竖向列表滚动应统一走它，避免各页各写滚动。

## 3. 品牌资产组件（`components/brand/*`）

| 组件 | 作用 |
|---|---|
| `BrandAssets.tsx` | 字标 GSC、Tau/Gamma 伴灵纯矢量 |
| `CloudflareArt.tsx` | `CfCornerTicks`（工程角标准星）、`CfTechIllustration`（等距线框插画） |
| `ProviderLogos.tsx` | 模型/来源提供方标志（deepseek/openai/claude/gemini…） |
| `StartIllustrations.tsx` | Start 页插画 |

约束：全部**纯矢量、可随 `currentColor` 主题化**；不用位图。

## 4. 图标规范

- 图标库：`lucide-react`（线性）。
- **统一加粗**：`svg.lucide, svg.gsc-bold-svg { stroke-width: 2.2 }`——脆、粗、矢量感是品牌特征。
- 类型图标：`components/ui/TypeIcon.tsx`；材料格式图标：`components/ui/MaterialFormatLogo.tsx`。
- 尺寸随文字行内（约 16px）；**同一动作全站用同一图标**（一致性，Tier 0 §8）。

## 5. 组件状态清单（每个可交互组件必须覆盖）

1. 默认 / hover / active(press) / focus-visible / disabled。
2. loading（用骨架或阻尼推进，不用转圈塞满）。
3. empty（`EmptyState`）。
4. error（红标 + 建议，见 §6）。
5. reduced-motion 降级。

## 6. 错误与状态呈现

- 失败块：**红标**（`--gsc-crimson`）+ 一句原因 + 一句建议；不静默失败。
- 提案：Tau 粉 + `PendingMarker` + 原地 `✓/✗`（`components/proposals/VerdictModal.tsx`）。
- 危险操作：`danger` 变体 + **二次确认**（Settings danger 区要求输入名称）。

## 7. 组合件（页面级，规格见各自文件）

`AppShell`（左导航 + 面包屑）· `GlobalAddMaterialModal` · `ContextPassportModal` ·
`ProjectTopBar` / `ProjectHomeOverview` / `ClusterBentoWall` · `PlanGraphCard` · `CatalogUiFlowBlock` ·
`UserEvidenceDrawer` / `PersonalCanvasStage` · `ExtensionSettingsView` / `ChromeSidePanel`。

> 这些组合件的**布局契约**以新前端对应文件为准；迁移时不得擅自改动其内部节拍（44px 行高、12px 卡片内边距、24px 区块间距）。

## 8. 新增组件的准入

1. 是否已有同族原语？有则扩展，不新建。
2. 是否只用令牌？是。
3. 是否覆盖 §5 全部状态？是。
4. 是否过 `06-accessibility.md`？是。
5. 是否过 `07-review-checklist.md`？是。
