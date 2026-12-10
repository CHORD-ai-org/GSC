# IMPLEMENTATION_STATUS.md — What Actually Works

Updated: 2026-12-04 (official site rebuilt as an editorial scroll narrative — D-129).

## 1. Current phase

| Phase | State | Evidence |
|---|---|---|
| 00 — Inspection & foundation | COMPLETE, reviewed 2026-11-16 | 12 documents created; Phase 00 report delivered |
| 01 — Information model & taxonomy | COMPLETE, 2026-11-16 | `INFORMATION_MODEL.md` finalized + 3 new taxonomy/model documents |
| 02 — MVP interaction design | COMPLETE, 2026-11-16 | `MVP_USER_FLOWS.md`, `MVP_UI_SPECIFICATION.md`, static UI prototype |
| 03 — Core implementation | COMPLETE, 2026-11-18 | app, API, PGlite persistence, tests and verification pass |
| 04 — Context views | COMPLETE, 2026-11-19 | explicit Knowledge Context, member add/remove, persistence and UI |
| 05 — UI shell & interaction layer | IMPLEMENTED, 2026-11-19 | light shell, Overview+Composer, Canvas, Sync, Settings, animations; see §4 checks |
| 06 — Evaluation & integration prep | IN PROGRESS | 2026-12-06 后端严苛评估已做（`BACKEND_EVAL_2026-12-06.md`），C1–C3 加固已落地（D-137/138/139）；C4（RLS）/C5（数据完整性）未做 |

## 2. Implemented capabilities

| Capability | Status |
|---|---|
| Persistent raw information | IMPLEMENTED |
| Structured objects | IMPLEMENTED |
| Relationships | IMPLEMENTED |
| Provenance / history | IMPLEMENTED |
| Browse / filter | IMPLEMENTED |
| Context views | IMPLEMENTED — explicit Knowledge Context membership |
| Registration receipt demo | IMPLEMENTED — self-written ReceiptPrinter, tearable receipt after create account (D-089) |
| Persistence layer | IMPLEMENTED — PGlite（默认）+ postgres 适配器（`DB_ADAPTER=postgres`，D-004/DB-1） |
| Validation | IMPLEMENTED — shared contract checks（`src/lib/*` 单一真源，前后端共用） |
| Tests | IMPLEMENTED — **92 files / 412 tests pass**（`npx vitest run`，2026-12-07） |
| Thylas integration | NOT IMPLEMENTED (intentionally out of scope) |

## 3. Files created or changed in Phase 00

| File | Change |
|---|---|
| `README.md` | rewritten from 2-line stub |
| `THINKING.md` | new — standing task record |
| `AGENTS.md` | new — handoff rules |
| `PROJECT_CONTEXT.md` | new |
| `PRODUCT_VISION.md` | new |
| `INFORMATION_MODEL.md` | new — `PROPOSED` draft |
| `DESIGN_BOUNDARIES.md` | new |
| `THYLAS_REFERENCE.md` | new — audited facts with paths |
| `DEVELOPMENT_ROADMAP.md` | new — Phase 00–05 + Phase 01/02 task cards |
| `IMPLEMENTATION_STATUS.md` | new |
| `DECISION_LOG.md` | new |
| `KNOWN_ISSUES.md` | new |

No files under `D:\github projects\Thylas` were modified.

### Phase 01

| File | Change |
|---|---|
| `INFORMATION_MODEL.md` | rewritten: `DECIDED`, shared metadata, status vocabulary, provenance/history, Context View rule |
| `RAW_INFORMATION_TAXONOMY.md` | new — 4 raw types, import behavior, storage and immutability rules |
| `STRUCTURED_OBJECT_TAXONOMY.md` | new — 5 object types with required/optional fields |
| `RELATIONSHIP_MODEL.md` | new — 5 relation kinds, constraints, display rule, provenance reconstruction |
| `DECISION_LOG.md` | D-004/005/006/007/008/010 closed; D-013…D-016 added |
| `DEVELOPMENT_ROADMAP.md` | Phase 00/01 marked complete; Phase 02 dependencies updated |
| `THINKING.md`, `README.md`, `PRODUCT_VISION.md`, `THYLAS_REFERENCE.md`, `KNOWN_ISSUES.md` | status and reference updates |

### Phase 02

| File | Change |
|---|---|
| `MVP_USER_FLOWS.md` | new — F1–F8, navigation hierarchy, 4 scenario walks |
| `MVP_UI_SPECIFICATION.md` | new — S1–S7, tokens, components, D-019/020/021 |
| `ui-prototype/index.html` | new — self-contained interactive prototype, in-memory only |
| `DECISION_LOG.md` | D-019/D-020/D-021 added; no `OPEN`/`PROPOSED` left at end of Phase 02 |
| `RELATIONSHIP_MODEL.md`, `INFORMATION_MODEL.md` | display rule and open-item sections finalized |
| `DEVELOPMENT_ROADMAP.md`, `THINKING.md`, `README.md` | Phase 02 marked complete |

### Phase 03

| File | Change |
|---|---|
| `package.json`, `package-lock.json` | dependencies and npm scripts |
| `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.env.example` | scaffold |
| `src/lib/{api,items,relations,events}.ts` | shared contracts and validation |
| `src/services/api.ts`, `src/app/App.tsx`, `src/app/app.module.css`, `src/components/ui.tsx`, `src/styles/*` | live React app |
| `server/{config,http,router,index}.ts` | `node:http` API |
| `server/persistence/{schema,client,migrate,reset}.ts`, `migrations/0000_init.sql` | Drizzle schema + PGlite persistence |
| `server/repo/{items,relations,events}.ts`, `server/storage/local.ts` | data access and local file storage |
| `src/lib/contracts.test.ts`, `server/router.test.ts`, `server/persistence/roundtrip.test.ts` | 16 tests |
| `scripts/{api-checks,db-check}.mjs` | verification commands |
| `DECISION_LOG.md` | D-022…D-025 `DECIDED`; D-026 added |

### Phase 04

| File | Change |
|---|---|
| `PHASE_04_PLAN.md` | new — P4-0…P4-4 task cards and verification gates |
| `CONTEXT_VIEWS.md` | new — Context Space vs Context View boundary |
| `src/lib/contexts.ts` | new — context DTOs and validation |
| `server/repo/contexts.ts` | new — context create/update/list/get and explicit membership |
| `server/persistence/schema.ts`, `migrations/0001_contexts.sql` | contexts + context_members tables |
| `server/persistence/migrate.ts` | applies all SQL migrations |
| `server/router.ts`, `src/services/api.ts` | context API and client service |
| `src/app/App.tsx`, `app.module.css` | Contexts view, member add/remove, open member detail |
| tests and smoke scripts | context contract, repo, route, API smoke coverage |
| docs | README/ROADMAP/STATUS/KNOWN_ISSUES/THINKING/DECISION_LOG updated |

### Phase 05

| File | Change |
|---|---|
| `ui-prototype/refs/` | 4 design screenshots + README mapping (saved from user clipboard) |
| `PHASE_05_UI_PLAN.md` | new — P5-0…P5-6 task cards, milestones, verification matrix, Q1–Q4 |
| `src/styles/tokens.css`, `src/styles/base.css` | light theme tokens (D-031) |
| `src/app/Sidebar.tsx`, `src/app/shell.module.css`, `src/components/GscLogo.tsx` | new — sidebar nav (real option list + Sync, D-032); logo = official mark traced from `ui-prototype/refs/05-logo-official.png` via `scripts/logo-trace.mjs` (53 exact rects) |
| `src/app/Composer.tsx` | new — Ask anything composer (Ask/Agent/Edit, Local, Deepseek/Rym, mic, submit) |
| `src/app/CommandBar.tsx` | new — canvas command bar (搜索或输入操作, +, panel toggle) |
| `src/views/views.tsx`, `src/views/views.module.css` | new — Overview, Canvas (empty state + card grid), Sync, Settings, Documentation |
| `src/lib/prefs.ts` | new — UI prefs (animation quality, page transition, model) persisted in localStorage |
| `src/lib/sync.ts`, `src/lib/sync.test.ts` | new — JSON / Markdown bundle / Claude Code·Codex export builders + 3 tests |
| `src/components/animations.tsx`, `animations.module.css` | new — mosaic page transition + mouse dot-grid background (D-034) |
| `src/app/App.tsx`, `app.module.css`, `src/components/ui.module.css` | shell routing, view migration, composer/file-import wiring, light restyle |
| `scripts/ui-shots.mjs`, `scripts/ui-smoke.mjs`, `scripts/ui-debug.mjs` | new — CDP screenshot and smoke tooling |

## 4. Verification performed

| Check | Command / method | Result |
|---|---|---|
| GSC initial contents | `find .` excluding `.git` | 3 files: `.gitattributes`, `LICENSE`, `README.md` |
| Git state | `git status --short --branch` | `## main...origin/main`, clean |
| Commit history | `git log --oneline -5` | `2498493 Initial commit` |
| Thylas access | directory listing + two independent read-only audits | accessible; no fabrication needed |
| GSC presence in Thylas | full grep for `gsc|GSC` in `src/` | 0 hits |
| Thylas GSC docs | directory listing of `docs/product/gsc/` | only `MANIFESTO.md` |
| Local runtime | `node --version`, `npm --version` | v22.22.2 / 10.9.7 |
| Local PostgreSQL | TCP checks on 5432 and 55432 | both closed |
| `psql` | `command -v psql` | not found |
| Docker | `docker --version` | 29.1.5 |
| pnpm | `command -v pnpm` | not found |

### Phase 01 checks

| Check | Method | Result |
|---|---|---|
| Documentation set | `ls -1 *.md` | 15 markdown files present |
| Decision states | grep `^- \*\*Status:\*\*` in `DECISION_LOG.md` | At end of Phase 02: 16 entries, 15 `DECIDED`, 1 `DEFERRED`; no `OPEN`/`PROPOSED` left |
| Scenario coverage | read type tables in both taxonomy docs | 4 raw types and 5 object types each map to ≥1 scenario A–D |
| No orphan types | read scenario tables | every retained type is reachable by a user action; no universal ontology added |
| No code claimed | `git status --short` | only documentation, `.gitignore`, `.workbuddy/`, `ui-prototype/` untracked/modified |

### Phase 02 checks

| Check | Method | Result |
|---|---|---|
| Prototype script syntax | extract inline `<script>` → `node --check` | pass |
| Library screen render | headless Chrome CDP, 1440×900 screenshot | header + 8 rows + detail panel; no overlap |
| New form render | click `[data-action=new]` → screenshot | type selector, shared fields, typed fields, Save/Cancel visible |
| Contexts screen render | click `[data-view=context]` → screenshot | subject/scope/purpose, 4 explicit members, add picker |
| Screenshot dimensions | PNG header bytes 16–23 | 1440×900 |
| Workflow coverage | read `MVP_USER_FLOWS.md` | all 8 required workflows + 4 scenarios described |

The Phase 02 statement above is historical; Phase 03 verification follows.

### Phase 03 checks (2026-11-18)

| Check | Command / method | Result |
|---|---|---|
| Types | `npm run check` | pass |
| Tests | `npm test` | 3 files, 16 tests pass |
| Build | `npm run build` | pass; `dist/` generated |
| DB | `npm run db:migrate` + `node scripts/db-check.mjs` | 4 tables: events, item_content, items, relations |
| API smoke | `npm run api:check` | 6 checks pass |
| Vertical slice | API smoke + detail screenshot | raw → concept → derived_from → detail/history |
| File import | POST `raw.filecontent` | file stored at `data/files/<id>.txt`; DB stores relative ref |
| UI render | headless Chrome, 1440×900 | Library, detail, New form render with live API data |
| UI defect fix | screenshot review + CSS patch | top bar/nav alignment fixed |
| Restart | stop + restart API, query `/api/items?q=Smoke` | 2 items persisted |
| No JSONB | `grep -c jsonb server/persistence/schema.ts` | 0 |

### Phase 04 checks (2026-11-19)

| Check | Command / method | Result |
|---|---|---|
| Types | `npm run check` | pass |
| Tests | `npm test` | 3 files, 20 tests pass |
| Build | `npm run build` | pass |
| DB | `npm run db:migrate` + `node scripts/db-check.mjs` | 6 tables |
| API smoke | `npm run api:check` | 10 checks pass |
| Context repo | round-trip test | explicit add/remove/duplicate/update pass |
| UI render | headless Chrome 1440×900 | Contexts list, context detail, 2 members, add picker render |
| Member detail | click member row in screenshot flow | right panel shows item detail, relations and history |
| Restart | API restart + GET context | context and members persist |

### Phase 05 checks (2026-11-19)

| Check | Command / method | Result |
|---|---|---|
| Types | `npm run check` | pass |
| Tests | `npm test` | 4 files, 23 tests pass (20 + 3 new sync export tests) |
| Build | `npm run build` | pass |
| API smoke | `npm run api:check` | 10 checks pass |
| UI screenshots | `node scripts/ui-shots.mjs http://localhost:5174/` | 8 shots at 1440×900 in `ui-prototype/shots/`: Overview+composer, Raw Information, Structured Objects, Contexts, Sync, Settings, Canvas empty, Canvas preview |
| Design fidelity | screenshot review vs `ui-prototype/refs/` | sidebar groups match the spec board; composer matches the mock (Agent pill, Local, Deepseek, mic, black submit); Settings quality selector matches Off/Low/Medium/High/Max reference; canvas empty state matches 04 (搜索或输入操作 / 画布预览 / 打开文件… Ctrl O) |
| Composer E2E | `node scripts/ui-smoke.mjs` | typed text → submit → `raw.document` created → appears in Recently (SMOKE PASS) |
| Animation settings | Settings quality pills + transition toggle | state persists in `localStorage` (`gsc.ui.prefs.v1`); default Medium, transition On |
| Export builders | `src/lib/sync.test.ts` | JSON round-trip, Markdown relations/history, GSC-CONTEXT.md agent sections pass |
| Note | screenshot tooling | headless Chrome needs `--disable-gpu --no-sandbox --hide-scrollbars` or captures come back blank (fixed in `scripts/ui-shots.mjs`) |

### Phase 05 additions (2026-11-19 evening)

| Check | Command / method | Result |
|---|---|---|
| Official logo | `scripts/logo-trace.mjs` on `ui-prototype/refs/05-logo-official.png` | 53 rects, exact area coverage; `GscLogo.tsx` replaced; sidebar + Overview screenshots match the official mark |
| Dark mode (D7, `D-036`) | `npm run check` / `npm run build` / `npm test` | pass; 23 tests |
| Dark render | `node scripts/ui-shots.mjs http://localhost:5174/ dark` | 8 dark shots in `ui-prototype/shots/dark-*.png`; logo inverts via `currentColor`; pills/selection invert (accent white + `--on-accent` dark); dot-grid and mosaic tiles theme-aware |
| Theme persistence | Settings → Dark → reload | `gsc.ui.prefs.v1` keeps `theme`; `[data-theme='dark']` applied on load |

### Layout v2 (2026-11-19 night, `UI_LAYOUT_PLAN.md` L1–L6)

