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

## 2026-12-10 · Context Contract 九字段的边界（RD-04-002/004/005）

1. **Boundary / Access / Relations 只是声明层**：`RD-04-002` 的 Boundary 是自由标签，不校验
   `missing` 是否诚实/完整；`RD-04-004` 只决定**读**访问，Context 写角色未实现；`RD-04-005` 的
   `supersede` 边不隐藏/归档被替代的 Context。三者都是 L3 契约测试，不是行为保证。
2. **Context 授权无审计**：`RD-04-004` 复用 `shares` 表但授权事件不写审计
   （`cluster_share_events` 是 Cluster 专属，有 `cluster_id` 外键）；Context 授权的痕迹缺，
   属领域 09/10。
3. **Freshness 仍未接入**：`RD-04-003` 是纯分类器；`as_of`/`stale` 未进 `ContextDTO`/API，
   也无产品 TTL 默认值。九字段里唯一还是 L2 的一项。
4. **新增三列 + 一张表**：`contexts` 加 `boundary_covers[]`/`boundary_missing[]`/`boundary_as_of`
   （迁移 0039），新表 `context_relations`（迁移 0040）；未在 PostgreSQL 验证，只有 PGlite。
5. **无 API/UI 接入**：Boundary/Access/Relations 只在 repo seam 有测试；router 只改了
   `contextHidden`（RD-04-004 的 `canViewContext`）。没有新增端点。
## 2026-12-09 · 检索基线暴露的边界（RD-06-001）

1. **`searchAll` 不检索结构化对象的正文字段**：条目正文谓词只匹配 `item_content.content_text`
   （以及 `items.title` / `items.source_label`），再到 clusters / contexts / tag values 里找。
   `object.*` 的文本存在类型专属列（`definition`、`claim`、`reasoning`…），因此这些对象的内容
   **拿不到**。RD-06-001 的语料因此用 `raw.document`（正文落在 `content_text`），以隔离测子串方法；
   对象字段的检索是独立缺口，未来要么建表达式索引，要么并入 FTS 的 `tsvector`。
2. **子串检索没有相关性排序**：`searchAll` 只按 `updated_at` 倒序返回，命中与否是 0/1。
   20 查询基线上 recall@5 = precision@5 = MRR = 0.30，只有查询词是原文逐字子串时才命中；
   改写、跨语言、多词查询全部落空。这是后续 FTS 对比（`RD-06-002`）的下界。
3. **基线 fixture 不是真实用户查询**：32 条 `raw.document` + 20 条人工标注查询，项目文档派生；
   只能支撑定性结论，不能当 benchmark。token 估计是 `ceil(chars/4)` 代理，不是模型分词器。
4. **`npm run rd:retrieval-baseline` 需要 `--experimental-transform-types`**：脚本导入的
   `server/repo/items.ts` 用了 TS 参数属性，Node 的 strip-only 模式不支持；命令里已带该 flag。

## 2026-12-09 · FTS 对照暴露的边界（RD-06-002）

1. **Postgres 默认 FTS 把中文整块当一个 token**：`to_tsvector('english', …)` 对无空格的中文串
   （如 `多归属不复制`）只产生一个 token，查询 `多归属` 无法命中，而子串检索能命中。这是
   RD-06-002 中 FTS 唯一相对子串**回退**的查询（Q10）。要用 FTS 处理中文需要 CJK 分词器
   （zhparser / pg_jieba），PGlite 不带，属未做项。
2. **FTS 仍只有 0.45**：20 条查询里 11 条两种方法都失败，包括同义词（`向量库` vs `向量检索`）、
   改写、跨语言。FTS 只解决 token/词干匹配，不解决语义。是否引入语义/混合检索仍是 `OPEN`。
3. **FTS 候选只在实验分支**：`server/repo/searchFts.ts` 目前不接入 `searchAll`/router，
   只在 `npm run rd:retrieval-fts` 里被调用；生产检索仍是子串，未做迁移决策。
4. **没有建 GIN 索引**：对照只测检索正确性与排序，不代表带索引的吞吐/延迟；`ts_rank` 排序在
   无索引时对每行现算 `to_tsvector`，大库上不可接受。
5. **fixture 没有 clusters / contexts / tag**：FTS 只覆盖 items，三种对象组未进对照。

## 2026-12-10 · 规则版组装的边界（RD-05-001）

1. **只证结构，不证质量**：`assembleContext` 的测试断言确定性、理由完备、boundary 必在、只读、
   预算诚实；**不**测「组装比朴素检索好」。C3 需要领域 11 的三条件对照。
2. **intent / rank 是粗规则**：中文按 bigram、英文按词切分；关键词可能包含无意义 bigram，
   导致 `boundary.not_covered` 偏长；`low_relevance` 阈值 0.25 只在有关键词时生效。
3. **`visible_ids` 缺省全可见**：纯函数不做 ACL；缺省「全可见」只适用于本地单用户。HTTP 端点
   会用 `authz.visibleItemIds()` 传可见集，但接非本地 / 多用户前必须把 `visible_ids` 改为必填。
4. **候选 / 成员有硬上限**：候选 200、成员 20、`excluded` 10；超出按分数与层预算截断，
   `boundary.missing` 不一定能列出所有被丢弃的材料。
5. **MCP 工具依赖 HTTP 端点**：本仓库 MCP server 是 HTTP 代理，`gsc_assemble_context` 经
   `POST /api/v1/context/assemble`；没有直接库内调用路径。
6. **PGlite only**：未在 PostgreSQL 验证；无缓存、无增量重建、无 token 精确计数。

## 2026-12-10 · 评估 Harness 的边界（RD-11-001）

1. **指标是代理，不是任务质量**：harness 测「交付的 Context 是否包含任务所需 fact」，不是
   「Agent 是否完成任务」。必需条件式代理，不能当作 C3 的质量结论；错误决策、关键遗漏尚未测。
2. **组装条件受益于人工 curation**：Assembled 用显式 Context 成员；朴素基线没有 curation。
   组装 1.0 覆盖部分来自「成员已被人工挑好」，不全是管线功劳。
3. **整句检索基线覆盖 0 是产品事实**：`searchAll(task)` 与 `searchItemsFts(task)` 都把整句当查询，
   自然语言任务串不是任何正文子串 → 0 命中（与 `RD-06-001` 一致）。更公平的 keyword-union 基线
   覆盖 1.0，但花 786 字符（组装 222.6）。
4. **规模极小**：5 个合成任务 / 1 个语料；不是 benchmark；`chars` 是 token 代理；无 LLM、无随机性，
   所以确定性容易满足，不代表真实 Agent 场景稳定。
5. **无 `Assembled + Boundary` 第四条件**：设计 §11 建议前三组有基线后再加；本片未加。
