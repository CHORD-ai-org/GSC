# IMPLEMENTATION_STATUS.md — What Actually Works

Updated: 2026-12-07 (domains 01 `RD-01-001/002/003`, 02 `RD-02-001`, 03 `RD-03-001`, 04 `RD-04-001/003` answered at L3/L2; all-type/Raw-immutability, lifecycle-status guards, PGlite backup/restore drill, Ingestion Envelope, Context Contract, and freshness classifier implemented; 3 domain-04 cards planned; paper output obligation + AlphaXiv paper plan added — D-138; R&D workspace + `experiment/rd-foundation` branch added — D-137; research plan view artifact added; domain 05 Context Assembly design draft added — D-136; R&D map documented in `docs/rd-map/`; official site rebuilt as an editorial scroll narrative — D-129).

## 1. Current phase

| Phase | State | Evidence |
|---|---|---|
| 00 — Inspection & foundation | COMPLETE, reviewed 2026-11-16 | 12 documents created; Phase 00 report delivered |
| 01 — Information model & taxonomy | COMPLETE, 2026-11-16 | `INFORMATION_MODEL.md` finalized + 3 new taxonomy/model documents |
| 02 — MVP interaction design | COMPLETE, 2026-11-16 | `MVP_USER_FLOWS.md`, `MVP_UI_SPECIFICATION.md`, static UI prototype |
| 03 — Core implementation | COMPLETE, 2026-11-18 | app, API, PGlite persistence, tests and verification pass |
| 04 — Context views | COMPLETE, 2026-11-19 | explicit Knowledge Context, member add/remove, persistence and UI |
| 05 — UI shell & interaction layer | IMPLEMENTED, 2026-11-19 | light shell, Overview+Composer, Canvas, Sync, Settings, animations; see §4 checks |
| 06 — Evaluation & integration prep | NOT STARTED | no evaluation (former Phase 05, renumbered by D-030) |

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
| Persistence layer | IMPLEMENTED — PGlite |
| Validation | IMPLEMENTED — shared contract checks |
| Tests | IMPLEMENTED — 16 tests pass |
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

## 2026-12-04–05 · GSC 研发地图文档集（docs/rd-map/）

- **Completed**：新增 `docs/rd-map/` 十份文档——总计划（26 张布局图）、总览、五个研发层
  （01–03 / 04–06 / 07–08 / 09–10 / 11–13）、当前产品工作、优先级与依赖、现状对照。
  地图状态 `PROPOSED`，不是已批准执行计划；未改代码。
- **Modified Files**：`docs/rd-map/*.md`（10 个新文件）；`IMPLEMENTATION_STATUS.md`（本节）；
  `THINKING.md`（任务记录）；`DOCS_MAP.md`（增补索引）；`KNOWN_ISSUES.md`（事实校正 +
  文档漂移记录）。
- **Design Decisions**：把「10 个核心研发领域 + 3 个长期研究方向」组织成五层；明确
  GSC ≠ WAM / RAG / Agent；把「研发地图」与「2026-12-04 现状快照」分开；每个领域给出
  当前基础、主要缺口、建议的第一个纵向切片和验证信号。
- **Assumptions**：现状对照基于 2026-12-04 的文档与代码检查；未逐条运行全部测试，
  代码优先。地图中的阶段顺序和「建议交付」都是 `PROPOSED`，需要逐项确认。
- **Known Issues**：地图本身是 `PROPOSED`；现状快照会随代码漂移；`docs/rd-map/` 不替代
  `IMPLEMENTATION_STATUS.md`、`DECISION_LOG.md` 或各专题计划。
- **Next Steps**：逐项确认 Phase 01 范围；为 01/02/03 写七要素任务卡；补 Context Evaluation
  任务集与 5 任务 × 3 条件实验设计。
- **Verification**：10 个 Markdown 文件创建；相对链接检查 0 断链；`git diff --check` 通过；
  未运行测试（无代码变更）。

### 2026-12-05 · 交互式任务总览（项目 artifact）

- **Completed**：新增单文件 HTML `tasks-dashboard.html`（OpenResearch 项目 artifact），把 13 个
  研发领域、6 个阶段、5 个研究问题、6 个下一步动作做成可筛选的任务板；含搜索、层级/状态
  筛选、本机勾选、复制未完成、打印/PDF。
