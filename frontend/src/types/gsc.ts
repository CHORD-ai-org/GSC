import type { RelationKind } from '../api/contracts';

export type UserRole = 'owner' | 'editor' | 'viewer';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  initial: string;
  color: string;
  bio: string;
}

export type RawItemKind = 'document' | 'conversation' | 'file' | 'evidence';
export type StructuredItemKind =
  | 'concept'
  | 'decision'
  | 'hypothesis'
  | 'cq'
  | 'methodology'
  | 'evidence_reference';
export type ItemKind = RawItemKind | StructuredItemKind;

export type AxisType = '信息' | '轨迹' | '方向' | '立场';

export interface ItemRelation {
  targetId: string;
  label: string;
  /** FI-2b：后端关系类型（derived_from / references / …）。旧数据可能缺失。 */
  kind?: RelationKind;
}

export type MaterialStorageMode =
  | 'standard_raw'
  | 'cloud_visual'
  | 'canonical_doc'
  | 'ephemeral_pending_purge';

export type PipelinePresetId =
  | 'fact_brief'
  | 'interview_evidence'
  | 'product_decision'
  | 'data_digest';

export interface CloudAssetMeta {
  uri: string;
  previewDataUrl?: string;
  mimeType: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
  originalFileName: string;
  isSvg?: boolean;
}

export interface PipelineTransformMeta {
  pipelineId: PipelinePresetId;
  pipelineName: string;
  canonicalTemplate: string;
  originalFileName: string;
  originalSizeBytes: number;
  purgedRawAt?: string;
}

export interface Item {
  id: string;
  title: string;
  category: 'raw' | 'object';
  kind: ItemKind;
  domain: string;
  axis?: AxisType;
  sourceName: string;
  sourceType: string;
  summary: string;
  content: string;
  tags: string[];
  clusterIds: string[];
  /** Fields for structured objects */
  fields?: Record<string, string>;
  relations?: ItemRelation[];
  /** CQ-specific links to supporting raw item IDs */
  evidenceItemIds?: string[];
  createdAt: string;
  lastTouchedAt: string;
  authorId: string;
  /** FI-2e：后端乐观锁版本号（种子条目没有）。 */
  version?: number;
  /** Tiered governance: lightweight auto-captured or quick-dropped draft */
  isDraft?: boolean;
  /** Source web URL for browser extension deduplication and jump-back */
  sourceUrl?: string;
  /** Dual-track intake storage classification */
  storageMode?: MaterialStorageMode;
  cloudAsset?: CloudAssetMeta;
  pipelineMeta?: PipelineTransformMeta;
}

export type ClusterTemplateId = 'research' | 'takeover' | 'handoff' | 'contrast' | 'blank';

export interface CapabilityQuestion {
  id: string;
  axis: AxisType;
  prompt: string;
  supportingItemIds: string[];
  answerSummary?: string;
}

export interface ClusterMember {
  userId: string;
  role: UserRole;
}

export type ProjectHomePreset = 'workspace' | 'editorial' | 'blueprint' | 'executive';
export type ProjectHomeDensity = 'airy' | 'compact';
export type ProjectHomeAccent = 'tau' | 'teal' | 'indigo' | 'amber' | 'slate';
export type ProjectHomeSectionId = 'brief' | 'actions' | 'consensus' | 'pulse';

export interface ProjectHomeStyle {
  preset: ProjectHomePreset;
  density: ProjectHomeDensity;
  accent: ProjectHomeAccent;
  sectionOrder: ProjectHomeSectionId[];
  heroNote?: string;
  styledBy?: string;
  updatedAt?: string;
}

export interface Cluster {
  id: string;
  name: string;
  definition: string;
  symbol: 'mattress' | 'agent' | 'workflow' | 'novbee' | 'course' | 'default';
  tintHex: string;
  darkTintHex: string;
  members: ClusterMember[];
  itemIds: string[];
  selectedSourceIds: string[];
  needsRecompute: boolean;
  questions: CapabilityQuestion[];
  sharedPublic: boolean;
  lastTouchedAt: string;
  homeStyle?: ProjectHomeStyle;
}

