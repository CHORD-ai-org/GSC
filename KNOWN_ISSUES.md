# KNOWN_ISSUES.md — Limitations and Unresolved Problems

Updated: 2026-12-05 (domain 05 design draft added; migration/postgres entries verified; taxonomy drift recorded; R&D map added).

## Resolved in Phase 01

| Issue | Resolution |
|---|---|
| Local PostgreSQL unavailable | Docker PostgreSQL chosen (`D-004`, `DECIDED`); container not yet started |
| Stack unconfirmed | Vite/React/TS/CSS Modules + `node:http` + Drizzle/PG + Vitest confirmed (`D-005`) |
| Prototype UI placement | standalone app + Overview-style section (`D-010`) |
| Object types unreviewed | five types finalized (`D-006`); Principle/Experience/Taxonomy deferred (`D-011`) |

No unresolved blocker prevents implementation.

## Resolved in Phase 02

| Issue | Resolution |
|---|---|
| Form layout | inline panels; no dialogs (`D-019`) |
| Keyword filter | case-insensitive substring over title + typed text (`D-020`) |
| Stance display | literal `supports` / `challenges` labels with `+` / `−` glyphs (`D-021`) |

## Resolved in Phase 03

| Issue | Resolution |
|---|---|
| Physical schema shape | `D-022` implemented as four tables |
| API contract modules and shapes | `D-023` implemented in `src/lib` and `server/router.ts` |
| Docker ports | API uses `8788`; Docker `55433` remains future-only |
| Test scope | `D-025` implemented: 16 tests + API/UI checks pass |
| Docker daemon unavailable | PGlite fallback active (`D-026`); data persists locally |

## Known gaps by design

| Gap | Reason | Revisit when |
|---|---|---|
| PostgreSQL adapter is not active | Docker daemon unavailable; PGlite fallback active | deployment or Docker availability |
| `ui-prototype/index.html` does not persist | earlier static prototype; live app is now the real client | not applicable |
| No permission system | Explicitly out of MVP | after Phase 05 |
| No semantic search / vector index | Explicitly out of MVP | demonstrated need |
| No WAM, Coworker, or LLM integration | Architectural independence | explicit request |
| No Thylas code changes | D-003 | integration phase |
| No automatic extraction or validation | Out of scope | explicit request |
| No task-aware Context Assembly | `CONTEXT_ASSEMBLY_DESIGN.md` is `PROPOSED`; current reads return projections or explicit views | after design review and first slice |
| No graph canvas | relation display is Outgoing/Incoming lists | explicit request |

## Reference-project drift — do not copy stale docs

| Topic | Detail |
|---|---|
| Thylas docs claim no dark mode | code has 3 themes (`src/styles/themes.css:62`) |
| Thylas docs claim IBM Plex Sans UI font | code uses Inter Variable (`src/styles/typography.css:12`) |
| Thylas docs list `--t-page:24/32` | code uses 20/28 |
| Thylas docs propose react-router 8 | code still uses react-router-dom 7.1.1 |
| Thylas `AGENT.md` references lowercase `thinking.md` | actual file is `THINKING.md` (Windows case-insensitive) |

Rule: `THYLAS_REFERENCE.md` records verified values. Re-check code before reusing any Thylas pattern.

## Resolved in Phase 04

| Issue | Resolution |
|---|---|
| Context View not implemented | explicit Knowledge Context with persisted members (`D-027`…`D-029`) |
| Context Space vs View boundary | `CONTEXT_VIEWS.md` |
| Context persistence | `contexts` and `context_members` tables |

## Backend Foundation — known limitations

