# 01 · 视觉语言（Visual Language）

## 1. 一句话定位

GSC 前端是一块**哑光、发丝线、克制的信息工作台**：明色是「雪花石膏石台面」，
暗色是「哑光黑曜石」；层次靠**明度差 + 1px 发丝线 + 极轻投影**建立，而不是靠重描边和重阴影。

代码里的自我描述（`frontend/src/styles/tokens.css`）：
`Alabaster Stone Light Canvas & Matte Hairline Hierarchy` / `Warm Neutral Matte Obsidian`。

## 2. 五条设计原则

1. **层级不超过 3 层**：任何一屏，灰度截图也能看出主次。层次来自明度，不来自边框堆叠。
2. **发丝线优先**：分区用 1px 半透明发丝线（`--gsc-border`），不用粗边框、不用色块硬切。
3. **重音 10% 预算**：蓝色 `--cf-orange`（实为品牌蓝）是**动作色**，一屏占比约 10%；粉 `--gsc-tau` 是**机器/Tau 专属色**，绝不用于普通强调。
4. **哑光光学**：深度用极轻的投影与内高光（`--gsc-rim-top`）模拟「受光边 + 接触影」，拒绝弥散大阴影。
5. **4px 节奏**：所有间距为 4 的倍数；行高 44px；卡片内边距 12px；区块间距 24px。

## 3. 色彩语义（用法，不是色值）

> 色值以 `02-design-tokens.md` 为准。这里只规定**什么时候用哪个色**。

| 语义 | 令牌 | 用法 | 禁忌 |
|---|---|---|---|
| 动作/主按钮 | `--cf-orange` | 唯一主行动（采用、新建、提交） | 不用于状态、不用于装饰 |
| 次级动作/焦点 | `--cf-blue` | 焦点环、次级强调、链接 | 不与主按钮竞争 |
| 机器/提案 | `--gsc-tau` | Tau 伴灵、待确认提案、机器痕迹 | **绝不**当普通强调色 |
| 对照引擎 | `--gsc-gamma` | Gamma 对照/反方视角 | 仅限该语义 |
| 成功/已确认 | `--gsc-emerald` | confirmed、写入成功 | 必须配文字 |
| 警示 | `--gsc-amber`* | 低置信、需注意 | 必须配文字 |
| 危险/错误 | `--gsc-crimson` | 失败、破坏性操作、危险区 | 破坏性操作需二次确认 |
| 三档文字 | `--gsc-ink-primary/secondary/muted` | 主/次/辅助 | 不得低于对比度门槛（见 06） |

\* 注意：当前令牌里 `--gsc-amber` 的色值实际取的是 indigo（`#4f46e5`），**此为已知疑点**，
在 `07-review-checklist.md` 的「令牌体检」里列为待修正项；文案与图标不要依赖它是「黄色」。

## 4. 字体与字重（关键特征）

- 主字族：`Inter`（回退 PingFang SC / Noto Sans SC / Microsoft YaHei）。
- 衬线（展示用）：`Source Serif 4`。
- 等宽/数字：`JetBrains Mono`（`.font-mono-tabular` 开启等宽数字）。
- **字重反常且是刻意**：正文 `font-weight: 600`，`medium/semibold/bold` 均映射到 **600/700**，
  `strong` 与 `normal` 差别不大——视觉重量靠**颜色与字号**拉开，而非字重。
- 全局行高 1.58；暗色模式额外 `letter-spacing: 0.004em`（补偿哑光黑上的字距感）。
- 图标描边：`svg.lucide, svg.gsc-bold-svg { stroke-width: 2.2 }`——**粗、脆、矢量感**是品牌特征。
- 基线字号由 `--gsc-base-font-size` 控制（紧凑 13 / 舒适 14 / 宽松 15），随 `fontDensity` 变。

## 5. 空间、几何与「材料感」

- 圆角：舞台 14 / 卡片 12 / 控件 8（`--radius-stage/card/control`）。
- 行高统一 **44px**（`--row-height`）——列表、菜单、可点行的基本节拍。
- 卡片 = `--gsc-surface` + 1px `--gsc-border` + `--shadow-card`（两层极轻投影）。
- 交互卡片 `.cf-card-interactive`：hover 上移 `-2.5px`、按下 `+1.5px`，配合 `.cf-keycap` 的「键帽下压」。
- 背景工具类（`frontend/src/index.css`）：
  - `.cf-dot-grid` 点阵底纹（24px 网格，明暗各一套透明度）；
  - `.cf-stage-glow` 单源顶光（`radial-gradient`，**不铺满、不重复**）；
  - `.cf-glass-bar` 磨砂玻璃条（`backdrop-filter: blur(12px)`）。

> 这三件（点阵 + 顶光 + 玻璃）是**签名式**背景，只在其语义位置出现，不要滥用到每个页面。

## 6. 明/暗双模

- 由 `html.dark` 类切换；令牌在 `:root` 与 `.dark` 两处成对定义。
- 暗色不是简单的反色：它是「暖中性哑光黑曜石」，rail `#141414` / stage `#1b1b1b` / card `#212121`，
  靠**自发光边界**（`rgba(255,255,255,.045~.14)`）而非投影可见。
- 主题模式支持 `light/dark/system`；`system` 跟随 `prefers-color-scheme`。

## 7. 反模式（禁止）

- ❌ 粗边框分区、彩色填充小色块当「装饰」。
- ❌ 多余阴影层级（一屏阴影最多一档精神）。
- ❌ 裸色值/裸字号写进组件（必须引用令牌）。
- ❌ 用颜色单独表达状态（必须配文字，见 06）。
- ❌ 「确定/取消」这类抽象按钮（用动词，见 05）。
- ❌ 高饱和渐变的大面积铺陈（品牌是哑光，不是霓虹）。
- ❌ 破坏性操作无二次确认。

## 8. 与产品铁律的一致性

视觉必须服务一个认知（`frontend/docs/01-product.md` §3）：
**「机器没有替我做决定，是我自己确认的。」**
因此机器产出一律是「待确认」的样子（Tau 粉 + `ProposalTag`），且必须**原地可裁决**。
视觉不得制造「AI 已经改好了」的错觉。