export type ProposalType =
  | 'group'
  | 'rename'
  | 'tag'
  | 'definition'
  | 'style'
  | 'pipeline_doc'
  | 'portrait'
  | 'plan_patch';
export type ProposalStatus = 'pending' | 'accepted' | 'rejected';

export type PortraitFragmentKind = 'rule' | 'trait';

export type PersonalTopicCategory =
  | 'interests'
  | 'goals'
  | 'preferences'
  | 'patterns'
  | 'background';

export type PersonalOrigin = 'explicit' | 'inferred';

export type PersonalNodeStatus = 'confirmed' | 'proposed' | 'outdated' | 'rejected';

export type PersonalRelationType =
  | 'belongs_to'
  | 'related_to'
  | 'supported_by'
  | 'evolved_from';

export interface PersonalRelation {
  targetId: string;
  type: PersonalRelationType;
  note?: string;
}

export interface PersonalHistoryEntry {
  id: string;
  timestamp: string;
  event: string;
  status: PersonalNodeStatus;
}

export interface ProposedPortraitPayload {
  clusterLabel: string;
  title?: string;
  assertion: string;
  whyUnderstood?: string;
  kind: PortraitFragmentKind;
  topicCategory?: PersonalTopicCategory;
  origin?: PersonalOrigin;
  axis?: AxisType;
  evidenceItemId?: string;
}

export interface ProposedCanonicalDocPayload {
  title: string;
  summary: string;
  content: string;
  domain: string;
  axis: AxisType;
  kind: ItemKind;
  tags: string[];
  fields: Record<string, string>;
  pipelineId: PipelinePresetId;
  pipelineName: string;
  canonicalTemplate: string;
  ephemeralRawItemId: string;
  originalFileName: string;
  originalSizeBytes: number;
  sourceUrl?: string;
}

export interface ProposedPlanPatchPayload {
  chatId: string;
  planBlockId: string;
  ops: PlanPatchOp[];
  diffEntries: PlanDiffEntry[];
}

export interface Proposal {
  id: string;
  type: ProposalType;
  typeLabel: string;
  title: string;
  reason: string;
  impactScope: string;
  targetClusterId?: string;
  targetItemId?: string;
  proposedValue: string;
  /** Optional proposed questions when accepting a definition draft */
  proposedQuestions?: CapabilityQuestion[];
  /** Optional proposed project home visual style */
  proposedHomeStyle?: ProjectHomeStyle;
  /** Optional canonical structured doc produced by normalization pipeline (purges raw on accept) */
  proposedCanonicalDoc?: ProposedCanonicalDocPayload;
  /** Optional portrait rule/trait assertion proposal */
  proposedPortrait?: ProposedPortraitPayload;
  /** Optional plan graph patch requiring user confirmation */
  proposedPlanPatch?: ProposedPlanPatchPayload;
  /** Optional field-level suggestion details for Objects view */
  fieldKey?: string;
  status: ProposalStatus;
  qualityNote?: 'low_confidence';
  createdAt: string;
}

export interface TraceEvent {
  id: string;
  clusterId?: string;
  itemId?: string;
  actorId: string;
  actorName: string;
  narrative: string;
  sourceIcon: ItemKind;
  createdAt: string;
}

export interface ChatSourceRef {
  itemId: string;
  title: string;
  excerpt: string;
}

export interface PlanStep {
  id: string;
  title: string;
  detail: string;
  status: 'done' | 'active' | 'pending' | 'undone';
  canUndo?: boolean;
}

export type PlanStageKind = 'collect' | 'synthesize' | 'compose' | 'confirm';
export type PlanStageStatus = 'pending' | 'running' | 'awaiting_user' | 'done' | 'failed';

export interface StageComment {
  id: string;
  stageId: string;
  authorName: string;
  body: string;
  createdAt: string;
  patchId?: string;
}

export type PlanPatchOpKind = 'add_stage' | 'update_stage' | 'remove_stage' | 'move_stage';

