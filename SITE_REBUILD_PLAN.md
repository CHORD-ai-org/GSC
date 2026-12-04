# SITE_REBUILD_PLAN.md — 官网重构（Editorial Computationalism）

Status: `EXECUTED` — 2026-12-04。来源：`OITS Repo/The-Throes/相关笔记/CHORD/GSC 新官网的规划.md`
（布局图 + 叙事四段 + 视觉规范 v1.0）。本文件取代 `SITE_VISUAL_DIRECTION.md` 的构图部分，
令牌与质量门槛继承并升级。

## 1. 任务卡（AGENTS.md §3）

- **Purpose**：官网要让人在一条滚动叙事里看懂「AI 每次都在重新认识你 → GSC 把散落信息变成
  持续存在的上下文 → 不同 Agent 在同一份上下文上接力」，并且看起来像研究机构 + 独立出版物，
  不像又一个 AI SaaS。
- **Scope**：`site/` 静态站重写（index.html / styles.css / field.js，零依赖）；Context Field 四态
  滚动场；碎片场、结构场、网格曲面、Agent 接入图、Cluster 接力卡、Research Atlas；三档响应式；
  reduced-motion 静态终态。
- **Interacts with**：`site/assets/`（现有 logo / 产品截图 / 三端 logo）；`scripts/shot-site.mjs`
  （验收截图，选择器随新结构更新）；`SITE_VISUAL_DIRECTION.md`（令牌来源）。
- **Does not own**：应用内 UI、后端、MCP 契约、部署与域名。站内不出现虚构的客户、数据或融资信息。
- **User flow**：首屏看「AI 每次都在重新认识你」→ 滚动看场从碎片收敛成 Context Field →
  四段叙事（问题/想法/设施/体验）→ 接入栈复制一段配置 → 看一个项目如何在四个角色间接力 →
  研究图集 → 收束声明与 CTA。
- **Minimum implementation**：单页连续叙事 + 两个 canvas 场（hero 碎片场 / pivot 四态场）+
  一个静态网格曲面 + 四处可交互（产品预览 tabs、复制配置、接力步骤、图集节点）+ 响应式。
- **Test method**：`scripts/shot-site-v2.mjs http://127.0.0.1:8099` 出 1440 / 834 / 390 /
  reduced-motion 截图；探针校验字体、canvas 尺寸、0 JS 错误、tab 与复制按钮可点；逐张对照 §3。

## 2. 叙事结构（与规划文档一一对应）

| # | 区块 | 内容 | 视觉 |
|---|---|---|---|
| 00 | Hero | 「AI 每次都在重新认识你」/「你需要的是科学家和秘书，而不是只会发散的通灵师」 | 碎片场 canvas，向右下缓慢汇聚；四角技术读数 |
| — | 统领 | 「所以，我们推出了 Global Shared Context」/「在这里统领全局」+ 四步滚动 | 左侧 sticky 四态场：碎片 → 结构 → 关联 → Context Field |
| — | Page Preview | Sources / Contexts / Clusters / Agent Access 四个页签 | 真实 DOM 面板，1px 线，mono 元数据 |
| 01 | THE PROBLEM | AI keeps starting over. / 每一次新的对话，每一个新的 Agent，都在重新理解一个已经存在的人和世界。 | 深色场 + 漂移碎片（三层视差） |
| 02 | THE IDEA | What if context could outlive conversations? / 如果信息、知识、项目和历史能够持续存在，并形成可以被理解的结构呢？ | 散落面片对齐成网格，连线生长 |
| 03 | THE INFRASTRUCTURE | Introducing GSC. / 一个独立的 Context Infrastructure，让信息能够被组织、检索、共享和持续演化。 | 网格曲面（密集线框，蓝紫渐变），静态 |
| 04 | THE EXPERIENCE | One context. Different agents. / 不同 Agent 在授权范围内使用共同 Context，延续彼此的工作。 | 三端 Agent → 一个 Context 核心，带 scope 标注 |
| — | Integration Stack | Agent-side Integration Stack：MCP / CLI / HTTP API / 宿主插件 + 一段真配置 | 2×2 卡片，MCP 卡高亮可复制 |
| — | Cluster 接力 | 「一个伟大的项目应该如何接力？GSC 给出了答案」 | Cluster 详情卡：Research → Planning → Coding → GSC |
| — | Research Atlas | A living research atlas. / 研究集群不是文件夹，是一片还在生长的知识领土。 | 抽象领土图 + 六个集群节点 + 状态读板 |
| — | Closing | Give Intelligence a Shared Context. / 给智能，一份共同的上下文。 | 深色收束 + CTA |

## 3. 令牌（继承 `SITE_VISUAL_DIRECTION.md`，对齐规范 v1.0）

- 底 `#F8F8F5`；面 `#FFFFFF`；次级面 `#EEEEEB`；深色段 `#0F0F0E`
- 文字 `#171717` / `#686868` / `#9A9A96`；线 `#E6E6E2` / `#EDEDE9`
- 强调仅用于场与状态：蓝 `#536FE8`、紫 `#8A79CE`、青 `#67BFC4`、橙 `#D58A56`
- 字体：Inter（拉丁展示）+ Noto Sans SC（中文）+ IBM Plex Mono（技术标注）
- 字号：display 56–132 / h1 44–88 / h2 32–56 / h3 20–28 / body 16–18 / mono 11–12
- 拉丁展示字距 -0.04em；中文 -0.02em；行高 0.98–1.6；8pt 节拍；圆角 2–10px（克制）

## 4. 验收记录（2026-12-04）

