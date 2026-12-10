/**
 * endpoints.ts — 五类核心实体的 typed 调用（FI-2a）。
 *
 * 只覆盖数据桥范围：items / clusters / proposals / contexts / events+relations / users。
 * chat、automations、billing、integrations 等留给后续 FI 阶段。
 * 响应形状镜像 `src/services/api.ts`。
 */
import { request } from './http.ts';
import type {
  ItemDTO,
  CreateItemBody,
  UpdateItemBody,
  ClusterDetailDTO,
  CreateClusterBody,
  UpdateClusterBody,
  ProposalDTO,
  CreateProposalBody,
  ProposalStatus,
  ContextDetailDTO,
  EventDTO,
  RelationDTO,
  CreateRelationBody,
  UserDTO,
  Attribution,
} from './contracts.ts';

/* ── 响应包装 ───────────────────────────────────────────────────── */

export type ItemListResponse = {
  ok: true;
  items: ItemDTO[];
  activity?: Record<string, { user: number; agent: number }>;
};
export type ItemPageResponse = {
  ok: true;
  items: ItemDTO[];
  next_cursor?: string;
  total: number;
  activity?: Record<string, { user: number; agent: number }>;
};
export type ItemDetailResponse = {
  ok: true;
  item: ItemDTO;
  relations: { outgoing: RelationDTO[]; incoming: RelationDTO[] };
  events: EventDTO[];
  attribution?: Attribution;
};
export type ClusterListResponse = { ok: true; clusters: ClusterDetailDTO[] };
export type ClusterDetailResponse = { ok: true; cluster: ClusterDetailDTO };
export type ProposalListResponse = { ok: true; proposals: ProposalDTO[] };
export type ProposalDetailResponse = { ok: true; proposal: ProposalDTO };
export type ContextListResponse = { ok: true; contexts: ContextDetailDTO[] };
export type ContextDetailResponse = { ok: true; context: ContextDetailDTO };
export type EventListResponse = { ok: true; events: EventDTO[] };
export type RelationListResponse = { ok: true; relations: RelationDTO[] };
export type UserListResponse = { ok: true; users: UserDTO[] };

export type ItemMutationResponse = { ok: true; item: ItemDTO };
export type ClusterMutationResponse = { ok: true; cluster: ClusterDetailDTO };
export type RelationMutationResponse = { ok: true; relation: RelationDTO };
export type ContextMutationResponse = { ok: true; context: ContextDetailDTO };
export type DeleteResponse = { ok: true; deleted: true };

/* ── Items ──────────────────────────────────────────────────────── */

export type ItemQuery = {
  type?: string;
  domain?: string;
  q?: string;
  group?: string;
  tag?: string;
  metaParams?: Record<string, string>;
};

export function listItemsPage(
  params: ItemQuery & { cursor?: string; limit?: number },
): Promise<ItemPageResponse> {
  const search = new URLSearchParams();
  if (params.type && params.type !== 'all') search.set('type', params.type);
  if (params.domain && params.domain !== 'all') search.set('domain', params.domain);
  if (params.q) search.set('q', params.q);
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.group) search.set('group', params.group);
  if (params.tag) search.set('tag', params.tag);
  for (const [k, v] of Object.entries(params.metaParams ?? {})) search.set(`param.${k}`, v);
  const query = search.size ? `?${search.toString()}` : '';
  return request<ItemPageResponse>(`/api/items${query}`);
}

