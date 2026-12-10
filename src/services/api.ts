import type { EventDTO } from '../lib/events.ts';
import type { ItemDTO } from '../lib/items.ts';
import type { NewsItem, NewsText } from '../lib/news.ts';
import type { RelationDTO } from '../lib/relations.ts';
import type { ApiError } from '../lib/api.ts';
import type { ContextDTO, ContextDetailDTO } from '../lib/contexts.ts';
import type { ClusterDetailDTO } from '../lib/clusters.ts';
import type { ProposalDTO } from '../lib/proposals.ts';
import type { CreateScheduleBody, ScheduleDTO, UpdateScheduleBody } from '../lib/schedules.ts';
import type { TagDefinitionDTO, TagValueDTO } from '../lib/tags.ts';
import type { SourceDTO, SyncResult } from '../lib/sources.ts';

export type ItemListResponse = {
  ok: true;
  items: ItemDTO[];
  activity?: Record<string, { user: number; agent: number }>;
};

/* LOCAL_SIM: scheduler registry (cloud-isomorphic collection schedules). */
export type ScheduleListResponse = { ok: true; schedules: ScheduleDTO[] };
export type ScheduleDetailResponse = { ok: true; schedule: ScheduleDTO };
export type ScheduleRunResponse = { ok: true; detail: string };
export type ScheduleDeleteResponse = { ok: true; deleted: boolean };
/* G7 对话工作面（Step 5 前端消费面） */
export type ChatBlockDTO = { id: string; message_id: string; kind: string; ord: number; ref_id: string | null; content: string };
export type ChatMessageDTO = { id: string; conversation_id: string; role: string; content: string; created_at: string; blocks: ChatBlockDTO[] };
export type StageDTO = {
  id: string; task_id: string; kind: string; name: string; ord: number;
  status: string; attempts: number; steps: string[]; detail: string;
  phase: string; assumption: string; acceptance: string;
  /* V3.3（0043）：0 = 不可逆段。 */
  reversible: number;
};
export type TaskCheckpointDTO = {
  id: string; task_id: string; stage_id: string; action: string;
  state_hash: string; reversible: number; created_at: string;
};
export type TaskProjectionResponse = {
  ok: true;
  task: {
    id: string; message_id: string; title: string; goal: string; status: string; version: number; plan_version: number;
    requires_authorization: number; authorized_at: string | null;
  };
  stages: StageDTO[];
  uiflows: { id: string; task_id: string; stage_id: string; kind: string; dsl_text: string; status: string }[];
  patches: { id: string; op_hash: string; op_kind: string; op: string; status: string }[];
  checkpoints?: TaskCheckpointDTO[];
};
export type ChatSendResponse = { ok: true; task: TaskProjectionResponse['task']; stages: StageDTO[]; fallback: boolean };
export type TaskPatchResponse = {
  ok: true;
  applied: { op_hash: string; op: Record<string, unknown> }[];
  proposed: { patch_id: string; op_hash: string; op: Record<string, unknown> }[];
  replayed: number;
};

export type UiflowResponse = {
  ok: true;
  uiflow: {
    id: string; task_id: string; stage_id: string; kind: string; dsl_text: string; status: string;
    spec_version: string; catalog_version: string;
  };
};
export type UiflowCompleteResponse = { ok: true; proposals: number; notes: string[] };

/* V3.2：界面操作回流。 */
export type UiflowEventDTO = { id: string; uiflow_id: string; node_key: string; event_kind: string; value: string; created_at: string };
export type UiflowEventsResponse = { ok: true; events: UiflowEventDTO[] };
export type UiflowEventCreateResponse = { ok: true; event: UiflowEventDTO };

export function listUiflowEvents(uiflowId: string): Promise<UiflowEventsResponse> {
  return request<UiflowEventsResponse>(`/api/uiflows/${encodeURIComponent(uiflowId)}/events`);
}

export function postUiflowEvent(
  uiflowId: string,
  e: { node_key: string; event_kind: 'change' | 'select' | 'confirm' | 'cancel'; value?: string },
): Promise<UiflowEventCreateResponse> {
  return request<UiflowEventCreateResponse>(`/api/uiflows/${encodeURIComponent(uiflowId)}/events`, {
    method: 'POST', body: JSON.stringify(e),
  });
}

export function getUiflow(uiflowId: string): Promise<UiflowResponse> {
  return request<UiflowResponse>(`/api/uiflows/${encodeURIComponent(uiflowId)}`);
}

export function completeUiflow(uiflowId: string, values: Record<string, string>, choices: Record<string, string>): Promise<UiflowCompleteResponse> {
  return request<UiflowCompleteResponse>(`/api/uiflows/${encodeURIComponent(uiflowId)}/complete`, { method: 'POST', body: JSON.stringify({ values, choices }) });
}

export function sendChatMessage(conversationId: string, content: string, mentions: { kind: string; id: string; title: string }[] = []): Promise<ChatSendResponse> {
  return request<ChatSendResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, references: mentions.map((m) => ({ id: m.id, title: m.title, kind: m.kind })) }),
  });
}

export type StageDiffDTO = {
  stage_id: string;
  changes: { field: string; before: string; after: string }[];
};
export type StageDiffResponse = {
  ok: true; op: Record<string, unknown>; diff: StageDiffDTO[];
};
export function previewStageDiff(taskId: string, stageId: string, comment: string): Promise<StageDiffResponse> {
  return request<StageDiffResponse>(`/api/tasks/${encodeURIComponent(taskId)}/stage-diff`, {
    method: 'POST', body: JSON.stringify({ stage_id: stageId, comment }),
  });
}
export function listStageComments(taskId: string): Promise<{ ok: true; comments: ChatBlockDTO[] }> {
  return request<{ ok: true; comments: ChatBlockDTO[] }>(`/api/tasks/${encodeURIComponent(taskId)}/stage-comments`);
}
export function getTaskProjection(taskId: string): Promise<TaskProjectionResponse> {
  return request<TaskProjectionResponse>(`/api/tasks/${encodeURIComponent(taskId)}`);
}