- **Modified Files**：无仓库文件；`IMPLEMENTATION_STATUS.md`（本节）；`THINKING.md`（任务记录）；
  `DOCS_MAP.md`（增补 artifact 入口）；`KNOWN_ISSUES.md`（本机勾选与静态快照边界）。
- **Design Decisions**：放在项目 artifact 而不是 `site/`，避免把内部研发任务混进官网；任务数据
  全部来自 `docs/rd-map/`，不新增任务；勾选只存 `localStorage`，不写仓库、不改变决策状态。
- **Assumptions**：现状仍按 2026-12-04 快照；HTML 是 `PROPOSED` 地图的视图，不是批准执行计划。
- **Known Issues**：状态/计数是静态快照，代码或文档变化后需同步；字体走 Google Fonts，离线
  回退系统字体；本机勾选不跨浏览器/设备同步。
- **Next Steps**：用户确认页面结构与字段；如需，再把 HTML 纳入 `docs/rd-map/` 或部署。
- **Verification**：Chrome headless 渲染 13 张任务卡 / 13 条验证信号 / 5 个问题 / 4 个现状校正；
  44 个 id 无重复；47 个锚点 0 缺失；1440/500 窗口无横向溢出；搜索、筛选、勾选、重置交互通过；
  `--print-to-pdf` 生成 PDF；桌面与移动截图检查。

### 2026-12-05 · 扁平任务清单（项目 artifact）

- **Completed**：新增单文件 HTML `tasks-checklist.html`，把 13 个领域切片、5 个研究实验、
  6 条并行产品线、5 个决策门共 29 项排成一张可打印清单；每项含编号、状态、阶段、依赖、
  来源、做什么与完成信号；支持搜索、类型/状态/阶段筛选、本机勾选、复制未勾选、打印/PDF。
- **Modified Files**：无仓库文件；`IMPLEMENTATION_STATUS.md`（本节）、`THINKING.md`、
  `DOCS_MAP.md`、`KNOWN_ISSUES.md`、`docs/rd-map/README.md`。
- **Design Decisions**：与 `tasks-dashboard.html` 并存——dashboard 按层看结构，checklist 按项
  逐条勾；两页数据同源 `docs/rd-map/`，勾选各用独立 `localStorage` key，不写仓库、
  不改变 `PROPOSED` 状态。
- **Known Issues**：状态与计数是静态快照；勾选不跨设备；字体走 Google Fonts，离线回退系统字体。
- **Verification**：29 行（13 + 5 + 6 + 5）；51 个 `id` 无重复；0 个缺失锚点、0 个 JS 错误；
  1440/500 窗口无横向溢出；搜索、类型/状态/阶段筛选、勾选、重置通过；状态计数与行数一致
  （部分落地 11 / 早期 5 / 未开始 2）；29 个复选框均有可访问名称；PDF 8 页；桌面与移动截图检查。

### 2026-12-06 · 研发计划视图（项目 artifact）

- **Completed**：新增单文件 HTML `research-plan.html`，用「研发什么 / 如何研发」两轴组织
  `docs/rd-map/`：5 个优先研究问题、6 个阶段、13 个领域的「要验证的问题 / 第一切片 /
  具体工作 / 完成信号 / 风险 / 依赖」、5 个决策门、建议启动顺序与非目标；含阶段/类型筛选、
  全文搜索、本机关注、只看关注、展开全部、打印/PDF。领域 05 的七段组装管线作为「如何研发」
  的完整样例单独展示。
- **Modified Files**：无仓库文件；`IMPLEMENTATION_STATUS.md`（本节）、`THINKING.md`、
  `DOCS_MAP.md`、`KNOWN_ISSUES.md`、`docs/rd-map/README.md`。
- **Design Decisions**：三页并存，不替换前两页——dashboard 看分层结构，checklist 看扁平任务，
  research-plan 回答「试验什么、怎么研发」；三页数据同源 `docs/rd-map/`。关注标记只存
  `localStorage`（`gsc-rd-plan-focus-v1`），不写仓库，不改变 `PROPOSED` 状态。页面不使用
  Google Fonts 或任何外部脚本，完全离线可读。
- **Assumptions**：领域 05 设计稿仍为 `PROPOSED`；13 个领域状态按 `08-current-state.md`
  的 2026-12-04 快照；卡片上的「研究 / 工程 / 设计」是阅读筛选标签，不是正式状态。