1. **restore 覆盖模式**（D-074）：本机 safe-delete 钩子拦删除/改名 → restore 退化为「留档+覆盖」；旧关系文件（未知 OID）残留但被 PG 忽略。干净环境走 rename-aside 路径。
2. **幂等/限流为单进程存储**：多实例部署需共享存储（同 M1 限制）。
3. ~~postgres 适配器（O2-5）与软删除（O4-1）按 ROADMAP 时序未做~~ 已实现（2026-12-04 核对）：`DB_ADAPTER=postgres` + `DATABASE_URL` 可用；`items.deleted_at` 软删/恢复/回收站可用。剩余：postgres 生产 TLS CA 校验仍是 TODO（`server/persistence/client.ts`）。
4. ~~迁移无版本表~~ 已解决（2026-12-04 核对）：`0013_schema_migrations.sql` + `migrate.ts` 使用版本表，启动只跑 pending 文件；回滚演练仍未做。

## Documentation drift — 2026-12-04

1. `STRUCTURED_OBJECT_TAXONOMY.md` 仍列 5 种 object 类型；代码（`src/lib/items.ts`）已有 6 种，含 G10 的 `object.competency_question`。taxonomy 文档待补。

## Light Up redesign — known UX limitations

1. **拆分按内容中部段落边界**（非光标处）——「Split at cursor」为 deferred；语义上仍产生两个诚实的块。
2. **offset 不持久化**：Source 高亮只在本次审阅会话内有效；入库后详情页无原文定位（模型扩展归 PLAN-5 后续）。
3. 机器语义名仅 rule/agent 来源提示，非概率化置信度（按 spec 不编造质量分）。
4. 修复的回归：同源 POST 曾被 CORS 误拒（D-072）—— 已修 + 单测覆盖。

## M1 hardening — documented limitations

1. **限流为单进程内存桶**：多实例部署需共享存储（Redis 等）；X-Forwarded-For 不被信任（需 trust-proxy 配置）。
2. **SSRF 有 DNS-rebinding TOCTOU 窗口**：resolve-then-fetch；彻底关闭需按解析 IP 定制 fetch agent。
3. **GSC_INGEST_ALLOW_PRIVATE=1** 是开发/测试逃生舱，生产必须关闭（strict 模式拦环回/私网/元数据地址）。
4. **密钥是 keyfile 保护而非 HSM**：`.data/secrets.key` 与密文同机；跨机迁移需安全分发密钥。

## PLAN-8 (Meta Tags + User Profile) — open items

1. **C8-1 未做**：Agent 建议标签值（提案制）与 Detector 缺失/矛盾标签检查。标签赋值目前全人工。
2. **`domain` 与 Meta Tag 并存**（D-065）：两套分类机制；未来可将 domain 收编为 Project Association 标签后弃用。
3. 标签作用域的 `project:`/`context:` 前缀目前只存不解析（可见性按 PLAN-7 共享规则走，不按 scope 过滤）。

## Phase 05 — open questions and gaps

| Item | State |
|---|---|
| Visibility enforcement scope (D-063) | items + clusters enforced; contexts / proposals / sources remain single-user surfaces (any valid token in auth mode). PLAN-8 must extend ownership/visibility there. |
| Sharing roles (PLAN-7 B7-2) | only `view` / `add` exist; `edit` / `admin` and cross-user provenance display deferred. |

| Item | State |
|---|---|
| GSC Agent real model calls | proposer is stub-tested only — this environment has no LLM network/key. Set `GSC_LLM_BASE_URL`/`GSC_LLM_API_KEY`/`GSC_LLM_MODEL` in `.env.local` and use 「Agent 建议」 to verify. |
| listItems fields bug (fixed 2026-11-20) | `listItems` previously returned empty `fields` (no content join) — broke content keyword search (D-020) and detector similarity. Fixed; regression covered by detector tests. |

| Item | State |
|---|---|
| GitHub Sync real-network verification | adapter tested with stubbed fetch only — this environment cannot reach api.github.com. Run `Sync now` against a real `owner/repo` + token when network is available. |
| Notion / Drive / X sources (PLAN-3 B3-1) | blocked on OAuth app credentials + network; connect form accepts them but sync returns a contract error until adapters land. Brand logos are letter badges until official assets can be vendored. |
| Migration idempotency | migrations re-run every startup; files 0002–0004 now use `IF NOT EXISTS` — keep new migrations idempotent. |

