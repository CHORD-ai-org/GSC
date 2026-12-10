# THINKING.md — Active Task

> Last updated: 2026-12-09
> Standing instruction: read this file before every answer in this workspace.
> Prior: **B3 loop 1 + G8 verification（2026-12-09，D-153/D-154）**：提示词两次尝试回退（74.8/54.1）→ 真 LLM 基线 86.3→100；G8 用真日记走通（7 条入料→7 提案→7 confirmed 值，值偏标签）。
> Status: **B3 loop 1 + G8 verification（2026-12-09，D-153/D-154）**：提示词两次尝试回退（74.8/54.1）→ 改**确定性 `enforceStageShape`**（去重 + 只读提问不写 confirm + 写入型补齐四段），真 LLM 基线 **86.3 → 100**（compare PASS，mock 仍 100）。G8 管线在新库闭环验证（提案→accept→confirmed `tag_user_profile` 值）；**应用库 `pglite-api` 仍无画像值**（缺个人材料），且本轮为验证接受过其中 pending 提案（已披露）。D6/D7 仍未埋点。
> Prior: **App LLM key live + V3.4 real baseline（2026-12-09，D-152）**：应用密钥在 `D:/github projects/GSC/.data`（deepseek），真调 `OK`；`bench:llm` 真分基线 **86.3**（run1 83.1；mock 仍 100），B3 目标已定位（计划 stage 形状/查询误加 confirm/一处 spec 降级）；G8 画像管线测试 6/6，key 生效后 `/api/profile/init` 可产提案。
> Prior: **Conversation v3 port onto current main（2026-12-09，D-151）**：V3.2 目录化界面/事件、V3.3 检查点/授权/check-in、V3.4 bench 已并入 `origin/main` 基线（上游已有 V3.1）；迁移 0042/0043；`tsc=0`、`bench:mock` 100、vitest 491 过（2 失败为上游/环境：authz_matrix items 路由、meta_tags 超时、gsc-push 解析）。待：真 LLM 基线（需 shell 内 key）与 push/PR（需鉴权）。
> Prior: **文案压缩 + 段落层叠（2026-12-08，D-150）**：`ol.principles` 改 `ul`（`<ol>` 自带序号与卡内 01/02/03 打架）；
> 五处多段 `prose` 压成单行 `p.lede`（每页文案 224 → 195 条）；`.section` 改层叠纸片——负边距 −26~40px 上压前层、
> 顶部圆角、`::after` 画一条露出纸边（亮顶线 + 投影）、`::before` 1px 受光边，`.section-head::before` 补上方接触阴影。
> 补齐此前缺失的 `.drift/.principles/.how-grid/.stages/.rail/.views/.mini/.sheet-*` 样式（之前是裸排）。中英 0 错误 0 溢出。
> ⚠️ 事故：12-08 下午 `site/index.html` 被外部改回旧文案版（覆盖了重写）。已从编辑器快照 `dc8bcdc1336a7b8f@v30`
> 按内容认领恢复，英文页据恢复版重建；`field.js` 与部分 CSS 也曾被回退，本轮补齐。
> Prior: **首屏改定位句，痛点上移为第二段（2026-12-07，D-146）**：创始人定调「先讲我们是谁，再讲痛」。
> 首屏 `h1` = `人类和 Agent，共用的思考基础设施。`，副标 `你写下的判断、圈过的材料，留在一处；换哪个 Agent，接的都是同一份。`；
> `#problem` 的 `h2` 换成 `AI 每次都在重新认识你。`，三句气泡留作证据；`og:title` 同步。
> 坑：新标题 9 字行在 390px 折出孤字（`施。`）→ 移动端 `h1` 收到 `clamp(27px, 8.4vw, 40px)`。
> 12 张截图 0 错误 0 溢出；`SITE_LAYOUT_REBUILD.md §3.1` 已同步。
> Prior: **官网文案按参照写法重写（2026-12-07，D-145）**：参照图的三件套——断言式大标题、**每节一行一句话副标**、
> 卡内「场景 + 具体动作 + 数字」。首屏副标点名 Codex；02/03/04/05/07 各补一行副标（`聊天记录会沉底。档案不会。`
> 这类）；三卡与三张接入卡改成可对账的描述；步骤改「圈定这次要读的材料 / 拍完才写进事实」。
> 坑：左对齐头部的 `.section-sub` 被 `margin-inline:auto` 居中，已用 `:not(.section-head--center)` 覆盖。
> 12 张截图 0 错误 0 溢出；`SITE_LAYOUT_REBUILD.md §3.1` 表格已同步。
> Prior: **官网立体感重做（2026-12-07，D-144）**：用户判「没达到示例的立体感」，核对后确认差在**厚度 / 方向光 / 真透视**三件。
> 首屏改 `.stage` 真透视舞台（`perspective 1900`、`rotateX 11 / rotateY -18`，鼠标视差 ±3.4° 与滚动回正共用一条 lerp）；
> 边光用 mask-composite 沿 152° 渐变「会转向」；屏幕用 `mask-image` 沉底 + 接触阴影 + 一张 `translateZ 160px` 的 3D 便签；
> 产品窗全部换**金属边框**（5px 灰阶渐变 + 内外发丝线），工作台三窗各 −3.5…−4.5° 不同倾角；三卡补窗控三点、
> 屏光 `--dev-glow`、卡底 `--wash`；全局 `feTurbulence` 颗粒 5.5%，删掉压暗内容的大暗角；段缝改渐隐发丝线 + 上方微光；
> 白纸加纸纹（内容置 `z-index:1`，否则被纸纹盖住）。12 张截图 0 JS 错误 / 0 横向溢出，1440·834·390 与 reduced-motion 均验。
> Prior: **C5 数据完整性完成 + C4 可行性验完（2026-12-07，D-140..143）**：条目乐观锁（`items.version`，
> 严格模式 409 / 非严格 20 次重试后 last-write-wins 留痕）、幂等键原子占位 + 按租户隔离
> （`stored_key=sha256(viewer|key|endpoint)`，并发同键只执行一次，其余 409 retryable）、
> webhook 三态（processed 才算重复、failed 可重投）。`integrity_c5.test.ts` 8 条全绿，
> 全量 93 文件 / 420 测过。C4 探针结论写进 `docs/RLS_FEASIBILITY.md`：PGlite 支持 RLS，
> 但**超户会绕过策略、`SET LOCAL` 必须在事务内**，落地代价是给 `pipeline.ts` 全请求包事务——
> D-B 仍 OPEN，本轮不动代码。
> Prior: **后端加固 C1–C3 完成（2026-12-07，D-137/138/139）**：授权从「算集合」改为 SQL 谓词
> （列表/搜索/事件/聚合/导出全改）；新增静态门禁 `authz_static_gate.test.ts`——带 `:id` 的路径若无授权检查即红；
> 新增角色矩阵 `authz_matrix.test.ts`（10 条真 HTTP 断言）。6 类越权读写全部闭合；
> 内部错误原文不出网（安全响应头 + request id）；`/metrics` `/readyz` 需鉴权；
> token 恒时比较；每请求同步文件读归零（json-cache）；待计费改 SQL 聚合 + 索引（1.4 ms）。
> 实测同脚本同并发（10k 条，串行）：列表 137→30 ms、关键词 140→26 ms、搜索 149→25 ms、关系 49→8 ms
> ——**4.5–6×**，不是 10×（详见 `BACKEND_PERF_BEFORE_AFTER.md` §2，其地板来自 PGlite 单线程与 97 KB 载荷）。
> 92 文件 / 412 测绿，tsc 0 错，eslint 0 错。
> Prior: **视觉转向 M1·M2 完成（2026-12-07，D-136）**：暗底 + 纸面。令牌翻成 `--paper #0b0b0b` 一套；
> 十段各给不同近黑明度（0d–1a）靠明度差分层次；层边缘改 1px 亮发丝 + 下方暗线；层深由「压暗」改
> 「位移 + 黑罩 0.72」；预览整块翻成 `#f2f1ec` 纸面、收束跳纸面收尾；内联 SVG 全部重着色。
> 对比度审校 0 处低于 AA；接缝明度阶梯全部可见；25 张截图 0 错误 0 溢出。M3–M5 待做。
> Prior: **风格重构方案待确认（2026-12-06，`SITE_STYLE_REFACTOR_PLAN.md`，PROPOSED）**：按六张参考图
> 把官网从浅色编辑风转到暗底 + 浅纸面板；文案与交互不动。参考图与现状截图已归档到 `docs/site-refactor/`。
> 三点待创始人确认：大块浅色是纸面板还是截图、全暗还是拼贴、素材 01 的用法。
> Prior: **删读数与解释旁注（2026-12-06，D-135）**：首屏技术读数、底部 Scroll/标签行、预览说明句、
> 四态场读数与图例、面板脚注、图集脚注、体验段「读免费…」全部删除；点阵加边缘渐隐，层影从 .42 降到 .26。
> 25 张截图 0 错误；CHORD 副本已重建同步。待推送两个仓。
> Prior: **官网已发布到 CHORD Pages 的 /gsc/（2026-12-06，D-134）**：`site/` 整份复制进
> `chord-ai-org.github.io/public/gsc/`（Astro 原样直出到 `dist/gsc/`），地址
> `https://chord-ai-org.github.io/gsc/`；同时修掉冷缓存下首屏标题被中文字体切换裁成一条的问题
> （遮罩与入场只在 `.display.is-ready` 后启用，字体 500ms 内就绪才播）。构建 14 页通过，
> `/gsc/` 与全部资源 200，0 JS 错误。chord 仓提交 `8ea0b4d`，待推送。
> Prior: **演示动画重做（2026-12-05，D-133）**：`Field` 重写——首屏两瓣碎片云（右半高密度 + 散点，
> 深度分档，桌面带 7 张「纸片」，移动降为纹理）；四态场点阵带错峰波、关联态 8 条短弧（曲率按节点间距）、
> 终态四层同心椭圆 + 中心十字；删除舞台 CSS 网格框。四态截图 t=0.04/0.38/0.68/0.96 逐一比对，25 张全套 0 错误。
> Prior: **去矩形 + 可点接入图 + 视差层深（2026-12-04，D-132）**：面板/卡片/代码块全部撤框，只留发丝线；
> 按钮改胶囊；接入段删掉 MCP JSON，换成四节点→中心圆的可点 SVG（点节点换说明）；层深改成
> 「判离层滞后 36px + 压暗 34%」的视差（缩放会露纸边，已否）；小字统一 500；「四个角色，一份上下文」
> 这类并列口号改成具体动作序列。25 张截图 0 错误 0 溢出。
> Prior: **官网字体改衬线 + 重要句子独占整屏（2026-12-04，D-131）**：展示字改
> `Source Serif 4 + Noto Serif SC`（400）对应 Anthropic 的 Tiempos 气质，正文仍 Inter、标注仍 Plex Mono；
> 新增 `.statement` 层——一屏只放一句，「在这里统领全局」为全页最大字号（clamp 到 184px），
> 「一个伟大的项目应该如何接力？」同样独占一屏，四态场与接力卡各自退回本层。25 张截图 0 错误 0 溢出。
> Prior: **官网改为层叠滚动（2026-12-04，D-130）**：每个 section 是一个 sheet——负边距压住上一层、顶部圆角 +
> 向上投影 + 1px 边缘线，旧层从接缝透出；右侧 11 条层索引（current 加长显示名称）。动效切到
> transitions.dev token（500/400/250/150ms、12px、3px blur 交叉溶解、40ms 错峰），三处微交互：
> 页签溶解 / 复制成功回弹 / 接力详情交换。禁忌已记：`.sheet` 不加 overflow:hidden、sticky 不放进带动画的祖先。
> Prior: **官网重构完成（2026-12-04，D-129）**：`site/` 按《GSC 新官网的规划》整体重写——
> 一条滚动叙事（碎片场首屏 → 统领段 sticky 四态场 → 产品预览四页签 → 01 问题/02 想法/03 设施/04 体验
> → 接入栈 → Cluster 接力 → Research Atlas → 收束），Editorial Computationalism 视觉；零依赖三文件。
> 验收：22 张 CDP 截图（1440/834/390 + reduced-motion）、0 JS 错误、overflowX 0、页签/复制/步骤/图集真点击通过。
> 未接部署；图集数据为示意。任务卡与边界见 `SITE_REBUILD_PLAN.md`。
> Prior: **G2 采集运行事实坐实（2026-12-10，D-170）**：应用库建**真实本地文件夹来源 + 1 条 folder schedule**（`schedules 0→1`），跑通一周期——真实 LLM（deepseek）扫 3 篇笔记**导入 3 + 生成语义/打标提案**，重扫 **0 新增**（幂等），`last_run_at` 已写，`items 61→64`。**清掉 11-28 愿景体检的最后一个 ❌**（采集空转）——三根承重（智能/信息/采集）全部立起。余：三端真实桌面触发（P3-13）本环境不可复验。
> Prior: **G6 信息模型 v1 完成（2026-12-10，D-169）**：`MODEL_CONFORMANCE.md` 18 行对表；**context 投影同构**（`buildScopeProjection` 供 cluster/context；`/api/contexts/:id/profile` 与 cluster 同形；`model_v1.test.ts` 钉住四问+边界键一致；MCP 两工具同源）；**四轴显式化**（迁移 0048 预置 meta group `四轴` + 4 标签）；`relation_removed` 已落；`INFORMATION_MODEL.md` §6/§9/§11 + 修订记录。`tsc=0`；`model_v1.test.ts` 3/3。修掉 GOALS G6 行「context 未同构」的过期描述。
> Prior: **D12 卷宗质量基准（2026-12-10，D-168）**：`bench/dossier.ts`（8 检查，离线 + 脚本化模型）——structure / traceability / gap-clarity / no-buzzwords / definition-used / entities-section / **narrative-grounded**（模型引用的《…》必须是真实材料）/ **narrative-fallback**（无 key 回退且结构完整）。「像人话 + 可溯源」进入可回归的 scorecard；`bench:mock` 总 100（**D12 8/8**）。自然度本身仍需人评。
> Prior: **G10 卷宗 模型成文（2026-12-10，D-167）**：用户要「真的生成出来像人话」。加 `server/agent/dossier.ts`——模型据材料写 `{overview, 每条问题结论}`（严格：只用给定事实、《材料》引用、未答不许编、禁空词）；`export.ts` 只把正文放进概述与逐条结论，骨架/引用/自检仍确定性；`GET /api/clusters/:id/export?narrative=1`（默认关、无 key 静默回退），UI 加勾选。真 key 实测「Lemma 上线」卷宗读感自然、逐条带来源、未答如实说缺口。`export.test` 9/9；全量 vitest **516 过**（仅剩既有 authz）；bench 100。
> Prior: **G10 卷宗生成 完成轮 + 成文质量（2026-12-09，D-166）**：**M4 前端接线**（`proposeProjectEntities`/`detectProjectConflicts` + 项目页「生成实体地图/检查冲突」按钮 + `entity_map`/冲突裁决卡 + App 接线）；**卷宗成文重写**（`export.ts`：项目概述取自定义卡 → 能力问题逐条给「依据」原文/未答说清缺口 → 关键实体与决策 → 缺口 → 附录 → 自检中文化；新增 definition/entities/relations/evidence）；**冲突按 `proposed_value` 落库**（`challenges` 不再被写成 `related_to`）；**brief 提示词/模板改「说人话」**。`tsc=0`、`vite build` 过、`export.test` 绿、全量 vitest **514 过**（仅剩既有 authz C7-3）。余：E3 正样本、D12 卷宗基准、§8 三个 OPEN。
> Prior: **G2 采集闭环 完成轮（2026-12-09，D-165）**：**P2-9 语义去重**（词面 bigram-Jaccard≥0.9 → `dedupe` 提案；accept 建 `related_to` 边并把重复条目 archived）；**真实健康历史**（迁移 0047 `source_runs`；push/manual/schedule/frequency 每次运行落库；`/api/sources/:id/health` 返回最近 10 次；`/api/sources/:id/sync` 统一到 `syncSourceById`）；**离线重推兜底**（`gsc-push` spool + `flushSpool`）；D11 扩到 10 项。`tsc=0`；bench 总 100（D10/D11 各 100）；全量 vitest **513 过**（仅剩既有 authz C7-3）；gsc-push 套 6/6；迁移 0047 已应用。接受设计：两个调度入口并存但共用实现；P3-13 桌面触发本环境无法复验。
> Prior: **G2 采集闭环 P1–P3 落地（2026-12-09，D-164）**：**P1** 归一+统一（raw.document 落 locator/captured_at；provenance 去叠字；`runDueSyncs` 与 `schedules.kind='source'` 共用 `syncSourceById`，agent 源诚实 no-op）；**P2** organizer 规则兜底（`assignByRules`）+ `GET /api/sources/:id/health`（由 snapshots 派生）+ `gsc-push` 拆批（`chunkDocs`）；**P3** 基准 **D11 采集闭环**（8 项）。顺手移除 `gsc-push.mjs` shebang——修复既有 `SyntaxError` 测试失败（现 5/5）。`tsc=0`；bench 总 100（D10/D11 各 100）；全量 vitest **510 过**（仅剩既有 authz C7-3）。Deferred：词面语义去重、三端触发桌面复验、fs.watch/定时兜底。
> Prior: **G2 采集闭环 P0 落地（2026-12-09，D-163）**：变更→更新提案（新 kind `source_update`；`processSnapshot` 按 `source_label` 找既有条目、内容变则出更新提案，accept 经 `updateItem` 留痕）；稳定身份（batch 默认 externalId 改标题键、folder 适配器改路径键）；`schedules.kind='source'` + `source_id`（迁移 0046，经共享 `syncSourceById` 与 folder/web 同 tick）；验收 seed `scripts/g2-seed.mjs`（扫描→1、重扫→0、改文件→1 更新提案、0 重复）。`tsc=0`；ingest/schedules/intel/sync 24/24；全量 vitest 503 过（1 项既有 authz）；bench 100。
> Prior: **G2 三端采集闭环 优化/重构计划出稿（2026-12-09，D-162，PROPOSED）**：实测暴露「通了但没在跑」——应用库 `schedules=0`（无实跑周期）、`processSnapshot` 总是 `createItem`（**改一版=重复条目**，② 变更同步仍全量重拉）、默认 externalId 含数组下标（重排即重复）、无服务端质量门、字段映射丢 `url/author/captured_at`、provenance 叠字 `sync:agent:agent:`、schedule 与 source sync 两套、64KB batch cap、三端触发不齐（D-104）。分 P0 跑起来（统一 source↔schedule + 一条实跑 + 变更→更新提案 + 稳定 externalId）→ P1 归一+统一模型 → P2 质量+健康面 → P3 触发可靠+基准 D11。见 `G2_CAPTURE_LOOP_OPTIMIZATION_PLAN.md`。
> Prior: **G8 画像管线 Next Steps（2026-12-09，D-159/160/161）**：多证据回指（`profile_fact_evidence` 子表，迁移 0045；归并累积、`/api/profile` 出 `evidence[]`）；P2.8 校准 UX 落进 G8 引导流（合成→**校准**→引导：逐条一问=维度+为什么问+证据原文+采纳/拒绝/跳过，批量态+全部拒绝，采纳逐条）；可选自动漂移（`profileDrift` 同维 Jaccard≥0.5 且极性相反 → supersede 更新提案，默认关）。`tsc=0`、`vite build` 过、profile 测 8/8、bench D10 9/9、vitest 499 过。
> Prior: **G8 用户画像管线优化落地（2026-12-09，D-157）**：按 D-156 计划一次做完 P0–P3——窗口化取材（≤4×1200 字/条，取代 `slice(0,200)`）+ owner 作用域（`listItemsByOwner`）+ pending∪accepted∪rejected 去重 + 度量埋点；新增 `profile_facts`/`profile_rejections`（迁移 0044，显式列）承载**特征级**值（维度/置信度/证据回指），词面归并（bigram Jaccard≥0.6，每维 ≤3）；`/api/profile` 出 `dimension/confidence/evidence + coverage + freshness`；漂移走 `supersedes` **更新提案**（不自动改）；基准新增 D10（8 项）。真 LLM 在应用库产出 **11 条特征级事实**（覆盖 5 维、逐字证据），重跑 0 重复提案——D-155「值偏标签」解决。踩坑：共用 worktree 被并发会话切分支抹了工作区，靠 auto-stash 迁到独立 worktree 恢复（D-158）。
> Prior: **G10 M4 实体地图重做完成（2026-12-02）**：实体不再走 meta_tag，落成 `object.concept`/`object.decision`（人/系统用 `entity_kind` 字段区分，migration 0029）+ `derived_from` 来源边 + 实体间关系，走 `entity_map` 提案；冲突检测改为**只在同一 CQ 的答案材料间**判断（无 key 直接拒绝，不猜）。新端点 `POST /api/clusters/:id/conflicts`。评估：E2 精确率 **0→86%**、召回 **0→60%**（prompt 两轮收紧），E1 三项均达标；golden 已标 approved。**踩坑**：`entity_kind` 误加进 `requiredByType` 导致 concept 创建全 400（6 测红），字段应加在 `fieldsForType`。357 测绿。下一步：云端 R4（等网络）或 E3 冲突正样本。
> Prior: **G10 M5 导出与自检落成（2026-12-02）**：`server/agent/export.ts` 产出交接 markdown + 三项自检，**修掉三处假绿**（已答改用 `answers` 关系而非 `done_looks_like` 字段；来源只认 source_label/locator 且只统计被引用的材料；「没有 CQ」判不通过）。项目页加「检查并导出」：全绿才给下载，否则显示 ⚠️ 与原因。顺带修 brief 提案未按 cluster 过滤（A 项目卡片串到 B 项目页）。354 测绿。
> Prior: **Agent 集成层研究稿（2026-12-01）**：产出 `AGENT_INTEGRATION_RESEARCH.md`（15 节，PROPOSED）。核心结论：MCP 规范已到 `2026-07-28`（无状态、按请求协商、服务器不再发起请求，新增 Tasks/Skills/Apps 三个扩展），现有 MCP 仍是 `initialize` 会话模型＝旧纪元；9 个工具全部只返 text（无 outputSchema/structuredContent），resources 仅 2 个固定 URI，无 HTTP 传输、单 PAT 单身份。建议 MVP 四件：资源模板 / 结构化输出 / `gsc` CLI（init·link·sync-context·doctor）/ v1 冻结声明；Push 与 OAuth 全流程延后。等评审再动手。
> Prior: **G10 M3 项目生成器落成（2026-11-29）**：DeepSeek key 实测有效（原「LLM key 401」这一唯一外部阻塞解除，`project-brief` 真调用 2s 返回）。项目页可「用材料起草」项目定义——3 条带来源的能力问题 + 一句话目标 + 边界，走 `project_brief` 提案，采用后落成 CQ、拒绝不留痕。M1/M2/M3 全部落地，298 测绿。下一步 M4（实体地图/冲突检测）或 G9 C1（邀请，卡登录）。
> Prior: **LLM 管线总账（2026-11-29，e003519）**：与代码对账汇总牵扯 LLM 的管线——已有 7 条管线 8 个调用点（归块分配/LightUp 命名/语义标题/五维检测/meta-tag/初始画像/对话计划+DSL）+G10 brief 在途；旁支 3 件（llm 探针/TTS/AC 计量钩子）；降级契约统一=如实上报不静默，换 key 即整批激活。已同步 GOALS「LLM 管线总账」节。
> Prior: 对话断链修复（2026-11-29，D-125）**：主页 composer agent 模式改起会话（此前 UI 无任何 createConversation 调用点=用户发指令永远进不了对话）+ChatView 自动吸底+发送失败可见；CDP 两轮复演通过。同日排障：`.data/pglite` 默认目录是 11-23 残骸（npm run api 静默 Aborted），`.env.local` 已指 `PGLITE_DIR=./.data/pglite-api`（KNOWN_ISSUES 有案）；LLM key 401 仍是唯一外部阻塞（回复只出 fallback 计划）。
> Prior: 本地完整化第一批（2026-11-28）**：文件导入改走真 ingest 管线（切块/来源/归块提案）+登录去假密码（G0 诚实入口，DOM 探针验证）；LLM key 实锤无效（mimo 401/anthropic 403）为唯一外部阻塞。
> Prior: AUTH_AND_PIPELINES_PLAN 出稿（2026-11-28，PROPOSED）**：上手门槛五卡点（空库/401/假登录/无导入/概念）· 登录原则=CHORD owns sign-in（镜像 Thylas /api/session，G0-G3 四阶段）· 数据共享决策=身份共享/业务分离（一邮箱一身份）· Pipeline 总账（13 已有/8 待设计）。待拍板三点。
> Prior: 愿景 MVP 大检查（2026-11-28，VISION_MVP_AUDIT.md）**：骨架真跑（266 测绿/9 工具/v1 投影真链）但三根承重未立——LLM key 假活（key_set:true 但 401）· 库仅 3 条信息 · 采集调度 0。P0 三项+建议序（换 key→灌数据→重跑检查）。
> Prior: COMPOSER_AT AT-3a 完成（2026-11-28）**：@提案→proposal_ref 块+对话内 ✓/✗ 就地裁决（0019 扩约束）；真链+截图+测试 266+1skip/267。AT-3b（画像卡/改写提案）/AT-4 待。
> Prior: COMPOSER_AT AT-1/AT-2 完成（2026-11-28）**：@ 选择器（六组+最近置顶+全键盘，主页/chat 共用）+引用落库（chat reference 块/主 composer relations mentions）；CDP 真交互三图验证；顺手清 19 处历史 lint 错。AT-3/AT-4 待。
> Prior: 画像画布 v4（2026-11-28，G4_ZOOM_DESIGN 四级完整落地）**：L0 肖像 coverage 形状补上+相机感（光标锚点滚轮/180ms 吸附/跨级交叉淡入/Minimap+ZoomDock/锚点居中下钻）；交互与缩放设计合一。COMPOSER_AT_PLAN 待确认三点。
> Prior: 画像画布 v3 完成（2026-11-28，Heptabase RE 视觉移植）**：分区淡色面+卡阵+便签黄+7 色 fill-solid（素材=Thylas 05-heptabase-re-visual-reference）；布局数学三轮收敛（卡 172 双列/clamp 2 行）；缩放引擎保留。COMPOSER_AT_PLAN 待确认三点。
> Prior: COMPOSER_AT_PLAN 出稿（2026-11-28，PROPOSED）**：主页对话框 @ 功能——七组元素清单（条目/关联组/提案/标签/画像碎片/页面/动作）+操作语义全受提案制红线约束+relations(kind=mentions) 零新表落库+AT-1~4 分批。G4B 缩放引擎同日已落（缩放/证据链/面包屑，待截图终验）。\n> Prior: G4A 完成（2026-11-28）**：画像碎片画布上线（fragments 端点五类装配+散落画布+加载动画+拖拽持久化 spatial_layouts+R1/R2/R5/R8 过检）；真链 6 碎片诚实占位。待 G4B 缩放引擎/G4C 肖像远景。
> Prior: G4_EXEC_PLAN v2（2026-11-28）**：十条认知法则并入执行计划——R1/R2/R5/R8 进 G4A-2 验收、R6/R9 进 G4B、R7 关联线进 G4C、反模式七查进测试；加载动画受 R8 约束（文字在 DOM 即可读）。待开工 G4A-1。
> Prior: PRESENTATION_RESEARCH 出稿（2026-11-28）**：信息呈现×心智框架调研——五层原理（阅读/组块/空间/框架/参与）+GSC 十条设计法则（R1 七组块上限/R2 双码/R4 空间即语义/R5 生成效应三加固点/R8 不碰也讲得通）+七反模式。G4 散落画布选型获文献背书。
> Prior: G4_EXEC_PLAN 出稿（2026-11-28）**：技术基准执行计划——盘点 10 承重件（spatial/confirmed/CL1 视件全实，唯缺碎片端点）+GET /api/profile/fragments 装配设计（五类含 placeholder 推导）+精确文件目标+G4A-1/A-2/B/C 技术序。默认项=chip 内嵌画布/即刻持久化/900ms 表演。
> Prior: G4_ZOOM_DESIGN v2（2026-11-28）**：转向定调=用户画像页——碎片=画像断言（三字段五类含空白占位）·加载动画（碎片浮现=聚合可视化）·散落画布+拖拽持久化（spatial_layouts 底座）·四级缩放（L0 肖像 coverage 可视化→L3 证据链下钻）。G4A-C 分批；待确认入口/碎片五类/持久化三点。
> Prior: G4_ZOOM_DESIGN 出稿（2026-11-28，PROPOSED）**：缩放层级 UX 基准设计——七原则（语义缩放/空间恒常/概览+细节/标题即理解/渐进披露/连续手势吸附/可达性）+四级模型（L0 地形→L1 聚落→L2 条目→L3 原文）+交互详设+G4A-C 分批。待确认入口/地形形态/L3 形态三点。
> Prior: MCP_CODEX MC-4/5 完成（2026-11-28）**：真机注册（codex mcp get gsc enabled✓）+真链全通（search/propose/accept 落库）+git URL 分发定稿；唯模型驱动 round-trip 待 codex login（本机 Not logged in）。
> Prior: MCP_CODEX MC-1/2/3 完成（2026-11-28）**：Codex 插件独立仓立成（11/11 绿，零内部依赖整搬）+GSC mcp:sync 防漂移单源接回+codex 特化（README/setup 只打印，格式核对 2026 文档）。待 MC-4 真机注册（配合）/MC-5 git 依赖（待 push）。
> Prior: MCP_CODEX_PLAN 出稿（2026-11-28，PROPOSED）**：Codex 插件独立仓迁移/复用规划——审计：tools.ts/index.ts 零内部依赖可整搬、mcp_real 留 GSC、新仓=纯客户端适配层（v1 冻结面为唯一线）；MC-1~5 分批；待确认分发/薄壳/setup 写盘三点。
> Prior: AGENT_ACCESS MA-1/2/4内核完成（2026-11-28）**：真链测试（mcp×真 router，v1 别名真证——初版 404 误报已更正）+画像投影（四问+boundary 契约件）+stdio 真子进程 e2e；foragents 3.5 契约面。待 MA-3 HTTP+宿主注册。
> Prior: AGENT_ACCESS_DESIGN 出稿（2026-11-28，PROPOSED）**：Agent 数据契约+MCP v0.4 设计——盘点抓到 P0 真 bug（MCP 12 处调 /api/v1 而 router 零 v1 路由=9 工具对真 API 全 404，mock 测试掩盖）；三级读取面/画像投影 schema（四问+boundary 标注）/版本治理 A/B/transport 双模/宿主真机协议；MA-1~4 执行方案。待确认三点。
> Prior: CLUSTERS_UI CL1-CL3 全落（2026-11-28）**：书脊墙+Gallery 网格（封面系统/自动分派符号/密度条/红点/?view= 深链）+详情重构（语义名横幅就地裁决/成员网格/搜索添加/归块履历时间线）。
> Prior: thinking orbs 上线（2026-11-28）**：侧栏对话行生成期显示三枚渐变光球（gsc-chat-thinking 事件接线+refetch 保活）；thinking>待确认橙点。CLUSTERS_UI v2 待确认四点。
> Prior: CLUSTERS_UI 规划 v2（2026-11-28）**：加「网格视角」——移植 Thylas Artifact Gallery 封面系统（语义底色 id-hash4 色+56px 自绘符号+状态点+2 行 clamp）；CL1 含墙/网格双视角。待确认四点。
> Prior: CLUSTERS_UI 规划（2026-11-28，PROPOSED）**：关联组=书架叙事（书脊卡墙+详情：语义名横幅/成员网格/归块履历时间线复用 narrate+事件管道）；三方向收敛 A+B；零新端点；CL1-3 分批；待确认三点。
> Prior: 动态提示行上线（2026-11-28）**：Start logo 下「下一步我们 ____？」——固定句 Inter Bold+短语轮换各配字体（4.2s fade/reduced-motion 降级）。短语集随产品生长扩展。
> Prior: 模型 UX M1-M3 完成（2026-11-27）**：测试连接+状态灯（api 层健康广播）+模型菜单搜索/最近/分组+失败态可视化；顺手根治顶栏 seg 类名错配裸按钮。对话 MVP 确认达标。
> Prior: 文案美化 v1 出稿（2026-11-27）**：narrate.ts 词彩升级（写下了/添了新笔墨/细查来龙去脉…），3/3 测+ov-copy-v1.png；待创始人过目定稿后转下一线。
> Prior: OV5 节奏完成·OVERVIEW_REDESIGN 全批落地（2026-11-27，D-117）**：双栏/44px 节奏/统计卡灰白（.page scope）；ov5-long.png 全页对照笔记。尾巴=叙事文案美化+整页微调。
> Prior: OV4 横滑区完成（2026-11-27）**：「下面想编辑什么」渐变无边界区（drag+snap+←→键+焦点环+reduced-motion），3 真 cluster tiles 实证。待 OV5 长页整合（末批）。
> Prior: OV3 叙事活动流完成（2026-11-27）**：narrate.ts 纯函数模板（3/3 测）+历史记录区块（末条黑底高亮/来源图标/空态），接 overview/feed 真数据。待 OV4 无边界横滑区/OV5 长页。
> Prior: OV2 数据卡完成（2026-11-27）**：今日数据传输量卡（7 日 SVG 柱状+今日强调+副指标，接 overview/stats 真数据）。待 OV3 活动流/OV4 横滑区/OV5 长页。
> Prior: OV-BE+OV1 完成（2026-11-27）**：overview/stats|feed 只读聚合（真链+对账）+欢迎区/源行/进入用户画像/seg 挪行；观感超草稿（ov1-welcome.png）。待 OV2-5（数据卡/活动流/横滑区/长页）。
> Prior: OVERVIEW_REDESIGN v2（2026-11-27）**：创始人纠偏——C=仅 cluster subsection 无边界（非整页画布）；视觉必须超越草稿（§2 五条标准）；后端=两个只读聚合端点（overview/stats 7日柱状+overview/feed 合流活动流，无新表）；文档更新为交付义务。待确认两点后 OV-BE+OV1-5。
> Prior: OVERVIEW_REDESIGN 规划（2026-11-27，PROPOSED）**：创始人笔记→六区块规格（欢迎区/源行/数据卡/叙事活动流/cluster 渐变横滑/长页下沉）+发散三方向收敛（A 骨架+C 渐变区+B 叙事模板）；UI Skill=Swiss minimal 印证现有 token；全真数据红线。待确认三点后执行 OV1-5。
> Prior: 首页双视角（2026-11-27）**：Start 页 Start/Overview pill 切换（Overview 内联渲染 OverviewPage），侧栏高亮跟随视角；?home= 深链。D-116 Contexts 移除同日完成。
> Prior: D-116 Contexts 页 UI 移除（2026-11-27）**：侧栏/总览卡与区块撤下（API/表/§8 概念保留，深链可达）；双组织概念认知减负。彻底删除另批确认。
> Prior: G8 接线完成（2026-11-27）**：/api/profile/status+首启自动进 onboarding（未初始化跳三屏，标记防重复）+Start 页「初始化画像」入口。G8 全链：三屏/语音/OAuth/接线齐，待 key 真值。
> Prior: U4 完成（2026-11-27）**：Fish Audio TTS 真接入（官方 API，屏 3 语音钮，未配置如实上报）+X OAuth PKCE 管线（status/start/callback+0018 oauth_tokens）+X 官标；配置即活（env 三键）。G8 全链待 key。
> Prior: 初始画像管线真实可用性核查+修复（2026-11-26）**：发现 meta_tag_groups 零 seed（画像组无成员→建议器有管线无粮）→0017 补组边 seed+fallback 锚定；全链已接线（三屏→init→提案→裁决→/api/profile）；真链 llm=skipped 如实。唯一阻塞=换 key。
> Prior: G8 三屏 100% 还原（2026-11-26）**：手绘 SVG→真品牌资产（CHORD Character Universe：Tau.jpg/Gamma.jpg/gsc logo → public/brand/）；教训=先查 assets 再手绘。待 U4。
> Prior: G8 三屏 UI 还原完成（2026-11-26）**：/onboarding 独立壳层三屏（源连接/合成+Tau 命名/引导）对照原型全中；companion 路由持久化；守门测试补 idem。待 U4 语音+OAuth。
> Prior: G8 初始用户画像入 GOALS（2026-11-26）**：新目标行（🟡 U1 后端落地）+ 理解口径段（四屏流水线/Calibration=提案制/三字段/锚点条目/渐进披露/Tau 伴灵）。待 U2 屏 1/2 UI。
> Prior: USER_PROFILE_INIT U1 完成（2026-11-26）**：初始画像管线后端（锚点 raw.document+source_label=user_profile/伴灵名 users.companion_name Tau/用户画像+个人经历两组限定打标提案/401 降级）+ POST /api/profile/init；文献定调（Calibration=提案制/三字段/渐进披露）。待 U2 屏 1/2 UI · U3 引导 · U4 语音。
> Prior: FORAGENTS F1 完成（2026-11-26）**：/foragents 隐藏教程页+GET /api/foragents.md（text/markdown）上线；内容源=docs/agents/foragents.md 真文件（模板字面量转义坑改文件存储）。F2 配置片段校对/F3 画像节待办。
> Prior: FORAGENTS 规划（2026-11-26）**：/foragents 隐藏教程页——现状盘点发现 MCP server（9 工具）+tokens 已建成，缺的是自举入口；设计=单一 MD 内容源双形态（server /api/foragents.md agent fetch 一等公民 + 隐藏 React 视图）；七节骨架+四类配置片段；F1-F3 分批 PROPOSED。
> Prior: 全站 UI 体检第 2 轮（2026-11-26）**：11 视图截图审计；P0 两项已修（chips 贴顶/提案 JSON 泄漏+humanize 三处接线）；P1 七项入档待修（前置=令牌收口）。
> Prior: META_TAG_PIPELINE M1–M3 完成（D-115，2026-11-26）**：detect 五维轮（+meta_tag 建议/+discovery 同名幂等）+ingest 钩子（增量/可关/非阻塞）+dashboard 识别管线面板；10/10+真链（401 降级如实）。M4 四轴接线待 G6 B 批。
> Prior: G6 口径定调（2026-11-26）**：四轴=双层（meta 锚点层+查询时投影层）；验收绑画像 API（`GET /api/contexts/:id/profile` 四问 JSON，G6 与 MCP 出口同源）；trajectory=events 直读 v1 不归纳；通用措辞/实现先项目类；写入复用 G7 提案。已写进 GOALS「G6 理解口径」段；V1_PLAN A/B/C 待确认执行。
> Prior: 生成页面居中 + 底层框架调研（2026-11-25）**：FlowPanel 居中模态化；结论=不换框架，走令牌收口+原生 dialog+CSS transition（路线 B），Radix 挂起。UI_PARITY 后续令牌优化不阻塞 benchmark。
> Prior: UI 保真修复 R1–R5 完成（2026-11-25）**：用户浅蓝大泡/顶栏/任务卡竖排四步+语义标题+右栏输入/播报精简+灰说明块/Drawer stepper 丝滑点选/composer 复原；P0 1–9 全打勾（parity-r1-r3.png / parity-r4-stepper.png）。基准仍暂停。
> Prior: G7 正式验收 PASS（2026-11-25）**：七门对账全过（含 accept 落定对账+409/422 实测+重放幂等）+ 四图 + 全量 237+1skip/238。遗留非阻塞（LLM key 401 待换等）。
> Prior: G7 全线完成（D-113，2026-11-25）**：V1+V2+V3 十步全落（数据层/编排器/路由/ChatView/TaskCard/FlowPanel/DSL/双时间线），E2E §0 真链+四图验收，全量 237+1skip/238。遗留：LLM key 401 待换。下一候选：G4 后半/G6/或换 key 复跑全绿 E2E。
> Prior: G7 Step 9 完成（2026-11-25）**：黄点（awaiting 聚合）/reference 点开/播报四类完备；chat_workspace 7/7 + 黄点截图。下一步 Step 10 收口（G7 总账+三图）。
> Prior: G7 Step 8 完成（D-112，2026-11-25）V2 收口**：§0 场景 E2E 真链全通（含 Drawer→提案落地+续跑）；运行器语义修正=增强段失败不阻塞（红标可见/终态 failed）；发现环境 LLM key 401 失效。下一步 V3（Step 9-10）：黄点/reference 点开/播报完备+G7 总账。
> Prior: G7 Step 7 完成（2026-11-25）V2 收口**：FlowPanel Drawer（review/collect/choose/写入清单/确认写入）+ completeFlow（confirm→提案映射：命中/未命中 pending_definition 双流）+ 恢复续跑；验收全中（flow_complete 2/2 + drawer 截图 + curl 对账）。G7 V2 闭环。下一步 V3：双时间线侧栏黄点+reference 点开+播报完备。
> Prior: G7 Step 6 完成（2026-11-25）**：DSL 解析器（uiflow.ts：四道校验+降级链+renderFlow+round-trip fuzz 50）6/6 一次过。下一步 Step 7：FlowPanel 右侧 Drawer + confirm→提案链 → V2 收口。
> Prior: G7 Step 5 完成（2026-11-25）V1 收口**：ChatView（消息块流+任务卡/管线卡/卡内 PATCH 乐观+状态色+黄标）真渲染验收全中（gsc-chat-v1.png）。G7 V1 闭环。下一步 V2：DSL 解析器（Step 6）+FlowPanel Drawer+confirm→提案（Step 7）。
> Prior: G7 Step 4 完成（2026-11-25）**：API 层——messages 触发 startTask（201 返真实态）/tasks 投影源/PATCH 乐观锁/advance 停点恢复；409/422/404 语义齐。chat_api 2/2 + curl 全链真验。下一步 Step 5 ChatView 前端骨架。
> Prior: G7 Step 3 完成（D-111，2026-11-25）**：薄编排器（structuredCall+uispec+orchestrator：四语义编排/重试≤3/confirm 停点/resume 续跑/StageExecutor 插座）；D-111 不搭 framework 结论落账。orchestrator 4/4。下一步 Step 4 API（conversations/:id/messages 触发 startTask + PATCH/advance 路由）。
> Prior: G7 Step 2 完成（2026-11-25）**：repo/chat 扩展——patchTask（op_hash 幂等/纯增即时/删移改 kind→task_patches 提案/乐观锁）+ transitionStage（转移表白名单+task_events 对账）+ 稀疏 ord 竞态重试；5/5。实测修 3 真问题（version 双递增/ord 竞态/drizzle cause 链检测）。下一步 Step 3 编排器。
> Prior: G7 Step 0/1 完成（2026-11-25）**：D-110 边界演进落账（对话工作面入 GSC）+ 0016 数据层（消息块/任务/阶段状态机/uiflows，CHECK 枚举+稀疏 ord+乐观锁 version）；chat_workspace 2/2。下一步 G7 Step 2（repo/chat 扩展：PATCH 算子+转移表白名单）。
> Prior: SIDEBAR_PLAN 执行完成（D-109，2026-11-25）**：置顶折叠区+对话「最近」（conversations 骨架前置 G7）+双「最近」语义分立+路由 /chat/:id；实测截图全中。黄点/真 ChatView/置顶动作随 G7。
> Prior: 语义标题 pipeline 落地（D-107，2026-11-24）G4 前半**：outline_nodes 模型 + 派生（≤4级自适应）+ titler 同父批量生成（碰撞簇重生1次）+ ensure-titles 按需提案 + OutlinePanel 三态徽标，四态实拍验收全通（规则名→提案中→已确认）。G4 缩放手势/远景列表另轨（共享 outline_nodes）。
> Prior: **G5 完整收尾（D-106，2026-11-24）**：pending_definition 提案流（new:<name> 引用→建定义→升级引用→打标落卡）；实测揪出「提前 accept 被消费」缺陷并修（保持 pending+blocked 溯源）。G5 Meta-tag v1.0 MVP 全闭环。
> Prior: META_TAG_SYSTEM_V1 完成（D-105，2026-11-24）**：四组预置（画像/经历/日志/项目）+tag 多父边+两层 typed 参数+提案 accept=confirmed+筛选（API 交集+UI 组 chips）；实测全链通（vitest 198+1skip/199）。设计见 META_TAG_SYSTEM_V1.md。后置：tag 层级/confidence/组管理/云同步。
> Prior: G2 三端采集闭环完成（D-103，2026-11-23）**：/api/ingest/batch 分组入料 + gsc-push CLI + opencode 插件/codex notify/WorkBuddy skill（已扩写）+ 归块 cluster 提案（同名归并语义）+ G3 矩阵。WorkBuddy 真链实测通（幂等/命名/归块），实测修 2 bug（LLM 包壳契约、幻觉 id FK 守卫）。验收补跑（D-104）：codex 链全通（链式派发器+真实 rollout）· opencode 插件双加载器适配加载干净·无头 exec/run 环境挂死留真轮末触发。
> Prior: LOCAL_SIM 云端同构采集模拟完成（D-101，2026-11-23，剩 compose 起套门）**：docker-compose（db/api/worker+四卷=云部署文件）+ schedules 调度器 + 文件夹/爬虫适配器 + 独立 dashboard（8790，D-102 不进 GSC 页面）+ 桌面 bats/start-gsc-dashboard.bat 启动器；实测两条采集链通（folder 1/1、web 2/2+留档）。⏳ 待用户启动 Docker Desktop 跑 compose up/down/up 门。事故：PGlite 被强杀损坏→新库 .data/pglite-v2（残骸保全，详见 KNOWN_ISSUES）。
> Prior: 创始人目标已拆解（D-100，GOALS_2026-11-23.md）**：G1 组件拆分+component-list.md（最高，已出 v1）→ G2 三端采集闭环（opencode/codex/workbuddy 分组上传→Agent 分块，这两天）→ G3 插件兼容矩阵（这两天）→ G4 原始信息缩放+语义标题 / G5 Meta-tag v1.0 / G6 信息模型 v1.0（本周）。提案制不变，分块=提案。已落地（D-101）：Settings › 连接 MCP 接入卡片（4 客户端配置片段 + 9 工具清单 + /api/meta/mcp），G2 三端接入配置面就绪。
> Prior: P1 提案面治理完成（D-099，2026-11-23）**：detector 去重键错配根修（洪峰主因）+ 命名聚合（12→2）+ 采集自动重试（退避 3 次）+ UI 折叠（12 行→3 组）+ 存量清理（pending 497→255、0 重复），vitest 182+1skip/183。遗留 P2：批量裁决 UI（后置）。并行线：U2 collections 合并待执行；BACKEND_OPTIMIZATION 批次推进中（D-096 已拍部署/错误格式/SLO）。
> Prior: Phase 07 COMPLETE（2026-11-23，D-089..091/095/097/098）**：M1 痕迹 → M2 多投影 → M3 归因提案 → M4 空间工作台 → M5 双场景闭环（归因对账 7/7 PASS、写账本 32+80+6 笔可数、零副本实证）；三感觉落点齐（Ream 痕迹/Huabu 圈定/CLEO 归因）。遗留 P1：提案堆积（detector 噪声+管线按 chunk 命名单目标 12 条）、采集无自动重试。并行线：UI/后端优化计划（D-092…D-094/096）批次 C U1/U3 已落地（79fb666），U2 collections 合并待执行；新计划 `BACKEND_OPTIMIZATION_PLAN.md`（jeffallan/claude-skills 四视角）：批次 A 地基（DB-1 适配器验收挂起 docker、DB-2 版本表、SEC-2 生产门，D-096 三默认裁决）+ 批次 B 基线（D-097：1k/10k 压测 + EXPLAIN 入 docs/，DB-4 改写 listItemsPaged 全表内容加载与 q 页内过滤 → 10k list p50 686→167ms 回 SLO）已执行完（0501d86）；剩批次 C/D（API 分页/契约 + SRE/SEC），search 端点全表扫描超 SLO 待与 GAP-14 一并裁。

