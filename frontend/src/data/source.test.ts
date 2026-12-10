import { afterEach, describe, expect, it, vi } from 'vitest';
import { localDataSource } from './local.ts';
import { remoteDataSource } from './remote.ts';
import type { ItemDTO, ProposalDTO, RelationDTO } from '../api/contracts.ts';

/* ── 本地数据源（种子） ─────────────────────────────────────────── */

describe('local data source', () => {
  it('serves the full seed set as domain objects', async () => {
    const items = await localDataSource.listItems();
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => typeof i.title === 'string')).toBe(true);
    expect((await localDataSource.listClusters()).length).toBeGreaterThan(0);
    expect((await localDataSource.listUsers()).length).toBeGreaterThan(0);
  });

  it('filters items by free-text query', async () => {
    const all = await localDataSource.listItems();
    const needle = all[0].title.slice(0, 2);
    const hits = await localDataSource.listItems({ q: needle });
    expect(hits.length).toBeGreaterThan(0);
    // 过滤是大小写无关的，命中范围含 title/summary/content/tags
    expect(
      hits.every((i) =>
        [i.title, i.summary, i.content, ...i.tags].join('\n').toLowerCase().includes(needle.toLowerCase()),
      ),
    ).toBe(true);
  });

  it('returns an item with its own events', async () => {
    const [first] = await localDataSource.listItems();
    const detail = await localDataSource.getItem(first.id);
    expect(detail.item.id).toBe(first.id);
    expect(detail.events.every((e) => e.itemId === first.id)).toBe(true);
  });

  it('filters proposals by status', async () => {
    const pending = await localDataSource.listProposals('pending');
    expect(pending.every((p) => p.status === 'pending')).toBe(true);
  });

  it('deep-clones seeds so callers cannot mutate them', async () => {
    const [first] = await localDataSource.listItems();
    first.title = '被改了';
    const [again] = await localDataSource.listItems();
    expect(again.title).not.toBe('被改了');
  });

  it('rejects unknown ids instead of returning a blank object', async () => {
    await expect(localDataSource.getItem('nope')).rejects.toThrow('item not found');
    await expect(localDataSource.getCluster('nope')).rejects.toThrow('cluster not found');
  });
});

/* ── 远端数据源（stub fetch，验证映射与请求形状） ───────────────── */

const ITEM: ItemDTO = {
  id: 'item_1',
  type: 'object.competency_question',
  title: '贵在哪一层？',
  domain: 'knowledge',
  origin: 'user',
  source_label: '访谈',
  status: 'active',
  version: 3,
  created_at: '2026-11-30T00:00:00.000Z',
  updated_at: '2026-11-30T01:00:00.000Z',
  fields: { question: '贵在哪一层？', axis: '立场', content_text: '区分三层价值' },
};

const REL_SUPPORT: RelationDTO = {
  id: 'rel_1', kind: 'supports', from_id: 'item_1', to_id: 'item_2',
  note: '', created_at: 't', created_by: 'agent',
};

const PROPOSAL: ProposalDTO = {
  id: 'p_1', kind: 'semantic_name', target_id: 'item_1', related_id: '',
  proposed_value: '更清晰的标题', rationale: '更短', source: 'agent',
  status: 'pending', created_at: 't', resolved_at: '',
};

