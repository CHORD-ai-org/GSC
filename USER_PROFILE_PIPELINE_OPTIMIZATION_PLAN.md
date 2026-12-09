# USER_PROFILE_PIPELINE_OPTIMIZATION_PLAN.md — 用户画像管线 优化/重构计划

Status: `DONE` — 2026-12-09（P0–P3 已落地，见 `DECISION_LOG.md` D-157）。承接：`USER_PROFILE_INIT_PLAN.md`（`DECIDED`，U1 已执行）· `GOALS_2026-11-23.md` G8 · `DECISION_LOG.md` D-155。
触发：用真实日记走通「入料 → 提案 → 接受 → `/api/profile` 出值」后，**值质量偏粗**（7 条全是「旅行日记/日常随笔/工作与生活/工作与项目」这类文档标签），且暴露出输入预算、owner 作用域、证据回指、重跑去重等问题。

---

## 0. 一句话结论

管线**通了但只见了 200 字**：模型每次只看每条材料的**前 200 字符**（`server/agent/profile-init.ts:75` 的 `slice(0, 200)`），且不按 owner 取材、不带证据回指、不记忆已接受值。**先修这四个“看不见/拿不准/记不住”的问题，再把值升级为“特征级 + 可回指 + 可校准”，最后做保鲜与度量。**

---

## 1. 现状与证据（代码事实 + 实测）

| # | 事实 | 证据 |
|---|---|---|
| F1 | 每条材料只截 **200 字符**喂模型 | `server/agent/profile-init.ts:75`（`content_text … .slice(0, 200)`）；而日记条目 0.6k–40k 字符 |
| F2 | 只取前 **12 条**材料，且 `listItems(db)` **不按 owner 过滤** | `profile-init.ts:68-75`（`listItems` 全库；`sources.slice(0, 12)`） |
| F3 | 只允许 **1 个定义**（`tag_user_profile`），设计里「用户画像/个人经历两组」被收敛掉了 | `profile-init.ts:66`（E4 注释） |
| F4 | 值**无证据回指**：只有一句 `rationale = 'profile-init · why'` | `profile-init.ts:89` |
| F5 | 去重只看 **pending**，不记得**已接受**的值 → 重跑会重复提 | `profile-init.ts:79-83`（pending key 集合） |
| F6 | 值的 owner 由**条目 owner** 决定（`usr_local`），与「画像归属用户」可能不一致 | 实测：新用户建条目 → 值落 `usr_local`，按新用户 id 查为空 |
| F7 | 实测值偏「文档标签」而非特征 | D-155：7 个 accepted 值 = 旅行日记×3 · 日常随笔×2 · 工作与生活 · 工作与项目 |
| F8 | 无覆盖/边界/新鲜度输出；无 init 延迟/成本度量 | `GET /api/profile` 仅 `[{value, scope}]`（`server/router.ts:2518-2529`） |
| F9 | 拒绝无记忆（被 reject 的会在下次重来），与「禁止再犯」设计不符 | 设计见 `USER_PROFILE_INIT_PLAN.md §2.3`；实现未做 |

---

## 2. 问题清单（按优先级）

| # | 问题 | 影响 | 归到 |
|---|---|---|---|
| P1 | 输入预算过小（200 字/条、12 条上限） | 模型看不到材料全貌 → 值只能贴标签 | P0 |
| P2 | 取材/落值不按 owner 作用域 | 隐私边界含糊；查值对不上人 | P0 |
| P3 | 已接受值不参与去重 | 重跑提案重复、accept 冗余 | P0 |
| P4 | 无证据回指 | 无法“点开看原句”，不可审计 | P1 |
| P5 | 值不含维度/置信度（特征级） | 画像不可用于个性化输出 | P1 |
| P6 | 校准只是提案列表（无“为什么问/跳过/逐条”） | 校准体验重，接受率低 | P2 |
| P7 | 无覆盖/边界/新鲜度 | 外部 agent 无法知道“画像缺什么” | P2 |
| P8 | 无保鲜/漂移/拒绝记忆 | 画像会腐烂、老错重犯 | P3 |
| P9 | 无 init 度量（延迟/成本/质量） | 无法回归与优化 | P3 |

---

## 3. 目标与非目标

**目标（v1，本计划范围）**：把「初始画像」从“文档标签集合”升级为**特征级、带证据、可校准、可回归**的画像：
- 值 = `{维度, 陈述 ≤24字, 证据(item+引文+锚点), 置信度, 来源(user|inferred)}`；
- `GET /api/profile` 返回 `values + coverage{dimensions:{strong,thin,absent}} + freshness`；
- 重跑 merge-aware：已接受不动、只补缺口；拒绝有记忆；
- 度量：trait-ness（人评）、证据覆盖、重复率、接受率、init P95/成本。

**非目标**：向量/embedding 画像聚类、自动接受、云多用户画像共享、全流程脱敏、跨设备同步。

---

## 4. 目标架构（四层，沿用既有对象）

```
取材 Scope ──► 候选 Candidate ──► 校准 Calibrate ──► 投影 Project
owner 作用域     维度化特征候选        提案制逐条裁决      /api/profile(+boundary)
owner_id=user    证据片段(多窗口)      reject→记忆         coverage/freshness
                 trait+confidence      merge-aware         证据回指
```