- **Known Issues**：状态/计数是静态快照；关注不跨设备；打印时展开全部细节，PDF 22 页，
  适合归档不适合快速浏览；三页计数口径不同，数字不可直接对比。
- **Next Steps**：用户确认第三页是否保留、是否替换前两页、是否需要统一三页入口；确认前
  不把页面中的建议顺序当成已批准排期。
- **Verification**：Chrome headless 渲染 13 张领域卡 / 5 个研究问题 / 6 个阶段 / 13 个详情块；
  0 个重复 `id`、0 个缺失锚点、0 个外部请求、0 个 JS 错误；阶段筛选 P02 = 3、P02 + 研究 = 3、
  重置 = 13；搜索「cargo」= 06；本机关注写入/刷新保持/清空通过；只看关注 = 05；打印事件
  展开 13 个详情并恢复；1440/500 窗口无横向溢出；PDF 22 页；桌面与移动截图检查。

### 2026-12-06 · 研发工作区与实验分支（research/rd）

- **Completed**：建立 `research/rd/` 研发操作工作区——`README.md`、`METHODOLOGY.md`
  （六步研究循环、工程 / 研究双轨、证据阶梯 L0–L5、指标与停止条件、可复现契约）、
  `OUTPUT_RULES.md`（目录归属、`RD-<domain>-<NNN>` 编号、状态词、证据与提交规则）、
  `DOMAIN_INDEX.md`（13 领域 → 第一份产出 / 第一个实验 / 依赖）、三个模板
  （实验卡、评估报告、决策记录）、四个子目录索引；新增零依赖校验脚本
  `scripts/rd-check.mjs` 与 `npm run rd:check`；新增 git 实验分支
  `experiment/rd-foundation`。
- **Modified Files**：`research/README.md`（新）、`research/rd/`（新，约 12 份 Markdown）、
  `scripts/rd-check.mjs`（新）、`package.json`、`.gitignore`、`DECISION_LOG.md`（D-137）、
  `DOCS_MAP.md`、`THINKING.md`、`KNOWN_ISSUES.md`、`IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：工作区与研发地图分离——`docs/rd-map/` 仍是 `PROPOSED` 地图，
  `research/rd/` 只定义怎么工作；实验用 `RD-<domain>-<NNN>` 编号，记录与 fixture 进仓库，
  大日志 / 原始数据进项目 artifact；OpenResearch 实验树保持为空，等 baseline run command
  与第一个可证伪假设后再建节点；git-only 实验用 `experiment/...`，orx 节点用 `orx/...`。
- **Assumptions**：研发地图仍是 `PROPOSED`，不是批准排期；当前 0 实验 / 0 运行；领域 05
  设计稿仍在评审前；`scripts/rd-check.mjs` 只做结构校验，不判断研究设计质量。
- **Known Issues**：校验脚本只检查必需文件、命名、状态和字段，不检查科学有效性；还没有
  真实实验卡可验证；`experiment/rd-foundation` 是 git 实验分支，不是 OpenResearch 实验节点；
  远端分支已存在，本地最新提交未手动 push（GitHub publication 未启用）。
- **Next Steps**：从 `DOMAIN_INDEX.md` 选 01 / 02 / 03 中一个，先写七要素任务卡与实验卡；
  确定第一个固定 run command 后，再决定是否创建 orx baseline 节点。
- **Verification**：`npm run rd:check` → `RD workspace check OK`，0 experiments / 0 errors /
  0 warnings；工作区必需文件 11 项全部存在；相对链接检查通过；临时 `PLANNED` / `READY`
  实验卡测试了校验器（PLANNED 可缺分支/运行命令，READY 缺分支/运行命令会失败，测试后已清理）；
  `git branch --show-current` = `experiment/rd-foundation`；`git status --short` 为空。
  `npm run check` 尝试运行但当前 worktree 未安装 `node_modules`，`tsc` 不在 PATH（环境未就绪，
  不是类型错误）；`npm test` 未运行。

### 2026-12-07 · 论文成果义务与 AlphaXiv 汇总规则（paper/）

- **Completed**：把「每项研究必须有成果」写进工作区规则——每个 `RD-*` 实验至少产出一个
  durable output，并在实验卡填 `Claim ID` / `Paper section`；没有 output 或 claim 映射不能标
  `ANSWERED`。新增 `research/rd/paper/` 六份文件：论文计划（`README.md`）、结构
  （`OUTLINE.md`）、9 条 claim 的 `CLAIM_LEDGER.md`、引用规则（`REFERENCES.md`）、
  AlphaXiv AI disclosure（`AI_DISCLOSURE.md`）、发布检查（`SUBMISSION_CHECKLIST.md`）。
  更新实验卡、评估报告、方法论、产出规则、领域索引与 `rd-check`。
- **Modified Files**：`research/rd/paper/`（6 新）、`research/rd/METHODOLOGY.md`、
  `OUTPUT_RULES.md`、`DOMAIN_INDEX.md`、`README.md`、`experiments/README.md`、
  `templates/EXPERIMENT_CARD.md`、`templates/EVALUATION_REPORT.md`、
  `scripts/rd-check.mjs`、`DECISION_LOG.md`（D-138）、`THINKING.md`、`KNOWN_ISSUES.md`、
  `DOCS_MAP.md`、`IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：一篇论文，不是 13 篇；domain 贡献 section / claim / 实验 / 图表。
  Claim ledger 是唯一桥；`ANSWERED` 实验必须有 output + Claim ID / Paper section。
  AlphaXiv 默认 AI Track（AI 写 / AI 跑实验），提交必须填 `ai_disclosure`；screening 不是
  同行评审。`paper.tex` 等 P3 门再创建，避免无结果空壳。
