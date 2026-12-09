/**
 * MCP tool registry (M-1) — the single source of truth for the GSC MCP tool
 * surface. Shared by the stdio server (mcp/index.ts) and the HTTP API
 * (GET /api/meta/mcp) so the Settings UI can never drift from tools/list.
 */

export type McpAnnotations = {
  readOnlyHint?: boolean;
  idempotentHint?: boolean;
  destructiveHint?: boolean;
  openWorldHint?: boolean;
};

export type McpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: McpAnnotations;
};

export const MCP_SERVER_INFO = { name: 'gsc-mcp', version: '0.3.1' } as const;

/* AGENT_INTEGRATION_RESEARCH P1 — resource templates. Static resources stay in
   index.ts; templates are shared here so /api/meta/mcp cannot drift. */
export type McpResourceTemplate = {
  uriTemplate: string;
  name: string;
  description: string;
  mimeType: string;
};

export const MCP_RESOURCE_TEMPLATES: McpResourceTemplate[] = [
  { uriTemplate: 'gsc://cluster/{id}', name: 'Cluster profile', description: 'One cluster four-asks + boundary projection', mimeType: 'application/json' },
  { uriTemplate: 'gsc://context/{id}', name: 'Context profile', description: 'One context four-asks + boundary projection', mimeType: 'application/json' },
  { uriTemplate: 'gsc://item/{id}', name: 'GSC item', description: 'One raw/object item with provenance and relations', mimeType: 'application/json' },
];

/* Structured output schemas. Projection geometry is shared by cluster/context
   (E5); profile is the confirmed-only D-066 read face. */
const PROFILE_PROJECTION_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    profile: {
      type: 'object',
      properties: {
        id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' },
        four_asks: {
          type: 'object',
          properties: {
            info: { type: 'string' },
            trajectory: { type: 'array', items: { type: 'string' } },
            vision: { type: 'object', properties: { value: { type: 'string' }, note: { type: 'string' } } },
            position: { type: 'object', properties: { values: { type: ['array', 'null'], items: { type: 'string' } }, note: { type: 'string' } } },
          },
          required: ['info', 'trajectory', 'vision', 'position'],
        },
        members: { type: 'array', items: { type: 'object' } },
        relations: { type: 'array', items: { type: 'object' } },
        boundary: { type: 'object', properties: { coverage: { type: 'object' }, freshness: { type: 'object' }, scope: { type: 'object' } } },
      },
      required: ['id', 'four_asks', 'boundary'],
    },
  },
  required: ['ok', 'profile'],
} as const;

const USER_PROFILE_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    profile: { type: 'array', items: { type: 'object', properties: { value: { type: 'string' }, scope: { type: 'string' } }, required: ['value', 'scope'] } },
  },
  required: ['ok', 'profile'],
} as const;

export const MCP_STRUCTURED_TOOLS = new Set(['gsc_get_cluster', 'gsc_get_context', 'gsc_get_user_profile', 'gsc_assemble_context']);

/** P4: long-running operations opt into the Tasks extension per request. */
export const TASK_CAPABLE_TOOLS = new Set(['gsc_draft_brief']);

const READ_ONLY: McpAnnotations = { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false };

export const MCP_TOOLS: McpTool[] = [
  {
    name: 'gsc_get_chunk',
    description: 'Retrieve one GSC chunk (information unit) by id, with provenance, relations and history.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_list_chunks',
    description: 'List/search GSC chunks. Optional filters: type (e.g. raw.document, object.concept), domain, q (substring); plus limit/cursor for paging.',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string' },
        domain: { type: 'string' },
        q: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
        cursor: { type: 'string' },
      },
    },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_search',
    description: 'Full-text search across chunk titles, bodies, tag values, clusters and contexts. Returns grouped hits with snippets.',
    inputSchema: {
      type: 'object',
      properties: { q: { type: 'string', minLength: 1 } },
      required: ['q'],
    },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_browse_clusters',
    description: 'List GSC clusters (related-information groups) with member counts.',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'integer', minimum: 1, maximum: 200 }, cursor: { type: 'string' } },
    },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_get_cluster',
    description: 'Get one cluster (related-information group) with its member chunk ids and ownership/role.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    outputSchema: PROFILE_PROJECTION_SCHEMA,
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_browse_contexts',
    description: 'List GSC context views (purpose-oriented assemblies).',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'integer', minimum: 1, maximum: 200 }, cursor: { type: 'string' } },
    },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_get_context',
    description: 'Get one context view with its explicit member ids.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    outputSchema: PROFILE_PROJECTION_SCHEMA,
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_get_user_profile',
    description: 'Read the user profile: user-confirmed values on the User Profile dimension (technical background, coding preferences, working style). Confirmed-only, per PLAN-8 D-066.',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: USER_PROFILE_SCHEMA,
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_watch_changes',
    description: 'Pull a summary of changes since a timestamp (cluster-level: cluster/members/content). Returns NO content — call gsc_get_cluster to refresh. Respects the per-agent quiet period.',
    inputSchema: {
      type: 'object',
      properties: {
        since: { type: 'string', description: 'ISO timestamp of your last read' },
        cluster_ids: { type: 'array', items: { type: 'string' } },
        agent: { type: 'string', description: 'Agent name used for the subscription quiet period' },
      },
      required: ['since'],
    },
    annotations: READ_ONLY,
  },
  {
    name: 'gsc_draft_brief',
    description: 'Draft a project definition (brief) from a cluster materials. Returns a task handle when the client opts into the Tasks extension; otherwise runs synchronously. Produces a proposal only — never writes a confirmed brief.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    annotations: { readOnlyHint: false, idempotentHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'gsc_propose',
    description: 'Propose an organization change (semantic_name/classification/meta_tag/association/cluster). Proposals await human review; nothing is written directly.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['semantic_name', 'classification', 'meta_tag', 'association', 'cluster'] },
        target_id: { type: 'string' },
        proposed_value: { type: 'string' },
        rationale: { type: 'string' },
        related_id: { type: 'string' },
      },
      required: ['kind', 'target_id', 'proposed_value'],
    },
    // Non-destructive (creates a reviewable proposal) but not read-only and not idempotent.
    annotations: { readOnlyHint: false, idempotentHint: false, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'gsc_assemble_context',
    description: 'Assemble a task-aware, explainable Context Pack from GSC long-term information. Read-only: each member carries a reason, high-relevance rejects carry a why_not, and the pack declares what is missing / not covered.',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'The task in natural language' },
        cluster_id: { type: 'string', description: 'Optional: restrict the primary scope to one cluster' },
        context_id: { type: 'string', description: 'Optional: restrict the primary scope to one context view' },
        budget_max: { type: 'number', description: 'Character budget (default 8000)' },
      },
      required: ['task'],
    },
    annotations: READ_ONLY,
  },
];
