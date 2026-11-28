# COST_SAVING_PLAN.md — 省钱大法：定时 pipeline 与 LLM 调用

Status: `PROPOSED` — 2026-11-28。事实基于当前代码与三家官方价格表（见 PRICING_PLAN v3）。
目标：在飞轮之前把可变成本压到「3 个 Pro 就能覆盖」以下，且不牺牲产品承诺。

## 0. 先修的一个大头（已落地）

**问题**：`processSnapshot()` 每导入一篇文章就调用一次 `runDetection(db)`（无 config、无 incremental）。
`runDetection` 默认 `llmIds=null` → **全库扫描 + 发现型 LLM 调用**。批量导入 N 篇 =
N 次全库检测，接近 O(N²)；N=100 时就是 100 次多余的发现调用。

**修复**：改用已有的 `maybeDetectOnIngest(db, config, [item.id])`——只处理本次新增条目，
且支持 `GSC_DETECT_ON_INGEST=0` 一键关闭。风险：ingest batch 路径在 `hIngestBatch` 末尾
还会再调一次（增量、幂等，重复成本很低）；P2 用 `skipDetection` 参数去掉重复。

## 1. 剩余省钱清单（按收益排序）

| # | 措施 | 现状 | 改法 | 预期收益 |
|---|---|---|---|---|
| 1 | 检测批量化 | 每篇一次增量检测 | 一次 tick 收集全部 newIds → 一次 `maybeDetectOnIngest` | 批导入时 LLM 调用从 N 次降到 1 次 |
| 2 | 命名只吃前几段 | `MAX_SEGMENTS=20`，每段截断 2000 字 → 单次最多 ~40k 字符输入 | 语义名/分类只需前 5–8 段（D-043 口径），rationale 已有 3 段上限 | 命名调用输入 token 降 ~60–75% |
| 3 | 缓存前缀 | system prompt + tag definitions 每次重发 | 放 prompt cache 前缀：MiMo 命中价约为未命中 **1%**（¥0.02 vs ¥1/M）；DeepSeek 命中约 2% | 重复系统提示部分近乎免费 |
| 4 | 闲时/批量推理 | 全部实时调用 | MiMo Batch API 半价、GLM Batch 五折；DeepSeek 峰时价是闲时 **2 倍**（周一至周五 01–04/06–10 UTC） | 离线任务成本降 50%，避开峰时再降 50% |
| 5 |  Proposal 背压 | pending 无限增长 | pending 总数 >200 时暂停自动生成（保留人工触发） | 防止「生成没人看的提案」烧钱 |
| 6 | 未变更跳过 | `processSnapshot` 无条件 createItem + LLM | 对比 snapshot hash，内容未变只更新元数据 | 定时重扫零 LLM 成本 |
| 7 | 轮询节奏 | capture 3s、schedule 60s | capture 15s（或 webhook 事件驱动）；schedule 5min | Railway CPU 占用下降；无延迟承诺时可做 |
| 8 | 预算可观测 | 没有 per-task 成本记录 | 每任务记 AC（价格表 × usage）到 `usage_daily`，日报按任务类型 | 否则不知道钱烧在哪，调价只能拍脑袋 |
| 9 | 旗舰模型默认关 | 可选 GLM-5.3 / DeepSeek Pro | 常规任务强制 Flash 档，旗舰需显式选择 | GLM 旗舰输出 ¥28/M 是 Flash 的 10 倍 |

## 2. 三种定时的分工（别让它们互相重复）

| 定时器 | 当前节奏 | 职责 | 省钱改法 |
|---|---|---|---|
| capture worker | 3s | 排空 capture_tasks 队列 | 15s + 空队列退避；队列有任务时才跑 LLM |
| sync scheduler | 每日 | source.frequency=daily 的同步 | 已有 24h 门槛 ✓；新增「内容 hash 未变跳过」 |
| LOCAL_SIM schedules | 60s | 文件夹扫描 / 网页抓取 | 5min；抓取前后做 hash 去重 |
| detection hook | 随导入 | 关联/元数据提案 | 只在**批次结束**跑一次，incremental 只含新增 id |

## 3. 实施顺序

1. **已做**：`processSnapshot` 的 per-doc 全库检测 → 增量钩子。
2. **P0（本批）**：#1 检测批量化 + #5 提案背压 + #8 AC 记账——三者都落在 pipeline/scheduler，改动小。
3. **P1**：#2 段数降到 8、#3 prompt cache 前缀、#9 Flash 默认。
4. **P2**：#4 闲时/批量调度（MiMo Batch、DeepSeek 峰谷）、#6 hash 去重、#7 轮询降频。
5. 每步上线后看 `usage_daily` 的 AC/任务变化，不凭感觉。

## 4. 不做

不引入 Redis/队列微服务（MVP 红线）· 不为了省钱牺牲「机器只提案」红线 ·
不在没有 hash 去重前盲目降轮询（会漏采）· 不把峰谷调度做成用户visible的复杂度（内部处理）。

## 5. 验收

- 固定 100 篇样本导入：检测 LLM 调用次数从 ~100 降到 1–2；AC 下降有账单对照。
- `GSC_DETECT_ON_INGEST=0` 时零检测调用。
- 连续两次相同文件夹扫描：第二次零 LLM 调用。
- 日报能按任务类型给出 AC 与供应商分项。