export interface PlanPatchOp {
  id: string;
  opHash: string;
  op: PlanPatchOpKind;
  targetStageId?: string;
  phase?: string;
  kind?: PlanStageKind;
  name?: string;
  assumption?: string;
  acceptance?: string;
  steps?: string[];
  moveDirection?: 'up' | 'down';
  sourceComment?: string;
  summary: string;
  requiresProposal?: boolean;
}

export interface PlanDiffFieldChange {
  field: string;
  before?: string;
  after?: string;
}

export interface PlanDiffEntry {
  opId: string;
  op: PlanPatchOpKind;
  stageId?: string;
  stageName: string;
  phase: string;
  fieldChanges: PlanDiffFieldChange[];
  requiresProposal: boolean;
  applied: boolean;
  proposalId?: string;
}

export interface PlanNode {
  id: string;
  phase: string;
  kind: PlanStageKind;
  name: string;
  steps: string[];
  assumption?: string;
  acceptance?: string;
  acceptanceChecked?: boolean;
  status: PlanStageStatus;
  reversible?: boolean;
  checkpointId?: string;
  comments?: StageComment[];
  updatedBy?: string;
  updatedAt?: string;
}

export type UiFlowIntent = 'collect' | 'review' | 'choose' | 'confirm' | 'note' | 'reference';

export type CatalogComponentId =
  | 'form.fields'
  | 'table.review'
  | 'choice.single'
  | 'choice.multi'
  | 'confirm.write'
  | 'callout.note'
  | 'chips.refs';

export type CatalogConfirmAction =
  | 'meta_tag'
  | 'meta_rename'
  | 'cluster_group'
  | 'cluster_definition'
  | 'cluster_style'
  | 'portrait_assert'
  | 'canonical_doc'
  | 'pending_definition';

export interface UiFlowFormField {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select' | 'toggle';
  value: string | boolean;
  options?: string[];
  required?: boolean;
  placeholder?: string;
}

export interface UiFlowReviewRow {
  key: string;
  label: string;
  value: string;
  previous?: string;
  editable: boolean;
}

export interface UiFlowChoiceOption {
  id: string;
  label: string;
  detail?: string;
}

export interface UiFlowConfirmProposalItem {
  kind: CatalogConfirmAction;
  arg: string;
  label: string;
  before?: string;
  after: string;
}

export type UiFlowNode =
  | {
      key: string;
      intent: 'collect';
      component: 'form.fields';
      props: {
        fields: UiFlowFormField[];
      };
    }
  | {
      key: string;
      intent: 'review';
      component: 'table.review';
      props: {
        rows: UiFlowReviewRow[];
      };
    }
  | {
      key: string;
      intent: 'choose';
      component: 'choice.single' | 'choice.multi';
      props: {
        options: UiFlowChoiceOption[];
        selectedIds: string[];
        min?: number;
        max?: number;
        truncatedCount?: number;
      };
    }
  | {
      key: string;
      intent: 'confirm';
      component: 'confirm.write';
      props: {
        proposals: UiFlowConfirmProposalItem[];
        diffSummary?: string;
        acknowledged: boolean;
        reversible?: boolean;
        submitted?: boolean;
      };
    }
  | {
      key: string;
      intent: 'note';
      component: 'callout.note';
      props: {
        text: string;
        tone: 'info' | 'warn' | 'error' | 'checkin';
        actions?: Array<{ id: 'continue' | 'review' | 'stop'; label: string }>;
        resolvedAction?: 'continue' | 'review' | 'stop';
      };
    }
  | {
      key: string;
      intent: 'reference';
      component: 'chips.refs';
      props: {
        itemIds: string[];
        filteredOutCount?: number;
      };
    };

export interface UiFlowSpec {
  id: string;
  specVersion: 'ui-v1';
  catalogVersion: 'cat-2026-12';
  title: string;
  stageId?: string;
  status: 'draft' | 'active' | 'done' | 'abandoned';
  degraded: boolean;
  degradeReasons: string[];
  nodes: UiFlowNode[];
  rawDsl?: string;
}

export type UiFlowEventKind = 'change' | 'select' | 'confirm' | 'cancel';

export interface UiFlowEvent {
  id: string;
  uiflowId: string;
  nodeKey: string;
  eventKind: UiFlowEventKind;
  value: string;
  createdAt: string;
}