| File | Change |
|---|---|
| `UI_LAYOUT_PLAN.md` | new — L1–L7 task cards, two page modes, milestones |
| `src/pages` → `src/views/pages.tsx` | StartView (composer home, renamed), OverviewPage (space entry), RecentlyPage (time groups + visited/updated), SettingsPage (secondary nav) |
| `src/views/collections.tsx` | new — RawCollection / ObjectCollection / ContextCollection (Collection View) |
| `src/views/detail.tsx` | new — RawDetailView / ObjectDetailView / ContextDetailView (Object Detail View) |
| `src/lib/format.ts`, `src/lib/visits.ts` | new — relative time / time groups; client-side visit log |
| `server/repo/items.ts`, `server/router.ts`, `src/services/api.ts` | `DELETE /api/items/:id` with FK cascade; `api.deleteItem` |
| `src/app/App.tsx`, `Sidebar.tsx`, `views.tsx`, `views.module.css` | routing (Start/Overview/Recently), relation index, source counts, delete flow |
| `scripts/ui-shots.mjs` | list→detail→back flow; 13 shots per theme |

### Layout v2 checks (2026-11-19)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 24 tests pass (incl. delete cascade: item + relations/events gone, 404 on repeat) |
| API smoke | `npm run api:check` | 10 checks pass |
| Screenshots | `node scripts/ui-shots.mjs http://localhost:5174/ light` + `dark` | 13 shots per theme in `ui-prototype/shots/` |
| Fidelity | screenshot review vs `UI_LAYOUT_PLAN.md` §2 | Overview = header + 3 counts + Recently Updated + Your Contexts; Raw/Object detail = required blocks verbatim (raw content not summarized); Context detail = Definition above / Members below; Recently = time groups + 访问/修改 tags; Settings = secondary nav |
| Dark spot-check | `dark-07-object-detail.png` | new pages theme-aware |

### PLAN-1 execution (2026-11-20, A/B stages)

| File | Change |
|---|---|
| `PRODUCT_VISION.md` | Vision v0.2 (user-supplied) |
| `plans/` | PLAN-1…PLAN-8 + README (vocabulary map) |
| `INFORMATION_MODEL.md` | §11 terminology alignment, §12 Cluster, §13 proposal layer |
| `server/persistence/migrations/0002_clusters.sql`, `0003_proposals.sql` | clusters + cluster_members + proposals tables |
| `server/persistence/schema.ts`, `server/repo/clusters.ts`, `server/repo/proposals.ts` | Drizzle tables and repositories |
| `src/lib/clusters.ts`, `src/lib/proposals.ts` | contracts + validators |
| `server/router.ts`, `src/services/api.ts` | `/api/clusters*` + `/api/proposals*` endpoints and client |
| `src/views/collections.tsx`, `detail.tsx`, `pages.tsx`, `src/app/App.tsx`, `Sidebar.tsx` | Clusters collection/detail/forms, sidebar entry, Overview "Existing Clusters" |
| `scripts/api-checks.mjs`, `scripts/ui-shots.mjs` | 12 smoke checks; mount-wait before clicking (cold-load fix) |

### PLAN-1 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 26 tests pass (2 new: cluster CRUD + multi-membership; proposal lifecycle) |
| API smoke | `npm run api:check` | 12 checks pass (cluster member + proposal resolve added) |
| Screenshots | `node scripts/ui-shots.mjs http://localhost:5174/ light` | 15 shots; `14-clusters-list` / `15-cluster-detail` verified vs D-045; pixel probe confirms theme consistency across the set |
| Tooling note | `ui-shots.mjs \| head` | piping to `head` closes stdout early (SIGPIPE) and kills the run mid-way, mixing files from two runs — never truncate its output |

### PLAN-2 execution (2026-11-20, A2-1/B2-1/B2-2)

| File | Change |
|---|---|
| `src/lib/lightup.ts`, `lightup.test.ts` | normalization, rule segmentation (paragraphs / headings / rules, tiny-fragment merge), semantic-name suggestion, fast-path rule + 5 tests |
| `server/ingest/html.ts` | URL fetch (10s/2MB) + naive HTML→text/title extraction |
| `server/router.ts` | `POST /api/ingest/url` — fetch-and-preview only (D-048) |
| `src/views/lightup.tsx` + `views.module.css` | Light Up workspace: Manual tab (old New form) + pipeline tab (URL/clipboard/multi-file intake → segment review rows → batch persist) |
| `src/app/App.tsx`, `src/views/pages.tsx` | `lightup` view; entries: Raw `+ Add`, Overview `+ New`, Start quick action 「Light Up」 (D-046); batch create with source_label provenance |
| `src/services/api.ts` | `ingestUrl` client |

### PLAN-2 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 32 tests pass (5 lightup rules + 1 URL-ingest route incl. preview-only assertion) |
| API smoke | `npm run api:check` | 12 checks pass |
| Screenshots | `ui-prototype/shots/16-lightup-manual.png`, `17-lightup-review.png` | manual form tab renders; pipeline intake + 2 review rows (titles derived, keep/type/preview) + 「入库 2 条」 verified |

### PLAN-3 execution (2026-11-20, A3-1/A3-2)

| File | Change |
|---|---|
| `server/persistence/migrations/0004_sources.sql`, `schema.ts` | sources table (kind/label/scope/status/frequency/last_sync/last_error) |
| `server/storage/secrets.ts` | token store at `.data/secrets.json` (gitignored; D-050) |
| `server/repo/sources.ts`, `server/sync/github.ts` | source CRUD + GitHub adapter (issues → raw items, `sync:github:owner/repo#n`, dedupe by source_label) |
| `server/router.ts` | `/api/sources*` + `POST /api/sources/:id/sync` (github only; others return contract error until B3-1) |
| `src/lib/sources.ts`, `src/services/api.ts` | contracts + client |
| `src/views/views.tsx` | new SyncView (source cards: identity/status/scope/last-sync/frequency + Sync now/pause/disconnect) ; old export page renamed `ExportView` |
| `src/app/Sidebar.tsx`, `App.tsx` | sidebar ORGANIZATION gains Export (D-049); sources state + handlers |
| migrations 0002–0004 | `IF NOT EXISTS` added — migrate re-runs all files every startup |

### PLAN-3 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 35 tests pass (3 new: adapter import+dedupe, sync outcome recording, token outside DB) |
| API smoke | `npm run api:check` | 12 checks pass |
| Screenshots | `ui-prototype/shots/18-sync-sources.png`, `19-export.png` | connect form + source card (six elements) + Export page render |
| Real-network note | api.github.com unreachable in this environment | GitHub sync verified with stubbed fetch; real-source verification pending (KNOWN_ISSUES) |

### PLAN-4 execution (2026-11-20, A4-1/B4-1/B4-2)

| File | Change |
|---|---|
| `src/lib/proposals.ts` | kinds +`dedupe`/`metadata`; `isApplicableProposalKind` (D-054) |
| `server/config.ts`, `.env.example` | `GSC_LLM_BASE_URL/API_KEY/MODEL` (D-052) |
| `server/agent/llm.ts` | OpenAI-compatible chat adapter + JSON extraction |
| `server/agent/proposer.ts` | GSC Agent: semantic name / classification suggestions with quoted rationale |
| `server/agent/detector.ts` | Detector: dedupe (word-set similarity ≥0.8), association candidates, provenance-gap findings; skips already-pending |
| `server/repo/proposals.ts` | `resolveProposalApplying` — accept semantics per kind (D-054) |
| `server/router.ts` | `POST /api/agent/propose`, `POST /api/agent/detect`; resolve route applies via repo |
| `src/views/lightup.tsx`, `pages.tsx` | 提案队列 tab (accept/reject, resolve-only notes, 运行 Detector) + 「Agent 建议」fills review rows; Overview「Review Queue」section |
| `server/repo/items.ts` | **fix:** `listItems` joins item_content — fields were empty (broke content keyword filter D-020 and detector similarity) |

### PLAN-4 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 41 tests pass (6 new: detector dedupe 100% on constructed pairs, pending-dedupe, similarity, JSON extraction, accept→title+history, reject→no-op) |
| Detector live | `POST /api/agent/detect` on dev DB | 82 candidates (36 dedupe / 36 association / 10 metadata) |
| Screenshots | `ui-prototype/shots/20-review-queue.png` | queue tab with rows, accept/reject, resolve-only notes verified |
| LLM note | no network/key in this environment | proposer verified with stub only; real calls pending `GSC_LLM_*` config (KNOWN_ISSUES) |

### PLAN-5 execution (2026-11-20, A5-1/B5-1/B5-2)

| File | Change |
|---|---|
| `src/styles/tokens.css` | semantic dictionary `--sem-original/confirmed/machine/alert` (both themes, D-055) |
| `src/components/SemTag.tsx` + `semtag.module.css` | SemTag chips + legend + neutral MemberBadge (D-057) |
| `src/lib/activity.ts` + `activity.test.ts` | day buckets (created/updated/pending) + test |
| `src/components/ActivityMap.tsx` + `activity.module.css` | 12-week density map, segment colors per dictionary, click-to-filter (D-056) |
| `src/views/detail.tsx` | 原文/语义 identity chips on blocks; ⇄ 配对芯片 (raw↔object pairing, D-057 B5-2) |
| `src/views/collections.tsx`, `pages.tsx`, `App.tsx` | row membership badges; Overview activity section + legend; Recently day-filter chip |

### PLAN-5 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 42 tests pass (1 new: activity bucketing) |
| Screenshots | `02-overview.png` (legend + density map + 本周新增/待审 counts), `05-raw-detail.png` (原文 chip + pairing chip), `06-objects-list.png` (row badges) | verified |
| Accessibility | SemTag always renders text labels | color never sole encoding (D-055) |

### PLAN-6 execution (2026-11-20, A6-1/A6-2/B6-1/B6-2-TS)

| File | Change |
|---|---|
| `API_CONTRACT.md` | v1 surface frozen (endpoints, error kinds, consumers) |
| `server/storage/tokens.ts` + `tokens.test.ts`, `scripts/create-token.mjs` | PAT tokens (sha256 at rest, read/rw scopes, mint/revoke) |
| `server/router.ts`, `server/config.ts` | `/api/v1/*` canonical (bare `/api/` alias), auth gate on `GSC_AUTH_REQUIRED=1` |
| `server/mcp/index.ts` + `mcp.test.ts` | stdio MCP server (initialize/tools/list/tools/call; 6 tools) backed by the HTTP API |
| `sdk/gsc.mjs` + `sdk/README.md` | single-file fetch client (listChunks/getChunk/search/clusters/contexts/propose) |
| `DESIGN_BOUNDARIES.md` | amendment: minimal token auth in scope (D-058) |
| `package.json` | `npm run mcp` |

### PLAN-6 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 46 tests pass (4 new: MCP handshake/tools/route/errors, token mint-verify-revoke) |
| MCP live smoke | `printf jsonrpc \| node server/mcp/index.ts` against live API | init `gsc-mcp`, 6 tools listed, `gsc_list_chunks` returned 9 items via `/api/v1/` |
| Auth | unit (tokens.test.ts) | read/rw scopes verified; wrong token → null; revoke effective |

### PLAN-7 execution (2026-11-20, A7-1/B7-1)

| File | Change |
|---|---|
| `server/persistence/migrations/0005_users_shares.sql`, `schema.ts` | `users` (seeded `usr_local`), `owner_id` on items/clusters, `cluster_shares`, `cluster_share_events` |
| `server/repo/users.ts` | users CRUD, share grant/revoke + audit rows, `shareFor` |
| `server/repo/{items,clusters}.ts`, `server/storage/tokens.ts` | owner stamping on create; tokens bind `userId` |
| `server/router.ts` | viewer resolution; item visibility (owner + shared-cluster members); owner-only mutations; cluster share rules (view/add/owner); `/api/users`, `/api/clusters/:id/shares*` |
| `src/services/api.ts`, `src/views/detail.tsx`, `src/app/App.tsx` | share panel in ClusterDetailView (invite by user, view/add roles, revoke) |
| `DESIGN_BOUNDARIES.md` | amendment 2: ownership + cluster sharing in scope (D-061…D-063) |

### PLAN-7 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 47 tests pass (1 new scenario: A shares→B reads member chunk only, private invisible, view cannot mutate/add, revoke instant, audit granted+revoked) |
| UI | `ui-prototype/shots/15-cluster-detail.png` | Sharing block with user picker, role select, Bob·view row + 回收 verified |

### PLAN-8 execution (2026-11-20, A8-1/B8-1/B8-2)

| File | Change |
|---|---|
| `server/persistence/migrations/0006_meta_tags.sql`, `schema.ts` | `tag_definitions` + `tag_values` (scope, confirmed, owner_id); 6 Vision §5.4 dimensions pre-seeded idempotently |
| `src/lib/tags.ts` | three-layer contract, scope validation, controlled-definition rule, preset dimension table |
| `server/repo/tags.ts` | definition CRUD, value create/confirm/delete, unknown-definition refusal |
| `server/router.ts` | `/api/tags/definitions`, `/api/tags/values` (+PATCH/DELETE), read-only `/api/profile` (confirmed-only, D-066) |
| `server/mcp/index.ts` | `gsc_get_user_profile` tool → `/api/v1/profile` |
| `src/components/TagEditor.tsx` | assignment block: dimension select, free value, scope, confirm/remove |
| `src/views/{detail,pages,collections}.tsx` | Meta Tags block in Raw/Object detail; Settings → Meta Tags (definitions + User Profile aggregation + new dimension); tag-dimension filter in Raw/Objects collections; Overview Meta Tags summary |
| `src/app/App.tsx` | tag state, loaders, handlers, derived indexes (tagDimsByItem/tagDimNames/tagSummary) |

### Background animation fix (2026-11-20)

Dot-grid background is now **empty at rest**: nothing renders until the pointer moves inside the window, only the cells around the cursor fade in (smoothstep falloff within a quality-dependent radius), and the effect fades out after ~2.2s idle or when the pointer leaves. Verified via CDP with `Input.dispatchMouseEvent`: `anim-1-rest.png` (clean background) and `anim-2-hover.png` (localized dash cluster around the cursor only).

### Backend Foundation Phases 00–06 (2026-11-20)

| Phase | Deliverable | Evidence |
|---|---|---|
| 00 Audit | `BACKEND_CURRENT_STATE.md` | constraint/test/API sweep; 4 proposed changes with six-element analysis |
| 01 Domain/DB | `DOMAIN_MODEL.md`, `DATABASE_DESIGN.md`, `PROVENANCE_MODEL.md`, `API_DESIGN.md` | decisions D-042…D-074 cross-referenced; spec §3 provenance questions answered |
| 02 Hardening | idempotency (items/relations/resolve), 0007 (idempotency_keys + tag_values unique), `db:backup`/`db:restore`, `server/{log,idempotency}.ts` | `hardening.test.ts` 2/2; 73 tests total; restore drill passed (deleted item recovered) |
| 03 Cluster | verified existing | `router.test.ts` multi-home + `sharing.test.ts` |
| 04 Meta Tags | verified existing + uniqueness | `tags.test.ts` + `hardening.test.ts` |
| 05 API readiness | `SECURITY_MODEL.md`, `BACKEND_ROADMAP.md` | 12 api-checks; auth probes (401/403) |
| 06 Verification | check/build/73 tests/api:check green | this table |

### Backend Foundation checks (2026-11-20)

| Check | Method | Result |
|---|---|---|
| Idempotent create | POST /items with same Idempotency-Key ×2 + body mismatch | same id replayed; mismatch 409; no duplicates; headerless unchanged |
| Tag uniqueness | duplicate (def,item,value,scope) | 409 conflict; different scope allowed |
| Backup/restore drill | backup → create → delete → stop → restore → restart → GET | deleted item RESTORED |
| Logging | X-Request-Id on responses | present; denylist covers title/content/token |
| Suite | `npm test` | 73 pass |

