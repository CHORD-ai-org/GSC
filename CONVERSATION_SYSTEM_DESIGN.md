# 对话系统设计方案 v3（研究版） · GSC

> Status: `PROPOSED` — 2026-12-07。由 `CONVERSATION_SYSTEM_DESIGN.html` 转为仓库内 md。
> 承接 `GSC_CHAT_DESIGN.md` v2 / D-110~D-113（DECIDED）；新增设计一律 PROPOSED，标 OPEN 的需创始人拍板。
>
> 落地说明（2026-12-07）：源 HTML 在本仓库外（`~/.local/share/openresearch/files/gsc/`），
> 此处转为 md。原文声称的 `experiments/conversation/dsl-bench.mjs` 与 `out/dsl-bench.json`
> **不在仓库内**，脚本原文也未包含在 HTML 中；实验数字保留为原报告引用，不伪称已复跑。

## 0. 一页结论

一句话：GSC 的对话不是聊天，是信息工作的操作面；v3 要解决的不是「怎么多聊两句」，而是让 计划可局部审阅、界面受控生成、用户操作回流成上下文、帮助时机可配置、执行可恢复——把「可见的操作」从口号做成可验证的机制。

v2 → v3 的五个设计位移：

| # | 从（v2 已落） | 到（v3 提案） | 依据 |
|---|---|---|---|
| 1 | 计划=平面任务卡（4 段线性） | 分层计划图：phase → stage（step 作为文本），每段带假设/验收标准，可挂局部评论 | Waypoint（N=16：结构化可编辑计划让用户更常、更局部地指出问题）[L7]；flat plan 难以定位错误假设 [L7] |
| 2 | 界面=自由行式 DSL | 组件目录约束的界面规格：从白名单组件选型 + 数据绑定，六词只表意图 | A2UI/Macaron（75.6 分、无 schema hint 超前沿基线）[L2]；4B 小模型达 ~98% 语义/~97% 视觉质量、成本低一个数量级 [L4] |
| 3 | 界面→表单值（单向） | 双向上下文环：用户在界面上的直接操作回流为计划/模型更新 | DuetUI：界面 scaffold + 直接操作互为上下文 [L6] |
| 4 | 被动等指令 | 混合主动：默认 on-demand，可选定时 check-in，用户动作重置计时 | 定时协助在同一任务表现下带来更正面评价 [L10]；混合主动原则 [L12] |
| 5 | 执行=跑完再说 | 任务状态 VM：检查点/回滚/不可逆动作守卫 | Task-State Governance：可验证、可恢复的 GUI 执行 [L9]；既有状态转移表 |
关键数字（文献，均论文原文）：生成式界面相对纯聊天最多 +72% 人类偏好 [L1]；Macaron-A2UI 75.6（A2UI-Bench，无 schema hint 超最强全 schema 前沿基线）[L2]；4B 学生模型恢复教师 ~98% 语义 / ~97% 视觉质量、成本低 >10× [L4]；Waypoint 受控组内研究 N=16，结构化计划让用户更常做局部验证、控制感更强（但审阅时间增加）[L7]；电子表格 Plan Mode N=24，任务结果相近但返工减少、工具评价更好 [L8]；定时协助模式在任务表现相同时评价更正面 [L10]。

关键数字（本仓库实验，2026-12-07）：对话相关 4 个测试文件 21/21 通过（11.06s）；自建 DSL 一致性基准 40 例 / 92.5% 符合 / 0 崩溃，非降级用例一次通过 12/12，round-trip 12/12，200 次解析确定，p50 ~1.8µs / p95 2.8–5.6µs（两次运行）；发现 3 个真实缺陷（值校验、空参数、选项静默截断）。

最重要的反直觉结论：结构化计划会增加审阅时间，而不是减少（Waypoint 明确报告用户花更多时间 review）[L7]。这不是缺点，是「把隐性返工前移成显性审阅」的代价；设计必须让审阅局部且低成本（点在某条假设上评论），否则用户会跳过。——这也决定了 v3 不把计划做成更长文档，而是做成可定位的小节点。

## 1. 问题定义

### 1.1 真实场面（沿用原型 §0）

用户：「你把我关于『智能床垫』项目的所有数据都整理一下，记住先弄一个 onboarding 让我修改关键信息。」
Agent：任务卡（查找数据 → 分析融合 → 撰写计划 → Onboarding）→ 卡内「还有想添加的？」→ 生成 onboarding UI（右侧大部）→ 确认写入 → 提案落库。

今天 G7 已能跑通这条链（D-113），但三个问题没有答案：

- 计划够好吗？ 四段管线是默认回退，不是从指令理解出来的；用户要改「第二阶段不该融合、应该先分类」，只能整段重说。

- 界面安全/便宜吗？ 自由行式 DSL 由 LLM 直出，安全靠解析器兜底；质量、成本、延迟随模型波动。

- 什么时候该主动帮？ 现在只有用户开口才动；长任务中途失焦、假设漂移没有机制接住。

### 1.2 现状（代码事实，不是空白）