| Item | State |
|---|---|
| Canvas entry point (Q1) | Default: not a sidebar row; opened from Overview 「画布预览」 and `Ctrl+O`. Overview opens the canvas window (empty state); the empty state's 「画布预览」 activates the card grid. Confirm placement if a sidebar row or separate window is wanted. |
| Sync placement (Q2) | Default: `ORGANIZATION` group (Contexts, Sync). Alternative: bottom cluster with Settings/Documentation. |
| Composer submit without an LLM (Q3) | Captures text as `raw.document` with `source_label` `composer:<mode> · <model>`. Model inference is `DEFERRED` (`D-033`). |
| "Rym" spelling (Q4) | Copied literally from the design board; rename when a real model list exists. |
| Mic button | Visual only; no voice capture. |
| Page-switch mosaic animation | Plays via CSS overlay; not visible in static screenshots (see `ui-prototype/shots/`), verified by code review and build. |
| `favicon.ico` | 404 in dev server console; cosmetic only. |

## Risks to watch in Phase 06

1. Claiming scenario success without observed results.
2. Treating explicit Context Views as dynamic Context Assembly.
3. Adding permissions or Coworker concepts before requested.
4. Silent import of Thylas runtime code or tokens.
5. Adding types or retrieval features not required by scenarios A–D.

## Light Up UX audit — 2026-11-20

These are current implementation gaps found by code review and screenshot inspection. They are not new product scope; see `plans/LIGHT_UP_UX_ARTISTRY.md` for the optimization brief and local-agent prompt.

| Issue | Impact | Required direction |
|---|---|---|
| `isFastPath` is tested but not wired into Composer/Light Up | the stated two-line Enter fast path is not actually implemented | one shared pure rule used by UI and tests |
| Agent suggestions overwrite `row.title`; classification and rationale are discarded | machine interpretation is not visibly separated from user confirmation and does not enter the proposal trail | show suggestions as proposals/decision layers before final persistence |
| Segment persistence is sequential and non-atomic | a failure can leave a partial batch and retry can duplicate items | all-or-none batch persistence with retry-safe behavior |
| Multiple files/segments can share one `sourceLabel` | source provenance is lost or incorrectly merged | carry source metadata per segment |
| Review content is truncated to 400 characters | the original cannot be fully inspected at every step | full-content expandable source/chunk view |
| Proposal queue rows overlap and expose raw UUIDs | review queue is hard to scan and trust | stable layout, target titles, secondary IDs |
| Text-file import creates one row per file without segmentation | conflicts with the long-document chunking promise | segment normalized text per file; state PDF/OCR limits honestly |
| URL extraction ignores the fetched title | strongest naming/provenance cue is discarded | retain title, canonical URL, text and label in the source snapshot |
| `generate()` clears the original input | source context disappears between intake and review | keep an immutable Source Snapshot |
| Draft row keys can collide when batches are appended | edits can target the wrong row | use stable unique draft ids |

Current verification note: `npm run check` passes. `npm test` could not start in the managed sandbox because Vitest/esbuild attempted `spawn EPERM`; this is an environment/tooling limitation, not a recorded test failure. Re-run tests in the approved execution environment before claiming verification.

## 2026-11-22 — 运维与分页过滤两则（V1 执行期发现）

1. **local_user_id 绑定劫持可见性**：`POST /api/users` 首个用户会写入 `local_user_id`
   （storage/settings.ts），此后无 token 请求以该用户为 viewer，其名下无数据时 `/api/items`
   列表为空（total 有数、items 空）。历史 hint 检查脚本（`.workbuddy/tmp/hint-*.mjs`）会走
   onboarding 创建新用户并可能改写绑定。恢复法：DELETE 该用户自动解绑。
2. **可见性过滤在分页之后**：`GET /api/items` 先取页再按 visibleItemIds 过滤，某页全为
   不可见条目时出现「items 空但 next_cursor 非空」的假空页。多用户数据共存时影响观感；
   属既有行为（T202 分页 + PLAN-7 可见性叠加），修法是过滤下推到查询层（后续择机处理）。