### Light Up UX redesign (2026-11-20, D-071/D-072)

| File | Change |
|---|---|
| `src/views/lightup.tsx` | rewritten as `LightUpStudio`: Capture→Understand→Shape→Curate→Illuminate with stage kicker |
| `src/components/SemanticObjectSheet.tsx` | new — Semantic Object Sheet (prominent semantic name, provenance, original excerpt, pending tags, curation actions) |
| `src/views/lightup.module.css` | new — editorial typography system (Quiet Intelligence × Editorial Craft) |
| `src/lib/lightup.ts` | `Segment` gains offset spans + `nameOrigin`; `mergeSegments`/`splitSegment` |
| `src/app/App.tsx` | `persistSegments` returns `{created, failed}` with per-item isolation; pending tags → `/api/tags/values` on persist |
| `server/router.ts`, `vite.config.ts` | CORS same-origin fix (D-072): Origin===Host allowed; vite proxy `changeOrigin:false` |
| docs | `LIGHT_UP_CURRENT_STATE.md`, `LIGHT_UP_UX_VISION.md`, `LIGHT_UP_INTERACTION_SPEC.md`, `LIGHT_UP_IMPLEMENTATION_PLAN.md` |

### Light Up checks (2026-11-20)

| Check | Method | Result |
|---|---|---|
| Tests / build | `npm test` / `npm run build` | 71 pass (+1 CORS regression), build ok |
| Full flow | CDP capture `lu-1…lu-9` | Capture(drag/URL banner) → Understand stages → Shape(3 sheets) → Source highlight → Overview → bulk accept → Illuminate(3 created) |
| Persistence | API query after flow | 3 chunks persisted with titles/types/source_label |
| Narrow viewport | 720×900 capture `lu-9` | layout stacks cleanly, no clipping |
| CORS bug | D-072 regression test + live browser fetch | same-origin POST now 201 (was 403) |

### GLOBAL_OPTIMIZATION M1 — backend hardening (2026-11-20)

| File | Change |
|---|---|
| `src/lib/api.ts` | error kinds +401/403/405/413/429 mappings; `INPUT_LIMITS` |
| `server/http.ts` | `ApiFailure` typed throws; malformed JSON → 400, oversized body → 413; security headers on every response |
| `server/router.ts` | auth 401/403; 405 + `Allow` route table; CORS allowlist + preflight; rate-limit gate |
| `server/ratelimit.ts` (+test) | token-bucket: write 60/min, ingest 10/min, agent 5/min |
| `server/ingest/ssrf.ts` (+test), `html.ts` | SSRF guard: address classification, DNS check, per-hop redirect re-validation |
| `server/repo/{items,proposals}.ts` | multi-write operations wrapped in drizzle transactions (O1-4) |
| `server/storage/secrets.ts` (+test) | AES-256-GCM at rest, keyfile/`GSC_SECRETS_KEY`, legacy plaintext migration |
| `server/agent/detector.ts` | `planComparisons` inverted-index candidate gate (O5-2) |
| `API_CONTRACT.md` | error table + cross-cutting semantics documented |

### M1 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Tests | `npm test` | 67 pass (+18 hardening) |
| Eval probes | `eval-probe.mjs` live | 15/15 (malformed JSON now 400) |
| Rate limit | 13 rapid ingest posts | 10 pass-through → 429 + `Retry-After: 5` |
| Security headers | curl -D | nosniff / DENY / no-referrer present |
| Secrets at rest | secrets.test.ts | ciphertext only on disk; wrong key fails closed |

### PLAN-8 checks (2026-11-20)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass |
| Tests | `npm test` | 49 tests pass (1 new: seeds 6 dimensions, refuses unknown definition, scope validation, profile confirmed-only round-trip) |
| MCP | live `tools/call gsc_get_user_profile` | returns only confirmed User Profile values via `/api/v1/profile` |
| UI | `shots/07-object-detail.png` (Meta Tags block), `21-settings-tags.png` (definitions + User Profile + NEW DIMENSION), `22-overview-bottom.png` (Meta Tags summary) | verified |

### Routing system checks (D-078, 2026-11-21)

| Check | Command / method | Result |
|---|---|---|
| Types / build | `npm run check` / `npm run build` | pass (0 errors) |
| Tests | `npm test` | 110 pass (10 new: routes round-trip, matchPath, params, query, 404) |
| Deep link | `shots/routing-raw-list.png` (`/raw`) | Raw list renders from URL ✓ |
| 404 | `shots/routing-notfound.png` (`/nope`) | 404 + "返回首页" ✓ |
| Unit | `src/app/routes.test.ts`, `src/lib/router.test.ts` | parsePath/buildPath inverse, `:param` match, day query |

Frontend URL router live (`src/lib/router.ts` + `src/app/routes.ts`): deep-linkable, shareable URLs,
browser back/forward (popstate), route params (`/raw/:id`, `/contexts/:id`, `/clusters/:id`), 404.
Zero-dependency (no react-router). See `ROUTING_SYSTEM.md`.

## 5. Assumptions still unverified

- Docker PostgreSQL container startup (D-026 switched active adapter to PGlite).
- PostgreSQL adapter for managed/deployment use; not implemented.
- Phase 05 scenario evaluation has not yet been executed.

## 6. Next action

Phase 05 — execute scenarios A–D, record observed results, known limitations and Thylas integration requirements. Do not start without user approval.

## Phase 07 — V1 痕迹层（M1）：COMPLETE（2026-11-22）

- 写入点：detail GET 记 `opened`（10 分钟节流）；updateItem 记 `updated`/`status_changed`（detail=changed_keys，含 `fields.<key>`）；POST /api/proposals 记 `proposed`（actor=agent）。
- 聚合：`activityCountsByItem`（一次 inArray GROUP BY，零 N+1）→ GET /api/items 附 `activity` map（listItems 客户端聚合时透传）。
- 前端：ActivityBars 双色条（蓝=你/橙=Agent）挂列表行尾；详情足迹行「你 N 次 · Agent N 次 · 最近 T」（DetailShell footprint 槽）。
- 无需迁移（events.actor/action 已存在）；repo/items.ts 为事件唯一写源（避免双记）。
- 验证：tsc=0 lint=0 vitest 136/136（+server/engagement.test.ts）；DOM 探针 174 条；截图 v1-activity-bars.png / v1-footprint.png。

## Phase 07 — V2 多投影切换（M2）：COMPLETE（2026-11-23）

- ViewMode 五态（list/grid/relations/timeline/spatial 占位）+ ViewSwitcher（raw/objects 页）。
- TimelineView：当前筛选集事件流按日分组，蓝/橙 actor 色点+动作标签+点击跳详情。
- RelationsView：SVG 固定分层布局（非图库），实线=已确认边、虚线=待确认 association 提案，点击开详情。
- 新只读端点：GET /api/events?item_ids=（限 200 ids/1000 条）、GET /api/relations?item_ids=（两端均可见才返回）；均注册 KNOWN_ROUTES（顺手补漏 POST /api/relations 注册漂移）。
- Saved views：命名筛选+视图组合存 localStorage（保存当前筛选/视图库/删除）。
- 验证：tsc=0 lint=0 vitest 138/138（+server/views-projections.test.ts 2 测）；零副本探针 10 次切换 0 写；截图 v2-relations.png / v2-timeline.png。

## Phase 07 — V3 归因与提案面（M3）：COMPLETE（2026-11-23）

- actor 穿线：updateItem(opts: actor/via)，提案接受 → actor=agent + `via proposal <id>`；association → relation created_by=agent；cluster → target 补 agent 事件。
- computeAttribution（src/lib/events.ts 纯函数）：编辑计数 + field_owners（最近编辑者优先）；GET /api/items/:id 附 attribution。
- 详情页：归因条（你 N 处编辑/Agent N 处编辑/N 条提案待确认）+ 字段行尾编辑者圆点 + 内嵌提案行（采纳/拒绝/暂缓=本地收起）。
- 词表纪律：提案状态仅 accepted|rejected（暂缓不入 schema）；正文逐字下划线/意图推断/冲突合并 UI 后置。
- 验证：tsc=0 lint=0 vitest 140/140（+server/attribution.test.ts 2 测）；截图 v3-attribution.png。

## Phase 07 — V4 空间工作台（M4）：COMPLETE（2026-11-23）

- SpatialView：拖放摆位（pointer 事件，位移阈值区分点击）+ 矩形圈选（虚线框=上下文边界）+ 底部条「圈定 N 项 · 改边界 · 提交给 Agent · 钉住摆位 · 清空摆位」。
- 委派真链路：圈选项 → POST /api/agent/propose（ChunkSuggestion）→ 逐条落 POST /api/proposals（semantic_name/classification，source=agent）→ 紫框提案卡落目标卡旁（按目标堆叠），三键复用 V3。
- Q-E 两档：scratch=gsc.spatial.v1（localStorage）；kept=spatial_layouts 表（0012 迁移，逐行坐标，owner+page 主键）+ GET/PUT /api/spatial-layout（PUT idem）。「钉住摆位」scratch→kept 升档。
- 零副本：摆位/圈选/切换仅 localStorage+GET（探针 12 切 0 写）；分类提案接受仅落定不自动改类（如实）。
- 验证：tsc=0 lint=0 vitest 167/167（+server/spatial.test.ts：round-trip/replace/owner 隔离/契约守卫）；截图 v4-spatial.png（圈定 20 项 + 上下文条 + 提案卡）。

## Phase 07 — V5 场景闭环（M5）：COMPLETE；Phase 07 全部完成（2026-11-23）

- 双场景闭环：A（20 材料 file source 入料）/ B（10 URL 采集，2 重试后 10/10）→ 圈定 → LLM 委派 → 提案卡 → 裁决 3采/3拒/1缓 → 归因溯源。
- 归因对账：scripts/verify-attribution.mjs + data/v5-ledger.json → 7/7 PASS（via proposal 紫迹、拒绝零编辑、web 基线全对）。
- 写账本：32 入料 + 80 提案 + 6 裁决，背景写 0（探针实证）。
- 发现（P1 待修）：提案堆积（detector 噪声+管线按 chunk 产命名，单目标 12 条）· 采集无自动重试 · 管线命名粒度。
- 结论与三感觉核对：docs/research/malleable-context-space/PHASE_07_M5_结论.md。
- **Phase 07 COMPLETE**：M1 痕迹（D-089）· M2 多投影（D-090）· M3 归因提案（D-091）· M4 空间（D-095 并行线 + D-097 集成验收）· M5 闭环（D-098）。验证基线：tsc=0 lint=0 vitest 167/167。

## P1 提案面治理：COMPLETE（2026-11-23，D-099）

- 根因修复：detector 去重键错配（metadata:id:null vs metadata:id:）→ 统一 relKey + 同目标同类 pending 上限 3。
- 管线命名聚合：12 条/目标 → ≤2（semantic_name+classification 各一，rationale 汇总，纯函数单测）。
- 采集自动重试：retryable 失败退避重排（updated_at 闸 0/60/120/180s），3 次后终态 failed（retry_count 字段启用）。
- UI 折叠：详情同 kind 折叠组（12 行→3 组）+ 空间每目标一卡「+N」展开。
- 存量清理：dedupe-proposals.mjs 两刀（identical 去重 + 超 cap 收尾），带限流重试；pending 497→255、0 重复、堆叠≤3（verify-proposal-hygiene PASS）。
- 验证：tsc=0 lint=0 vitest 182+1skip/183（+server/hygiene.test.ts 4 测：双跑零增量回归/上限/聚合/重试退避）。

## LOCAL_SIM 云端同构采集模拟：COMPLETE（除 compose 起套门）（2026-11-23，D-101）

- 同构拓扑：docker-compose.yml（db=PostgreSQL16/api/worker 四卷，= 云部署文件）+ Dockerfile + GSC_WORKERS 拆分；PGlite 退居单测。
- schedules 注册表（0013 迁移，逐列）+ worker 进程调度器（到期判定/running 闩锁/僵死回收）。
- 文件夹扫描适配器（只读、hash 增量、快照幂等、单轮上限 200）+ 爬虫适配器（SSRF、2s 间隔、data/crawl 留档 HTML+meta）。
- 独立 dashboard（D-102）：dashboard/（8790 静态+/api 代理），不进 GSC 页面；启动器 start-gsc-dashboard.bat 在桌面 bats 文件夹。
- 实测（裸模式）：文件夹 run-now scanned1/imported1；网页 run-now fetched2/imported2 + 留档 4 文件；控制台截图 local-console.png。
- ⏳ 待办：docker compose up 起套 + down/up 卷持久演练（需用户启动 Docker Desktop）。
- 验证：tsc=0 lint=0 vitest 191+1skip/192（+server/schedules.test.ts 3 测）。

## G2 三端采集闭环：COMPLETE（opencode/codex 真跑一轮待补）（2026-11-23，D-103）

- `/api/ingest/batch`：分组（client×project×session）→ agent source 锚点 + 快照幂等 + Light Up 管道 + 归块 cluster 提案（best-effort）。
- `integrations/gsc-push.mjs` 共享 CLI（--codex-event notify 入口 + rollout 收割）；opencode 插件（session.idle）；codex notify 配置件；WorkBuddy skill（用户级 `~/.workbuddy/skills/gsc-push/`，能力表+核对清单）。
- cluster accept 归并语义：同名 cluster 加入成员而非新建（D-042 延伸）。
- 实测（WorkBuddy 真链）：push imported=1 / 重推 skipped=1（幂等）/ 命名+分类提案落卡 / 归块 block_proposals=1。
- 实测修 2 bug：LLM 包壳数组契约容忍 · 归块幻觉 id 守卫（详见 KNOWN_ISSUES）。
- G3 兼容矩阵补全（component-list.md）：三端采集 ✅、codex 上下文注入 ❌、MCP 读 🔜。
- 验收补充（D-104）：codex 链全通（notify 链式派发器保 Desktop 原钩子 + 真实 rollout 收割入库）；opencode 插件双加载器适配（V1 server()/V2 id+setup，加载验证干净）；WorkBuddy 全通。真轮末触发待用户日常使用验证（无头 exec/run 在本机环境挂死，见 KNOWN_ISSUES）。

## META_TAG_SYSTEM_V1：COMPLETE（2026-11-24，D-105）

- 0014：meta_groups（四组预置+visibility_default 云域提示）· meta_tag_groups 多父边 ·
  assignment_params/item_meta_params 两层 typed 参数 · 幂等打标索引 · proposals.related_definition_id。
- 闭环：定义（设置页 tag 表单多选组）→ 建议（suggestMetaTags 从现有定义选+幻觉 id 守卫）→
  确认（accept=confirmed=1，D-066）→ 打标（带参）→ 筛选（?group=&tag=&param.k=v 交集 + UI 组 chips）。
- 实测：vitest 4/4 + 全量 198+1skip/199；手动腿全链（多父/带参/交集筛选）；meta-filter-chips.png。
- 待后置：tag→tag 层级 · confidence 生效 · 组管理 UI · 云同步（visibility_default 只是预留）。
- G5 收尾（D-106，2026-11-24）：pending_definition 提案流——发明新 tag 一律走
  `new:<name>` 引用 + pending_definition 提案；accept 建定义并升级引用，meta_tag 才落打标；
  定义未确认前 accept meta_tag = 保持 pending + blocked 溯源（实测揪出消费缺陷已修）。

## G2 三端集成管理面：COMPLETE（2026-11-24，D-108）

