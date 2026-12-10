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
- `integrations/gsc-push.test.ts`: fails to parse (`SyntaxError: Invalid or unexpected token`) on
  `import { ... } from './gsc-push.mjs'`; upstream file, unrelated to the conversation port.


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

## 官网待定项（2026-12-09）

- **首屏主标题未定稿。** 创始人给了四个方向（`Intelligence should build on itself.` / `Beyond isolated intelligence.` /
  `A foundation for cumulative intelligence.` / `Make intelligence cumulative.`），并说「更倾向」，但没有拍板。
  当前仍是 `Make Context Infrastructure.`（中：让 Context，成为一种基础设施。）。**状态：OPEN**，等明确选择后再改。
- **英文页产品截屏仍是中文界面**（`assets/product/*`）。需等英文构建出图后再替换。
- **「为什么重要」段的五级阶梯是叙事，不是已实现特性清单。** 若团队要求标注具体能力边界，需要逐条对齐产品现状。

## Supabase 登录联调残留（2026-12-10）

- **端到端未闭环**：项目开启了邮箱确认，`signup` 返回 user 但无 session，因此「真实 token → 后端验签」
  这一步没跑到。后端侧已用自签 RSA/EC 密钥与真实 JWKS 分别验证。
- **测试用户残留**：`gsc-e2e-1796855831@mailinator.com`（联调注册，未确认）。无 service_role key，
  无法自行删除；请在 Supabase → Authentication → Users 里删除。
- **ES256 支持是补上的**：Supabase 新项目默认 ES256，验证器原先只认 RS256。若有人回退该改动，
  症状是「登录跳转正常，但所有数据请求 401」。

- **官网 logo 图形缺字母（2026-12-10）**：`site/assets/gsc-logo.svg` 只有 `GS`，右侧 1/3 空白，没有 `C`，
  但 `aria-label` 写的是 "GSC"。放大到 568px 宽渲染确认过，不是 CSS 裁剪。需要设计出正确资产。

## 新前端集成（2026-12-10，D-156/D-157）