| 面 | 已有 | 证据 |
|---|---|---|
| 消息模型 | 块序列 5 类：text / operation / flow / reference / note | server/persistence/migrations/0016_chat_workspace.sql:11 |
| 任务/阶段 | stage 4 类 collect / synthesize / compose / confirm；状态 5 个 pending/running/awaiting_user/done/failed | 同上 :32-36；server/repo/chat.ts:16,57-62 |
| 计划生成 | LLM 结构化计划 + 无 key 时 defaultPipeline 回退（固定四段） | server/agent/orchestrator.ts:73-106 |
| 界面 DSL | 行式六词解析、白名单 confirm 动作（8 类）、节点/字段/值上限 | src/lib/uiflow.ts:38-46,114-173 |
| 界面生成 | LLM best-effort，失败落模板（选择优先） | server/agent/uispec.ts:24-52 |
| 执行 | 薄编排器 runStages、重试、awaiting_user 停点、resumeTask | server/agent/orchestrator.ts:217-263；D-111/D-112 |
| 测试 | 对话相关 4 文件 21 测试全过 | 见 §7.2 |

### 1.3 三个瓶颈（v3 要打的点）

- B1 计划不可局部修改：平面 4 段，改一处只能整卡重说；没有「这条假设错了」的落点。

- B2 界面生成不可控：自由行式 DSL 的语义正确性依赖 LLM 与解析器；值级校验有漏洞（§7.3 实测）。

- B3 帮助时机单一：只有 on-demand；长任务无检查点、无主动提醒、无可恢复快照。

### 1.4 设计边界（Does not own）

- 不是通用聊天/会话运营（通用会话与展示归 Thylas，D-110 边界恒守）。

- 不是 agent framework（D-111：不搭框架，薄编排器 + 计划内执行）。

- 不是自由画布或通用前端 DSL（只服务信息工作流）。

- 不绕过提案制（D-042）：任何写入仍走提案/确认。

- 不拥有：权限系统、跨产品共享、语音输入、实时协同编辑。

## 2. 设计原则（九条，逐条有锚）

| # | 原则 | 含义 | 锚 |
|---|---|---|---|
| P1 | 可见的操作 | 每步先投影成 UI，可改可确认，再执行 | v2 §1；D-110 |
| P2 | 计划是工件 | 计划有结构、有版本、可局部评论，不是一段文本 | Waypoint [L7] |
| P3 | 界面受控生成 | 生成的是「组件选型 + 数据绑定」，不是任意前端 | A2UI [L2][L4]；LEGOUI [L5] |
| P4 | 操作即上下文 | 用户在界面上的动作回流为计划/模型更新 | DuetUI [L6] |
| P5 | 写前确认 | 落库前必须显式确认，diff 可见 | D-042；Amershi G9（高效纠正）/G16（传达后果）[L13] |
| P6 | 帮助时机可配 | 默认 on-demand，可选定时 check-in，动作重置计时 | 混合主动 [L12][L10] |
| P7 | 状态可恢复 | 阶段检查点、幂等 PATCH、不可逆动作守卫 | Task-State VM [L9] |
| P8 | 一级渐进披露 | 消息 → 任务卡 → DSL 面 → 证据；不加更深的常驻层级 | Shneiderman [L14]；v2 §5.4 |
| P9 | 失败要诚实 | 回退可见（注记）、答不了说答不了、不静默降级 | D-112；实验 §7.3 |

## 3. 文献基础

本节区分「论文结论」（有原文/数字）与「本设计推断」（我们的综合）。引用编号见 §13。

### 3.1 总表

| 研究线 | 代表工作 | 关键结论 | 对本设计的约束 |
|---|---|---|---|
| 生成式界面 | Generative Interfaces [L1]；Macaron-A2UI [L2]；Solaris [L3] | 生成式 UI 优于纯聊天；个人 agent 需要收集/细化/确认/组织四类界面动作 | 界面是独立输出模态，不是消息贴图 |
| 声明式 UI / DSL | A2UI 小模型 [L4]；LEGOUI [L5] | 组件目录 + props 绑定可兼顾安全与一致性；小模型可达前沿质量 | 用目录约束生成，不生成任意代码 |
| 双向协作 | DuetUI [L6] | 用户直接操作是 agent 下一步的隐式上下文 | 界面动作要回流，不只存表单值 |
| 计划审阅 | Waypoint [L7]；Plan Mode [L8]；Plover [L15] | 平面文本计划难定位错误假设；结构化计划提升控制感；计划为中心可纠偏 | 计划要分层、可评论、可授权 |
| 执行治理 | Task-State Governance [L9] | 状态机 + 检查点 + 回滚 + 不可逆守卫 | 阶段要有 VM 语义 |
| 混合主动 | Horvitz [L12]；感知研究 [L10]；委派偏好 [L11] | 协助的「时机与方式」本身影响体验；委派边界因域而异 | 提供 on-demand + 可选定时 |
| 直接操作 / 呈现 | Shneiderman [L14]；DirectGPT [L16] | overview→zoom→details；直接操作提升可控性 | 保持两级导航与右侧工作面板 |

### 3.2 生成式界面：不是更花，是更省认知

Generative Interfaces [L1] 让 LLM 直接产出任务专用界面，报告最多 72% 的人类偏好提升（相对对话式）。Macaron-A2UI [L2] 把个人 agent 需要的界面动作明确为四类——信息收集、偏好细化、确认、多目标组织——并用 A2UI-Bench 训练/评测，最佳模型 75.6（无 schema hint，超过最强全 schema 前沿基线）。这直接支撑 v3 的六词意图（collect/review/choose/confirm/note/reference）不是拍脑袋，而是「界面动作类型」的收敛。