- 设置→连接「三端采集」区：4 卡下载（插件/派发器/CLI/skill 镜像）+ 复制安装命令 + 连接灯
  （agent:<client>:* 锚点+最近活动）+ 「测试链接」（真 ingest 路径自推）；Token 生成/吊销用
  既有 TokenSection；`/settings?section=connections` 深链。
- API：/api/integrations/{files/:name,status,test}；ingest 核心抽 `server/intel/batch.ts` 共享。
- 实测：integrations.test 1/1 + ingest 3/3 + 三端点 live + integrations-panel.png。

## SIDEBAR_PLAN：COMPLETE（2026-11-25，D-109）

- 侧栏新增「置顶」（spatial pinned 数据面+折叠存 UiPrefs）与「最近」（对话列表，GET
  /api/conversations，行→/chat/:id 占位视图）；两个「最近」语义分立（信息时间 vs 对话时间）。
- G7 数据骨架前置：0015 conversations/messages + repo/chat.ts + 3 路由。
- 实测：conversations.test 1/1 + sidebar-two-recents.png。黄点/真 ChatView/置顶动作随 G7。

## G7 Step 0/1：边界落账 + 数据层 0016（2026-11-25）

- Step 0：DESIGN_BOUNDARIES conversations 行拆分（GSC=信息工作对话与任务编排）· D-110 边界
  演进落账 · GOALS G7 → 执行中。
- Step 1：0016_chat_workspace.sql——message_blocks（kind CHECK 五类）/tasks（乐观锁 version）/
  task_stages（kind+status CHECK 枚举，状态机表）/uiflows（status CHECK）；ord 稀疏惯例
  （1024 间隔）；(message_id,ord)/(task_id,ord) 唯一。schema 注册全。
- 验收：chat_workspace.test 2/2（CHECK 拒非法枚举 ×4 / 稀疏 ord 插入+唯一拒绝 / version 默认 1）。

## G7 Step 2：仓储（PATCH 算子 + 状态机转移表）COMPLETE（2026-11-25）

- `repo/chat.ts` 扩展：messages/blocks CRUD（稀疏 ord 1024+竞态重试）· createTask/getTaskWithStages
  · **transitionStage**（转移表白名单 pending/running/awaiting_user/done/failed，非法
  InvalidTransitionError；每次迁移留 task_events 对账）· **patchTask**（op_hash=sha1(canonical op)
  幂等；纯增即时/删移改 kind 落 task_patches 提案；乐观锁 version 批进一次）· resolvePatchOp
  （accept=应用，reject=留痕）。
- 0016 补 task_patches（任务域提案载体——proposals.target_id 是 items 外键指向不了 task，
  D-042 不变式按域分载体）+ task_events（任务域审计线）。
- 实测修 3 真问题：version 双倍递增（改批进一次）· 并发 ord 竞态（唯一键+重试）·
  drizzle 违例检测（pg code/detail 在 cause 链，递归检测）。
- 验收：chat_workspace 5/5（转移全 pair+非法拒+events 对账 / op_hash 重放零重复+分流+
  裁决 / 并发 ord 全落）。

## G7 Step 3：薄编排器 COMPLETE（2026-11-25，D-111）

- `agent/structured.ts`：structuredCall（extractJson→validate→修复重试 1 次→PlanError）。
- `agent/uispec.ts`：generateOnboardingFlow（LLM 产 DSL 文本+模板兜底）。
- `agent/orchestrator.ts`：startTask（指令→计划生成→任务卡→runStages）· runStages（每轮
  重载新鲜状态、四执行语义编排既有引擎、重试≤3 退避、confirm 停 awaiting_user+uiflow 落）·
  resumeTask（user_input→恢复续跑）· StageExecutor 插座（tool-loop 预留）。
- 执行语义：collect=分词多查+零命中兜底取最新 · synthesize=suggestForChunks/meta 提案
  （读 collect.detail refs）· compose=LLM 草稿+模板兜底 · confirm=DSL+停点。
- 实测发现（记 D-111）：chatComplete 内建重试吸收瞬时错（stage 下自愈）；compose 模板兜底
  不红标——stage 级重试/红标以「解析违约」路径实测。
- 验收：orchestrator.test 4/4（成功链含停点/uiflow/提案 · 回退默认管线+note 明示 ·
  重试留痕+三连违约红标 · resume 恢复续跑至任务完成）。

## G7 Step 4：API 层 COMPLETE（2026-11-25）

- 路由：POST/GET /api/conversations/:id/messages（发指令→startTask 同步执行→201 返执行后
  真实态；消息+块 cursor 分页）· GET/PATCH /api/tasks/:id（投影源 task+stages+uiflows+patches；
  卡内 PATCH 带乐观锁）· POST /api/tasks/:id/advance（awaiting_user→resume / 否则手动推进）。
- 错误语义：409 VersionConflict · 422 非法迁移/完成段不可推进 · 404 目标缺失 · 400 契约。
- generatePlan catch-all（任何失败回退默认管线，note 明示不阻塞）；startTask 响应返回执行后
  真实阶段态（非 createTask 快照）。
- 验收：chat_api 2/2（201 骨架+默认管线回退+块/投影源 · 400/404/409/422/算子契约）+ curl 真验
  全链（awaiting_user 停点+uiflow 落+PATCH applied+409+422）。

## G7 Step 5：ChatView 骨架 COMPLETE（2026-11-25，V1 收口）

- `src/views/chat/`：ChatView（消息流+块渲染+底部输入）· TaskCard（「新建任务」+管线小卡
  序号/状态色/awaiting_user 黄标+展开 steps+卡内「还有想添加的？」→ PATCH add_stage 乐观
  ghost）· chat.module.css。块渲染五类：text/note/operation(=TaskCard)/reference/flow。
- App 'chat' 路由换真视图；api.ts +sendChatMessage/getTaskProjection/patchTaskOps/advanceTask。
- 实测截图 gsc-chat-v1.png：对照 §0.5 V1 行全中（任务卡灰卡/五段管线状态色/黄标/卡内输入/
  灰播报/交互面 chip/底部输入；05 导出PDF=PATCH 实证在列）。
- 记录：Composer 全量接入后置（V1 轻量输入对齐原型）；V1 轮询（任务卡 2s/消息按需）。

## G7 Step 6：DSL 解析器 COMPLETE（2026-11-25）

- `src/lib/uiflow.ts`：parseFlow（行式 tokenizer→AST→四道校验：词表白名单/字段类型/
  reference 形态+checkReferences 存在性/confirm 提案动作白名单）+ 降级链（单行降级 note
  原文保留→整流降级全 note 不丢输入）+ renderFlow（逆向，round-trip/uispec 模板共用）。
- 安全限制：节点≤30/字段≤40/值≤2000/标题≤80/`!dsl v1` 版本标（未知版本整流降级）。
- uispec 模板修正：`confirm write: pending` → `metadata(plan)`（pending 非法动作）。
- 验收：uiflow.test 6/6（文法全过 · 非法词/动作降级保文 · 引用校验 · 整流降级 · 限制 ·
  round-trip fuzz 50 例恒等）。

## G7 Step 7：FlowPanel Drawer + confirm→提案 COMPLETE（2026-11-25，V2 收口）

- `FlowPanel.tsx`：右侧 Drawer ≈64% 宽（portal 不卸载消息流）· review 可改预填/collect 表单/
  choose 单选/写入清单/确认写入；降级内容如实展示；`?flow=` 深链。
- `completeFlow`（orchestrator）：confirm 动作→提案映射——meta_tag（按名解析定义；未命中走
  pending_definition+new: 引用，D-106 复用）· cluster/semantic_name/classification/metadata
  直落 kind · association/dedupe/pending_definition 仅记录；表单结果回流 stage.detail；
  uiflow→done→resumeTask 续跑。
- 路由 GET/POST /api/uiflows/:id(.complete)（404 前置检查）。
- 验收：flow_complete 2/2（三动作映射含未命中双提案 · 回流/续跑/幂等 · 路由契约/404）+ 截图
  gsc-chat-v2-drawer.png（§0.5 V2 行全中）+ curl 真链（confirm 停点→done、续跑至 task done、
  uiflow done；proposals=0 因旧模板 confirm 行降级——映射路径 vitest 已证）。

## G7 Step 8：V2 收口（2026-11-25，D-112）

- §0 场景端到端实证（8793 真链）：发指令→任务卡管线→卡内 PATCH「导出PDF」→synthesize
  红标（LLM 401）但管线穿到 Onboarding→Drawer review 改值/collect 输入→confirm→**1 条
  metadata 提案落地**（rationale 带表单值）→PATCH 段续跑 done→uiflow done→task failed
  （红标可见）。
- D-112 运行器语义：增强段失败不阻塞（仅 awaiting_user 停点返回）；相关套件 8/8 零破坏。
- 环境发现：.env.local 的 GSC_LLM_API_KEY 当前 401 失效（fallback:True/synthesize 失败根因）。
- 验收图 gsc-chat-e2e-final.png（任务卡红标+失败原因+引用 chip+播报流）。

## G7 Step 9：双时间线余项 COMPLETE（2026-11-25）

- 对话行 **awaiting_user 黄点**：listConversationsWithStatus 聚合（task_stages join）→ 侧栏
  琥珀点（实测：停点会话 True/余 False；截图 sidebar-awaiting-dot.png）。
- **reference 块可点开**：chip → openItemInPage 导航条目详情。
- **播报四类完备**：启动（正在启动任务管线）/推进（正在执行：X）/停点（启动 Onboarding 的
  交互流）/恢复（用户输入已收到（恢复执行））+ 终态播报。
- 验收：chat_workspace 7/7（黄点正确 · 四类回放+task_events 对账≥每段一次迁移）。

## G7 Step 10：V3 收口 / G7 总账（2026-11-25，D-113）

- G7「GSC 对话」V1+V2+V3 十步全落：数据层（0015/0016 八表）· 仓储（PATCH 幂等/转移表白
  名单）· 薄编排器（D-111/D-112）· 8 路由 · ChatView/TaskCard/FlowPanel · DSL 解析器 ·
  双时间线。E2E §0 场景真链 + 四图验收；全量 237+1skip/238。
- 遗留（已记 D-113）：LLM key 401 · Composer 全量/WS · PATCH kind 启发式 · tool-loop 插座。

## G7 正式验收：PASS（2026-11-25）

| 门 | 证据 | 结论 |
|---|---|---|
| 状态机 | 转移表白名单（chat_workspace 全 pair）· 422 实测 · 重试≤3 红标（orchestrator 测） | ✅ |
| LLM 任务层 | 回退默认管线+note 明示（orchestrator 测+真链 fallback:True）· 修复重试 1 次 | ✅ |
| PATCH | op_hash 重放零重复（applied:1→replayed:1）· 纯增即时/删移改提案 · 409 实测 | ✅ |
| DSL | 白名单/引用校验/降级不丢输入/round-trip fuzz 50（uiflow 6/6） | ✅ |
| 确认 | complete→1 提案→**accept 落定 accepted**（prp_479611ab，D-042 对账） | ✅ |
| 投影 | 消息块回放完整（四类播报）· task_events≥每段一迁移对账 | ✅ |
| 回归 | tsc=0 lint=0 **vitest 237+1skip/238**（51 文件） | ✅ |

真链冒烟（8793 fresh）：发指令→管线→PATCH→重放幂等→Drawer complete→提案→accept→409/422→
终态（synthesize 红标可见/续跑至 done/task failed 如实）。四图验收（v1/v2-drawer/e2e-final/
awaiting-dot）。**验收结论：PASS**（遗留项见 D-113，均非阻塞）。

## UI_PARITY_FIX_PLAN R1–R5：UI 保真修复 COMPLETE（2026-11-25）

- R1 浅蓝大泡+顶栏 · R2 任务卡竖排四步+Onboarding 绿边英文三步+语义标题+卡内右栏 ·
  R3 播报精简（内部日志只留审计线）+ 灰说明块原型原文 · R4 生成器带候选（无 key 也丝滑）+
  FlowPanel stepper 点选即流转 · R5 composer 胶囊+附件/模型条只读形态。
- 截图 parity-r1-r3.png / parity-r4-stepper.png，P0 1–9 全打勾（UI_PARITY_AUDIT 修复结论）。
- 测试口径更新：播报四类（启动=正在启动信息收集管线/停点/恢复/终态），内部执行日志不出消息块。

## 生成页面居中 + 底层框架调研（2026-11-25）

- FlowPanel 从右侧 Drawer 改**居中模态**（min(760px,92vw)、圆角 16、阴影）——创始人要求
  「生成的页面在中央」；截图 flow-centered.png。
- 调研结论（UI_FOUNDATION_RESEARCH.md）：**不换框架**（Tailwind/shadcn 成本高、审美冲突）；
  走路线 B——令牌收口 + 原生 `<dialog>` + CSS transition（零依赖）；Radix 仅在出现多模态
  堆叠/焦点事故时引入。

## META_TAG_PIPELINE M1–M3：识别管线 COMPLETE（2026-11-26，D-115）

- detect 轮 3→5 维：+meta_tag 建议（suggestMetaTags×未打标条目×定义表）+tag discovery
  （规则候选→LLM 规范名→pending_definition，同名幂等）；report 扩 meta_tag/discovered/
  candidates/llm（ok|skipped|absent）。
- ingest/batch 收尾钩子 maybeDetectOnIngest（仅新增、GSC_DETECT_ON_INGEST=0 关、非阻塞）。
- dashboard（8790）：「识别管线」面板——一键全量识别+报告展示+待裁决提案按维计数；
  server.mjs API_PORT env 化。
- 实测：detect 真链 llm=skipped 如实（401）；10/10 新测（含降级/幂等/开关/同名不重复）。
- 遗留：LLM 维真值验证待换 key；M4 四轴接线待 G6 B 批。

## 全站 UI 体检第 2 轮 + P0 修复（2026-11-26，SITE_UI_AUDIT）

- 11 视图逐页截图审计；P0 两项已修：① 页头筛选 chips 贴顶截断（限定 raw/objects+页边距）
  ② overview 提案卡 JSON 泄漏（humanizeProposalValue 可读化，同步 detail/lightup/spatial）。
- P1 七项入档（sync 色块/recently 空态矛盾/lightup 线索/页距/原生 select 等），
  修法前置=令牌收口（路线 B）。截图 audit-*.png / fix-*.png。

## FORAGENTS F1：Agent 自举教程 COMPLETE（2026-11-26）

- 内容源 `docs/agents/foragents.md`（真 .md 文件，单一源）+ `server/agents-tutorial.ts`
  （readFileSync 导出）+ `GET /api/foragents.md`（text/markdown 直写，无 idem——
  幂等包装要求有返回值，void 直写会被转 JSON 的坑）+ 隐藏视图 `/foragents`
  （ForAgentsView：极简 MD 渲染+代码块复制按钮；ViewId 加 foragents、不进 GROUPS）。
