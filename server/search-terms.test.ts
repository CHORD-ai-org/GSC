import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { users } from './persistence/schema.ts';
import { createItem } from './repo/items.ts';
import { searchAll, searchTerms } from './repo/search.ts';

const U = 'usr_search_terms';

async function fresh() {
  const h = createDatabase();
  await h.exec(migrationSql());
  await h.db.insert(users).values({ id: U, name: 'S', created_at: new Date() });
  return h;
}

describe('L2 — query splitting', () => {
  it('keeps CJK runs and strips question words', () => {
    expect(searchTerms('GSC是什么')).toEqual(['gsc']);
    expect(searchTerms('我之前是不是说过一个关于床垫的想法')).toEqual(['床垫']);
    expect(searchTerms('智能床垫')).toEqual(['智能床垫']);
    expect(searchTerms('睡眠 数据')).toEqual(['睡眠', '数据']);
  });

  it('falls back to the literal query when every term is a stopword', () => {
    expect(searchTerms('是什么')).toEqual(['是什么']);
  });

  it('ignores empty and punctuation-only queries', () => {
    expect(searchTerms('   ')).toEqual([]);
    expect(searchTerms('，。！')).toEqual([]);
  });
});

describe('L2 — multi-term search', () => {
  it('answers "GSC是什么" once a document mentions GSC', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: 'GSC 项目自述', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'GSC 是 Give Information a Persistent Identity 的缩写。' },
    }, undefined, U);
    const hits = await searchAll(h.db, 'GSC是什么');
    expect(hits).toHaveLength(1);
    expect(hits[0].title).toBe('GSC 项目自述');
    expect(hits[0].snippet.toLowerCase()).toContain('gsc');
  });

  it('answers a spoken sentence that the literal match would miss', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: '智能床垫项目的核心判断', domain: 'knowledge', origin: 'user',
      fields: { content_text: '关键不是传感器精度，而是夜间无感干预。' },
    }, undefined, U);
    const spoken = await searchAll(h.db, '我之前是不是说过一个关于床垫的想法');
    expect(spoken.map((x) => x.title)).toContain('智能床垫项目的核心判断');
  });

  it('ranks documents matching more terms first', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: '只提到床垫', domain: 'knowledge', origin: 'user',
      fields: { content_text: '这里只说床垫。' },
    }, undefined, U);
    await createItem(h.db, {
      type: 'raw.document', title: '床垫 与 干预 都提到', domain: 'knowledge', origin: 'user',
      fields: { content_text: '床垫的夜间干预方案。' },
    }, undefined, U);
    const hits = await searchAll(h.db, '床垫 干预');
    expect(hits[0].title).toBe('床垫 与 干预 都提到');
  });

  it('snippet opens on the body, not on id/source_label metadata', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: 'GSC 是什么（README 定义）', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'GSC 是 Global Shared Context，把碎片信息变成有持久身份的上下文。' },
    }, undefined, U);
    const hits = await searchAll(h.db, 'GSC是什么');
    expect(hits).toHaveLength(1);
    /* A hit on the id or source_label must not put metadata in the snippet. */
    expect(hits[0].snippet).not.toMatch(/raw_[0-9a-f]{4}/);
    expect(hits[0].snippet).not.toMatch(/sync:agent:/);
    expect(hits[0].snippet).toMatch(/Global Shared Context|持久身份|碎片信息/);
  });

  it('single-word queries behave as before', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: '传感器精度', domain: 'knowledge', origin: 'user',
      fields: { content_text: '传感器数据。' },
    }, undefined, U);
    const hits = await searchAll(h.db, '传感器');
    expect(hits).toHaveLength(1);
  });

  it('returns nothing for an unrelated query', async () => {
    const h = await fresh();
    await createItem(h.db, {
      type: 'raw.document', title: '床垫', domain: 'knowledge', origin: 'user',
      fields: { content_text: '床垫正文' },
    }, undefined, U);
    expect(await searchAll(h.db, '完全不相关的话题xyz')).toHaveLength(0);
  });
});