- **Assumptions**：当前 0 实验 / 0 结果 / 0 引用 / 0 个 `SUPPORTED` claim；论文计划为
  `PROPOSED`；AlphaXiv 政策按 2026-12-07 的 submission policy / MCP 文档核对。
- **Known Issues**：没有 `paper.tex`/PDF，不能提交；`AI_DISCLOSURE.md` 仍是 DRAFT；
  参考文献未检索；`rd-check` 只校验结构与 claim 行，不判断研究设计、统计显著性、引用真实性；
  AlphaXiv 的最终评审结果不可预知。
- **Next Steps**：从 01 / 02 / 03 / 04 / 06 / 11 选第一个实验，写实验卡并指定 Claim ID；
  跑出 L4 后写 Results 与图表；完成 Related Work；过 P3 后创建 `paper.tex`；
  最后按 `SUBMISSION_CHECKLIST.md` 走 AlphaXiv 上传/`publish_paper`。
- **Verification**：`npm run rd:check` → `RD workspace check OK`，0 experiments / 0 errors /
  0 warnings；必需文件增至 17 项（11 工作区 + 6 论文）；`ANSWERED` 卡片测试：有 output +
  Claim ID / Paper section 通过，缺 Claim ID 失败，测试后已清理；`node --check
  scripts/rd-check.mjs` 通过；`npm run check` 仍因 `node_modules` 未安装而无法运行 `tsc`；
  `npm test` 未运行。AlphaXiv 政策来源已记录在 `paper/README.md` 与
  `paper/SUBMISSION_CHECKLIST.md`。

### 2026-12-07 · 领域 01 第一纵向切片（RD-01-001）

- **Completed**：新增 `MODEL_DECISION_TABLE.md`（`PROPOSED`）——7 个概念（Raw / Chunk /
  Structured Object / Context / Cluster / Meta Tag / Relation）× 8 个字段（Identity / Type /
  Content / Provenance / Relations / Membership / Lifecycle / Evolution），以及 I1–I9 不变量、
  当前实现证据、已知缺口与 7 个待评审问题。新增 `server/persistence/model-invariants.test.ts`，
  覆盖「一个 Structured Object 同时进两个 Cluster、一个 Context，并保留一条 `derived_from`」
  的组合场景。
