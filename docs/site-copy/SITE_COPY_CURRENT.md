# GSC 官网文案 · 2026-12-08 快照

> 用途：团队评审当前文案。要改哪一条，批注行首编号（如 `03-12`）即可。
> 源：`site/index.html`（中）与 `site/en/index.html`（英）；两页结构一致，逐条对齐。
> `⏎` = 页面上的强制换行；`位置` = 元素类名；标「示意」的是界面演示里的字，不是正文。

## 0 · 元信息

| 项 | 中文 | English |
|---|---|---|
| 标题 <title> | GSC — 你的人和世界，只描述一次 | GSC — thinking infrastructure for humans and agents |
| 描述 description | GSC 是人类和 Agent 共用的思考基础设施：你说过的话、做过的判断，留成一份谁都能读的上下文。 | GSC is thinking infrastructure shared by humans and agents: the judgment calls you have made and the material you have gathered, in one place any agent can read. |
| 分享标题 og:title | GSC — 人类和 Agent 共用的思考基础设施 | GSC — thinking infrastructure for humans and agents |
| 分享描述 og:description | 同一件事你说过三遍，因为 AI 每次都在重新认识你。GSC 让它只讲一次。 | You have said the same thing three times today, because every agent meets you for the first time. GSC says it once. |
| 跳转链接 | 跳到正文 | Skip to content |
| 灯箱关闭 | 关闭 ✕ | Close ✕ |

## 导航

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `nav-01` | `img alt` | GSC | GSC |
| `nav-02` | `a` | 问题 | Problem |
| `nav-03` | `a` | 基础设施 | Infrastructure |
| `nav-04` | `a` | 怎么运转 | How it works |
| `nav-05` | `a` | 工作台 | Workspace |
| `nav-06` | `a` | 谁能用 | Who |
| `nav-07` | `lang` | EN | 中文 |
| `nav-08` | `btn` | 开始使用 | Get started |

## A · 首屏

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `top-01` | `eyebrow` | GSC · Global Shared Context | GSC · Global Shared Context |
| `top-02` | `hero-title` | 人类和 Agent ⏎ 共用的思考基础设施。 | Thinking infrastructure, ⏎ shared by humans and agents. |
| `top-03` | `hero-sub` | 你写下的判断、圈过的材料，留在一处； ⏎ 换哪个 Agent，接的都是同一份。 | Your judgment calls and your material stay in one place; ⏎ whichever agent connects, it reads the same copy. |
| `top-04` | `btn` | 带走一份 Context Passport | Take the Context Passport |
| `top-05` | `btn` | 看一次真实接力 | See one real hand-off |
| `top-06` | `mono` | GSC · Workspace | GSC · Workspace |
| `top-07` | `img alt` | GSC 工作台：今天有 10 条建议等你拍板 | The GSC workspace: 10 suggestions waiting for your call |
| `top-08` | `trust-line` | 这些 Agent 读的是同一份上下文 | These agents read the same context |
| `top-09` | `li` | Codex | Codex |
| `top-10` | `li` | opencode | opencode |
| `top-11` | `li` | WorkBuddy | WorkBuddy |
| `top-12` | `li` | Claude Code | Claude Code |

## 01 · 问题

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `problem-01` | `eyebrow` | 01 / 问题 | 01 / The problem |
| `problem-02` | `h2` | AI 每次都在 ⏎ 重新认识你。 | Every agent meets ⏎ you for the first time. |
| `problem-03` | `section-sub` | 同一件事，你说了三遍。一天里，三个地方各留了一句，谁也读不到谁。 | The same thing, three times a day. Three places, and none of them can read the other. |
| `problem-04` | 示意 · `t-time` | 09:12 | 09:12 |
| `problem-05` | 示意 · `t-label` | 在 Codex 里 | In Codex |
| `problem-06` | 示意 · `bubble` | 这个接口的鉴权不能走 cookie，token 只在 header 里。 | Auth on this endpoint can't go through cookies — the token lives in the header only. |
| `problem-07` | 示意 · `t-time` | 11:40 | 11:40 |
| `problem-08` | 示意 · `t-label` | 另一个会话 | Another session |
| `problem-09` | 示意 · `bubble` | 再讲一遍：鉴权别用 cookie。 | Again: no cookies for auth. |
| `problem-10` | 示意 · `t-time` | 14:05 | 14:05 |
| `problem-11` | 示意 · `t-label` | 换了个 Agent | A different agent |
| `problem-12` | 示意 · `bubble` | 鉴权不能走 cookie。 | No cookies for auth. |
| `problem-13` | 示意 · `t-tail` | ……它又不知道了。 | …and it doesn't know yet. |
| `problem-14` | 示意 · `t-evidence` | 同一个问题，今天被问了 3 次 · 0 处有记录 | Same question asked 3 times today · 0 places it was written down |
| `problem-15` | `section-note` | 三句话，同一个意思。到了晚上，只有你记得。 | Three sentences, one meaning. By evening, only you remember. |

