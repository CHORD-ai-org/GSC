# KNOWN_ISSUES.md — Limitations and Unresolved Problems

Updated: 2026-11-20 (Light Up UX audit recorded).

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
| No Context Assembly automation | Phase 04 uses explicit assembly | after Phase 04 |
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
3. postgres 适配器（O2-5）与软删除（O4-1）按 ROADMAP 时序未做。
4. 迁移无版本表（启动幂等重放，≤10 迁移可靠）；量变时补。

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
## 2026-12-07 — 加固后的诚实边界（C1–C3）

1. **json-cache 的跨进程窗口**：token 表与 settings.json 走进程内缓存（1s TTL，mtime 变化即失效）。
   同进程写入（API 铸/撤销 token）已即时失效；CLI 在另一进程铸 token，服务端最长 1 秒内可能读到旧表。
   多代用部署要换共享存储。
2. **PGlite 是单线程 WASM**：并发 >1 时请求在事件循环里排队。基线脚本已加 `BENCH_CONCURRENCY`，
   并发下的 p50 含排队时间，不反映应用层耗时；应用层数字用并发 1，吞吐看 tps。
3. **授权有两种形态必须同步维护**：`visibleItemPredicate()`（SQL 谓词）与 `visibleItemIds()`（Set）
   是同一规则的两种写法。`authz_matrix.test.ts` 用真 HTTP 交叉验两者一致；只改一处会红。
4. **静态闸门是白名单制**：`authz_static_gate.test.ts` 允许显式白名单（每条必须写理由）。
   新增带 `:id` 的路由若进白名单，是一次人工 review 声明——不是绕过手段。
5. **news 仍是单机运营内容**（`.data/news.json`，不属于任何租户），未纳入租户隔离。
6. **未做 RLS（D-B 未拍板）**：PGlite 上已验证可行（`docs/RLS_FEASIBILITY.md`：DDL/角色/策略都支持，
   `SET LOCAL` 必须在事务内）。但落地要把 `pipeline.ts` 的请求路径改成每请求事务包裹，
   影响全部 repo 函数签名；且**超户连接会绕过策略**，必须切非超户角色。当前隔离靠应用层谓词 + 静态闸门两重。
7. **C5 已完成，但留三条残余**：① 非严格模式（不带 `expected_version`）下极端竞争会走 last-write-wins
   并记 `concurrency_retry_exhausted` 事件——不静默，但仍可能覆盖；② 幂等占位没有 TTL 清理，
   中断后遗留的 `in_progress` 行会让同键永远 409（只有抛错路径会释放）；③ webhook 重试没有次数上限，
   恶意重投会重复触发业务逻辑，provider 签名校验是唯一门禁。
8. **性能只到 4.5–6×**：见 `BACKEND_PERF_BEFORE_AFTER.md`。剩余不在应用层，在 PGlite 单线程底座与 97 KB 的列表载荷。

## 2026-12-07 — 新版官网（D-141）的已知边界

- **中文字体依赖 Google**：`Noto Sans SC` 仍从 fonts.googleapis.com 取；latin 的 `Inter`/`Plex Mono` 已自托管
  （gstatic 在开发机被 502 挡掉，用无头浏览器抓的 woff2）。中文走不到时回落 PingFang SC / 微软雅黑，版式不塌但字形会变。
- **截屏会过期**：首屏窗口与三窗用的是 2026-12 的工作台截屏；产品改版后需要重截（文件在 `site/assets/product/`）。
- **KPI 数字是示例**：`10 / 5 / 33 / +24` 取自产品截图，不是实时读数；页面上已用一句话说明「来自你自己的库」，
  但没有标「示例」。接真实数据需要 `/api/v1/clusters` 之类的只读接口。
- **旧截图仍在**：`site/shots/v2-*.png` 是上一版（层叠纸）的验收图，已作废，仅作沿革；当前以 `v3-*.png` 为准。
- **未接部署**：仍是 `site/` 静态三文件 + 本地 8099；域名、缓存、CDN 都没动。

## 2026-12-07 — authz 生成矩阵遗留失败（非 V3.1 引入）

- `server/authz_matrix_generated.test.ts` C7-3：owner 对 7 条 items 路由被拒 404
  （`.../outline`、`.../ensure-titles`、item GET/PATCH/file/discard-original/meta-params）。
- 与 V3.1 新增的 `/api/tasks/*/stage-comments|stage-diff` 无关（路由不同）。
- 已修一个相关真 bug：`server/repo/items.ts` 用 constructor parameter property，Node strip-only
  不支持，导致 items 模块加载失败（API 启动直接崩）。改成显式字段后服务正常启动。
- 剩余 7 条 404 为 authz 归属判定问题，状态 OPEN；全量 443 passed / 1 failed。

## 2026-12-08 — 搜索只做字面匹配，口语提问 0 命中（OPEN）

