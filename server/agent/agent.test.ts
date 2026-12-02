import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createItem, getItem, listItems } from '../repo/items.ts';
import { createProposal, listProposals, resolveProposalApplying, checkProposalPending, resolveProposal } from '../repo/proposals.ts';
import { extractJson } from './llm.ts';
import { planComparisons, runDetection, similarity } from './detector.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
});

async function addDoc(title: string, content_text: string, source_label = 'src') {
  return createItem(handle.db, {
    type: 'raw.document',
    title,
    domain: 'knowledge',
    origin: 'user',
    source_label,
    fields: { content_text },
  });
}

describe('detector', () => {
  it('flags near-duplicate chunks (100% hit on constructed pairs)', async () => {
    const text = 'Semantic identity is a first-class product concept for every chunk of information in the space.';
    await addDoc('Original', text);
    await addDoc('Duplicate', text);
    await addDoc('Unrelated', 'Totally different content about cooking pasta with tomato sauce and basil.');

    const report = await runDetection(handle.db);
    expect(report.dedupe).toBe(1);

    const dedupe = (await listProposals(handle.db)).filter((p) => p.kind === 'dedupe');
    expect(dedupe).toHaveLength(1);
    expect(dedupe[0].rationale).toContain('similarity');
  });

  it('marks provenance gaps and skips already-pending duplicates', async () => {
    await addDoc('No source', 'content without any provenance label attached to it at all', '');
    const first = await runDetection(handle.db);
    expect(first.metadata).toBe(1);
    const second = await runDetection(handle.db);
    expect(second.metadata).toBe(0); // pending proposal dedupe
    expect(second.dedupe).toBe(0);
  });

  it('computes similarity over word sets', () => {
    expect(similarity('alpha beta gamma', 'alpha beta gamma')).toBe(1);
    expect(similarity('alpha beta', 'gamma delta')).toBe(0);
  });

  it('scores Chinese content through bigram overlap (not whole-clause tokens)', () => {
    /* Regression: 中文没有空格，旧 tokenizer 把整句当成一个 token，
       任意两篇中文文档相似度恒为 0，association 维对中文用户永久失效。 */
    const related = similarity('用户画像需要覆盖度与新鲜度的边界', '画像的覆盖度边界决定新鲜度');
    expect(related).toBeGreaterThan(0);
    const unrelated = similarity('今天天气不错适合出门散步', '数据库迁移需要先备份再回滚');
    expect(unrelated).toBeLessThan(related);
  });
});

describe('extractJson', () => {
  it('parses fenced and bare JSON replies', () => {
    expect(extractJson('```json\n[{"a":1}]\n```')).toEqual([{ a: 1 }]);
    expect(extractJson('{"b":2}')).toEqual({ b: 2 });
  });
});

describe('proposal acceptance semantics (D-054)', () => {
  it('accepting semantic_name updates the title and records history', async () => {
    const item = await addDoc('Old name', 'body text');
    const proposal = await createProposal(handle.db, {
      kind: 'semantic_name',
      target_id: item.id,
      proposed_value: 'New semantic name',
      source: 'agent',
    });
    await resolveProposalApplying(handle.db, proposal.id, 'accepted');
    const updated = await getItem(handle.db, item.id);
    expect(updated?.title).toBe('New semantic name');
    const still = await listItems(handle.db);
    expect(still).toHaveLength(1);
  });

  it('terminal proposals cannot be re-resolved (state machine)', async () => {
    const item = await addDoc('State machine', 'body');
    const proposal = await createProposal(handle.db, {
      kind: 'semantic_name', target_id: item.id,
      proposed_value: 'Applied once', source: 'agent',
    });
    expect(await checkProposalPending(handle.db, proposal.id)).toBe('ok');
    await resolveProposalApplying(handle.db, proposal.id, 'accepted');
    expect(await checkProposalPending(handle.db, proposal.id)).toBe('conflict');
    // conditional update refuses a second resolve
    expect(await resolveProposal(handle.db, proposal.id, 'rejected')).toBeUndefined();
    expect((await listProposals(handle.db)).find((p) => p.id === proposal.id)?.status).toBe('accepted');
  });

  it('rejecting leaves data untouched', async () => {
    const item = await addDoc('Keep me', 'body');
    const proposal = await createProposal(handle.db, {
      kind: 'semantic_name',
      target_id: item.id,
      proposed_value: 'Nope',
      source: 'detector',
    });
    await resolveProposalApplying(handle.db, proposal.id, 'rejected');
    expect((await getItem(handle.db, item.id))?.title).toBe('Keep me');
  });
});

describe('detector candidate gate (O5-2)', () => {
  it('enumerates only pairs sharing a non-ubiquitous token', () => {
    const sets = new Map<string, Set<string>>();
    // three unrelated items + one duplicate pair
    sets.set('a', new Set(['alpha', 'bravo', 'charlie']));
    sets.set('b', new Set(['delta', 'echo', 'foxtrot']));
    sets.set('c', new Set(['golf', 'hotel', 'india']));
    sets.set('dup1', new Set(['alpha', 'bravo', 'charlie']));
    const pairs = planComparisons(sets);
    const keys = pairs.map(([x, y]) => [x, y].sort().join(':'));
    expect(keys).toContain('a:dup1'); // the real duplicate pair survives
    expect(keys.length).toBeLessThan(6); // full sweep would be 6 pairs
  });

  it('prunes pairs that share only ubiquitous tokens', () => {
    const sets = new Map<string, Set<string>>();
    // 4 items all sharing "common" (df=4 > cap=2) plus one private token each
    for (const id of ['a', 'b', 'c', 'd']) sets.set(id, new Set(['common', `private${id}`]));
    expect(planComparisons(sets)).toEqual([]); // nothing crosses the gate
  });
});