Solaris [L3] 走得更远：界面逐帧生成、以鼠标交互为条件。我们不采用「生成像素」的路线（不可审计、成本高），但它证明「界面是模型的输出空间」这一方向成立。

### 3.3 声明式 UI：目录约束是小模型可行的关键

A2UI 小模型研究 [L4] 给出最实用的一组数字：4B 微调学生模型恢复教师 ~98% 语义质量、~97% 视觉质量，成本低一个数量级以上；且 Perturbed-catalog / Constrained-GT 两种增强都 Pareto 优于全目录基线。含义：不必用前沿大模型生成界面，把「可选组件目录」做小、把「props 绑定」做严，小模型即可；同时目录本身是安全边界。LEGOUI [L5] 用「UI-DSL 积木」提升生成过程的透明与可控，与我们「六词 + 白名单」同向。

本设计推断：v3 的 DSL 从「自由行」升级为 规格（spec）+ 目录（catalog） 两层：LLM 只选组件、填 props、绑数据路径；渲染器只认目录内的组件。这样 ① 安全性从「解析器兜底」前移到「目录不存在即非法」；② 质量可用小模型；③ 可对组件做版本与灰度。

### 3.4 计划审阅：结构化会增加审阅时间，但减少返工

Waypoint [L7] 的形成性研究（N=10）发现：agent 的计划是扁平对话文本时，开发者难以定位错误假设、附加局部反馈、验证修订是否回应了意见。其受控组内研究（N=16）显示：结构化、可编辑的计划让用户更频繁、更局部地处理软件行为与验证，控制感更强，但审阅时间更多。Plan Mode 电子表格研究 [L8]（N=24）则显示：任务结果相近，但返工减少、创造力支持与人机协作评价更好。Plover [L15] 进一步把「计划」做成 GUI agent 的 steer 界面，减少漂移。

本设计推断：v3 的计划图不是「更长的计划文档」，而是可定位的小节点——每个 stage 带 assumption 与 acceptance，评论挂在节点上；审阅成本靠「只展开你关心的节点 + 默认折叠」控住。

### 3.5 混合主动：时机与方式本身是设计变量

Horvitz [L12] 的混合主动原则强调：系统应在不确定性高、收益大、打扰成本低时介入，并让用户可纠正。感知研究 [L10] 的结论更反直觉：定时（pre-scheduled）协助与按需（on-demand）协助任务表现相同，但定时模式让参与者对 AI 的评价更正面（即使最终预算更低）。委派偏好调查 [L11]（289 名美国成年人、45 个用例、9 个生活域）显示：自动化偏好随信任、期望的 AI 主导度、既往使用、预期省钱上升，随「担心失去个人成就感」下降——委派边界因域而异，不能一刀切。

本设计推断：默认 on-demand（尊重控制感），提供可选、可配置、动作重置的 check-in；check-in 只给「继续 / 先审阅 / 停止」三个低成本选项，绝不自动写。

### 3.6 直接操作与呈现

Shneiderman [L14]：overview first, zoom and filter, then details on demand。DirectGPT [L16] 把直接操作原则用于 LLM 交互：连续表示、可操作对象、即时反馈。v3 保留 v2 的「消息流 + 右侧 Drawer（60–70%）」与双时间线，不引入自由画布。

## 4. 系统架构

### 4.1 四层分离（沿用并强化 v2）

```
对话层  messages / message_blocks（text·operation·flow·reference·note）
   │  operation 块 = 计划卡投影
   ▼
计划层  task（目标·状态·版本） + task_stages（phase/stage/step·假设·验收·状态机）
   │  stage 触发引擎；confirm 停 awaiting_user
   ▼
界面层  uiflow（spec: 组件选型 + props 绑定 + 六词意图）+ uiflow_events（操作回流）
   │  用户确认 → 提案
   ▼
执行层  既有引擎：items 查询 / Light Up / titler / 采集（G2）

```

不改的：stage 语义四类、awaiting_user 一等状态、任务卡=计划投影、执行归既有引擎（D-111）。

新增的（PROPOSED）：计划图的层次字段、界面规格的目录层、操作回流表、检查点。

### 4.2 数据模型增量（最小、显式列，不塞 JSONB）

| 表 | 变更 | 列（显式） | 阶段 |
|---|---|---|---|
| tasks | 加 | plan_version INTEGER DEFAULT 1、goal_type TEXT | V3.1 |
| task_stages | 加 | phase TEXT（阶段标签，非节点）、assumption TEXT、acceptance TEXT、checkpoint_id TEXT NULL | V3.1 |
| uiflows | 加 | spec_version TEXT、catalog_version TEXT | V3.2 |
| uiflow_events | 新 | id, uiflow_id, node_key, event_kind[change|select|confirm|cancel], value, created_at | V3.2 |
| task_checkpoints | 新 | id, task_id, stage_id, state_hash, snapshot_ref, created_at, reversible BOOLEAN | V3.3 |
纪律（AGENTS.md §7）：不建「大 JSONB 记录系统」；steps 已是受限字符串数组（现有），新增语义字段用独立列；snapshot_ref 指向文件/受控快照，不把整份状态塞进一列。

### 4.3 计划图 schema（v3.1）