- 七节内容事实核对：env 实名 GSC_API_TOKEN（差点写成 GSC_TOKEN，测试锚死）· MCP 9 工具
  断言防漂移 · markdown 源改文件存储（模板字面量 \` 在 esbuild/node 行为差异的坑）。
- 验收：curl GET text/markdown 200+七节+9 工具名 · foragents-page.png（导航无入口）·
  foragents.test 4/4 · 全量 245+1skip/246。

## USER_PROFILE_INIT U1：初始画像构建管线 COMPLETE（2026-11-26，USER_PROFILE_INIT_PLAN）

- 文献检索（ai-know-you Calibration/画像三字段/Progressive Profiling/Birth System 90s）→
  设计=四屏映射既有资产（源连接→合成→校准→引导），不新增 item type。
- 落地：0017 迁移（users.companion_name）· agent/profile-init.ts（ensureProfileAnchor
  source_label=user_profile 幂等锚点 + buildInitialProfile：伴灵名 Tau+用户画像/个人经历两组
  限定打标提案+401 降级）· POST /api/profile/init（201+报告）。
- 实测：3/3（锚点幂等/伴灵名持久化/组限定提案挂 chunk/降级）+ 全量 248+1skip/249。
- 待办：U2 屏 1/2 UI · U3 屏 3 引导 · U4 语音（Fish Audio）+X OAuth。

## USER_PROFILE_INIT U2/U3：三屏 UI 还原 COMPLETE（2026-11-26）

- 独立壳层 `/onboarding`（无侧栏/无命令面板，原型白底全屏）：屏 1 源连接（四 logo 卡+绿勾+
  composer 三件套）· 屏 2 依次 notes（正在构建→已完成→容我介绍）+Tau 吉祥物+命名+「继续画像
  的初始化:3」· 屏 3 大字+黄色小鸭+scroll 提示+「进入 GSC」。`?step=` 深链（屏 2 自动续跑合成）。
- 屏 2 驱动=POST /api/profile/init（真实管线）；伴灵名 GET/POST /api/profile/companion
  （持久化 users.companion_name，守门测试抓漏后补 idem）。
- 验收：三屏截图对照原型全中（g8-step1/2/3.png）· 全量 248+1skip/249。
- **100% 还原修正**：手绘 SVG 全部替换为真品牌资产（CHORD Character Universe，MIT）——
  Tau.jpg/Gamma.jpg/gsc logo.png → public/brand/；三屏重截对照原型一致（g8-step1/2/3.png）。
- 待办：U4 语音（Fish Audio）+X OAuth 真接入；源 logo 品牌图标替换占位字卡。

## USER_PROFILE_INIT U4：语音+OAuth+品牌图标 COMPLETE（2026-11-27）

- **Fish Audio TTS 真接入**（官方 API 核对：POST api.fish.audio/v1/tts，Bearer，s2.1-pro-free
  免费档）：integrations/fishaudio.ts + GET /api/tts/status + POST /api/tts（mp3 二进制）；
  屏 3「🔊 让 Tau 开口」按钮（blob→Audio play）；未配置如实上报（502+提示）。
- **X OAuth 2.0 PKCE 管线**：integrations/xoauth.ts（authorizeUrl/exchangeCode）+
  /api/auth/x/status|start|callback（verifier 进程级暂存，302 跳转）+ 0018 oauth_tokens 表；
  env=GSC_X_CLIENT_ID/SECRET；未配置=屏 1 占位+如实状态。
- **品牌图标**：X 卡换真实官标 SVG（修复字重复 bug）；其余源卡字卡占位。
- 验收：u4_integrations 3/3（官方端点断言/未配置如实/status）+ 真链（tts/status·auth/x/status
  未配置如实）+ 三屏截图（X 官标/语音钮）· 全量 252+1skip/253。
- 配置即活：设 GSC_FISH_AUDIO_KEY / GSC_X_CLIENT_ID+SECRET 后无需改码。
- **首页双视角（2026-11-27，创始人指令）**：Start 页顶部 Start/Overview pill 切换两个视角
  （Overview 视角内联渲染 OverviewPage）；侧栏高亮名跟随视角（overview 视角→高亮「总览」）；
  go('start') 重置回 Start；?home=overview 深链。侧栏导航/总览页本身不变。
- **系统接线（2026-11-27）**：/api/profile/status + 首启自动进入 onboarding（未初始化→跳三屏，
  gsc.onboarded 标记防重复）+ Start 页「初始化画像」快捷入口（补做/重跑）。
  真验：status {initialized:true, companion:Tau, user_name} · g8-start-entry.png（按钮就位）。

## OVERVIEW_REDESIGN OV-BE + OV1 COMPLETE（2026-11-27）

- **OV-BE**：repo/overview.ts 两个只读聚合（overviewStats 7 日 events 桶+今日 items/proposals；
  overviewFeed events+proposals 合流倒序+标题 join）+ GET /api/overview/stats|feed + 2/2 对账测试
  + 真链（stats 天桶实数/feed 出「我的秘密基地」等真实叙事行）。
- **OV1**：OverviewPage 欢迎区（欢迎回来,{user_name}+副语）+源行（X 官标+书签/灵感/知识库
  线稿图标+X 连接绿勾=oauth_tokens 真状态）+「进入用户画像 →」（落点=提案队列）+seg 挪欢迎行
  右侧（顶栏 seg 仅 Start 视角显示）；旧区块自然下沉保留。
- 视觉超越草稿（计划 §2 标准）：ov1-welcome.png 实证。
- 待办：OV2 数据卡 / OV3 叙事活动流 / OV4 无边界横滑区 / OV5 长页整合。

## OVERVIEW_REDESIGN OV2：今日数据传输量卡 COMPLETE（2026-11-27）

- OverviewPage 源行右侧数据卡：「今日数据传输量/流量图」手绘 SVG 7 日柱状（今日柱强调色，
  hover 出日期+条数 title）+ 副指标（今日新增 chunks/提案）——数据=GET /api/overview/stats
  真实计数（零依赖，零造假）。ov2-datacard.png 实证。

## OVERVIEW_REDESIGN OV3：叙事活动流 COMPLETE（2026-11-27）

- src/lib/narrate.ts 纯函数叙事模板（事件按 actor 你/Agent+动词映射；提案映射 Agent 叙事句；
  空标题兜底「已删除条目」）+ 3/3 单测。OverviewPage「历史记录」区块：灰底容器白胶囊行+
  来源图标（用户/星形/GSC 块）+相对时间；**最新一条黑底白字**（笔记原意）；空态引导不造假。
- 数据=GET /api/overview/feed?limit=5（oldest→newest 渲染）。ov3-feed.png 实证。

## OVERVIEW_REDESIGN OV4：无边界 cluster 横滑区 COMPLETE（2026-11-27）

- 「下面想编辑什么？」渐变无边界 subsection（**仅此区无边界**，C 纠偏口径）：
  浅暖灰渐变圆角容器+无边框白半透明 tiles（title+条目数）；**三路交互**——按住拖动横滑
  （grab/grabbing+moved 防误触）+scroll-snap+←→键盘（focus-visible 焦点环）+reduced-motion 降级。
- 数据=clusters prop 真列表（≤12）；空态引导如实。ov4-band.png（3 真 cluster）实证。

## OVERVIEW_REDESIGN OV5：长页节奏对照笔记 COMPLETE（2026-11-27）

- 旧区块节奏：待裁决+最近双栏并排（笔记底部两块）· 全页 .section 44px 垂直节奏 ·
  statGrid 2 列配平 · 统计卡灰白化（.page scope，尊重全局色块轮换，见 D-117）。
- ov5-long.png（1440x2400 全页）：欢迎→源行+数据卡→历史记录→横滑区→统计→双栏→
  关联组/组织活动/标签云，节奏均匀。OVERVIEW_REDESIGN 五批全落（D-117）。
- 尾巴：整页视觉微调随真实数据增长再调；叙事文案待创始人美化（笔记自注，KNOWN_ISSUES 级）。

## OVERVIEW_REDESIGN 文案美化 v1（2026-11-27，待创始人过目）

- narrate.ts 词彩升级（事实不变只换叙事词）：事件=「写下了/添了新笔墨/请进档案柜/换了个新名字」；
  提案=「挑好称心标签/想好了名字/该有个归处/细查来龙去脉/心意相通/嗅到新标签/警觉发现重复」。
- 3/3 测试同步；ov-copy-v1.png 实效（「你写下了「我的秘密基地」」末条黑底）。
- Status：v1 待创始人过目 → 定稿或改写。

## 模型配置/选择 UX M1-M3 COMPLETE（2026-11-27）

- **M1 测试连接+状态灯**：checkLlm()（真探针 ping）+ Composer 状态灯（ok 绿/fail 红/idle 灰），
  健康事件全局广播（gsc-llm-health）——api 层拦截 LLM 相关失败（/llm|401|api key/i）自动红。
- **M2 模型选择器升级**：菜单=搜索框+「最近 3」置顶（localStorage）+按 provider 分组全量列出+
  当前项 ✓ 常显+跨 provider 一步切换（provider+base+model 同 patch）。
- **M3 失败态可视化**：LLM 失败自动红灯；菜单 footer 测试连接旁灯常显。
- **顺手根治**：顶栏 seg/iconBtn/topSpacer 类名错配（styles 在 app.module 但类定义在 views.module）
  导致裸按钮堆叠——app.module.css 补齐（一行排布+灰胶囊白选中分段控件）。
- m13-composer.png 实证（分段控件+状态灯）。全量 257+1skip/258。

## Start 页动态提示行（2026-11-28，创始人定调）

- 主 GSC logo 下加「下一步我们 ____？」：固定句 Inter Bold（19px/700）；短语槽随时间轮换
  （4.2s fade 切换）且**各配字体**——添加些什么(Inter)/审查一个新项目(Georgia serif)/
  随便逛逛(mono)/聊聊最近的事(cursive)；短语集可随产品生长扩展（注记原意）。
- prefers-reduced-motion 降级（无 fade 直切）。next-prompt.png 实证。

## Sidebar 对话 thinking orbs（2026-11-28）

- ChatView 发送期间广播 gsc-chat-thinking 事件 → App conversations 记 thinking 态
  （refetch 保活不被冲掉）→ 侧栏对话行显示 ThinkingOrbs（三枚渐变光球错相脉动：
  紫/青/粉 radial-gradient，1.15s ease-in-out，错相 180ms）。
- 优先级：thinking orbs > 等你确认橙点；reduced-motion 降级静态。
- thinking-orbs.png 静态验（orbs 为生成瞬态）；全量 257+1skip/258。

## CLUSTERS_UI_PLAN CL1-CL3 COMPLETE（2026-11-28）

- **CL1 书架墙+Gallery 网格**：书脊卡（id-hash 色脊+成员/创建时间 meta+7 日密度条+待裁决红点）
  与 Gallery 封面卡（低饱和语义底色+56px 自绘符号**按成员数自动分派**[书架线/双叠方块/点阵]+
  状态点+底缘密度条）双视角；排序 pills（最近活跃/成员数/名称，默认最近活跃）；
  密度=成员 events 一次批取聚合（真数据）。**?view=list|grid 深链**（useViewMode 增强）。
- **CL2 详情重构**：语义名提案横幅（就地 ✓ 用这个/✕ 不用）· 成员卡片网格（✕ 角标移除）·
  添加成员=**搜索选择器**（点选添加，替代下拉）· **归块履历时间线**（narrate 同源叙事，
  倒序 ≤12+日期）· 定义/分享块与编辑/删除/共享功能全保留。
- 验收：cl1-wall.png/cl1-gallery.png/cl2-detail.png · 全量 257+1skip/258。

## AGENT_ACCESS MA-1/MA-2/MA-4 内核 COMPLETE（2026-11-28）

- **盘点更正**：v1 归一层已存在于 router.ts:1763（初版误报 404，grep 转义坑——已在设计文档
  §0 更正留痕）。真实缺口=mock-only 测试 → MA-1 补真链。
- **MA-1**：mcp_real.test.ts 3/3——MCP handler × 真实 router（零 mock），**v1 别名真证**、
  gsc_propose 真写 pending 提案；foragents.md §3.5 契约面宣布（v1 冻结+boundary 契约语义）。
- **MA-2**：agent/projection.ts 画像投影（四问：info/trajectory 强算、vision 带 inferred、
  position 仅 confirmed/no_confirmed_tags；boundary：coverage 三档+freshness+scope）+
  GET /api/clusters/:id/profile + MCP gsc_get_cluster 指向投影端点；断言 absent 标注存在。
- **MA-4 内核**：mcp_stdio_e2e.test.ts——真子进程 spawn npm run mcp + 真 stdio 管道 JSON-RPC
  + 本地 HTTP 桩真 socket（initialize/9 工具/真往返+v1 路径命中）1/1。
- 全量 261+1skip/262（+4）。待办：MA-3 Streamable HTTP · 三家宿主真机注册（手工）·
  gsc_get_context 同构投影。

## MCP_CODEX MC-1/MC-2/MC-3 COMPLETE（2026-11-28）

- **MC-1 立仓**：`GSC MCP for Codex` 独立可跑——tools.ts/index.ts 整搬（零 GSC 内部依赖）+
  package.json（bin/zero runtime deps）+ tsconfig + 两测试随迁（mock 10+stdio 真机 e2e），
  **新仓 11/11 全绿**。
- **MC-2 单源接回**：GSC `scripts/sync-mcp-codex.mjs`（--check 防漂移）+ npm run mcp:sync；
  单源=新仓，GSC server/mcp/ 为 vendored 拷贝（当前全一致）；GSC 全量回归绿。
- **MC-3 codex 特化**：README 三步接入（PAT→配置→验证）+ setup-codex.mjs（**只打印不写盘**）；
  配置格式已核对 codex 2026 多源文档（[mcp_servers.gsc] command/args/env_vars，密钥走
  env 转发不落盘）。
- 待办：MC-4 真机注册验证（需配合真机 codex，验证协议见新仓 README）；MC-5 git 依赖
  切换（待用户 push 新仓后把 GSC package.json 指向 git URL）。

## MCP_CODEX MC-4/MC-5 完成（2026-11-28）

- **MC-5**：git URL 分发定稿（github.com/CHORD-ai-org/GSC-MCP-for-Codex）；README 替换真
  clone URL；CHANGELOG 记录发布形态（npm 后置）。
- **MC-4 真机注册验证**（codex-cli 0.138.0 本机实测）：
  ① `codex mcp add gsc --env ... -- node src/index.ts` → `codex mcp list/get gsc`：
  enabled/stdio/command=node/args=插件路径/env 脱敏可见 ✓
  ② 协议真链（真子进程×真 API 8793）：gsc_search 命中「我的秘密基地」· gsc_propose 出
  提案 prp_016129e7… · 人裁决 accept 落库 ✓（验证协议除模型驱动全过）
  ③ **模型驱动 round-trip 阻塞**：`codex login status` = Not logged in（需用户 OpenAI
  账户登录 codex 后跑一条 exec 即补全最后一步）。

## G4A-1/A-2：画像碎片画布 COMPLETE（2026-11-28）

- **G4A-1**：agent/fragments.ts 装配器（五类：trait/experience/expertise/ask/placeholder，
  confirmed 过滤+组边分派+维度组空值→虚线占位）+ GET /api/profile/fragments + 3/3 测试。
  真链 6 碎片=4 ask+2 placeholder（无 confirmed 断言时占位如实=诚实设计）。
- **G4A-2**：ProfileCanvas——加载浮现动画（R8：文字在 DOM 先于动画，900ms 仅视觉层）+
  语义散落画布（kind 网格铺开防重叠+微抖动空间恒常，R1 ≤9/R2 四码：结论+维度色+类型+
  置信缩放）+ 拖拽（Pointer Events）+ spatial_layouts 即刻持久化（R5「你在塑造你的画像」
  反馈）；「进入用户画像」按钮落点改 user 页；UserView 保留为辅。
- 修复：trajectory 卡 verb 中文映射（英文直出瑕疵）；碎片布局重叠→kind 内网格铺开。
- 待 G4B（缩放引擎 L1↔L2↔L3+证据下钻）/G4C（L0 肖像+R7 关联线+可达性）。

## 画像画布 v3：Heptabase RE 视觉重设计（2026-11-28）

- 素材=Thylas/docs/research/conversational-canvas/05-heptabase-re-visual-reference.md
  （创始人自有 Heptabase 逆向工程视觉参考，tokens.css 精确值）。
- 呈现方式重构：碎片不再裸漂渐变底 → **分区淡色面+卡阵**（C12 大圆角淡色面+胶囊标签、
  C11 fill 卡 2 行正文、四问卡=便签黄 #f5e6a8、待了解=虚线空态）；token 全套移植
  （四级明度台阶/两级发丝线/三级文字/7 色 fill-solid 成对/ease-snap 120-200ms）。
- 布局数学：卡 172px 双列+五分区几何再平衡（修两轮溢出：单列→双列→clamp 2 行）；
  spatial 布局命名空间 user_profile_v2（旧散落布局不污染新卡阵）。
- G4B 缩放引擎/L1-L3/拖拽持久化/深链全保留。g4-v3-l2/l1.png 实证。

## 画像画布 v4：G4_ZOOM_DESIGN 四级缩放完整落地 + 相机感交互（2026-11-28）

- **四级语义缩放接通**（设计原文的 L0 之前缺席）：L0 远景·肖像（coverage 形状——strong 大圆/
  thin 小圆/absent 虚线）→ L1 碎片群（胶囊）→ L2 碎片（卡阵，默认）→ L3 证据链。
- **相机感交互**：连续滚轮缩放（指数速率）+**光标锚点**（transform-origin 随鼠标，地图手感）+
  停手 180ms **离散吸附**（0.42/0.66/1.0）+**跨级交叉淡入**（卡片→胶囊→肖像形状连续过渡，
  非硬切）+空间恒常（L0-L2 共用 SECTIONS 几何，胶囊点击飞相机到卡锚位+flash 高亮）。
- **概览+细节常驻**：Minimap（C18：分区色块+蓝色视口框随 zoom/origin 实时）+ ZoomDock
  （C20：−/百分比/+/级别芯片）；面包屑四级（肖像/碎片群/碎片/证据链）。
- 键盘：0-3 跳级/+−/Esc 逐级回退；背景双击=向内一级（锚点居中）。reduced-motion 全降级。
- g4-v4-l0/l2.png 实证；全量 264+1skip/265。

## COMPOSER_AT AT-1/AT-2：@ 引用选择器 + 引用落库（2026-11-28）

- **AT-1 选择器**（src/lib/mentions.ts + components/MentionPicker.tsx，主页/chat 共用）：
  输入 @ 触发；六组（条目/关联组/提案/标签/画像碎片，动作组按计划后置）；「最近 @ 过 3 个」
  置顶（localStorage）；窗口捕获阶段接管 ↑↓/Enter/Esc（textarea 不感知）；选中→胶囊（@标题 ✕，
  可多选可移除）；条目引用剥掉 @词由胶囊+关系承载，其余 kind 文本保留 @标题。
- **AT-2 落库**：chat `POST /conversations/:id/messages` 收 references（{id,title}，≤12，非法过滤）
  → 用户消息 message_blocks(kind=reference, ref_id, content=标题) 持久化+现有点回跳渲染；
  主 composer 条目引用 → relations(kind='mentions')（RELATION_KINDS 增 mentions，零新表）。
- **真交互验证**（CDP 打字/按键，无 mock）：主页 19 项出窗→Enter 选中→胶囊→输入框剩「帮我把」；
  chat 同挂载。at-picker/at-chip/at-picker-chat.png 三图；chat_api 测试 +1（3/3）。
- 顺手：清理 19 处历史 lint 错（unused/无效 eslint-disable/控制字符正则），lint 恢复真实绿。
- 待：AT-3 操作语义（@提案就地裁决/画像卡/改写提案）· AT-4 动作任务卡+页面上下文。

## COMPOSER_AT AT-3a：@提案就地裁决（2026-11-28）

- **协议**：references 带 kind；`kind=proposal` → message_blocks(kind=proposal_ref)（0019 迁移扩
  CHECK 约束）；其余仍 reference。
- **UI**：MessageBlocks 新增 ProposalRefCard——「Agent 建议 · {标题}」+ ✓ 用这个（绿）/
  ✗ 不用（描边）→ resolveProposal 真落库 → 「已采纳/已弃用」态+会话列表刷新。
- **实证**：真链（POST references kind=proposal → blocks 持久化）· at3-card-tall.png（裁决卡渲染）·
  chat_api 测试 +1（proposal_ref 块 + resolve 落库）；全量 266+1skip/267。
- 待 AT-3b：@关联组出画像卡（projection 内嵌）· @条目改写走提案 · AT-4 动作/页面上下文。

## 本地完整化第一批（2026-11-28，创始人「先把本地跑完整」）

- **文件导入走真管线**：`importFileObject` 从「裸建 raw.filecontent」改为 `POST /api/ingest/batch`
  （client=manual，project=本地导入）——切块/来源登记/归块提案真跑；导入后刷新 items/proposals/
  clusters/sources 并跳「原始信息」。真链：1 篇文档 → item + source 落库（foragents 教程进列表）。
- **登录诚实化（G0）**：移除密码框与「密码必填」假校验；界面明示本地预览（DOM 探针
  hasPassword=false）；收据改「Local preview identity created」。local-login.png 实证。
- **LLM 仍是唯一外部阻塞（已实锤）**：现有 GSC_LLM_API_KEY 对 mimo 端点 401、对 anthropic 403——
  需要有效 key；否则检测 LLM 两维/标题/提案/chat 计划全部降级（规则腿正常）。
- 全量 266+1skip/267 · lint 0 · 新条目正确出现在 /raw（local-raw.png）。

## 2026-11-29 · E6 G7 智能面复验 + benchmark 首跑

- 背景：旧状态写「智能面 LLM 401，计划全走 fallback」——E1 统一配置源后 DeepSeek key 实测有效。
- 复验：真实建会话 → 发消息 → `startTask` 产任务卡（标题/目标由模型定制）→ uiflow DSL 非模板
  （无 `GoatBed` / `2026-01..2026-11` 固定兜底文案）。
- benchmark 3 场景各产 1 条模型生成 uiflow：梳理上周会议记录并确认 / 把新来的资料归类 / 清理重复条目。
- 结果：3/3 generated，0 fallback。旧状态里的「LLM 401」已过期（见 GOALS/E9 订正）。

## 2026-12-04 · 官网重构（D-129，site/）

- **Completed**：`site/` 三文件整体重写——首屏碎片场（canvas，纸片 + 粒子三层）、统领段 sticky 四态场
  （碎片→点阵→点阵+弧线→同心场，滚动驱动）、产品预览四页签（资料/上下文/关系组/Agent Access）、
  01–04 四段叙事（深色问题段 / 结构化示意 / 网格曲面 / 三 Agent 汇入一个 Context）、接入栈
  （MCP·CLI·HTTP·宿主，复制真配置）、Cluster 接力（四角色 + reads/writes 联读）、Research Atlas
  （圆形领土，移动端降级索引）、收束声明。深色段导航自动反色。
- **Modified Files**：`site/index.html`、`site/styles.css`、`site/field.js`（全部重写）；
  `scripts/shot-site-v2.mjs`（新验收脚本）；`SITE_REBUILD_PLAN.md`（新）；`SITE_VISUAL_DIRECTION.md`
  （构图部分标 SUPERSEDED）；`DECISION_LOG.md`（D-129）；`THINKING.md`。
- **Design Decisions**：叙事编号沿用规划文档（01–04），统领段与产品预览不编号；动效只表达状态变化；
  `prefers-reduced-motion` 落静态终态；官网与应用解耦、零依赖、不引入构建步骤。
- **Assumptions**：产品预览里的示例条目（WorkBuddy 官网重构 / lemma-ai 后端等）取自本仓库真实材料，
  但规模数字是示意；图集状态为示意。
- **Known Issues**：字体依赖 Google Fonts；未接部署；图集移动端不保留地图。
- **Next Steps**：域名与部署（等创始人定）；如需真实数据，图集可改读 `/api/v1/clusters`。
- **Verification**：`node scripts/shot-site-v2.mjs` 22 张截图（1440/834/390 + reduced-motion），
  探针 0 JS 错误、overflowX=0、三 canvas 尺寸正确；CDP 真点击验证页签/复制/接力/图集。

## 2026-12-04 · 层叠滚动与动效 token（D-130）

- `site/` 的十段全部改成 sheet（负边距 28px + 22px 顶部圆角 + 向上投影 + 1px 边缘线），旧层在接缝处露出；
  右侧层索引 11 条，`mix-blend-mode: difference` 兼容深浅段，≤1180px 隐藏。
- 动效改为 token 驱动（transitions.dev）：入场 500ms / 12px / 3px blur / 40ms 错峰；页签切换 250ms blur 溶解；
  复制成功 350ms 回弹；接力详情 150ms 虚化换值。
- 修：`.relay-detail` 的 `position: sticky` 被后面的基础规则覆盖（grid-template 也被重置为 3 列）→ 合并规则，
  sticky 恢复，详情栏 253px 高、行程 172px。
- 验证：22 张截图 0 JS 错误 / 0 横向溢出；页签、复制、接力、图集、relay sticky 全部实测。

## 2026-12-04 · 衬线展示字与整屏独白（D-131）

- 展示字换成 Source Serif 4 + Noto Serif SC（400）；正文 Inter，标注 IBM Plex Mono。
- 新增两个 `.statement` 整屏层：`#lead`（在这里统领全局，全页最大字号 184px）、`#relay`（接力之问）；
  四态场标题降到 26–44px，接力卡拆成 `#relay-card` 独立层。