export interface TaskCheckpoint {
  id: string;
  chatId: string;
  planBlockId: string;
  stageId: string;
  stageName: string;
  stateHash: string;
  reversible: boolean;
  label: string;
  createdAt: string;
  snapshot: {
    planNodes: PlanNode[];
    planVersion: number;
    planTitle?: string;
    uiSpecs: Record<string, UiFlowSpec>;
    chatStatus: ChatSession['status'];
  };
}

export type ChatBlockType =
  | 'user'
  | 'plan'
  | 'uiflow'
  | 'note'
  | 'tool_trace'
  | 'comparison'
  | 'object_preview'
  | 'checklist'
  | 'artifact'
  | 'proposal'
  | 'result'
  | 'error'
  | 'undo';

export type MentionKind = 'cluster' | 'raw' | 'object' | 'proposal' | 'companion' | 'item';

export interface ChatMentionRef {
  id: string;
  label: string;
  kind: MentionKind;
  itemKind?: ItemKind;
  subLabel?: string;
  badgeText?: string;
  clusterId?: string;
}

export interface ChatToolCall {
  id: string;
  tool: string;
  scope: string;
  resultSummary: string;
  hitCount?: number;
  latencyMs: number;
  status: 'ok' | 'warn';
}

export interface ChatComparisonRow {
  metric: string;
  leftValue: string;
  rightValue: string;
  winner?: 'left' | 'right' | 'tie';
  note?: string;
}

export interface ChatComparisonMatrix {
  title: string;
  subtitle?: string;
  columns: [string, string];
  rows: ChatComparisonRow[];
  verdictSummary?: string;
}

export interface ChatObjectPreviewField {
  key: string;
  value: string;
  previous?: string;
  changed?: boolean;
}

export interface ChatObjectPreview {
  itemId?: string;
  kind: StructuredItemKind;
  axis?: AxisType;
  title: string;
  summary: string;
  fields: ChatObjectPreviewField[];
  relationsCount?: number;
}

export interface ChatChecklistItem {
  id: string;
  label: string;
  detail?: string;
  checked: boolean;
  priority?: 'required' | 'recommended';
}

export interface ChatChecklistCard {
  title: string;
  subtitle?: string;
  items: ChatChecklistItem[];
}

export interface ChatCodeArtifact {
  title: string;
  format: 'markdown' | 'json' | 'yaml';
  filename?: string;
  body: string;
  savedItemId?: string;
}

export interface ChatBlock {
  id: string;
  type: ChatBlockType;
  createdAt: string;
  /** User message */
  text?: string;
  mentions?: ChatMentionRef[];
  /** Borderless companion prose statement (ChatGPT-style reading stream) */
  assistantText?: string;
  companionId?: 'comp_tau' | 'comp_gamma';
  isStreaming?: boolean;
  stopped?: boolean;
  /** Sources attached above Agent answers */
  sources?: ChatSourceRef[];
  noSourceReason?: boolean;
  /** Plan block (v2 + v3.1 hierarchical plan graph) */
  planTitle?: string;
  planVersion?: number;
  goalType?: string;
  steps?: PlanStep[];
  planNodes?: PlanNode[];
  authorizedAt?: string;
  authorizedBy?: string;
  appliedPatchHashes?: string[];
  checkpoints?: TaskCheckpoint[];
  /** Catalog UI Flow & Mixed-initiative Check-in note block (v3.2 + v3.3) */
  uiFlow?: UiFlowSpec;
  uiEvents?: UiFlowEvent[];
  noteCheckIn?: boolean;
  /** Rich collaborative demo artifacts */
  toolCalls?: ChatToolCall[];
  comparison?: ChatComparisonMatrix;
  objectPreview?: ChatObjectPreview;
  checklist?: ChatChecklistCard;
  artifact?: ChatCodeArtifact;
  followUps?: string[];
  /** Proposal block */
  proposalId?: string;
  /** Result block */
  resultTitle?: string;
  resultDetail?: string;
  resultStatus?: 'applied' | 'skipped' | 'created';
  targetRoute?: string;
  /** Error block */
  errorReason?: string;
  errorSuggestion?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  clusterId?: string;
  status: 'completed' | 'awaiting_verdict' | 'thinking' | 'streaming' | 'error';
  updatedAt: string;
  blocks: ChatBlock[];
}