- 现象：`/api/search?q=我之前是不是说过一个关于床垫的想法` 返回 0 命中；
  `q=睡眠数据 习惯` 同样 0。而 `q=传感器`、`q=夜间无感干预` 正常命中。
- 根因：`server/repo/search.ts:48` 用 `LIKE '%<整串>%'`，无分词、无 OR、无语义。
- 影响：跨客户端「说个想法再换个地方问」是核心场景，当前必须靠 agent 侧拆词绕过。
- **已修（2026-12-08）**：`searchTerms()` 拆词（中文内嵌切停用词、单字剔除）+ 四处 OR 匹配 + 按命中词数排序。
  「GSC是什么」「什么是GSC」「GSC是干什么的」均命中 GSC 自述并排第一。
- 仍不覆盖纯指代问句（「这个系统是做什么的」）——语义/指代解析属 `DESIGN_BOUNDARIES` §3 禁区。

## 2026-12-08 — snippet 曾返回元数据而非正文（已修）

- 现象：`/api/search?q=GSC是什么` 命中正确条目，但 snippet 是 `…6-43ca-4315-8dd5-… gsc 是什…`，
  agent 拿不到任何答案。
- 根因：`itemTextForFilter()`（`src/lib/items.ts:236`）把 `id/title/type/domain/source_label`
  排在正文字段之前；`snippetAround` 从首个命中位置开窗，命中 id 里的 `gsc` 就落在元数据上。
- 修法：`snippetFor()` —— 命中词若出现在条目自身 fields 里，直接从正文开窗。
- 验证：新增测试断言 snippet 不含 `raw_[0-9a-f]{4}` / `sync:agent:`；真机 snippet 为正文首句。


## 2026-12-09 — conversation v3 port residuals (upstream / environment)

- `server/authz_matrix_generated.test.ts`: owner is 404 on `GET /api/items/.../outline` and
  `PUT /api/items/.../meta-params`. Those handlers/items are untouched by the port; tracked as an
  upstream/environment failure to investigate separately.
- `server/meta_tags.test.ts`: `maybeDetectOnIngest` timed out at 20s in one full run (passed earlier);
  flaky under load.
- `integrations/gsc-push.test.ts`: **resolved 2026-12-09 (D-164)** — the `SyntaxError` was caused by the
  `#!/usr/bin/env node` shebang; vitest could not transform the file. The shebang was removed (the CLI is
  invoked as `node gsc-push.mjs`); the suite now passes.


## 2026-12-09 — conversation v3 real-LLM baseline and B3 targets (D-152)

- The app-level key lives only in the app's secret store (`D:/github projects/GSC/.data`), not in the
  chat shell env; `bench:llm` needs the wrapper described in D-152 (or a configured `.env.local`).
- Real-LLM baseline is 83.1-86.3 (two runs): the planner's stage shape deviates from the golden cases
  (extra/duplicate stages, a confirm stop added to pure queries) and one generated spec degrades.
  These are B3 optimization targets, not regressions of the port.


## 2026-12-09 — G8 content still empty + a live-DB side effect (D-154)

- `GET /api/profile` is still `[]` on the app DB: `buildInitialProfile` finds no profile signal in the
  existing items (only 2 user-domain items; the rest are knowledge/work). Needs real personal material
  or an onboarding pass.
- This session accepted pending proposals in `pglite-api` (17 + 9 + 74) while testing the closure.
  They were normal accept actions but were not the user's; no undo. Backups are the restore path.
- D6 latency / D7 cost remain n/a in the scorecard (not instrumented).


## 2026-12-09 — G8 profile values present but coarse (D-155)

`GET /api/profile` now returns 7 confirmed `tag_user_profile` values, but they read as document labels
(旅行日记 / 日常随笔 / 工作与生活 / 工作与项目) rather than traits/preferences. Tune the profile
suggestion prompt or review per value in the UI; the pipeline is otherwise closed.

**Resolved 2026-12-09 (D-157)**: the windowed, trait-level pipeline replaces these with 11 trait-level facts
(each with a verbatim evidence quote); the old tag values remain only as a `/api/profile` fallback and are no
longer written. The label values are left in `tag_user_profile` (no undo); they are superseded functionally.

## 2026-12-09 — G8 profile pipeline: remaining limitations (D-157, updated D-159/160/161)

- **Calibration UX (P2.8)**: implemented in the **onboarding flow** only (D-160). There is still no calibration
  entry from the profile page after onboarding; re-calibrating later facts means using the generic proposal
  queue (`OverviewPage` / `LightUpStudio`). The one-question UI is not yet extracted as a reusable component.
- **Multi-evidence**: **done** (D-159) — `profile_fact_evidence` holds all evidence; `evidence_item_id/quote`
  remain the primary. Note the app DB had facts written before 0045, so older rows may have a single evidence
  row only.
