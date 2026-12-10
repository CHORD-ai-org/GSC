# INFORMATION_MODEL.md — Finalized Conceptual Model

Status: `DECIDED` — Phase 01, finalized 2026-11-16 after user approval. Extended 2026-11-20 with Vision v0.2 alignment (§11–13, D-042…D-045). This is a conceptual model, not a physical schema.

## 1. Authority and scope

This document is the single source of truth for shared metadata, status vocabulary, provenance rules, and the definition of a Context View. Type-specific fields live in `RAW_INFORMATION_TAXONOMY.md` and `STRUCTURED_OBJECT_TAXONOMY.md`. Relation semantics live in `RELATIONSHIP_MODEL.md`. Do not duplicate those tables here.

## 2. Hybrid Information Model — `DECIDED`

GSC stores two complementary forms of information.

| Form | Definition | Types |
|---|---|---|
| Raw Information | Original information preserved with its source and provenance | `RAW_INFORMATION_TAXONOMY.md` — Document, Message, Evidence, FileContent |
| Structured Object | Independently addressable semantic object with explicit identity | `STRUCTURED_OBJECT_TAXONOMY.md` — Concept, Hypothesis, Methodology, Decision, EvidenceReference |

Rules:

- A Structured Object may be `derived_from` Raw Information, `references` it, or be created independently.
- Not every raw item becomes an object. Not every object needs a raw source.
- No forced extraction pipeline and no automatic extraction in the MVP.
- Example: paper imported as Raw Information → Hypothesis created as an object → relation `derived_from` links Hypothesis → paper.

Deferred types: Principle, Experience, Taxonomy (`DECISION_LOG.md` D-011). Not rejected; simply not needed by scenarios A–D.

## 3. Three-level model — `DECIDED`

| Level | Name | Examples | Meaning |
|---|---|---|---|
| 1 | Information | text fragments, observations, facts, evidence, messages, source material | Preserve information and its origin |
| 2 | Contextual Objects | Concept, Decision, Hypothesis, Methodology, EvidenceReference | Information with semantic identity and relationships |
| 3 | Context | Knowledge Context (MVP), later User / Workspace / Coworker / Task Context | An organized subset assembled for a subject, scope, or purpose |

These are conceptual distinctions, not three database layers. Do not create infrastructure to represent the levels themselves.

## 4. Domains — `DECIDED`

| Domain | MVP treatment |
|---|---|
| Knowledge Context | primary; all five object types + raw information |
| Work Context | partial: Decision objects only |
| User / Coworker / Artifact Context | out of MVP; reserved as `domain` values |
| Context Access & Retrieval | browse and type/domain filter only; no permission system, no automated assembly |

Concept distinctions (Context Space, Retrieved Context, Working Context, Shared Context) are defined in `PROJECT_CONTEXT.md` §4. Do not redefine them here.

## 5. Shared metadata — authoritative

Every persisted item, raw or structured:

| Field | Required | Type / values | Meaning |
|---|---|---|---|
| `id` | yes | opaque string | Stable, independently addressable identity |
| `type` | yes | enum | Concrete type from a taxonomy doc; e.g. `raw.document`, `object.concept` |
| `title` | yes | string | Short human label |
| `domain` | yes | `knowledge` \| `work` \| `user` \| `coworker` \| `artifact` | Organizational reference; default `knowledge` |
| `origin` | yes | `user` \| `import` \| `agent` | Who created it. Descriptive only — never a trust or verification level |
| `source_label` | no | string | Human-readable origin note, e.g. "Smith 2024, p.3" |
| `created_at` | yes | timestamp | Creation time |
| `updated_at` | yes | timestamp | Last content change |
| `status` | yes | see §6 | Lifecycle state |

Type-specific content fields are defined only in the taxonomy documents. Do not add a generic `payload` JSONB as the system of record; typed fields stay explicit.

## 6. Status vocabulary — `DECIDED`

| Applies to | Values | Meaning |
|---|---|---|
| Raw Information | `active`, `archived` | Whether the source is currently in use. Archiving never deletes content |
| Structured Objects | `draft`, `active`, `superseded`, `outdated` | Lifecycle of the object. `superseded` means a newer object replaced it; the old one stays addressable. `outdated` added by G4 (semantic titles) — spec previously listed three; recorded here 2026-12-10 |

Status is lifecycle, not epistemic verification. A Hypothesis has no "verified" state in the MVP. An object created by an agent starts `draft` unless a user explicitly changes it. No text becomes verified knowledge automatically.

Soft deletion note (2026-12-10): a separate **trash/purge** lifecycle exists (`items.deleted_at`) for user-initiated deletion, orthogonal to status; archived/superseded still preserve content.

## 7. Provenance and modification history — `DECIDED`

Provenance and history are different things:

- **Provenance** = `origin` + `source_label` + outgoing `derived_from` / `references` relations. Answers "where did this come from?"
- **History** = append-only events attached to an item. Answers "what changed?"

History event shape:

| Field | Meaning |
|---|---|
| `at` | timestamp |
| `actor` | `user` / `agent` / `system`, plus optional actor label |
| `action` | `created` / `updated` / `status_changed` / `relation_added` / `relation_removed` |
| `detail` | short, explicit description of the change |

History is never rewritten. Deleting an item is represented by `archived` or `superseded`, not by erasing events.

## 8. Context View — `DECIDED` (conceptual; implementation in Phase 04)

