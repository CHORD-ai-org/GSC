/**
 * data/local.ts — 种子数据源（FI-2c，**仅开发态兜底**）。
 *
 * 与 `remote` 返回同构的域类型，让 store 在无后端时可跑。
 * 数据来自交付自带 `src/data/*.json`（31 items / 5 clusters / 12 proposals / 20 events / 3 users）。
 * 生产构建不会引入本文件（`source.ts` 用动态 import 且只在 DEV + 显式开关时加载）。
 */
import itemsJson from '../data/items.json';
import clustersJson from '../data/clusters.json';
import proposalsJson from '../data/proposals.json';
import eventsJson from '../data/events.json';
import usersJson from '../data/users.json';
import type { Cluster, Item, Proposal, TraceEvent, User } from '../types/gsc';
import type { DataSource, ItemDetail, ItemQuery } from './source.ts';

/** 每次返回深拷贝：调用方的改名/编辑不能污染种子。 */
function clone<T>(value: T): T {
  return structuredClone(value);
}

const seedItems = itemsJson as unknown as Item[];
const seedClusters = clustersJson as unknown as Cluster[];
const seedProposals = proposalsJson as unknown as Proposal[];
const seedEvents = eventsJson as unknown as TraceEvent[];
const seedUsers = usersJson as unknown as User[];

function matches(item: Item, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [item.title, item.summary, item.content, ...(item.tags ?? [])]
    .join('\n')
    .toLowerCase()
    .includes(needle);
}

export const localDataSource: DataSource = {
  kind: 'local',

  async listItems(query: ItemQuery = {}): Promise<Item[]> {
    const items = clone(seedItems);
    return query.q ? items.filter((item) => matches(item, query.q as string)) : items;
  },

  async getItem(id: string): Promise<ItemDetail> {
    const item = claimItem(id);
    return {
      item: clone(item),
      events: clone(seedEvents.filter((e) => e.itemId === id)),
    };
  },

  async listClusters(): Promise<Cluster[]> {
    return clone(seedClusters);
  },

  async getCluster(id: string): Promise<Cluster> {
    const cluster = seedClusters.find((c) => c.id === id);
    if (!cluster) throw new Error(`cluster not found: ${id}`);
    return clone(cluster);
  },

  async listProposals(status): Promise<Proposal[]> {
    const proposals = clone(seedProposals);
    return status ? proposals.filter((p) => p.status === status) : proposals;
  },

  async listEvents(itemIds: string[]): Promise<TraceEvent[]> {
    const ids = new Set(itemIds);
    return clone(seedEvents.filter((e) => !!e.itemId && ids.has(e.itemId)));
  },

  async listUsers(): Promise<User[]> {
    return clone(seedUsers);
  },
};

function claimItem(id: string): Item {
  const item = seedItems.find((i) => i.id === id);
  if (!item) throw new Error(`item not found: ${id}`);
  return item;
}