- 修：`.pivot-head--compact` 被后面的 `.pivot-head` 栅格规则覆盖（同权重、后写胜）→ 用双类提高权重。
- 修：移动端独白底部说明两栏挤成短行 → 改单栏；表格行 meta/time 同行左右分布，行高 100→69px。
- 验证：25 张截图（1440/834/390 + reduced-motion）0 JS 错误 / 0 横向溢出；层索引在每层正确高亮。

## 2026-12-04 · 去矩形、交互接入图、视差层深（D-132）

- 全站撤掉方框：`.panel` / `.cluster-card` / `.relay-detail` / `.atlas-map` / `.stage` / `.idea-figure`
  的边框与底色改发丝线或透明；`.tag` / `.status` 改成带圆点的文字；按钮与 chip 改胶囊；
  列表选中态用 `inset 2px` 墨线。
- 接入段重做：`<svg class="integration-map">` 四节点 + 曲线 + 中心圆，节点可点（键盘可操作），
  右侧说明同步切换；MCP JSON 与 quickstart 全部移除（`mcpServers` 在页面中已不存在）。
- 层深：`depthSheets` 每帧算 `cover`（top 越过 0 起算）与 `enter`，写 `translateY` + `--dim`；
  去掉缩放（实测整层缩放会在两侧露出纸边）。
- 字重：`.mono` 与全部小标签 500；正文段落 400。
- 验证：25 张截图 0 JS 错误 / 0 横向溢出；节点点击（HTTP）实测 kind/title/cmd/曲线同步；Access 页签无 JSON。

## 2026-12-05 · 演示动画重做（D-133）

- `Field` 渲染重写：两瓣碎片分布 + 深度分档（尺寸/透明度/漂移）+ 纸片（描边 + 两行细线）；
  四态场点阵按行列错峰形成波；关联态改 8 条短弧（曲率由间距推导）；终态四层椭圆 + 轨道粒子 + 中心十字。
- 删除舞台内 `.stage-grid`（CSS 网格框），场不再被框住；移动端不放纸片、粒子降为纹理。
- 验证：`crop-stage.mjs` 四态截图（t=0.04/0.38/0.68/0.96）+ 25 张全套截图，0 JS 错误 / 0 横向溢出。

## 2026-12-06 · 官网发布到 CHORD Pages（D-134）

- `site/` 整份复制到 `chord-ai-org.github.io/public/gsc/`：index.html / styles.css / field.js /
  assets（logo + 三张宿主 logo）；删掉旧版未引用的 `outline-crop.png`、`product.png`。
- Astro `npm run build` 通过（14 页），`dist/gsc/` 与源站一致；本地 8100 端口验证
  `/gsc/`、CSS、JS、三张 logo 均 200，0 JS 错误、0 资源失败。
- 修：冷缓存下中文字体晚加载会穿过行遮罩把首屏标题裁成一条 → `.display.is-ready` 控制遮罩与入场动画，
  仅在 `document.fonts.ready` 500ms 内完成时启用。
- 待办：chord 仓 push（本机无 GitHub 凭据）；CHORD 站点导航暂无 `/gsc/` 入口。

## 2026-12-06 · 删读数与解释旁注（D-135）

- 删除：首屏 telemetry 读数、hero-foot（Scroll / 标语 / local-first）、preview-sub、四态场 readout + legend、
  四个 panel-note、atlas-foot、exp-note 的「读免费 · 写只走提案」。
- 首屏右栏改回 `align-self: end`（居中会压在碎片云上），碎片云圆心 y 0.40 → 0.36。
- 点阵加 `edgeAt` 边缘渐隐（含连线），结构态不再是一个硬边矩形；层影 0.42 → 0.26，首屏底部不再有深色带。
- 验证：25 张截图 0 错误 0 溢出；CHORD `/gsc/` 重建通过，首屏与源站一致。

## 2026-12-07 · 视觉转向 M1·M2（D-136）

- **令牌**：`--paper #0b0b0b` / `--surface #101010` / `--soft #151515` / `--ink #f2f1ec` /
  `--ink-2 #a8a69f` / `--ink-3 #9c9a92` / `--line #262624`；另立 `--panel #f2f1ec`、
  `--panel-ink #141413` 等纸面一套。
- **首屏底纹**：`.texture` 固定层，素材 01 右置；`linear-gradient(100deg)` 左起压暗到右端透明，
  标题列保持纯净，右侧见材料本身（左 0.061 / 中 0.049 / 右 0.085 明度）。
- **十段明度**：pivot `0d` / 预览 `17` / 问题 `07` / 想法 `11` / 设施 `16` / 体验 `1a` / 接入 `0f` /
  接力 `14` / 图集 `0c` / 收束 `panel`。
- **层边与层深**：`box-shadow: 0 -1px 0 rgba(255,255,255,.13), 0 1px 0 rgba(0,0,0,.55),
  0 -22px 44px -30px rgba(0,0,0,.95)`；判离层位移 + `--dim` 压至 0.72。
- **纸面**：`.panel` 整块翻成纸面（内部令牌就地翻转，UI 组件零改动）；`.closing` 与 `.footer`
  同底纸面 + 深墨；`.context-disc` 从黑盘改纸盘。
- **内联 SVG**：想法示意图（线 `#7c7c72` / 面 `#121211`–`#191917`）、接入图（`#5d5d55`）、
  图集（网格 `#33332f`、links `#5f5f57`）、体验连线（`#4a4a44`）全部重着色。
- **Verification**：WCAG 对比度审计 0 处低于 AA（纸面板内同查）；七处接缝明度阶梯可见
  （发丝 0.13–0.17 → 层底 0.03–0.09）；画布墨量 舞台 1.7% / 网格 16.9% / 图集 2.6%；
  25 张截图 0 JS 错误 / overflowX 0。

## 2026-12-07 · 真实界面段（D-137）