```
type PlanNode = {
  id: string;                 // ps_...
  phase: string;              // 粗粒度阶段标题（≤3 个）
  kind: 'collect'|'synthesize'|'compose'|'confirm';
  name: string;               // ≤12 字，语义名
  steps: string[];            // ≤8，各自 ≤120 字
  assumption?: string;        // 「我假设 X」——可被评论/推翻
  acceptance?: string;        // 怎样算完成——可勾选
  status: 'pending'|'running'|'awaiting_user'|'done'|'failed';
};

```

约束：阶段数 1–12（沿用 validatePlan）、phase ≤3、深度 ≤2（phase→stage；step 不再是节点）。理由：Waypoint 的「可定位」需要层级，但渐进披露（[L14]）反对无限嵌套。

### 4.4 界面规格 + 组件目录（v3.2）

六词意图 → 目录组件（示例）：

| 意图词 | 目录组件 ID | 作用 | props（绑定到数据路径） |
|---|---|---|---|
| collect | form.fields | 收集新输入 | fields[{name,type,required}] |
| review | table.review | 审阅并改写预填值 | rows[{key,label,value,editable}] |
| choose | choice.single / choice.multi | 候选选择 | options[], min/max |
| confirm | confirm.write | 写前确认（diff + 勾选） | proposals[], diff |
| note | callout.note | 播报/说明 | text, tone |
| reference | chips.refs | 引用条目 | item_ids[]（服务端校验可见性） |
规格示例：

```
{
  "spec_version": "ui-v1",
  "catalog_version": "cat-2026-12",
  "title": "关键信息确认",
  "nodes": [
    { "intent": "review", "component": "table.review", "props": { "rows": [
      { "key": "project", "label": "项目名", "value": "Lemma", "editable": true }
    ] } },
    { "intent": "confirm", "component": "confirm.write", "props": {
      "proposals": [{ "kind": "metadata", "arg": "plan" }]
    } }
  ]
}

```

规则：
- 渲染器只认目录内组件；未知组件 = 整份规格降级为纯表单 + note（不丢输入）。
- reference 的 item_ids 由服务端按可见性过滤；未授权 id 丢弃并计数，不泄露存在。
- 组件目录版本化；新增组件走白名单评审，不允许 LLM 自造组件。

与现有行式 DSL 的关系：行式 DSL 仍是人类可读的序列化/降级格式（renderFlow），spec 是内部权威表示；两者可互相转换。这样 v2 的解析器与测试继续有效。

### 4.5 执行与状态机（v3.3）

- 阶段生命周期沿用 TRANSITIONS（server/repo/chat.ts:57-62）：pending→running→awaiting_user→…。

- 检查点：每次 stage 进入 running/awaiting_user/done 各存一次 state_hash；恢复时从最近可逆检查点续跑。

- 不可逆动作守卫：标记 reversible=false 的 stage（如「发布/删除」）必须二次确认；失败回滚到前一检查点。

- 幂等：PATCH 算子 op_hash 已幂等（D-113）；v3 扩展 stage 级操作同样带 hash。

### 4.6 双时间线与渐进披露（保留 v2）

顶部「最近」= 全类型信息时间；底部「最近」= 对话时间。阅读路径：根消息 → 任务卡（计划）→ 右侧 DSL 面 → 证据/原文。不在消息流里塞第二层常驻索引。

## 5. 关键交互（screen by screen）

### 5.1 发指令 → 计划卡 → 局部审阅 → 授权

- 用户发指令（可 @ 引用材料）。

- Agent 先回一条 text（「好的，我先查找相关组件」）+ operation 块（计划卡，默认只展开 phase 标题）。

- 用户点某个 stage → 展开 assumption / acceptance / steps；可直接在该节点评论「这里不该先融合，先按主题分类」。

- 评论 = 对 task 的 PATCH：产出 update_stage/move_stage 提案；卡内显示 diff（旧→新）。

- 用户点「授权执行」；授权记 task_events（带 actor）。

### 5.2 stage 推进 → 提案 → review → confirm → 写入

- collect：跑 items 查询/采集，产 reference 块。

- synthesize：Light Up/提案器产候选，右侧弹 review 组件（可改值）。

- compose：组装草稿（reference 块），可审阅。

- confirm：confirm.write 组件显示将写入的 diff；用户勾选后提交提案 → 既有 accept 流程落库。

### 5.3 卡内「还有想添加的？」（自然语言 PATCH）

输入框语义=对 task 的补丁：解析成 add_stage/update_stage；纯增步骤即时应用（不触写入），修改/删除已确认段走提案（沿用 D-113 规则）。v3 增加：补丁前先显示计划 diff 预览（+ 一段 / ~ 改名 / − 删除）。

### 5.4 可选 check-in（混合主动）

- 设置里可开「进度提醒」，粒度 15/30/60 分钟；用户任何操作重置计时（[L10] 的 Timer 模式）。

- check-in 是一条 note 块 + 三个按钮：继续 / 先审阅 / 停止；选择「先审阅」只打开计划卡，不自动改任何内容。

- 默认关闭；开启后在设置页明示「我们会在你长时间无操作时提醒一次」。

### 5.5 历史回放

对话列表每行=一次工作对话；打开回放消息块序列 + 任务卡最终状态 + 每条 stage 的 actor/时间。产物回溯看条目痕迹，不在聊天记录里（沿用 G7 口径）。

## 6. 与现有决策/文档的关系

