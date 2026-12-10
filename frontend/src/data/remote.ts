/**
 * data/remote.ts — 真后端数据源（FI-2c）。
 *
 * 职责：调 `api/endpoints.ts` 取 DTO，再用 FI-2b 的 adapters 映射成域类型。
 * 所有「后端没有、前端要展示」的字段在这里集中派生，绝不写回后端。
 *
 * 已知派生（对应 KNOWN_ISSUES / 对账表 C）：
 *   - `clusterIds`：后端只存 `cluster.member_ids`，这里反查出「条目属于哪些项目」。
 *   - `Item.tags`：后端**没有条目级 tags**（标签定义走 proposals.meta_tag），暂返回空。
 *   - `Item.summary` / `Cluster.symbol|tint` / `TraceEvent.narrative`：适配层派生。
 *   - `CapabilityQuestion.supportingItemIds`：由 `answers/references/supports/…` 关系推导。
 *   - `Cluster.members`：列表接口不含 shares，只能给出 owner；完整成员留 FI-4/5。
 */
import * as api from '../api/endpoints.ts';
import type { ItemDTO } from '../api/contracts.ts';
import type { Cluster, Item, Proposal, TraceEvent, User } from '../types/gsc';
import type {
  ClusterPatch,
  ClusterWriteInput,
  DataSource,
  DataSourceWrites,
  ItemDetail,
  ItemQuery,
  RelationWrite,
} from './source.ts';
import { itemFromDto, itemToCreateBody, itemToUpdateBody } from '../adapters/item.ts';
import { relationFromDto } from '../adapters/relation.ts';
import { capabilityQuestionFromItem, clusterFromDto } from '../adapters/cluster.ts';
import { proposalFromDto } from '../adapters/proposal.ts';
import { eventFromDto } from '../adapters/event.ts';
import { userFromDto } from '../adapters/user.ts';

/** itemId → 所属 clusterId 列表（由 cluster.member_ids 反向建索引）。 */
type ClusterIndex = Map<string, string[]>;

async function loadClusterIndex(): Promise<ClusterIndex> {
  const { clusters } = await api.listClusters();
  const index: ClusterIndex = new Map();
  for (const cluster of clusters) {
    for (const itemId of cluster.member_ids ?? []) {
      const list = index.get(itemId);
      if (list) list.push(cluster.id);
      else index.set(itemId, [cluster.id]);
    }
  }
  return index;
}

/** 能力问题的支撑材料：CQ 指向其他条目的这些关系。 */
const SUPPORT_RELATIONS = new Set([
  'answers',
  'references',
  'supports',
  'related_to',
  'mentions',
]);

function supportingIdsFor(cqId: string, relations: api.RelationListResponse['relations']): string[] {
  return relations
    .filter((r) => r.from_id === cqId && SUPPORT_RELATIONS.has(r.kind))
    .map((r) => r.to_id);
}

function itemFrom(dto: ItemDTO, index: ClusterIndex): Item {
  return itemFromDto(dto, { clusterIds: index.get(dto.id) ?? [] });
}

/** 写回后重建域条目时，沿用本地只在 join 里存在的字段（后端不返回它们）。 */
function sideOf(item: Item) {
  return {
    tags: item.tags,
    clusterIds: item.clusterIds,
    relations: item.relations,
    evidenceItemIds: item.evidenceItemIds,
    ownerId: item.authorId || undefined,
  };
}

function clusterFromMutation(dto: api.ClusterMutationResponse['cluster']): Cluster {
  return clusterFromDto(dto, {
    members: dto.owner_id ? [{ userId: dto.owner_id, role: 'owner' }] : [],
  });
}

