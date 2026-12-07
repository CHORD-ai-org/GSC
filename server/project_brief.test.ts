import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createItem, getItem, listItems } from './repo/items.ts';
import { addClusterMember, createCluster, getCluster } from './repo/clusters.ts';
import { createProposal, resolveProposalApplying } from './repo/proposals.ts';
import { listRelationsForItems } from './repo/relations.ts';

/**
 * G10 M3：project_brief 提案被接受后，必须真的长出 3 条能力问题、带上来源边，
 * 并把「一句话目标 + 不做什么」写到定义卡（锚点条目）上。
 */
describe('project brief → competency questions (G10 M3)', () => {
  it('materializes three questions with source edges and writes the definition card', async () => {
    const h = createDatabase();
    await h.exec(migrationSql());

    const doc = await createItem(h.db, {
      type: 'raw.document', title: '访谈记录', domain: 'knowledge', origin: 'user',
      fields: { content_text: '用户说价格太高，但说不清高在哪' },
    });
    const cluster = await createCluster(h.db, { title: 'Novbee 项目', description: '' });
    await addClusterMember(h.db, cluster.id, doc.id);

    const payload = {
      cluster_id: cluster.id,
      summary: '把访谈变成可执行的取舍',
      boundaries: ['不做排期与人力'],
      generated_by: 'llm',
      questions: [
        { question: '为什么用户觉得贵？', axis: 'trajectory', done_looks_like: '能说出三个具体原因', source_ids: [doc.id] },
        { question: '谁最在意价格？', axis: 'info', done_looks_like: '能指出一类人群', source_ids: [doc.id] },
        { question: '下一步砍掉什么？', axis: 'position', done_looks_like: '能写出一个取舍', source_ids: [] },
      ],
    };
    const proposal = await createProposal(h.db, {
      kind: 'project_brief',
      target_id: doc.id,
      proposed_value: JSON.stringify(payload),
      rationale: 'test',
      source: 'agent',
    });

    const resolved = await resolveProposalApplying(h.db, proposal.id, 'accepted');
    expect(resolved?.status).toBe('accepted');

    const all = await listItems(h.db);
    const byId = new Map(all.map((item) => [item.id, item]));
    const detail = await getCluster(h.db, cluster.id);
    const cqIds = (detail?.member_ids ?? []).filter(
      (id) => byId.get(id)?.type === 'object.competency_question',
    );
    expect(cqIds).toHaveLength(3);

    const rels = await listRelationsForItems(h.db, cqIds);
    expect(rels.filter((r) => r.kind === 'derived_from')).toHaveLength(2);

    // The original raw interview is never rewritten; the generated definition is a concept.
    const source = await getItem(h.db, doc.id);
    expect(source?.fields.content_text).toBe('用户说价格太高，但说不清高在哪');
    const definition = all.find(
      (item) => item.source_label === `project_def:${cluster.id}`
        || item.source_label === `project_def_generated:${cluster.id}`,
    );
    expect(definition?.type).toBe('object.concept');
    expect(definition?.fields.definition).toContain('把访谈变成可执行的取舍');
    expect(definition?.fields.definition).toContain('不做：不做排期与人力');
  });

  it('rejects the proposal without creating anything', async () => {
    const h = createDatabase();
    await h.exec(migrationSql());
    const doc = await createItem(h.db, {
      type: 'raw.document', title: '材料', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'x' },
    });
    const cluster = await createCluster(h.db, { title: '项目', description: '' });
    await addClusterMember(h.db, cluster.id, doc.id);

    const proposal = await createProposal(h.db, {
      kind: 'project_brief',
      target_id: doc.id,
      proposed_value: JSON.stringify({
        cluster_id: cluster.id, summary: 's', boundaries: [], generated_by: 'template',
        questions: [{ question: '问什么？', axis: 'info', done_looks_like: '', source_ids: [] }],
      }),
      source: 'agent',
    });
    await resolveProposalApplying(h.db, proposal.id, 'rejected');

    const detail = await getCluster(h.db, cluster.id);
    expect(detail?.member_ids).toEqual([doc.id]);
  });
});