- **Modified Files**：`MODEL_DECISION_TABLE.md`（新）、
  `server/persistence/model-invariants.test.ts`（新）、
  `research/rd/experiments/RD-01-001-model-invariants/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/DOMAIN_INDEX.md`、`THINKING.md`、`KNOWN_ISSUES.md`、
  `docs/rd-map/01-information-foundation.md`、`docs/rd-map/08-current-state.md`、
  `IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：第一片只做设计表 + 组合不变量测试，不改生产代码；测试证明的是
  PGlite + `object.concept` 的 wiring，不是所有对象类型、PostgreSQL 或真实任务。C1 保持
  `IN_PROGRESS` / L3，不因一个结构测试升到 `SUPPORTED`。
- **Assumptions**：当前模型以 `items` + `item_content` + 显式成员行 + 类型化关系边承载；
  Context/Cluster 生命周期、成员事件、跨 Context 关系仍留给领域 04。
- **Known Issues**：组合测试只覆盖 `object.concept` / PGlite；Context/Cluster 成员增删当前
  不写 `events`；类型不可变目前靠更新路径不暴露 `type`，尚无命名校验。
  全量 `npm test` 有 1 个导入失败 `integrations/gsc-push.test.ts`（`SyntaxError`，0 test），
  与本次改动无关；其余 90 个文件 / 393 测试通过，1 skipped。
- **Next Steps**：评审 `MODEL_DECISION_TABLE.md` §5 的 7 个问题；再用另一个对象类型、
  真实任务或 PostgreSQL adapter 补 C1 的 L4/L5；随后进入领域 02/03 或 04。
- **Verification**：`npm test -- server/persistence/model-invariants.test.ts` → 1 passed（2.35s，
  committed run `2988582`）；`npm run check` → `tsc --noEmit` 通过；`npm test` 全量 →
  90 files passed / 1 failed import / 1 skipped, 393 tests passed；失败为既有
  `integrations/gsc-push.test.ts` `SyntaxError`，未改该文件。`npm run rd:check` →
  1 experiment / 0 errors / 0 warnings；修正校验器以接受粗体 `**Claim ID:** C1` /
  `**Paper section:**`。

### 2026-12-07 · 领域 01 全类型与 Raw 不可变（RD-01-002）

- **Completed**：新增 `server/persistence/item-type-invariants.test.ts`，覆盖 4 个 Raw 类型 +
  6 个 Structured Object 类型。预跑发现 4 个 Raw 类型都能通过 `fields` patch 覆盖正文；
  根因是 `updateItem` 使用 `fieldKeysFor` 而不是 `editableFieldsForUpdate`。修复后 10/10 通过。
  全量套件随后暴露 `project_brief` 把生成定义写入 Raw 锚点的冲突：定义卡改为
  `object.concept`，旧 Raw 锚点改为生成 derived concept，原文不再被改写。
- **Modified Files**：`server/persistence/item-type-invariants.test.ts`（新）、
  `server/repo/items.ts`（字段策略）、`server/agent/project-brief.ts`（锚点类型）、
  `server/repo/proposals.ts`（定义写入/legacy 路径）、`server/project_brief.test.ts`（期望更新）、
  `research/rd/experiments/RD-01-002-all-types-invariants/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/DOMAIN_INDEX.md`、`MODEL_DECISION_TABLE.md`、`THINKING.md`、
  `KNOWN_ISSUES.md`、`IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：Raw 内容在更新路径不可变是硬规则；项目定义属于 Structured Object，
  不是 Raw；旧 Raw 锚点通过 `derived_from` 保留历史，不原地覆盖。C1 仍为 L3 / `IN_PROGRESS`。
- **Assumptions**：PGlite；invalid cross-type status transitions 仍不在本片范围；全量套件的
  `gsc-push` 导入失败仍是既有环境问题。
- **Known Issues**：Raw 不可变已覆盖 4 个类型 + PGlite；PostgreSQL adapter 未验证；
  Raw → `superseded` / Object → `archived` 的非法状态转换尚未测试/拦截；
  `project_brief` 的新 concept 不会自动成为 Cluster 成员（旧锚点也没有），该行为保持现状。
- **Next Steps**：做 invalid status transition 实验，或用 PostgreSQL adapter 补 C1 的 L4/L5。
- **Verification**：预跑 `npm test -- server/persistence/item-type-invariants.test.ts`
  → 4 failed / 6 passed（`c1fe9e0`）；修复后 → 10/10 passed（`2d1d50e`，11.06s）；
  `npm run check` → `tsc --noEmit` 通过；全量 `npm test` → 91 files passed /
  1 failed import / 1 skipped, 403 tests passed；失败仍为既有
  `integrations/gsc-push.test.ts` `SyntaxError`。`npm run rd:check` → 2 experiments /
  0 errors / 0 warnings。

### 2026-12-07 · 领域 01 生命周期状态守卫（RD-01-003）

- **Completed**：新增 `server/persistence/status-transition-invariants.test.ts` + `router.test.ts`
  用例。预跑发现 Raw 可设 `superseded`、Object 可设 `archived`，PATCH 返回 200；新增
  `InvalidStatusError` 与 `statusesFor(current.type)` 守卫，`hItemPatch` 映射为 400 `contract`。
  合法转换仍记录 `status_changed`。