## User approvals received 2026-11-16

1. Enter Phase 01 (documentation only; no implementation code).
2. Local persistence: Docker PostgreSQL (`DECISION_LOG.md` D-004 → `DECIDED`).
3. Recommended stack confirmed (`D-005` → `DECIDED`).
4. UI placement: standalone app + Overview-style section (`D-010` → `DECIDED`).
5. "开始执行Phase 02" — enter Phase 02 (interaction design + UI prototype; still no persistence code).
6. "开始执行" — approve D-022…D-025 and execute Phase 03.
7. "开始执行" — approve Phase 04 plan (D-027…D-029) on 2026-11-19.
8. "制定计划，实现这个UI（记得把截图保存下来）" — 2026-11-19: plan + implement the new UI from four screenshots; D-030…D-035 recorded; former Phase 05 (evaluation) renumbered to Phase 06.

## Completed work

- Phase 00: repository and Thylas audit; 12 documents created; report delivered.
- Phase 01: information model finalized; 4 model/taxonomy documents.
- Phase 02:
  - `MVP_USER_FLOWS.md` — 8 workflows (F1–F8), 4 scenario walks, navigation hierarchy
  - `MVP_UI_SPECIFICATION.md` — screens S1–S7, tokens, components, closed UI decisions
  - `ui-prototype/index.html` — self-contained interactive prototype, in-memory only
  - D-019/D-020/D-021 closed the three Phase 01 UI questions