- 截图：`site/shots/v2-desktop-{hero,pivot-a,pivot-b,preview,problem,idea,infra,exp,stack,relay,atlas,closing}.png`、
  `v2-tablet-{hero,pivot,relay}.png`、`v2-mobile-{hero,stack,pivot,preview,relay,atlas}.png`、
  `v2-reduced-motion.png`；探针 `site/shots/site-v2.probe.json`。
- 探针结果：Inter ✓ / Noto Sans SC ✓ / 三张 canvas 均按元素尺寸初始化 / 0 JS 错误 / 三档 overflowX = 0。
- 真交互（CDP 点击，非模拟）：四个页签 aria-selected 与唯一可见面板一致、面板高度稳定 494px；
  复制按钮写入剪贴板并回显「已复制」；接力第 3 步切换 reads/writes；图集第 4 个节点切换读板。
- 四态实测：t 0.04 碎片 / 0.38 点阵 / 0.68 点阵+弧线 / 0.96 同心场，阶段标签与右侧步骤同步。

## 5. 已知边界

- 字体走 Google Fonts；断网回落系统栈（字形会变，版式不塌）。
- Research Atlas 的状态/问题数是示意，不是从库里读的真实数字。
- 页面未接入部署（域名/构建），仍是 `site/` 静态三文件 + 本地 8099 预览。
- 图集在 ≤640px 降级为索引列表，不保留地图视图。

## 6. 层叠滚动（2026-12-04 增补，D-130）

- **层**：`.sheet` = `margin-top: -28px` + `border-radius: 22px 22px 0 0` + 向上投影 + 1px 边缘线。
  新层压住旧层 28px，旧层从两角与阴影里透出来。首层（pivot）不重叠，避免压住首屏页脚。
- **索引**：右侧 11 条层刻度，当前层加长并显示名称；`mix-blend-mode: difference` 让深浅段都能读。
- **动效 token**（transitions.dev）：`--dur-very-slow 500ms` / `--dur-slow 400ms` / `--dur-fast 250ms` /
  `--dur-quick 150ms`；`cubic-bezier(.22,1,.36,1)`；入场 `12px + 3px blur → 0`；子元素 40ms 错峰。
- **微交互**：页签切换 blur 溶解（250ms）· 复制成功后按钮反色 + 350ms 回弹 · 接力详情先虚化再换值（150ms）。
- **禁忌**：`.sheet` 不加 `overflow: hidden`（会杀掉 pivot 的 sticky 舞台）；sticky 元素不要放在
  带 transform/filter 动画的祖先里（relay 卡片因此只让 head/close 入场）。

## 7. 字体与整屏独白（2026-12-04 增补，D-131）

- **字体**：展示字 `Source Serif 4` + `Noto Serif SC`（400，字距 -.035em，行高 .87–.98）；
  正文 `Inter` + `Noto Sans SC`；技术标注 `IBM Plex Mono`。对应 Anthropic 的 Tiempos / Styrene 双声部，
  用自由字体替代（Tiempos 是商业授权）。
- **整屏独白 `.statement`**：一屏一句话，`clamp(64px, 12.2vw, 184px)`，是全页最大字号；
  顶部 mono 索引 + 底部一句说明，除此之外什么都不放。现有两层：`#lead`（在这里统领全局）、
  `#relay`（一个伟大的项目应该如何接力？），后者小一档（`.statement-type--m`）。
- **让位规则**：四态场标题降到 26–44px，接力卡不再自带大标题；大字号只属于独白层与首屏。
- **移动端**：独白层 `min-height: 88svh`，底部说明由两栏改单栏；字重保持 400。

## 8. 去矩形、交互图、层深（2026-12-04 增补，D-132）

- **不用盒子**：面板 / 卡片 / 代码块 / 标签的边框与底色全部撤掉，只留发丝线（`1px var(--line)`）；
  按钮与 chip 改胶囊；列表选中态用 `inset 2px` 墨线，不用灰底。
- **接入段**：删掉 MCP JSON 与快速开始。改成 `.integration-map`：四个节点 → 曲线 → 中心圆（GSC），
  节点可点（`role=button` + Enter/Space），右侧说明随之切换（150ms 虚化换字），曲线高亮。
- **层深**：被判离的 sheet `translateY(+36px)` 滞后、`--dim` 压暗到 0.34；进入的 sheet 从 +26px 落位。
  只做位移不做缩放（缩放会露出 39px 纸边）。`#pivot` / `#relay-card` 内部有 sticky，不参与。
- **字重**：`.mono`、标签、元数据、命令行、表格单元格、nav 一律 500；正文段落保持 400。
- **文案**：删掉「四个角色，一份上下文」这类并列口号，改成具体动作序列（研究→规划→编码各自动手的内容）。

## 9. 演示动画重做（2026-12-05，D-133）

- **首屏**：碎片云 = 右半朵（86%）+ 散点（14%），深度分三档尺寸/透明度；桌面 7 张"纸片"（描边 +
  两行文字细线，缓慢漂浮），移动端 0 张、粒子降为纹理。
- **四态场**：点阵带 0–0.38 的错峰（波状铺开）；关联态 8 条短弧，曲率由节点间距推导（不再穿场）；
  终态四层同心椭圆 + 轨道粒子 + 中心十字；舞台的 CSS 网格已删除。
- **克制**：不叠 blur、不加粒子库；`reduce` 直接画静态终态。

## 10. 红线

- 不做卡片拼盘；每段构图不同，靠节奏（深/浅/面/场）区分。
- 不加假的客户 logo、假指标、假进度百分比；研究状态用文字标签。
- 动画必须有语义；`prefers-reduced-motion` 下全部落到静态终态；canvas 离屏暂停。
- 不引第三方依赖；不新增构建步骤。