type Route = { match: (url: URL) => boolean; body: unknown };

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function stubApi(): string[] {
  const calls: string[] = [];
  const routes: Route[] = [
    {
      match: (u) => u.pathname === '/api/clusters',
      body: {
        ok: true,
        clusters: [
          {
            id: 'cluster_1', title: '项目A', description: '定义', owner_id: 'u_1',
            created_at: 't', updated_at: 't', member_ids: ['item_1', 'item_2'],
          },
        ],
      },
    },
    {
      match: (u) => u.pathname === '/api/clusters/cluster_1',
      body: {
        ok: true,
        cluster: {
          id: 'cluster_1', title: '项目A', description: '定义', owner_id: 'u_1',
          created_at: 't', updated_at: 't', member_ids: ['item_1'],
        },
      },
    },
    {
      match: (u) => u.pathname === '/api/items/item_1',
      body: {
        ok: true,
        item: ITEM,
        relations: { outgoing: [REL_SUPPORT], incoming: [] },
        events: [
          {
            id: 'e_1', item_id: 'item_1', at: 't', actor: 'agent',
            actor_id: 'agent_1', action: 'updated', detail: 'title',
          },
        ],
      },
    },
    {
      match: (u) => u.pathname === '/api/items' && u.searchParams.get('type') === 'object.competency_question',
      body: { ok: true, items: [ITEM], total: 1 },
    },
    {
      match: (u) => u.pathname === '/api/items',
      body: { ok: true, items: [ITEM], total: 1 },
    },
    {
      match: (u) => u.pathname === '/api/relations',
      body: { ok: true, relations: [REL_SUPPORT] },
    },
    {
      match: (u) => u.pathname === '/api/proposals',
      body: { ok: true, proposals: [PROPOSAL] },
    },
    {
      match: (u) => u.pathname === '/api/events',
      body: {
        ok: true,
        events: [
          { id: 'e_1', item_id: 'item_1', at: 't', actor: 'system', action: 'created', detail: '' },
        ],
      },
    },
    {
      match: (u) => u.pathname === '/api/users',
      body: { ok: true, users: [{ id: 'usr_local', name: 'Ceaser', created_at: 't' }] },
    },
  ];

  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost');
    calls.push(`${url.pathname}${url.search}`);
    const route = routes.find((r) => r.match(url));
    if (!route) return json({ ok: false, kind: 'not_found', message: 'no route', retryable: false });
    return json(route.body);
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('remote data source', () => {
  it('maps a list page to domain items with reverse cluster membership', async () => {
    const calls = stubApi();
    const items = await remoteDataSource.listItems({ q: '贵' });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'item_1',
      kind: 'cq',
      category: 'object',
      title: '贵在哪一层？',
      axis: '立场',
      clusterIds: ['cluster_1'],
      tags: [],
    });
    expect(calls.some((c) => c.startsWith('/api/items?q='))).toBe(true);
    expect(calls).toContain('/api/clusters');
  });

  it('maps item detail relations and events', async () => {
    stubApi();
    const detail = await remoteDataSource.getItem('item_1');
    expect(detail.item.relations).toEqual([
      { targetId: 'item_2', label: '支持', kind: 'supports' },
    ]);
    expect(detail.events[0]).toMatchObject({
      id: 'e_1',
      actorName: 'Agent',
      sourceIcon: 'cq',
      clusterId: 'cluster_1',
      narrative: '更新了 title',
    });
  });

  it('lifts CQ members into cluster questions with supporting items', async () => {
    stubApi();
    const cluster = await remoteDataSource.getCluster('cluster_1');
    expect(cluster.name).toBe('项目A');
    expect(cluster.itemIds).toEqual(['item_1']);
    expect(cluster.questions).toHaveLength(1);
    expect(cluster.questions?.[0]).toMatchObject({
      id: 'item_1',
      prompt: '贵在哪一层？',
      supportingItemIds: ['item_2'],
    });
  });

  it('maps proposals, events and users', async () => {
    stubApi();
    expect((await remoteDataSource.listProposals('pending'))[0]).toMatchObject({
      id: 'p_1', type: 'rename', status: 'pending',
    });
    expect((await remoteDataSource.listEvents(['item_1']))[0]).toMatchObject({
      id: 'e_1', narrative: '新建了条目',
    });
    expect((await remoteDataSource.listUsers())[0]).toMatchObject({
      id: 'usr_local', name: 'Ceaser', initial: 'C',
    });
  });

  it('skips the events request when there are no ids', async () => {
    const calls = stubApi();
    expect(await remoteDataSource.listEvents([])).toEqual([]);
    expect(calls.some((c) => c.startsWith('/api/events'))).toBe(false);
  });
});