## 02 · 它是什么

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `what-01` | `eyebrow` | 02 / 它是什么 | 02 / What it is |
| `what-02` | `h2` | 一份档案， ⏎ 不是一段聊天记录。 | A dossier, ⏎ not a chat log. |
| `what-03` | `section-sub` | 聊天记录会沉底。档案不会。 | Chat logs sink. Dossiers don't. |
| `what-04` | `card-title` | Cluster | Cluster |
| `what-05` | `card-desc` | 一个项目一张卡。材料、决定、还没答的问题都在上面。开会前先看它，不用翻三个月的聊天记录。 | One card per project. Material, decisions, open questions — all on it. Read it before the meeting instead of scrolling three months of chat. |
| `what-06` | `mono` | Cluster · 13 份 | Cluster · 13 files |
| `what-07` | `mono` | 3 位成员 | 3 members |
| `what-08` | 示意 · `dev-title` | 「智能床垫」产品线 | “Smart mattress” line |
| `what-09` | `span` | 资料 13 | Files 13 |
| `what-10` | `span` | 概念 4 | Concepts 4 |
| `what-11` | `span` | 提案 7 | Proposals 7 |
| `what-12` | `b` | 访谈记录 07 | Interview 07 |
| `what-13` | `em` | 待核查 | Unverified |
| `what-14` | `b` | 竞品拆解 · SleepPod | Teardown · SleepPod |
| `what-15` | `em` | 已确认 | Confirmed |
| `what-16` | `b` | 定价假设 v3 | Pricing v3 |
| `what-17` | `em` | 待裁决 | Waiting |
| `what-18` | 示意 · `dev-foot` | 问题 5/9 已答 · 7 条待你拍板 | 5/9 questions answered · 7 waiting on you |
| `what-19` | `card-title` | Proposal | Proposal |
| `what-20` | `card-desc` | Tau 会把依据、原文位置、它想改的那一条摆在一起。你不点采用，它就不会变成事实。 | Tau puts the evidence, the exact passage on screen, and the one line it wants to change side by side. Nothing becomes fact until you press Accept. |
| `what-21` | `mono` | Tau 起草 | Tau drafted |
| `what-22` | `mono` | 待确认 | Pending |
| `what-23` | 示意 · `dev-quote` | 「访谈记录 07 里提到，用户在第三晚换回了旧床垫 —— 这条和「承托」维度直接相关。」 | “Interview 07 says the user went back to the old mattress on the third night — that lands straight on ‘support’.” |
| `what-24` | 示意 · `dev-text` | 建议打上标签 「待优先核查」 | Suggest the tag “Check first” |
| `what-25` | `span` | 依据 3 | 3 sources |
| `what-26` | `span` | 访谈记录 07 | Interview 07 |
| `what-27` | `span` | 定价假设 v3 | Pricing v3 |
| `what-28` | 示意 · `dev-btn` | 采用 | Accept |
| `what-29` | 示意 · `dev-btn` | 不用 | Decline |
| `what-30` | 示意 · `dev-time` | 等你拍板 | Waiting on you |
| `what-31` | `card-title` | Passport | Passport |
| `what-32` | `card-desc` | 换工具的时候带走它。三页：你、你的工作、你的世界。导出 md / json / pdf，谁的机器都能打开。 | Take it with you when you switch tools. Three pages: you, your work, your world. Export md / json / pdf — it opens on any machine. |
| `what-33` | `mono` | Context Passport | Context Passport |
| `what-34` | `mono` | v4 | v4 |
| `what-35` | `span` | 你 | You |
| `what-36` | `b` | 背景、偏好、正在做的事 | Background, preferences, current work |
| `what-37` | `span` | 你的工作 | Your work |
| `what-38` | `b` | 5 个项目 · 33 条已确认事实 | 5 projects · 33 confirmed facts |
| `what-39` | `span` | 你的世界 | Your world |
| `what-40` | `b` | 23 份材料 · 每条能追到来源 | 23 sources, each one traceable |
| `what-41` | 示意 · `dev-foot` | 导出 md · json · pdf | Export md · json · pdf |

