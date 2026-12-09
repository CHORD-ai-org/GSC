/**
 * G2 (D-162 P0) acceptance seed — self-contained, in-memory, no network.
 * Proves the capture cycle: scan → new item; rescan → zero; edit → update
 * proposal (not a duplicate item). Run: `node scripts/g2-seed.mjs`.
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { readConfig } from '../server/config.ts';
import { createSchedule } from '../server/repo/schedules.ts';
import { listItems } from '../server/repo/items.ts';
import { listProposals } from '../server/repo/proposals.ts';
import { runScheduleNow } from '../server/intel/scheduler.ts';

const h = createDatabase();
await h.exec(migrationSql());
const config = readConfig({ ...process.env, PGLITE_DIR: './.data/_g2seed' });

const dir = mkdtempSync(path.join(tmpdir(), 'g2-seed-'));
const watch = path.join(dir, 'watch');
mkdirSync(watch, { recursive: true });
const file = path.join(watch, 'note.md');
writeFileSync(file, '# Note\n\nversion one', 'utf-8');

const sched = await createSchedule(h.db, { name: 'seed', kind: 'folder', root_path: watch, interval_min: 1 }, 'usr_local');

await runScheduleNow(h.db, config, sched.id);
const firstRun = (await listItems(h.db)).length;
await runScheduleNow(h.db, config, sched.id);
const rescan = (await listItems(h.db)).length;

writeFileSync(file, '# Note\n\nversion two — revised', 'utf-8');
await runScheduleNow(h.db, config, sched.id);
const afterEdit = (await listItems(h.db)).length;
const updates = (await listProposals(h.db, 'pending')).filter((p) => p.kind === 'source_update').length;

const ok = firstRun === 1 && rescan === 1 && afterEdit === 1 && updates === 1;
process.stdout.write(JSON.stringify({ first_run_items: firstRun, rescan_items: rescan, after_edit_items: afterEdit, update_proposals: updates, ok }) + '\n');
await h.close?.();
rmSync(dir, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