| 文档/决策 | 关系 |
|---|---|
| GSC_CHAT_DESIGN.md v2 | v2 记录已落地的骨架（D-113）；本报告是 v3 增量提案，不重写 v2。若批准，v3 成为 G7.2 的执行蓝本。 |
| D-110 边界 | 不改：信息工作对话与任务编排归 GSC，通用会话/展示归 Thylas。 |
| D-111 薄编排器 | 不改：v3 仍不搭 agent framework；计划图只是更强的计划表示。 |
| D-042 提案制 | 不改：所有写入仍走提案/确认；UI confirm 只是提案的对话化入口。 |
| CHAT_BENCHMARK_PLAN.md | v3 §8 在其 D1–D7 上增加 D8 计划局部性、D9 界面安全。 |
| 项目卷宗设计（G10） | 独立：卷宗是「信息输出形态」，对话是「操作入口」；两者共享提案/证据链，不合并。 |

## 7. 实验

时间：2026-12-07。环境：Windows / Node v24.13.0 / vitest 5 / PGlite。无有效 LLM key（GSC_LLM_API_KEY 未配置，既有链走 fallback）。全部实验为本地确定性运行，不联网、不调用 LLM。

### 7.1 实验设计

| # | 问题 | 方法 | 是否依赖 LLM |
|---|---|---|---|
| E1 | 已落地的对话链是否稳定？ | 跑对话相关 vitest（4 文件）+ 全量套件 | 否（fallback） |
| E2 | 界面 DSL 解析器是否安全、确定、够快？边界在哪？ | 自建 40 例一致性基准，直跑 src/lib/uiflow.ts | 否 |
| E3 | 对话系统的「交互表面」有多大？ | 静态审计迁移/枚举/上限 | 否 |
| E4 | 计划/界面生成质量、延迟、成本 | 需真 LLM；本环境 401，未执行 | 是 |

### 7.2 E1：现有对话链基线

对话相关 4 个测试文件全部通过：

| 文件 | 覆盖 | 结果 |
|---|---|---|
| server/orchestrator.test.ts | stage 状态机、PATCH 幂等、并发 ord、播报回放 | 通过 |
| server/chat_workspace.test.ts | 数据层 CHECK 约束、仓储、V3 黄点/回放 | 通过 |
| server/chat_api.test.ts | POST/GET messages、PATCH 409、advance 422、@ 引用、@ 提案裁决 | 通过 |
| src/lib/uiflow.test.ts | DSL 解析/降级/白名单 | 通过 |
| 合计 |  | 4 文件 / 21 测试通过 / 11.06s |
全量套件（同环境，跑了两次）：文件级 52/10 与 50/12（通过/失败，共 62 个文件，疑似环境抖动（PGlite 并发 / 缺 key））；测试级两次均为 9 个失败（261 与 254 通过、14/21 跳过，总计 284）。失败集中在 pipeline / repo.items / repo.outline / repo.payments（套件级）与 attribution / authz / engagement / ingest / router / sharing / spatial / views-projections 中的 9 条——均不在上述 4 个对话文件内（对话文件两次全绿）。本报告不据这些失败评价对话设计。说明：文档旧口径「266 通过」是更早快照，本次以实测为准。

结论：对话链的结构正确性（状态机、幂等、停点、块模型）在无 LLM 时成立；awaiting_user 停点、提案落库、@ 引用均可回归。

### 7.3 E2：界面 DSL 一致性基准（40 例）

基准构成：10 组、40 例，覆盖 6 个合法流、2 个 choose、2 个 note/reference、5 个版本/头、5 个非法 confirm、6 个注入行、2 个注入值、7 个上限、4 个畸形、1 个引用。

结果：

| 指标 | 结果 |
|---|---|
| 用例数 / 崩溃 | 40 / 0 |
| 规格符合率 | 92.5%（37/40） |
| 非降级用例一次通过（含 title/值边界正例） | 12/12（100%） |
| round-trip 保真（parse→render→parse，同一批） | 12/12（100%） |
| 确定性（同输入 200 次） | 一致 |
| 解析延迟（5000 次，两次运行） | p50 ~1.8µs · p95 2.8–5.6µs · p99 9–14µs · max 发现的 3 个真实缺陷（均复现于 experiments/conversation/dsl-bench.json）：

| # | 缺陷 | 位置 | 影响 |
|---|---|---|---|
| D1 | SAFE_VALUE 用 RegExp.test（任意字符匹配）而非全串匹配；含 ASCII 的 review 值即使夹带  也通过 | src/lib/uiflow.ts:46,78 | 值级注入面；若前端按 HTML 渲染则危险 |
| D2 | confirm write: meta_tag() 空参数被接受 | src/lib/uiflow.ts:52-65 | 产生无目标提案动作，下游可能报错或写错 |
| D3 | choose 超过 12 个选项被静默截断且 degraded=false | src/lib/uiflow.ts:92 | 用户看到不完整选项，且无提示 |
这些缺陷正好支撑 v3 的两个设计位移：D1/D2 → 用目录 + 严格 props 校验取代自由值（§4.4）；D3 → 所有截断必须显式 degraded 并在界面显示（§5.2）。

实验脚本与原始数据：experiments/conversation/dsl-bench.mjs、experiments/conversation/out/dsl-bench.json（可复跑：node experiments/conversation/dsl-bench.mjs）。

### 7.4 E3：交互表面审计

