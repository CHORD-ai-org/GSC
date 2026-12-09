/**
 * D-156 P3：用户画像管线基准（D10）。mock 档脚本化 LLM：验证
 * 特征级候选 → 证据回指 → 接受落 fact → 重跑 0 重复 → 拒绝记忆 0 复发。
 */
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createUser } from '../server/repo/users.ts';
import { createItem } from '../server/repo/items.ts';
import { buildInitialProfile, mergeProfileCandidates, profileDrift } from '../server/agent/profile-init.ts';
import { listProposals, resolveProposalApplying } from '../server/repo/proposals.ts';
import { listProfileFacts, listProfileRejections, profileCoverage, profileFreshness, PROFILE_DIMENSIONS } from '../server/repo/profile.ts';
import { readConfig } from '../server/config.ts';

function scriptedFetch(facts: unknown[]): typeof fetch {
  return (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ facts }) } }] }), {
    status: 200, headers: { 'content-type': 'application/json' },
  })) as unknown as typeof fetch;
}

export async function runProfileBench(): Promise<{ score: number; detail: string; checks: { id: string; ok: boolean }[] }> {
  const checks: { id: string; ok: boolean }[] = [];
  const cfg = readConfig({ ...process.env, PGLITE_DIR: './.data/_bench_profile', GSC_LLM_API_KEY: 'bench-mock' });
  const h = createDatabase();
  await h.exec(migrationSql());
  try {
    const u = await createUser(h.db, 'Ceaser');
    const a = await createItem(h.db, { type: 'raw.document', title: '工作方式', domain: 'user', origin: 'user', fields: { content_text: '我习惯先写决策文档再动手，喜欢直接给结论。' } });
    const b = await createItem(h.db, { type: 'raw.document', title: '偏好', domain: 'user', origin: 'user', fields: { content_text: '讨厌冗长会议，周末不看工作消息。' } });
    const factsPayload = [
      { dimension: 'work', statement: '先写决策文档再动手', confidence: 'high', item: a.id, quote: '习惯先写决策文档再动手', why: '明确表述' },
      { dimension: 'boundary', statement: '讨厌冗长会议', confidence: 'medium', item: b.id, quote: '讨厌冗长会议', why: '原话' },
    ];
    const r1 = await buildInitialProfile(h.db, cfg, { userId: u.id, userName: u.name, ownerId: 'usr_local', fetchImpl: scriptedFetch(factsPayload) });
    checks.push({ id: 'windows', ok: r1.windows >= 2 && r1.chars >= 30 });
    checks.push({ id: 'trait-candidates', ok: r1.proposals >= 2 });

    const props = await listProposals(h.db, 'pending');
    const payloadOk = props.every((p) => {
      try {
        const j = JSON.parse(p.rationale ?? '{}') as { profile?: { dimension?: string; evidence?: { quote?: string } } };
        return Boolean(j.profile?.dimension && j.profile?.evidence?.quote);
      } catch { return false; }
    });
    checks.push({ id: 'evidence-attached', ok: props.length > 0 && payloadOk });

    for (const p of props) await resolveProposalApplying(h.db, p.id, 'accepted');
    const facts = await listProfileFacts(h.db, 'usr_local');
    checks.push({ id: 'facts-confirmed', ok: facts.length >= 2 && facts.every((f) => f.evidence_quote.length > 0) });

    const cov = profileCoverage(facts);
    checks.push({
      id: 'coverage-freshness',
      ok: cov.strong.length + cov.thin.length + cov.absent.length === PROFILE_DIMENSIONS.length
        && profileFreshness(facts).stale === false,
    });

    const merge = mergeProfileCandidates([
      { dimension: 'work', statement: '先写决策文档再动手', confidence: 'high', evidence_item_id: 'x', quote: 'q', why: '', evidences: [{ item_id: 'x', quote: 'q' }] },
      { dimension: 'work', statement: '习惯先写决策文档再动手', confidence: 'medium', evidence_item_id: 'y', quote: 'q2', why: '', evidences: [{ item_id: 'y', quote: 'q2' }] },
      { dimension: 'work', statement: '第三条另一种工作方式描述甲乙丙', confidence: 'low', evidence_item_id: 'x', quote: 'q', why: '', evidences: [{ item_id: 'x', quote: 'q' }] },
      { dimension: 'work', statement: '第四条另一种工作方式描述丁戊己', confidence: 'low', evidence_item_id: 'x', quote: 'q', why: '', evidences: [{ item_id: 'x', quote: 'q' }] },
      { dimension: 'work', statement: '第五条另一种工作方式描述庚辛壬', confidence: 'low', evidence_item_id: 'x', quote: 'q', why: '', evidences: [{ item_id: 'x', quote: 'q' }] },
    ]);
    checks.push({
      id: 'merge-and-cap',
      ok: merge.merged >= 1 && merge.kept.filter((k) => k.dimension === 'work').length <= 3 && merge.capped >= 1
        && merge.kept.find((k) => k.statement === '先写决策文档再动手')!.evidences.length >= 2,
    });

    checks.push({
      id: 'drift-detect',
      ok: profileDrift([
        { dimension: 'boundary', statement: '愿意参加冗长会议' },
        { dimension: 'boundary', statement: '不愿参加冗长会议' },
      ]).length === 1,
    });

    const r2 = await buildInitialProfile(h.db, cfg, { userId: u.id, userName: u.name, ownerId: 'usr_local', fetchImpl: scriptedFetch(factsPayload) });
    checks.push({ id: 'dedupe-on-rerun', ok: r2.proposals === 0 });

    // 拒绝记忆：新候选被拒 → 重跑不再提
    const c = scriptedFetch([{ dimension: 'domain', statement: '关注教育公平', confidence: 'low', item: a.id, quote: '先写决策文档', why: '推' }]);
    await buildInitialProfile(h.db, cfg, { userId: u.id, userName: u.name, ownerId: 'usr_local', fetchImpl: c });
    const pending = (await listProposals(h.db, 'pending'))[0];
    if (pending) await resolveProposalApplying(h.db, pending.id, 'rejected');
    const rejected = await listProfileRejections(h.db, 'usr_local');
    const r3 = await buildInitialProfile(h.db, cfg, { userId: u.id, userName: u.name, ownerId: 'usr_local', fetchImpl: c });
    checks.push({ id: 'rejection-memory', ok: rejected.length >= 1 && r3.proposals === 0 });
  } finally {
    await h.close?.();
  }
  const pass = checks.filter((x) => x.ok).length;
  return { score: +(pass / checks.length * 100).toFixed(1), detail: `${pass}/${checks.length} 画像管线检查通过`, checks };
}