- **Modified Files**：`server/repo/items.ts`、`server/router.ts`、
  `server/persistence/status-transition-invariants.test.ts`（新）、`server/router.test.ts`、
  `research/rd/experiments/RD-01-003-status-transitions/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/DOMAIN_INDEX.md`、`THINKING.md`、`KNOWN_ISSUES.md`、`DOCS_MAP.md`、
  `docs/rd-map/01-information-foundation.md`、`docs/rd-map/08-current-state.md`、
  `IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：生命周期词汇按 item 类型校验，不在全局 union 上放行；非法状态返回
  400 contract，不写库、不留 `status_changed` 事件；`outdated` 仍是允许状态，但完整状态图
  不在本片范围。C1 仍为 L3 / `IN_PROGRESS`。
- **Assumptions**：PGlite；proposal/import 等其它写路径未逐条审计；UI 未覆盖。
- **Known Issues**：PostgreSQL adapter 未验证；状态图（尤其 `outdated`）未完整定义；
  `gsc-push.test.ts` 导入失败仍是既有环境问题。
- **Next Steps**：领域 02 保留矩阵 + 备份/恢复演练；领域 03 Ingestion Envelope；
  或用 PostgreSQL adapter 补 C1 的 L4/L5。
- **Verification**：预跑 `npm test -- server/persistence/status-transition-invariants.test.ts
  server/router.test.ts` → 3 failed / 19 passed（`bef45f9`）；修复后 → 22/22 passed
  （`cd030a9`，19.97s）；`npm run check` 通过；全量 `npm test` → 92 files passed /
  1 failed import / 1 skipped, 407 tests passed；失败仍为既有 `gsc-push` 导入。
  `npm run rd:check` → 3 experiments / 0 errors / 0 warnings。

### 2026-12-07 · 领域 02 保留矩阵与备份/恢复演练（RD-02-001）

- **Completed**：新增 `DATA_CLASSIFICATION_RETENTION_MATRIX.md`（`PROPOSED`）——结构化元数据、
  原文、来源/快照、关系、事件、提案、标签、成员、资产、临时状态的存储/保留/删除规则与缺口。
  新增 `server/persistence/backup-restore.test.ts`：真实 PGlite 临时目录 → `db-backup` →
  删除 live dir → `db-restore` → 重开校验 item/原文/关系/事件。
- **Modified Files**：`DATA_CLASSIFICATION_RETENTION_MATRIX.md`（新）、
  `server/persistence/backup-restore.test.ts`（新）、
  `research/rd/experiments/RD-02-001-retention-backup/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/paper/README.md`、`research/rd/paper/OUTLINE.md`、
  `research/rd/DOMAIN_INDEX.md`、`THINKING.md`、`KNOWN_ISSUES.md`、`DOCS_MAP.md`、
  `docs/rd-map/01-information-foundation.md`、`docs/rd-map/08-current-state.md`、
  `IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：PGlite 备份按目录拷贝；恢复优先完整，不静默丢数据；本演练只证明
  PGlite 目录 + 合成数据，不证明 PostgreSQL、并发写入、资产大文件或跨版本迁移。C9 为
  `IN_PROGRESS` / L3。
- **Assumptions**：`pglite/` 目录一致拷贝是当前合法备份；事件追加不删除；软删/恢复语义
  与 items 仓库一致。
- **Known Issues**：PostgreSQL `pg_dump` 路径未验证；备份期间无并发写入；`STORAGE_DIR` 资产
  未纳入本演练；关系/成员墓碑未实现；整体 retention 策略仍是 `PROPOSED`。
- **Next Steps**：领域 03 Ingestion Envelope + 重复采集幂等；或 PostgreSQL 备份路径。
- **Verification**：`npm test -- server/persistence/backup-restore.test.ts` → 1 passed（6.14s，
  `c922582`）；`npm run check` 通过；全量 `npm test` → 93 files passed / 1 failed import /
  1 skipped, 408 tests passed；失败仍为既有 `integrations/gsc-push.test.ts` `SyntaxError`。
  `npm run rd:check` → 4 experiments / 0 errors / 0 warnings（本轮结束前重跑）。

### 2026-12-07 · 领域 03 Ingestion Envelope 与 batch 幂等（RD-03-001）