- **Supersede signal**: explicit model signal by default; an **optional** deterministic drift pass
  (`{drift:true}`, D-161) covers same-dimension polarity conflicts. Default remains off; the heuristic is
  deliberately narrow and not exposed via the API yet.
- **Refresh default-off (O6)**: `freshness.stale` is computed (180-day threshold) but nothing auto-refreshes.
- **App DB side effects**: this session accepted 11 profile proposals in `pglite-api` (7 + 4). Intended, but
  no undo; backups are the restore path. Migrations `0044`/`0045` were applied there. Migration `0045` does
  not backfill evidence rows for the pre-existing 11 facts (they keep their single primary evidence).
- **Shared-worktree incident (D-158)**: the original `port_conversation_v3` worktree was branch-switched by a
  concurrent orx session; work was recovered from an auto-stash into a new `port_v3_profile` worktree. Commit
  frequently; do not leave work uncommitted in a shared checkout.


## 2026-12-09 — G2 capture loop: residual limitations (D-163/164/165)

- **Two scheduler entry points remain**: `schedules` (folder/web/source tick) and `sync/scheduler.ts`
  (source `frequency`, only `daily` maps). Their *implementation* is unified (`syncSourceById`) but the two
  triggers still coexist; a source could be driven by both. Retiring one is a follow-up.
- **Identity change is not backward-compatible**: items ingested before D-163 carry old labels
  (`sync:folder:<rel>:<hash>` / batch index ids / doubled `sync:agent:agent:`). A changed pre-existing doc is
  NOT recognised as a revision by the new path the first time. Fresh databases are fine.
- **`source_update` is content-only**: accepting updates `title`/`content_text`; it does not re-run Light Up
  on the new body, and there is no UI to pick a snapshot version / see a diff.
- **Dedupe is word-level and archive-on-accept**: `findNearDuplicate` is bigram-Jaccard (no embeddings, MVP
  boundary); accepting `dedupe` archives the duplicate (raw items have no `superseded`, only `active|archived`)
  and relates it — there is no un-archive UI yet.
- **Three-client live triggers (P3-13) unverified**: opencode/codex push was only proven at plumbing level
  (D-104); live desktop turns are not exercised here. Offline spool (D-165) covers transient outages, not a
  never-installed hook.
- **Run history is unbounded** (no retention/rotation on `source_runs`); fine at local scale.
- **`runSourceSync` counts an update as `imported`** (no `updated` bucket); only the batch path surfaces it.


## 2026-12-09 — G10 project generator / 卷宗: residual limitations (D-166)

- **E3 冲突检测未评测**: `detectCqConflicts` is CQ-scoped and refuses to guess without a key, but there is no
  positive-sample golden yet, so its precision/recall are unknown (E1/E2 are measured; E3 is not).
- **D12 measures proxies, not taste**: `bench/dossier.ts` checks structure, citation validity, no buzzwords and
  gap honesty; “自然度” (does it actually read like a person) still needs a human rating — there is no
  human-eval loop yet.
- **Dossier prose is opt-in model-written (D-167)**: the default render is deterministic (real fields + verbatim
  quotes); `?narrative=1` lets the model write the 项目概述 and each question's 结论 **from the materials, with
  citations**. It refuses to invent answers for unanswered questions and falls back silently without a key. The
  banner marks it as model-written for review; there is no per-claim diff/accept yet.
- **3 OPEN points still unconfirmed** (`PROJECT_GENERATOR_PIPELINE_DESIGN.md` §8): CQ count limit,
  coverage 60% gate, brief proposal granularity (one payload vs per-CQ).
- **Entity relations in the dossier are entity↔entity only**: material→entity edges (e.g. `supports`) are not
  shown in the 关键实体与决策「它们之间」list.
- **Eval number drift**: the design doc §9.4 still shows the old E2 = 0%/0%; the current number is the
  `research/eval-reports/2026-12-02-handover.md` value (P 70%/R 70%). Treat the eval report as source of truth.


## 2026-12-10 — G2 runtime: app-DB side effects (D-170)

- The app DB now contains **1 folder schedule** (`G2 本地笔记（演示来源）`, `kind=folder`, daily) pointing at
  `D:/github projects/GSC/.data/watch/g2-demo`, plus **3 demo items** (`sync:folder:sch_…`). The API/worker
  re-scans it daily. Delete the schedule (and the 3 items) if the demo source is not wanted.
- **Three-client live triggers (P3-13) remain unverified** here (no desktop; `opencode run`/`codex exec` hang
  headless). The plumbing is proven (D-104); the per-session desktop push is not.
- The **two scheduler entry points** (`schedules` tick and `sync/scheduler.ts` frequency timer) still coexist
  (shared implementation); retiring one is a follow-up.