## Decision labels in use

`DECIDED` · `PROPOSED` · `OPEN` · `DEFERRED`. Never upgrade `PROPOSED` to `DECIDED` without user confirmation.

## Verified facts carried into Phase 03

- Thylas has GSC only as one manifesto file: `docs/product/gsc/MANIFESTO.md`. No GSC code, route, store, section, table, or API exists there.
- Thylas stack: Vite 6 + React 19 + React Router 7 + TypeScript 5.7 + CSS Modules + design tokens; no Tailwind, no UI kit, no state library.
- Thylas backend: `node:http` thin server, shared `createApiRouter()`, Drizzle ORM + `pg`, PostgreSQL dialect, 3 tables, no pgvector.
- API contract pattern: `src/lib/<domain>.ts` shared by server and client; TS types + small shape-check functions; no zod.
- Local environment: Node v22.22.2, Docker 29.1.5 available; no reachable PostgreSQL; no container started.
- Prototype verified at 1440×900 via headless Chrome: Library, New form, and Contexts screens render without overlap.

## Phase 03 completed (2026-11-18)

Implemented app, shared contracts, `node:http` API, Drizzle schema, PGlite persistence, repositories, CRUD, relations, provenance/history, file import, filters, tests, API smoke and UI screenshots. Verified: check/test/build pass; 16 tests; 4 tables; restart persistence. Docker daemon unavailable → PGlite fallback `D-026`.

