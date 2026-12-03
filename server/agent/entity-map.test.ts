import { describe, expect, it } from 'vitest';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createItem } from '../repo/items.ts';
import { addClusterMember, createCluster, getCluster } from '../repo/clusters.ts';
import { createProposal, resolveProposalApplying } from '../repo/proposals.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import { sanitizeEntityMap, detectCqConflicts } from './entities.ts';
import { readConfig } from '../config.ts';

/**
 * G10 M4：实体地图必须落成真条目（object.concept / object.decision）+ 来源边 + 关系，
 * 而不是打标签；来源与关系两端都要能验证，验证不过就丢。
 */
describe('entity map (G10 M4)', () => {
  it('drops entities without valid sources and relations pointing outside the map', () => {
    const allowed = new Set(['raw_1', 'raw_2']);
    const payload = sanitizeEntityMap(
      {
        entities: [
          { kind: 'concept', name: '五类信息状态', definition: '五种状态需可区分', source_ids: ['raw_1', 'raw_ghost'] },
          { kind: 'decision', name: '物理表示留 Phase 03', definition: 'MVP 不定物理表示', source_ids: ['raw_2'] },
          { kind: '', name: '', definition: '', source_ids: [] },
        ],
        relations: [
          { kind: 'supports', from: '五类信息状态', to: '物理表示留 Phase 03' },
          { kind: 'supports', from: '五类信息状态', to: '不存在的实体' },
        ],
      },
      'clu_x',
      allowed,
      'llm',
    );
    expect(payload).not.toBeNull();
    expect(payload!.entities).toHaveLength(2);
    expect(payload!.entities[0].source_ids).toEqual(['raw_1']);
    expect(payload!.relations).toHaveLength(1);
  });

  it('materializes entities into object items with source and relation edges', async () => {
    const h = createDatabase();
    await h.exec(migrationSql());
    const doc = await createItem(h.db, {
      type: 'raw.document', title: '溯源模型', domain: 'knowledge', origin: 'import',
      source_label: 'PROVENANCE_MODEL', fields: { content_text: '五类信息状态必须可区分。' },
    });
    const cluster = await createCluster(h.db, { title: '实体验收', description: '' });
    await addClusterMember(h.db, cluster.id, doc.id);

    const proposal = await createProposal(h.db, {
      kind: 'entity_map',
      target_id: doc.id,
      proposed_value: JSON.stringify({
        cluster_id: cluster.id,
        generated_by: 'llm',
        entities: [
          { kind: 'concept', name: '五类信息状态', definition: '五种状态需可区分', source_ids: [doc.id] },
          { kind: 'system', name: 'GSC', definition: '本地信息工作台', source_ids: [doc.id] },
          { kind: 'decision', name: '物理表示留 Phase 03', definition: 'MVP 不定物理表示', source_ids: [doc.id] },
        ],
        relations: [{ kind: 'supports', from: '五类信息状态', to: '物理表示留 Phase 03' }],
      }),
      source: 'agent',
    });

    const resolved = await resolveProposalApplying(h.db, proposal.id, 'accepted');
    expect(resolved?.status).toBe('accepted');

    const detail = await getCluster(h.db, cluster.id);
    const created = (detail?.member_ids ?? []).filter((id) => id !== doc.id);
    expect(created).toHaveLength(3);

    const rels = await listRelationsForItems(h.db, created);
    const derived = rels.filter((r) => r.kind === 'derived_from');
    expect(derived).toHaveLength(3); // 每个实体一条来源边
    expect(rels.filter((r) => r.kind === 'supports')).toHaveLength(1);
  });

  it('refuses to guess conflicts without an LLM key', async () => {
    const h = createDatabase();
    await h.exec(migrationSql());
    const cluster = await createCluster(h.db, { title: '冲突验收', description: '' });
    const cq = await createItem(h.db, {
      type: 'object.competency_question', title: '先做哪一档？', domain: 'knowledge', origin: 'user',
      fields: { question: '先做哪一档？' },
    });
    await addClusterMember(h.db, cluster.id, cq.id);

    const config = readConfig({ PGLITE_DIR: './.data/x' }); // 无 key
    const res = await detectCqConflicts(config, h.db, cluster.id);
    expect(res.reason).toBe('no_llm_key');
    expect(res.created).toBe(0);
  });
});