## 03 · 基础设施

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `infra-01` | `eyebrow` | 03 / 基础设施 | 03 / Infrastructure |
| `infra-02` | `h2` | 先有地基， ⏎ 才有画像。 | A foundation first, ⏎ then a portrait. |
| `infra-03` | `section-sub` | 画像是长在 Context 上的一条推断，不是贴在你身上的标签。 | It grows out of your context. It isn’t a label stuck on you. |
| `infra-04` | `system-path` | Information → Context Foundation → Personal Model → Shared Intelligence | Information → Context Foundation → Personal Model → Shared Intelligence |
| `infra-05` | 示意 · `layer-i` | 03 | 03 |
| `infra-06` | 示意 · `layer-n` | Agent Network | Agent Network |
| `infra-07` | 示意 · `layer-d` | 同一份 Context，几个 Agent 分头读 | One context, several agents, different slices |
| `infra-08` | 示意 · `layer-i` | 02 | 02 |
| `infra-09` | 示意 · `layer-n` | Personal Model | Personal Model |
| `infra-10` | 示意 · `layer-d` | 兴趣、目标、偏好、长期方向 | Interests, goals, preferences, direction |
| `infra-11` | 示意 · `layer-i` | 01 | 01 |
| `infra-12` | 示意 · `layer-n` | Context Foundation | Context Foundation |
| `infra-13` | 示意 · `layer-d` | 采集 · 组织 · 关系 · 检索 · 来源 · 权限 | Ingest · organise · relate · retrieve · cite · authorise |
| `infra-14` | 示意 · `layer-i` | 00 | 00 |
| `infra-15` | 示意 · `layer-n` | Information | Information |
| `infra-16` | 示意 · `layer-d` | 对话 · 文档 · 提交 · 笔记 | Conversations · documents · commits · notes |
| `infra-17` | 示意 · `stack-foot` | 概念示意 · 不是运行数据 | Concept diagram · not live data |
| `infra-18` | `sheet-k` | 03 / AGENT NETWORK | 03 / AGENT NETWORK |
| `infra-19` | `sheet-lead` | 同一份 Context，几个 Agent 分头读，各读各需要的部分。 | One context, several agents, each reading its own slice. |
| `infra-20` | `mono` | 01 | 01 |
| `infra-21` | `p` | 三条接入：MCP、HTTP、宿主插件。 | Three ways in: MCP, HTTP, host plugins. |
| `infra-22` | `mono` | 02 | 02 |
| `infra-23` | `p` | 读是 GET，写只能提提案；谁提的、依据什么，都留下。 | Reads are GET; writes can only be proposals — who proposed it, and on what evidence, stays on record. |
| `infra-24` | `mono` | 03 | 03 |
| `infra-25` | `p` | 换 Agent 不用重讲：它读的是你，不是上一个 Agent 的笔记。 | Switching agents doesn't mean explaining again: it reads you, not the last agent's notes. |
| `infra-26` | `sheet-k` | 02 / PERSONAL MODEL | 02 / PERSONAL MODEL |
| `infra-27` | `sheet-lead` | 有了结构，才敢说「你可能在意这个」。 | With structure in place, it can say “you probably care about this”. |
| `infra-28` | `mono` | 01 | 01 |
| `infra-29` | `p` | 四个问题：目标、正在做的事、偏好、不想要的边界。 | Four questions: goals, what you're doing, preferences, the boundaries you don't want crossed. |
| `infra-30` | `mono` | 02 | 02 |
| `infra-31` | `p` | 每条推断挂着依据：点开就是原文位置，不是凭空的印象。 | Every inference carries its evidence; open it and you land on the passage. |
| `infra-32` | `mono` | 03 | 03 |
| `infra-33` | `p` | 你可以改，也可以驳回；用到它的地方跟着变。 | You can edit an inference or reject it — whatever depends on it follows. |
| `infra-34` | `mono` | 04 | 04 |
| `infra-35` | `p` | 它一直在长，不是一个填完就不再动的档案。 | It keeps growing. It is not a form you fill once. |
| `infra-36` | `sheet-k` | 01 / CONTEXT FOUNDATION | 01 / CONTEXT FOUNDATION |
| `infra-37` | `sheet-lead` | 把进来的一堆东西，变成能查、能追、能授权的结构。 | Turns the pile into something you can query, trace and authorise. |
| `infra-38` | `mono` | 01 | 01 |
| `infra-39` | `p` | 归块：同一件事的材料、决定、还没答的问题，落进一个 Cluster。 | Grouping: material, decisions and open questions for one thing land in one Cluster. |
| `infra-40` | `mono` | 02 | 02 |
| `infra-41` | `p` | 关系：材料之间有边，标签有四组，问题有上下层。 | Relations: material has edges, tags come in groups, questions have levels. |
| `infra-42` | `mono` | 03 | 03 |
| `infra-43` | `p` | 来源：每条都能回到原文位置；查不到出处的，不写成结论。 | Sources: every item traces back to its passage; nothing without a source becomes a conclusion. |
| `infra-44` | `mono` | 04 | 04 |
| `infra-45` | `p` | 权限：写入先落成提案，你点头才算事实；每个 Agent 用自己的 token 读。 | Authorisation: writes land as proposals first; each agent reads with its own token. |
| `infra-46` | `sheet-k` | 00 / INFORMATION | 00 / INFORMATION |
| `infra-47` | `sheet-lead` | 你说过的话、写下的文件、提交的代码，先进到这里。 | What you said, wrote and committed lands here. |
| `infra-48` | `mono` | 01 | 01 |
| `infra-49` | `p` | 三条通道：编辑器插件、命令行、HTTP 批量。 | Three ways in: the editor plugin, the CLI, HTTP batch. |
| `infra-50` | `mono` | 02 | 02 |
| `infra-51` | `p` | 每条都留位置：哪个文件、哪次对话、哪一行。 | Every item keeps its place: which file, which conversation, which line. |
| `infra-52` | `mono` | 03 | 03 |
| `infra-53` | `p` | 同一个来源重复推送，只存一次。 | Push the same source twice and it is stored once. |