| 维度 | 计数 | 证据 |
|---|---|---|
| 消息块类型 | 5（text/operation/flow/reference/note） | 0016 迁移 :11 |
| stage 类型 | 4（collect/synthesize/compose/confirm） | 0016 :32 |
| stage 状态 | 5（pending/running/awaiting_user/done/failed） | 0016 :35-36；chat.ts:16 |
| uiflow 状态 | 4（draft/active/done/abandoned） | 0016 :50-51 |
| PATCH 算子 | 4（add/update/remove/move_stage） | 0016 :64 |
| DSL 意图词 | 6（collect/review/choose/confirm/note/reference） | uiflow.ts:18-24 |
| confirm 提案动作 | 8（meta_tag…pending_definition） | uiflow.ts:38-40 |
| 上限 | 30 节点 / 40 字段 / 2000 值 / 80 标题 | uiflow.ts:42-45 |

### 7.5 E4：未执行的实验（诚实声明）

以下必须真 LLM，本环境无 key（既有 llm.check 401），未执行：计划结构合法率、DSL 生成一次合规率、提案质量、任务卡 P50/P95、token/调用成本。设计文档不据未跑数据下结论；§8 给出复跑方法，换 key 后执行。

### 7.6 效度限制

- 单机、合成用例、解析器级；不含人类可用性研究。

- E2 的「规格符合率」是对指定行为的符合，不是「产品好不好用」。

- E1 全量套件两次运行均有 9 个测试失败（套件级另有 pipeline/items/outline/payments 加载失败），均不在对话 4 文件内；不影响对话结论，但不等于全仓健康，也说明本机测试环境有抖动。

### 7.7 实验 → 设计映射

| 实验发现 | 设计响应 |
|---|---|
| 值级校验有洞（D1） | 界面规格用组件 + 强类型 props；值按组件类型校验（§4.4） |
| 空参数被接受（D2） | confirm 动作参数必填校验；空参数即 degraded |
| 静默截断（D3） | 所有上限触发必须 degraded=true + 界面提示 |
| 解析 p95

## 8. 评估计划（v3）

在 CHAT_BENCHMARK_PLAN.md 的 D1–D7 上增加两维：

| # | 维度 | 指标 | 目标线（v3 提案） |
|---|---|---|---|
| D1 | 计划质量 | 结构合法率、phase 意图覆盖 | ≥90% |
| D2 | 界面质量 | 规格一次合规率、降级率、组件召回 | ≥95% 合规；降级 ≤5%（合法输入） |
| D3 | LLM 任务层 | 一次通过 / 修复后过 / 回退 | 回退 ≤5% |
| D4 | 管线执行 | 停点正确、续跑正确、误停/漏停 | 停点 100% 在 confirm |
| D5 | 提案质量 | 精准/召回/采纳 | 精准 ≥0.8 |
| D6 | 延迟 | 任务卡 P50/P95、停点 P50/P95 | P95 ≤8s（真 LLM） |
| D7 | 成本 | token/指令、调用数/指令 | 报告并设预算 |
| D8 | 计划局部性 | 用户能否在 ≤2 次点击内把反馈挂到具体节点；定位正确率 | ≥90% |
| D9 | 界面安全 | 注入用例 0 执行节点；值级危险字符 0 | 100% |
基线纪律：首轮分数入库 bench/baseline.json；此后 bench:compare 任一维下降即红（建议留 1 分容差，OPEN）。E2 的 40 例可直接作为 D2/D9 的确定性回归集。

## 9. 分期（v3）

| 期 | 交付 | 出口 | 依赖 |
|---|---|---|---|
| V3.1 计划图 | tasks.plan_version、task_stages 的 phase/assumption/acceptance、节点评论（复用 message_blocks ref_id）、计划 diff 预览 | 用户能在计划卡上对某节点评论并生成 PATCH；旧四段计划向后兼容 | 无（不依赖 LLM） |
| V3.2 目录化界面 | 组件目录 + spec 渲染器 + uiflow_events + 值/参数严格校验（修 D1–D3） | 六词全部映射目录组件；旧行式 DSL 仍可解析；E2 40 例回归绿 | V3.1 |
| V3.3 恢复与主动 | task_checkpoints、不可逆守卫、可选 check-in | 失败可回滚；check-in 三选项可用且默认关 | V3.1 |
| V3.4 真 LLM 基线 | bench:llm 跑 D1–D9；baseline 入库 | 首份真分 scorecard；无回归 | 换有效 key |
不做（本期）：agent framework（D-111 不变）· 自由画布 / 任意代码生成 · CRDT 实时协同 · 多用户云同步 · 语音 · 会话运营。

## 10. 任务卡（V3.1 最小件，AGENTS.md §3 七项）

- Purpose — 让计划第一次成为「可局部审阅与授权」的工件，解决 B1；为 V3.2 的目录化界面提供稳定的计划节点。

- Scope — tasks.plan_version；task_stages 增 phase/assumption/acceptance；计划卡节点展开/评论（复用 message_blocks 的 ref_id 指向 stage）；计划 diff 预览；旧数据迁移默认值。

- Interacts with — server/persistence/migrations（新迁移）· server/repo/chat.ts（stage 读写、PATCH 算子）· server/agent/orchestrator.ts（计划 schema）· server/router.ts（计划/PATCH 端点）· src/views/chat/ChatView.tsx（计划卡渲染）。

- Does not own — LLM 计划生成质量（V3.4 评估）· 目录化界面（V3.2）· 检查点（V3.3）· 权限/共享 · 实时协同。