- **Completed**：新增 `INGESTION_ENVELOPE.md`（`PROPOSED`）——source / source_ref / captured_at /
  content_hash / raw_content / chunks / proposals 的字段、存储、幂等键与缺口。`RD-03-001` 复用
  `server/ingest.test.ts` 验证同一 batch 第二次 `imported=0 / skipped=2 / source_id` 不变；
  3 tests pass（3.38s）。未改生产代码。
- **Modified Files**：`INGESTION_ENVELOPE.md`（新）、
  `research/rd/experiments/RD-03-001-ingestion-envelope/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/paper/README.md`、`research/rd/paper/OUTLINE.md`、
  `research/rd/DOMAIN_INDEX.md`、`research/rd/README.md`、`THINKING.md`、`KNOWN_ISSUES.md`、
  `DOCS_MAP.md`、`docs/rd-map/01-information-foundation.md`、`docs/rd-map/08-current-state.md`、
  `IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：幂等键是 `(external_id, content_hash)`；source 锚点按 client×project；
  提案只 pending；chunk/proposal 的统一回溯字段与失败状态仍待定义。C10 为 `IN_PROGRESS` / L3。
- **Assumptions**：batch 路径是当前 agent 接入路径；URL/file/sync adapter 各自有实现，未全部
  收敛到同一个 `IngestionEnvelope` 类型。
- **Known Issues**：没有逐 chunk `derived_from` / proposal `source_ref` 断言；失败采集没有统一
  `failed` snapshot 契约；去重可能误杀同哈希不同语义；PGlite only。
- **Next Steps**：chunk/proposal traceability、失败状态契约、跨 adapter 收敛，或 PostgreSQL 适配。
- **Verification**：`npm test -- server/ingest.test.ts` → 3 passed（3.38s，`6097afc`）；
  `npm run check` 通过（本轮 doc-only，无代码变更）；全量 `npm test` 仍为 93 files /
  408 tests 通过、1 skipped、1 既有 `gsc-push` 导入失败；`npm run rd:check` →
  5 experiments / 0 errors / 0 warnings（本轮结束前重跑）。

### 2026-12-07 · 领域 04 Context Contract（RD-04-001）

- **Completed**：新增 `CONTEXT_CONTRACT.md`（`PROPOSED`）——Subject / Scope / Purpose / Owner /
  Members / Boundary / Freshness / Access / Relations 九字段，C1–C8 不变量，当前实现证据与缺口。
  新增 `server/persistence/context-contract.test.ts`：一个 Context 被两个消费者读取；改 purpose
  不改成员；第二个 Context 引用同一 concept 不复制；从第一个 Context 移除后第二个保留。
- **Modified Files**：`CONTEXT_CONTRACT.md`（新）、
  `server/persistence/context-contract.test.ts`（新）、
  `research/rd/experiments/RD-04-001-context-contract/`（实验卡 + result）、
  `research/rd/experiments/README.md`、`research/rd/paper/CLAIM_LEDGER.md`、
  `research/rd/DOMAIN_INDEX.md`、`THINKING.md`、`KNOWN_ISSUES.md`、`DOCS_MAP.md`、
  `docs/rd-map/02-context-engineering.md`、`docs/rd-map/08-current-state.md`、
  `IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：5/9 字段已实现（Subject/Scope/Purpose/Owner/Members）；Boundary /
  Freshness / Access / Relations 仍是 `PROPOSED`/缺口。显式成员不复制内容；purpose 更新不改
  成员；Context 是 View，不是存储层。C2 为 `IN_PROGRESS` / L3。
- **Assumptions**：两个消费者用两次读取模拟，不是两个真实任务；PGlite；Context 级 shares/
  ACL、成员事件、生命周期仍不在本片范围。
- **Known Issues**：Boundary/Freshness/Access/Relations 未实现；“服务两个任务”缺少任务维度；
  Context 成员变更不写 events；PGlite only。
- **Next Steps**：Boundary/Freshness/Access/Relations 设计或实现；或进入领域 05 Context Pack v0。
- **Verification**：`npm test -- server/persistence/context-contract.test.ts` → 1 passed（1.09s，
  `1b21cf0`）；`npm run check` 通过；全量 `npm test` → 94 files passed / 1 failed import /
  1 skipped, 409 tests passed；失败仍为既有 `gsc-push` 导入。并行负载下
  `backup-restore.test.ts` 曾超 20s，已单独设 60s 超时；重跑通过（7.4s）。