## 04 · 怎么运转

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `how-01` | `eyebrow` | 04 / 怎么运转 | 04 / How it works |
| `how-02` | `h2` | 它不替你决定。 ⏎ 它把决定摆到你面前。 | It doesn't decide for you. It puts the decision in front of you. |
| `how-03` | `section-sub` | 一次只读你圈住的那几份。多一份都不读。 | It reads only the few files you circled. Not one more. |
| `how-04` | `mono` | 01 | 01 |
| `how-05` | `p` | 圈定这次要读的材料 | Circle the material for this run |
| `how-06` | `mono` | 02 | 02 |
| `how-07` | `p` | 交叉比对，起草一份提案 | Cross-check it, draft a proposal |
| `how-08` | `mono` | 03 | 03 |
| `how-09` | `p` | 等你拍板，拍完才写进事实 | Wait for your call — then it becomes fact |
| `how-10` | 示意 · `win-title` | Tau · 「智能床垫」产品线 | Tau · “Smart mattress” line |
| `how-11` | `img alt` | 对话里，Tau 起草了一份提案，等你拍板 | In chat, Tau has drafted a proposal and is waiting for your call |
| `how-12` | 示意 · `verdict-line` | 给「访谈记录 07」打上标签「待优先核查」 | Tag “Interview 07” with “Check first” |
| `how-13` | `btn` | 采用 | Accept |
| `how-14` | `btn` | 不用 | Decline |
| `how-15` | 示意 · `verdict-result` | 等你拍板 | Waiting on you |

