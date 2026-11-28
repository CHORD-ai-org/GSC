# COMPOSER_AT_PLAN — 主页对话框 @ 功能规划

Status: `EXECUTING` — 2026-11-28（AT-1/AT-2/AT-3a 提案裁决 已落并验证；AT-3b 画像卡/改写提案、AT-4 待）。

场景：你在主页对话框打字「帮我把 @GoatBed 智能床垫 的调研整理进 @Novbee 项目」——
输入 @ 弹出选择器，选中的元素变成输入框里的胶囊；发送后这些胶囊成为 Agent 的
**显式操作对象**（不用 Agent 自己猜"GoatBed"指什么）。

## 1. 现状（实勘）

- 主页 composer 提交=建一条 raw.document（`submitComposer`，App.tsx:687），**无引用概念**。
- chat（G7）已有消息块+任务卡+写前确认管线（GSC_CHAT_DESIGN v2）。
- `relations` 表现成（INFORMATION_MODEL 账本层）——@ 引用有现成落库位，零新表。
- 搜索/列表端点全现成：`/api/items?q=`、`/api/clusters`、`/api/proposals`、`/api/tags`。

## 2. 元素清单——@ 能操作什么（核心）

按「选择器分组」列；操作语义一律受**提案制红线**约束（读自由、写走提案/任务卡确认）。

| 组 | @ 什么 | 数据源 | @ 之后能干什么（操作语义） |
|---|---|---|---|
| **条目** | 任何 chunk（raw.document/message/evidence/filecontent + object.concept/hypothesis/methodology/decision/evidencereference） | items | ① 作为上下文随消息进对话（Agent 必读这条）② 让 Agent 改写/重命名/补元信息 → **提案** ③ 归块到某关联组 → **提案** |
| **关联组** | 书架（GoatBed/Novbee/…） | clusters | ① 出**画像投影卡**（四问+boundary，Agent 已有端点）② 加/移成员、重命名 → **提案** ③ 追问归块履历 |
| **提案** | 待裁决提案（meta_tag/semantic_name/…） | proposals(pending) | **就地裁决**：对话里回「用这个/不用」→ 真 accept/reject 落库（免去提案面） |
| **标签** | 标签定义（如 工具链偏好） | tag_definitions | ① 按标签筛条目当上下文 ② 给某条打这枚标 → **提案** ③ 追问「谁还挂着这枚标」 |
| **画像碎片** | 你的断言（偏好/经历/专长/四问卡） | profile/fragments | 校准：确认/推翻一条断言（推翻=reject 留痕「禁止再犯」）；补证据 |
| **页面** | 最近/原始信息/结构化对象/关联组/用户画像/Light Up | 路由表 | ① 跳转 ② 「把当前页当上下文」——把该视图的数据面交给 Agent |
| **动作** | 采集 URL / 运行识别 / 导出 | 管线命令 | 触发管线 → **任务卡**（进度可见，写前确认） |

不 @ 的（有意排除）：users（分享走详情页分享块）· events（太底层）· contexts
（D-116 已撤 UI，模型保留但不进选择器）。

## 3. 交互规格

1. **触发**：输入 `@`（行内任意位置）→ 浮出选择器；继续输入=搜索过滤；`Esc` 关、`Backspace` 删 chip。
2. **选择器**：分组列表（上表 7 组）+ **「最近 @ 过的 3 个」置顶**（localStorage，同模型菜单）；↑↓/Enter 键盘全可达；每行=图标+标题+类型 meta（复用 Glyph/ITEM_LABELS 视觉件）。
3. **chip**：选中即入输入框（可多选）；chip 显示 标题+组色边；点击 chip=移除。
4. **发送后**：chip → 消息/条目里的**引用块**（可点回原物，R9 链源同款）；引用以 `relations(kind='mentions')` 落库（零新表）——Agent 读消息时引用是显式 id，不再靠文本猜实体。
5. **红线**：@ 触发的一切写操作在对话里表现为任务卡/提案（写前确认），Agent 永不直接改库。

## 4. 实现分批

| 批 | 内容 | 出口 |
|---|---|---|
| **AT-1** | @ 触发选择器+chip+搜索（纯前端，复用六组端点） | ✅（真打字验证：19 项出窗/最近置顶/Enter 选中/胶囊/@词剥离；主页+chat 双挂载） |
| **AT-2** | 引用落库 relations(kind=mentions)+消息/条目引用块+可点回跳 | ✅（chat: message_blocks reference 块持久化，3/3 测；主 composer: 条目引用→relations(kind=mentions)） |
| **AT-3** | 操作语义接线：@提案就地裁决 · @关联组出画像卡 · @条目改写走提案 | 🟡 a 已落（proposal_ref 块+✓/✗ 直落 resolve+0019 迁移；真链截图+测试）；b 画像卡/改写提案待 |
| **AT-4** | @动作→任务卡 · @页面「当上下文」· 最近 @ 置顶 | 任务卡可见进度 |

## 5. 待确认

1. @ 引用在**主页 composer**（建条目）和 **chat composer** 两边都上，还是先只上 chat？（建议：共用一个 MentionPicker 组件，两边都挂）
2. 「页面当上下文」的口径：把该视图**当前筛选结果的前 N 条**交 Agent（建议 N=20），还是整视图元数据？
3. 动作组（采集/识别/导出）第一批要不要——它是唯一「@ 即执行」的组，权限感最重（建议 AT-4 后置）。
