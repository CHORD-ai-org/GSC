# AGENT_MEMORY_HOOK_PLAN.md — 记忆钩子 v1：无感沉淀 + 开场恢复

Status: `EXECUTED` — 2026-11-29「可以，开始执行」（三待决策取默认：每 turn 幂等 / recap 只含 hook 沉淀 / AGENTS.md 自动追加）。批次 A/B/C 完成（cc3efb0…），实测全链：偏好句 → ingest/batch 沉淀 → recap 命中 → session-start hook 注入文本输出。依据：创始人头脑风暴选定方向「记忆钩子 v1」
（开场自动恢复 #5 + 无感沉淀 #6 合并）。配套：G2 capture 三端集成、`integrations/codex/notify-dispatcher.mjs`。

## 0. 现状（审计钉住）

| 侧 | 现状 | 缺口 |
|---|---|---|
| 沉淀 | codex notify → dispatcher → `gsc-push.mjs` → `POST /api/ingest/batch`（真 ingest 管线，切块/归块提案） | 推的是 **rollout 全文**，无「什么值得存」过滤——噪音淹没信号 |
| 恢复 | 无 | 新会话开场不注入任何「上次做到哪」；agent 也不知道该主动 `gsc_search` |

价值场面（目标）：用户对 Codex 说「我们用 pnpm 不用 npm」→ 会话结束自动沉淀 → **下一次**新会话，agent 开场就知道这条偏好——用户全程没说过「记住」二字。

## 1. 原则

- **钩子永不破坏宿主**：dispatcher 已是 best-effort 链，所有新逻辑保持 swallow-on-error。
- **沉淀走管线不直写**：过滤后的内容仍走 `ingest/batch`（切块/归块提案），不是绕过提案制的直写库。
- **按客户端能力分档恢复**（G3 矩阵）：能注入的自动注入；不能注入的用 rules 片段教 agent 开场自查。codex 的模型上下文注入是 ✗，不强求。

## 2. 批次计划

| 批次 | 内容 | 出口条件 |
|---|---|---|
| A 无感沉淀 v1 | `gsc-push.mjs` 加 worth-saving 启发式过滤（规则版，无 LLM 依赖）；只推有信号的内容 | 真实 codex 会话说一句偏好 → turn 结束 → GSC 出现含该偏好的条目；寒暄/纯代码不产生条目 |
| B 开场恢复 v1 | 新 `GET /api/memory/recap`（最近沉淀摘要）+ Claude Code SessionStart hook 注入 + codex/opencode rules 片段生成 | Claude Code 新会话开场自动带「上次做到哪」；codex 靠 rules 提示开场自查成功找到偏好 |
| C 验收 + 守门 | 全链实拍（沉淀→恢复）+ 守门测试 | 60 秒演示场面跑通：纠正 → 新会话自动遵守；钩子失败不影响宿主 |

### 批次 A — 无感沉淀 v1（worth-saving 过滤）

- **信号规则（规则版，零 LLM 依赖）**，命中任一才推送：
  - 纠正/偏好：`不用|别|改用|换成|instead|prefer|实际上|以后都`
  - 决定/拍板：`决定|定下来|就用|go with|approach|方案定为`
  - 关键产出：本轮出现过文件路径 + 动作词（`修|加|改|删|fix|add|refactor`）
- **降噪**：纯代码块 >80%、重复上轮内容、纯寒暄 → 不推。
- **去重**：`source_label: hook:<client>:<thread/turn-id>`，同轮重推幂等。
- **接线点**：只改 `integrations/gsc-push.mjs`（提取逻辑后加过滤层）；dispatcher 不动。
- **测试**：fixtures 三类输入（偏好句/纯代码/寒暄）→ 前两类推、第三类不推。

### 批次 B — 开场恢复 v1

- **新端点 `GET /api/memory/recap`**：最近 24h 的 hook 沉淀条目（标题 + 前 200 字）+ 未决提案数 + 最近工作文件路径。认证同现有。
- **Claude Code**：新 `integrations/claude-code/session-start.mjs`（SessionStart hook，官方能力）→ 调 recap → stdout 注入上下文；README 写一行安装配置。
- **opencode**：现有插件加载器加 session 事件处理（能力按 G3 矩阵；若插件不可注入则降级为 rules 文件生成）。
- **codex**：rules 片段（`~/.codex/AGENTS.md` 追加段）：「会话开始时先调 gsc_search 查最近上下文」——agent 主动查，绕开注入限制。
- **gsc-connect 顺手做**：向导检测三个客户端配置并写入 hook/rules/片段（这是头脑风暴 #1 的一半，先做恢复侧相关的安装自动化）。

### 批次 C — 验收 + 守门

- 真实 codex 会话走全链：偏好 → 沉淀 → 新会话 rules 引导下 agent `gsc_search` 命中。
- Claude Code SessionStart 注入实拍（截图入 `ui-prototype/shots/`）。
- 守门：dispatcher 失败不破坏 codex（已有模式延续）；recap 无数据时返回明确空态；过滤规则单元测试（三类 fixture）。

## 3. 具体例子（修完后的完整一天）

1. 早上：用户对 Codex 说「支付这块改成 Stripe 风格的 webhook 幂等」→ 干活 → 会话结束。
2. notify 触发 → 过滤器命中「改成」+ 文件路径 → 只推这一段摘要 → GSC 条目「codex turn：webhook 幂等改造」+ 归块提案。
3. 下午：用户新开一个 Claude Code 会话 → SessionStart 自动注入「最近：支付 webhook 幂等改造（今天）+ 3 条未决提案」→ 用户第一句话还没说，agent 已经知道上下文。
4. 用户全程零操作。「记住/恢复」这两个动作从用户词汇表里消失了。

## 4. 需要改变什么

- **改**：`integrations/gsc-push.mjs`（过滤层）、新 `integrations/claude-code/session-start.mjs`、新 `GET /api/memory/recap`（router + 一个小 repo 函数）、`gsc-connect` 安装向导（新脚本）、rules 片段模板。
- **不动**：MCP 工具集（gsc_search/gsc_propose 已够）、ingest 管线、提案制、dispatcher 链式结构。
- **风险**：rollout JSONL 格式不稳定（现有代码已 best-effort 标注）——过滤规则对格式变化要宽容（解析失败 = 不推，不炸）。

## 5. 待决策（P0）

1. **沉淀粒度**：每 turn 推一次（实时但碎）vs 会话结束推（完整但延迟）——建议每 turn + 去重，turn-id 已可得。
2. **recap 范围**：只含 hook 沉淀，还是把 capture/import 的条目也算进「最近工作」——建议先只含 hook 沉淀（信号纯）。
3. **codex rules 片段写入方式**：自动追加 `~/.codex/AGENTS.md`（要检测已有内容防重复）还是只打印让用户手贴——建议 gsc-connect 自动追加 + 幂等标记。