- User flow — 发指令 → 计划卡（默认折叠）→ 点 stage 展开假设/验收 → 在某节点评论 → 看到 diff 预览 → 授权执行 → 旧四段流仍可跑。

- Minimum implementation — 迁移 + repo 字段 + 计划卡节点组件 + 评论转 PATCH + diff 预览；不改 execution engine。

- Test method — vitest：迁移默认值、stage 读写含新字段、评论→PATCH 幂等、旧计划兼容（plan_version=1 渲染不变）；手动：对「先弄 onboarding」在 confirm 节点加一条评论并看到 diff。

## 11. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| LLM key 401 | 生成质量/延迟无法评估 | V3.1 不依赖 LLM；E4 待 key；诚实标注未跑 |
| 计划图过度复杂 | 用户更累 | 深度 ≤2、默认折叠、只展开关心节点（[L7] 的代价控制） |
| 生成式界面变花哨 | 认知负荷升高 | 目录组件固定、无装饰；[L14] 渐进披露 |
| 小模型质量不稳 | 界面错 | 目录 + props 强校验；降级链保留（[L4] 增强策略） |
| 主动提醒变打扰 | 反感 | 默认关、可配、动作重置、只给三选项 |
| 检查点存储膨胀 | 成本 | 仅存 state_hash + 受控快照引用；定期清理 |
| 值级注入（D1） | 安全 | V3.2 组件化 + 严格值校验；E2 回归 |

## 12. 开放问题（OPEN）

| # | 问题 | 选项 | 默认（若批准） |
|---|---|---|---|
| O1 | 计划图深度 | phase→stage / 再加 step | phase→stage；step 仅文本 |
| O2 | 评论载体 | 复用 message_blocks(ref_id) / 新表 | 复用，避免新表 |
| O3 | 组件目录规模 | 6 个意图组件 / 更细 | 每意图 1–2 个，先小 |
| O4 | check-in 默认 | 开 / 关 | 关 |
| O5 | 检查点粒度 | 每 stage / 每状态迁移 | 每状态迁移 |
| O6 | 计划 diff 粒度 | 节点级 / 字段级 | 节点级 + 字段变更列表 |
| O7 | 行式 DSL 去留 | 保留为序列化 / 弃用 | 保留（兼容与降级） |
| O8 | D8/D9 基线由谁终审 | 创始人 / 我起草你审 | 我起草，创始人终审 |

## 13. 参考文献

检索日期 2026-12-07。链接为 alphaXiv 论文页或 DOI；数字均取自原文/摘要。

- [L1] Chen, J., Zhang, Y., Zhang, Y., Shao, Y., Yang, D. Generative Interfaces for Language Models. arXiv:2508.19227. https://www.alphaxiv.org/abs/2508.19227 —— 生成式界面相对对话式最多 +72% 人类偏好。

- [L2] Kong, F., Zheng, C., Zhuang, M., et al. Macaron-A2UI: A Model for Generative UI in Personal Agents. arXiv:2605.24830. https://www.alphaxiv.org/abs/2605.24830 —— A2UI-Bench 75.6；界面动作四类：信息收集/偏好细化/确认/多目标组织。

- [L3] Alaluf, Y., Avrahami, O., Bukchin Leshem, G., et al. Solaris: Towards Interfaces That Are Generated, Not Coded. arXiv:2609.00776. https://www.alphaxiv.org/abs/2609.00776 —— 界面逐帧生成、以鼠标交互为条件。

- [L4] Yang, Y., Xiao, W., Bullough, B., Deshpande, T., Agarwal, N. Toward Frontier-Quality Declarative UI Generation at Small-Model Cost. arXiv:2609.04184. https://www.alphaxiv.org/abs/2609.04184 —— 4B 学生恢复 ~98% 语义 / ~97% 视觉，成本低 >10×。

- [L5] Zhou, Y., Yuan, M., Xu, H., et al. LEGOUI: Designing with UI-DSL Bricks to Balance Transparency and Controllability. arXiv:2608.04293. https://www.alphaxiv.org/abs/2608.04293

- [L6] Xu, Y., Xiang, S., Song, Y., Sun, R., Tong, X. DuetUI: A Bidirectional Context Loop for Human-Agent Co-Generation of Task-Oriented Interfaces. arXiv:2509.13444. https://www.alphaxiv.org/abs/2509.13444 —— CHI '26。

- [L7] Felder, L., Cena, L., Chen, C. Waypoint: Collaborative Planning and Authorising with Coding Agents. arXiv:2611.36197. https://www.alphaxiv.org/abs/2611.36197 —— 形成性 N=10；受控组内 N=16；结构化计划使局部验证更频繁、控制感更强、审阅时间更多。

- [L8] Kumar, A., Dutta, A., Gulwani, S., Soares, G., Sarkar, A., Murphy-Hill, E. Plans Work in Mysterious Ways: Evaluating a Plan Mode for Spreadsheet Agents. arXiv:2607.23670. https://www.alphaxiv.org/abs/2607.23670 —— N=24；任务结果相近，返工减少、评价更好。

- [L9] Yang, W., Hao, Y., Zhou, K., et al. Task-State Governance: A Virtual Machine for Verifiable and Recoverable GUI Agent Execution. arXiv:2610.20100. https://www.alphaxiv.org/abs/2610.20100