### 2026-12-07 · 领域 04 freshness 分类器（RD-04-003）

- **Completed**：先建 3 个 `PLANNED` 实验卡（`RD-04-002` Boundary / `RD-04-004` Access /
  `RD-04-005` Relations），再执行 `RD-04-003`：新增 `src/lib/contextFreshness.ts` 纯函数 +
  `src/lib/contextFreshness.test.ts` 7 tests。`fresh` / `stale` / `unknown` 由 `updated_at` /
  `as_of` / TTL 决定；TTL 边界、invalid date、clock skew、negative TTL 都有显式结果。
- **Modified Files**：`src/lib/contextFreshness.ts`（新）、
  `src/lib/contextFreshness.test.ts`（新）、
  `research/rd/experiments/RD-04-003-context-freshness/`（实验卡 + result）、
  `research/rd/experiments/RD-04-002-boundary/`、`RD-04-004-context-access/`、
  `RD-04-005-context-relations/`（新 PLANNED 卡）、`research/rd/experiments/README.md`、
  `research/rd/paper/CLAIM_LEDGER.md`、`CONTEXT_CONTRACT.md`、`research/rd/DOMAIN_INDEX.md`、
  `THINKING.md`、`KNOWN_ISSUES.md`、`DOCS_MAP.md`、`IMPLEMENTATION_STATUS.md`（本节）。
- **Design Decisions**：Freshness 先做纯分类器，不读时钟/DB/网络；`asOf` 和 TTL 由 caller 提供，
  不硬编码产品默认值；`asOf < updatedAt` 是 `unknown`（clock skew），不是 fresh。L2，不把 C2
  从 L3 往上抬。
- **Assumptions**：尚未接入 `ContextDTO` / API / Agent consumer；没有产品 TTL 默认值；
  Boundary/Access/Relations 仍是 PLANNED。
- **Known Issues**：freshness 信号未进入 projection；无真实 Agent 读取测试；时间格式依赖
  `Date.parse`/`toISOString`；PGlite/API 未涉及。
- **Next Steps**：把 `as_of` / `stale` 接入 Context DTO/projection + consumer test；或推进
  Boundary/Access/Relations。
- **Verification**：`npm test -- src/lib/contextFreshness.test.ts` → 7/7 passed（4ms，`22429cf`）；
  `npm run check` 通过；全量 `npm test` → 95 files passed / 1 failed import / 1 skipped,
  416 tests passed；失败仍为既有 `integrations/gsc-push.test.ts` 导入期 `SyntaxError`。

## 2026-12-05 · 领域 05 设计稿（Context Assembly）

- **Completed**：新增 `CONTEXT_ASSEMBLY_DESIGN.md`（`PROPOSED`）——领域 05 第一纵向切片的
  七要素任务卡、`AssemblyRequest` / `ContextPack` 契约、`request → intent → candidates →
  filter → rank → compress → package → deliver` 七段管线、reason/why_not 封闭词表、
  F1–F3 fixture 与 9 条不变量；明确只读、零 LLM、零新表、交付面待定。
- **Modified Files**：`CONTEXT_ASSEMBLY_DESIGN.md`（新）；`IMPLEMENTATION_STATUS.md`（本节）；
  `THINKING.md`、`DOCS_MAP.md`、`KNOWN_ISSUES.md`、`DECISION_LOG.md`、
  `docs/rd-map/README.md`、`docs/rd-map/02-context-engineering.md`（索引与状态同步）。
- **Design Decisions**：先设计后实现；第一片只做纯函数 `assembleContext(db, request)` 与测试，
  不加 MCP/HTTP/CLI；`visible_ids` 由调用层传入，组装器不实现 ACL；`ref` 用内容哈希，
  不含调用时间；`excluded` 只保留过滤前 top-10。
- **Assumptions**：单用户本地库；候选来自现有子串检索与显式成员；领域 11 的评估协议尚未
  定义，本稿只留接缝，不宣称「组装优于检索」。
- **Known Issues**：设计稿未评审；§9 的 7 个 OPEN 问题（交付面、预算单位、outdated 处理、
  冲突位置、标签候选、模块位置、`visible_ids` 缺省语义）未确认；无代码、无测试运行。
- **Next Steps**：评审 §9；确认后实现 `server/agent/assembly.ts` + fixture 测试；再选交付面。
- **Verification**：仅文档变更；未运行 `npm test` / `npm run check`（无代码变更）。