## 2026-11-23 — 决策号撞号（双并行流独立追加，已修复）

两条并行工作流（Phase 07 里程碑流 / UI-后端优化流）各自向 DECISION_LOG.md 追加决策，出现
D-092、D-093 双占。已将 Phase 07 侧的两条重编号为 **D-097**（V4 集成验收）与 **D-098**（M5），
并在条目内注明原号。注意：优化流的 D-095 与 D-097 记录同一 V4 里程碑（各线视角）。
防复发：追加决策前先 grep 号段最大值，或改用带前缀的号（如 P7-xx / OPT-xx）。

## 2026-11-23 — PGlite 强杀损坏事故（已恢复为新库）

`taskkill /F` 强杀 API 进程导致 `.data/pglite` 损坏（残留 postmaster.pid + 深层损坏，WASM 库
Abort 拒启）。已保全残骸 `.data/pglite.corrupt-20261123`（**未删**），开发库迁至 `.data/pglite-v2`
重建；17:47 前的开发数据不可恢复（11-20 有旧备份 `pglite.replaced-*` 但太旧）。教训与对策：
① 停 API 用温和方式（让进程自然退出/关 stdin），别 kill -F；② PGlite 是单写者，进程被并行
脚本（如 ui-checks.mjs）同时打开也会冲突——**这正是 LOCAL_SIM 走 Docker PG 的直接理由**，
compose 起套后开发/模拟都不再碰 PGlite。

## 2026-11-23 — G2 采集闭环实测发现（已修 2，记录 1）

1. **LLM 契约偶发包壳**（已修）：suggestForChunks 期望数组，mimo 偶回 `{suggestions:[…]}`
   致「Agent reply is not an array」→ 提案静默跳过。已改为容忍对象包壳数组。
2. **归块幻觉 id 违反外键**（已修）：proposeBlockAssignment 的 LLM 偶回非库内 item id，
   createProposal 插入 FK 失败。已加未知 id 守卫 + prompt 明示"完整复制 [] 内 id"。
3. **codex rollout JSONL 非稳定 API**（记录）：`~/.codex/sessions/**/rollout-*.jsonl` 字段
   可能随版本漂移——收割器尽力解析，漂移时该轮静默跳过（不炸会话）；升级 codex 后需回归。

## 2026-11-23 — 三端真跑验收发现（环境阻塞 2 + 记录 1）

1. **opencode 插件双加载器契约**（已适配）：本机 opencode 同时跑 V1/V2 加载器——V1 要求
   `export default { server() }`，V2 要求 `{ id, setup }`，缺任一即拒载。gsc-push.js 已做
   双导出兼容（两加载器均验证加载干净）。用户自己的 spark-autostart.js 仍是旧契约（拒载，
   其本地 llama 侧车随之失效）——待用户决定是否升级该插件。
2. **codex notify 槽已占用**（已适配）：Codex Desktop 的 computer-use 钩子占槽——已用
   notify-dispatcher.mjs 链式透传（原钩子行为保留，配置已备份）。
3. **无头会话环境阻塞**（记录）：`codex exec` 在本机无头挂死（自定义 cc-switch provider 疑不
   响应）；`opencode run` 同样挂死（疑 spark 侧车等待循环）。链路已用合成事件+真实 rollout
   证明；真轮末触发留待用户日常使用自然验证（notify/session.idle 均为标准机制）。

## 2026-11-24 — 文档漂移：MEMORY_TAG_MODEL.md 不存在

记忆/规划中引用的 `MEMORY_TAG_MODEL.md`（M6「重构」对象）在仓库中不存在——Meta Tag 设计
实际位于 `DOMAIN_MODEL.md §5`（D-064…D-066）。引用一律以 DOMAIN_MODEL 为准；
`META_TAG_SYSTEM_V1.md`（11-24，PROPOSED）为新设计入口。

## 2026-11-25 — PGlite 强杀损坏事故·第二次（v2 报废，v3 启用）