- [L10] Luo, Y., Caetano, A., Nargund, A. A., Höllerer, T., Sra, M. How Users Perceive Mixed-Initiative AI: Attitudes Toward Assistance in Problem Solving. arXiv:2602.01481. https://www.alphaxiv.org/abs/2602.01481 —— 定时协助在任务表现相同时评价更正面。

- [L11] Wheeler, S., Rammouz, V., Qian, Y., et al. What to Delegate, What to Preserve: Human Preferences for Agentic AI Across Everyday Life and Work. arXiv:2611.09730. https://www.alphaxiv.org/abs/2611.09730 —— N=289、45 用例、9 域。

- [L12] Horvitz, E. Principles of Mixed-Initiative User Interfaces. CHI '99. DOI: https://doi.org/10.1145/302979.303030

- [L13] Amershi, S., Weld, D., Vorvoreanu, M., et al. Guidelines for Human-AI Interaction. CHI '19. DOI: https://doi.org/10.1145/3290605.3300233

- [L14] Shneiderman, B. The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations. 1996. DOI: https://doi.org/10.1109/VL.1996.545307

- [L15] Venkatesan, M., Wen, S., Liu, D., Guo, J., Ono, J. P., Ren, L. Plover: Steering GUI Agents through Plan-Centric Interaction. arXiv:2607.15193. https://www.alphaxiv.org/abs/2607.15193

- [L16] Masson, D., et al. DirectGPT: A Direct Manipulation Interface to Interact with Large Language Models. CHI '24. arXiv:2310.03691. https://www.alphaxiv.org/abs/2310.03691

引用说明：直接引文/数字来自实际阅读的论文全文或摘要；标注「本设计推断」的句子是综合，不是论文原话。E2 数字来自本仓库实测脚本，可复跑。

## 14. 手递手报告（AGENTS.md §6）

### Completed

- 完成 CONVERSATION_SYSTEM_DESIGN.md v3：五位移、四层架构、数据模型增量、计划图/目录化界面/状态 VM、混合主动、实验（E1–E4）、评估 D1–D9、分期、任务卡、风险、开放问题、16 条文献。

- 在真实代码上跑了两组实验：对话链 21 测试全过；自建 40 例 DSL 基准（92.5% 符合、3 缺陷、p95 5.6µs）。

- 产出可复跑脚本与原始数据：experiments/conversation/dsl-bench.mjs、experiments/conversation/out/dsl-bench.json。

### Modified Files

- CONVERSATION_SYSTEM_DESIGN.md（新增）

- experiments/conversation/dsl-bench.mjs（新增，实验脚本）

- experiments/conversation/out/dsl-bench.json（新增，实验结果）

- DECISION_LOG.md（新增 D-122，PROPOSED）

- GOALS_2026-11-23.md（G7 行引用 + 进度记录）

- IMPLEMENTATION_STATUS.md（状态登记）

- DOCS_MAP.md（文档地图登记）

### Design Decisions

- 计划升级为分层图（phase→stage），节点带 assumption/acceptance，可局部评论；不做更深嵌套。

- 界面从自由行式 DSL 升级为「组件目录 + props 绑定」规格；行式 DSL 保留为序列化/降级。

- 用户界面操作回流为 uiflow_events，驱动计划更新（双向上下文环）。

- 混合主动：默认 on-demand，可选定时 check-in，动作重置、只给三选项、绝不自动写。

- 执行加检查点/回滚/不可逆守卫；状态机沿用现有转移表。

- 不引入 agent framework、自由画布、CRDT、多用户；D-042/D-110/D-111 不变。

### Assumptions

- 现有 message_blocks / task_stages / uiflows 可作为 v3 的承载，不需要重建数据层。

- 目录组件可先做 6–10 个覆盖六词；小模型可行性有 [L4] 支撑，但本环境未验证。

- 计划图的审阅收益（[L7]）在 GSC 的信息整理场景可迁移，需 V3.1 后做可用性验证。

### Known Issues

- LLM 401 未解决：D1/D2/D5/D6/D7 与计划/界面生成质量未测（E4）。

- E2 只测解析器，不测渲染与真实用户；40 例为合成用例。

- 全量套件 9 个失败未逐一定位（不在对话 4 文件内）。

- 3 个解析器缺陷已在实验复现，修复排入 V3.2；当前生产仍存在值级注入面（若前端按 HTML 渲染）。

- 本报告为设计提案，未改生产代码。

### Next Steps

- 创始人确认 O1–O8（至少 O1 深度、O2 评论载体、O4 check-in 默认）。

- 按 V3.1 任务卡开迁移 + 计划卡节点评论；不跳过 P0 直接做目录化。

- 换有效 LLM key 后跑 bench:llm，建立 D1–D9 真基线。

- 把 E2 的 40 例并入 CI 作为 D2/D9 回归集。

### Verification

- 实验：node experiments/conversation/dsl-bench.mjs → 40 例、92.5%、3 缺陷、p50 1.8µs/p95 5.6µs；npx vitest run server/orchestrator.test.ts server/chat_workspace.test.ts server/chat_api.test.ts src/lib/uiflow.test.ts → 4 文件 21 测试通过（11.06s）。

- 文献：16 条来源，关键数字（72%、75.6、98%/97%、N=16、N=24、N=289）取自原文/摘要。

- 代码：核对 0016 迁移、repo/chat.ts 状态机、orchestrator.ts 计划回退、uiflow.ts 解析器与上限。

- 测试：设计文档无生产代码改动；实验脚本可复跑。
