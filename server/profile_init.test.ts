import { describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from './persistence/client.ts';
import type { DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createUser } from './repo/users.ts';
import { createItem, listItemsByOwner } from './repo/items.ts';
import { createTagDefinition, listMetaGroups } from './repo/tags.ts';
import { listProposals, resolveProposalApplying } from './repo/proposals.ts';
import { listProfileFacts, listProfileRejections, addProfileFact } from './repo/profile.ts';
import { buildInitialProfile, ensureProfileAnchor, collectProfileWindows, DEFAULT_COMPANION, mergeProfileCandidates, statementSimilarity, profileDrift } from './agent/profile-init.ts';
import { profileFreshness, type ProfileFactDTO } from './repo/profile.ts';

async function fresh(): Promise<{ handle: DatabaseHandle; dir: string }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-pinit-'));
  const handle = createDatabase();
  await handle.exec(migrationSql());
  return { handle, dir };
}

const config = (() => {
  const { readConfig } = require('./config.ts') as typeof import('./config.ts');
  return readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'k' });
})();

function chat(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200, headers: { 'content-type': 'application/json' },
  });
}
function factsFetch(facts: unknown[]): typeof fetch {
  return (async () => chat(JSON.stringify({ facts }))) as unknown as typeof fetch;
}

describe('USER_PROFILE_INIT（U1 + D-156）：初始画像构建管线', () => {
  it('锚点幂等 + 伴灵名默认 Tau；窗口化输入（不再只见 200 字）', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      const a1 = await ensureProfileAnchor(handle.db, user.name);
      const a2 = await ensureProfileAnchor(handle.db, user.name);
      expect(a1).toBe(a2);
      const all = await listItemsByOwner(handle.db, 'usr_local');
      expect(all.find((i) => i.id === a1)?.source_label).toBe('user_profile');
      await buildInitialProfile(handle.db, undefined, { userId: user.id, userName: user.name, ownerId: 'usr_local' });
      const { getCompanionName } = await import('./repo/users.ts');
      expect(await getCompanionName(handle.db, user.id)).toBe(DEFAULT_COMPANION);

      const long = '段'.repeat(5000);
      const win = collectProfileWindows([{ id: 'i1', title: 'T', text: long }]);
      expect(win.length).toBeGreaterThanOrEqual(3); // 多窗，覆盖远超 200 字
      expect(win[0].text.length).toBeGreaterThan(200);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('401 降级：锚点仍建、提案 0、llm=skipped', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      await createItem(handle.db, { type: 'raw.document', title: '我', domain: 'user', origin: 'user', fields: { content_text: '偏好轻量工具链' } });
      const failFetch = (async () => { throw new Error('LLM HTTP 401'); }) as unknown as typeof fetch;
      const r = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: failFetch });
      expect(r.anchor_id).toBeTruthy();
      expect(r.llm).toBe('skipped');
      expect(r.proposals).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('特征级候选：维度+证据回指；接受后落 profile_facts（owner=usr_local）', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      const src = await createItem(handle.db, {
        type: 'raw.document', title: '工作方式', domain: 'user', origin: 'user',
        fields: { content_text: '我习惯先写决策文档再动手，喜欢直接给结论。' },
      });
      // 他人材料（owner 不同）不进取材范围
      const other = await createUser(handle.db, 'Other');
      await createItem(handle.db, { type: 'raw.document', title: '别人的', domain: 'user', origin: 'user', fields: { content_text: '这是另一个用户的内容' } }, undefined, other.id);
      const okFetch = factsFetch([
        { dimension: 'work', statement: '先写决策文档再动手', confidence: 'high', item: src.id, quote: '习惯先写决策文档再动手', why: '明确表述' },
      ]);
      const r = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: okFetch });
      expect(r.llm).toBe('ok');
      expect(r.scanned_items).toBe(1); // 只认 owner 的材料（含锚点？锚点被排除 → 1 条自己的）
      expect(r.proposals).toBe(1);

      const props = await listProposals(handle.db, 'pending');
      const p = props.find((x) => x.kind === 'meta_tag')!;
      const payload = JSON.parse(p.rationale ?? '{}') as { profile?: { dimension?: string; evidence?: { quote?: string } } };
      expect(payload.profile?.dimension).toBe('work');
      expect(payload.profile?.evidence?.quote).toContain('决策文档');

      await resolveProposalApplying(handle.db, p.id, 'accepted');
      const facts = await listProfileFacts(handle.db, 'usr_local');
      expect(facts).toHaveLength(1);
      expect(facts[0].statement).toBe('先写决策文档再动手');
      expect(facts[0].evidence_quote).toContain('决策文档');

      // 重跑：已接受的事实不再重复提
      const again = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: okFetch });
      expect(again.proposals).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('拒绝记忆：reject 后重跑不再提同一句', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      const src = await createItem(handle.db, { type: 'raw.document', title: '偏好', domain: 'user', origin: 'user', fields: { content_text: '讨厌冗长会议。' } });
      const okFetch = factsFetch([{ dimension: 'boundary', statement: '讨厌冗长会议', confidence: 'medium', item: src.id, quote: '讨厌冗长会议', why: '原话' }]);
      await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: okFetch });
      const p = (await listProposals(handle.db, 'pending')).find((x) => x.kind === 'meta_tag')!;
      await resolveProposalApplying(handle.db, p.id, 'rejected');
      expect(await listProfileRejections(handle.db, 'usr_local')).toHaveLength(1);
      const again = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: okFetch });
      expect(again.proposals).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-159 多证据回指：同一特征来自两条材料 → 一条事实绑多条证据', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      const s1 = await createItem(handle.db, { type: 'raw.document', title: 'a', domain: 'user', origin: 'user', fields: { content_text: '我习惯先写决策文档再动手。' } });
      const s2 = await createItem(handle.db, { type: 'raw.document', title: 'b', domain: 'user', origin: 'user', fields: { content_text: '做事之前我会先写好决策文档。' } });
      const f = factsFetch([
        { dimension: 'work', statement: '先写决策文档再动手', confidence: 'high', item: s1.id, quote: '先写决策文档再动手', why: '' },
        { dimension: 'work', statement: '先写决策文档再动手', confidence: 'high', item: s2.id, quote: '先写好决策文档', why: '' },
      ]);
      const r = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: f });
      expect(r.proposals).toBe(1);
      const p = (await listProposals(handle.db, 'pending')).find((x) => x.kind === 'meta_tag')!;
      const payload = JSON.parse(p.rationale ?? '{}') as { profile?: { evidences?: unknown[] } };
      expect(payload.profile?.evidences?.length).toBe(2);
      await resolveProposalApplying(handle.db, p.id, 'accepted');
      const facts = await listProfileFacts(handle.db, 'usr_local');
      expect(facts).toHaveLength(1);
      expect(facts[0].evidence.length).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('P1.7 跨材料归并 + 每维上限；P3.11 新鲜度', () => {
    const mk = (dimension: string, statement: string, confidence = 'medium') => ({
      dimension: dimension as never, statement, confidence: confidence as never,
      evidence_item_id: 'i', quote: statement, why: '', evidences: [{ item_id: 'i', quote: statement }],
    });
    expect(statementSimilarity('先写决策文档再动手', '习惯先写决策文档再动手')).toBeGreaterThan(0.5);
    const { kept, merged, capped } = mergeProfileCandidates([
      mk('work', '先写决策文档再动手'),
      mk('work', '习惯先写决策文档再动手'),
      mk('work', '第三句完全不同的工作方式描述甲乙丙'),
      mk('work', '第四句又是另一种工作方式描述丁戊己'),
      mk('work', '第五句另一种工作方式描述庚辛壬'),
    ]);
    expect(merged).toBeGreaterThanOrEqual(1);
    expect(kept.filter((k) => k.dimension === 'work').length).toBeLessThanOrEqual(3);
    expect(capped).toBeGreaterThanOrEqual(1);

    const now = new Date('2026-12-09T00:00:00Z');
    expect(profileFreshness([], now).stale).toBe(true);
    const fact = {
      id: 'f1', owner_id: 'u', dimension: 'work', statement: 's', confidence: 'high', source: 'agent',
      evidence_item_id: 'i', evidence_quote: 'q', evidence: [{ item_id: 'i', quote: 'q' }],
      status: 'confirmed', superseded_by: null,
      created_at: '2026-12-01T00:00:00Z',
    } as ProfileFactDTO;
    expect(profileFreshness([fact], now).stale).toBe(false);
    const old = { ...fact, created_at: '2025-01-01T00:00:00Z' } as ProfileFactDTO;
    expect(profileFreshness([old], now).stale).toBe(true);
  });

  it('D-161 自动漂移检测（可选）：同维高相似+极性相反 → 更新提案；关闭时视为重复', async () => {
    const { handle, dir } = await fresh();
    try {
      const user = await createUser(handle.db, 'Ceaser');
      const src = await createItem(handle.db, { type: 'raw.document', title: '边界', domain: 'user', origin: 'user', fields: { content_text: '愿意参加冗长会议，不愿参加冗长会议。' } });
      // 纯函数：同维 + 高相似 + 极性相反 → 1 对；跨维不算
      expect(profileDrift([
        { dimension: 'boundary', statement: '愿意参加冗长会议' },
        { dimension: 'boundary', statement: '不愿参加冗长会议' },
        { dimension: 'work', statement: '不愿参加冗长会议' },
      ])).toHaveLength(1);

      await addProfileFact(handle.db, {
        owner_id: 'usr_local', dimension: 'boundary', statement: '愿意参加冗长会议', confidence: 'medium', source: 'agent',
        evidence_item_id: src.id, evidence_quote: '愿意参加冗长会议',
      });
      const f = factsFetch([{ dimension: 'boundary', statement: '不愿参加冗长会议', confidence: 'high', item: src.id, quote: '不愿参加冗长会议', why: '' }]);
      const r = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: f, drift: true });
      expect(r.drift).toBe(1);
      expect(r.proposals).toBe(1);
      const p = (await listProposals(handle.db, 'pending')).find((x) => x.kind === 'meta_tag')!;
      const payload = JSON.parse(p.rationale ?? '{}') as { profile?: { supersedes?: string } };
      expect(payload.profile?.supersedes).toBeTruthy();

      // 关闭 drift：同输入被当作重复，不再提
      await resolveProposalApplying(handle.db, p.id, 'rejected');
      const r2 = await buildInitialProfile(handle.db, config, { userId: user.id, userName: user.name, ownerId: 'usr_local', fetchImpl: f });
      expect(r2.drift).toBe(0);
      expect(r2.proposals).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('router：POST /api/profile/init → 201 + 报告；GET /api/profile 带覆盖度', async () => {
    const { handle, dir } = await fresh();
    try {
      const { createApiRouter } = await import('./router.ts');
      const cfg = (await import('./config.ts')).readConfig({ PGLITE_DIR: path.join(dir, 'p') });
      const apiRouter = (await import('./router.ts')).createApiRouter(cfg, handle.db);
      const call = async (method: string, url: string, body?: unknown) => {
        const res = { statusCode: 200, body: '', setHeader() {}, end(c?: string) { res.body = c ?? ''; } };
        const req = Readable.from([body === undefined ? '' : JSON.stringify(body)]) as unknown as IncomingMessage;
        req.method = method; req.url = url;
        await apiRouter(req as IncomingMessage, res as unknown as import('node:http').ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const init = await call('POST', '/api/profile/init', {});
      expect(init.status).toBe(201);
      expect(init.json.anchor_id).toBeTruthy();
      expect(init.json.companion).toBe('Tau');
      expect(typeof init.json.scanned_items).toBe('number');
      const prof = await call('GET', '/api/profile');
      expect(prof.status).toBe(200);
      expect(Array.isArray(prof.json.profile)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