## 05 · 工作台

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `where-01` | `eyebrow` | 05 / 你在哪工作 | 05 / Where you work |
| `where-02` | `h2` | 四个数， ⏎ 每天看一眼。 | Four numbers, ⏎ once a day. |
| `where-03` | `section-sub` | 这些数来自你自己的库，不是行业均值。 | They come from your own library, not an industry average. |
| `where-04` | 示意 · `kpi-n` | 10 | 10 |
| `where-05` | 示意 · `kpi-l` | 等你拍板 | Waiting on you |
| `where-06` | 示意 · `kpi-f` | 确认后才生效 | Takes effect once you accept |
| `where-07` | 示意 · `kpi-n` | 5 | 5 |
| `where-08` | 示意 · `kpi-l` | 推进中 Cluster | Clusters in motion |
| `where-09` | 示意 · `kpi-f` | 7/9 问题已答 | 7/9 questions answered |
| `where-10` | 示意 · `kpi-n` | 33 | 33 |
| `where-11` | 示意 · `kpi-l` | 已沉淀事实与资产 | Facts and assets |
| `where-12` | 示意 · `kpi-f` | 含云图 1 · 草稿 3 | 1 map · 3 drafts |
| `where-13` | 示意 · `kpi-n` | +24 | +24 |
| `where-14` | 示意 · `kpi-l` | 近 24h 新增 | New in 24h |
| `where-15` | 示意 · `kpi-f` | 在线 2/3 来源 | 2/3 sources online |
| `where-16` | `mono` | clusters | clusters |
| `where-17` | `img alt` | Cluster 库：四张染色卡片 | Cluster library: four tinted cards |
| `where-18` | 示意 · `shot-cap` | CLUSTERS | CLUSTERS |
| `where-19` | `mono` | overview | overview |
| `where-20` | `img alt` | 工作台总览：四个数与三张分析卡 | Workspace overview: four numbers and three analysis cards |
| `where-21` | 示意 · `shot-cap` | OVERVIEW | OVERVIEW |
| `where-22` | `mono` | chat | chat |
| `where-23` | `img alt` | 对话与提案：三步计划与提案卡 | Chat and proposal: a three-step plan and a proposal card |
| `where-24` | 示意 · `shot-cap` | CHAT | CHAT |