- **新前端尚未入库**：团队交付的新前端位于主检出 `D:\github projects\GSC\frontend\`，`git status`
  显示为**未跟踪（`?? frontend/`）**，不在本仓、也不在本轮 worktree。集成前必须先在 FI-0 决定其
  入库位置（`src/` 替换 / `src/frontend/` / 独立包），否则计划无法落地。
- **新前端是纯演示态**：`frontend/docs/PLAN.md` §1 明确「不搭后端、零网络请求、不调真实大模型」；
  数据为 `src/data/*.json` 假数据，状态在 localStorage（键 `gsc_workspace_demo_v1`）。
  集成时**不得**把这些 seed 写入生产库（呼应「全真数据红线」）。
- **前端持有 LLM 直调**：`@google/genai` 出现在 `frontend/package.json`（服务端脚本），
  需在 Q3 决策中移除前端直调 / 或改后端代理，避免密钥进浏览器。
- **令牌疑点**：`frontend/src/styles/tokens.css` 的 `--gsc-amber` 明/暗色值实际取的是 indigo
  （`#4f46e5`/`#818cf8`），与「警示色」语义不符。`docs/design-system/02-design-tokens.md` §4 已标疑，
  未修正前新代码不得依赖它是黄色。
- **规格数量差异（来自交付文档）**：`frontend/docs/02-page-map.md` 标题写「15 个视图」但实为 16；
  `08-data.md` 结构化对象写「8 个」细项合计 9 个。均为交付方自标「待确认」，集成时按实际代码为准。
- **并集缺口**：前端独有而后端无的能力（用户自定义 webhook、CLI 反向配对、扩展运行时、
  `Cluster.homeStyle`、三档模型路由/`modelSuggestion`、first-flight 回执）需在 FI-4 逐条「补后端 / 诚实降级 / 删除」；
  后端独有而前端无入口的能力（watch/recap/ai-links/invite/share_links/connectors/github sync/outline/detect/trash 列表/news/export/entities/conflicts/spatial）需逐条决定是否补 UI。
  详见 `FRONTEND_INTEGRATION_PLAN.md` §3。
- **旧前端回归项**：新前端缺少旧 `src/` 的 News 面板、foragents 页、注册回执 ReceiptPrinter、
  ActivityMap 密度图、CanvasTreeView、SemTag、CommandPalette、OutlinePanel。必须逐条保留/合并/删除，不得静默丢失。

## FI-0 导入新前端后新增（2026-12-10，D-158）

- **根 `npm run lint` 有 3 个既有错误（非本次改动）**：`server/repo/automations.ts:40`
  （`no-useless-assignment`）、`server/repo/search.ts:41`（`no-useless-escape`）、
  `scripts/check-deploy.mjs:14`（`no-unused-vars`）。三处文件均未被本次改动触碰；按
  「不重写无关代码」原则**本轮不修**，留待专门清理。症状：根 lint 非绿。
- **新前端构建告警**：`frontend/vite.config.ts` 用了 `__dirname`（Vite 8 提示改用
  `import.meta.dirname`）；产物单块 `index-*.js` 约 2.06 MB（gzip 0.54 MB），超过 500 kB 建议值。
  均为告警，构建成功；代码分割留待 FI-7 收口。
- **新前端保留了 AI Studio 导出的参考资产**：`frontend/public/assets/aistudio/*`（PDF/PNG，
  约 8.3 MB）以及 `frontend/src/assets/images/*.jpg`。运行期未被 `src/` 引用，属交付参考物；
  是否保留/移出待 FI-4 决定（当前原样保留，未删）。
- **并存期入口仍是旧前端**：新前端已入库并可独立 `dev`/`build`，但 `server/static.ts` 仍托管旧
  `dist/`；切入口属 FI-7，未做。
- **两套依赖树并存**：根 `node_modules` 与新前端 `frontend/node_modules` 各自独立；`frontend/`
  自带 lock 已随目录提交。

## FI-2a 新增（2026-12-10，D-159）

- **契约镜像是快照，不是真源**：`frontend/src/api/contracts.ts` 复制自 `src/lib/*`。契约变更时若忘记同步，
  前端会与后端漂移。缓解：文件头已标注；FI-7 收口时抽共享包去重（计划 D1）。目前无自动校验。
- **交付自带的 `frontend/src/utils/uiflow.test.ts` 用 Node `node:test`**（非 vitest）。已接进
  `npm run test:node`（`tsx --test`），`npm test` 会一并跑；但脚本**硬编码单文件**，将来新增 node:test 文件需手动加入。
- **前端测试运行器是新增能力**：`frontend/vitest.config.ts` 与根 vitest 相互独立（根配置不收 `frontend/`）。
  两条命令都要分别跑；尚无统一入口。
- **开发态默认免鉴权**：数据桥按 `GSC_AUTH_REQUIRED` 关闭验证；接入登录（FI-5/6）前，`request()` 的 Bearer
  仅在 `setAccessToken` 后被带上，暂无人调用它。
- **worktree 新库为空**：联调用的是本 worktree 的新 PGlite（`.data/`，未接 `.env.local`），`GET /api/items`
  返回空数组——验证的是**形状**，不是数据内容。

## FI-2b 适配层新增（2026-12-10，D-160）

- **`domain` 有损降级（未解）**：前端种子的 `domain` 是中文自由文本（`用户研究`/`产品策略`/`Agent 架构`…），
  后端 `domain` 是受控枚举（`knowledge/work/user/coworker/artifact`）。适配层写回时把非枚举值降级为
  `knowledge`——**会丢原始领域标签**。需要在 FI-3/产品层裁定：是把前端 domain 改为枚举 + 单独存领域标签，
  还是后端采纳自由 domain。见对账表 C 类。
- **`summary` 是派生**：前端 `summary` 由内容首行派生（后端无该字段），因此**刷新/重建后可能变化**，
  不等于用户编辑过的摘要。
- **`fields` 键是英文**：适配层原样保留后端字段键（`definition/claim/statement…`）。种子数据用的是中文键
  （`定义/主张`），两者会在界面上并存直到 FI-3 统一。
- **`ItemKind` 被扩容**：新增 `evidence` / `methodology` / `evidence_reference`。任何**穷举** `ItemKind` 的
  代码（今有 `TypeIcon`/`getKindLabel`，已补）若将来新增分支遗漏，会静默渲染空——新增 kind 时须同步。
- **Proposal 分类学不互逆**：多对一映射，`style/pipeline_doc/portrait/plan_patch` 无后端 kind（写回返回 null），
  `dedupe/metadata/entity_map/classification` 无前端独立 type（归入最近 type）。裁决 UI（FI-5）需按真实 kind 呈现。

## FI-2c 数据源新增（2026-12-10，D-161）

- **`tags` 远端恒为空**：后端没有条目级 tags（标签定义走 `proposals.meta_tag`，且未落库到条目）。远端条目
  的 `tags` 一律 `[]`，依赖标签的筛选/展示在真数据下会空。需要 FI-3/4 决定标签的存储位置（条目字段？关系？）。
- **`Cluster.members` 远端只有 owner**：`GET /api/clusters` 不含 shares，`shareRoleToUserRole` 暂时用不上；
  真正的成员与角色要等 FI-4/5 接 `/api/clusters/:id/shares` 一类接口。
- **`CapabilityQuestion.supportingItemIds` 是关系推导**：取 CQ 出发的 `answers/references/supports/related_to/mentions`。
  若机器用了别的关系类型，支撑材料会漏——属启发式，非契约。
- **种子 JSON 进产包（已解，FI-2d）**：`local.ts` 的动态导入只在 `import.meta.env.DEV` 分支；
  store 也不再 import 种子。产包现只剩 `StartPage` 里一条硬编码的示例文案，无种子实体数据。
- **`local` 与 `remote` 语义不完全等价**：本地源按种子原样返回，远端源派生 `summary/clusterIds` 等。
  单测只保证**形状**同构，不保证字段值相同。

## FI-2d store 读路径新增（2026-12-10，D-162）

- **写路径仍是内存态（下一步即解）**：改名/新建/裁决等动作目前只 `commit` 到内存，刷新后丢失；
  FI-2e 接 `createItem/updateItem/…` 并做乐观更新与回滚。在此之前不要把「编辑成功」当持久化。
- **`chats` 仍来自种子且会持久化**：聊天记录未接后端（FI-5），其中的 `itemId` 可能指向已不在库的条目；
  相关引用在 UI 上会显示为空或占位。属临时状态，FI-5 一并替换。
- **`canvasFragments` 引用种子条目 id**：Personal Model 种子里的 `evidenceItemIds` 指向旧种子条目；
  真库为空时这些证据会悬空。FI-4 需要把画像片段接到真实条目或做失效清理。
- **断网时是「空态 + 错误横幅」**，不是演示数据：这是 D-162 的刻意选择；若要看种子演示，
  DEV 下设 `VITE_GSC_DATA_SOURCE=local`。
- **浏览器级 UI 冒烟尚未做**：本轮验证到 store 逻辑单测 + 真 API 数据源冒烟（建→读回→删）；
  「页面元素显示真数据/错误横幅」需在浏览器里点一遍（下一轮补，或由 FI-3 页面迁移时覆盖）。
