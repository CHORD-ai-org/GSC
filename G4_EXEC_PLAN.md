# G4_EXEC_PLAN.md — 画像碎片缩放：技术基准执行计划

Status: `EXECUTING` — 2026-11-28（G4A-1/A-2 完成；G4B/C 待）。（**v2：并入 PRESENTATION_RESEARCH 十条认知法则**——
法则进验收、反模式进测试、生成效应加固点进交互）。设计=G4_ZOOM_DESIGN.md v2；本文=
以实际代码为基准的执行计划。三个设计确认点按推荐项做默认，开工前可改。

## 1. 技术盘点（实勘，2026-11-28）

| 承重件 | 现状 | 在 G4 中的用途 |
|---|---|---|
| `agent/projection.ts`（四问+boundary 现算） | ✅ 已落（MA-2） | L3 证据链数据 · L0 coverage 来源 |
| `tag_values.confirmed` + `setTagValueConfirmed` | ✅ | 碎片断言源（仅 confirmed 可断言） |
| `meta_tag_groups` 组边 | ✅（0017 seed） | 碎片维度归属（用户画像/个人经历） |
| `spatial_layouts` 表 + `GET/PUT /api/spatial` + 前端 client | ✅（V4 既有） | **拖拽持久化零新表** |
| `narrate.ts`（叙事纯函数） | ✅ | L3 证据叙事行 |
| CL1 视觉件（coverTint/CoverSymbol/DensityStrip） | ✅ 但在 collections.tsx 模块内 | 碎片视觉复用——**需抽出**到 components |
| D-107 标题三态（semantic_name 提案链） | ✅ | 碎片标题态标注 |
| `?view=` 深链（viewMode 增强） | ✅ | 缩放视角入口 |
| **用户级四问装配** | 🟡 projection 现为 cluster 级 | 碎片「四问卡」需 user 级聚合 |
| **碎片装配端点** | ❌ 无 | **新增 1 个只读端点**（现算，下详） |

## 1.5 认知法则验收基准（v2 新增，源自 PRESENTATION_RESEARCH）

| 法则 | 落点批 | 验收方式 |
|---|---|---|
| **R1 每屏 ≤7±2 组块** | G4A-2 | L2 一屏 ≤9 碎片，多则聚落分组 |
| **R2 双码**（文字+色/形/大小并行编码） | G4A-2 | 碎片=结论文字+维度色+类型形+置信大小，四码齐 |
| **R5 生成效应三加固点** | G4A-2/G4B | 拖拽落位有即时反馈+「你在塑造你的画像」微文案；裁决/命名已有反馈保持 |
| **R6 层级锚点** core→supporting→detail | G4B | L0 形状→L1 聚落→L2 断言→L3 证据贯通 |
| **R8 不碰也讲得通** | G4A-2 | 静态 L2 即完整可读；动画/交互只是增强非入口 |
| **R9 链源文档** | G4B | 每碎片可下钻证据链 |
| **R7 连接可见** | G4C | 碎片间关联线（relations 现有数据）——G4C 后置项 |
| **R3 砍装饰/R4 空间即语义/R10 阅读路径** | 全程 | 反模式清单七查（§6） |

**加载动画规格（R8 约束）**：动画=增强非入口——碎片浮现同时**文字结论已在 DOM**（读屏/
无动画用户即时可读）；reduced-motion=直切淡入；最短表演 900ms 仅作用于视觉层。

## 2. 数据装配设计（唯一新端点）

`GET /api/profile/fragments`（只读现算，server/agent/fragments.ts）：

```json
{ "fragments": [
    { "id": "tv_xxx", "kind": "trait|experience|expertise|ask|placeholder",
      "dimension": "工具链偏好", "conclusion": "偏好轻量工具链…",
      "sources": 3, "confidence": "confirmed|inferred", "event_at": "..." }
], "generated_at": "..." }
```

装配规则：
- **trait/experience/expertise** = `listTagValues(confirmed)` 按定义组边分派（用户画像组→
  trait/expertise，个人经历组→experience）；sources=同 definition 值来源数；confidence=
  confirmed。
