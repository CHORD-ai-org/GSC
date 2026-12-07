# RD-02-001 — Data retention matrix and backup/restore drill

Status: `ANSWERED`
Domain: `02 — Data Management`
Phase: `P01`
Track: `design + engineering drill`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-02-001-retention-backup`
Commit: `c922582`
Run command: `npm test -- server/persistence/backup-restore.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite directory backup`

## 1. Question

After a real backup → simulated loss → restore cycle, do items, raw content, relations and events
come back intact?

## 2. Hypothesis

If `db-backup.mjs` copies the PGlite data directory and `db-restore.mjs` restores it, then a
restored database will contain:

- the same raw item id and byte-identical `content_text`;
- the same structured object id and `definition`;
- the same `derived_from` relation visible from both endpoints;
- the same append-only events, including `created`;
- a manifest and a `pglite/` directory in the backup.

**Falsification:** any missing/changed item, content, relation, or event; missing manifest;
restore command refuses or produces an empty database.

## 3. Baseline

- `scripts/db-backup.mjs` and `scripts/db-restore.mjs` exist, but until this experiment there is no
  automated backup → loss → restore test.
- `versioning.test.ts` covers migrations, not data recovery.
- `DATA_CLASSIFICATION_RETENTION_MATRIX.md` records the intended storage/retention split.

## 4. Intervention

1. Add `DATA_CLASSIFICATION_RETENTION_MATRIX.md` (`PROPOSED`) with categories, storage, retention,
   deletion and known gaps.
2. Add `server/persistence/backup-restore.test.ts`: real temp PGlite dir, real scripts, synthetic
   data, delete live dir, restore, reopen, verify.
3. Do not change production code unless the drill exposes a real bug.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Temp PGlite + raw + concept + derived_from | test code | 2 items | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Restored raw content | `content_text` after restore | byte-identical |
| Primary | Restored relation | `derived_from` from both endpoints | present |
| Guardrail | Restored events | `created` + history rows | present |
| Guardrail | Backup manifest | `manifest.json` + `pglite/` | present |
| Cost | Drill runtime | Vitest file runtime | < 30s local |

## 7. Procedure

1. Commit matrix + test + READY card.
2. Run `npm test -- server/persistence/backup-restore.test.ts`.
3. If it fails, determine whether it is test setup, script, or a real retention gap.
4. Repair the smallest cause in place; re-run.
5. Record result, decision, and any limitations.

## 8. Stopping rule

- **Success:** all restored assertions pass; record `ANSWERED`, L3.
- **Failure:** if restore loses data, record a real data-loss bug and fix it or mark `BLOCKED`;
  do not claim recovery works.
- **Repair cap:** two failures without a new answer → stop and ask.
- **Do not** change the retention rule to fit a failing test.

## 9. Risks / threats to validity

- PGlite directory copy only; PostgreSQL `pg_dump` path not covered.
- No concurrent writers during backup; production backup consistency under load is not tested.
- No large files / asset copies; `STORAGE_DIR` is absent in the test.
- No cross-version migration after restore.
- Temp directory and local OS semantics may differ from deployment.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-02-001-01` | `c922582` | `research/rd/experiments/RD-02-001-retention-backup/result.md` | `ANSWERED` |

Observed:

- `pglite/` + `manifest.json` created; restore after deleting the live dir succeeded.
- Raw content, concept definition, `derived_from` relation, and `created` event all survived.
- 1 test passed; 6.14s.

Inference:

- The minimum backup → loss → restore loop preserves the tested model in PGlite; C9 stays L3.

## 11. Decision

Promote the retention matrix + drill; keep C9 `IN_PROGRESS` at L3. Next: PostgreSQL backup path or
domain 03 Ingestion Envelope.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Data classification / retention matrix | design | `DATA_CLASSIFICATION_RETENTION_MATRIX.md` | `PROPOSED` |
| Backup/restore drill test | test | `server/persistence/backup-restore.test.ts` | final |
| Result summary | result | `research/rd/experiments/RD-02-001-retention-backup/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C9
- **Paper section:** 3.1 / 6.1
- **Contribution:** system contract + recovery evidence
- **Evidence level:** L3
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** persistence is not credible if backup/restore loses identity,
  provenance, relations, or history.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** prove the minimum backup → loss → restore loop preserves the model.
2. **Scope:** PGlite directory + synthetic raw/concept/relation/events.
3. **Interacts with:** `scripts/db-backup.mjs`, `scripts/db-restore.mjs`,
   `server/persistence/backup-restore.test.ts`, `DATA_CLASSIFICATION_RETENTION_MATRIX.md`.
4. **Does not own:** PostgreSQL backup, concurrent-write consistency, asset copies, cross-version
   migration, global retention policy.
5. **User flow:** create data → back up → lose live dir → restore → reopen and verify.
6. **Minimum implementation:** one matrix + one drill test.
7. **Test method:** command above; expected 1 test pass.

## 15. Links

- Domain map: `docs/rd-map/01-information-foundation.md` §02
- Previous: `RD-01-003`
- Matrix: `DATA_CLASSIFICATION_RETENTION_MATRIX.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C9)