**数据落点（显式列，不用 JSONB 记录系统）**：
- 值仍走 `meta_tag`（`tag_user_profile` + 维度作 tag 参数）——P0/P1 不新表；
- 若 P1 需要结构化 `confidence/evidence` 列，则新增 `profile_facts`（显式列：`id, owner_id, dimension, statement, confidence, source, evidence_item_id, evidence_quote, created_at, superseded_by`），并保留 `/api/profile` 签名不变（内部改读源）。
- 拒绝记忆：`profile_rejections`（`id, owner_id, dimension, statement_hash, reason, created_at`）或在 `events` 上查询（OPEN O5）。

---

## 5. 分期

### P0 · 看得见、拿得准、记得住（1–2 天，低风险）
1. **输入预算窗口化**：每条材料取「标题 + 首段 + 关键词命中段」共 ≤6 窗口、每窗 ≤1200 字（总预算 ≤8k 字/条 × 最多 8 条）；替换 `slice(0,200)`。
2. **owner 作用域**：`buildInitialProfile` 增 `ownerId`，取材只取该 owner 的材料；**值的 owner 显式设为画像用户**（不再随条目 owner）。
3. **去重扩展**：pending ∪ accepted（同 `definition+owner+value`）都排除；重跑不重复提。
4. **度量埋点**：report 增 `scanned_items / windows / tokens / ms`，记入 `task_events`/`events`（只记数字，不记正文）。
**出口**：对同一批日记重跑 → 0 重复提案；→ 采样 5 条材料的输入窗口 ≥6 → 值不再是纯标签。

### P1 · 特征级 + 证据回指（本周）
5. **维度化候选**：预置 5 维（工作方式 / 偏好 / 边界 / 动机 / 领域），每维 ≤3 值；提示词要求「陈述句 ≤24 字 + 证据引文 ≤120 字 + confidence(high/med/low)」。
6. **证据绑定**：候选必须带 `evidence_item_id + quote`（validator 校验 quote 是原文子串）；`/api/profile` 每值带 `evidence{title,quote,anchor?}`。
7. **跨材料归并**：同义值合并（词面 + 维度内相似），来源保留多条证据。
**出口**：日记集 → ≥10 条特征级值，100% 带可回指证据；`/api/profile` 每条可点开原句。

### P2 · 校准与边界（下周）
8. **校准 UX**：一次一问（问题 + “为什么问” + 证据预览 + 跳过）；批量/单条两态；裁决留痕。
9. **覆盖/边界**：`coverage{dimensions:{strong,thin,absent}}` + `freshness{last_evidence_at, stale}`，对齐 G6 的 `four_asks+boundary` 读法。
10. **merge-aware 重跑**：accepted 不动、只补 absent/thin；被 reject 的进记忆，重跑不再提同一句。
**出口**：拒绝一条 → 重跑不再出现；`/api/profile` 带 coverage，外部 agent 能知道“画像缺什么”。

### P3 · 保鲜与度量（两周+）
11. **漂移/保鲜**：新证据与已接受值冲突 → “画像更新提案”（不自动改）；陈旧值 `stale` 标记；可选定期 refresh（默认关）。
12. **画像基准（D10）**：并入 `bench/`：trait-ness（人评 1–5）、证据覆盖、重复率、拒绝复发率、init P95/成本；`bench:compare` 回归门。
**出口**：漂移能出更新提案；D10 进 scorecard 并可对比。

---

## 6. 度量（v1 通过线提案）

| 指标 | 目标 |
|---|---|
| trait-ness（人评 1–5 均值） | ≥4.0 |
| 证据覆盖（值带可回指证据占比） | ≥90% |
| 重复率（同 owner+定义+值） | ≤5% |
| 拒绝复发率 | 0 |
| init P95（含 LLM） | ≤8s |
| init 成本 | 记录 token/调用数（不设死线） |

---

## 7. 任务卡（P0 最小件，AGENTS.md §3 七项）

1. **Purpose** — 让模型“看得见材料、认得清归属、记得住已接受”，把画像从标签升级到特征的第一步。
2. **Scope** — `profile-init.ts` 输入窗口化 + owner 作用域 + 去重扩展 + 度量埋点；不改 DB schema。
3. **Interacts with** — `server/agent/profile-init.ts` · `server/agent/proposer.ts(suggestMetaTags 提示词)` · `server/repo/items.ts`（owner 过滤查询）· `server/router.ts`（`/api/profile/init` 传 owner）。
4. **Does not own** — 维度词表/结构化 facts 表（P1）· 校准 UX（P2）· 漂移（P3）· 向量检索。
5. **User flow** — 屏 1 连接源 → 屏 2 合成：取材按 owner、多窗口读材料 → 产特征候选提案 → 校准逐条裁决 → `/api/profile` 出值（带证据）。
6. **Minimum implementation** — 一个新函数 `collectProfileWindows(items)`（多窗口 ≤8k）+ owner 过滤查询 + pending∪accepted 去重 + report 计数。
7. **Test method** — vitest：窗口化（5 条材料各 ≥6 窗、总预算上限）、owner 过滤（他人材料不进）、重跑 0 重复、report 计数正确；集成：日记重跑对比 D-155 的 7 值（重复=0）。