- **ask 卡** = user 级四问装配：info/position 来自 /api/profile（confirmed only）；
  trajectory 来自 overview/feed 叙事前 3 行；vision=近 7 日活跃推断（标 inferred）。
- **placeholder** = 维度组内零 confirmed 值 → 产出虚线占位碎片（kind='placeholder'，
  dimension=组名）——「诚实设计」数据侧零成本。
- 端点零新表零 JSONB（全现算，G6 口径不变）。

## 3. 文件目标（精确到文件）

| 文件 | 动作 | 内容 |
|---|---|---|
| `server/agent/fragments.ts` | 新 | 装配器（上节规则） |
| `server/fragments.test.ts` | 新 | 五类装配/placeholder 推导/confirmed 过滤断言 |
| `server/router.ts` | 改 | `GET /api/profile/fragments`（GET 只读） |
| `src/components/clusterBits.tsx` | 新 | coverTint/CoverSymbol/DensityStrip 抽出导出（collections 改 import） |
| `src/views/profile/ProfileCanvas.tsx` | 新 | 加载动画+散落画布+拖拽+缩放容器 |
| `src/views/profile/profile.module.css` | 新 | 碎片/画布/动画样式 |
| `src/app/App.tsx` | 改 | case 'user' 主区挂 ProfileCanvas；「进入用户画像」落点改 user 页 |
| `src/services/api.ts` | 改 | listProfileFragments() |

## 4. 分批（技术序，每批独立可验）

| 批 | 内容 | 出口 |
|---|---|---|
| **G4A-1** | fragments 端点+装配器+测试 | ✅（3/3 测；真链 6 碎片=4 ask+2 placeholder 诚实） |
| **G4A-2** | ProfileCanvas：**加载动画**+**L2 散落画布**+**拖拽持久化** | ✅（g4a-canvas.png：kind 网格铺开防重叠/四码双码/虚线占位/900ms 表演/「你在塑造你的画像」反馈） |
| **G4B** | 缩放引擎：L1↔L2↔L3 连续 zoom+吸附+双击下钻（L3 证据=projection+narrate 内嵌）+面包屑（R6 贯通+R9 链源） | 滚轮/双击/Esc 三路手测清单 |
| **G4C** | L0 肖像远景（coverage 大小/虚线可视化）+minimap+键盘全等价+reduced-motion+千碎片压测+**R7 碎片关联线**（relations 可视化） | 可达性清单过检+反模式七查 |

## 5. 技术决策默认项（开工前可改）

1. **入口=user 页内嵌 ProfileCanvas**（Sidebar 用户 chip 现指 user 页零导航变更）；
   「进入用户画像」按钮（Overview 源行）落点从提案面**改指 user 页**。
2. 碎片五类照 v2；placeholder=维度组空值推导。
3. **拖拽即刻持久化** spatial_layouts（`page='user_profile'`，target=fragment id）。
4. 加载动画=端点真实计算时间 + **最短 900ms 表演**（碎片浮现不闪现）；
   reduced-motion=直切淡入。

## 6. 测试与验证

- vitest：fragments.test.ts（装配五类/placeholder/confirmed 过滤/维度分派）
- 真链：curl fragments 端点对账（造 confirmed tag → 断言碎片出现）
- 手测清单：加载动画分帧截图 · 拖拽后刷新位置保持 · 缩放三路 · 键盘路径
- **反模式七查**（PRESENTATION_RESEARCH §3，截图逐项过）：无堆字/无图文分家/无全量覆盖/
  非纯卡片列（有可辨结构）/内容不藏交互后/有锚点有路径/无装饰动画
- 回归：全量套件 + tsc/lint

## 7. 任务卡（七项）

1. **Purpose** 画像从表格变「可感知的你」（碎片浮现/缩放形状/证据下钻）——G4+G6 体验合体。
2. **Scope** fragments 端点+画像画布页+缩放引擎；不动数据模型。
3. **Interacts** 上表文件清单。
4. **Does not own** 画像生成管线/标签系统/伴灵/其他页。
5. **User flow** v2 §6 同（碎片浮现→读断言→拖拽→缩放→证据→补全）。
6. **Minimum** G4A-1+G4A-2（笔记主界面）。
7. **Test method** §6 清单。
