import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createItem, deleteItem } from './repo/items.ts';
import { createRelation, deleteRelation, listRelationsForItems } from './repo/relations.ts';

/**
 * G10 M2：「材料回答能力问题」用 answers 边表达，覆盖率就是「有没有这条边」。
 * 这里钉住三件事：边能建能删、覆盖率跟着边走、软删材料后边仍在（调用方必须自己过滤）。
 */
describe('competency question answers (G10 M2)', () => {
  async function seed() {
    const handle = createDatabase();
    await handle.exec(migrationSql());
    const mk = (title: string, type: 'object.competency_question' | 'raw.document', fields: Record<string, string>) =>
      createItem(handle.db, {
        type, title, domain: 'knowledge', origin: 'user', fields: fields as never,
      });
    const cq1 = await mk('为什么没拿到付费用户？', 'object.competency_question', { question: '为什么没拿到付费用户？', axis: 'trajectory' });
    const cq2 = await mk('否决了哪些方向？', 'object.competency_question', { question: '否决了哪些方向？', axis: 'position' });
    const docA = await mk('访谈记录 A', 'raw.document', { content_text: '用户说价格太高' });
    const docB = await mk('决策记录 B', 'raw.document', { content_text: '否决了硬件方案' });
    return { handle, cq1, cq2, docA, docB };
  }

  it('counts a question as answered only while an answers edge exists', async () => {
    const { handle, cq1, cq2, docA, docB } = await seed();

    const r1 = await createRelation(handle.db, { kind: 'answers', from_id: cq1.id, to_id: docA.id });
    const r2 = await createRelation(handle.db, { kind: 'answers', from_id: cq2.id, to_id: docB.id });
    expect(r1.ok && r2.ok).toBe(true);

    const all = await listRelationsForItems(handle.db, [cq1.id, cq2.id]);
    expect(all.filter((r) => r.kind === 'answers')).toHaveLength(2);

    if (r1.ok) await deleteRelation(handle.db, r1.relation.id);
    const after = await listRelationsForItems(handle.db, [cq1.id, cq2.id]);
    expect(after.filter((r) => r.kind === 'answers')).toHaveLength(1);
  });

  it('keeps the edge after the material is soft-deleted (callers must filter deleted items)', async () => {
    const { handle, cq1, docA } = await seed();
    const created = await createRelation(handle.db, { kind: 'answers', from_id: cq1.id, to_id: docA.id });
    expect(created.ok).toBe(true);

    await deleteItem(handle.db, docA.id);

    /* 软删为的是「还原不丢关系」，所以边还在——项目页算覆盖率时要用未删条目做白名单，
       否则删掉材料以后覆盖率不掉，等于自己骗自己（前端 liveLinks 就是这层过滤）。 */
    const edges = await listRelationsForItems(handle.db, [cq1.id]);
    expect(edges.filter((r) => r.kind === 'answers')).toHaveLength(1);
  });

  it('rejects the same answers edge twice', async () => {
    const { handle, cq1, docA } = await seed();
    const first = await createRelation(handle.db, { kind: 'answers', from_id: cq1.id, to_id: docA.id });
    const second = await createRelation(handle.db, { kind: 'answers', from_id: cq1.id, to_id: docA.id });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe('duplicate');
  });
});
