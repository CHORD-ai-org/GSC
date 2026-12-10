# 04 · 动效（Motion）

> 原则：**动效表达物理，不表演。** 每一次位移都要有原因（层级变化、状态确认、空间连续），
> 且必须能一键降级。产品规格要求状态变化落在 **150–250ms**（Tier 0 §4）。

## 1. 时长与曲线的语义

| 时长令牌 | 值 | 用于 |
|---|---|---|
| `--dur-snap` | 110ms | 按下反馈、键帽下沉 |
| `--dur-fast` | 150ms | hover、颜色变化、tooltip |
| `--dur-base` | 240ms | **默认**：状态切换、抽屉进退场、数字计数 |
| `--dur-slow` | 380ms | 较大面板、页面内区块 |
| `--dur-glide` | 480ms | 空间转场、滑块主位移 |
| `--dur-glide-slow` | 580ms | 舞台级转场 |

曲线：

| 曲线 | 语义 |
|---|---|
| `--ease-gsc` | 通用 |
| `--ease-detent` | 「咔哒入位」（吸附/停靠） |
| `--ease-glide` | 平滑滑行（主滑块） |
| `--ease-glide-lag` | **阻尼拖尾**（跟随晚一拍，制造重量感） |
| `--ease-press` | 下压 |
| `--ease-exit` | 退场（快出慢入的反向） |

## 2. 三件「签名式」动效（照抄规格）

1. **硬件键帽**（`.cf-keycap`）：`:active` 下沉 **1.5px**；按下用 `--dur-snap`（70–75ms），
   **松开回弹用较长时长**（380ms `--ease-glide-lag`）——「脆下、重出」。
2. **物理滑块**（`SegmentedControl`）：主滑块 **420ms `--ease-glide`** +
   **620ms `--ease-glide-lag` 的拖尾残影层**（晚 200ms 归位）。
3. **阻尼惯性滚动**（`useInertialScroll`）：指数衰减（`1 - exp(-damping·dt)`，
   `damping=5.2`），可用滚轮/拖拽甩动；**避让** `textarea`/`select`/内嵌滚动区/`[role=dialog]`。

## 3. 计数与数字

- `AnimatedNumber`：240ms 三次缓出计数；等宽数字。
- 数值变化不做弹跳，只做「加权减速」。

## 4. 进退场（Overlay）

- 用 `useOverlayLifecycle`：**关闭时先播退场再卸载**，退场默认 240ms。
- toast：浮出用 `--ease-glide-lag` 340ms（`translate-y` + 轻微 `scale .96→1`），停 2150ms 后收起。
- 折叠（提案/草稿）：`.gsc-collapse-wrap` 网格行折叠 `grid-template-rows 1fr→0fr`，
  360ms `--ease-glide-lag` + 260ms 透明度。

## 5. 手势

- 空间序列以 pointer 事件实现；位移阈值区分「点击 vs 拖拽」（约 6px）。
- 拖拽甩动（横向）：`velocity * 260` 外推，随后惯性收敛。
- 吸附（detent）：入位用 `--ease-detent`。

## 6. 降级（强制）

必须在以下任一情况**关闭动效/直接赋值**：

- 系统 `prefers-reduced-motion: reduce`；
- `html.reduce-motion` 类（应用内开关，来自 `AppSettings.reduceMotion`）。

实现基线：所有 hook/组件都要有 `isReducedMotion()` 判断（见 `Primitives.tsx` 中
`useInertialScroll`、`useOverlayLifecycle`、`AnimatedNumber` 的既有写法）。降级时
**内容仍在 DOM 且可读**，只是不播动画。

## 7. 禁止

- ❌ 布局跳变（改变尺寸/位置的动画须用 transform，不用 top/left/width）。
- ❌ 长时间（>600ms）阻塞交互的动画。
- ❌ 无 `will-change` 却做大面积 transform 的抖动。
- ❌ 用动画掩盖加载（该有骨架/占位就有）。
- ❌ 不可降级的动效。
