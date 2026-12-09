/**
 * D-163 P3：G2 采集闭环基准（D11）。内存、无网络、无 key（LLM 腿降级为规则兜底）：
 * 批量幂等 → 重排稳定 → 变更→更新提案 → folder 改文件→更新 → provenance/字段归一 →
 * schedule↔source 绑定 → 归块规则兜底。
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { readConfig } from '../server/config.ts';
import { ingestBatch } from '../server/intel/batch.ts';
import { listProposals } from '../server/repo/proposals.ts';
import { createSchedule } from '../server/repo/schedules.ts';
import { listItems } from '../server/repo/items.ts';
import { runScheduleNow } from '../server/intel/scheduler.ts';
import { assignByRules } from '../server/agent/organizer.ts';
import { listSourceRuns } from '../server/repo/source-runs.ts';

export async function runCaptureBench(): Promise<{ score: number; detail: string; checks: { id: string; ok: boolean }[] }> {
  const checks: { id: string; ok: boolean }[] = [];
  const cfg = readConfig({ ...process.env, PGLITE_DIR: './.data/_bench_capture' });
  const h = createDatabase();
  await h.exec(migrationSql());
  const dir = mkdtempSync(path.join(tmpdir(), 'bench-cap-'));
  try {
    const group = { client: 'codex' as const, project: 'proj', session_id: 'th-1' };
    const a = { title: 'alpha', content_text: 'first body about the capture loop', url: 'https://a.example', author: 'me', captured_at: '2026-12-09T00:00:00Z' };
    const b = { title: 'beta', content_text: 'second body about block assignment' };

    const r1 = await ingestBatch(h.db, cfg, { group, docs: [a, b] }, 'usr_local');
    checks.push({ id: 'batch-import', ok: r1.imported === 2 && r1.updated === 0 });

    const r2 = await ingestBatch(h.db, cfg, { group, docs: [a, b] }, 'usr_local');
    checks.push({ id: 'idempotent', ok: r2.imported === 0 && r2.skipped === 2 });

    const r3 = await ingestBatch(h.db, cfg, { group, docs: [b, a] }, 'usr_local');
    checks.push({ id: 'reorder-stable', ok: r3.imported === 0 && r3.skipped === 2 });

    // change → update proposal, not a duplicate item
    const changed = { ...a, content_text: 'first body REVISED about the capture loop' };
    const r4 = await ingestBatch(h.db, cfg, { group, docs: [changed] }, 'usr_local');
    const upd = (await listProposals(h.db, 'pending')).filter((p) => p.kind === 'source_update');
    checks.push({ id: 'change-to-update', ok: r4.updated === 1 && r4.imported === 0 && upd.length === 1 });

    // provenance not doubled + normalized fields persisted
    const items = await listItems(h.db);
    const noDoublePrefix = items.every((i) => !i.source_label.includes('sync:agent:agent:'));
    const anchor = items.find((i) => String((i.fields as Record<string, unknown>).content_text ?? '').includes('first body'));
    const fieldsOk = Boolean(anchor
      && String((anchor.fields as Record<string, unknown>).locator ?? '').startsWith('https://a.example')
      && String((anchor.fields as Record<string, unknown>).captured_at ?? '') === '2026-12-09T00:00:00Z');
    checks.push({ id: 'provenance-normalized', ok: noDoublePrefix && fieldsOk });

    // folder: edit → update proposal, no duplicate item
    const watch = path.join(dir, 'watch');
    mkdirSync(watch, { recursive: true });
    const file = path.join(watch, 'note.md');
    writeFileSync(file, '# Note\n\nv1', 'utf-8');
    const sched = await createSchedule(h.db, { name: 'watch', kind: 'folder', root_path: watch, interval_min: 1 }, 'usr_local');
    const before = (await listItems(h.db)).length;
    await runScheduleNow(h.db, cfg, sched.id);
    writeFileSync(file, '# Note\n\nv2 revised', 'utf-8');
    await runScheduleNow(h.db, cfg, sched.id);
    const after = (await listItems(h.db)).length;
    const folderUpdates = (await listProposals(h.db, 'pending')).filter((p) => p.kind === 'source_update').length;
    checks.push({ id: 'folder-edit-to-update', ok: after === before + 1 && folderUpdates === 2 });

    // schedule ↔ source binding round-trips
    const srcSched = await createSchedule(h.db, { name: 'src', kind: 'source', source_id: 'src_demo', interval_min: 5 }, 'usr_local');
    checks.push({ id: 'schedule-binds-source', ok: srcSched.source_id === 'src_demo' && srcSched.kind === 'source' });

    // organizer rule fallback (no LLM): keyword overlap assigns
    const rules = assignByRules([{ id: 'i1', title: '插件开发日志', content: '今天推进插件开发的采集闭环' }], ['插件开发', '实验记录']);
    checks.push({ id: 'block-rule-fallback', ok: rules.length === 1 && rules[0].cluster_name === '插件开发' });

    // near-duplicate → dedupe proposal
    const dupBody = 'quarterly capture loop decision rationale text for dedupe';
    const rDup = await ingestBatch(h.db, cfg, {
      group: { client: 'codex', project: 'dup-proj', session_id: 'th-dup' },
      docs: [{ title: 'note', content_text: dupBody }, { title: 'note', content_text: dupBody }],
    }, 'usr_local');
    const dedupe = (await listProposals(h.db, 'pending')).filter((p) => p.kind === 'dedupe');
    checks.push({ id: 'dedupe-proposal', ok: rDup.imported === 2 && dedupe.length === 1 });

    // per-run history recorded (health is real history, not a guess)
    const runs = await listSourceRuns(h.db, rDup.source_id, 10);
    checks.push({ id: 'run-history', ok: runs.length === 1 && runs[0].imported === 2 && runs[0].trigger === 'push' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
    await h.close?.();
  }
  const pass = checks.filter((x) => x.ok).length;
  return { score: +(pass / checks.length * 100).toFixed(1), detail: `${pass}/${checks.length} 采集闭环检查通过`, checks };
}