export interface SyncSource {
  id: string;
  name: string;
  type: string;
  lastSyncedAt: string;
  status: 'connected' | 'syncing' | 'stale';
  itemCount: number;
}

export interface UserCanvasFragment {
  id: string;
  clusterLabel: string;
  title?: string;
  assertion: string;
  whyUnderstood?: string;
  topicCategory?: PersonalTopicCategory;
  origin?: PersonalOrigin;
  status?: PersonalNodeStatus;
  firstObservedAt?: string;
  evidenceItemId?: string;
  evidenceItemIds?: string[];
  agentAccess?: string[];
  relations?: PersonalRelation[];
  historyLog?: PersonalHistoryEntry[];
  kind?: PortraitFragmentKind;
  axis?: AxisType;
  updatedAt?: string;
  x: number;
  y: number;
  isPlaceholder?: boolean;
}

export type ModelProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'qwen'
  | 'moonshot'
  | 'mistral'
  | 'xai'
  | 'openrouter'
  | 'groq'
  | 'ollama'
  | 'local_demo';

export interface TaskRouteConfig {
  model: string;
  stance: '保守归纳' | '均衡推理' | '多视角对比';
}

export interface ModelSuggestion {
  id: string;
  title: string;
  reason: string;
  targetModel: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export type ModelTierId = 'fast' | 'heavy' | 'max';

export type PlanTierId = 'free' | 'plus' | 'pro';

export type BillingCycle = 'monthly' | 'yearly';

export type PaymentMethodId = 'paypal' | 'wechat' | 'alipay';

export interface TierQuotaUsage {
  used: number;
  limit: number;
}

export interface PaymentRecord {
  id: string;
  plan: PlanTierId;
  cycle: BillingCycle;
  method: PaymentMethodId;
  amountCny: number;
  amountUsd: number;
  createdAt: string;
  receiptCode: string;
  status: 'paid';
}

export interface SubscriptionState {
  plan: PlanTierId;
  billingCycle: BillingCycle;
  renewalDate: string;
  tierUsage: Record<ModelTierId, TierQuotaUsage>;
  paymentHistory: PaymentRecord[];
}

export type AppLanguage = 'zh-CN' | 'zh-TW' | 'en-US';
export type AppLanguageMode = 'auto' | AppLanguage;
export type TimezonePreference =
  | 'auto'
  | 'Asia/Shanghai'
  | 'Asia/Taipei'
  | 'America/Los_Angeles'
  | 'America/New_York'
  | 'Europe/London'
  | 'Asia/Tokyo'
  | 'UTC';
export type HourCyclePreference = '24h' | '12h';
export type CurrencyPreference = 'auto' | 'CNY' | 'USD';

export interface AppSettings {
  providerId: ModelProviderId;
  provider: string;
  modelName: string;
  modelTier?: ModelTierId;
  modelSourceMode?: 'built_in_tier' | 'custom_api';
  reasoningEffort?: 'xhigh' | 'high' | 'balanced';
  baseUrl: string;
  apiKeyMasked: string;
  keyConfigured: boolean;
  keyVerified: boolean;
  probeStatus: 'idle' | 'probing' | 'verified' | 'unverified' | 'failed';
  probeMessage: string;
  probeLatencyMs?: number;
  taskRoutes: {
    drafting: TaskRouteConfig;
    chat: TaskRouteConfig;
    contrast: TaskRouteConfig;
  };
  modelSuggestion: ModelSuggestion;
  companionName: string;
  localAccountName: string;
  language: AppLanguage;
  languageMode?: AppLanguageMode;
  timezone?: TimezonePreference;
  hourCycle?: HourCyclePreference;
  currencyPreference?: CurrencyPreference;
  theme: 'light' | 'dark';
  themeMode: 'light' | 'dark' | 'system';
  dateFormat: 'relative' | 'absolute';
  fontDensity: 'compact' | 'comfortable' | 'spacious';
  englishFontStyle: 'sans' | 'manrope' | 'system' | 'serif';
  reduceMotion: boolean;
  toastNotifications: boolean;
  sidebarPendingBadge: boolean;
  undoWindowSeconds: 5 | 10 | 30;
  defaultLanding: '/' | '/overview' | '/clusters/cluster_001';
  gammaContrastAlert: boolean;
  lowConfidenceGuard: boolean;
  expandPlanByDefault: boolean;
  rememberLeftCollapsed: boolean;
  autoTagProposals: boolean;
  governanceMode: 'tiered' | 'strict';
  /** V3.3 Mixed-Initiative Check-in (Default OFF) */
  checkInEnabled: boolean;
  checkInIntervalMinutes: 15 | 30 | 60;
  tags: Array<{ key: string; values: string[] }>;
}

export interface LastVerdictSnapshot {
  proposalId: string;
  proposalTitle: string;
  decision: 'accepted' | 'rejected';
  previousStatus: ProposalStatus;
  previousItems: Item[];
  previousClusters: Cluster[];
  previousChats: ChatSession[];
  previousCanvasFragments?: UserCanvasFragment[];
  addedEventId: string;
  createdAtMs: number;
}

export type ExtensionCaptureMode = 'page' | 'selection' | 'link';

export type ExtensionCaptureStatus =
  | 'captured'
  | 'draft'
  | 'promoted'
  | 'dedup_skipped'
  | 'queued_offline';

export interface ExtensionAutoRule {
  id: string;
  pattern: string;
  label: string;
  enabled: boolean;
}

export interface ExtensionCaptureRecord {
  id: string;
  itemId?: string;
  mode: ExtensionCaptureMode;
  isAuto: boolean;
  title: string;
  url: string;
  domain: string;
  excerpt?: string;
  note?: string;
  contextIds: string[];
  status: ExtensionCaptureStatus;
  matchedDuplicateItemId?: string;
  matchedDuplicateTitle?: string;
  createdAt: string;
}

export interface ExtensionBoundAccount {
  isBound: boolean;
  accountName: string;
  email: string;
  workspaceName: string;
  authProvider: 'gsc_local' | 'google' | 'github' | 'email';
  boundAt: string;
  syncEndpoint: string;
}

export interface ExtensionGatewayState {
  connectionStatus: 'connected' | 'offline';
  defaultCaptureMode: ExtensionCaptureMode;
  rememberLastContext: boolean;
  floatingPopoverEnabled: boolean;
  boundAccount: ExtensionBoundAccount;
  lastContextIds: string[];
  lastUncategorized: boolean;
  autoModeEnabled: boolean;
  autoPausedUntilMs: number | null;
  autoRules: ExtensionAutoRule[];
  excludedDomains: string[];
  recentCaptures: ExtensionCaptureRecord[];
}

export type McpToolName =
  | 'search_context'
  | 'read_cluster'
  | 'submit_proposal'
  | 'read_personal_model'
  | 'export_passport';

export interface McpServerConfig {
  id: string;
  name: string;
  clientTarget: 'claude_desktop' | 'cursor' | 'claude_code' | 'codex' | 'custom';
  transport: 'stdio' | 'streamable_http' | 'sse';
  endpoint: string;
  enabled: boolean;
  readOnlyMode: boolean;
  allowedTools: McpToolName[];
  scopedClusterIds: string[];
  lastPingAt?: string;
  pingLatencyMs?: number;
}

export interface CliGatewayConfig {
  installed: boolean;
  version: string;
  binaryPath: string;
  defaultClusterId: string;
  outputFormat: 'json' | 'markdown' | 'table';
  requireConfirmOnWrite: boolean;
  lastRunCommand?: string;
  lastRunAt?: string;
}

export type ApiScope = 'read' | 'propose' | 'sync' | 'export';

export interface ApiTokenRecord {
  id: string;
  name: string;
  maskedToken: string;
  scopes: ApiScope[];
  enabled: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export type WebhookEventType =
  | 'proposal.created'
  | 'proposal.accepted'
  | 'item.captured'
  | 'cluster.updated';

export interface WebhookEndpointRecord {
  id: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  enabled: boolean;
  lastTriggeredAt?: string;
  lastStatusCode?: number;
}

export interface ConnectorInterfaceRecord {
  id: string;
  name: string;
  category: 'oauth' | 'local_bridge' | 'webhook' | 'sdk';
  protocol: string;
  endpoint: string;
  description: string;
  enabled: boolean;
  status: 'connected' | 'paused' | 'setup_needed';
  lastSyncedAt?: string;
}

export interface CliPairingSession {
  code: string;
  status: 'awaiting' | 'sniffing' | 'paired';
  expiresAt: string;
  deviceName: string;
  hostPath: string;
  pairedAt?: string;
  daemonReachable: boolean;
}

export interface DetectedLocalClient {
  id: string;
  name: string;
  target: McpServerConfig['clientTarget'] | 'obsidian';
  configPath: string;
  detected: boolean;
  installed: boolean;
  linkedServerId?: string;
  lastCheckedAt?: string;
}

export interface CliScopeMapping {
  id: string;
  localPath: string;
  clusterId: string;
  enabled: boolean;
}

export interface AgentRuleConfig {
  targetFile: 'CLAUDE.md' | 'AGENTS.md' | '.cursorrules';
  scopedClusterIds: string[];
  writePolicy: 'propose_only' | 'read_only';
  includePersonalModel: boolean;
}

export interface FirstFlightReceipt {
  id: string;
  surface: 'cli' | 'claude_code' | 'cursor' | 'codex' | 'extension';
  query: string;
  matchedClusterIds: string[];
  matchedItemTitles: string[];
  latencyMs: number;
  verifiedAt: string;
}

export interface IntegrationsGatewayState {
  mcpServers: McpServerConfig[];
  cli: CliGatewayConfig;
  restBaseUrl: string;
  apiTokens: ApiTokenRecord[];
  webhooks: WebhookEndpointRecord[];
  connectors: ConnectorInterfaceRecord[];
  pairingSession: CliPairingSession;
  detectedClients: DetectedLocalClient[];
  scopeMappings: CliScopeMapping[];
  agentRuleConfig: AgentRuleConfig;
  firstFlightReceipts: FirstFlightReceipt[];
}

export type AutomationCategory =
  | 'gsc_pipeline'
  | 'news'
  | 'research'
  | 'productivity';

export type AutomationTriggerType =
  | 'schedule'
  | 'on_material'
  | 'on_conflict'
  | 'webhook';

export type AutomationIconKey =
  | 'radar'
  | 'sparkles'
  | 'shield'
  | 'sun'
  | 'flame'
  | 'newspaper'
  | 'calendar'
  | 'inbox'
  | 'checklist'
  | 'book'
  | 'custom';

export type AutomationAccentColor =
  | 'orange'
  | 'blue'
  | 'tau'
  | 'emerald'
  | 'amber'
  | 'rose';

export interface AutomationCatalogPreset {
  templateId: string;
  name: string;
  description: string;
  category: AutomationCategory;
  icon: AutomationIconKey;
  accentColor: AutomationAccentColor;
  triggerType: AutomationTriggerType;
  scheduleLabel: string;
  promptInstruction: string;
  defaultClusterId?: string;
  featured?: boolean;
  proposalKind: ProposalType;
}

export interface AutomationRule {
  id: string;
  templateId?: string;
  name: string;
  description: string;
  category: AutomationCategory;
  icon: AutomationIconKey;
  accentColor: AutomationAccentColor;
  triggerType: AutomationTriggerType;
  scheduleLabel: string;
  promptInstruction: string;
  targetClusterId?: string;
  proposalKind?: ProposalType;
  enabled: boolean;
  runCount: number;
  lastRunAt?: string;
  createdAt: string;
}

export interface AutomationRunLog {
  id: string;
  automationId: string;
  automationName: string;
  status: 'running' | 'completed';
  triggerMode: 'manual' | 'scheduled' | 'event';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  summary: string;
  generatedProposalId?: string;
  generatedProposalTitle?: string;
  targetClusterId?: string;
  steps: string[];
}