- 新增 `#screens`：三张真实工作台截屏（`site/assets/product/01-clusters.jpg`、`02-overview.png`、
  `03-chat.png`），接触印相式横向排布，中间一张下沉 40px；每张 1px 亮框 + 深底。
- 灯箱：点击开全尺寸（`max-width: 92vw` / `max-height: 84vh`），Esc 或点背景关闭，关闭后焦点回到触发按钮，
  打开时 `body.is-locked` 锁滚动。
- 小屏：`grid-auto-flow: column` + `scroll-snap`，单卡 78% 宽，不压成三列。
- 层索引加一条「实拍」，`railMap.screens` 已接。
- 修：`.shot img` 用 `aspect-ratio: 3/2` + `object-fit: contain` 预留位——最初不设比例时图片未加载前
  按钮只有 2px 高，且点击区域几乎不可见。
- 验证：27 张截图 0 JS 错误 / 0 横向溢出；灯箱开→焦点在关闭键→Esc→焦点回按钮；对比度 0 处低于 AA。

## 2026-12-07 · 官网重建方案（D-138，PROPOSED，未实施）

- 新增 `SITE_REBUILD_DESIGN.md`：依据三张真实界面（`docs/site-design/app-01..03`）给出色彩、字体、形状、
  动效、7 层信息结构、逐层构图与 M1–M6 实施表；实测产品配色（橙 `#F09040`/粉 `#E57DA8`/蓝 `#5B8DEF`/绿 `#6BBF8A`）
  与四档暗面占比。
- 代码未改。待确认：截屏嵌图还是重绘、KPI 数字真假、7 层是否够。

## 2026-12-07 · 版式重做方案（D-139，PROPOSED，未实施）

- 新增 `SITE_LAYOUT_REBUILD.md`：实测参照图骨架（外层 `#1e1e1e`、圆角画布 `#0a0a0a` 宽 79.9%、
  边缘 `#2c2c2c`），归纳五种块型与尺寸参数，映射到 GSC 七层，给出 M1–M6 与验收。
- 代码未改。待确认：标题字体、首屏倾斜与否、画布 inset。

## 2026-12-07 · 官网按参照版式重建（D-141）

- **重写**：`site/index.html`、`site/styles.css`、`site/field.js`（全部替换；旧版备份在 `.chrome-shot/*.backup.*`）。
  7 层：`#top` 首屏 / `#problem` 时间轴 / `#what` 三卡 / `#how` 左文右窗 + 提案条 / `#where` KPI + 三窗 /
  `#who` 三卡 + 白纸 / `#close` Passport。
- **骨架**：`.frame`（`#1e1e1e`）+ `.canvas`（`#0a0a0a`，圆角 24，宽 87%）；滚动层用发丝线分隔，不再层叠纸。
- **字体**：去掉衬线；`Inter` 400/500/600 与 `IBM Plex Mono` 400/500 自托管在 `site/assets/fonts/`
  （latin 子集，~100KB）；中文 `Noto Sans SC` 走 Google，失败回落 PingFang/雅黑。
- **交互**：提案条「采用 / 不用」改状态与文案；三窗灯箱（`max-width 92vw` / `max-height 84vh`，Esc 关闭、
  焦点回原按钮、锁滚动）；导航滚动高亮；首屏窗口随滚动从 `-14deg` 收到 `-8deg`（窄屏不倾斜）。
- **删除**：四态场 canvas、Research Atlas、整屏独白（`.statement`）、纸面板、右侧层索引、MCP JSON。
- **新增**：`scripts/shot-site-v3.mjs`（12 张验收截图）、`site/shots/v3-*.png`。
- **验证**：0 JS 错误 / 0 横向溢出 / 对比度 0 处低于 AA；提案条与灯箱用 CDP 真点击验过。

## 2026-12-07 · 功能展示补密度（D-142）

- 三卡：`.dev-stack` 两层错位卡 + `.dev-body` 迷你 UI（材料行带状态点、完成度条、依据 chips、身份行、条码）；
  `min-height: 242px` 统一，三卡严格等高。
- 怎么运转：`.verdict` 改为浮层命令条（`margin: -20px 22px 0`、`backdrop-filter`、投影），删掉首版的悬浮注标。
- 工作台：`.win-row` 改 bento（`1.62fr 1fr`、首格跨两行、`min-height: 430px`），图片 `object-fit: contain` 不裁切；
  窄屏重置 `grid-template-rows` 与 `min-height`，否则单列下留 430px 空洞。
- 接入：`.paper` 拆成 `.paper-bar`（三点 + 文件名）+ `.paper-body`（含 `✓` 输出行），三张等高 188px。
- 时间轴：第三段加 `.t-evidence`（同一个问题被问 3 次 · 0 处有记录）。
- 新增 `scripts/shoot.sh`：起静态服务 → 跑截图 → 收服务，避免服务中途被杀导致截到错误页。
- 修：`.paper` 规则缺一个闭括号，把后面整段 `@media` 吞掉 —— 表现为移动端三卡变三列、KPI 变四列。
- 验证：12 张截图 0 JS 错误 / 0 横向溢出；对比度 0 处低于 AA；`measure2` 实测三卡 341/341/341、白纸 188/188/188。

## 2026-12-07 · 官网立体感重做（D-144）

- **首屏**：`figure.hero-window` 换成 `.stage > .stage-rig > figure`；`.bezel`（窗框 + 窗控条 + `.screen` + 两道 `.sheen`）。
  透视 `1900px`，静置 `rotateX 11° / rotateY -18° / rotateZ 1.6°`；`field.js` 用 `target/cur + rAF lerp` 同时吃鼠标视差与滚动回正。
- **厚度**：`.bezel` 的边光是 `mask-composite: exclude` 画的 1px 渐变圈（152°：上 0.72 → 中断 0 → 下 0.34），不是 border。
- **光**：`.stage-light` 暖橙 + 冷紫两团；`.stage::after` 地面光；`.hero-window::after` 接触阴影；删除 `.canvas::after` 的大暗角。
- **材质**：`.canvas::before` 是 `feTurbulence` 颗粒（180px 平铺，overlay 5.5%）；`.paper` 加纸纹同上（`multiply`，`.paper-bar/.paper-body` 置 `z-index:1`）。
- **产品窗**：`.shot` / `.win` 改成 `padding:5px` 的金属框（158° 灰阶 + 内上亮线 + 外 1px 暗线）；`.win-row` 三窗各 `rotateY 4.5 / -3.5 / -4.5°`；`.win` 自身 `rotateY -3.6°`。
- **三卡**：`.dev-dots` 窗控三点；`.device::after` 屏光；`.card--purple|wine|moss` 给 `--wash`（卡底染色）与 `--dev-glow`。
- **结构光**：`.section::before` 渐隐发丝线 + `.section::after` 上方微光。
- **移除**：`ghost` 双层窗口（深底上只剩两块灰板）、`.floor` 镜像倒影（透视不匹配，读成错位）。
- **对比度**：`.chrome-title` .38→.52、`.shot-chrome .mono` .38→.56、`.float .mono` .46→.58。
- **验证**：12 张（1440/834/390/1200 含 reduced-motion）0 JS 错误 / 0 横向溢出；0 图片加载失败；移动端窗口满宽、浮层隐藏。
- **已知**：`captureBeyondViewport` 长截图会出现假空白区（分段截图正常），验收只认分段图。

## 2026-12-07 · 官网文案按参照写法重写（D-145）

- **补副标**（参照图每节一行落地句）：`#problem` 一天里，三个地方各留了一句。谁也读不到谁。／
  `#what` 聊天记录会沉底。档案不会。／`#how` 一次只读你圈住的那几份。多一份都不读。／
  `#who` 写一次配置，重启一次宿主，它就知道你是谁。／`#close` 换 Agent 的那天，你不用从头讲。
- **改描述**：首屏副标点名 Codex；Cluster `一个项目一张卡…开会前先看它，不用翻三个月的聊天记录`；
  Proposal `Tau 会把依据、原文位置、它想改的那一条摆在一起`；Passport `三页：你、你的工作、你的世界…谁的机器都能打开`；
  MCP `11 个工具：读随便读，写只落成提案`；HTTP `写是一个等你确认的提案`。
- **改步骤**：`01 圈定这次要读的材料` / `02 交叉比对，起草一份提案` / `03 等你拍板，拍完才写进事实`。
- **改脚注**：`三句话，同一个意思。到了晚上，只有你记得。`
- **修**：左对齐头部里 `.section-sub` 的 `margin-inline:auto` 会把副标居中 → 补 `.section-head:not(.section-head--center)` 覆盖。
- **同步**：`SITE_LAYOUT_REBUILD.md §3.1` 的逐层文案表已按代码更新（含「D-145 起」标注）。
- **验证**：12 张截图 0 JS 错误 / 0 横向溢出；三卡与白纸仍等高；副标在 1440/834/390 均不挤占标题行。

## 2026-12-07 · 首屏改定位句（D-146）

- 首屏 `h1`：`人类和 Agent / 共用的思考基础设施。`；副标：`你写下的判断、圈过的材料，留在一处；换哪个 Agent，接的都是同一份。`
- `#problem` 段升为痛点铺垫：`h2` 改 `AI 每次都在 / 重新认识你。`，副标合并「同一件事，你说了三遍」与「三个地方各留了一句」；三句气泡原样作为证据。
- 元信息：`og:title` 改定位句；`description` 以定位开头。
- 修：390px 下新标题折出单字孤行 → 移动端 `h1` 收到 `clamp(27px, 8.4vw, 40px)`。
- 文档：`SITE_LAYOUT_REBUILD.md §3.1` 首屏行与问题行同步（标注「D-146 起」）。
- 验证：12 张截图 0 JS 错误 / 0 横向溢出；390px 首屏两行；其它段未受影响。

## 2026-12-07 · 去橙 + 单一冷白 + 模板式斜置（D-147）

- **令牌**：删 `--orange`；新增 `--accent #f3f1ec` / `--accent-ink #0b0b0c`；`--pink` 值换 `#94a8ff`；
  `--t-wine` → `#1e2740`、`--t-moss` → `#173030`。
- **按钮**：`.btn--solid` / `.dev-btn--solid` 纸白底黑字；`::selection`、`focus-visible` 同步。
- **光**：首屏两团、`.stage::after`、`.bezel` 辉光、`.chrome` 第二点、`.sheen` 内亮线、`.passport`、`.win-row`、
  `.panel`、`.win` 投影、`.verdict` 采用态，全部换冷白/冷蓝，绿与粉不再出现。
- **截图**：`.screen img` / `.shot img` / `.win img` 统一 `grayscale(1)`；`.win img` 之前漏了滤镜，聊天窗里的橙线即由此漏出。
- **斜置**：`rotateZ` 由 `+1.6°` 改 `-4.2°`（右端翘起），`perspective 2000`，`origin 22% 14%`，高度 `clamp(310px,39vw,570px)`，宽度 92%。
- **信任条**：`.`trust-line` 10px mono → 15px 正文字号；`trust-logos` 13 → 17px。
- **删除**：`.float` 便签（斜置后压到窗沿）、`.dev-stack` 两张错位暗片（深底上只剩斜向黑边）。
- **截图脚本**：首屏 / 平板 / 移动 / reduced 也先滚一次再截，否则 `.stage` 入场动画未完会截到半透明。
- **验证**：12 张 0 JS 错误 / 0 横向溢出 / 0 图片失败；`grep` 无 `orange`、无 `242,144,63`。
- **白纸**：纸面由暖米色（`#f1efe8 / #e5e2d8`）改中性白（`#f5f5f3 / #e7e7e4`），纸纹不透明度 .5 → .28，
  文件条与三点同步去暖；`paper-key` 由棕（`#7a4a1e`）改石板蓝（`#33456e`），JSON 里最后一处暖色清掉。

## 2026-12-07 · 英文版 + Source Serif 4（D-148）

- **英文版**：`site/en/index.html`（整页英译，`lang="en"`、`body.is-en`），资源引用改 `../assets/`、`../styles.css`、`../field.js`；
  导航 `Problem / How it works / Workspace / Who` + `中文`；中文页导航加 `EN`。两页互挂 `hreflang`（zh-CN / en / x-default）。
- **语言胶囊**：`.lang`（Plex Mono 10.5px、1px 边、胶囊、hover 提亮）。
- **裁决文案**：`field.js` 不再写死中文，改读 `.verdict-result` 的 `data-open / data-yes / data-no`，中英各写各的。
- **字体**：自托管 Source Serif 4 400/600（`serif-400.woff2` 48KB、`serif-600.woff2` 52KB，latin 子集），
  `--display` 令牌落到 `h1 / .h2 / .closing-title`，字重 400、字距 −0.015em、字号上调；中文走 `Noto Serif SC` → `Songti SC` 回退。
- **断行**：英文页 `body.is-en` 打开 `text-wrap: balance`，窄屏隐藏 `.hero-title br / .hero-sub br`（并在 `<br>` 后补空格防粘连）；
  中文页保持原有硬断行。`.h2--sm` 收到 `clamp(23px,2.5vw,32px)`，`.panel` 左栏 34% → 36%，避免英文长句折出孤词。
- **截图**：`shot-site-v3.mjs` 加 `opts.en`，新增 en-hero / en-what / en-how / en-who / en-close / en-mobile 六张。
- **验证**：17 张 0 JS 错误 / 0 横向溢出 / 0 图片失败；英文 1440 导航六项同行；中英 390 首屏均无孤行。
- **已知**：英文页的产品截屏仍是中文界面（尚无英文构建）。

## 2026-12-08 · 基础设施段（D-149）

- 新增 `#infra`：三层堆叠 + 输入条 + 路径条 + 右侧细节面板。
- 堆叠宽度 100% / 91% / 82%，底座最深；`00 Information` 用虚线边框与向上箭头表示「信息进入底座」。
- 切换：`role=tablist` + `aria-controls` + `hidden`；键盘 ↑↓/Home/End；面板 280ms `sheet-in`；reduced-motion 关闭。
- 文案：只写已实现机制（三通道采集 / 归块 / 关系 / 来源 / 提案 / token 读取 / 四问画像），无数字，标「概念示意」。
- 编号顺延 03–07；中英导航各加一项（中 5 项、英 5 项 + 语言 + CTA），1440 不换行。
- 截图脚本新增 desktop-infra / en-infra / mobile-infra。
- 验证：20 张 0 JS 错误 / 0 横向溢出；CDP 真点击后 `aria-selected` 与 `hidden` 面板一致（实测 base 层）。

## 2026-12-08 · 官网文案快照（评审用）

- 新增 `docs/site-copy/SITE_COPY_CURRENT.md` 与 `.csv`：中英逐条对齐的当前文案全表（224 条 × 2 语言），
  含元信息、导航、七个段落、页脚；编号 `top-01` / `infra-04` 可直接引用。
- 抽取方式：CDP 读渲染后 DOM（不是读源码），`<br>` 记作 `⏎`，图片 alt 单列，界面示意文字标「示意 · 」。
- 文档末尾列出三处待团队拍板：KPI 示例值未标「示例」、Passport 日期写死、英文页截屏仍为中文界面。

## 2026-12-08 · 文案压缩与段落层叠（D-150）