export function patchTaskOps(taskId: string, version: number, ops: Record<string, unknown>[]): Promise<TaskPatchResponse> {
  return request<TaskPatchResponse>(`/api/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: JSON.stringify({ version, ops }) });
}

export function advanceTask(conversationTaskId: string, version: number, stageId: string, input?: string): Promise<TaskProjectionResponse> {
  return request<TaskProjectionResponse>(`/api/tasks/${encodeURIComponent(conversationTaskId)}/advance`, { method: 'POST', body: JSON.stringify({ version, stage_id: stageId, input }) });
}

/* V3.3：授权闸门 / 回滚 / check-in 设置。 */
export function authorizeTask(taskId: string, version: number): Promise<TaskProjectionResponse> {
  return request<TaskProjectionResponse>(`/api/tasks/${encodeURIComponent(taskId)}/authorize`, { method: 'POST', body: JSON.stringify({ version }) });
}

export function rollbackTask(taskId: string, version: number, checkpointId: string): Promise<TaskProjectionResponse> {
  return request<TaskProjectionResponse>(`/api/tasks/${encodeURIComponent(taskId)}/rollback`, {
    method: 'POST', body: JSON.stringify({ version, checkpoint_id: checkpointId }),
  });
}

export type ConversationSettingsResponse = {
  ok: true;
  settings: { id: string; checkin_minutes: number; last_checkin_at: string | null };
};

export function getConversationSettings(conversationId: string): Promise<ConversationSettingsResponse> {
  return request<ConversationSettingsResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/settings`);
}

