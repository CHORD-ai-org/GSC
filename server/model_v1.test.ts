import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createItem } from './repo/items.ts';
import { createCluster, addClusterMember } from './repo/clusters.ts';
import { createContext, addContextMember } from './repo/contexts.ts';
import { createRelation, deleteRelation } from './repo/relations.ts';
import { listEventsForItems } from './repo/events.ts';
import { listMetaGroups, listTagGroupIds } from './repo/tags.ts';
import { relations } from './persistence/schema.ts';
import { buildClusterProjection, buildContextProjection } from './agent/projection.ts';

/**
 * G6 信息模型 v1（INFORMATION_MODEL_V1_PLAN）实证：
 *  - E5：cluster 与 context 的 four_asks + boundary JSON 结构一致（同构）；
 *  - §7：删除关联 append 一条 relation_removed 事件（删关联不再无痕）；
 *  - batch B：四轴锚点组（grp_axis）预置 4 个轴标签。
 */
async function fresh() {
  const h = createDatabase();
  await h.exec(migrationSql());
  return h;
}

describe('G6 information model v1', () => {
  it('E5: cluster and context project the SAME four_asks + boundary shape', async () => {
    const h = await fresh();
    try {
      const m1 = await createItem(h.db, { type: 'raw.document', title: '材料一', domain: 'knowledge', origin: 'user', fields: { content_text: '一' } });
      const m2 = await createItem(h.db, { type: 'raw.document', title: '材料二', domain: 'knowledge', origin: 'user', fields: { content_text: '二' } });
      const cluster = await createCluster(h.db, { title: '某项目', description: '一句话目标' });
      await addClusterMember(h.db, cluster.id, m1.id);
      await addClusterMember(h.db, cluster.id, m2.id);
      const ctx = await createContext(h.db, { title: '某上下文', subject: '主题', scope: '项目', purpose: '目的' });
      await addContextMember(h.db, ctx.id, m1.id);
      await addContextMember(h.db, ctx.id, m2.id);

      const cp = await buildClusterProjection(h.db, cluster.id);
      const xp = await buildContextProjection(h.db, ctx.id);
      expect(cp).toBeDefined();
      expect(xp).toBeDefined();
      // 四问与边界键完全一致（同构）
      expect(Object.keys(xp!.four_asks).sort()).toEqual(Object.keys(cp!.four_asks).sort());
      expect(Object.keys(xp!.boundary).sort()).toEqual(Object.keys(cp!.boundary).sort());
      expect(Object.keys(xp!.boundary.coverage).sort()).toEqual(Object.keys(cp!.boundary.coverage).sort());
      // vision 必带 inferred；position 只能 confirmed 或明确「无」
      expect(cp!.four_asks.vision.note).toBe('inferred');
      expect(xp!.four_asks.vision.note).toBe('inferred');
      expect(['confirmed_only', 'no_confirmed_tags']).toContain(cp!.four_asks.position.note);
      expect(['confirmed_only', 'no_confirmed_tags']).toContain(xp!.four_asks.position.note);
    } finally {
      await h.close?.();
    }
  });

  it('§7: deleting a relation appends a relation_removed event', async () => {
    const h = await fresh();
    try {
      const a = await createItem(h.db, { type: 'raw.document', title: 'A', domain: 'knowledge', origin: 'user', fields: { content_text: 'a' } });
      const b = await createItem(h.db, { type: 'raw.document', title: 'B', domain: 'knowledge', origin: 'user', fields: { content_text: 'b' } });
      const rel = await createRelation(h.db, { kind: 'related_to', from_id: a.id, to_id: b.id, note: '', created_by: 'user' });
      void rel;
      const rels = await h.db.select().from(relations);
      const rid = rels[0]?.id;
      await deleteRelation(h.db, String(rid));
      const events = await listEventsForItems(h.db, [a.id, b.id], { limit: 50 });
      expect(events.some((e) => e.action === 'relation_removed')).toBe(true);
    } finally {
      await h.close?.();
    }
  });

  it('batch B: the 四轴 anchor group is seeded with the four axis tags', async () => {
    const h = await fresh();
    try {
      const groups = await listMetaGroups(h.db);
      expect(groups.some((g) => g.key === '四轴')).toBe(true);
      const byTag = await listTagGroupIds(h.db);
      const axisGroup = groups.find((g) => g.key === '四轴')!;
      const axisTags = ['tag_axis_info', 'tag_axis_trajectory', 'tag_axis_vision', 'tag_axis_position'];
      for (const t of axisTags) expect(byTag.get(t) ?? []).toContain(axisGroup.id);
    } finally {
      await h.close?.();
    }
  });
});
