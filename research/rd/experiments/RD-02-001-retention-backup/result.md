# RD-02-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-07-RD-02-001-01`
Date: `2026-12-07`
Branch: `experiment/RD-02-001-retention-backup`
Commit: `c922582`
Command: `npm test -- server/persistence/backup-restore.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite directory backup`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| Backup creates `pglite/` | present | present | PASS |
| Backup creates `manifest.json` | present | present | PASS |
| Restore after deleting live dir | succeeds | succeeds | PASS |
| Raw content after restore | byte-identical | byte-identical | PASS |
| Concept definition after restore | identical | identical | PASS |
| `derived_from` from both endpoints | present | present | PASS |
| Events after restore | `created` present | present | PASS |
| Test duration | < 30s | 6.14s | PASS |

## 2. Observed

- A temp PGlite database was created with a raw document, a concept, a `derived_from` relation, and
  events.
- `scripts/db-backup.mjs` produced `pglite/` + `manifest.json`.
- The live data directory was deleted, then `scripts/db-restore.mjs` restored it with
  `GSC_RESTORE_CONFIRM=1`.
- Reopening the database returned the same item ids, raw content, definition, relation, and
  `created` event.

## 3. Inference

- The minimum backup → loss → restore loop preserves the tested identity/provenance model in
  PGlite.
- This is L3 structural/drill evidence, not a production backup guarantee and not an L4 effect
  result.

## 4. Threats to validity

- PGlite directory copy only; PostgreSQL `pg_dump`/restore path is not covered.
- No concurrent writers during backup; consistency under load is not tested.
- No large files / `STORAGE_DIR` assets in this drill.
- No cross-version migration after restore.
- Temp directory/OS semantics may differ from deployment.

## 5. Decision

Promote the drill and matrix; keep C9 `IN_PROGRESS` at L3. Next: PostgreSQL backup path or
Ingestion Envelope (domain 03).

## 6. Artifacts

- Matrix: `DATA_CLASSIFICATION_RETENTION_MATRIX.md`
- Test: `server/persistence/backup-restore.test.ts`
- Experiment: `research/rd/experiments/RD-02-001-retention-backup/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C9)

## 7. Paper contribution

- **Claim ID:** C9
- **Paper section:** 3.1 / 6.1
- **What the paper can claim:** a real PGlite backup → loss → restore drill preserves items,
  content, relations, and events in the tested synthetic scenario.
- **What it cannot claim:** PostgreSQL, concurrent-write consistency, asset copies, large-scale
  recovery, or production SLA.
- **Figure/table target:** Table 6 / Appendix A
- **Evidence level:** L3