---

## 8. 开放问题（`OPEN`，实现前拍板）

| # | 问题 | 选项 | 建议默认 |
|---|---|---|---|
| O1 | 值载体 | 复用 tag 参数 / 新 `profile_facts` 表 | P0 复用；P1 视 evidence/confidence 需要再建表 |
| O2 | 维度词表 | 固定 5 维 / 可扩展 | 固定 5 维起步 |
| O3 | 输入预算策略 | 多窗口 N×1200 / outline 节点（G4） | 先多窗口，接 outline 后置 |
| O4 | 证据落点 | `profile_facts.evidence_*` / events detail | P1 建显式列（可查询、可回指） |
| O5 | 拒绝记忆载体 | 独立表 / events 查询 | 独立表（查询快、语义清） |
| O6 | 定期 refresh | 默认开 / 关 | 默认关（与 check-in 同口径） |

---

## 9. 不做（本批）

向量/embedding 画像聚类 · 自动接受画像值 · 云端多用户画像共享 · 全流程脱敏 · 画像即时影响所有输出（先 profile API 可读，再谈个性化注入）。

---

## 10. 受影响文档（实施时同步）

`USER_PROFILE_INIT_PLAN.md`（补「优化重构」段并指向本计划）· `GOALS_2026-11-23.md` G8 行 · `IMPLEMENTATION_STATUS.md` · `DECISION_LOG.md`（每期一条）· `KNOWN_ISSUES.md`（画像值质量项）· `DOCS_MAP.md` · `THINKING.md`。


---

## 11. 手递手报告（AGENTS.md §6）

### Completed
- 出稿用户画像管线优化/重构计划：现状证据 F1–F9、问题 P1–P9、四层目标架构、P0–P3 分期、度量 v1、P0 任务卡、O1–O6 开放问题。

### Modified Files
- `USER_PROFILE_PIPELINE_OPTIMIZATION_PLAN.md`（新增）· `DECISION_LOG.md`(D-156) · `DOCS_MAP.md` · `IMPLEMENTATION_STATUS.md` · `THINKING.md` · `GOALS_2026-11-23.md`

### Design Decisions
- 先修「看不见/拿不准/记不住」（P0，不建表），再上特征级+证据（P1），再做校准与边界（P2）与保鲜度量（P3）。

### Assumptions
- 值可继续以 `tag_user_profile` 承载到 P0；结构化 evidence/confidence 到 P1 再决定是否建 `profile_facts`。

### Known Issues
- 本计划为 `PROPOSED`，未实现；D-155 的 7 个值仍偏标签；owner/证据/去重问题仍在。

### Next Steps
- 确认 O1–O6（至少 O1/O3/O5）→ 开 P0 最小件。

### Verification
- 计划为文档改动；证据引用均指向现网代码行与 D-155 实测；未运行测试。

---

## 12. 执行结果（D-157, `DONE`）

### Completed
- P0: owner 作用域 + 窗口化输入（≤4×1200 字/条，`slice(0,200)` 移除）+ pending∪accepted∪rejected 去重 + 度量埋点。
- P1: 5 维特征级候选 + 逐字证据校验 + 词面归并（Jaccard≥0.6，每维 ≤3）+ `profile_facts` 落库（迁移 0044）+ `/api/profile` 读事实。
- P2: `coverage{strong,thin,absent}` + `freshness{last_evidence_at,stale}`；`/api/profile/init` 传 `ownerId=viewerId`。
- P3: 漂移 `supersedes` 更新提案；基准 D10（8 项）。

### Verification
- `npx tsc --noEmit` 通过。
- `server/profile_init.test.ts` 6/6；`bench:mock` 总 100（D10 100）。
- 真 LLM 应用库：11 条特征级事实、覆盖 5 维、逐字证据、重跑 0 重复提案。
- 全量 vitest：497 passed / 1 failed / 1 skipped；唯一失败为既有 `authz_matrix_generated.test.ts` C7-3（outline 404，KNOWN_ISSUES）。

### Known Issues
- 校准 UX（P2.8）未做界面；归并仅留单条证据；supersede 依赖模型显式信号；refresh 默认关（仅标记）。

---

## 13. Next Steps 执行结果（D-159/D-160/D-161, `DONE`）

### Completed
- **D-159 多证据回指**：`profile_fact_evidence`（迁移 0045）；归并累积证据；`/api/profile` 出 `evidence[]`。
- **D-160 校准 UX（P2.8）**：G8 引导流新增校准屏（逐条一问 + 为什么问 + 证据预览 + 跳过 / 批量两态 + 全部拒绝）。
- **D-161 自动漂移检测（可选）**：`profileDrift` 纯函数 + `{drift:true}` 开关（默认关）。

### Verification
- `tsc=0`；`vite build` 通过；`profile_init.test.ts` 8/8；`bench:mock` 总 100（D10 9/9）；全量 vitest 499 passed / 1 failed / 1 skipped。
