# SITE_VISUAL_DIRECTION.md — GSC 官网视觉方向与质量门槛

Status: `SUPERSEDED (composition)` — 2026-12-04（D-129）。**§1 四段构图与 §5/§6 验收记录已作废**，
现以 `SITE_REBUILD_PLAN.md` 为准；§2 令牌与 §3 质量门槛继续有效（令牌已并入新站 `:root`）。
原文保留作沿革记录。

Prior status: `EXECUTED` — 2026-11-28（D-110）。创始人选定 **A→B→C 合成方向**；同日指出初版构图
「制作水准和 google 差别太大」⇒ 质量门槛上调，以下为准。

## 1. 方向：一条连续滚动叙事

| 段 | 构图 | 内容 |
|---|---|---|
| 1 Hero | A · Context Field | 暖白首屏，52px 紧字距标题；右侧多层粒子场向核心缓慢收敛 |
| 2 三态 | B · Three States | 同一片粒子随滚动从 Fragmented → Organized → Shared |
| 3 产品 | C · Quiet Console | **真实产品截图**（非手绘），粒子衬底 |
| 4 收束 | 一句声明 + CTA | 「GSC is not another AI application.」 |

## 2. 令牌

- 背景 `#F8F7F3`；文字 `#1B1B1A` / `#66665F` / `#8A8A85`；线 `#E2E0D9`
- 强调四色只落在粒子：蓝 `#378ADD` / 紫 `#7F77DD` / 青 `#1D9E75` / 橙 `#BA7517`
- 字号（桌面）：hero 52 / 段标 34 / 正文 13 / mono 11；hero 字距 -0.035em
- 8pt 间距节拍；圆角 8–12px；mono 仅做系统级元数据

## 3. 质量门槛（对标 Antigravity，不做「能看」就交）

1. **字体**：用真实展示字体（Geist / Instrument Sans 类，CDN 载入），不是系统 sans 兜底；标题字距与
   行高逐个尺寸调，不套模板数值。
2. **粒子场**：≥180 颗，三档景深（尺寸/透明/速度分层）；确定性初始分布，不闪烁；曲线流 + 收敛核心；
   canvas + DPR 上限 + 离屏暂停 + `prefers-reduced-motion` 静态终态。
3. **动效**：滚动进度驱动三态，**阻尼缓动**（非线性跟随）、元素错峰出现、光标惯性视差；
   运动是语义（Fragmented→Organized→Shared），不是装饰。
4. **产品真实性**：产品段截图来自本地运行的应用（真实导航/列表/徽章），不是手绘示意；比例与留白按真界面。
5. **整页节奏**：4–6 段连续编排，统一网格；每段落有明确视觉状态转换；不做独立卡片拼盘。
6. **验收**：1440 / 768 / 390 三档截图 + reduced-motion 截图；逐张评审后才算完成。

## 4. 任务卡（AGENTS.md §3）

- **Purpose**：官网要让 GSC 显得是智能系统的底层上下文设施，而不是又一个 AI 应用。
- **Scope**：`site/` 静态站（HTML/CSS/JS 零依赖）、粒子场、滚动动效、真实产品截图、响应式与回退。
- **Interacts with**：本地运行的 GSC 应用（产品截图来源）、`ui-prototype/shots/`（验收图）。
- **Does not own**：应用内 UI、后端、云服务、发布上线（本阶段只建站与本地预览）。
- **User flow**：打开 → 首屏粒子收敛 → 滚动看三态变换 → 真实产品界面 → 收束声明与 CTA。
- **Minimum implementation**：单页四段 + canvas 粒子场 + 三态滚动驱动 + 三档响应式。
- **Test method**：`scripts/shot-site.mjs` CDP 三尺寸截图 + reduced-motion；逐张对照 §3 验收。

## 5. 验收记录（2026-11-28）

6 张 CDP 截图：（desktop-hero / desktop-states / desktop-product / tablet-hero / mobile-hero / reduced-motion），探针：Geist 加载 ✓、canvas 尺寸 ✓、产品真截图 ✓、0 JS 错误。视觉复审修 4 处（见 D-110）。局限：静态截图无法完整验收运动质感，需在浏览器内滚动复核。

## 6. 升级记录（2026-11-28，D-111）

对照 Antigravity 真页面后：粒子 220→1100（色团/景深）、新增几何 GSC mark、视差与分段 reveal 加强；新增「三步上手」与「省掉的工作」两段，证据为真实大纲截图、真实 MCP 片段、三端共享流。8 张 CDP 验收图见 。