A Context View is a named, explicitly assembled record:

| Field | Meaning |
|---|---|
| `id`, `title` | identity and label |
| `subject`, `scope`, `purpose` | why the view exists |
| `item_ids` | explicit member list of raw items and objects |

Membership is never inferred from tags, embeddings, or relation traversal. A Context View is a view over the Context Space, not a new storage layer. Phase 04 implements Knowledge Context only, assembled by explicit selection.

## 9. Governance boundary

- Preserve origin and history on every create and update.
- Do not mark agent-generated text as verified.
- No permission system in MVP. `domain` and `origin` exist so permissions can be added later without a concept rewrite. **(Revised 2026-12-10: a basic permission layer is now landed — PAT scopes, owner scoping, `shares(scope_type, scope_id, role)`, and an authz module. `domain`/`origin` still exist as designed; this is a superset, not a rewrite.)**
- "Shared Context" means shared among authorized participants, not everyone.

## 10. Closed and open items

Closed in Phase 01: object set (5 types), status vocabulary, relation kinds including `supports` / `challenges`, file storage location, Context membership rule. See `DECISION_LOG.md`.

Closed in Phase 02: inline form layout (D-019), literal substring keyword filter (D-020), text-label stance display (D-021). No conceptual questions remain open before Phase 03.

## 11. Vision v0.2 terminology alignment — `DECIDED` (2026-11-20, D-042…D-043)

`PRODUCT_VISION.md` v0.2 vocabulary maps onto this model as follows. This table resolves the drift recorded in `plans/README.md` §0.

| Vision term | Maps to | Rule |
|---|---|---|
| **Chunk** | any persisted item (`raw.*` or `object.*`) | Umbrella product term for an information unit. The raw/object duality is the internal structure that enforces "Preserve Before Interpreting": raw content is immutable and never replaced by interpretation |
| **Semantic Name** | `items.title` | One name per Chunk (D-043). Machine-proposed names arrive as proposals (§13) and land via normal updates on acceptance. **(Extended: D-107 adds outline-node-level titles — one Chunk may carry several node-scoped headers.)** |
| **Cluster** | §12 below | New structure; not a Context |
| **Context** | §8 | unchanged |
| **Meta Tag** | `tag_definitions` / `tag_values` / `meta_groups` (+ assignment params) | **(Landed 2026-11-24, G5 / D-105, D-106): the three layers (definition / value / scope) plus typed params are implemented; `domain` is no longer the only descriptor. The 四轴 anchor group (`grp_axis` = info/trajectory/vision/position) is seeded 2026-12-10.)** |
| **Light Up / Sync (acquisition)** | item creation paths (user / import / agent) | Pipeline stages beyond ingestion live in PLAN-2/3 |

**Four-ask projection (2026-12-10, G6 v1).** The `info` / `trajectory` / `vision` / `position` reading is a **query-time projection** over items/relations/events/tag_values (`server/agent/projection.ts`), computed identically for a Cluster and a Context (E5). It adds no storage; `vision` is marked `inferred` and `position` only asserts `confirmed` tag values. The same four terms are also available as an explicit **anchor** layer (tag group `四轴`).

## 12. Cluster — `DECIDED` (2026-11-20, D-045)

A Cluster is a named group of Chunks organized around a common subject, project, or activity.

| Field | Meaning |
|---|---|
| `id`, `title`, `description` | identity and label |
| `created_at`, `updated_at` | timestamps |
| `item_ids` | explicit member list; **a Chunk may belong to multiple Clusters** |

Rules:

- A Cluster describes an *association* among information; a Context describes an *intentional view* for a purpose. They are different structures and may hold different members.
- Membership is explicit and user-confirmed. Never inferred from tags, embeddings, or relation traversal (Detector may propose, §13).
- A Cluster is not a folder, not a project workspace, and owns no content; it references Chunks.

## 13. Proposal layer — `DECIDED` (2026-11-20, D-044)

Machine-suggested organization is stored as **proposals**, never written directly as authoritative data.

| Field | Values / meaning |
|---|---|
| `kind` | `semantic_name` \| `classification` \| `meta_tag` \| `association` \| `cluster` |
| `target_id`, `related_id?` | the Chunk the proposal concerns; optional counterpart (association target, cluster candidate) |
| `proposed_value`, `rationale` | what is suggested and why |
| `source` | `agent` \| `detector` |
| `status` | `pending` → `accepted` / `rejected` |

Rules:

- Agent interprets and proposes; Detector observes and marks candidates. Neither writes user data directly (Vision §10-4).
- Accepting a proposal applies it through the normal update path, so history records one ordinary event; rejecting leaves data untouched. Proposals are append-only; resolution stamps `resolved_at`.
- Original content is never in a proposal's authority — proposals enrich identity and organization, not source text.

## 14. Revision log

| Date | Change | Decision |
|---|---|---|
| 2026-12-10 | §6: document `outdated` object status + the trash/purge soft-delete lifecycle | D-169 |
| 2026-12-10 | §9: permissions are now landed (PAT scopes / owner scoping / shares / authz) — superset of the original "no permission system" stance | D-169 |
| 2026-12-10 | §11: Meta Tag three layers landed (G5); node-level semantic names noted; four-ask projection (cluster≡context) + 四轴 anchor group recorded | D-169 |
| 2026-12-10 | §7 event vocabulary confirmed in code: `relation_removed` is emitted on relation deletion | D-169 |
