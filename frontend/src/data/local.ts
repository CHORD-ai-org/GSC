/**
 * data/local.ts — 种子数据源（FI-2c，**仅开发态兜底**）。
 *
 * 与 `remote` 返回同构的域类型，让 store 在无后端时可跑。
 * 数据来自交付自带 `src/data/*.json`（31 items / 5 clusters / 12 proposals / 20 events / 3 users）。
 * 生产构建不会引入本文件（`source.ts` 用动态 import 且只在 DEV + 显式开关时加载）。
 *
 * FI-2e：写方法只改**进程内副本**，刷新即回到种子——它是演示替身，不是持久化。
 */
import itemsJson from '../data/items.json';
import clustersJson from '../data/clusters.json';
import proposalsJson from '../data/proposals.json';
import eventsJson from '../data/events.json';
import usersJson from '../data/users.json';
import type { Cluster, Item, Proposal, TraceEvent, User } from '../types/gsc';
import type {
  DataSource,
  DataSourceWrites,
  ItemDetail,
  ItemQuery,
  RelationWrite,
} from './source.ts';

/** 每次返回深拷贝：调用方的改名/编辑不能污染调用方自己的副本。 */
function clone<T>(value: T): T {
  return structuredClone(value);
}

let dbItems = clone(itemsJson as unknown as Item[]);
let dbClusters = clone(clustersJson as unknown as Cluster[]);
let dbProposals = clone(proposalsJson as unknown as Proposal[]);
const dbEvents = eventsJson as unknown as TraceEvent[];
const seedUsers = usersJson as unknown as User[];

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_local_${Date.now().toString(36)}_${idCounter}`;
}

function matches(item: Item, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [item.title, item.summary, item.content, ...(item.tags ?? [])]
    .join('\n')
    .toLowerCase()
    .includes(needle);
}

function claimItem(id: string): Item {
  const item = dbItems.find((i) => i.id === id);
  if (!item) throw new Error(`item not found: ${id}`);
  return item;
}

function claimCluster(id: string): Cluster {
  const cluster = dbClusters.find((c) => c.id === id);
  if (!cluster) throw new Error(`cluster not found: ${id}`);
  return cluster;
}

const writes: DataSourceWrites = {
  async createItem(item) {
    const created: Item = { ...clone(item), id: nextId(item.category === 'raw' ? 'item' : 'obj') };
    dbItems = [created, ...dbItems];
    return clone(created);
  },

  async updateItem(item) {
    const index = dbItems.findIndex((i) => i.id === item.id);
    if (index < 0) throw new Error(`item not found: ${item.id}`);
    dbItems = dbItems.map((i, n) => (n === index ? clone(item) : i));
    return clone(item);
  },

  async deleteItem(id) {
    dbItems = dbItems.filter((i) => i.id !== id);
    dbClusters = dbClusters.map((c) => ({
      ...c,
      itemIds: c.itemIds.filter((itemId) => itemId !== id),
      selectedSourceIds: c.selectedSourceIds.filter((itemId) => itemId !== id),
    }));
  },

  async createCluster(input) {
    const created: Cluster = {
      id: nextId('cluster'),
      name: input.name,
      definition: input.definition,
      symbol: 'default',
      tintHex: '#4F7DFF',
      darkTintHex: '#38599F',
      members: seedUsers[0] ? [{ userId: seedUsers[0].id, role: 'owner' }] : [],
      itemIds: [],
      selectedSourceIds: [],
      needsRecompute: false,
      questions: [],
      sharedPublic: false,
      lastTouchedAt: new Date().toISOString(),
    };
    dbClusters = [created, ...dbClusters];
    return clone(created);
  },

  async updateCluster(id, patch) {
    const cluster = claimCluster(id);
    const next: Cluster = {
      ...cluster,
      name: patch.name ?? cluster.name,
      definition: patch.definition ?? cluster.definition,
      lastTouchedAt: new Date().toISOString(),
    };
    dbClusters = dbClusters.map((c) => (c.id === id ? next : c));
    return clone(next);
  },

  async addClusterItem(clusterId, itemId) {
    claimItem(itemId);
    const cluster = claimCluster(clusterId);
    const next: Cluster = {
      ...cluster,
      itemIds: cluster.itemIds.includes(itemId) ? cluster.itemIds : [itemId, ...cluster.itemIds],
      selectedSourceIds: cluster.selectedSourceIds.includes(itemId)
        ? cluster.selectedSourceIds
        : [itemId, ...cluster.selectedSourceIds],
      lastTouchedAt: new Date().toISOString(),
    };
    dbClusters = dbClusters.map((c) => (c.id === clusterId ? next : c));
    dbItems = dbItems.map((i) =>
      i.id === itemId && !i.clusterIds.includes(clusterId)
        ? { ...i, clusterIds: [...i.clusterIds, clusterId] }
        : i,
    );
    return clone(next);
  },

  async removeClusterItem(clusterId, itemId) {
    const cluster = claimCluster(clusterId);
    const next: Cluster = {
      ...cluster,
      itemIds: cluster.itemIds.filter((id) => id !== itemId),
      selectedSourceIds: cluster.selectedSourceIds.filter((id) => id !== itemId),
      lastTouchedAt: new Date().toISOString(),
    };
    dbClusters = dbClusters.map((c) => (c.id === clusterId ? next : c));
    dbItems = dbItems.map((i) =>
      i.id === itemId ? { ...i, clusterIds: i.clusterIds.filter((id) => id !== clusterId) } : i,
    );
    return clone(next);
  },

  async addRelation(input: RelationWrite) {
    dbItems = dbItems.map((i) =>
      i.id === input.fromId
        ? {
            ...i,
            relations: [
              ...(i.relations ?? []).filter(
                (r) => !(r.targetId === input.toId && r.kind === input.kind),
              ),
              { targetId: input.toId, kind: input.kind, label: input.kind },
            ],
          }
        : i,
    );
  },

  async removeRelation(input) {
    dbItems = dbItems.map((i) =>
      i.id === input.fromId
        ? {
            ...i,
            relations: (i.relations ?? []).filter(
              (r) => !(r.targetId === input.toId && r.kind === input.kind),
            ),
          }
        : i,
    );
  },

  async resolveProposal(id, status) {
    const proposal = dbProposals.find((p) => p.id === id);
    if (!proposal) throw new Error(`proposal not found: ${id}`);
    const next: Proposal = { ...proposal, status };
    dbProposals = dbProposals.map((p) => (p.id === id ? next : p));
    return clone(next);
  },
  async createProposal(input) {
    /* 开发态：本地造一条 pending 供 UI 演示，不落任何库（真实链路走 remote） */
    return {
      id: `prop_local_${input.targetId}_${input.kind}`,
      type:
        input.kind === 'semantic_name' ? 'rename'
          : input.kind === 'association' ? 'group'
            : input.kind === 'project_brief' ? 'definition'
              : 'tag',
      typeLabel: '',
      title: input.proposedValue,
      reason: input.rationale ?? '',
      impactScope: '',
      targetItemId: input.targetId,
      proposedValue: input.proposedValue,
      status: 'pending',
      createdAt: new Date().toISOString(),
    } as Proposal;
  },
};

export const localDataSource: DataSource = {
  kind: 'local',
  writes,

  async listItems(query: ItemQuery = {}): Promise<Item[]> {
    const items = clone(dbItems);
    return query.q ? items.filter((item) => matches(item, query.q as string)) : items;
  },

  async getItem(id: string): Promise<ItemDetail> {
    const item = claimItem(id);
    return {
      item: clone(item),
      events: clone(dbEvents.filter((e) => e.itemId === id)),
    };
  },

  async listClusters(): Promise<Cluster[]> {
    return clone(dbClusters);
  },

  async getCluster(id: string): Promise<Cluster> {
    return clone(claimCluster(id));
  },

  async listProposals(status): Promise<Proposal[]> {
    const proposals = clone(dbProposals);
    return status ? proposals.filter((p) => p.status === status) : proposals;
  },

  async listEvents(itemIds: string[]): Promise<TraceEvent[]> {
    const ids = new Set(itemIds);
    return clone(dbEvents.filter((e) => !!e.itemId && ids.has(e.itemId)));
  },

  async listUsers(): Promise<User[]> {
    return clone(seedUsers);
  },
};