`.data/pglite-v2` 深层损坏（WASM Abort 拒启；清 postmaster.pid 急救无效），元凶仍是
`taskkill /F` 强杀 API（11-24 为换代码重启所为，违反上条教训①）。残骸**原地保全**
`.data/pglite-v2`（被某不可见句柄占用，rename 失败，留原位即为保全）；开发库启用
`.data/pglite-v3`（全新空库，15 迁移自动建齐）。11-23 17:47 后至 11-25 08:40 的开发数据
不可恢复。**教训补强**：重启 API 的正确姿势=找 PID 后 `taskkill /PID n`（无 /F，温和退出）
或等进程自然结束；PGlite 数据只有 `npm run backup` 快照能救——**重要节点先 backup**。

## 2026-11-29 · PGlite 数据目录碎片化：默认目录是残骸，`npm run api` 静默 Aborted

- **现象**：`npm run api` 起不来，PGlite `RuntimeError: Aborted()`，真实报错被 WASM 包源码
  转储淹没（需 `debug:3` 才见 `PANIC: could not locate a valid checkpoint record`）。
- **根因**：config 默认 `./.data/pglite` 实为 11-23 强杀残骸（pg_control `last known up
  2026-11-23 06:39 UTC`）；真实开发数据分散在 `.data/pglite-api`（正主：27 items / 7 会话 /
  5 users）与 `.data/pglite-billing`（11-29 13:51 测试实例）。实例被强杀后各目录留
  postmaster.pid 残锁（内容为负 PID -42）；清残锁对**活库**有效、对残骸无效（与 11-23/11-25
  两次事故结论一致）。
- **已做**：`.env.local` 追加 `PGLITE_DIR=./.data/pglite-api`（只追加未覆盖）；API 恢复启动，
  数据完好。残骸目录按惯例保全未删（`.data/pglite`、各 `postmaster.pid.stale-*`）。
- **待决**：目录归一（pglite-billing 数据并入正主或弃用）；`.data/pglite` 残骸的最终处置；
  强杀收尾时先停 API 再动库（事故元凶仍是 taskkill/进程树清理）。


## 2026-11-29 · LLM 配置源分裂（RESOLVED — D-127 / E1）

- **现象**：设置页存 mimo 坏 key → `/api/llm/check` 401，但 agent 走 env 的 DeepSeek 实际成功；
  「界面说不能用、系统一半正常跑」。
- **已修**：`28fe351` —— 请求入口解析一次 effective config 注入 ctx；世代缓存写即失效；
  `key_set` 与 `key_verified` 分离，UI 显示「已配置」与「已验证」。
- **状态**：已解决（非现存阻塞）；旧快照保留在 GOALS_2026-11-23.md 作为历史。

## 2026-12-02 — 后端巡检发现并修复：提案终态可被重复裁决

- 症状：`POST /api/v1/proposals/:id/resolve` 对已 accepted 的提案再发 rejected 返回 200，
  终态可被翻转，events 留痕混乱。
- 根因：`server/repo/proposals.ts` 的 `resolveProposal()` 无条件 UPDATE，不检查当前 status。
- 修复：条件更新（仅 pending）+ `checkProposalPending()` 只读守卫；router 返回 409 conflict。
- 验证：server/agent/agent.test.ts 新增测试；真机 200 → 409 → 409；全量 349 passed + 1 skipped。

## 2026-12-04 — 官网（site/）的已知边界

- **字体依赖外网**：Inter / Noto Sans SC / IBM Plex Mono 走 Google Fonts；断网或墙内不可达时回落
  系统栈（PingFang/雅黑），版式不塌但字形会变。若要长期稳定，后续自托管 WOFF2。
- **图集是示意**：Research Atlas 的状态与问题数写死在 `index.html` 的 data-* 上，不是 `/api/v1/clusters`
  的真实读数。要做成活的需加一个只读拉取（云端才有数据，本地库是空的）。
- **未接部署**：站点仍是 `site/` 三文件 + 本地静态服务（8099）；域名、构建、缓存策略都没动。
- **移动端图集降级**：≤640px 用索引列表替代地图（圆的 px 尺寸在 350px 宽里必然重叠），
  这是设计选择，不是待修 bug。