export function updateConversationCheckin(conversationId: string, checkinMinutes: number): Promise<ConversationSettingsResponse> {
  return request<ConversationSettingsResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/settings`, {
    method: 'PATCH', body: JSON.stringify({ checkin_minutes: checkinMinutes }),
  });
}

/* GSC 对话骨架（G7 前置） */
export type ConversationListResponse = { ok: true; conversations: { id: string; title: string; created_at: string; awaiting?: boolean }[] };
export type ConversationResponse = { ok: true; conversation: { id: string; title: string; created_at: string } };
export type MessageListResponse = { ok: true; messages: ChatMessageDTO[]; next_cursor: string | null };

export function listConversations(): Promise<ConversationListResponse> {
  return request<ConversationListResponse>('/api/conversations');
}

export function createConversation(title: string): Promise<ConversationResponse> {
  return request<ConversationResponse>('/api/conversations', { method: 'POST', body: JSON.stringify({ title }) });
}

export function listMessages(conversationId: string): Promise<MessageListResponse> {
  return request<MessageListResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
}

/* G2 integrations management */
export type IntegrationStatusResponse = { ok: true; clients: { client: string; connected: boolean; anchors: string[]; last_activity: string | null }[] };
export type IntegrationFileResponse = { ok: true; name: string; content_base64: string; size: number };
export type IntegrationTestResponse = { ok: true; result: { source_id: string; imported: number; skipped: number; block_proposals: number } };

export function listIntegrationStatus(): Promise<IntegrationStatusResponse> {
  return request<IntegrationStatusResponse>('/api/integrations/status');
}

export function downloadIntegrationFile(name: string): Promise<IntegrationFileResponse> {
  return request<IntegrationFileResponse>(`/api/integrations/files/${encodeURIComponent(name)}`);
}

export function testIntegration(client: string): Promise<IntegrationTestResponse> {
  return request<IntegrationTestResponse>('/api/integrations/test', { method: 'POST', body: JSON.stringify({ client }) });
}

/* META_TAG_SYSTEM_V1 */
export type MetaGroupListResponse = { ok: true; groups: { id: string; key: string; name: string; description: string; visibility_default: string }[] };
export type MetaParamsResponse = { ok: true; params: { key: string; value: string; value_type: string }[] };
export type ItemDetailResponse = {
  ok: true;
  item: ItemDTO;
  relations: { outgoing: RelationDTO[]; incoming: RelationDTO[] };
  events: EventDTO[];
  attribution?: { user_edits: number; agent_edits: number; field_owners: Record<string, 'user' | 'agent'> };
};
export type MutationResponse =
  | { ok: true; item: ItemDTO; relation?: undefined; context?: undefined }
  | { ok: true; relation: RelationDTO; item?: undefined; context?: undefined }
  | { ok: true; context: ContextDTO | ContextDetailDTO; item?: undefined; relation?: undefined };
/* U1: list responses carry member_ids (one batched server query) — the client
   index no longer fans out per-row detail fetches. */
export type ContextListResponse = { ok: true; contexts: ContextDetailDTO[] };
export type ContextDetailResponse = { ok: true; context: ContextDetailDTO };
export type DeleteItemResponse = { ok: true; deleted: true };
export type ClusterListResponse = { ok: true; clusters: ClusterDetailDTO[] };
export type ClusterDetailResponse = { ok: true; cluster: ClusterDetailDTO };
export type DeleteClusterResponse = { ok: true; deleted: true };
/** G10 M5：导出 + 自检（三项必须能真的失败，见 server/agent/export.ts）。 */
export type ProjectExportCheck = { name: string; label?: string; ok: boolean; detail: string };
export type ProjectExportDTO = {
  project: { id: string; title: string; description: string };
  definition?: { summary: string; boundaries: string[] };
  materials: { id: string; title: string; source: string; excerpt: string }[];
  entities?: { id: string; name: string; kind: string; detail: string }[];
  relations?: { from: string; to: string; kind: string }[];
  competency_questions: { id: string; question: string; answered: boolean; sources: number }[];
  self_check: ProjectExportCheck[];
  ready: boolean;
  narrative?: { overview: string; conclusions: Record<string, string>; generated: true };
  markdown: string;
};
export type ProjectExportResponse = { ok: true; export: ProjectExportDTO };
export type ProposalListResponse = { ok: true; proposals: ProposalDTO[] };
export type ProposalDetailResponse = { ok: true; proposal: ProposalDTO };
export type UrlIngestResponse = { ok: true; url: string; title: string; text: string };
export type SourceListResponse = { ok: true; sources: SourceDTO[] };
export type SourceDetailResponse = { ok: true; source: SourceDTO };
export type DeleteSourceResponse = { ok: true; deleted: true };
export type SourceSyncResponse = { ok: true; result: SyncResult };
export type AgentSuggestResponse = {
  ok: true;
  suggestions: { index: number; semantic_name: string; classification: string; rationale: string }[];
};
export type AgentDetectResponse = { ok: true; report: { dedupe: number; metadata: number; association: number } };
export type ApiResponse =
  | ProjectExportResponse
  | EntitiesResponse
  | ConflictsResponse
  | UiflowEventsResponse
  | UiflowEventCreateResponse
  | ConversationSettingsResponse
  | ItemListResponse
  | ItemDetailResponse
  | EventListResponse
  | RelationListResponse
  | SpatialLayoutResponse
  | FragmentsResponse
  | IngestBatchResponse
  | MutationResponse
  | ContextListResponse
  | ContextDetailResponse
  | DeleteItemResponse
  | ClusterListResponse
  | ClusterDetailResponse
  | DeleteClusterResponse
  | ProposalListResponse
  | ScheduleListResponse
  | ScheduleDetailResponse
  | ScheduleRunResponse
  | ScheduleDeleteResponse
  | IntegrationStatusResponse
  | IntegrationFileResponse
  | IntegrationTestResponse
  | ConversationListResponse
  | ChatSendResponse
  | UiflowResponse
  | UiflowCompleteResponse
  | TaskProjectionResponse
  | TaskPatchResponse
  | ConversationResponse
  | MessageListResponse
  | MetaGroupListResponse
  | MetaParamsResponse
  | ProposalDetailResponse
  | UrlIngestResponse
  | SourceListResponse
  | SourceDetailResponse
  | DeleteSourceResponse
  | SourceSyncResponse
  | AgentSuggestResponse
  | AgentDetectResponse
  | TrashResponse
  | RestoreResponse
  | PurgeResponse
  | NewsListResponse
  | NewsOneResponse
  | NewsDeleteResponse
  | SearchResponse
  | ItemPageResponse
  | UserListResponse
  | UserCreateResponse
  | UserDeleteResponse
  | ShareListResponse
  | TagDefinitionListResponse
  | TagDefinitionResponse
  | TagValueListResponse
  | TagValueResponse
  | ProfileResponse
  | LlmConfigResponse
  | LlmCheckResponse
  | LlmUsageResponse
  | CaptureResponse
  | CaptureTaskListResponse
  | TokenListResponse
  | TokenCreateResponse
  | McpMetaResponse
  | OutlineResponse
  | OutlineEnsureResponse
  | { ok: true; rejected: number; ids: string[] }
  | BillingPlansResponse
  | BillingEntitlementResponse
  | BillingCaptureResponse
  | AutomationsResponse
  | AutomationTemplatesResponse
  | AutomationResponse
  | AutomationRunsResponse
  | AutomationRunResponse
  | RecentResponse
  | StageDiffResponse
  | { ok: true; comments: ChatBlockDTO[] }
  | BillingBalanceResponse
  | BillingUsageResponse
  | BillingCheckoutResponse
  | SpatialLayoutResponse
  | { ok: true; saved: number }
  | { ok: true; deleted: true }
  | ApiError;

/** Typed API failure (U1): the error kind survives for programmatic handling
 *  without leaking into the user-visible message. */
export class ApiRequestError extends Error {
  readonly kind: string;
  readonly retryable: boolean;

  constructor(kind: string, message: string, retryable = false) {
    super(message);
    this.name = 'ApiRequestError';
    this.kind = kind;
    this.retryable = retryable;
  }
}

async function request<T extends ApiResponse>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json()) as ApiResponse;
  if (!res.ok || body.ok === false) {
    const msg = body.ok === false ? body.message : `HTTP ${res.status}`;
    /* M3 失败态可视化：LLM 相关失败广播健康事件（Composer 状态灯消费）。 */
    if (/llm|401|api key/i.test(msg)) window.dispatchEvent(new CustomEvent('gsc-llm-health', { detail: 'fail' }));
    /* C2: quota exhaustion is a user-facing state, not a generic error. */
    if (res.status === 429 || (body.ok === false && body.kind === 'rate_limited')) {
      window.dispatchEvent(new CustomEvent('gsc-quota-exhausted', {
        detail: { limit: res.headers.get('x-gsc-limit') ?? '', path },
      }));
    }
    if (body.ok === false) {
      throw new ApiRequestError(body.kind, body.message, body.retryable ?? false);
    }
    throw new ApiRequestError('internal', `HTTP ${res.status}`);
  }
  return body as T;
}


export type TrashResponse = { ok: true; items: ItemDTO[] };
export type RestoreResponse = { ok: true; restored: true };
export type PurgeResponse = { ok: true; purged: true };

export function listTrash(): Promise<TrashResponse> {
  return request<TrashResponse>('/api/trash');
}

export function restoreItem(id: string): Promise<RestoreResponse> {
  return request<RestoreResponse>(`/api/items/${encodeURIComponent(id)}/restore`, { method: 'POST' });
}

export function purgeItem(id: string): Promise<PurgeResponse> {
  return request<PurgeResponse>(`/api/items/${encodeURIComponent(id)}/purge`, { method: 'POST' });
}

export type NewsListResponse = { ok: true; news: NewsItem[] };
export type NewsOneResponse = { ok: true; news: NewsItem };
export type NewsDeleteResponse = { ok: true; deleted: true };

export function listNews(): Promise<NewsListResponse> {
  return request<NewsListResponse>('/api/news');
}

export function createNews(input: { title: NewsText; summary: NewsText; published: boolean }): Promise<NewsOneResponse> {
  return request<NewsOneResponse>('/api/news', { method: 'POST', body: JSON.stringify(input) });
}

export function updateNews(id: string, patch: { title?: NewsText; summary?: NewsText; published?: boolean }): Promise<NewsOneResponse> {
  return request<NewsOneResponse>(`/api/news/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export function deleteNews(id: string): Promise<NewsDeleteResponse> {
  return request<NewsDeleteResponse>(`/api/news/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export type SearchHit = {
  id: string;
  group: 'items' | 'objects' | 'clusters' | 'contexts';
  kind: string;
  title: string;
  snippet: string;
  updated_at: string;
};
export type SearchResponse = { ok: true; hits: SearchHit[] };

export function search(q: string): Promise<SearchResponse> {
  return request<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
}

export type ItemPageResponse = {
  ok: true;
  items: ItemDTO[];
  next_cursor?: string;
  total: number;
  activity?: Record<string, { user: number; agent: number }>;
};

export function listItemsPage(params: { type?: string; domain?: string; q?: string; cursor?: string; limit?: number; group?: string; tag?: string; metaParams?: Record<string, string> }): Promise<ItemPageResponse> {
  const search = new URLSearchParams();
  if (params.type && params.type !== 'all') search.set('type', params.type);
  if (params.domain && params.domain !== 'all') search.set('domain', params.domain);
  if (params.q) search.set('q', params.q);
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.limit) search.set('limit', String(params.limit));
  /* META_TAG_V1 筛选 */
  if (params.group) search.set('group', params.group);
  if (params.tag) search.set('tag', params.tag);
  for (const [k, v] of Object.entries(params.metaParams ?? {})) search.set(`param.${k}`, v);
  const query = search.size ? `?${search.toString()}` : '';
  return request<ItemPageResponse>(`/api/items${query}`);
}

/* Full list: follows next_cursor (T202 server pagination) transparently. */
export async function listItems(params: { type?: string; domain?: string; q?: string; group?: string; tag?: string; metaParams?: Record<string, string> }): Promise<ItemListResponse> {
  const items: ItemDTO[] = [];
  const activity: Record<string, { user: number; agent: number }> = {};
  let cursor: string | undefined;
  for (let i = 0; i < 50; i += 1) {
    // U1: pull the largest page the server allows — refresh() runs after every
    // write and a 50-page round-trip per refresh was pure overhead.
    const page = await listItemsPage({ ...params, cursor, limit: 200 });
    items.push(...page.items);
    if (page.activity) Object.assign(activity, page.activity);
    if (!page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return { ok: true, items, activity };
}

/* V2 (M2) read-only projections: batched event stream + relation edges. */
export type EventListResponse = { ok: true; events: EventDTO[] };
export type RelationListResponse = { ok: true; relations: RelationDTO[] };
/* V4 (M4) kept-tier spatial layout (scratch lives in localStorage). */
export type SpatialLayoutResponse = { ok: true; positions: { item_id: string; x: number; y: number }[] };

/* G4A-1/A-2：画像碎片（五类断言，只读现算）。 */
export type ProfileFragment = {
  id: string;
  kind: 'trait' | 'experience' | 'expertise' | 'ask' | 'placeholder';
  dimension: string;
  conclusion: string;
  sources: number;
  confidence: 'confirmed' | 'inferred';
  event_at: string | null;
  source_ids: string[];
};
export type FragmentsResponse = { ok: true; fragments: ProfileFragment[]; generated_at: string };

export function listProfileFragments(): Promise<FragmentsResponse> {
  return request<FragmentsResponse>('/api/profile/fragments');
}

export function getSpatialLayout(page: string): Promise<SpatialLayoutResponse> {
  return request(`/api/spatial-layout?page=${encodeURIComponent(page)}`);
}

export function putSpatialLayout(
  page: string,
  items: { item_id: string; x: number; y: number }[],
  replace: boolean,
): Promise<{ ok: true; saved: number }> {
  return request(`/api/spatial-layout?page=${encodeURIComponent(page)}`, {
    method: 'PUT',
    body: JSON.stringify({ items, replace }),
  });
}

export function listEventsFor(
  ids: string[],
  opts: { since?: string; limit?: number } = {},
): Promise<EventListResponse> {
  const search = new URLSearchParams({ item_ids: ids.join(',') });
  if (opts.since) search.set('since', opts.since);
  if (opts.limit) search.set('limit', String(opts.limit));
  return request(`/api/events?${search.toString()}`);
}

export function listRelationsFor(ids: string[]): Promise<RelationListResponse> {
  const search = new URLSearchParams({ item_ids: ids.join(',') });
  return request(`/api/relations?${search.toString()}`);
}

export function getItem(id: string, opts: { trace?: boolean } = {}): Promise<ItemDetailResponse> {
  // `trace: true` records an 'opened' engagement event (the user opened the
  // detail). Plain reads (export, indexing) pass nothing and stay side-effect-free.
  const query = opts.trace ? '?trace=1' : '';
  return request<ItemDetailResponse>(`/api/items/${encodeURIComponent(id)}${query}`);
}

export function createItem(body: unknown): Promise<MutationResponse> {
  return request<MutationResponse>('/api/items', { method: 'POST', body: JSON.stringify(body) });
}

export function updateItem(id: string, body: unknown): Promise<MutationResponse> {
  return request<MutationResponse>(`/api/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteItem(id: string): Promise<DeleteItemResponse> {
  return request<DeleteItemResponse>(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createRelation(body: unknown): Promise<MutationResponse> {
  return request<MutationResponse>('/api/relations', { method: 'POST', body: JSON.stringify(body) });
}

/** G10 M2：撤销一条关系（「这条材料不再回答这个问题」）。 */
export function deleteRelation(id: string): Promise<{ ok: true; deleted: true }> {
  return request<{ ok: true; deleted: true }>(`/api/relations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listContexts(): Promise<ContextListResponse> {
  return request<ContextListResponse>('/api/contexts');
}

export function getContext(id: string): Promise<ContextDetailResponse> {
  return request<ContextDetailResponse>(`/api/contexts/${encodeURIComponent(id)}`);
}

export function createContext(body: unknown): Promise<MutationResponse> {
  return request<MutationResponse>('/api/contexts', { method: 'POST', body: JSON.stringify(body) });
}

export function updateContext(id: string, body: unknown): Promise<MutationResponse> {
  return request<MutationResponse>(`/api/contexts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteContext(id: string): Promise<{ ok: true; deleted: true }> {
  return request<{ ok: true; deleted: true }>(`/api/contexts/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function addContextMember(id: string, itemId: string): Promise<MutationResponse> {
  return request<MutationResponse>(`/api/contexts/${encodeURIComponent(id)}/members`, {
    method: 'POST',
    body: JSON.stringify({ item_id: itemId }),
  });
}

export function removeContextMember(id: string, itemId: string): Promise<MutationResponse> {
  return request<MutationResponse>(`/api/contexts/${encodeURIComponent(id)}/members`, {
    method: 'DELETE',
    body: JSON.stringify({ item_id: itemId }),
  });
}

export function listClusters(): Promise<ClusterListResponse> {
  return request<ClusterListResponse>('/api/clusters');
}

export function getCluster(id: string): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>(`/api/clusters/${encodeURIComponent(id)}`);
}

export function createCluster(body: unknown): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>('/api/clusters', { method: 'POST', body: JSON.stringify(body) });
}

export function updateCluster(id: string, body: unknown): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>(`/api/clusters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteCluster(id: string): Promise<DeleteClusterResponse> {
  return request<DeleteClusterResponse>(`/api/clusters/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function addClusterMember(id: string, itemId: string): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>(`/api/clusters/${encodeURIComponent(id)}/members`, {
    method: 'POST',
    body: JSON.stringify({ item_id: itemId }),
  });
}

export function removeClusterMember(id: string, itemId: string): Promise<ClusterDetailResponse> {
  return request<ClusterDetailResponse>(`/api/clusters/${encodeURIComponent(id)}/members`, {
    method: 'DELETE',
    body: JSON.stringify({ item_id: itemId }),
  });
}

/* LOCAL_SIM: schedules CRUD + run-now. */
export function listSchedules(): Promise<ScheduleListResponse> {
  return request('/api/schedules');
}

export function createSchedule(body: CreateScheduleBody): Promise<ScheduleDetailResponse> {
  return request('/api/schedules', { method: 'POST', body: JSON.stringify(body) });
}

export function updateSchedule(id: string, body: UpdateScheduleBody): Promise<ScheduleDetailResponse> {
  return request(`/api/schedules/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function deleteSchedule(id: string): Promise<ScheduleDeleteResponse> {
  return request(`/api/schedules/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function runSchedule(id: string): Promise<ScheduleRunResponse> {
  return request(`/api/schedules/${encodeURIComponent(id)}/run`, { method: 'POST' });
}

export function listProposals(status?: string): Promise<ProposalListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request<ProposalListResponse>(`/api/proposals${query}`);
}

export function createProposal(body: unknown): Promise<ProposalDetailResponse> {
  return request<ProposalDetailResponse>('/api/proposals', { method: 'POST', body: JSON.stringify(body) });
}

/** E2 — reject only. Acceptance stays per-proposal by design. */
export function rejectProposalsBulk(input: { kind?: string; ids?: string[] }): Promise<{ ok: true; rejected: number; ids: string[] }> {
  return request<{ ok: true; rejected: number; ids: string[] }>('/api/proposals/batch-reject', {
    method: 'POST', body: JSON.stringify(input),
  });
}

export function resolveProposal(id: string, status: 'accepted' | 'rejected'): Promise<ProposalDetailResponse> {
  return request<ProposalDetailResponse>(`/api/proposals/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export type IngestBatchResponse = { ok: true; source_id: string; imported: number; skipped: number; block_proposals: number };

/** 本地导入：走真采集管线（切块/归块提案），不是裸建 item。 */
export function ingestBatchLocal(body: { group: { client: string; project: string; session_id: string }; docs: { title?: string; content_text: string }[] }): Promise<IngestBatchResponse> {
  return request<IngestBatchResponse>('/api/ingest/batch', { method: 'POST', body: JSON.stringify(body) });
}

export function ingestUrl(url: string): Promise<UrlIngestResponse> {
  return request<UrlIngestResponse>('/api/ingest/url', { method: 'POST', body: JSON.stringify({ url }) });
}

export function listSources(): Promise<SourceListResponse> {
  return request<SourceListResponse>('/api/sources');
}

export function createSource(body: unknown): Promise<SourceDetailResponse> {
  return request<SourceDetailResponse>('/api/sources', { method: 'POST', body: JSON.stringify(body) });
}

export function updateSource(id: string, body: unknown): Promise<SourceDetailResponse> {
  return request<SourceDetailResponse>(`/api/sources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteSource(id: string): Promise<DeleteSourceResponse> {
  return request<DeleteSourceResponse>(`/api/sources/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function syncSource(id: string): Promise<SourceSyncResponse> {
  return request<SourceSyncResponse>(`/api/sources/${encodeURIComponent(id)}/sync`, { method: 'POST' });
}

export function proposeSuggestions(chunks: { title: string; content: string }[]): Promise<AgentSuggestResponse> {
  return request<AgentSuggestResponse>('/api/agent/propose', { method: 'POST', body: JSON.stringify({ chunks }) });
}

export function runDetect(): Promise<AgentDetectResponse> {
  return request<AgentDetectResponse>('/api/agent/detect', { method: 'POST' });
}

export type UserDTO = { id: string; name: string; created_at: string };
/** G9：view 只读 / edit 可写内容 / manage 裁决提案并管成员。 */
export type ShareRole = 'view' | 'edit' | 'manage';
export type ShareDTO = { cluster_id: string; user_id: string; name: string; role: ShareRole; created_at: string };
export type UserListResponse = { ok: true; users: UserDTO[] };
export type UserCreateResponse = { ok: true; user: UserDTO };
export type UserDeleteResponse = { ok: true; deleted: true };
export type ShareListResponse = { ok: true; shares: ShareDTO[] };

export function createUser(name: string): Promise<UserCreateResponse> {
  return request<UserCreateResponse>('/api/users', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function deleteUser(id: string): Promise<UserDeleteResponse> {
  return request<UserDeleteResponse>(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listUsers(): Promise<UserListResponse> {
  return request<UserListResponse>('/api/users');
}

export function listClusterShares(clusterId: string): Promise<ShareListResponse> {
  return request<ShareListResponse>(`/api/clusters/${encodeURIComponent(clusterId)}/shares`);
}

/** G10 M3：用项目材料起草项目定义（产出 project_brief 提案，不直接落库）。 */
export function draftProjectBrief(clusterId: string): Promise<MutationResponse> {
  return request<MutationResponse>(
    `/api/clusters/${encodeURIComponent(clusterId)}/brief`,
    { method: 'POST' },
  );
}

export type EntitiesResponse = { ok: true; proposal_id?: string; entities: number; relations: number; generated_by?: string; reason?: string };
export type ConflictsResponse = { ok: true; checked: number; conflicts: { cq_id: string; a: string; b: string; why: string }[]; created: number; reason?: string };

/** G10 M4：从项目材料抽实体地图（产出 entity_map 提案）。 */
export function proposeProjectEntities(clusterId: string): Promise<EntitiesResponse> {
  return request<EntitiesResponse>(`/api/clusters/${encodeURIComponent(clusterId)}/entities`, { method: 'POST' });
}

/** G10 M4：在能力问题的答案材料之间做冲突检测（产出 association 提案）。 */
export function detectProjectConflicts(clusterId: string): Promise<ConflictsResponse> {
  return request<ConflictsResponse>(`/api/clusters/${encodeURIComponent(clusterId)}/conflicts`, { method: 'POST' });
}

export function shareCluster(clusterId: string, body: { user_id?: string; name?: string; role: ShareRole }): Promise<ShareListResponse> {
  return request<ShareListResponse>(`/api/clusters/${encodeURIComponent(clusterId)}/shares`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function revokeClusterShare(clusterId: string, userId: string): Promise<{ ok: true; deleted: true }> {
  return request<{ ok: true; deleted: true }>(`/api/clusters/${encodeURIComponent(clusterId)}/shares/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

// PLAN-8: Meta Tags and User Profile (D-064/D-066)
export type TagDefinitionListResponse = { ok: true; definitions: TagDefinitionDTO[] };
export type TagDefinitionResponse = { ok: true; definition: TagDefinitionDTO };
export type TagValueListResponse = { ok: true; values: TagValueDTO[] };
export type TagValueResponse = { ok: true; value: TagValueDTO };
export type ProfileResponse = {
  ok: true;
  profile: {
    value: string;
    scope?: string;
    dimension?: string;
    confidence?: string;
    evidence?: { item_id: string | null; quote: string }[];
  }[];
  coverage?: { strong: string[]; thin: string[]; absent: string[] };
  freshness?: { last_evidence_at: string | null; stale: boolean };
};

export function listTagDefinitions(): Promise<TagDefinitionListResponse> {
  return request<TagDefinitionListResponse>('/api/tags/definitions');
}

export function createTagDefinition(body: { name: string; description?: string; group_ids?: string[] }): Promise<TagDefinitionResponse> {
  return request<TagDefinitionResponse>('/api/tags/definitions', { method: 'POST', body: JSON.stringify(body) });
}


export function listMetaGroups(): Promise<MetaGroupListResponse> {
  return request<MetaGroupListResponse>('/api/meta/groups');
}

export function setItemMetaParams(itemId: string, params: { key: string; value: string; value_type?: string }[]): Promise<MetaParamsResponse> {
  return request(`/api/items/${encodeURIComponent(itemId)}/meta-params`, { method: 'PUT', body: JSON.stringify({ params }) });
}

export function listTagValues(filter: { item_id?: string; definition_id?: string; owner_id?: string } = {}): Promise<TagValueListResponse> {
  const params = new URLSearchParams();
  if (filter.item_id) params.set('item_id', filter.item_id);
  if (filter.definition_id) params.set('definition_id', filter.definition_id);
  if (filter.owner_id) params.set('owner_id', filter.owner_id);
  const qs = params.toString();
  return request<TagValueListResponse>(`/api/tags/values${qs ? `?${qs}` : ''}`);
}

export function createTagValue(body: { definition_id: string; item_id?: string; value: string; scope?: string; confirmed?: boolean }): Promise<TagValueResponse> {
  return request<TagValueResponse>('/api/tags/values', { method: 'POST', body: JSON.stringify(body) });
}

export function setTagValueConfirmed(id: string, confirmed: boolean): Promise<TagValueResponse> {
  return request<TagValueResponse>(`/api/tags/values/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ confirmed }),
  });
}

export function deleteTagValue(id: string): Promise<{ ok: true; deleted: true }> {
  return request<{ ok: true; deleted: true }>(`/api/tags/values/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getProfile(): Promise<ProfileResponse> {
  return request<ProfileResponse>('/api/profile');
}

// Settings UI: runtime LLM provider configuration (the key is write-only)
export type LlmPublicConfig = { provider: string; base_url: string; model: string; key_set: boolean; key_hint: string; key_status: Record<string, boolean>; key_verified: boolean; verified_at: string | null };
export type LlmConfigResponse = { ok: true; config: LlmPublicConfig };
export type LlmCheckResponse = { ok: true; model: string; ms: number; reply: string };

export function getLlmConfig(): Promise<LlmConfigResponse> {
  return request<LlmConfigResponse>('/api/llm/config');
}

export function updateLlmConfig(body: { provider?: string; base_url?: string; model?: string; api_key?: string }): Promise<LlmConfigResponse> {
  return request<LlmConfigResponse>('/api/llm/config', { method: 'PATCH', body: JSON.stringify(body) });
}

export async function checkLlm(): Promise<LlmCheckResponse> {
  /* M1 测试连接：真探针（ping 模型），成功广播 ok 健康事件（Composer 状态灯）。 */
  const r = await request<LlmCheckResponse>('/api/llm/check', { method: 'POST' });
  window.dispatchEvent(new CustomEvent('gsc-llm-health', { detail: 'ok' }));
  return r;
}

// LLM cost accounting: factual token totals + labelled USD estimate.
export type LlmUsageResponse = {
  ok: true;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    estimated_usd: number;
    price_note: string;
    models: Record<string, { prompt_tokens: number; completion_tokens: number }>;
  };
};

export function getLlmUsage(): Promise<LlmUsageResponse> {
  return request<LlmUsageResponse>('/api/llm/usage');
}

// Web Intelligence MVP: explicit URL capture → task → extract → persist + proposals.
export type CaptureResponse = {
  ok: true;
  task_id: string;
  status: string;
  fetched: number;
  imported: number;
  proposals: number;
};
export function captureUrl(url: string): Promise<CaptureResponse> {
  return request<CaptureResponse>('/api/capture', { method: 'POST', body: JSON.stringify({ url }) });
}

// Capture center: recent capture tasks with real processing stages.
export type CaptureTaskDTO = {
  id: string;
  url: string;
  kind: string;
  status: string;
  stage: string;
  retry_count: number;
  last_error: string;
  created_at: string;
  completed_at: string | null;
};
export type CaptureTaskListResponse = { ok: true; tasks: CaptureTaskDTO[] };

export function listCaptureTasks(): Promise<CaptureTaskListResponse> {
  return request<CaptureTaskListResponse>('/api/capture');
}

// Token / Agent access management (T301): list + create + revoke PAT access.
export type TokenSummary = { id: string; name: string; scope: 'read' | 'rw'; userId: string; created_at: string };
export type TokenListResponse = { ok: true; tokens: TokenSummary[] };
export type TokenCreateResponse = { ok: true; id: string; token: string; name: string; scope: 'read' | 'rw' };

// M-2: MCP onboarding metadata (shared tool registry; no secrets).
export type McpMetaTool = { name: string; description: string; inputSchema: Record<string, unknown>; annotations?: Record<string, boolean> };
export type McpMetaResponse = {
  ok: true;
  server: { name: string; version: string };
  command: string;
  env: { name: string; required: boolean; example: string }[];
  tools: McpMetaTool[];
};

export function getMcpMeta(): Promise<McpMetaResponse> {
  return request<McpMetaResponse>('/api/meta/mcp');
}

// SEMANTIC_TITLE_PLAN: outline nodes + on-demand semantic titles.
export type OutlineNodeDTO = {
  id: string;
  path: string;
  level: number;
  start: number;
  end: number;
  title: string;
  nameOrigin: 'rule' | 'agent' | 'user';
};
export type OutlineResponse = { ok: true; outline: OutlineNodeDTO[]; pending_paths: string[] };
export type OutlineEnsureResponse = { ok: true; outline: OutlineNodeDTO[]; proposed: number; pending_paths: string[] };

export function listOutline(itemId: string): Promise<OutlineResponse> {
  return request(`/api/items/${itemId}/outline`);
}

export function ensureOutlineTitles(itemId: string): Promise<OutlineEnsureResponse> {
  return request(`/api/items/${itemId}/outline/ensure-titles`, { method: 'POST', body: JSON.stringify({}) });
}

/* PAYMENT_SYSTEM_PLAN — billing (v4 prices, PRICING_PLAN.md). */
export type BillingPlanDTO = { id: string; price_usd_cents: number; bt_gb: number; ac: number; seats: number; period_days: number };
export type BillingPlansResponse = {
  ok: true;
  plans: BillingPlanDTO[];
  usage_rates: {
    standard: { bt_per_gb_cents: number; ac_per_1000_cents: number };
    subscriber: { bt_per_gb_cents: number; ac_per_1000_cents: number };
    max_business: { bt_per_gb_cents: number; ac_per_1000_cents: number };
  };
  channels: string[];
};
export type EntitlementDTO = {
  plan: string; status: string;
  bt_allowance_bytes: number; ac_allowance: number; period_end: string;
  used_bt_bytes: number; used_ac: number; bt_ratio: number; ac_ratio: number;
};
export type BillingEntitlementResponse = { ok: true; entitlement: EntitlementDTO | null };
export type BillingCheckoutResponse = { ok: true; approve_url: string; order_id: string; provider_order_id?: string };

/* B — balance + usage (CREDITS_PLAN §11.3). Three balances are never merged. */
export type AcBalanceDTO = {
  plan: string; period_start: string | null; period_end: string | null;
  subscription_allowance: number; used_this_period: number;
  subscription_remaining: number; pack_balance: number; available: number;
  source: 'subscription' | 'free_default' | 'pack_only';
};
export type BillingBalanceResponse = { ok: true; balance: AcBalanceDTO };
export type UsageRowDTO = {
  id: string; kind: 'bt' | 'ac'; amount: number;
  provider: string | null; model: string | null;
  request_id: string | null; created_at: string;
};
export type BillingUsageResponse = { ok: true; usage: UsageRowDTO[]; next_cursor: string | null };

export function getBillingPlans(): Promise<BillingPlansResponse> {
  return request<BillingPlansResponse>('/api/billing/plans');
}
export function getBillingEntitlement(): Promise<BillingEntitlementResponse> {
  return request<BillingEntitlementResponse>('/api/billing/entitlement');
}
export type BillingCaptureResponse = { ok: true; order_id: string; status: string; already_done?: boolean };
export function captureBillingOrder(input: { order_id?: string; provider_order_id?: string }): Promise<BillingCaptureResponse> {
  return request<BillingCaptureResponse>('/api/billing/capture', { method: 'POST', body: JSON.stringify(input) });
}

export function getBillingBalance(): Promise<BillingBalanceResponse> {
  return request<BillingBalanceResponse>('/api/billing/balance');
}
export function getBillingUsage(opts: { limit?: number; cursor?: string; kind?: 'bt' | 'ac' } = {}): Promise<BillingUsageResponse> {
  const qs = new URLSearchParams();
  if (opts.limit) qs.set('limit', String(opts.limit));
  if (opts.cursor) qs.set('cursor', opts.cursor);
  if (opts.kind) qs.set('kind', opts.kind);
  return request<BillingUsageResponse>(`/api/billing/usage${qs.size ? `?${qs}` : ''}`);
}
export function createBillingCheckout(planId: string, kind: 'subscription' | 'credit_pack' = 'subscription'): Promise<BillingCheckoutResponse> {
  return request<BillingCheckoutResponse>('/api/billing/checkout', { method: 'POST', body: JSON.stringify({ plan_id: planId, kind }) });
}

export function listTokens(): Promise<TokenListResponse> {
  return request<TokenListResponse>('/api/tokens');
}
export function createToken(name: string, scope: 'read' | 'rw'): Promise<TokenCreateResponse> {
  return request<TokenCreateResponse>('/api/tokens', { method: 'POST', body: JSON.stringify({ name, scope }) });
}
export function revokeToken(id: string): Promise<{ ok: true; deleted: true }> {
  return request<{ ok: true; deleted: true }>(`/api/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** G10 M5：取项目导出（含三项自检与 markdown）。自检不通过时 ready=false。 */
export function getProjectExport(clusterId: string, opts?: { narrative?: boolean }): Promise<ProjectExportResponse> {
  const q = opts?.narrative ? '?narrative=1' : '';
  return request<ProjectExportResponse>(`/api/clusters/${encodeURIComponent(clusterId)}/export${q}`);
}

/* D-128：上传资料（multipart）。不走 request()——它强制 JSON content-type，
   而 multipart 的 boundary 必须由浏览器自己加。 */
export type UploadedAsset = {
  id: string;
  title: string;
  mime: string;
  size: number;
  class: 'image' | 'document' | 'text' | 'table' | 'audio' | 'video' | 'archive' | 'other';
  preview: 'image' | 'text' | 'none';
  retention: 'keep' | 'derive-then-discard';
  done_processors: string[];
  pending_processors: string[];
  file_url: string;
  original_state: 'kept' | 'discarded';
};
export type UploadRejection = { filename: string; reason: string; detail?: string };
export type UploadResponse = { ok: true; items: UploadedAsset[]; rejected: UploadRejection[] };

export async function uploadFiles(files: File[], opts: { clusterId?: string } = {}): Promise<UploadResponse> {
  const form = new FormData();
  for (const file of files) form.append('files', file, file.name);
  if (opts.clusterId) form.append('cluster_id', opts.clusterId);
  const res = await fetch('/api/ingest/file', { method: 'POST', body: form });
  const body = (await res.json()) as UploadResponse | (ApiError & { ok: false });
  if (!res.ok || body.ok === false) {
    throw new Error((body as { message?: string }).message ?? `HTTP ${res.status}`);
  }
  return body as UploadResponse;
}


/* ── Automations (AUTOMATIONS_BACKEND_PLAN B1–B4) ── */
export type AutomationDTO = {
  id: string; name: string; description: string;
  category: 'gsc_pipeline' | 'news' | 'research' | 'productivity';
  trigger: 'schedule' | 'on_material' | 'on_conflict' | 'manual';
  cron_expr: string; schedule_label: string;
  target_cluster_id: string | null; instruction: string;
  status: 'active' | 'paused'; last_run_at: string | null;
  proposal_count: number; created_at: string; updated_at: string;
};
export type AutomationTemplateDTO = {
  id: string; name: string; description: string;
  category: AutomationDTO['category']; default_trigger: AutomationDTO['trigger'];
  schedule_label: string; instruction: string; icon: string; tint: string;
};
export type AutomationRunDTO = {
  id: string; automation_id: string; trigger: string;
  status: 'running' | 'completed' | 'failed';
  steps: string[]; summary: string; proposal_id: string | null;
  error: string; started_at: string; finished_at: string | null;
};
export type AutomationsResponse = { ok: true; automations: AutomationDTO[] };
export type AutomationTemplatesResponse = { ok: true; templates: AutomationTemplateDTO[] };
export type AutomationResponse = { ok: true; automation: AutomationDTO };
export type AutomationRunsResponse = { ok: true; runs: AutomationRunDTO[] };
export type AutomationRunResponse = { ok: true; run: AutomationRunDTO; proposal_id: string | null };
export type RecentEntryDTO = {
  id: string; kind: 'raw' | 'object' | 'cluster' | 'context';
  title: string; updated_at: string; cluster_id: string | null;
};
export type RecentResponse = { ok: true; recent: RecentEntryDTO[]; next_cursor: string | null };

export function listAutomations(): Promise<AutomationsResponse> {
  return request<AutomationsResponse>('/api/automations');
}
export function listAutomationTemplates(): Promise<AutomationTemplatesResponse> {
  return request<AutomationTemplatesResponse>('/api/automations/templates');
}
export function createAutomation(input: { template_id?: string; name?: string; instruction?: string; target_cluster_id?: string | null }): Promise<AutomationResponse> {
  return request<AutomationResponse>('/api/automations', { method: 'POST', body: JSON.stringify(input) });
}
export function patchAutomation(id: string, patch: Partial<Pick<AutomationDTO, 'name' | 'status' | 'instruction' | 'cron_expr' | 'target_cluster_id'>>): Promise<AutomationResponse> {
  return request<AutomationResponse>(`/api/automations/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
}
export function deleteAutomation(id: string): Promise<{ ok: true; deleted: boolean }> {
  return request<{ ok: true; deleted: boolean }>(`/api/automations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export function listAutomationRuns(id: string): Promise<AutomationRunsResponse> {
  return request<AutomationRunsResponse>(`/api/automations/${encodeURIComponent(id)}/runs`);
}
export function runAutomationNow(id: string): Promise<AutomationRunResponse> {
  return request<AutomationRunResponse>(`/api/automations/${encodeURIComponent(id)}/run`, { method: 'POST', body: '{}' });
}
export function listRecent(opts: { scope?: 'all' | 'raw' | 'object' | 'cluster' | 'context'; limit?: number; cursor?: string } = {}): Promise<RecentResponse> {
  const qs = new URLSearchParams();
  if (opts.scope) qs.set('scope', opts.scope);
  if (opts.limit) qs.set('limit', String(opts.limit));
  if (opts.cursor) qs.set('cursor', opts.cursor);
  return request<RecentResponse>(`/api/recent${qs.size ? `?${qs}` : ''}`);
}