## 06 · 谁能用

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `who-01` | `eyebrow` | 06 / 谁能用 | 06 / Who can use it |
| `who-02` | `h2` | 谁接进来都行， ⏎ 读的是同一份。 | Anyone can connect. ⏎ They all read the same copy. |
| `who-03` | `section-sub` | 写一次配置，重启一次宿主，它就知道你是谁。 | Write the config once, restart the host once, and it knows who you are. |
| `who-04` | `card-title` | MCP | MCP |
| `who-05` | `card-desc` | 写进 mcp.json，重启宿主就能用。11 个工具：读随便读，写只落成提案。 | Drop it into mcp.json and restart the host. 11 tools: read freely, write only as a proposal. |
| `who-06` | `mono` | mcp.json | mcp.json |
| `who-07` | 示意 · `paper-key` | "gsc" | "gsc" |
| `who-08` | 示意 · `paper-key` | "command" | "command" |
| `who-09` | 示意 · `paper-val` | "npx" | "npx" |
| `who-10` | 示意 · `paper-line` | gsc init codex | gsc init codex |
| `who-11` | 示意 · `paper-val` | --host | --host |
| `who-12` | 示意 · `paper-line` | 11 tools registered | 11 tools registered |
| `who-13` | 示意 · `paper-line` | write mode: proposal only | write mode: proposal only |
| `who-14` | `card-title` | HTTP | HTTP |
| `who-15` | `card-desc` | 任何语言都能接。读是 GET，写是一个等你确认的提案。 | Any language can call it. A read is a GET; a write is a proposal waiting for you. |
| `who-16` | `mono` | api.md | api.md |
| `who-17` | 示意 · `paper-line` | /api/v1/items | /api/v1/items |
| `who-18` | 示意 · `paper-method` | GET | GET |
| `who-19` | 示意 · `paper-line` | /api/v1/clusters | /api/v1/clusters |
| `who-20` | 示意 · `paper-method` | GET | GET |
| `who-21` | 示意 · `paper-line` | /api/v1/proposals | /api/v1/proposals |
| `who-22` | 示意 · `paper-method` | POST | POST |
| `who-23` | 示意 · `paper-line` | 61 items · 5 clusters | 61 items · 5 clusters |
| `who-24` | 示意 · `paper-dim` | 200 | 200 |
| `who-25` | 示意 · `paper-dim` | 401 | 401 |
| `who-26` | 示意 · `paper-val` | token required | token required |
| `who-27` | `card-title` | 宿主插件 | Host plugins |
| `who-28` | `card-desc` | Codex、opencode、WorkBuddy、Claude Code：收尾推一条，开工先读回。 | Codex, opencode, WorkBuddy, Claude Code: push a line at wrap-up, read it back at kickoff. |
| `who-29` | `mono` | sync.sh | sync.sh |
| `who-30` | 示意 · `paper-dim` | # 收尾 | # wrap-up |
| `who-31` | 示意 · `paper-line` | gsc sync-context clu_7f3 | gsc sync-context clu_7f3 |
| `who-32` | 示意 · `paper-val` | --cluster | --cluster |
| `who-33` | 示意 · `paper-dim` | # 开工 | # kickoff |
| `who-34` | 示意 · `paper-line` | 已推送 3 条 · 12:04 | Pushed 3 items · 12:04 |
| `who-35` | 示意 · `paper-line` | 下次开工自动读回 | Read back at the next start |

## 07 · 带走

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `close-01` | `eyebrow` | 07 / 带走 | 07 / Take it with you |
| `close-02` | `closing-title` | 你的人和世界， ⏎ 只描述一次。 | You and your world, ⏎ described once. |
| `close-03` | `section-sub` | 换 Agent 的那天，你不用从头讲。 | The day you switch agents, you don't start over. |
| `close-04` | `mono` | CONTEXT PASSPORT | CONTEXT PASSPORT |
| `close-05` | `mono` | 2026-12-07 | 2026-12-07 |
| `close-06` | `span` | 你 | You |
| `close-07` | `b` | 背景、偏好、在做什么 | Background, preferences, current work |
| `close-08` | `span` | 你的工作 | Your work |
| `close-09` | `b` | 5 个项目 · 33 条已确认事实 | 5 projects · 33 confirmed facts |
| `close-10` | `span` | 你的世界 | Your world |
| `close-11` | `b` | 23 份材料 · 每条都能追到来源 | 23 sources, each one traceable |
| `close-12` | `btn` | 导出这一份 | Export this one |
| `close-13` | `mono` | 一个文件，不是一个账号 | A file, not an account |

## 页脚

| 编号 | 位置 | 中文 | English |
|---|---|---|---|
| `footer-01` | `img alt` | GSC | GSC |
| `footer-02` | `mono` | Global Shared Context | Global Shared Context |
| `footer-03` | `a` | 问题 | Problem |
| `footer-04` | `a` | 基础设施 | Infrastructure |
| `footer-05` | `a` | 怎么运转 | How it works |
| `footer-06` | `a` | 工作台 | Workspace |
| `footer-07` | `a` | 谁能用 | Who |
| `footer-08` | `footer-meta` | © 2026 GSC | © 2026 GSC |

## 待团队确认

1. **工作台四个数是示例值**（`where-04`…`where-15`）。页面只在副标写了「来自你自己的库」，没有「示例」字样。要不要在数字旁标「示例」？
2. **Passport 日期写死** 为 `2026-12-07`（`close-05`）。改成动态日期，还是去掉？
3. **英文页的截屏仍是中文界面**（`top-07`、`where-17`、`where-20`、`where-23`、`how-10`）。等英文构建出来再换图，这一版先沿用。

---
共 224 条 × 2 语言。抽取方式：CDP 读取渲染后 DOM，与页面实际显示一致。