- **产品预览的规模数字是示意**：条目名称取自本仓库真实材料，块数/条数不是实时统计。

## 2026-12-05–06 — 交互式研发视图（项目 artifact）的已知边界

- **标记只在本机**：`tasks-dashboard.html` 的完成标记存 `gsc-task-atlas-v1`，
  `tasks-checklist.html` 存 `gsc-task-list-v1`，`research-plan.html` 的关注标记存
  `gsc-rd-plan-focus-v1`。三者都只在本机浏览器，不写仓库、不跨设备同步，也不代表项目状态；
  三页的标记互不影响。
- **状态是静态快照**：13 个领域的状态、计数、阶段和「下一步」来自 2026-12-04/05 的
  `docs/rd-map/`；代码或文档变化后需同步。
- **三页计数口径不同**：`tasks-dashboard.html` 的状态计数只算 13 个领域（8 / 3 / 2）；
  `tasks-checklist.html` 把 5 个研究实验按关联领域计入，所以是 11 / 5 / 2；
  `research-plan.html` 只列 13 个领域（8 个部分落地 / 3 个早期 / 2 个未开始），
  不按实验重复计数。三页都对，但不要直接对比数字。
- **字体策略不同**：`tasks-dashboard.html` / `tasks-checklist.html` 的 Inter / Noto Serif SC /
  IBM Plex Mono 走 Google Fonts，离线回退系统字体；`research-plan.html` 只用系统字体，
  没有外部请求，完全离线可读。
- **打印长度**：`research-plan.html` 打印时展开全部领域细节，PDF 约 22 页；适合归档，
  不适合快速浏览。需要短版时用屏幕筛选或只看关注。
- **不是批准计划**：三页都明确标 `PROPOSED`；勾选、关注、排序或复制清单不改变任何决策状态。

## 2026-12-06 — R&D 工作区的已知边界

- **工作区不等于证据**：`research/rd/` 目前只有方法论、规则、索引和模板，0 个实验、0 次运行；
  没有任何领域因此升级状态，也没有「已完成」的研究结论。
- **git 分支不等于 OpenResearch 节点**：`experiment/rd-foundation` 是本地 git 分支；
  OpenResearch 实验树仍为空。项目还没有固定 run command，因此没有创建 orx baseline 节点。
- **校验器只查结构**：`npm run rd:check` 检查必需文件、实验目录命名、实验卡字段、状态词、
  重复 ID 和相对链接；它不判断假设是否可证伪、指标是否合理、样本是否足够。
- **模板不是实验**：`research/rd/templates/` 里的内容是待填模板；复制后必须替换占位符，
  否则实验卡只是空壳。
- **大日志不进仓库**：原始日志、大体积数据、模型输出应放项目 artifact；仓库只留索引。
  `.gitignore` 已忽略 `research/rd/experiments/*/logs/` 与 `tmp/`。
- **分支同步状态**：`origin/experiment/rd-foundation` 已存在；截至 2026-12-07 本地最新提交
  领先 origin 2 个，未手动 push。GitHub publication 未启用。
- **地图仍为 PROPOSED**：研发工作区是 `ACTIVE` 流程，不代表 13 个领域或启动顺序已批准；
  领域 05 设计稿仍为 `PROPOSED`，评审前不改代码。

## 2026-12-07 — 论文汇总与 AlphaXiv 的已知边界

- **还没有论文**：`research/rd/paper/` 只有计划、outline、claim ledger、引用规则、AI
  disclosure 模板和投稿检查；没有 `paper.tex`、没有 PDF、没有 AlphaXiv 提交。当前 1 个
  `ANSWERED` 实验（`RD-01-001`），但仍是 0 条引用 / 0 个 `SUPPORTED` claim。
- **一篇论文，不是十三篇**：13 个领域贡献 section / claim / 实验 / 图表；没有 claim 的实验
  是 orphan，不能进入论文。`CLAIM_LEDGER.md` 是唯一桥。