- `ol.principles` → `ul`（`<ol>` 自带序号，与卡内 `01/02/03` 重复）。
- 五处 `div.prose`（2–3 段）替换为单行 `p.lede`；细节文案同步收短（steps / view-d / card-desc）。
- `.section` 改层叠：负边距 `-clamp(26px,3vw,40px)`、顶部圆角、`::after` 纸边条（亮顶线 + 投影）、`::before` 1px 受光边。
- `.section-head::before` 加一层来自上方的接触阴影，强化「压在下一层上」。
- 补齐 `.drift` / `.principles` / `.how-grid` / `.stages` / `.rail` / `.views` / `.mini` / `.sheet-body` / `.sheet-tags` / `.close-actions` 样式（此前缺失，页面是裸排）。
- 响应式：1024 以下三列转单列；860 以下纸边加宽到 84%。
- 验证：文案 224 → 195 条/页；中英 1440/390 截图 0 JS 错误 / 0 横向溢出。


## Conversation v3 port (2026-12-09, D-151)

- V3.2 catalog UI + events, V3.3 recovery/authorize/check-in, V3.4 bench ported onto `origin/main`.
- Migrations 0042/0043; new routes declare session access; `plan_version=2` gates node review.
- Verified: `tsc=0`; `bench:mock` 100.0; vitest 491 passed / 2 failed / 1 skipped (upstream/env:
  authz_matrix items routes, meta_tags timeout, gsc-push parse).
- Pending: real-LLM baseline (key), push/PR (auth).


## App-level LLM key live + V3.4 real baseline (2026-12-09, D-152)

- App secret store at `D:/github projects/GSC/.data` resolves a working provider (deepseek); a real
  LLM probe returns OK.
- `bench:llm` real baseline recorded (`bench/baseline-llm.json`): 86.3 (run 2). Mock baseline 100.
- G8 profile pipeline tests 6/6; with the key live `/api/profile/init` can now generate proposals.
- B3 (optimization loop) not started.


## B3 loop 1 + G8 verification (2026-12-09, D-153/D-154)

- `enforceStageShape` (deterministic plan shaping) lifted the real-LLM benchmark 86.3 → 100;
  mock stays 100; compare PASS. Two prompt-only attempts regressed and were rolled back.
- G8 pipeline verified end-to-end on a fresh DB (proposal → accept → confirmed tag_user_profile value);
  the app DB still shows no profile values (no personal material) - content closure pending.
- Side effect: pending proposals in `pglite-api` were accepted while testing (recorded in KNOWN_ISSUES).


## G8 content closure (2026-12-09, D-155)

- Diary ingested as 7 `raw.document` items (`source_label='diary'`, owner `usr_local`) in `pglite-api`.
- `buildInitialProfile` created 7 `tag_user_profile` proposals; all accepted -> 7 confirmed values;
  `GET /api/profile` non-empty for the first time.
- Follow-up: suggestion prompt tuning for trait-level values.


## 用户画像管线优化/重构计划（2026-12-09, D-156, PROPOSED）

- Plan only (`USER_PROFILE_PIPELINE_OPTIMIZATION_PLAN.md`): P0 windowed input + owner scope + accepted-value
  dedupe + metrics; P1 trait values with evidence; P2 calibration UX + coverage; P3 drift + D10 benchmark.
- No code changed; D-155's seven values remain document-level labels.


## 用户画像管线优化实现（2026-12-09, D-157, DONE）

- **P0**: `buildInitialProfile` owner-scoped (`listItemsByOwner`), windowed input
  (`collectProfileWindows` ≤4×1200 chars/item, ≤8 items; the `slice(0,200)` is gone), dedupe over
  **pending ∪ accepted facts ∪ rejections**, and metrics (`scanned_items/windows/chars/ms/merged/duplicates/supersedes`).
- **P1**: trait-level `suggestProfileFacts` prompt (5 dimensions, verbatim evidence quotes, validator);
  `mergeProfileCandidates` (bigram-Jaccard, ≤3/dim); accept writes `profile_facts` (migration `0044`);
  `GET /api/profile` reads facts with `dimension/confidence/evidence`.
- **P2**: `GET /api/profile` now returns `coverage{strong,thin,absent}` + `freshness{last_evidence_at,stale}`;
  `/api/profile/init` passes `ownerId=viewerId`.
- **P3**: drift → `supersedes` **update proposal** (no auto-edit); new `bench/` case **D10 画像管线** (8 checks).
- **Verified**: real-LLM run on the app DB produced **11 trait-level facts** across all 5 dimensions, each with a
  verbatim evidence quote; a fresh re-run gave **0 proposals / 0 duplicates** (D-155 label caveat resolved).
- **Tests**: `server/profile_init.test.ts` 6/6; `bench:mock` total **100** (D10 100); full suite
  497 passed / 1 failed / 1 skipped — the single failure is the pre-existing
  `authz_matrix_generated.test.ts` C7-3 outline 404 (KNOWN_ISSUES), unchanged by this work.


## 用户画像管线优化 · Next Steps（2026-12-09, D-159/D-160/D-161, DONE）

- **D-159 多证据回指**：`profile_fact_evidence` 子表（迁移 0045，显式列）；归并累积多证据
  （按 item+quote 去重）；提案 rationale 带 `profile.evidences[]`；accept 写全部证据；
  `listProfileFacts`/`GET /api/profile` 返回 `evidence[]`。
- **D-160 校准 UX（P2.8）**：G8 引导流新增「校准」屏（合成 → 校准 → 引导）——**逐条一问**（维度+置信度+
  陈述+「为什么问」+ 证据引文 + 采纳/拒绝/跳过）与**批量**两态，批量支持「全部拒绝」；采纳逐条（保持
  D-042/E2 语义）；裁决走既有 `resolveProposal`（事件/拒绝记忆/facts 全在服务端）。
- **D-161 自动漂移检测（可选）**：`profileDrift`（同维 Jaccard≥0.5 且否定极性相反）纯函数；
  `buildInitialProfile({drift:true})` 把疑似冲突转成 `supersedes` 更新提案（仍不自动改）；**默认关**。
- **Verification**：`tsc=0`；`vite build` 通过；`profile_init.test.ts` **8/8**；`bench:mock` 总 100，
  **D10 9/9**；全量 vitest **499 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）。


## G2 三端采集闭环 优化/重构计划（2026-12-09, D-162, PROPOSED）

- 计划 only（`G2_CAPTURE_LOOP_OPTIMIZATION_PLAN.md`）：P0 跑起来（统一 source↔schedule + 一条实跑 + 变更→更新提案 + 稳定 externalId）→ P1 归一 + 统一模型 → P2 质量 + 健康面 + 大 batch → P3 触发可靠 + 采集基准 D11。
- 现状证据：应用库 `schedules=0`（运行空转）；`processSnapshot` 总是 `createItem`（改版=重复条目，`server/intel/pipeline.ts:44`）；默认 externalId 含数组下标（`server/intel/batch.ts:50`）；无服务端质量门；字段映射丢 `url/author/captured_at`；provenance 叠字；schedule 与 source sync 两套。
- No code changed；G2 仍运行空转、② 仍全量重拉。

## G2 采集闭环 P0 落地（2026-12-09, D-163, DONE）

- **变更→更新提案**：新提案 kind `source_update`；`processSnapshot` 按 `source_label` 找到既有条目且内容变化 → 出**更新提案**（不建重复条、不覆盖；accept 经 `updateItem` 更新并留痕）。迁移 `0046`（`schedules.source_id` + `kind` 扩到 `folder|web|source`）。
- **稳定身份**：batch 默认 `externalId` 改**标题键**（去数组下标），重排/部分重发保持身份；folder 适配器身份改为**路径**（按 schedule 作用域），改文件=修订；web/crawler 本就按规范化 URL。
- **source↔schedule（P0 部分）**：`kind='source'` 的 schedule 经共享 `syncSourceById` 驱动绑定的来源，与 folder/web 同一 tick。
- **验收 seed**：`scripts/g2-seed.mjs`（内存、无网络）自证——扫描→1 条、重扫→0、改文件→1 更新提案、0 重复条目。
- **Verification**：`tsc=0`；seed `{first_run_items:1,rescan_items:1,after_edit_items:1,update_proposals:1,ok:true}`；ingest/schedules/intel/sync 24/24；全量 vitest **503 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）；bench mock 100；迁移 `0046` 已应用应用库。
- **未做（P1–P3）**：字段规范化、provenance 去叠字、单一调度器、质量门、语义去重、健康面/D11、三端触发复验。

## G2 采集闭环 P1–P3 落地（2026-12-09, D-164, DONE）

- **P1 归一+统一**：raw.document 落 `locator`(url)+`captured_at` 字段；provenance 去叠字（batch 默认 externalId 不再带 `agent:`）；`runDueSyncs` 与 `schedules.kind='source'` 共用 `syncSourceById`，`agent` 源为诚实 no-op。
- **P2 质量+观测**：organizer **规则兜底**（`assignByRules`，无 key 也归块）；`GET /api/sources/:id/health`（由 snapshots 派生 snapshot_count/documents/versions/latest，零新表）；`gsc-push.mjs` **拆批**（`chunkDocs` ≤50 文档 / ≤60KB）。
- **P3 基准**：新增 `bench/` **D11 采集闭环**（8 项）。
- **顺手修复**：移除 `integrations/gsc-push.mjs` 的 shebang —— 它导致 vitest 转换报 `SyntaxError`（既有 `gsc-push.test.ts` 长期失败的根因）；该套现 **5/5** 通过。
- **Verification**：`tsc=0`；`bench:mock` 总 **100**（D10 100，**D11 100**）；全量 vitest **510 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）。
- **Deferred**：P2-9 词面语义去重（需合并接受语义拍板）；P3-13 三端触发桌面复验（无桌面环境）；P3-14 fs.watch/定时拉取兜底（设计默认关）。

## G2 采集闭环 完成轮（2026-12-09, D-165, DONE）

- **P2-9 语义去重（词面，无向量）**：`server/intel/dedupe.ts`；入料时同源近似内容（标题+正文 bigram-Jaccard ≥0.9）出 **`dedupe` 提案**；accept 建 `related_to` 边并把重复条目 **archived**（不删除）；`dedupe` 纳入 applicable kind。
- **真实健康历史**：迁移 `0047` + `source_runs` 表；`ingestBatch`（trigger=push）与 `syncSourceById`（manual/schedule/frequency）记录每次运行；`GET /api/sources/:id/health` 返回最近 10 次运行；`POST /api/sources/:id/sync` 统一到 `syncSourceById`。
- **离线重推兜底**：`gsc-push.mjs` 在 API 不可达时把批次写入 spool 目录，下次运行 `flushSpool` 重推（`--spool`/`GSC_SPOOL`）——桌面会话不会因瞬时故障丢失。
- **D11 扩到 10 项**（新增 `dedupe-proposal`、`run-history`）。
- **Verification**：`tsc=0`；`bench:mock` 总 **100**（D10 100 · **D11 10/10**）；全量 vitest **513 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）；`gsc-push` 套 **6/6**；迁移 `0047` 已应用应用库。
- **接受设计/未做**：两个调度入口（schedules tick 与 frequency timer）并存但共用实现，未退役其一；P3-13 三端真实桌面触发本环境无法复验。

## G10 卷宗生成 完成轮 + 成文质量（2026-12-09, D-166, DONE）

- **卷宗成文重写**（`server/agent/export.ts`）：不再是字段平铺。结构=项目概述（取定义卡）→ 能力问题逐条（已答给「依据」+ 原文引文；未答说清「还缺…」）→ 关键实体与决策（+实体关系）→ 缺口与下一步 → 附录材料与来源 → 自检（中文标签）。新增 `definition/entities/relations` 与 `competency_questions.evidence`、`self_check.label`。
- **M4 前端接线**（补上后端有、UI 无的缺口）：`src/services/api.ts` 加 `proposeProjectEntities`/`detectProjectConflicts`；`src/views/detail.tsx` 加「项目结构」区（生成实体地图/检查冲突）+ `entity_map`/冲突提案裁决卡；`src/app/App.tsx` 接线。
- **冲突落库语义**：`association` 接受时按 `proposed_value` 定关系种类（CQ 冲突= `challenges`），不再一律 `related_to`。
- **语言**：brief 提示词/模板要求「说人话、不用空词」；自检中文化。
- **Verification**：`tsc=0`；`vite build` 过；`server/agent/export.test.ts`（含新卷宗质量用例）绿；全量 vitest **514 passed / 1 failed / 1 skipped**（唯一失败=既有 authz C7-3）。
- **余**：E3 冲突正样本评测、D12 卷宗质量基准、`PROJECT_GENERATOR_PIPELINE_DESIGN.md` §8 三个 OPEN 待拍、GOALS G10 行漂移已修。

**补（D-167）模型成文（"像人话"）**：`server/agent/dossier.ts` 让模型据材料写 `{overview, 每条问题结论}`（严格：只用给定事实、《材料》引用、未答不许编、说人话无空词）；`export.ts` 把模型正文放进「项目概述」与每条问题、骨架/引用/自检仍确定性；`GET /api/clusters/:id/export?narrative=1`（**默认关、无 key 静默回退**），UI 加「用模型润色成文」勾选。真 key 实测「Lemma 上线」卷宗读感自然、逐条带来源、未答如实说缺口。

**补（D-168）D12 卷宗质量基准**：`bench/dossier.ts`（8 检查，离线 + 脚本化模型）——structure / traceability / gap-clarity / no-buzzwords / definition-used / entities-section / **narrative-grounded**（模型引用的《…》必须是真实材料）/ **narrative-fallback**（无 key 回退且结构完整）。`bench:mock` 总 100（**D12 8/8**）；`server/bench.test.ts` 断言 D11/D12=100。自然度本身仍需人评；D12 量的是可自动化的代理指标。

## G6 信息模型 v1 完成（2026-12-10, D-169, DONE）

- **对表**：`MODEL_CONFORMANCE.md` 18 行（spec 行为 → 实现 → 证据）。
- **context 投影同构（P1-1 本体）**：`buildScopeProjection` 一套实现供 cluster 与 context；`/api/clusters/:id/profile` 与 `/api/contexts/:id/profile` 同形；`server/model_v1.test.ts` 断言四问与边界键一致；MCP `gsc_get_cluster`/`gsc_get_context` 同源。
- **四轴显式化**：迁移 `0048` 预置 meta group `四轴` + 4 轴标签（info/trajectory/vision/position），复用 G5 提案/筛选；投影 `four_asks` 仍现算。
- **§7 缺口**：`relation_removed` 已在 `deleteRelation` 落地并被 `model_v1.test.ts` 钉住。
- **spec 修订**：`INFORMATION_MODEL.md` §6（outdated+软删除）· §9（基础权限已落地）· §11（Meta Tag 已落地 + 节点级语义名 + 四轴投影/锚点）+ §14 修订记录。
- **Verification**：`tsc=0`；`model_v1.test.ts` 3/3；迁移 `0048` 已应用应用库。

## G2 采集运行事实坐实（2026-12-10, D-170, DONE）

- 应用库建**真实本地文件夹来源 + 1 条 folder schedule**（`schedules 0→1`），跑通一周期。
- 实测：首跑 `{scanned:3, imported:3}`（真实 LLM deepseek 生成语义/打标提案）；重扫 `{imported:0}`（幂等）；`last_run_at` 已写；`items 61→64`；3 条带 `sync:folder:sch_…` 溯源。
- 意义：**清掉 11-28 愿景体检的最后一个 ❌**（采集循环空转）——三根承重（智能/信息/采集）现已全部立起。
- 副作用（已记）：应用库现有 1 条 folder schedule + `.data/watch/g2-demo` 下 3 条演示条目，worker 每日重扫；不需要可删。
- 余：三端真实桌面触发（P3-13）本环境仍不可复验。


