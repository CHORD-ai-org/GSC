/**
 * scripts/smoke-data-bridge.ts — FI-2d 端到端冒烟（需先 `npm run api`）。
 *
 * 走真实 HTTP：创建一条临时条目 → 用 `remote` 数据源读回（含适配）→ 删除。
 * 用法：`GSC_API_BASE=http://127.0.0.1:8788 npx tsx scripts/smoke-data-bridge.ts`
 */
import { setApiBase } from '../src/api/http.ts';
import { remoteDataSource as source } from '../src/data/remote.ts';
import { itemToCreateBody } from '../src/adapters/item.ts';
import type { Item } from '../src/types/gsc';

const base = process.env.GSC_API_BASE ?? 'http://127.0.0.1:8788';
setApiBase(base);

async function call(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`${path} → ${res.status} ${JSON.stringify(body)}`);
  return body;
}

console.log(`source: ${source.kind} @ ${base}`);

const users = await source.listUsers();
const clusters = await source.listClusters();
console.log(`users=${users.length} clusters=${clusters.length}`);

const draft: Item = {
  id: 'draft',
  title: 'FI-2d smoke · 临时条目',
  category: 'object',
  kind: 'concept',
  domain: 'knowledge',
  sourceName: '',
  sourceType: '概念',
  summary: '',
  content: '第一行冒烟内容\n第二行不参与摘要',
  tags: [],
  clusterIds: [],
  fields: {},
  relations: [],
  evidenceItemIds: [],
  createdAt: '',
  lastTouchedAt: '',
  authorId: '',
};

const created = (await call('/api/items', {
  method: 'POST',
  body: JSON.stringify(itemToCreateBody(draft)),
})) as { item: { id: string } };
const id = created.item.id;
console.log(`created ${id}`);

try {
  const items = await source.listItems();
  const item = items.find((i) => i.id === id);
  if (!item) throw new Error('listItems 未返回新建条目');
  if (item.content !== draft.content) {
    throw new Error(`正文丢失：${JSON.stringify(item.content)}`);
  }
  console.log(
    `listItems ✓ kind=${item.kind} category=${item.category} domain=${item.domain} summary=${item.summary}`,
  );

  const detail = await source.getItem(id);
  console.log(
    `getItem ✓ title=${detail.item.title} events=${detail.events.length} relations=${detail.item.relations?.length ?? 0}`,
  );

  const proposals = await source.listProposals();
  console.log(`listProposals ✓ count=${proposals.length}`);

  /* ---- FI-2e 写路径 ---- */
  const updated = await source.writes.updateItem({ ...detail.item, title: 'FI-2e smoke · 改名' });
  if (updated.title !== 'FI-2e smoke · 改名') throw new Error('updateItem 未生效');
  console.log(`updateItem ✓ title=${updated.title}`);

  const clusterId = clusters[0]?.id;
  if (clusterId) {
    const withMember = await source.writes.addClusterItem(clusterId, id);
    if (!withMember.itemIds.includes(id)) throw new Error('addClusterItem 未生效');
    await source.writes.removeClusterItem(clusterId, id);
    console.log(`addClusterItem ✓ 成员数=${withMember.itemIds.length}（已移除，可逆）`);
  }
} finally {
  await call(`/api/items/${id}`, { method: 'DELETE' });
  console.log('cleaned up');
}
