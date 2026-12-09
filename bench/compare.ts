/**
 * V3.4 基线对比器（Step 15）：逐维 delta + 回归红标（任一维下降即红，除非在容差内）。
 * 用法：node --experimental-transform-types bench/compare.ts <old.json> <new.json> [--tolerance 0]
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Scorecard } from './types.ts';

export type CompareResult = { ok: boolean; regressions: string[]; lines: string[] };

export function compareScorecards(oldC: Scorecard, newC: Scorecard, tolerance = 0): CompareResult {
  const lines: string[] = [`baseline: ${oldC.tier} · ${oldC.generatedAt}`, `current:  ${newC.tier} · ${newC.generatedAt}`];
  const regressions: string[] = [];
  if (oldC.total !== null && newC.total !== null) {
    const dt = +(newC.total - oldC.total).toFixed(2);
    lines.push(`total: ${oldC.total} -> ${newC.total} (Δ ${dt >= 0 ? '+' : ''}${dt})`);
    if (dt < -tolerance) regressions.push(`total ${dt}`);
  }
  for (const d of newC.dims) {
    const before = oldC.dims.find((x) => x.id === d.id);
    if (!before || before.score === null || d.score === null) continue;
    const delta = +(d.score - before.score).toFixed(2);
    lines.push(`${d.id} ${d.label}: ${before.score} -> ${d.score} (Δ ${delta >= 0 ? '+' : ''}${delta})`);
    if (delta < -tolerance) regressions.push(`${d.id} ${delta}`);
  }
  return { ok: regressions.length === 0, regressions, lines };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const files = args.filter((a) => !a.startsWith('--'));
  const tolIdx = args.indexOf('--tolerance');
  const tolerance = tolIdx >= 0 ? Number(args[tolIdx + 1]) || 0 : 0;
  if (files.length < 2) {
    process.stderr.write('usage: bench/compare.ts <old.json> <new.json> [--tolerance n]\n');
    process.exit(2);
  }
  const oldC = JSON.parse(readFileSync(files[0], 'utf8')) as Scorecard;
  const newC = JSON.parse(readFileSync(files[1], 'utf8')) as Scorecard;
  const r = compareScorecards(oldC, newC, tolerance);
  process.stdout.write(`${r.lines.join('\n')}\n\n`);
  process.stdout.write(r.ok ? 'PASS — no regression\n' : `REGRESSION — ${r.regressions.join(', ')}\n`);
  process.exit(r.ok ? 0 : 1);
}