- **没有 L4 不写效果结论**：设计稿、fixture、demo、单次运行都不能支持「更好」；负结果也要
  进正文或附录。`paper.tex` 等 P3 门再创建，避免无结果空壳。
- **AlphaXiv 轨道未最终确认**：GSC 很可能属于 AI Track（AI 写 / AI 跑实验），但最终以
  `AI_DISCLOSURE.md` 的实际填写为准。不能为了走 Human-written track 而把 AI 工作写成人类完成。
- **screening 不是同行评审**：AlphaXiv 只检查是否属于平台、是否重复/垃圾/非学术，不保证结果
  正确；内部 claim / evidence / 复现审核不能省。提交可能被拒，需记录理由并重新上传。
- **元数据与许可未定**：标题、作者、顺序、分类、许可证（候选 CC BY 4.0）都还是 `OPEN`；
  提交前必须由作者确认。不能编造作者、标题或 AI disclosure。
- **引用未开始**：`REFERENCES.md` 只有主题与规则，0 条已确认引用；不能编造引用，也不能用
  Related Work 代替 Results 证据。
- **校验器边界**：`rd-check` 只检查 output / Claim ID / Paper section 是否存在，不判断 claim
  是否真实、证据等级是否达标、图表是否可复现。
- **提交机制依赖 AlphaXiv MCP**：上传 PDF（≤ 50 MB）→ `pdfId` → `publish_paper` +
  `ai_disclosure`；最多等待约 80 秒。一个上传只能提交一次；修订用新版本。具体步骤见
  `research/rd/paper/SUBMISSION_CHECKLIST.md`。

## 2026-12-07 — RD-01-001 的已知边界

- **只覆盖一个对象类型**：组合不变量测试用 `object.concept`；其他 object 类型共享表结构，
  但没有逐个跑同一场景。
- **PGlite，不是 PostgreSQL**：测试证明当前本地 adapter 的 wiring；PostgreSQL 差异未覆盖。
- **C1 仍是 L3 / IN_PROGRESS**：这是结构不变量测试，不是 L4 对照实验；不能写成
  「信息模型已被证明优于…」。
- **成员事件缺口**：Context / Cluster 成员增删当前不写 `events`；本实验不声称有历史。
- **类型不可变靠路径约束**：`updateItem` 不暴露 `type`，但没有命名的不变量校验；如果未来
  加入批量导入/迁移路径，需要重新检查。
- **全量套件有 1 个既有失败**：`integrations/gsc-push.test.ts` 在导入阶段 `SyntaxError`，
  0 test；其余 90 个文件 / 393 tests 通过，1 skipped。未改该文件。

## 2026-12-07 — RD-01-002 的已知边界

- **Raw 不可变已修复并覆盖 4 个类型**：`updateItem` 改用 `editableFieldsForUpdate`；预跑
  4 个 Raw 失败，修复后 10/10 通过。PostgreSQL adapter 仍未验证。
- **项目定义不再覆盖 Raw 原文**：`project_brief` 锚点改为 `object.concept`；旧 Raw 锚点生成
  derived concept。生成的 concept 不会自动成为 Cluster 成员（旧锚点也没有）。
- **invalid status transitions 未覆盖**：Raw → `superseded`、Object → `archived` 仍可能被
  `updateItem` 接受；这是下一个 lifecycle 实验。
- **全量套件只剩 1 个既有失败**：`integrations/gsc-push.test.ts` 导入期 `SyntaxError`；
  91 个文件 / 403 tests 通过，1 skipped。
- **C1 仍是 L3 / IN_PROGRESS**：全类型 + Raw 不可变是结构证据，不是 L4 对照或真实任务效果。

## 2026-12-07 — RD-01-003 的已知边界

- **状态守卫覆盖 PATCH + repo**：Raw/Object 的非法 status 被拒绝，合法转换保留事件；
  proposal/import 等其它写路径没有逐条审计。