## Phase 04 completed (2026-11-19)

Implemented P4-0…P4-4. `contexts` + `context_members` persist explicit Knowledge Context membership. UI supports create/edit context, add/remove members and opening member item detail. Verified: check/test/build pass; 20 tests; 6 tables; 10 API smoke checks; screenshots; restart persistence. `CONTEXT_VIEWS.md` defines the Context Space vs View boundary.

## Phase 05 in progress (2026-11-19)

Plan: `PHASE_05_UI_PLAN.md` (P5-0…P5-6, milestones M1–M6). Requirements read literally from `ui-prototype/refs/`: light shell with the real sidebar list + Sync, Overview composer (models Deepseek/Rym), Canvas window (搜索或输入操作 / 画布预览 / 打开文件 Ctrl+O), page-switch mosaic animation, mouse dot-grid background with quality Off/Low/Medium/High/Max. Open questions Q1–Q4 in plan §7 have defaults taken.

## Next action after approval

User to pick from `DIVERGENCE_PLAN.md` §4 (priority order, D1 provider form, D2 delivery form), then write task cards for the chosen direction(s). Phase 06 (formerly 05) — execute scenarios A–D with observed results — stays gated on user approval.

## UI/backend optimization plan drafted (2026-11-23)

`UI_BACKEND_OPTIMIZATION_PLAN.md` (Status: `PROPOSED`) — architecture-deepening plan produced with the mattpocock/skills improve-codebase-architecture + codebase-design method (deep-module vocabulary). Candidates: B1 route handler pipeline, B2 authorize module (fixes list-level IDOR on GET /api/contexts|clusters|sources), B3 updateItem transaction, U1 client data layer (25× try/catch + hand-picked invalidation), U2 collections merge + URL filter state, U3 ItemFields vocabulary, U4 flaky test baseline (vitest 138/140 wobbles). Batches: A (U4→B3) → B (B1→B2) → C (U1→U3→U2). Open decisions: ordering vs Phase 07 V4 (V3 itself landed 2026-11-23 as D-091, no conflict), hide-vs-forbid policy, soft-delete scope. Awaiting user pick.

## Registration receipt demo completed (2026-11-22)

`RECEIPT_DEMO_PLAN.md` + D-089: self-written `ReceiptPrinter` (出纸 + 可撕下收据, zero new deps, per user「不要API Key，你自己写效果」; React Bits Pro install path reverted). Create-account flow prints a registration receipt (name/email/identity/time/order/barcode), tear off or Continue → workspace. Verified end-to-end via `scripts/shot-receipt.mjs` (4 screenshots). Gotcha: sheet in-flow text needs `z-index:1` over the paper-SVG frame.