const writes: DataSourceWrites = {
  async createItem(item) {
    const { item: dto } = await api.createItem(itemToCreateBody(item));
    return itemFromDto(dto, sideOf(item));
  },

  async updateItem(item) {
    const { item: dto } = await api.updateItem(item.id, itemToUpdateBody(item));
    return itemFromDto(dto, sideOf(item));
  },

  async deleteItem(id) {
    await api.deleteItem(id);
  },

  async createCluster(input: ClusterWriteInput) {
    const { cluster } = await api.createCluster({
      title: input.name,
      description: input.definition,
    });
    return clusterFromMutation(cluster);
  },

  async updateCluster(id: string, patch: ClusterPatch) {
    const { cluster } = await api.updateCluster(id, {
      ...(patch.name !== undefined ? { title: patch.name } : {}),
      ...(patch.definition !== undefined ? { description: patch.definition } : {}),
    });
    return clusterFromMutation(cluster);
  },

  async addClusterItem(clusterId, itemId) {
    const { cluster } = await api.addClusterMember(clusterId, itemId);
    return clusterFromMutation(cluster);
  },

  async removeClusterItem(clusterId, itemId) {
    const { cluster } = await api.removeClusterMember(clusterId, itemId);
    return clusterFromMutation(cluster);
  },

  async addRelation(input: RelationWrite) {
    await api.createRelation({
      kind: input.kind,
      from_id: input.fromId,
      to_id: input.toId,
      note: input.note,
      created_by: 'user',
    });
  },

  async removeRelation(input) {
    // 端点只支持按关系 id 删除，所以先按 (from,to,kind) 找到那一条。
    const { relations } = await api.listRelationsFor([input.fromId]);
    const match = relations.find(
      (r) => r.from_id === input.fromId && r.to_id === input.toId && r.kind === input.kind,
    );
    if (!match) return;
    await api.deleteRelation(match.id);
  },

  async resolveProposal(id, status) {
    const { proposal } = await api.resolveProposal(id, status);
    return proposalFromDto(proposal);
  },

  /** FI-2f：机器写一律 pending（后端 `POST /api/proposals` 默认就是 pending）。 */
  async createProposal(input) {
    const { proposal } = await api.createProposal({
      kind: input.kind,
      target_id: input.targetId,
      proposed_value: input.proposedValue,
      ...(input.relatedId ? { related_id: input.relatedId } : {}),
      ...(input.rationale ? { rationale: input.rationale } : {}),
      ...(input.source ? { source: input.source } : {}),
    });
    return proposalFromDto(proposal);
  },
};

export const remoteDataSource: DataSource = {
  kind: 'remote',
  writes,

  async listItems(query: ItemQuery = {}): Promise<Item[]> {
    const [{ items }, index] = await Promise.all([
      api.listItems({ q: query.q }),
      loadClusterIndex(),
    ]);
    return items.map((dto) => itemFrom(dto, index));
  },

  async getItem(id: string): Promise<ItemDetail> {
    const [detail, index] = await Promise.all([
      api.getItem(id, { trace: true }),
      loadClusterIndex(),
    ]);
    const item = itemFromDto(detail.item, {
      clusterIds: index.get(id) ?? [],
      relations: detail.relations.outgoing.map((r) => relationFromDto(r, 'from')),
      // 证据条目的「支撑对象」：别人 supports 它 → 反向视为它的证据来源
      evidenceItemIds: detail.relations.incoming
        .filter((r) => r.kind === 'supports')
        .map((r) => r.from_id),
    });
    const events: TraceEvent[] = detail.events.map((dto) =>
      eventFromDto(dto, { clusterId: index.get(dto.item_id)?.[0], sourceIcon: item.kind }),
    );
    return { item, events };
  },

  async listClusters(): Promise<Cluster[]> {
    const { clusters } = await api.listClusters();
    return clusters.map((dto) =>
      clusterFromDto(dto, {
        members: dto.owner_id ? [{ userId: dto.owner_id, role: 'owner' }] : [],
      }),
    );
  },

  async getCluster(id: string): Promise<Cluster> {
    const { cluster } = await api.getCluster(id);
    const memberIds = cluster.member_ids ?? [];
    if (memberIds.length === 0) return clusterFromDto(cluster, { members: [] });

    const [cqPage, relationPage] = await Promise.all([
      api.listItems({ type: 'object.competency_question' }),
      api.listRelationsFor(memberIds),
    ]);
    const members = new Set(memberIds);
    const questions = cqPage.items
      .filter((dto) => members.has(dto.id))
      .map((dto) => {
        const cq = itemFrom(dto, new Map());
        return capabilityQuestionFromItem(cq, supportingIdsFor(cq.id, relationPage.relations));
      });

    return clusterFromDto(cluster, {
      members: cluster.owner_id ? [{ userId: cluster.owner_id, role: 'owner' }] : [],
      questions,
    });
  },

  async listProposals(status): Promise<Proposal[]> {
    const { proposals } = await api.listProposals(status);
    return proposals.map(proposalFromDto);
  },

  async listEvents(itemIds: string[]): Promise<TraceEvent[]> {
    if (itemIds.length === 0) return [];
    const [{ events }, index] = await Promise.all([
      api.listEventsFor(itemIds, { limit: 200 }),
      loadClusterIndex(),
    ]);
    return events.map((dto) =>
      eventFromDto(dto, { clusterId: index.get(dto.item_id)?.[0] }),
    );
  },

  async listUsers(): Promise<User[]> {
    const { users } = await api.listUsers();
    return users.map(userFromDto);
  },
};