/** 全量列表：透明跟随 `next_cursor`（服务端分页）。 */
export async function listItems(params: ItemQuery = {}): Promise<ItemListResponse> {
  const items: ItemDTO[] = [];
  const activity: Record<string, { user: number; agent: number }> = {};
  let cursor: string | undefined;
  for (let i = 0; i < 50; i += 1) {
    const page = await listItemsPage({ ...params, cursor, limit: 200 });
    items.push(...page.items);
    if (page.activity) Object.assign(activity, page.activity);
    if (!page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return { ok: true, items, activity };
}

export function getItem(id: string, opts: { trace?: boolean } = {}): Promise<ItemDetailResponse> {
  const query = opts.trace ? '?trace=1' : '';
  return request<ItemDetailResponse>(`/api/items/${encodeURIComponent(id)}${query}`);
}

export function createItem(body: CreateItemBody): Promise<ItemMutationResponse> {
  return request<ItemMutationResponse>('/api/items', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateItem(id: string, body: UpdateItemBody): Promise<ItemMutationResponse> {
  return request<ItemMutationResponse>(`/api/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteItem(id: string): Promise<DeleteResponse> {
  return request<DeleteResponse>(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* ── Relations ──────────────────────────────────────────────────── */

export function createRelation(body: CreateRelationBody): Promise<RelationMutationResponse> {
  return request<RelationMutationResponse>('/api/relations', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function deleteRelation(id: string): Promise<DeleteResponse> {
  return request<DeleteResponse>(`/api/relations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listRelationsFor(ids: string[]): Promise<RelationListResponse> {
  const search = new URLSearchParams({ item_ids: ids.join(',') });
  return request<RelationListResponse>(`/api/relations?${search.toString()}`);
}

/* ── Events ─────────────────────────────────────────────────────── */

export function listEventsFor(
  ids: string[],
  opts: { since?: string; limit?: number } = {},
): Promise<EventListResponse> {
  const search = new URLSearchParams({ item_ids: ids.join(',') });
  if (opts.since) search.set('since', opts.since);
  if (opts.limit) search.set('limit', String(opts.limit));
  return request<EventListResponse>(`/api/events?${search.toString()}`);
}

/* ── Contexts ───────────────────────────────────────────────────── */

export function listContexts(): Promise<ContextListResponse> {
  return request<ContextListResponse>('/api/contexts');
}

export function getContext(id: string): Promise<ContextDetailResponse> {
  return request<ContextDetailResponse>(`/api/contexts/${encodeURIComponent(id)}`);
}

export function createContext(body: {
  title: string;
  subject: string;
  scope: string;
  purpose: string;
}): Promise<ContextMutationResponse> {
  return request<ContextMutationResponse>('/api/contexts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/* ── Clusters ───────────────────────────────────────────────────── */

export function listClusters(): Promise<ClusterListResponse> {
  return request<ClusterListResponse>('/api/clusters');
}

export function getCluster(id: string): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>(`/api/clusters/${encodeURIComponent(id)}`);
}

export function createCluster(body: CreateClusterBody): Promise<ClusterMutationResponse> {
  return request<ClusterMutationResponse>('/api/clusters', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateCluster(
  id: string,
  body: UpdateClusterBody,
): Promise<ClusterMutationResponse> {
  return request<ClusterMutationResponse>(`/api/clusters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteCluster(id: string): Promise<DeleteResponse> {
  return request<DeleteResponse>(`/api/clusters/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function addClusterMember(id: string, itemId: string): Promise<ClusterMutationResponse> {
  return request<ClusterMutationResponse>(`/api/clusters/${encodeURIComponent(id)}/members`, {
    method: 'POST',
    body: JSON.stringify({ item_id: itemId }),
  });
}

export function removeClusterMember(id: string, itemId: string): Promise<ClusterMutationResponse> {
  return request<ClusterMutationResponse>(`/api/clusters/${encodeURIComponent(id)}/members`, {
    method: 'DELETE',
    body: JSON.stringify({ item_id: itemId }),
  });
}

/* ── Proposals ──────────────────────────────────────────────────── */

export function listProposals(status?: ProposalStatus): Promise<ProposalListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request<ProposalListResponse>(`/api/proposals${query}`);
}

export function createProposal(body: CreateProposalBody): Promise<ProposalDetailResponse> {
  return request<ProposalDetailResponse>('/api/proposals', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function resolveProposal(
  id: string,
  status: 'accepted' | 'rejected',
): Promise<ProposalDetailResponse> {
  return request<ProposalDetailResponse>(`/api/proposals/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

/* ── Users（只读，供成员显示） ──────────────────────────────────── */

export function listUsers(): Promise<UserListResponse> {
  return request<UserListResponse>('/api/users');
}