- **状态图未完整定义**：`outdated` 是允许状态，但何时从 `active` 进入 `outdated`、如何回到
  `active`，没有正式转移图；本实验只做类型词汇边界。
- **PGlite only**：PostgreSQL adapter 未验证。
- **全量套件仍只有 1 个既有失败**：`integrations/gsc-push.test.ts` 导入期 `SyntaxError`；
  92 个文件 / 407 tests 通过，1 skipped。
- **C1 仍是 L3 / IN_PROGRESS**：生命周期守卫是结构证据，不是 L4 效果结论。

## 2026-12-07 — RD-02-001 的已知边界

- **PGlite 目录备份 only**：`db-backup` 是目录拷贝；PostgreSQL 的 `pg_dump`/恢复路径未验证。
- **无并发写入**：备份时没有活跃 writer；生产一致性/备份窗口未测。
- **资产未纳入**：本次 `STORAGE_DIR` 不存在，未覆盖大文件/资产原件。
- **无跨版本迁移**：恢复后没有验证旧备份在新 schema 上迁移。
- **关系/成员墓碑缺失**：端点删除后关系级联消失，历史只能靠事件推断。
- **C9 仍是 L3 / IN_PROGRESS**：这是最小恢复闭环，不是生产备份保证或 L4 效果结论。

## 2026-12-07 — RD-03-001 的已知边界

- **只覆盖 batch 路径**：URL/file/Drive/Dropbox adapter 未全部收敛到同一个 Envelope。
- **chunk → raw 未逐条断言**：规则/语义切块的边界稳定性仍未证明。
- **proposal → chunk/raw 未统一**：block assignment 提案有 `target_id`，但没有统一
  `source_ref` / `snapshot_id`。
- **失败状态缺失**：batch block assignment 失败只 `console.error`；没有 `failed` snapshot 契约。
- **去重误杀风险**：同 `content_hash` 但语义不同的模板实例可能被跳过。
- **C10 仍是 L3 / IN_PROGRESS**：batch 幂等回归不是跨 adapter 或 PostgreSQL 结论。

## 2026-12-07 — RD-04-001 的已知边界

- **9 字段只实现 5 个**：Subject/Scope/Purpose/Owner/Members 已有；Boundary/Freshness/
  Access/Relations 仍是 `PROPOSED` 或缺口。
- **两个消费者是模拟**：测试用两次 `getContext` 代表两个任务，不是两个真实任务，也没有任务维度。
- **Context 级 shares/ACL 未实现**：`shares` 当前 scope_type 只有 cluster；不能把 Cluster share
  当成 Context share。
- **成员事件缺失**：Context 成员增删不写 `events`，历史只能从当前成员推断。
- **生命周期缺失**：无 draft/active/archived/merged，无合并/拆分。
- **PGlite only**：Context 约束未在 PostgreSQL 验证。
- **C2 仍是 L3 / IN_PROGRESS**：显式成员/多消费者通过，不等于完整 Context Contract 或 L4 效果。
- **全量套件 95 files / 416 tests 通过，1 skipped**：仍有既有的 `integrations/gsc-push.test.ts`
  导入失败；`backup-restore.test.ts` 在并行负载下曾超 20s，已单独设 60s 并重跑通过。

## 2026-12-07 — RD-04-003 的已知边界

- **Freshness 只是纯分类器**：`contextFreshness` 未接入 `ContextDTO`/API/projection；Agent 还
  读不到 `as_of`/`stale`。
- **没有产品 TTL 默认值**：caller 必须提供 `staleAfterMs`；不能把某个 7 天值当成产品承诺。
- **只覆盖分类逻辑**：7 tests 是 L2 单元证据，不是真实任务/Agent 使用效果。
- **时间依赖**：分类依赖 `Date.parse`/`toISOString` 的时区/格式行为；跨系统时钟漂移只覆盖
  `asOf < updatedAt` 一种。
- **3 个计划卡未跑**：`RD-04-002` Boundary、`RD-04-004` Access、`RD-04-005` Relations 仍是
  `PLANNED`；不要把它们当成已完成。
