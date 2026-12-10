import { useSyncExternalStore } from 'react';
import initialChats from '../data/chats.json';
import { createDataSource } from '../data/source.ts';
import type { DataSource, DataSourceWrites, RelationWrite } from '../data/source.ts';
import { describeDataError, mergeHydration, toPersistedWorkspace } from './dataBridge.ts';
import { TYPE_TO_KIND } from '../adapters/proposal.ts';
import {
  patchClusterList,
  patchItemList,
  removeItemFromList,
  replaceItemList,
  writeWithRollback,
} from './writeBridge.ts';
import type {
  AgentRuleConfig,
  ApiScope,
  ApiTokenRecord,
  AppSettings,
  AutomationCategory,
  AutomationIconKey,
  AutomationAccentColor,
  AutomationCatalogPreset,
  AutomationRule,
  AutomationRunLog,
  AutomationTriggerType,
  AxisType,
  BillingCycle,
  CapabilityQuestion,
  ChatBlock,
  ChatMentionRef,
  ChatSession,
  CliGatewayConfig,
  CliPairingSession,
  CliScopeMapping,
  Cluster,
  ClusterTemplateId,
  ConnectorInterfaceRecord,
  DetectedLocalClient,
  ExtensionCaptureMode,
  ExtensionCaptureRecord,
  ExtensionGatewayState,
  FirstFlightReceipt,
  IntegrationsGatewayState,
  Item,
  ItemKind,
  LastVerdictSnapshot,
  McpServerConfig,
  McpToolName,
  ModelProviderId,
  ModelTierId,
  PaymentMethodId,
  PaymentRecord,
  PersonalNodeStatus,
  PersonalOrigin,
  PersonalRelationType,
  PersonalTopicCategory,
  PipelinePresetId,
  PlanNode,
  PlanPatchOp,
  PlanTierId,
  PortraitFragmentKind,
  ProjectHomeStyle,
  Proposal,
  RawItemKind,
  SubscriptionState,
  SyncSource,
  TaskCheckpoint,
  TraceEvent,
  UiFlowEvent,
  UiFlowNode,
  UiFlowSpec,
  User,
  UserCanvasFragment,
  WebhookEndpointRecord,
  WebhookEventType,
} from '../types/gsc';
import {
  getModelTierMeta,
  getPlanSpec,
  inferTierFromModelName,
} from '../data/plans';
import {
  DEFAULT_AUTOMATION_RUNS,
  DEFAULT_AUTOMATIONS,
} from '../data/automations';
import { normalizeUrlForDedup } from '../data/extensionPages';
import {
  formatBytes,
  getPipelinePreset,
  runCanonicalPipeline,
} from '../utils/materialPipeline';
import {
  generateAgentHomeStyle,
  PRESET_META,
} from '../utils/projectHomeStyle';
import {
  applyPatchOpsToNodes,
  computePlanDiffPreview,
  computeStateHash,
  enforcePlanGraphConstraints,
  upgradeLegacyStepsToPlanNodes,
} from '../utils/planGraph';
import {
  sanitizeUiValue,
  validateAndNormalizeUiFlowSpec,
} from '../utils/uiflow';
import { setTactileToastEnabled } from '../components/ui/Primitives';
import {
  detectBrowserLanguage,
  nowIsoString,
  resolveEffectiveLanguage,
  setTimeDisplayConfig,
} from '../utils/time';

const STORAGE_KEY = 'gsc_workspace_demo_v1';

/** 数据桥（FI-2d）：每一类实体各自记录远程加载状态。 */
export type DataStatus = 'idle' | 'loading' | 'ready' | 'error';
export type DataSlice = 'users' | 'items' | 'clusters' | 'proposals' | 'events';
export type DataStatusMap = Record<DataSlice, DataStatus>;

const IDLE_DATA_STATUS: DataStatusMap = {
  users: 'idle',
  items: 'idle',
  clusters: 'idle',
  proposals: 'idle',
  events: 'idle',
};

export interface GscState {
  users: User[];
  items: Item[];
  clusters: Cluster[];
  proposals: Proposal[];
  events: TraceEvent[];
  /** 实体只来自数据源（后端或本地种子），**不从 localStorage 恢复**。 */
  dataStatus: DataStatusMap;
  lastDataError: string | null;
  chats: ChatSession[];
  syncSources: SyncSource[];
  canvasFragments: UserCanvasFragment[];
  settings: AppSettings;
  subscription: SubscriptionState;
  extensionGateway: ExtensionGatewayState;
  integrationsGateway: IntegrationsGatewayState;
  automations: AutomationRule[];
  automationRuns: AutomationRunLog[];
  onboardingCompleted: boolean;
  loggedInUserId: string;
  lastVerdict: LastVerdictSnapshot | null;
  addMaterialModalOpen: boolean;
  addMaterialDefaultClusterId?: string;
  addMaterialPendingFiles?: File[];
}

const DEFAULT_SYNC_SOURCES: SyncSource[] = [
  {
    id: 'src_001',
    name: 'Notion 访谈与产品库',
    type: 'Notion 工作区',
    lastSyncedAt: '2026-11-30T08:20:00.000Z',
    status: 'connected',
    itemCount: 14,
  },
  {
    id: 'src_002',
    name: '飞书会议纪要与语音转写',
    type: '飞书文档流',
    lastSyncedAt: '2026-11-30T08:15:00.000Z',
    status: 'connected',
    itemCount: 9,
  },
  {
    id: 'src_003',
    name: '本地研究文件夹 (~/Research)',
    type: '本地 Markdown / CSV',
    lastSyncedAt: '2026-11-29T19:30:00.000Z',
    status: 'stale',
    itemCount: 8,
  },
];

const DEFAULT_CANVAS_FRAGMENTS: UserCanvasFragment[] = [
  {
    id: 'frag_007',
    clusterLabel: '「Agent 架构研究」',
    title: 'Distributed Cognition & 共享心智模型',
    assertion: '持续关注分布式认知、人机共享心智模型与可追溯语义边界',
    whyUnderstood:
      '你在多份研究笔记与盲测反馈中持续探讨「可见过程」对人机信任的决定性作用，并将语义兼容性视为核心指标。',
    topicCategory: 'interests',
    origin: 'inferred',
    status: 'confirmed',
    firstObservedAt: '2026-10-12T09:00:00.000Z',
    updatedAt: '2026-11-29T14:20:00.000Z',
    evidenceItemId: 'item_018',
    evidenceItemIds: ['item_018', 'item_023'],
    agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
    relations: [
      { targetId: 'frag_008', type: 'related_to', note: '共同构成 Agent 协作心智基础' },
      { targetId: 'frag_003', type: 'supported_by', note: '支撑状态锁交互边界' },
    ],
    historyLog: [
      {
        id: 'hist_007_1',
        timestamp: '2026-10-12T09:00:00.000Z',
        event: '从盲测研究记录首次提取候选兴趣',
        status: 'proposed',
      },
      {
        id: 'hist_007_2',
        timestamp: '2026-11-29T14:20:00.000Z',
        event: '跨 3 个 Context 复现并确认纳入长期兴趣',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '方向',
    x: 88,
    y: 132,
  },
  {
    id: 'frag_008',
    clusterLabel: '「Agent 架构研究」',
    title: 'Agent Frameworks & 可逆工具链',
    assertion: '长期跟踪多智能体编排、上下文窗隔离与可逆 Undo Log 结构',
    whyUnderstood:
      '近四周高频导入架构备忘、Multi-Agent 幻觉传播案例与工具可逆性清单，重点关注错误隔离而非纯生成能力。',
    topicCategory: 'interests',
    origin: 'inferred',
    status: 'confirmed',
    firstObservedAt: '2026-10-20T10:30:00.000Z',
    updatedAt: '2026-11-30T11:15:00.000Z',
    evidenceItemId: 'item_017',
    evidenceItemIds: ['item_017', 'item_016', 'item_013'],
    agentAccess: ['Tau 伴灵', 'Gamma 对照引擎', 'Claude Code 协作者'],
    relations: [
      { targetId: 'frag_009', type: 'evolved_from', note: '正延伸出记忆演化研究分支' },
    ],
    historyLog: [
      {
        id: 'hist_008_1',
        timestamp: '2026-10-20T10:30:00.000Z',
        event: '由架构备忘 A 建立初始兴趣节点',
        status: 'confirmed',
      },
      {
        id: 'hist_008_2',
        timestamp: '2026-11-30T11:15:00.000Z',
        event: '补充 Multi-Agent 幻觉传播案例作为强实证',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '信息',
    x: 376,
    y: 132,
  },
  {
    id: 'frag_009',
    clusterLabel: '「Agent 架构研究」',
    title: 'Cognitive Architecture & 记忆退火',
    assertion: '近期对认知架构中“长期个人模型如何随时间沉淀与遗忘”出现明显聚焦',
    whyUnderstood:
      '从近期对话与个人模型构想笔记中检测到对“演化时间线而非静态标签”的反复追问，目前标记为候选理解等待你确认。',
    topicCategory: 'interests',
    origin: 'inferred',
    status: 'proposed',
    firstObservedAt: '2026-11-28T16:40:00.000Z',
    updatedAt: '2026-12-01T08:10:00.000Z',
    evidenceItemId: 'item_016',
    evidenceItemIds: ['item_016', 'item_025'],
    agentAccess: ['Tau 伴灵'],
    relations: [
      { targetId: 'frag_008', type: 'evolved_from', note: '从可逆工具链讨论自然分化' },
    ],
    historyLog: [
      {
        id: 'hist_009_1',
        timestamp: '2026-11-28T16:40:00.000Z',
        event: 'GSC 从近期研究轨迹识别到新的研究重心偏移',
        status: 'proposed',
      },
    ],
    kind: 'trait',
    axis: '轨迹',
    x: 230,
    y: 280,
  },
  {
    id: 'frag_001',
    clusterLabel: '「智能床垫」产品线',
    title: '低置换沉没成本硬件准则',
    assertion: '做硬件产品时优先压低用户的置换沉没成本，反对无感知的参数堆料',
    whyUnderstood:
      '在华东复访与分体薄垫路径争论中明确提出该产品方向约束，直接影响首代 SKU 与定价边界。',
    topicCategory: 'goals',
    origin: 'explicit',
    status: 'confirmed',
    firstObservedAt: '2026-10-08T11:00:00.000Z',
    updatedAt: '2026-11-27T15:30:00.000Z',
    evidenceItemId: 'item_001',
    evidenceItemIds: ['item_001', 'item_002', 'item_024'],
    agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
    relations: [
      { targetId: 'frag_002', type: 'supported_by', note: '线下体验验证支撑该定价取舍' },
    ],
    historyLog: [
      {
        id: 'hist_001_1',
        timestamp: '2026-10-08T11:00:00.000Z',
        event: '用户明确设定产品方向目标',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '方向',
    x: 752,
    y: 132,
  },
  {
    id: 'frag_005',
    clusterLabel: '「课程大纲」',
    title: '人机共治设计课程体系化沉淀',
    assertion: '正在沉淀面向设计师的人机共治课程方法论与六周教学路径',
    whyUnderstood:
      '围绕信息架构与人机共治公开课草案，持续将个人实践转化为可复用的教学模块与案例库。',
    topicCategory: 'goals',
    origin: 'explicit',
    status: 'confirmed',
    firstObservedAt: '2026-11-05T14:00:00.000Z',
    updatedAt: '2026-11-28T10:15:00.000Z',
    evidenceItemId: 'item_022',
    evidenceItemIds: ['item_022'],
    agentAccess: ['Tau 伴灵'],
    relations: [
      { targetId: 'frag_007', type: 'related_to', note: '分布式认知概念直接服务课程模块' },
    ],
    historyLog: [
      {
        id: 'hist_005_1',
        timestamp: '2026-11-05T14:00:00.000Z',
        event: '导入公开课模块草案并确立中期目标',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '轨迹',
    x: 1036,
    y: 132,
  },
  {
    id: 'frag_003',
    clusterLabel: '「Agent 架构研究」',
    title: '提案状态锁 · 禁止 AI 静默改写',
    assertion: '坚决反对 AI 静默修改事实库，坚持“机器提议 → 人裁决”状态锁',
    whyUnderstood:
      '作为核心协作红线由你亲自确立，所有连接 GSC 的 Agent 在执行写回前必须停在待裁决状态。',
    topicCategory: 'preferences',
    origin: 'explicit',
    status: 'confirmed',
    firstObservedAt: '2026-09-25T09:30:00.000Z',
    updatedAt: '2026-11-30T09:00:00.000Z',
    evidenceItemId: 'item_015',
    evidenceItemIds: ['item_015', 'item_025'],
    agentAccess: ['Tau 伴灵', 'Gamma 对照引擎', 'Claude Code 协作者'],
    relations: [
      { targetId: 'frag_006', type: 'related_to', note: '共同规范 Agent 输出结构' },
    ],
    historyLog: [
      {
        id: 'hist_003_1',
        timestamp: '2026-09-25T09:30:00.000Z',
        event: '写入最高优先级协作边界红线',
        status: 'confirmed',
      },
    ],
    kind: 'rule',
    axis: '立场',
    x: 88,
    y: 520,
  },
  {
    id: 'frag_006',
    clusterLabel: '「Agent 架构研究」',
    title: '分歧点与原始出处前置',
    assertion: '长文研报拆解先列核心分歧点与原始来源，再给出推荐结论',
    whyUnderstood:
      '在跨材料冲突排查中多次手动驳回“直接给结论”的摘要，要求把反方论据与出处留在首屏。',
    topicCategory: 'preferences',
    origin: 'explicit',
    status: 'confirmed',
    firstObservedAt: '2026-10-18T16:10:00.000Z',
    updatedAt: '2026-11-26T18:45:00.000Z',
    evidenceItemId: 'item_014',
    evidenceItemIds: ['item_014', 'item_003'],
    agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
    relations: [],
    historyLog: [
      {
        id: 'hist_006_1',
        timestamp: '2026-10-18T16:10:00.000Z',
        event: '根据用户批注偏好写入协作准则',
        status: 'confirmed',
      },
    ],
    kind: 'rule',
    axis: '信息',
    x: 376,
    y: 520,
  },
  {
    id: 'frag_004',
    clusterLabel: '「Novbee 项目」',
    title: '三栏渐进式工作台心智',
    assertion: '偏好左来源/中理解/右产出的三栏推进结构，关注 1280px 下的可用性',
    whyUnderstood:
      '在 Novbee 首屏密度对比实测中，持续选择可保留引用上下文与右栏检验空间的三栏排版。',
    topicCategory: 'preferences',
    origin: 'explicit',
    status: 'confirmed',
    firstObservedAt: '2026-11-02T12:00:00.000Z',
    updatedAt: '2026-11-25T10:20:00.000Z',
    evidenceItemId: 'item_020',
    evidenceItemIds: ['item_020', 'item_019'],
    agentAccess: ['Tau 伴灵', 'Claude Code 协作者'],
    relations: [
      { targetId: 'frag_003', type: 'related_to', note: 'UI 结构显式承接可逆裁决流程' },
    ],
    historyLog: [
      {
        id: 'hist_004_1',
        timestamp: '2026-11-02T12:00:00.000Z',
        event: '从 Novbee 界面评审记录沉淀设计偏好',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '轨迹',
    x: 88,
    y: 676,
  },
  {
    id: 'frag_002',
    clusterLabel: '「智能床垫」产品线',
    title: '体感实证驱动决策倾向',
    assertion: '线下门店 5 分钟体感验证比功能清单更有说服力',
    whyUnderstood:
      '对比杭州买手店首月转化数据与 App 睡眠评分改版记录，反复删减虚构分数指标，转向真实体感验证。',
    topicCategory: 'patterns',
    origin: 'inferred',
    status: 'confirmed',
    firstObservedAt: '2026-10-15T13:20:00.000Z',
    updatedAt: '2026-11-24T17:00:00.000Z',
    evidenceItemId: 'item_007',
    evidenceItemIds: ['item_007', 'item_009'],
    agentAccess: ['Tau 伴灵'],
    relations: [],
    historyLog: [
      {
        id: 'hist_002_1',
        timestamp: '2026-10-15T13:20:00.000Z',
        event: '由渠道复盘与产品减法行为总结模式',
        status: 'confirmed',
      },
    ],
    kind: 'trait',
    axis: '信息',
    x: 752,
    y: 520,
  },
  {
    id: 'frag_010',
    clusterLabel: '「Agent 架构研究」',
    title: '历史判断：纯长上下文替代索引',
    assertion: '早期曾探索以纯长上下文全量注入完全替代检索结构，现已被证据推翻为需分区隔离',
    whyUnderstood:
      '保留该历史认知轨迹以防止 Agent 再次向你推荐无隔离全量注入方案。',
    topicCategory: 'background',
    origin: 'inferred',
    status: 'outdated',
    firstObservedAt: '2026-09-12T08:40:00.000Z',
    updatedAt: '2026-11-20T19:15:00.000Z',
    evidenceItemId: 'item_014',
    evidenceItemIds: ['item_014', 'item_013'],
    agentAccess: [],
    relations: [
      { targetId: 'frag_008', type: 'evolved_from', note: '已演化为 Context Boundary 分区架构' },
    ],
    historyLog: [
      {
        id: 'hist_010_1',
        timestamp: '2026-09-12T08:40:00.000Z',
        event: '初期架构实验曾采信纯长上下文方案',
        status: 'confirmed',
      },
      {
        id: 'hist_010_2',
        timestamp: '2026-11-20T19:15:00.000Z',
        event: '对比延迟实测与冲突备忘后标记为已过时',
        status: 'outdated',
      },
    ],
    kind: 'trait',
    axis: '轨迹',
    x: 1036,
    y: 520,
  },
  {
    id: 'frag_placeholder_1',
    clusterLabel: '「个人知识工作流」',
    title: '长期归档习惯与遗忘规则',
    assertion: '这里还缺一条关于长期归档习惯与过时材料淘汰周期的明确依据',
    whyUnderstood:
      '系统尚未观察到你对过期研究资料的统一处理策略，补全后可减少低价值上下文噪音。',
    topicCategory: 'patterns',
    origin: 'inferred',
    status: 'proposed',
    firstObservedAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    evidenceItemIds: [],
    agentAccess: [],
    relations: [],
    historyLog: [],
    axis: '轨迹',
    x: 752,
    y: 676,
    isPlaceholder: true,
  },
];

const DEFAULT_SUBSCRIPTION: SubscriptionState = {
  plan: 'free',
  billingCycle: 'monthly',
  renewalDate: '2027-01-07T00:00:00.000Z',
  tierUsage: {
    fast: { used: 42, limit: 300 },
    heavy: { used: 14, limit: 60 },
    max: { used: 3, limit: 12 },
  },
  paymentHistory: [],
};

const DEFAULT_SETTINGS: AppSettings = {
  providerId: 'deepseek',
  provider: 'DeepSeek',
  modelName: 'deepseek-v4.1-flash',
  modelTier: 'heavy',
  modelSourceMode: 'built_in_tier',
  reasoningEffort: 'high',
  baseUrl: 'https://api.deepseek.com',
  apiKeyMasked: '',
  keyConfigured: true,
  keyVerified: true,
  probeStatus: 'verified',
  probeMessage: 'GSC 默认托管 DeepSeek 挡位通道就绪（Fast / Heavy / MAX）。',
  taskRoutes: {
    drafting: { model: 'deepseek-flash', stance: '保守归纳' },
    chat: { model: 'deepseek-v4.1-flash', stance: '均衡推理' },
    contrast: { model: 'deepseek-v4-pro', stance: '多视角对比' },
  },
  modelSuggestion: {
    id: 'msug_001',
    title: '建议将复杂冲突对照路由至 DeepSeek MAX 挡位',
    reason: '当前「智能床垫」与「Agent 架构研究」均含跨文档冲突，MAX 挡位（DeepSeek V4 Pro）对否定结论与复杂边界的召回更稳。',
    targetModel: 'deepseek-v4-pro',
    status: 'pending',
  },
  companionName: 'Tau',
  localAccountName: 'Ceaser（本机工作台）',
  language: detectBrowserLanguage(),
  languageMode: 'auto',
  timezone: 'auto',
  hourCycle: '24h',
  currencyPreference: 'auto',
  theme: 'dark',
  themeMode: 'dark',
  dateFormat: 'relative',
  fontDensity: 'comfortable',
  englishFontStyle: 'sans',
  reduceMotion: false,
  toastNotifications: true,
  sidebarPendingBadge: true,
  undoWindowSeconds: 10,
  defaultLanding: '/',
  gammaContrastAlert: true,
  lowConfidenceGuard: true,
  expandPlanByDefault: true,
  rememberLeftCollapsed: false,
  autoTagProposals: true,
  governanceMode: 'tiered',
  checkInEnabled: false,
  checkInIntervalMinutes: 30,
  tags: [
    { key: '四轴维度', values: ['信息', '轨迹', '方向', '立场'] },
    { key: '核心项目域', values: ['产品策略', '用户研究', 'Agent 架构', '供应链'] },
    { key: '证据强度', values: ['强实证', '待验证', '冲突对照'] },
  ],
};

const DEFAULT_EXTENSION_GATEWAY: ExtensionGatewayState = {
  connectionStatus: 'connected',
  defaultCaptureMode: 'page',
  rememberLastContext: true,
  floatingPopoverEnabled: true,
  boundAccount: {
    isBound: true,
    accountName: 'Ceaser',
    email: 'zhaoceaser@gmail.com',
    workspaceName: 'Ceaser 的全局上下文工作台',
    authProvider: 'google',
    boundAt: '2026-11-28T09:15:00.000Z',
    syncEndpoint: 'https://gateway.gsc.local/v1',
  },
  lastContextIds: ['cluster_002'],
  lastUncategorized: false,
  autoModeEnabled: true,
  autoPausedUntilMs: null,
  autoRules: [
    {
      id: 'rule_substack',
      pattern: '*.substack.com',
      label: 'Substack 深度订阅专栏',
      enabled: true,
    },
    {
      id: 'rule_github',
      pattern: 'github.com/*',
      label: 'GitHub 架构文档与 RFC',
      enabled: true,
    },
    {
      id: 'rule_arxiv',
      pattern: 'arxiv.org/*',
      label: 'arXiv 论文摘要',
      enabled: false,
    },
  ],
  excludedDomains: ['mail.google.com', 'chase.com', 'internal.hr.corp'],
  recentCaptures: [
    {
      id: 'extcap_seed_001',
      itemId: 'item_014',
      mode: 'page',
      isAuto: true,
      title: '架构备忘 B：完全无检索的纯长上下文主张（存在冲突）',
      url: 'https://engineering.substack.com/p/no-rag-long-context-kv-cache',
      domain: 'engineering.substack.com',
      contextIds: ['cluster_002'],
      status: 'promoted',
      createdAt: '2026-11-30T10:35:00.000Z',
    },
    {
      id: 'extcap_seed_002',
      itemId: 'item_003',
      mode: 'selection',
      isAuto: false,
      title: '竞品拆解：Eight Sleep Pod 4 与国内三家方案对比',
      url: 'https://www.eightsleep.com/blog/pod-4-architecture/',
      domain: 'eightsleep.com',
      excerpt: 'Pod 4 通过适配套结构绕开了大件物流退货难题，退货率控制在 4.1% 以内。',
      contextIds: ['cluster_001'],
      status: 'promoted',
      createdAt: '2026-11-30T08:40:00.000Z',
    },
    {
      id: 'extcap_seed_003',
      itemId: 'item_015',
      mode: 'link',
      isAuto: false,
      title: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
      url: 'https://notes.gsc.local/principles/proposal-lock',
      domain: 'notes.gsc.local',
      contextIds: ['cluster_002'],
      status: 'promoted',
      createdAt: '2026-11-29T17:15:00.000Z',
    },
  ],
};

const DEFAULT_INTEGRATIONS_GATEWAY: IntegrationsGatewayState = {
  restBaseUrl: 'https://api.gsc.local/v1',
  mcpServers: [
    {
      id: 'mcp_claude_stdio',
      name: 'GSC Local Context Server (Stdio)',
      clientTarget: 'claude_desktop',
      transport: 'stdio',
      endpoint: 'npx -y @gsc/mcp-server --workspace default',
      enabled: true,
      readOnlyMode: true,
      allowedTools: [
        'search_context',
        'read_cluster',
        'submit_proposal',
        'read_personal_model',
      ],
      scopedClusterIds: [],
      lastPingAt: '2026-12-06T03:45:00.000Z',
      pingLatencyMs: 14,
    },
    {
      id: 'mcp_cursor_http',
      name: 'Cursor / IDE Streamable HTTP',
      clientTarget: 'cursor',
      transport: 'streamable_http',
      endpoint: 'http://127.0.0.1:3840/mcp',
      enabled: true,
      readOnlyMode: true,
      allowedTools: ['search_context', 'read_cluster', 'submit_proposal', 'export_passport'],
      scopedClusterIds: ['cluster_002', 'cluster_004'],
      lastPingAt: '2026-12-06T04:10:00.000Z',
      pingLatencyMs: 19,
    },
    {
      id: 'mcp_codex_sse',
      name: 'Claude Code & Codex 远端工单 SSE',
      clientTarget: 'claude_code',
      transport: 'sse',
      endpoint: 'https://gateway.gsc.local/mcp/sse',
      enabled: false,
      readOnlyMode: true,
      allowedTools: ['search_context', 'submit_proposal'],
      scopedClusterIds: ['cluster_001'],
    },
  ],
  cli: {
    installed: true,
    version: 'gsc-cli 2.4.0',
    binaryPath: '/usr/local/bin/gsc',
    defaultClusterId: 'cluster_002',
    outputFormat: 'json',
    requireConfirmOnWrite: true,
    lastRunCommand: 'gsc status --cluster cluster_002',
    lastRunAt: '2026-12-06T03:20:00.000Z',
  },
  apiTokens: [
    {
      id: 'tok_raycast',
      name: 'Raycast 快捷摘录客户端',
      maskedToken: 'gsc_live_84f2••••••••9d1a',
      scopes: ['read', 'propose'],
      enabled: true,
      createdAt: '2026-11-24T10:00:00.000Z',
      lastUsedAt: '2026-12-05T19:30:00.000Z',
    },
    {
      id: 'tok_ci_archive',
      name: 'Obsidian & GitHub 夜间归档脚本',
      maskedToken: 'gsc_live_3c7e••••••••40b8',
      scopes: ['read', 'sync', 'export'],
      enabled: true,
      createdAt: '2026-11-18T14:20:00.000Z',
      lastUsedAt: '2026-12-06T02:00:00.000Z',
    },
  ],
  webhooks: [
    {
      id: 'wh_feishu_verdict',
      name: '飞书工作群 · 提案裁决播报',
      url: 'https://open.feishu.cn/open-apis/bot/v2/hook/gsc-demo-channel',
      events: ['proposal.accepted', 'cluster.updated'],
      enabled: true,
      lastTriggeredAt: '2026-12-05T16:40:00.000Z',
      lastStatusCode: 200,
    },
    {
      id: 'wh_agent_handoff',
      name: '外部设计 Agent 交接通知队列',
      url: 'https://hooks.internal.gsc.local/v1/handoff-trigger',
      events: ['proposal.created', 'item.captured'],
      enabled: false,
      lastStatusCode: 200,
    },
  ],
  connectors: [
    {
      id: 'conn_obsidian',
      name: 'Obsidian Vault 本地桥接',
      category: 'local_bridge',
      protocol: 'Filesystem Watcher · Markdown Frontmatter',
      endpoint: '~/Documents/ObsidianVault/GSC-Inbox',
      description: '双向监听本地笔记变更，自动抽取双链结构并生成待裁决归组提案。',
      enabled: true,
      status: 'connected',
      lastSyncedAt: '2026-12-06T04:15:00.000Z',
    },
    {
      id: 'conn_github',
      name: 'GitHub Repository & RFC 同步',
      category: 'oauth',
      protocol: 'GitHub REST / GraphQL v4',
      endpoint: 'github.com/ceaserzhao/gsc-architecture-notes',
      description: '拉取架构 RFC、PR 讨论与 Issue 决断记录到「Agent 架构研究」。',
      enabled: true,
      status: 'connected',
      lastSyncedAt: '2026-12-05T21:10:00.000Z',
    },
    {
      id: 'conn_raycast',
      name: 'Raycast Quick Capture 桌面接口',
      category: 'sdk',
      protocol: 'Local HTTP IPC (:3840)',
      endpoint: 'http://127.0.0.1:3840/v1/items/ingest',
      description: '全局快捷键将剪贴板与瞬时灵感以草稿形式投递进 GSC 资料库。',
      enabled: true,
      status: 'connected',
      lastSyncedAt: '2026-12-06T01:05:00.000Z',
    },
    {
      id: 'conn_zapier',
      name: 'RSS / Readwise / 外部自动化网关',
      category: 'webhook',
      protocol: 'Signed Inbound Webhook (HMAC-SHA256)',
      endpoint: 'https://api.gsc.local/v1/webhooks/inbound',
      description: '接收来自 Readwise Reader、Linear 或 Zapier 的结构化高亮流。',
      enabled: false,
      status: 'paused',
    },
  ],
  pairingSession: {
    code: '492-81A',
    status: 'paired',
    expiresAt: '2026-12-10T18:00:00.000Z',
    deviceName: 'MacBook Pro (ceaser-studio)',
    hostPath: '~/projects/agent-arch',
    pairedAt: '2026-12-06T03:20:00.000Z',
    daemonReachable: true,
  },
  detectedClients: [
    {
      id: 'client_claude_code',
      name: 'Claude Code',
      target: 'claude_code',
      configPath: '~/.claude/settings.json',
      detected: true,
      installed: false,
      linkedServerId: 'mcp_codex_sse',
      lastCheckedAt: '2026-12-06T04:10:00.000Z',
    },
    {
      id: 'client_cursor',
      name: 'Cursor IDE',
      target: 'cursor',
      configPath: '~/.cursor/mcp.json',
      detected: true,
      installed: true,
      linkedServerId: 'mcp_cursor_http',
      lastCheckedAt: '2026-12-06T04:10:00.000Z',
    },
    {
      id: 'client_claude_desktop',
      name: 'Claude Desktop',
      target: 'claude_desktop',
      configPath: '~/Library/Application Support/Claude/claude_desktop_config.json',
      detected: true,
      installed: true,
      linkedServerId: 'mcp_claude_stdio',
      lastCheckedAt: '2026-12-06T03:45:00.000Z',
    },
    {
      id: 'client_codex',
      name: 'OpenAI Codex',
      target: 'codex',
      configPath: '~/.codex/config.toml',
      detected: true,
      installed: false,
      lastCheckedAt: '2026-12-06T04:10:00.000Z',
    },
    {
      id: 'client_obsidian',
      name: 'Obsidian Vault',
      target: 'obsidian',
      configPath: '~/Documents/ObsidianVault/GSC-Inbox',
      detected: true,
      installed: true,
      lastCheckedAt: '2026-12-06T04:15:00.000Z',
    },
  ],
  scopeMappings: [
    {
      id: 'map_arch_repo',
      localPath: '~/projects/agent-arch',
      clusterId: 'cluster_002',
      enabled: true,
    },
    {
      id: 'map_obsidian_inbox',
      localPath: '~/Documents/ObsidianVault/GSC-Inbox',
      clusterId: 'cluster_001',
      enabled: true,
    },
  ],
  agentRuleConfig: {
    targetFile: 'CLAUDE.md',
    scopedClusterIds: ['cluster_002', 'cluster_001'],
    writePolicy: 'propose_only',
    includePersonalModel: true,
  },
  firstFlightReceipts: [
    {
      id: 'ff_seed_cursor',
      surface: 'cursor',
      query: '提案驱动写回协议与长上下文边界',
      matchedClusterIds: ['cluster_002'],
      matchedItemTitles: [
        '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
        '架构备忘 A：单上下文窗全量注入的延迟实测',
      ],
      latencyMs: 18,
      verifiedAt: '2026-12-06T04:12:00.000Z',
    },
  ],
};

function createDefaultState(): GscState {
  return {
    // 实体在首屏 orbit 前保持空，由 `hydrateWorkspace()` 从数据源填充（D-162）。
    users: [],
    items: [],
    clusters: [],
    proposals: [],
    events: [],
    dataStatus: { ...IDLE_DATA_STATUS },
    lastDataError: null,
    chats: JSON.parse(JSON.stringify(initialChats)) as ChatSession[],
    syncSources: JSON.parse(JSON.stringify(DEFAULT_SYNC_SOURCES)),
    canvasFragments: JSON.parse(JSON.stringify(DEFAULT_CANVAS_FRAGMENTS)),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    subscription: JSON.parse(JSON.stringify(DEFAULT_SUBSCRIPTION)),
    extensionGateway: JSON.parse(JSON.stringify(DEFAULT_EXTENSION_GATEWAY)),
    integrationsGateway: JSON.parse(JSON.stringify(DEFAULT_INTEGRATIONS_GATEWAY)),
    automations: JSON.parse(JSON.stringify(DEFAULT_AUTOMATIONS)),
    automationRuns: JSON.parse(JSON.stringify(DEFAULT_AUTOMATION_RUNS)),
    onboardingCompleted: true,
    loggedInUserId: '',
    lastVerdict: null,
    addMaterialModalOpen: false,
    addMaterialDefaultClusterId: undefined,
    addMaterialPendingFiles: undefined,
  };
}

function getActiveActorName(s: GscState): string {
  const found = s.users.find((u) => u.id === s.loggedInUserId) ?? s.users[0];
  return found?.name ?? 'Ceaser';
}

const LEGACY_MODEL_UPGRADES: Record<string, string> = {
  'gemini-2.5-pro-context': 'gemini-4-carbon',
  'gemini-2.5-pro': 'gemini-4-carbon',
  'gemini-2.5-flash': 'gemini-4-hydrogen',
  'gemini-2.5-flash-lite': 'gemini-3.8-flash',
  'gpt-4.1': 'gpt-6.2-astra',
  'gpt-4o': 'gpt-6.2-sol',
  'o3-mini': 'gpt-6-luna',
  'claude-sonnet-4-20250514': 'claude-opus-5-5',
  'claude-3-7-sonnet': 'claude-sonnet-5-5',
  'claude-3-5-haiku': 'claude-haiku-5-5',
  'deepseek-reasoner': 'deepseek-v4-pro',
  'deepseek-chat': 'deepseek-v4.1-flash',
  'qwen-max-latest': 'qwen3.8-max',
  'qwen-plus': 'qwen3.7-plus',
  'qwq-32b': 'qwen3.8-flash',
  'kimi-k2-0711-preview': 'kimi-k3.1-pro',
  'moonshot-v1-128k': 'kimi-k3',
  'mistral-large-latest': 'mistral-large-4',
  'codestral-latest': 'mistral-small-4',
  'grok-3': 'grok-4.7',
  'grok-3-mini': 'grok-4.3',
  'anthropic/claude-sonnet-4': 'anthropic/claude-opus-5-5',
  'google/gemini-2.5-pro': 'google/gemini-4-carbon',
  'openai/gpt-4.1': 'openai/gpt-6.2-astra',
  'llama-3.3-70b-versatile': 'llama-4-maverick-17b-128e',
  'qwen-qwq-32b': 'qwen-3.8-27b-groq',
  'qwen2.5:14b-instruct': 'qwen3.8:27b',
  'llama3.3:70b': 'llama4:scout',
  'deepseek-r1:14b': 'gemma4:12b',
};

function upgradeLegacyModelId(modelName: string): string {
  return LEGACY_MODEL_UPGRADES[modelName] ?? modelName;
}

function loadState(): GscState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<GscState>;
    const fallback = createDefaultState();
    const mergedSettings: AppSettings = { ...fallback.settings, ...(parsed.settings ?? {}) };
    mergedSettings.checkInEnabled = Boolean(parsed.settings?.checkInEnabled ?? false);
    const rawInterval = parsed.settings?.checkInIntervalMinutes;
    mergedSettings.checkInIntervalMinutes =
      rawInterval === 15 || rawInterval === 30 || rawInterval === 60 ? rawInterval : 30;
    if ((mergedSettings.providerId as string) === 'openai_compat') {
      mergedSettings.providerId = 'openai';
      mergedSettings.provider = 'OpenAI';
    }
    mergedSettings.modelName = upgradeLegacyModelId(mergedSettings.modelName);
    mergedSettings.taskRoutes = {
      drafting: {
        ...mergedSettings.taskRoutes.drafting,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.drafting.model),
      },
      chat: {
        ...mergedSettings.taskRoutes.chat,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.chat.model),
      },
      contrast: {
        ...mergedSettings.taskRoutes.contrast,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.contrast.model),
      },
    };
    if (mergedSettings.modelSuggestion.targetModel === 'gemini-2.5-pro-context') {
      mergedSettings.modelSuggestion = fallback.settings.modelSuggestion;
    }
    const rawFragments = parsed.canvasFragments ?? fallback.canvasFragments;
    const mergedSeedFragments: UserCanvasFragment[] = rawFragments.map((f) => {
      const seeded = fallback.canvasFragments.find((sf) => sf.id === f.id);
      if (!seeded) {
        return {
          ...f,
          topicCategory:
            f.topicCategory ?? (f.kind === 'rule' ? 'preferences' : 'patterns'),
          origin: f.origin ?? 'explicit',
          status: f.status ?? (f.isPlaceholder ? 'proposed' : 'confirmed'),
        };
      }
      return {
        ...seeded,
        ...f,
        title: f.title ?? seeded.title,
        whyUnderstood: f.whyUnderstood ?? seeded.whyUnderstood,
        topicCategory: f.topicCategory ?? seeded.topicCategory,
        origin: f.origin ?? seeded.origin,
        status: f.status ?? seeded.status,
        firstObservedAt: f.firstObservedAt ?? seeded.firstObservedAt,
        updatedAt: f.updatedAt ?? seeded.updatedAt,
        evidenceItemIds: f.evidenceItemIds ?? seeded.evidenceItemIds,
        agentAccess: f.agentAccess ?? seeded.agentAccess,
        relations: f.relations ?? seeded.relations,
        historyLog: f.historyLog ?? seeded.historyLog,
        kind: f.kind ?? seeded.kind,
        axis: f.axis ?? seeded.axis,
      };
    });
    const PERSONAL_MODEL_V2_KEY = 'gsc_personal_model_v2';
    let mergedFragments: UserCanvasFragment[] = mergedSeedFragments;
    if (!window.localStorage.getItem(PERSONAL_MODEL_V2_KEY)) {
      const missingNewSeeds = fallback.canvasFragments.filter(
        (sf) => !mergedSeedFragments.some((mf) => mf.id === sf.id)
      );
      mergedFragments = [...mergedSeedFragments, ...missingNewSeeds].map((f) => {
        const seeded = fallback.canvasFragments.find((sf) => sf.id === f.id);
        return seeded ? { ...f, x: seeded.x, y: seeded.y } : f;
      });
      try {
        window.localStorage.setItem(PERSONAL_MODEL_V2_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    }
    const mergedExtension: ExtensionGatewayState = {
      ...fallback.extensionGateway,
      ...(parsed.extensionGateway ?? {}),
      floatingPopoverEnabled:
        parsed.extensionGateway?.floatingPopoverEnabled ??
        fallback.extensionGateway.floatingPopoverEnabled,
      boundAccount: {
        ...fallback.extensionGateway.boundAccount,
        ...(parsed.extensionGateway?.boundAccount ?? {}),
      },
      autoRules:
        parsed.extensionGateway?.autoRules && parsed.extensionGateway.autoRules.length > 0
          ? parsed.extensionGateway.autoRules
          : fallback.extensionGateway.autoRules,
      excludedDomains:
        parsed.extensionGateway?.excludedDomains ?? fallback.extensionGateway.excludedDomains,
      recentCaptures:
        parsed.extensionGateway?.recentCaptures ?? fallback.extensionGateway.recentCaptures,
    };
    const mergedIntegrations: IntegrationsGatewayState = {
      ...fallback.integrationsGateway,
      ...(parsed.integrationsGateway ?? {}),
      mcpServers:
        parsed.integrationsGateway?.mcpServers &&
        parsed.integrationsGateway.mcpServers.length > 0
          ? parsed.integrationsGateway.mcpServers
          : fallback.integrationsGateway.mcpServers,
      cli: {
        ...fallback.integrationsGateway.cli,
        ...(parsed.integrationsGateway?.cli ?? {}),
      },
      apiTokens:
        parsed.integrationsGateway?.apiTokens ?? fallback.integrationsGateway.apiTokens,
      webhooks:
        parsed.integrationsGateway?.webhooks ?? fallback.integrationsGateway.webhooks,
      connectors:
        parsed.integrationsGateway?.connectors &&
        parsed.integrationsGateway.connectors.length > 0
          ? parsed.integrationsGateway.connectors
          : fallback.integrationsGateway.connectors,
      pairingSession: {
        ...fallback.integrationsGateway.pairingSession,
        ...(parsed.integrationsGateway?.pairingSession ?? {}),
      },
      detectedClients:
        parsed.integrationsGateway?.detectedClients &&
        parsed.integrationsGateway.detectedClients.length > 0
          ? parsed.integrationsGateway.detectedClients
          : fallback.integrationsGateway.detectedClients,
      scopeMappings:
        parsed.integrationsGateway?.scopeMappings ?? fallback.integrationsGateway.scopeMappings,
      agentRuleConfig: {
        ...fallback.integrationsGateway.agentRuleConfig,
        ...(parsed.integrationsGateway?.agentRuleConfig ?? {}),
      },
      firstFlightReceipts:
        parsed.integrationsGateway?.firstFlightReceipts ??
        fallback.integrationsGateway.firstFlightReceipts,
    };
    const OBSIDIAN_PRESET_KEY = 'gsc_ui_preset_v4_inter_bold';
    if (!window.localStorage.getItem(OBSIDIAN_PRESET_KEY)) {
      mergedSettings.theme = 'dark';
      mergedSettings.themeMode = 'dark';
      mergedSettings.englishFontStyle = 'sans';
      try {
        window.localStorage.setItem(OBSIDIAN_PRESET_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    }
    const DEEPSEEK_TIER_MIGRATION_KEY = 'gsc_deepseek_tier_default_v1';
    const loadedSub: SubscriptionState = {
      ...fallback.subscription,
      ...(parsed.subscription ?? {}),
      tierUsage: {
        fast: {
          ...fallback.subscription.tierUsage.fast,
          ...(parsed.subscription?.tierUsage?.fast ?? {}),
        },
        heavy: {
          ...fallback.subscription.tierUsage.heavy,
          ...(parsed.subscription?.tierUsage?.heavy ?? {}),
        },
        max: {
          ...fallback.subscription.tierUsage.max,
          ...(parsed.subscription?.tierUsage?.max ?? {}),
        },
      },
      paymentHistory: parsed.subscription?.paymentHistory ?? [],
    };
    if (!window.localStorage.getItem(DEEPSEEK_TIER_MIGRATION_KEY)) {
      mergedSettings.providerId = 'deepseek';
      mergedSettings.provider = 'DeepSeek';
      mergedSettings.modelName = 'deepseek-v4.1-flash';
      mergedSettings.modelTier = 'heavy';
      mergedSettings.modelSourceMode = 'built_in_tier';
      mergedSettings.reasoningEffort = 'high';
      mergedSettings.baseUrl = 'https://api.deepseek.com';
      mergedSettings.apiKeyMasked = '';
      mergedSettings.keyConfigured = true;
      mergedSettings.keyVerified = true;
      mergedSettings.probeStatus = 'verified';
      mergedSettings.probeMessage = fallback.settings.probeMessage;
      mergedSettings.taskRoutes = fallback.settings.taskRoutes;
      try {
        window.localStorage.setItem(DEEPSEEK_TIER_MIGRATION_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    } else if (!mergedSettings.modelTier) {
      mergedSettings.modelTier = inferTierFromModelName(mergedSettings.modelName);
      mergedSettings.modelSourceMode =
        mergedSettings.modelSourceMode ??
        (loadedSub.plan === 'free' ? 'built_in_tier' : 'built_in_tier');
    }
    const hydratedLangMode =
      parsed.settings?.languageMode ??
      (parsed.settings?.language ? parsed.settings.language : 'auto');
    mergedSettings.languageMode = hydratedLangMode;
    mergedSettings.language = resolveEffectiveLanguage(
      hydratedLangMode,
      parsed.settings?.language ?? fallback.settings.language
    );
    mergedSettings.timezone = parsed.settings?.timezone ?? 'auto';
    mergedSettings.hourCycle = parsed.settings?.hourCycle ?? '24h';
    mergedSettings.currencyPreference = parsed.settings?.currencyPreference ?? 'auto';
    return {
      ...fallback,
      ...parsed,
      // 实体不从 localStorage 恢复：唯一来源是数据源（D-162）。
      items: [],
      clusters: [],
      proposals: [],
      events: [],
      users: [],
      dataStatus: { ...IDLE_DATA_STATUS },
      lastDataError: null,
      canvasFragments: mergedFragments,
      settings: mergedSettings,
      subscription: loadedSub,
      extensionGateway: mergedExtension,
      integrationsGateway: mergedIntegrations,
      automations:
        parsed.automations && parsed.automations.length > 0
          ? parsed.automations
          : fallback.automations,
      automationRuns:
        parsed.automationRuns && parsed.automationRuns.length > 0
          ? parsed.automationRuns
          : fallback.automationRuns,
      lastVerdict: null,
      addMaterialModalOpen: false,
      addMaterialDefaultClusterId: undefined,
      addMaterialPendingFiles: undefined,
    };
  } catch {
    return createDefaultState();
  }
}

let state: GscState = loadState();
const listeners = new Set<() => void>();

function resolveEffectiveTheme(settings: AppSettings): 'light' | 'dark' {
  if (settings.themeMode === 'system' && typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return settings.theme;
}

function applyRootClasses(settings: AppSettings) {
  const effectiveLang = resolveEffectiveLanguage(
    settings.languageMode,
    settings.language
  );
  setTimeDisplayConfig(
    effectiveLang,
    settings.dateFormat ?? 'relative',
    settings.timezone ?? 'auto',
    settings.hourCycle ?? '24h',
    settings.currencyPreference ?? 'auto'
  );
  setTactileToastEnabled(settings.toastNotifications !== false);
  if (typeof document !== 'undefined') {
    const effectiveTheme = resolveEffectiveTheme(settings);
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
    document.documentElement.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
    const fontStyle = settings.englishFontStyle ?? 'sans';
    document.documentElement.classList.toggle('gsc-font-sans', fontStyle === 'sans');
    document.documentElement.classList.toggle('gsc-font-manrope', fontStyle === 'manrope');
    document.documentElement.classList.toggle('gsc-font-system', fontStyle === 'system');
    document.documentElement.classList.toggle('gsc-font-serif', fontStyle === 'serif');
    document.documentElement.lang =
      effectiveLang === 'en-US'
        ? 'en'
        : effectiveLang === 'zh-TW'
        ? 'zh-Hant'
        : 'zh-CN';
    const fontSize =
      settings.fontDensity === 'compact'
        ? '13px'
        : settings.fontDensity === 'spacious'
        ? '15px'
        : '14px';
    document.documentElement.style.setProperty('--gsc-base-font-size', fontSize);
  }
}

applyRootClasses(state.settings);

if (typeof window !== 'undefined') {
  if (window.matchMedia) {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener?.('change', () => {
      if (state.settings.themeMode === 'system') {
        applyRootClasses(state.settings);
        listeners.forEach((fn) => fn());
      }
    });
  }
  window.addEventListener('languagechange', () => {
    if (state.settings.languageMode === 'auto') {
      const nextResolved = detectBrowserLanguage();
      state = {
        ...state,
        settings: { ...state.settings, language: nextResolved },
      };
      applyRootClasses(state.settings);
      listeners.forEach((fn) => fn());
    }
  });
}

function commit(next: GscState) {
  const prevProposals = state.proposals;
  state = next;
  syncLocalProposals(prevProposals, next.proposals);
  applyRootClasses(state.settings);
  try {
    // 白名单持久化：只存偏好与尚未接后端的本地态；实体（items/clusters/proposals/
    // events/users）的唯一来源是数据源，不写 localStorage（D-162）。
    const persistable = {
      ...toPersistedWorkspace(state),
      addMaterialModalOpen: false,
      addMaterialDefaultClusterId: undefined,
      addMaterialPendingFiles: undefined,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore quota errors in sandboxed iframes
  }
  listeners.forEach((fn) => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): GscState {
  return state;
}

export function useGscStore(): GscState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/* ── 数据桥（FI-2d）：读路径 ───────────────────────────────────────
 * 实体只从 `DataSource` 来。写路径（CRUD/裁决）留给 FI-2e。
 * 失败时保留上一次成功的数据，同时置 `error` 状态由 UI 显示，绝不伪造成功。
 */

let dataSourcePromise: Promise<DataSource> | null = null;
let hydrationInFlight: Promise<void> | null = null;

function getDataSource(): Promise<DataSource> {
  dataSourcePromise ??= createDataSource();
  return dataSourcePromise;
}

function setDataStatus(patch: Partial<DataStatusMap>, error: string | null): void {
  commit({
    ...state,
    dataStatus: { ...state.dataStatus, ...patch },
    lastDataError: error,
  });
}

export async function loadUsers(): Promise<void> {
  setDataStatus({ users: 'loading' }, null);
  try {
    const users = await (await getDataSource()).listUsers();
    commit({
      ...state,
      users,
      loggedInUserId: state.loggedInUserId || users[0]?.id || '',
      dataStatus: { ...state.dataStatus, users: 'ready' },
    });
  } catch (error) {
    setDataStatus({ users: 'error' }, describeDataError(error));
  }
}

export async function loadItems(): Promise<void> {
  setDataStatus({ items: 'loading' }, null);
  try {
    const items = await (await getDataSource()).listItems();
    commit({
      ...state,
      items,
      dataStatus: { ...state.dataStatus, items: 'ready' },
    });
  } catch (error) {
    setDataStatus({ items: 'error' }, describeDataError(error));
  }
}

export async function loadClusters(): Promise<void> {
  setDataStatus({ clusters: 'loading' }, null);
  try {
    const clusters = await (await getDataSource()).listClusters();
    commit({
      ...state,
      clusters,
      dataStatus: { ...state.dataStatus, clusters: 'ready' },
    });
  } catch (error) {
    setDataStatus({ clusters: 'error' }, describeDataError(error));
  }
}

export async function loadProposals(): Promise<void> {
  setDataStatus({ proposals: 'loading' }, null);
  try {
    const proposals = await (await getDataSource()).listProposals();
    trackBackendProposals(proposals);
    commit({
      ...state,
      proposals,
      dataStatus: { ...state.dataStatus, proposals: 'ready' },
    });
  } catch (error) {
    setDataStatus({ proposals: 'error' }, describeDataError(error));
  }
}

/** 按需加载某些条目的事件流（详情页用），保留其他条目的已有事件。 */
export async function loadEvents(itemIds: string[]): Promise<void> {
  if (itemIds.length === 0) return;
  setDataStatus({ events: 'loading' }, null);
  try {
    const events = await (await getDataSource()).listEvents(itemIds);
    const ids = new Set(itemIds);
    const untouched = state.events.filter((e) => !e.itemId || !ids.has(e.itemId));
    commit({
      ...state,
      events: [...events, ...untouched],
      dataStatus: { ...state.dataStatus, events: 'ready' },
    });
  } catch (error) {
    setDataStatus({ events: 'error' }, describeDataError(error));
  }
}

/**
 * 首屏水合：并行拉 users/clusters/items/proposals。
 * 单飞 + 已就绪短路，避免 React StrictMode 重复请求。
 */
export async function hydrateWorkspace(): Promise<void> {
  if (hydrationInFlight) return hydrationInFlight;
  const settled: DataStatus[] = [
    state.dataStatus.users,
    state.dataStatus.items,
    state.dataStatus.clusters,
    state.dataStatus.proposals,
  ];
  if (settled.every((s) => s === 'ready')) return;

  hydrationInFlight = runHydration().finally(() => {
    hydrationInFlight = null;
  });
  return hydrationInFlight;
}

async function runHydration(): Promise<void> {
  setDataStatus(
    { users: 'loading', items: 'loading', clusters: 'loading', proposals: 'loading' },
    null,
  );

  let source: DataSource;
  try {
    source = await getDataSource();
  } catch (error) {
    setDataStatus(
      { users: 'error', items: 'error', clusters: 'error', proposals: 'error' },
      describeDataError(error),
    );
    return;
  }

  const [usersR, clustersR, itemsR, proposalsR] = await Promise.allSettled([
    source.listUsers(),
    source.listClusters(),
    source.listItems(),
    source.listProposals(),
  ]);

  const { patch, status, errors } = mergeHydration(state, {
    users: usersR,
    clusters: clustersR,
    items: itemsR,
    proposals: proposalsR,
  });

  if (proposalsR.status === 'fulfilled') trackBackendProposals(proposalsR.value);

  commit({
    ...state,
    ...patch,
    dataStatus: { ...state.dataStatus, ...status },
    lastDataError: errors.length > 0 ? errors.join('；') : null,
  });
}

/* ── 数据桥（FI-2e）：写路径 ───────────────────────────────────────
 * 规则：
 *   - 更新类：先乐观改内存 → 发请求 → 用服务端实体对账；失败回到改动前的实体并报错。
 *   - 创建类：等后端返回真实 id 再插入内存（临时 id 一旦被路由记住就会悬空）。
 *   - 不做假成功：任何失败都写 `lastDataError`，由 `DataStatusBanner` 显示。
 *   - 不传 `expected_version`（D-163）：前端仍有大量只改内存的动作，强行乐观锁会把
 *     它们变成假冲突；版本化冲突处理留到写路径全部落库之后。
 */

/** 后端提案 id（`loadProposals` 时登记）：只有它们能被 `/resolve` 受理。 */
let backendProposalIds = new Set<string>();

function trackBackendProposals(proposals: Proposal[]): void {
  backendProposalIds = new Set(proposals.map((p) => p.id));
}

/**
 * 写路径失败上报（FI-2e）。写动作不像读那样能整片降级——必须让用户看到
 * 「哪一步失败了、为什么」，否则乐观更新被回滚后用户只会觉得"点了没反应"。
 */
/**
 * FI-2f：把前端造出来的提案落到后端，保持「机器写一律 pending」。
 *
 * 调用时机是**已经 commit 进 state 之后**（聊天里提案要立刻出现，不能等网络）。
 * 成功后用服务端返回的实体替换本地那条（id 变了，裁决要用真 id）；
 * 失败则撤掉本地那条并报到横幅——**不能留一个后端不存在的 pending**，
 * 否则用户裁决时会 404。
 *
 * 没有 target_id 或没有对应后端 kind 的提案（style / pipeline_doc / portrait /
 * plan_patch）仍然只在本地：它们本来就是前端展示物，不假装已入库。
 */
/** 已经送去后端的本地提案 id（含替换后的服务端 id），避免重复提交。 */
const persistedProposalIds = new Set<string>();

/**
 * 本地造出来的提案（`makeId('prop')` → `prop_…`）要被送到后端。
 * 服务端 id 是 `prp_…`，前缀天然把「本地新造」与「已入库」分开，
 * 因此不必在每个调用点手工调用——在 commit 处统一拦一次即可。
 */
function syncLocalProposals(prev: Proposal[], next: Proposal[]): void {
  const known = new Set(prev.map((p) => p.id));
  for (const proposal of next) {
    if (known.has(proposal.id)) continue;
    if (!proposal.id.startsWith('prop_')) continue;
    if (persistedProposalIds.has(proposal.id)) continue;
    persistedProposalIds.add(proposal.id);
    queueMicrotask(() => persistProposalDraft(proposal));
  }
}

function persistProposalDraft(local: Proposal): void {
  const kind = TYPE_TO_KIND[local.type];
  const targetId = local.targetItemId ?? local.targetClusterId;
  if (!kind || !targetId) return;
  void (async () => {
    const writes = await getWrites().catch(() => null);
    if (!writes) return;
    const saved = await writeWithRollback(
      () => writes.createProposal({
        kind,
        targetId,
        proposedValue: local.proposedValue,
        rationale: local.reason,
        source: 'agent',
      }),
      {
        label: '提交建议',
        rollback: () => {
          commit({ ...state, proposals: state.proposals.filter((p) => p.id !== local.id) });
        },
        onError: (message) => reportWriteError('提交建议', new Error(message)),
      },
    );
    if (saved) {
      persistedProposalIds.add(saved.id);
      commit({ ...state, proposals: state.proposals.map((p) => (p.id === local.id ? saved : p)) });
    }
  })();
}

function reportWriteError(label: string, error: unknown): void {
  commit({ ...state, lastDataError: `${label}：${describeDataError(error)}` });
}

export function dismissDataError(): void {
  if (state.lastDataError === null) return;
  commit({ ...state, lastDataError: null });
}

async function getWrites(): Promise<DataSourceWrites> {
  return (await getDataSource()).writes;
}

/** 能力问题在后端就是 `object.competency_question` 条目；这里构造创建体。 */
function createCapabilityQuestionItem(
  clusterId: string,
  clusterName: string,
  question: { axis: AxisType; prompt: string; answerSummary?: string },
): Item {
  const now = nowIsoString();
  const prompt = question.prompt.trim();
  return {
    id: makeId('cq'),
    title: prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt,
    category: 'object',
    kind: 'cq',
    domain: clusterName,
    axis: question.axis,
    sourceName: `沉淀自「${clusterName}」`,
    sourceType: '能力问题',
    summary: prompt,
    content: prompt,
    tags: [],
    clusterIds: [clusterId],
    fields: {
      question: prompt,
      ...(question.answerSummary?.trim() ? { notes: question.answerSummary.trim() } : {}),
    },
    createdAt: now,
    lastTouchedAt: now,
    authorId: state.loggedInUserId,
  };
}

/** 条目乐观更新后的落库与对账（失败回到 `previous`）。 */
function persistItemUpdate(next: Item, previous: Item | undefined, label: string): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      if (previous) commit({ ...state, items: replaceItemList(state.items, previous) });
      return;
    }
    const saved = await writeWithRollback(() => writes.updateItem(next), {
      label,
      rollback: () => {
        if (previous) commit({ ...state, items: replaceItemList(state.items, previous) });
      },
      onError: (message) => commit({ ...state, lastDataError: message }),
    });
    if (saved) commit({ ...state, items: replaceItemList(state.items, saved) });
  })();
}

/** 集群乐观更新后的落库与对账（只对 `name`/`definition` 有意义）。 */
function persistClusterUpdate(
  next: Cluster,
  previous: Cluster | undefined,
  label: string,
): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      if (previous) commit({ ...state, clusters: replaceCluster(state.clusters, previous) });
      return;
    }
    const saved = await writeWithRollback(
      () => writes.updateCluster(next.id, { name: next.name, definition: next.definition }),
      {
        label,
        rollback: () => {
          if (previous) commit({ ...state, clusters: replaceCluster(state.clusters, previous) });
        },
        onError: (message) => commit({ ...state, lastDataError: message }),
      },
    );
    if (saved) commit({ ...state, clusters: replaceCluster(state.clusters, saved) });
  })();
}

function replaceCluster(clusters: Cluster[], next: Cluster): Cluster[] {
  return clusters.map((cluster) => (cluster.id === next.id ? next : cluster));
}

/** 把条目挂进集群（乐观状态已提交），失败时回滚条目与集群。 */
function persistClusterItemAdd(
  clusterId: string,
  itemId: string,
  previous: { item?: Item; cluster?: Cluster },
  label: string,
): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    const restore = () => {
      if (previous.item) commit({ ...state, items: replaceItemList(state.items, previous.item) });
      if (previous.cluster)
        commit({ ...state, clusters: replaceCluster(state.clusters, previous.cluster) });
    };
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      restore();
      return;
    }
    await writeWithRollback(() => writes.addClusterItem(clusterId, itemId), {
      label,
      rollback: restore,
      onError: (message) => commit({ ...state, lastDataError: message }),
    });
  })();
}

/** 把条目移出集群（乐观状态已提交），失败时回滚条目与集群。 */
function persistClusterItemRemove(
  clusterId: string,
  itemId: string,
  previous: { item?: Item; cluster?: Cluster },
  label: string,
): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    const restore = () => {
      if (previous.item) commit({ ...state, items: replaceItemList(state.items, previous.item) });
      if (previous.cluster)
        commit({ ...state, clusters: replaceCluster(state.clusters, previous.cluster) });
    };
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      restore();
      return;
    }
    await writeWithRollback(() => writes.removeClusterItem(clusterId, itemId), {
      label,
      rollback: restore,
      onError: (message) => commit({ ...state, lastDataError: message }),
    });
  })();
}

/** 关系写入（能力问题 ↔ 材料）。 */
function persistRelation(input: RelationWrite, label: string): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      return;
    }
    await writeWithRollback(() => writes.addRelation(input), {
      label,
      onError: (message) => commit({ ...state, lastDataError: message }),
    });
  })();
}

function persistRelationRemoval(input: Omit<RelationWrite, 'note'>, label: string): void {
  void (async () => {
    const writes = await getWrites().catch(() => null);
    if (!writes) {
      reportWriteError(label, new Error('数据源不可用'));
      return;
    }
    await writeWithRollback(() => writes.removeRelation(input), {
      label,
      onError: (message) => commit({ ...state, lastDataError: message }),
    });
  })();
}

const chatTimers = new Map<string, number>();

function clearChatTimer(chatId: string) {
  const tid = chatTimers.get(chatId);
  if (tid !== undefined) {
    window.clearTimeout(tid);
    chatTimers.delete(chatId);
  }
}

type StartDemoMode = 'execute' | 'explore' | 'handoff' | 'style' | 'gamma' | 'default';

function buildAssistantProse(opts: {
  prompt: string;
  usesGamma: boolean;
  isStyleIntent?: boolean;
  demoMode?: StartDemoMode;
  clusterName?: string;
  sources: Array<{ itemId: string; title: string; excerpt: string }>;
  proposalTitle: string;
  proposalReason: string;
}): string {
  const {
    prompt,
    usesGamma,
    isStyleIntent,
    demoMode,
    clusterName,
    sources,
    proposalTitle,
    proposalReason,
  } = opts;
  const sourceNames =
    sources.length > 0
      ? sources.map((s) => `《${s.title}》`).join('、')
      : '当前已选上下文边界';

  if (isStyleIntent && clusterName) {
    return [
      `已按你的要求「${prompt.slice(0, 36)}」重新编排 **${clusterName}** 的概览排版与视觉密度。`,
      `1. **对齐依据**：综合参考 ${sourceNames} 的结构重点，重排了首屏摘要、高管共识与待裁决板块。`,
      `2. **下一步建议**：你可以先在右侧提案中点击「采用」写入 Cluster 主页视觉配置，或在所属工作区随时微调。`,
    ].join('\n\n');
  }

  if (demoMode === 'explore') {
    return [
      `围绕你对 **Personal Model（个人模型）** 的探索请求，我检索了 ${sourceNames} 的跨上下文痕迹：`,
      `1. **模式识别**：${proposalReason}`,
      `2. **演化提案**：已起草画像节点「**${proposalTitle}**」。按照 Evidence-first 原则，推断结论在未获得你裁决前不会自动写回个人模型。`,
    ].join('\n\n');
  }

  if (demoMode === 'handoff') {
    return [
      `已为 **${clusterName || '当前工作区'}** 梳理跨端交接上下文（Context Handoff Brief），核对来源 ${sourceNames}：`,
      `1. **已收敛核心与阻塞**：${proposalReason}`,
      `2. **交接动作**：已生成交接口径提案「**${proposalTitle}**」。采纳后将同步更新项目摘要，方便外部 Agent 或协作者零偏差接手。`,
    ].join('\n\n');
  }

  if (demoMode === 'execute') {
    return [
      `已进入 **执行工作流**，围绕 ${sourceNames} 检视约束规则与核心取舍：`,
      `1. **执行梳理**：${proposalReason}`,
      `2. **待裁决提案**：已起草「**${proposalTitle}**」。按 GSC 状态锁约定，请在下方点击「采用」或「不用」完成写回裁决。`,
    ].join('\n\n');
  }

  if (usesGamma) {
    return [
      `我以 **Gamma 跨视角对照** 视角检索了 ${sourceNames}，重点排查是否存在单侧论据过早收敛的风险：`,
      `1. **对照发现**：${proposalReason}`,
      `2. **建议动作**：生成了质询提案「**${proposalTitle}**」，等待你裁决是否补充为显式对照标记。`,
    ].join('\n\n');
  }

  return [
    `围绕你的指令，我优先核对了 ${sourceNames} 的核心上下文与既有边界：`,
    `1. **梳理结论**：${proposalReason}`,
    `2. **待确认提案**：已起草「**${proposalTitle}**」。按照 GSC 约定，我不会擅自改写事实库，请你在下方直接裁决「采用」或「不用」。`,
  ].join('\n\n');
}

function buildRichArtifactBlocks(opts: {
  prompt: string;
  usesGamma: boolean;
  demoMode: StartDemoMode;
  clusterId?: string;
  clusterName?: string;
  sources: Array<{ itemId: string; title: string; excerpt: string }>;
  proposal: Proposal;
  sampleItem?: Item;
}): { extraBlocks: ChatBlock[]; followUps: string[] } {
  const { prompt, usesGamma, demoMode, clusterName, sources, proposal, sampleItem } = opts;
  const now = nowIsoString();
  const scopeLabel = clusterName ? `${clusterName}` : '全局已选上下文';

  const traceBlock: ChatBlock = {
    id: makeId('blk'),
    type: 'tool_trace',
    createdAt: now,
    toolCalls: [
      {
        id: makeId('tc'),
        tool: 'search_context',
        scope: scopeLabel,
        resultSummary:
          sources.length > 0
            ? `命中 ${sources.length} 条可溯源依据（${sources.map((s) => s.title.slice(0, 14)).join('、')}）。`
            : '扫描本地对象与规则索引，未发现显式挂载原始材料。',
        hitCount: sources.length,
        latencyMs: 34,
        status: sources.length > 0 ? 'ok' : 'warn',
      },
      {
        id: makeId('tc'),
        tool: usesGamma
          ? 'gamma_contrast_check'
          : demoMode === 'explore'
          ? 'read_personal_model'
          : demoMode === 'handoff'
          ? 'export_passport'
          : 'check_proposal_lock',
        scope: usesGamma ? '反方边界检视' : '状态锁与权限校核',
        resultSummary: usesGamma
          ? '检测单侧论据过早收敛风险，已标注需保留正反对照依据。'
          : '校验未决提案与已生效事实隔离状态，确保写入前必须经过人工确认。',
        hitCount: 1,
        latencyMs: 28,
        status: usesGamma ? 'warn' : 'ok',
      },
    ],
  };

  const extraBlocks: ChatBlock[] = [traceBlock];
  let followUps: string[] = [
    '请 @Gamma 从反方视角复核当前提案的潜在漏洞',
    '把本轮结论整理为可交接的 Context Passport 片段',
  ];

  if (usesGamma || /(对比|取舍|BOM|冲突|路线)/.test(prompt)) {
    extraBlocks.push({
      id: makeId('blk'),
      type: 'comparison',
      createdAt: now,
      comparison: {
        title: usesGamma
          ? '正反视角对照矩阵（Gamma 边界检查）'
          : '候选方案核心指标对照',
        subtitle: `作用域：${scopeLabel}`,
        columns: ['当前优先提案路径', '替代 / 保守观测路径'],
        rows: [
          {
            metric: '证据支撑度',
            leftValue: sources.length > 0 ? `已锚定 ${sources.length} 份直接出处` : '依赖现有规则推理',
            rightValue: '需额外补充跨区域或反方样本',
            winner: 'left',
          },
          {
            metric: '团队接手与落地成本',
            leftValue: '边界清晰 · 可立即写入提案裁决',
            rightValue: '维持现状 · 保留模糊空间',
            winner: 'left',
          },
          {
            metric: '过早收敛风险',
            leftValue: usesGamma ? '存在样本局限提醒，建议保留标注' : '受 Proposal 状态锁保护，可随时撤回',
            rightValue: '几乎无改动风险，但推进变慢',
            winner: 'tie',
          },
        ],
        verdictSummary: proposal.reason,
      },
    });
    followUps = [
      '生成一份对应的人工核验清单，确认后再写回',
      '把对照结论映射成一条结构化「决策」对象',
    ];
  } else if (demoMode === 'handoff') {
    extraBlocks.push({
      id: makeId('blk'),
      type: 'artifact',
      createdAt: now,
      artifact: {
        title: `${clusterName || '当前工作区'} · Context Passport 交接包`,
        format: 'markdown',
        filename: 'context-passport-handoff.md',
        body: [
          `# Context Passport · ${clusterName || 'GSC Workspace'}`,
          '',
          '## 核心结论与交接定位',
          `- ${proposal.proposedValue}`,
          '',
          '## 已绑定原始出处',
          ...(sources.length > 0
            ? sources.map((s) => `- 《${s.title}》：${s.excerpt}`)
            : ['- （当前基于项目已确认事实归纳）']),
          '',
          '## 下游 Agent 约束',
          '- 未经人类确认的 Pending Proposal 一律不可作为事实引用。',
        ].join('\n'),
      },
    });
    followUps = [
      '把这份交接包压缩成给研发 Agent 的 5 行约束提示词',
      '检查这个项目还有哪些未回答的能力问题需要补齐',
    ];
  } else if (demoMode === 'explore') {
    extraBlocks.push({
      id: makeId('blk'),
      type: 'object_preview',
      createdAt: now,
      objectPreview: {
        itemId: sampleItem?.id,
        kind: sampleItem?.category === 'object' ? (sampleItem.kind as 'concept' | 'decision' | 'hypothesis' | 'cq') : 'hypothesis',
        axis: '方向',
        title: proposal.proposedPortrait?.title ?? proposal.title,
        summary: proposal.proposedPortrait?.assertion ?? proposal.proposedValue,
        relationsCount: sources.length,
        fields: [
          {
            key: '来源类型',
            value: proposal.proposedPortrait?.origin === 'explicit' ? '用户明确表达' : '跨上下文系统推断',
            changed: true,
          },
          {
            key: '状态迁跃',
            previous: '候选理解（Proposed）',
            value: '待确认后写入 Personal Model',
            changed: true,
          },
          {
            key: '核心出处',
            value: sources[0]?.title ?? '当前工作台上下文',
          },
        ],
      },
    });
    followUps = [
      '展开这条个人理解背后的全部跨项目证据时间线',
      '设定一条协作红线：以后遇到类似决策自动提醒我',
    ];
  } else if (demoMode === 'execute' || demoMode === 'style') {
    extraBlocks.push({
      id: makeId('blk'),
      type: 'checklist',
      createdAt: now,
      checklist: {
        title: '裁决前置核验清单（可点击勾选）',
        subtitle: '确认关键边界后在下方点击「采用」',
        items: [
          {
            id: makeId('chk'),
            label: '核对提案所引用的原始材料边界是否完整',
            detail: sources.length > 0 ? `已引用 ${sources.map((s) => s.title).join('、')}` : '当前为通用规则推演',
            checked: sources.length > 0,
            priority: 'required',
          },
          {
            id: makeId('chk'),
            label: '确认写回影响范围符合预期（支持 10 秒内撤回）',
            detail: proposal.impactScope,
            checked: false,
            priority: 'required',
          },
          {
            id: makeId('chk'),
            label: '是否同步通知关联 Cluster 的外部 MCP 客户端',
            checked: false,
            priority: 'recommended',
          },
        ],
      },
    });
    followUps = [
      '补充一条反向约束，防止下游 Agent 误读这条规则',
      '把这项变更涉及的结构化对象字段展示出来',
    ];
  }

  return { extraBlocks, followUps };
}

function buildV3PlanNodes(opts: {
  prompt: string;
  usesGamma: boolean;
  demoMode: StartDemoMode;
  clusterName?: string;
  sourcesCount: number;
}): PlanNode[] {
  const { prompt, usesGamma, demoMode, clusterName, sourcesCount } = opts;
  const scope = clusterName ? `「${clusterName}」` : '当前上下文';
  return enforcePlanGraphConstraints([
    {
      id: makeId('stage'),
      phase: 'Phase 1 · 边界与收集',
      kind: 'collect',
      name: `检索 ${scope} 依据`,
      steps: [
        sourcesCount > 0
          ? `读取已锁定的 ${sourcesCount} 份核心依据并过滤未授权域`
          : '扫描本地对象与规则索引边界',
      ],
      assumption: `假设 ${scope} 已勾选材料可覆盖本轮核心问题。`,
      acceptance: '返回带原始出处索引的可见依据清单，零静默越权读取。',
      acceptanceChecked: true,
      status: 'done',
      reversible: true,
    },
    {
      id: makeId('stage'),
      phase: 'Phase 2 · 分析与组装',
      kind: usesGamma ? 'synthesize' : demoMode === 'handoff' ? 'compose' : 'synthesize',
      name: usesGamma
        ? 'Gamma 反方边界对照'
        : demoMode === 'handoff'
        ? '组装 Context Passport 交付包'
        : '交叉核验与表单梳理',
      steps: [
        `结合指令“${prompt.slice(0, 32)}”核对潜在假设冲突`,
        '生成可交互审阅表或结构化对照摘要',
      ],
      assumption: '假设对立观点应同时保留原始引用而非折中合并。',
      acceptance: '完成节点内假设校验，无遗漏反证或硬约束。',
      acceptanceChecked: false,
      status: 'awaiting_user',
      reversible: true,
    },
    {
      id: makeId('stage'),
      phase: 'Phase 3 · 写前确认',
      kind: 'confirm',
      name: '写前 Diff 审阅与提案裁决',
      steps: [
        '展示写入前后字段 Diff，需勾选确认后才生成最终裁决动作',
      ],
      assumption: '任何修改既有事实库或 Cluster 定义的操作均为不可逆写入闸门。',
      acceptance: '用户显式勾选并确认写前 Diff，或完成提案裁决。',
      acceptanceChecked: false,
      status: 'pending',
      reversible: false,
    },
  ]);
}

function extractUiSpecsMap(blocks: ChatBlock[]): Record<string, UiFlowSpec> {
  const map: Record<string, UiFlowSpec> = {};
  blocks.forEach((b) => {
    if (b.uiFlow) {
      map[b.id] = JSON.parse(JSON.stringify(b.uiFlow)) as UiFlowSpec;
    }
  });
  return map;
}

function createTaskCheckpoint(opts: {
  chatId: string;
  planBlockId: string;
  stageId: string;
  stageName: string;
  reversible: boolean;
  label: string;
  planNodes: PlanNode[];
  planVersion: number;
  planTitle?: string;
  blocks: ChatBlock[];
  chatStatus: ChatSession['status'];
}): TaskCheckpoint {
  const clonedNodes = JSON.parse(JSON.stringify(opts.planNodes)) as PlanNode[];
  const uiSpecs = extractUiSpecsMap(opts.blocks);
  const stateHash = computeStateHash({
    planNodes: clonedNodes,
    planVersion: opts.planVersion,
    uiSpecs,
  });
  return {
    id: makeId('cp'),
    chatId: opts.chatId,
    planBlockId: opts.planBlockId,
    stageId: opts.stageId,
    stageName: opts.stageName,
    stateHash,
    reversible: opts.reversible,
    label: opts.label,
    createdAt: nowIsoString(),
    snapshot: {
      planNodes: clonedNodes,
      planVersion: opts.planVersion,
      planTitle: opts.planTitle,
      uiSpecs,
      chatStatus: opts.chatStatus,
    },
  };
}

function maybeBuildUiFlowSpec(opts: {
  prompt: string;
  clusterName?: string;
  sources: Array<{ itemId: string; title: string; excerpt: string }>;
  proposal: Proposal;
  sampleItem?: Item;
  stageId?: string;
  visibleItemIds: Set<string>;
}): UiFlowSpec | null {
  const { prompt, clusterName, sources, proposal, sampleItem, stageId, visibleItemIds } = opts;
  const shouldEmit =
    /(整理|onboarding|关键信息|表单|信息确认|床垫|审阅|配置|参数)/i.test(prompt);
  if (!shouldEmit) return null;

  const isIrreversible = /(删除|覆盖|重置|不可逆|销毁)/.test(prompt);
  const targetTitle = sampleItem?.title ?? proposal.title;

  return validateAndNormalizeUiFlowSpec(
    {
      id: makeId('uiflow'),
      title: `${clusterName ? `${clusterName} · ` : ''}关键信息审阅与写前确认`,
      stageId,
      status: 'active',
      nodes: [
        {
          key: 'review_key_facts',
          intent: 'review',
          component: 'table.review',
          props: {
            rows: [
              {
                key: 'target_scope',
                label: '作用域 Cluster',
                value: clusterName ?? '当前工作区',
                editable: true,
              },
              {
                key: 'core_proposition',
                label: '待确认主张',
                value: proposal.proposedValue.slice(0, 72),
                previous: '待整理草稿',
                editable: true,
              },
              {
                key: 'primary_evidence',
                label: '主锚定依据',
                value: sources[0]?.title ?? targetTitle,
                editable: true,
              },
            ],
          },
        },
        {
          key: 'choose_strategy',
          intent: 'choose',
          component: 'choice.single',
          props: {
            options: [
              {
                id: 'opt_tiered',
                label: '写入待裁决提案（推荐）',
                detail: '保留状态锁，提交后可在概览与对话流随时撤回',
              },
              {
                id: 'opt_draft',
                label: '先存为草稿备注',
                detail: '暂不修改既有对象定义，仅追加溯源记录',
              },
            ],
            selectedIds: ['opt_tiered'],
          },
        },
        {
          key: 'collect_reviewer_note',
          intent: 'collect',
          component: 'form.fields',
          props: {
            fields: [
              {
                name: 'reviewer_note',
                label: '补充审阅备注（回流同步至计划）',
                type: 'text',
                value: '',
                placeholder: '填写背景约束或核对说明…',
              },
            ],
          },
        },
        {
          key: 'ref_sources',
          intent: 'reference',
          component: 'chips.refs',
          props: {
            itemIds: sources.map((s) => s.itemId),
          },
        },
        {
          key: 'confirm_final',
          intent: 'confirm',
          component: 'confirm.write',
          props: {
            diffSummary: '确认上方审阅字段与路径选择后，将生成可追溯提案并同步推进计划阶段。',
            proposals: [
              {
                kind:
                  proposal.type === 'definition'
                    ? 'cluster_definition'
                    : proposal.type === 'rename'
                    ? 'meta_rename'
                    : 'meta_tag',
                arg: sampleItem?.id ?? proposal.targetClusterId ?? 'cluster_001',
                label: proposal.title.slice(0, 36),
                before: '待梳理状态',
                after: proposal.proposedValue.slice(0, 48),
              },
            ],
            acknowledged: false,
            reversible: !isIrreversible,
            submitted: false,
          },
        },
      ],
    },
    visibleItemIds
  );
}

// ============================================================================
// Actions
// ============================================================================

export const gscActions = {
  hydrateWorkspace,
  loadUsers,
  loadItems,
  loadClusters,
  loadProposals,
  loadEvents,

  resetDemoData() {
    // 实体不再存 localStorage：重置本地偏好后重新从数据源水合。
    commit(createDefaultState());
    void hydrateWorkspace();
  },

  clearAllData() {
    const emptyState: GscState = {
      ...createDefaultState(),
      items: [],
      clusters: [],
      proposals: [],
      events: [],
      chats: [],
      canvasFragments: [
        {
          id: 'frag_placeholder_empty',
          clusterLabel: '空白画像',
          assertion: '这里还缺一条可用材料来合成你的兴趣聚落',
          x: 280,
          y: 220,
          isPlaceholder: true,
        },
      ],
    };
    commit(emptyState);
  },

  toggleTheme() {
    const currentEffective = resolveEffectiveTheme(state.settings);
    const nextTheme = currentEffective === 'light' ? 'dark' : 'light';
    commit({
      ...state,
      settings: { ...state.settings, theme: nextTheme, themeMode: nextTheme },
    });
  },

  updateSettings(patch: Partial<AppSettings>) {
    const nextSettings: AppSettings = { ...state.settings, ...patch };
    if (patch.languageMode !== undefined) {
      nextSettings.languageMode = patch.languageMode;
      nextSettings.language = resolveEffectiveLanguage(
        patch.languageMode,
        nextSettings.language
      );
    } else if (patch.language !== undefined) {
      nextSettings.language = patch.language;
      nextSettings.languageMode = patch.language;
    }
    if (patch.theme && !patch.themeMode) {
      nextSettings.themeMode = patch.theme;
    } else if (patch.themeMode) {
      if (patch.themeMode === 'system') {
        nextSettings.theme =
          typeof window !== 'undefined' &&
          window.matchMedia &&
          window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
      } else {
        nextSettings.theme = patch.themeMode;
      }
    }
    commit({
      ...state,
      settings: nextSettings,
    });
  },

  probeModelConnection(simulateSuccess: boolean) {
    const providerId = state.settings.providerId;
    if (providerId !== 'local_demo' && providerId !== 'ollama' && !state.settings.keyConfigured) {
      commit({
        ...state,
        settings: {
          ...state.settings,
          keyVerified: false,
          probeStatus: 'failed',
          probeMessage: '未检测到密钥：请先填入密钥，或切换为「纯本地演示引擎」。',
        },
      });
      return;
    }

    commit({
      ...state,
      settings: { ...state.settings, probeStatus: 'probing', probeMessage: '正在探测端点连通性…' },
    });

    window.setTimeout(() => {
      if (simulateSuccess) {
        commit({
          ...state,
          settings: {
            ...state.settings,
            keyVerified: true,
            probeStatus: 'verified',
            probeLatencyMs: providerId === 'local_demo' ? 12 : providerId === 'ollama' ? 45 : 182,
            probeMessage:
              providerId === 'local_demo'
                ? '纯本地规则引擎就绪（12ms · 零外部请求）。'
                : `连接已验证（182ms · 支持上下文边界与结构化提案输出）。`,
          },
        });
      } else {
        commit({
          ...state,
          settings: {
            ...state.settings,
            keyVerified: false,
            probeStatus: 'unverified',
            probeLatencyMs: undefined,
            probeMessage:
              '探测失败（401 鉴权未通过或端点超时）：密钥已配置但未验证，请核对密钥或切回纯本地演示引擎。',
          },
        });
      }
    }, 550);
  },

  selectModelTier(tier: ModelTierId) {
    const meta = getModelTierMeta(tier);
    commit({
      ...state,
      settings: {
        ...state.settings,
        providerId: 'deepseek',
        provider: 'DeepSeek',
        modelName: meta.modelName,
        modelTier: tier,
        modelSourceMode: 'built_in_tier',
        reasoningEffort: meta.effort,
        baseUrl: 'https://api.deepseek.com',
        keyConfigured: true,
        keyVerified: true,
        probeStatus: 'verified',
        probeMessage: `Default · ${meta.label} 挡位（${meta.shortTag}）已就绪。`,
        taskRoutes: {
          ...state.settings.taskRoutes,
          chat: {
            ...state.settings.taskRoutes.chat,
            model: meta.modelName,
          },
        },
      },
    });
  },

  upgradeSubscription(payload: {
    plan: PlanTierId;
    cycle: BillingCycle;
    paymentMethod: PaymentMethodId;
    amountCny: number;
    amountUsd: number;
  }): PaymentRecord {
    const now = nowIsoString();
    const spec = getPlanSpec(payload.plan);
    const renewal = new Date();
    if (payload.cycle === 'yearly') {
      renewal.setFullYear(renewal.getFullYear() + 1);
    } else {
      renewal.setMonth(renewal.getMonth() + 1);
    }
    const receipt: PaymentRecord = {
      id: makeId('pay'),
      plan: payload.plan,
      cycle: payload.cycle,
      method: payload.paymentMethod,
      amountCny: payload.amountCny,
      amountUsd: payload.amountUsd,
      createdAt: now,
      receiptCode: `GSC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Date.now()
        .toString(36)
        .slice(-4)
        .toUpperCase()}`,
      status: 'paid',
    };
    const actorName = getActiveActorName(state);
    const methodLabel =
      payload.paymentMethod === 'paypal'
        ? 'PayPal'
        : payload.paymentMethod === 'wechat'
        ? '微信支付'
        : '支付宝';

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 通过 ${methodLabel} 将订阅升级至 ${spec.name}（${
        payload.cycle === 'yearly' ? '年付' : '月付'
      }），已提升 Fast/Heavy/MAX 额度并解锁自定义 API`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      events: [evt, ...state.events],
      subscription: {
        plan: payload.plan,
        billingCycle: payload.cycle,
        renewalDate: renewal.toISOString(),
        tierUsage: {
          fast: {
            used: Math.min(state.subscription.tierUsage.fast.used, spec.quotas.fast),
            limit: spec.quotas.fast,
          },
          heavy: {
            used: Math.min(state.subscription.tierUsage.heavy.used, spec.quotas.heavy),
            limit: spec.quotas.heavy,
          },
          max: {
            used: Math.min(state.subscription.tierUsage.max.used, spec.quotas.max),
            limit: spec.quotas.max,
          },
        },
        paymentHistory: [receipt, ...state.subscription.paymentHistory],
      },
    });
    return receipt;
  },

  saveModelConfig(payload: {
    providerId: AppSettings['providerId'];
    provider: string;
    modelName: string;
    baseUrl: string;
    rawKey?: string;
  }) {
    if (state.subscription.plan === 'free') {
      return false;
    }
    const hasKey =
      payload.providerId === 'local_demo' || payload.providerId === 'ollama'
        ? true
        : payload.rawKey !== undefined
        ? payload.rawKey.trim().length > 0
        : state.settings.keyConfigured;

    const masked =
      payload.rawKey && payload.rawKey.trim().length > 0
        ? payload.rawKey.trim().length > 8
          ? `${payload.rawKey.trim().slice(0, 4)}••••••••••••${payload.rawKey.trim().slice(-4)}`
          : '••••••••'
        : hasKey
        ? state.settings.apiKeyMasked
        : '';

    // 修改配置后强制回到“已配置，未验证”状态，绝不伪造绿灯
    commit({
      ...state,
      settings: {
        ...state.settings,
        providerId: payload.providerId,
        provider: payload.provider,
        modelName: payload.modelName,
        modelSourceMode: 'custom_api',
        baseUrl: payload.baseUrl,
        apiKeyMasked: masked,
        keyConfigured: hasKey,
        keyVerified: false,
        probeStatus: hasKey ? 'unverified' : 'idle',
        probeLatencyMs: undefined,
        probeMessage: hasKey
          ? '配置已保存，状态重置为「已配置，未验证」，请点击探测连接。'
          : '已清空密钥，当前处于未配置状态。',
      },
    });
    return true;
  },

  selectStartModel(payload: {
    providerId: AppSettings['providerId'];
    provider: string;
    modelName: string;
    baseUrl: string;
  }) {
    if (state.subscription.plan === 'free') {
      return false;
    }
    const isLocal = payload.providerId === 'local_demo' || payload.providerId === 'ollama';
    const switchedProvider = payload.providerId !== state.settings.providerId;
    commit({
      ...state,
      settings: {
        ...state.settings,
        providerId: payload.providerId,
        provider: payload.provider,
        modelName: payload.modelName,
        modelSourceMode: 'custom_api',
        baseUrl: payload.baseUrl,
        keyConfigured: isLocal ? true : state.settings.keyConfigured,
        keyVerified: isLocal ? true : switchedProvider ? false : state.settings.keyVerified,
        probeStatus: isLocal
          ? 'verified'
          : switchedProvider
          ? state.settings.keyConfigured
            ? 'unverified'
            : 'idle'
          : state.settings.probeStatus,
        taskRoutes: {
          ...state.settings.taskRoutes,
          chat: {
            ...state.settings.taskRoutes.chat,
            model: payload.modelName,
          },
        },
      },
    });
    return true;
  },

  removeModelKey() {
    commit({
      ...state,
      settings: {
        ...state.settings,
        apiKeyMasked: '',
        keyConfigured: false,
        keyVerified: false,
        probeStatus: 'idle',
        probeLatencyMs: undefined,
        probeMessage: '密钥已移除，对话将停留在规则推演模式。',
      },
    });
  },

  updateTaskRoute(
    taskKey: keyof AppSettings['taskRoutes'],
    patch: Partial<AppSettings['taskRoutes']['drafting']>
  ) {
    if (state.subscription.plan === 'free' && patch.model) {
      return false;
    }
    commit({
      ...state,
      settings: {
        ...state.settings,
        taskRoutes: {
          ...state.settings.taskRoutes,
          [taskKey]: {
            ...state.settings.taskRoutes[taskKey],
            ...patch,
          },
        },
      },
    });
    return true;
  },

  adjudicateModelSuggestion(decision: 'accepted' | 'rejected') {
    const sug = state.settings.modelSuggestion;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const nextChatRoute =
      decision === 'accepted'
        ? { ...state.settings.taskRoutes.chat, model: sug.targetModel }
        : state.settings.taskRoutes.chat;

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative:
        decision === 'accepted'
          ? `${actorName} 采纳模型建议：将对话操作流路由升级为 ${sug.targetModel}`
          : `${actorName} 拒绝并跳过了模型切换建议「${sug.title}」`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        taskRoutes: {
          ...state.settings.taskRoutes,
          chat: nextChatRoute,
        },
        modelSuggestion: {
          ...sug,
          status: decision,
        },
      },
    });
  },

  addTagValue(groupKey: string, newValue: string) {
    const val = newValue.trim();
    if (!val) return;
    const tags = state.settings.tags.map((t) =>
      t.key === groupKey && !t.values.includes(val)
        ? { ...t, values: [...t.values, val] }
        : t
    );
    commit({ ...state, settings: { ...state.settings, tags } });
  },

  removeTagValue(groupKey: string, valueToRemove: string) {
    const tags = state.settings.tags.map((t) =>
      t.key === groupKey
        ? { ...t, values: t.values.filter((v) => v !== valueToRemove) }
        : t
    );
    commit({ ...state, settings: { ...state.settings, tags } });
  },

  loginLocal(userId: string) {
    const user = state.users.find((u) => u.id === userId);
    commit({
      ...state,
      loggedInUserId: userId,
      settings: user
        ? { ...state.settings, localAccountName: `${user.name}（本机工作台）` }
        : state.settings,
    });
  },

  registerLocalAccount(payload: {
    name: string;
    email: string;
    role: User['role'];
    bio?: string;
    companionName?: string;
  }): User {
    const cleanName = payload.name.trim() || '新成员';
    const initial = cleanName.slice(0, 1).toUpperCase();
    const palette = ['#111111', '#374151', '#4A5568', '#52525B', '#E35D94'];
    const color = palette[state.users.length % palette.length];
    const roleLabel =
      payload.role === 'owner'
        ? '所有者'
        : payload.role === 'editor'
        ? '协作者'
        : '只读';
    const newUser: User = {
      id: makeId('user'),
      name: cleanName,
      role: payload.role,
      roleLabel,
      initial,
      color,
      bio:
        payload.bio?.trim() ||
        `${payload.email.trim()} · 通过本地工作台创建的新身份`,
    };
    const now = nowIsoString();
    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: newUser.id,
      actorName: cleanName,
      narrative: `${cleanName} 创建并切入了本地工作台账户（${roleLabel}）`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({
      ...state,
      users: [...state.users, newUser],
      loggedInUserId: newUser.id,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        localAccountName: `${cleanName}（本机工作台）`,
        companionName: payload.companionName?.trim() || state.settings.companionName,
      },
    });
    return newUser;
  },

  completeOnboarding() {
    commit({ ...state, onboardingCompleted: true });
  },

  completeOnboardingWithProfile(payload: {
    companionName: string;
    connectedPlatforms: Array<string | { id: string; label: string; handle: string }>;
    coordinatesInput?: string;
    acceptedInferences: Array<{ id: string; text: string; source: string }>;
    selectedMetaTags?: string[];
    providerId?: ModelProviderId;
    modelName?: string;
    modelTier?: ModelTierId;
    roleLabel?: string;
    goalNote?: string;
    guardrails?: {
      proposalLock: boolean;
      gammaContrast: boolean;
      strictBoundary: boolean;
    };
    bindExtension?: boolean;
  }) {
    const now = nowIsoString();
    const cleanCompanion = payload.companionName.trim() || 'Tau';
    const activeUser =
      state.users.find((u) => u.id === state.loggedInUserId) ?? state.users[0];

    const extraFragments: UserCanvasFragment[] = payload.acceptedInferences.map(
      (inf, idx) => ({
        id: makeId('frag'),
        clusterLabel: '初始画像校准',
        title: inf.text.slice(0, 20),
        assertion: inf.text,
        whyUnderstood: `来自入驻引导阶段通过「${inf.source}」的首次授权绑定与用户手动确认。`,
        topicCategory: idx === 1 ? 'preferences' : idx === 2 ? 'goals' : 'patterns',
        origin: 'explicit',
        status: 'confirmed',
        firstObservedAt: now,
        kind: idx === 1 ? 'rule' : 'trait',
        axis: idx === 0 ? '信息' : idx === 1 ? '立场' : '方向',
        agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
        relations: [],
        historyLog: [
          {
            id: makeId('hist'),
            timestamp: now,
            event: `入驻校准期间由用户确认写入初始模型`,
            status: 'confirmed',
          },
        ],
        x: 160 + (idx % 2) * 290,
        y: 130 + Math.floor(idx / 2) * 165,
      })
    );

    const cleanGoal = payload.goalNote?.trim();
    if (cleanGoal) {
      extraFragments.push({
        id: makeId('frag'),
        clusterLabel: payload.roleLabel ? `${payload.roleLabel} · 初始目标` : '初始聚焦目标',
        title: cleanGoal.slice(0, 22),
        assertion: cleanGoal,
        whyUnderstood: '来自入驻第 01 步用户亲手设定的当前核心聚焦目标。',
        topicCategory: 'goals',
        origin: 'explicit',
        status: 'confirmed',
        firstObservedAt: now,
        kind: 'trait',
        axis: '方向',
        agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
        relations: [],
        historyLog: [
          {
            id: makeId('hist'),
            timestamp: now,
            event: '入驻引导第 01 步设定聚焦目标',
            status: 'confirmed',
          },
        ],
        x: 160,
        y: 130 + Math.ceil(extraFragments.length / 2) * 165,
      });
    }

    const normalizedBindings = payload.connectedPlatforms.map((entry) =>
      typeof entry === 'string'
        ? { id: entry, label: entry, handle: entry }
        : entry
    );

    const boundSources: SyncSource[] = normalizedBindings.map((b) => ({
      id: makeId('src'),
      name: `${b.label} · ${b.handle}`.slice(0, 42),
      type:
        b.id === 'obsidian' || b.id === 'notion'
          ? '双链笔记 / 知识库'
          : b.id === 'mcp' || b.id === 'github'
          ? '开发与 Agent 协议'
          : b.id === 'extension'
          ? '浏览器采集网关'
          : '外部思考来源',
      lastSyncedAt: now,
      status: 'connected',
      itemCount: 12,
    }));

    const coordText = payload.coordinatesInput?.trim();
    const coordSources: SyncSource[] = coordText
      ? [
          {
            id: makeId('src'),
            name: `初始坐标：${coordText.slice(0, 26)}`,
            type: '外部坐标 / 秘密基地',
            lastSyncedAt: now,
            status: 'connected',
            itemCount: 3,
          },
        ]
      : [];

    const existingNames = new Set(state.syncSources.map((s) => s.name));
    const mergedSources = [
      ...coordSources,
      ...boundSources.filter((s) => !existingNames.has(s.name)),
      ...state.syncSources,
    ];

    const nextExtensionGateway = payload.bindExtension
      ? {
          ...state.extensionGateway,
          connectionStatus: 'connected' as const,
          boundAccount: {
            ...state.extensionGateway.boundAccount,
            isBound: true,
            accountName: activeUser?.name || state.extensionGateway.boundAccount.accountName,
            boundAt: now,
          },
        }
      : state.extensionGateway;

    const chosenTier = payload.modelTier ?? state.settings.modelTier ?? 'heavy';
    const chosenTierMeta = getModelTierMeta(chosenTier);
    const keepCustomApi = state.settings.modelSourceMode === 'custom_api';

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName: activeUser?.name ?? 'Ceaser',
      narrative: `${activeUser?.name ?? 'Ceaser'} 完成入驻校准（${
        payload.roleLabel ? `${payload.roleLabel} · ` : ''
      }绑定 ${normalizedBindings.length} 处来源 · 挡位 Default ${chosenTierMeta.label} · 激活伴灵「${cleanCompanion}」· 采纳 ${payload.acceptedInferences.length} 条初始画像）`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      onboardingCompleted: true,
      syncSources: mergedSources,
      extensionGateway: nextExtensionGateway,
      canvasFragments:
        extraFragments.length > 0
          ? [...extraFragments, ...state.canvasFragments]
          : state.canvasFragments,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        companionName: cleanCompanion,
        ...(payload.guardrails
          ? { lowConfidenceGuard: payload.guardrails.gammaContrast }
          : {}),
        ...(!keepCustomApi && payload.modelTier
          ? {
              providerId: 'deepseek',
              provider: 'DeepSeek',
              modelTier: chosenTier,
              modelSourceMode: 'built_in_tier',
              modelName: chosenTierMeta.modelName,
              reasoningEffort: chosenTierMeta.effort,
              baseUrl: 'https://api.deepseek.com',
              keyConfigured: true,
              keyVerified: true,
              probeStatus: 'verified',
              probeMessage: `Default · ${chosenTierMeta.label} 挡位（${chosenTierMeta.shortTag}）已就绪。`,
              taskRoutes: {
                ...state.settings.taskRoutes,
                chat: {
                  ...state.settings.taskRoutes.chat,
                  model: chosenTierMeta.modelName,
                },
              },
            }
          : payload.providerId
          ? {
              providerId: payload.providerId,
              provider: payload.providerId,
              modelName: payload.modelName || state.settings.modelName,
              keyConfigured: true,
            }
          : {}),
      },
    });
  },

  // --------------------------------------------------------------------------
  // Cluster & Capability Question Actions
  // --------------------------------------------------------------------------
  async createCluster(
    name: string,
    definition: string,
    options?: { withTemplateQuestions?: boolean; templateId?: ClusterTemplateId }
  ): Promise<Cluster | null> {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const tpl = options?.templateId ?? (options?.withTemplateQuestions ? 'research' : 'blank');

    const buildQuestionsForTemplate = (): CapabilityQuestion[] => {
      if (tpl === 'blank' && !options?.withTemplateQuestions) return [];
      if (tpl === 'takeover') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `「${cleanName}」当前的既有产出、关键干系人与硬约束是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '轨迹',
            prompt: `前面团队已经踩过哪些坑，或者有哪些方案已经被否决？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '方向',
            prompt: `接下来两周最优先要打通的卡点或里程碑是什么？`,
            supportingItemIds: [],
          },
        ];
      }
      if (tpl === 'handoff') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `外部 Agent 接手「${cleanName}」前必须遵守的输入格式与事实边界是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '立场',
            prompt: `遇到不确定取舍时，Agent 必须停下来请人裁决的红线是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '方向',
            prompt: `本次任务最终需要交付成什么可直接复用的产物？`,
            supportingItemIds: [],
          },
        ];
      }
      if (tpl === 'contrast') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `不同材料或成员之间，有哪些核心事实本身是一致的？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '立场',
            prompt: `各方结论产生根本分歧的前置假设分别是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '轨迹',
            prompt: `目前各自拿出了哪些一线实证来支撑自己的主张？`,
            supportingItemIds: [],
          },
        ];
      }
      return [
        {
          id: makeId('cq'),
          axis: '信息',
          prompt: `「${cleanName}」的核心事实与硬性边界约束是什么？`,
          supportingItemIds: [],
        },
        {
          id: makeId('cq'),
          axis: '轨迹',
          prompt: `围绕「${cleanName}」已经做过哪些尝试或被否决的方案？`,
          supportingItemIds: [],
        },
        {
          id: makeId('cq'),
          axis: '立场',
          prompt: `对外交付或决策评审时，最关键的一条判断依据是什么？`,
          supportingItemIds: [],
        },
      ];
    };

    const templateQuestions = buildQuestionsForTemplate();

    const writes = await getWrites().catch((error) => {
      reportWriteError('新建 Cluster', error);
      return null;
    });
    if (!writes) return null;

    let created: Cluster;
    try {
      created = await writes.createCluster({
        name: cleanName,
        definition: definition.trim() || '等待补充 Cluster 一句话定义与首批材料。',
      });
    } catch (error) {
      reportWriteError('新建 Cluster', error);
      return null;
    }

    // 模板问题 = 真正的 CQ 条目（后端分配 id）并挂进新 Cluster。
    const questions: CapabilityQuestion[] = [];
    for (const question of templateQuestions) {
      try {
        const saved = await writes.createItem(
          createCapabilityQuestionItem(created.id, created.name, question)
        );
        await writes.addClusterItem(created.id, saved.id);
        questions.push({
          id: saved.id,
          axis: question.axis,
          prompt: question.prompt,
          supportingItemIds: [],
        });
      } catch (error) {
        reportWriteError('创建能力问题', error);
      }
    }

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const newCluster: Cluster = {
      ...created,
      members:
        created.members.length > 0
          ? created.members
          : [{ userId: state.loggedInUserId, role: 'owner' }],
      questions,
      lastTouchedAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: newCluster.id,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 新建了 Cluster「${newCluster.name}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      clusters: [newCluster, ...state.clusters],
      events: [evt, ...state.events],
    });
    return newCluster;
  },

  toggleClusterSource(clusterId: string, itemId: string) {
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const exists = c.selectedSourceIds.includes(itemId);
      const selectedSourceIds = exists
        ? c.selectedSourceIds.filter((id) => id !== itemId)
        : [...c.selectedSourceIds, itemId];
      return {
        ...c,
        selectedSourceIds,
        needsRecompute: true,
        lastTouchedAt: nowIsoString(),
      };
    });
    commit({ ...state, clusters });
  },

  toggleAllClusterSources(clusterId: string) {
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const allSelected = c.selectedSourceIds.length === c.itemIds.length && c.itemIds.length > 0;
      return {
        ...c,
        selectedSourceIds: allSelected ? [] : [...c.itemIds],
        needsRecompute: true,
        lastTouchedAt: nowIsoString(),
      };
    });
    commit({ ...state, clusters });
  },

  recomputeCluster(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, needsRecompute: false, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 基于勾选的 ${target.selectedSourceIds.length} 份材料重算了「${target.name}」上下文结论`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({
      ...state,
      clusters,
      events: [evt, ...state.events],
    });
  },

  updateClusterDefinition(clusterId: string, definition: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = patchClusterList(state.clusters, clusterId, { definition, lastTouchedAt: now });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 手动修订了「${target.name}」的一句话定义`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
    const next = clusters.find((c) => c.id === clusterId);
    if (next) persistClusterUpdate(next, target, '更新 Cluster 定义');
  },

  updateQuestionSummary(clusterId: string, cqId: string, summary: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        questions: c.questions.map((q) =>
          q.id === cqId ? { ...q, answerSummary: summary.trim() } : q
        ),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 修订了「${target.name}」的一条能力问题结论摘要`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });

    // 结论摘要落到 CQ 条目的 notes 字段（后端没有单独的 answer_summary）。
    const cqItem = state.items.find((i) => i.id === cqId);
    if (cqItem) {
      const nextItem: Item = {
        ...cqItem,
        fields: { ...(cqItem.fields ?? {}), notes: summary.trim() },
      };
      commit({ ...state, items: replaceItemList(state.items, nextItem) });
      persistItemUpdate(nextItem, cqItem, '更新能力问题结论');
    }
  },

  toggleClusterShare(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const nextShared = !target.sharedPublic;
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, sharedPublic: nextShared, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: nextShared
        ? `${actorName} 开启了「${target.name}」的成员共享视图`
        : `${actorName} 将「${target.name}」设为仅所有者可见`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateClusterHomeStyle(
    clusterId: string,
    homeStyle: ProjectHomeStyle,
    actorOverride?: string
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = actorOverride ?? getActiveActorName(state);
    const nextStyle: ProjectHomeStyle = {
      ...homeStyle,
      styledBy: homeStyle.styledBy ?? actorName,
      updatedAt: now,
    };
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, homeStyle: nextStyle, lastTouchedAt: now } : c
    );
    const presetLabel = PRESET_META[nextStyle.preset]?.label ?? nextStyle.preset;
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.name}」主页视觉切换为「${presetLabel}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  resetClusterHomeStyle(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, homeStyle: undefined, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.name}」主页视觉恢复为默认工作台风格`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  attachEvidenceToCQ(clusterId: string, cqId: string, itemId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const item = state.items.find((i) => i.id === itemId);
    if (!cluster || !item) return;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const questions = c.questions.map((q) => {
        if (q.id !== cqId) return q;
        if (q.supportingItemIds.includes(itemId)) return q;
        return {
          ...q,
          supportingItemIds: [...q.supportingItemIds, itemId],
          answerSummary: q.answerSummary || `已挂载「${item.title}」作为实证支撑。`,
        };
      });
      return { ...c, questions, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${item.title}」挂载到能力问题`,
      sourceIcon: item.kind,
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
    // 支撑关系在后端是 (CQ → 材料) 的 references 边。
    persistRelation(
      { fromId: cqId, toId: itemId, kind: 'references', note: 'capability question evidence' },
      '挂载实证材料',
    );
  },

  detachEvidenceFromCQ(clusterId: string, cqId: string, itemId: string) {
    const item = state.items.find((i) => i.id === itemId);
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const questions = c.questions.map((q) => {
        if (q.id !== cqId) return q;
        return {
          ...q,
          supportingItemIds: q.supportingItemIds.filter((id) => id !== itemId),
        };
      });
      return { ...c, questions, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 从能力问题撤下了「${item?.title ?? itemId}」`,
      sourceIcon: item?.kind ?? 'document',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
    persistRelationRemoval({ fromId: cqId, toId: itemId, kind: 'references' }, '撤下实证材料');
  },

  async addCapabilityQuestion(
    clusterId: string,
    payload: { axis: AxisType; prompt: string; answerSummary?: string }
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const cleanPrompt = payload.prompt.trim();
    if (!target || !cleanPrompt) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    const writes = await getWrites().catch((error) => {
      reportWriteError('新增能力问题', error);
      return null;
    });
    if (!writes) return;

    let saved: Item;
    try {
      saved = await writes.createItem(
        createCapabilityQuestionItem(clusterId, target.name, {
          axis: payload.axis,
          prompt: cleanPrompt,
          answerSummary: payload.answerSummary,
        })
      );
      await writes.addClusterItem(clusterId, saved.id);
    } catch (error) {
      reportWriteError('新增能力问题', error);
      return;
    }

    const newQuestion: CapabilityQuestion = {
      id: saved.id,
      axis: payload.axis,
      prompt: cleanPrompt,
      supportingItemIds: [],
      answerSummary: payload.answerSummary?.trim() || '',
    };
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? { ...c, questions: [...c.questions, newQuestion], lastTouchedAt: now }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 为「${target.name}」新增了能力问题：${cleanPrompt.slice(0, 26)}`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({
      ...state,
      items: replaceItemList(state.items, saved),
      clusters,
      events: [evt, ...state.events],
    });
  },

  updateCapabilityQuestion(
    clusterId: string,
    cqId: string,
    payload: { axis?: AxisType; prompt?: string; answerSummary?: string }
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        questions: c.questions.map((q) => {
          if (q.id !== cqId) return q;
          return {
            ...q,
            axis: payload.axis ?? q.axis,
            prompt: payload.prompt !== undefined ? payload.prompt.trim() || q.prompt : q.prompt,
            answerSummary:
              payload.answerSummary !== undefined
                ? payload.answerSummary.trim()
                : q.answerSummary,
          };
        }),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 修订了「${target.name}」的一条能力问题`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });

    const cqItem = state.items.find((i) => i.id === cqId);
    if (cqItem) {
      const nextQuestion = clusters
        .find((c) => c.id === clusterId)
        ?.questions.find((q) => q.id === cqId);
      if (nextQuestion) {
        const nextItem: Item = {
          ...cqItem,
          axis: nextQuestion.axis,
          title: nextQuestion.prompt.length > 60
            ? `${nextQuestion.prompt.slice(0, 57)}…`
            : nextQuestion.prompt,
          summary: nextQuestion.prompt,
          content: nextQuestion.prompt,
          fields: {
            ...(cqItem.fields ?? {}),
            question: nextQuestion.prompt,
            axis: nextQuestion.axis,
            ...(nextQuestion.answerSummary !== undefined
              ? { notes: nextQuestion.answerSummary }
              : {}),
          },
          lastTouchedAt: now,
        };
        commit({ ...state, items: replaceItemList(state.items, nextItem) });
        persistItemUpdate(nextItem, cqItem, '更新能力问题');
      }
    }
  },

  deleteCapabilityQuestion(clusterId: string, cqId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const q = target?.questions.find((item) => item.id === cqId);
    if (!target || !q) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            questions: c.questions.filter((item) => item.id !== cqId),
            lastTouchedAt: now,
          }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 移除了能力问题「${q.prompt.slice(0, 22)}」`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  addClusterMember(clusterId: string, userId: string, role: 'editor' | 'viewer' = 'editor') {
    const target = state.clusters.find((c) => c.id === clusterId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !user) return;
    if (target.members.some((m) => m.userId === userId)) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? { ...c, members: [...c.members, { userId, role }], lastTouchedAt: now }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user.name} 加入「${target.name}」（${role === 'editor' ? '协作者' : '只读'}）`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateClusterMemberRole(clusterId: string, userId: string, role: 'editor' | 'viewer') {
    const target = state.clusters.find((c) => c.id === clusterId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !user) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        members: c.members.map((m) =>
          m.userId === userId && m.role !== 'owner' ? { ...m, role } : m
        ),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user.name} 在「${target.name}」的权限调整为${role === 'editor' ? '协作者' : '只读'}`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  removeClusterMember(clusterId: string, userId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const member = target?.members.find((m) => m.userId === userId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !member || member.role === 'owner') return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            members: c.members.filter((m) => m.userId !== userId),
            lastTouchedAt: now,
          }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user?.name ?? userId} 移出了「${target.name}」成员列表`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  // 动作 5：在项目里点“用材料起草” → 右侧出现一份项目定义草案（待确认）→ 采用后中间区出现 3 条问题
  draftClusterDefinition(clusterId: string): Proposal {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const now = nowIsoString();
    const selectedIds = cluster?.selectedSourceIds.length
      ? cluster.selectedSourceIds
      : cluster?.itemIds.slice(0, 3) ?? [];

    const firstId = selectedIds[0] ?? 'item_001';
    const secondId = selectedIds[1] ?? firstId;

    const draftQuestions: CapabilityQuestion[] =
      cluster && cluster.questions.length >= 3
        ? cluster.questions.map((q) => ({ ...q }))
        : [
            {
              id: makeId('cq'),
              axis: '信息',
              prompt: `基于当前材料，「${cluster?.name ?? '该 Cluster'}」的核心约束边界是什么？`,
              supportingItemIds: selectedIds.slice(0, 1),
              answerSummary: '已从首份勾选材料提取核心约束。',
            },
            {
              id: makeId('cq'),
              axis: '轨迹',
              prompt: '历史迭代中有哪些明确否决或走不通的方向？',
              supportingItemIds: selectedIds.slice(1, 2),
              answerSummary: selectedIds.length > 1 ? '已关联过程记录材料。' : '',
            },
            {
              id: makeId('cq'),
              axis: '立场',
              prompt: '面向外部协作者或决策者时，最关键的一条立论依据是什么？',
              supportingItemIds: [],
              answerSummary: '',
            },
          ];

    const draftDefinition =
      cluster?.id === 'cluster_003'
        ? '基于多源摘录建立零污染个人知识工作流：以提案状态锁隔离待确认摘要，沉淀跨年度可回溯的概念与决策索引。'
        : cluster?.id === 'cluster_005'
        ? '将《信息架构与人机共治》六周公开课讲义收敛为“材料边界 + 能力问题 + 提案裁决”三段式实训教案。'
        : `基于已勾选的 ${Math.max(selectedIds.length, 1)} 份核心材料重构「${cluster?.name ?? 'Cluster'}」可执行上下文：明确取舍边界、沉淀 3 条可判定能力问题。`;

    const draftProposal: Proposal = {
      id: makeId('prop'),
      type: 'definition',
      typeLabel: 'Cluster 定义',
      title: `Cluster 定义草案 · ${cluster?.name ?? '当前 Cluster'}`,
      reason: `依据已勾选材料提炼一句话定义，并生成 3 条覆盖信息/轨迹/立场的能力问题（待你裁决后生效）。`,
      impactScope: `更新「${cluster?.name ?? 'Cluster'}」定义并在中间区生成 3 条能力问题`,
      targetClusterId: clusterId,
      targetItemId: secondId,
      proposedValue: draftDefinition,
      proposedQuestions: draftQuestions,
      status: 'pending',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Tau（提议）',
      narrative: `Tau 根据勾选材料为「${cluster?.name ?? 'Cluster'}」起草了一份 Cluster 定义草案（待确认）`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      proposals: [draftProposal, ...state.proposals],
      events: [evt, ...state.events],
    });
    return draftProposal;
  },

  addMaterialToCluster(
    clusterId: string,
    payload: { existingItemId?: string; title?: string; kind?: ItemKind; content?: string }
  ) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    if (payload.existingItemId) {
      const item = state.items.find((i) => i.id === payload.existingItemId);
      if (!item) return;
      const items = state.items.map((i) =>
        i.id === item.id && !i.clusterIds.includes(clusterId)
          ? { ...i, clusterIds: [...i.clusterIds, clusterId], lastTouchedAt: now }
          : i
      );
      const clusters = state.clusters.map((c) => {
        if (c.id !== clusterId) return c;
        const itemIds = c.itemIds.includes(item.id) ? c.itemIds : [item.id, ...c.itemIds];
        const selectedSourceIds = c.selectedSourceIds.includes(item.id)
          ? c.selectedSourceIds
          : [item.id, ...c.selectedSourceIds];
        return { ...c, itemIds, selectedSourceIds, needsRecompute: true, lastTouchedAt: now };
      });
      const evt: TraceEvent = {
        id: makeId('evt'),
        clusterId,
        itemId: item.id,
        actorId: state.loggedInUserId,
        actorName,
        narrative: `${actorName} 把「${item.title}」收进了「${cluster.name}」`,
        sourceIcon: item.kind,
        createdAt: now,
      };
      commit({ ...state, items, clusters, events: [evt, ...state.events] });
      return;
    }

    const newItemId = makeId('item');
    const kind = payload.kind ?? 'document';
    const title = (payload.title || '未命名导入材料').trim();
    const content = (payload.content || '由用户本地拖拽或手动录入的原始材料片段。').trim();
    const newItem: Item = {
      id: newItemId,
      title,
      category: 'raw',
      kind,
      domain: '本地导入',
      axis: '信息',
      sourceName: '本地导入',
      sourceType: kind === 'conversation' ? '对话' : kind === 'file' ? '文件' : '文档',
      summary: content.slice(0, 80),
      content,
      tags: ['本地导入'],
      clusterIds: [clusterId],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            itemIds: [newItemId, ...c.itemIds],
            selectedSourceIds: [newItemId, ...c.selectedSourceIds],
            needsRecompute: true,
            lastTouchedAt: now,
          }
        : c
    );

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId: newItemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 导入材料「${title}」到「${cluster.name}」`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters,
      events: [evt, ...state.events],
    });
  },

  removeMaterialFromCluster(clusterId: string, itemId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const item = state.items.find((i) => i.id === itemId);
    if (!cluster || !item) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    const items = state.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            clusterIds: i.clusterIds.filter((id) => id !== clusterId),
            lastTouchedAt: now,
          }
        : i
    );

    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        itemIds: c.itemIds.filter((id) => id !== itemId),
        selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
        questions: c.questions.map((q) => ({
          ...q,
          supportingItemIds: q.supportingItemIds.filter((id) => id !== itemId),
        })),
        needsRecompute: true,
        lastTouchedAt: now,
      };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${item.title}」移出了「${cluster.name}」（原始材料仍保留在全局库）`,
      sourceIcon: item.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items,
      clusters,
      events: [evt, ...state.events],
    });
  },

  createStructuredObjectInCluster(
    clusterId: string,
    payload: {
      title: string;
      kind: 'concept' | 'decision' | 'hypothesis';
      summary: string;
      content?: string;
      axis?: AxisType;
      evidenceItemIds?: string[];
    }
  ): Item | null {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const cleanTitle = payload.title.trim();
    const cleanSummary = payload.summary.trim();
    if (!cluster || !cleanTitle || !cleanSummary) return null;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const sourceType =
      payload.kind === 'concept'
        ? '概念'
        : payload.kind === 'decision'
        ? '决策'
        : '假设';

    const evidenceIds = payload.evidenceItemIds ?? [];
    const relations = evidenceIds.map((id) => ({
      targetId: id,
      label: payload.kind === 'decision' ? '实证依据' : '来源关联',
    }));

    const newItem: Item = {
      id: makeId('obj'),
      title: cleanTitle,
      category: 'object',
      kind: payload.kind,
      domain: cluster.name,
      axis: payload.axis ?? (payload.kind === 'decision' ? '立场' : '信息'),
      sourceName: `沉淀自「${cluster.name}」`,
      sourceType,
      summary: cleanSummary,
      content: (payload.content || cleanSummary).trim(),
      tags: [sourceType, '人工沉淀'],
      clusterIds: [clusterId],
      fields: {
        类型: sourceType,
        所属项目: cluster.name,
        核心陈述: cleanSummary,
        沉淀人: actorName,
      },
      relations,
      evidenceItemIds: evidenceIds,
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId: newItem.id,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在「${cluster.name}」新建${sourceType}对象「${cleanTitle}」`,
      sourceIcon: payload.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      events: [evt, ...state.events],
    });
    return newItem;
  },

  updateStructuredObjectSummary(
    itemId: string,
    payload: { title?: string; summary?: string; content?: string; axis?: AxisType }
  ) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) => {
      if (i.id !== itemId) return i;
      const nextSummary =
        payload.summary !== undefined ? payload.summary.trim() || i.summary : i.summary;
      return {
        ...i,
        title: payload.title !== undefined ? payload.title.trim() || i.title : i.title,
        summary: nextSummary,
        content: payload.content !== undefined ? payload.content.trim() || i.content : i.content,
        axis: payload.axis ?? i.axis,
        fields: i.fields
          ? { ...i.fields, 核心陈述: nextSummary }
          : { 核心陈述: nextSummary },
        lastTouchedAt: now,
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 更新了结构化对象「${target.title}」的陈述内容`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Raw / Objects / Lightup Actions
  // --------------------------------------------------------------------------
  renameItem(itemId: string, newTitle: string) {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId ? { ...i, title: trimmed, lastTouchedAt: now } : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.title}」重命名为「${trimmed}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  updateObjectFields(itemId: string, fields: Record<string, string>) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId ? { ...i, fields, lastTouchedAt: now } : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 人工修订了结构化对象「${target.title}」的字段属性`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  updateItemContent(itemId: string, content: string, summary?: string) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            content,
            summary: summary !== undefined ? summary : i.summary,
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 修订了「${target.title}」的文档正文与摘要`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  lightupItem(itemId: string, newTitle: string, clusterId: string, axis?: AxisType) {
    const target = state.items.find((i) => i.id === itemId);
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!target || !cluster) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const finalTitle = newTitle.trim() || target.title;

    const items = state.items.map((i) => {
      if (i.id !== itemId) return i;
      const clusterIds = i.clusterIds.includes(clusterId)
        ? i.clusterIds
        : [...i.clusterIds, clusterId];
      return {
        ...i,
        title: finalTitle,
        axis: axis ?? i.axis,
        clusterIds,
        lastTouchedAt: now,
      };
    });

    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const itemIds = c.itemIds.includes(itemId) ? c.itemIds : [itemId, ...c.itemIds];
      const selectedSourceIds = c.selectedSourceIds.includes(itemId)
        ? c.selectedSourceIds
        : [itemId, ...c.selectedSourceIds];
      return { ...c, itemIds, selectedSourceIds, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 手动点亮「${finalTitle}」并归入「${cluster.name}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };

    commit({ ...state, items, clusters, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Proposal Adjudication (Single Source of Truth + Reversible Snapshot)
  // --------------------------------------------------------------------------
  adjudicateProposal(
    proposalId: string,
    decision: 'accepted' | 'rejected',
    options?: { chatId?: string; blockId?: string }
  ) {
    const prop = state.proposals.find((p) => p.id === proposalId);
    if (!prop) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    const previousItems = state.items;
    const previousClusters = state.clusters;
    const previousChats = state.chats;
    const previousCanvasFragments = state.canvasFragments;
    const previousStatus = prop.status;

    let nextItems = state.items;
    let nextClusters = state.clusters;
    let nextCanvasFragments = state.canvasFragments;
    let resultRoute = prop.targetClusterId
      ? `/clusters/${prop.targetClusterId}`
      : prop.targetItemId
      ? `/knowledge/objects/${prop.targetItemId}`
      : '/';

    if (decision === 'accepted') {
      if (prop.type === 'rename' && prop.targetItemId) {
        nextItems = nextItems.map((i) =>
          i.id === prop.targetItemId ? { ...i, title: prop.proposedValue, lastTouchedAt: now } : i
        );
        resultRoute = `/raw/${prop.targetItemId}`;
      } else if (prop.type === 'group' && prop.targetClusterId && prop.targetItemId) {
        nextItems = nextItems.map((i) =>
          i.id === prop.targetItemId && !i.clusterIds.includes(prop.targetClusterId!)
            ? { ...i, clusterIds: [...i.clusterIds, prop.targetClusterId!], lastTouchedAt: now }
            : i
        );
        nextClusters = nextClusters.map((c) => {
          if (c.id !== prop.targetClusterId) return c;
          const itemIds = c.itemIds.includes(prop.targetItemId!)
            ? c.itemIds
            : [prop.targetItemId!, ...c.itemIds];
          const selectedSourceIds = c.selectedSourceIds.includes(prop.targetItemId!)
            ? c.selectedSourceIds
            : [prop.targetItemId!, ...c.selectedSourceIds];
          return { ...c, itemIds, selectedSourceIds, lastTouchedAt: now };
        });
        resultRoute = `/clusters/${prop.targetClusterId}`;
      } else if (prop.type === 'tag' && prop.targetItemId) {
        nextItems = nextItems.map((i) => {
          if (i.id !== prop.targetItemId) return i;
          const tags = i.tags.includes(prop.proposedValue) ? i.tags : [...i.tags, prop.proposedValue];
          const fields = prop.fieldKey
            ? { ...(i.fields ?? {}), [prop.fieldKey]: prop.proposedValue }
            : i.fields;
          return { ...i, tags, fields, lastTouchedAt: now };
        });
        resultRoute = `/knowledge/objects/${prop.targetItemId}`;
      } else if (prop.type === 'definition' && prop.targetClusterId) {
        nextClusters = nextClusters.map((c) => {
          if (c.id !== prop.targetClusterId) return c;
          return {
            ...c,
            definition: prop.proposedValue,
            questions:
              prop.proposedQuestions && prop.proposedQuestions.length > 0
                ? prop.proposedQuestions
                : c.questions,
            lastTouchedAt: now,
          };
        });
        resultRoute = `/clusters/${prop.targetClusterId}`;
      } else if (prop.type === 'style' && prop.targetClusterId && prop.proposedHomeStyle) {
        nextClusters = nextClusters.map((c) =>
          c.id === prop.targetClusterId
            ? {
                ...c,
                homeStyle: { ...prop.proposedHomeStyle!, updatedAt: now },
                lastTouchedAt: now,
              }
            : c
        );
        resultRoute = `/clusters/${prop.targetClusterId}`;
      } else if (prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc) {
        const doc = prop.proposedCanonicalDoc;
        const newCanonicalId = makeId('obj');
        const canonicalItem: Item = {
          id: newCanonicalId,
          title: doc.title,
          category: 'object',
          kind: doc.kind,
          domain: doc.domain,
          axis: doc.axis,
          sourceName: `${doc.pipelineName}（原件已销毁）`,
          sourceType: '口径化文档',
          summary: doc.summary,
          content: doc.content,
          tags: doc.tags,
          clusterIds: prop.targetClusterId ? [prop.targetClusterId] : [],
          fields: doc.fields,
          createdAt: now,
          lastTouchedAt: now,
          authorId: state.loggedInUserId,
          sourceUrl: doc.sourceUrl,
          storageMode: 'canonical_doc',
          pipelineMeta: {
            pipelineId: doc.pipelineId,
            pipelineName: doc.pipelineName,
            canonicalTemplate: doc.canonicalTemplate,
            originalFileName: doc.originalFileName,
            originalSizeBytes: doc.originalSizeBytes,
            purgedRawAt: now,
          },
        };

        // 写入口径化文档并永久丢弃对应的暂存原始文档
        nextItems = [
          canonicalItem,
          ...nextItems.filter((i) => i.id !== doc.ephemeralRawItemId),
        ];

        nextClusters = nextClusters.map((c) => {
          const cleanItemIds = c.itemIds.filter((id) => id !== doc.ephemeralRawItemId);
          const cleanSelected = c.selectedSourceIds.filter(
            (id) => id !== doc.ephemeralRawItemId
          );
          if (c.id === prop.targetClusterId) {
            return {
              ...c,
              itemIds: [newCanonicalId, ...cleanItemIds],
              selectedSourceIds: [newCanonicalId, ...cleanSelected],
              lastTouchedAt: now,
            };
          }
          return { ...c, itemIds: cleanItemIds, selectedSourceIds: cleanSelected };
        });

        resultRoute = `/knowledge/objects/${newCanonicalId}`;
      } else if (prop.type === 'portrait' && prop.proposedPortrait) {
        const pInfo = prop.proposedPortrait;
        const count = nextCanvasFragments.length;
        const topicCategory: PersonalTopicCategory =
          pInfo.topicCategory ?? (pInfo.kind === 'rule' ? 'preferences' : 'interests');
        const newFrag: UserCanvasFragment = {
          id: makeId('frag'),
          clusterLabel: pInfo.clusterLabel,
          title: pInfo.title || pInfo.assertion.slice(0, 18),
          assertion: pInfo.assertion,
          whyUnderstood:
            pInfo.whyUnderstood || prop.reason || '由人工裁决确认后写入个人理解模型。',
          topicCategory,
          origin: pInfo.origin ?? 'inferred',
          status: 'confirmed',
          firstObservedAt: now,
          kind: pInfo.kind,
          axis: pInfo.axis,
          evidenceItemId: pInfo.evidenceItemId ?? prop.targetItemId,
          evidenceItemIds:
            pInfo.evidenceItemId ?? prop.targetItemId
              ? [pInfo.evidenceItemId ?? prop.targetItemId!]
              : [],
          agentAccess: ['Tau 伴灵', 'Gamma 对照引擎'],
          relations: [],
          historyLog: [
            {
              id: makeId('hist'),
              timestamp: now,
              event: `人工裁决采用建议并写入「${pInfo.clusterLabel}」`,
              status: 'confirmed',
            },
          ],
          updatedAt: now,
          x: 110 + ((count % 3) * 280),
          y: 120 + (Math.floor(count / 3) * 185),
        };
        nextCanvasFragments = [...nextCanvasFragments, newFrag];
        resultRoute = '/user';
      } else if (prop.type === 'plan_patch' && prop.proposedPlanPatch) {
        resultRoute = `/chat/${prop.proposedPlanPatch.chatId}`;
      }
    } else if (prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc) {
      // 拒绝该口径化提案时同步清理暂存的待销毁原始文档，避免孤儿数据残留
      const ephId = prop.proposedCanonicalDoc.ephemeralRawItemId;
      nextItems = nextItems.filter((i) => i.id !== ephId);
      nextClusters = nextClusters.map((c) => ({
        ...c,
        itemIds: c.itemIds.filter((id) => id !== ephId),
        selectedSourceIds: c.selectedSourceIds.filter((id) => id !== ephId),
      }));
    }

    const nextProposals = state.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: decision } : p
    );

    const evtId = makeId('evt');
    const evt: TraceEvent = {
      id: evtId,
      clusterId: prop.targetClusterId,
      itemId: prop.targetItemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative:
        prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc
          ? decision === 'accepted'
            ? `${actorName} 采纳口径化文档「${prop.proposedCanonicalDoc.title}」，并已销毁原始文档「${prop.proposedCanonicalDoc.originalFileName}」`
            : `${actorName} 拒绝了口径化文档提案，并清理暂存原件「${prop.proposedCanonicalDoc.originalFileName}」`
          : decision === 'accepted'
          ? `${actorName} 采纳了建议：${prop.title}`
          : `${actorName} 拒绝并跳过了建议：${prop.title}`,
      sourceIcon:
        prop.type === 'definition' || prop.type === 'pipeline_doc' ? 'concept' : 'decision',
      createdAt: now,
    };

    const nextChats = state.chats.map((chat) => {
      const hasProposalBlock = chat.blocks.some(
        (b) => b.type === 'proposal' && b.proposalId === proposalId
      );
      const isPatchTarget =
        decision === 'accepted' &&
        prop.type === 'plan_patch' &&
        prop.proposedPlanPatch?.chatId === chat.id;
      if (!hasProposalBlock && chat.id !== options?.chatId && !isPatchTarget) return chat;

      const updatedBlocks: ChatBlock[] = chat.blocks.map((b) => {
        if (b.type === 'proposal' && b.proposalId === proposalId) {
          return {
            id: b.id,
            type: 'result',
            createdAt: now,
            sources: b.sources,
            resultStatus: decision === 'accepted' ? 'applied' : 'skipped',
            resultTitle:
              decision === 'accepted' ? `已采纳：${prop.title}` : `已跳过：${prop.title}`,
            resultDetail:
              decision === 'accepted'
                ? `已写入事实库（${prop.impactScope}）。`
                : '已按你的裁决跳过此建议，原条目与 Cluster 状态保持不变。',
            targetRoute: decision === 'accepted' ? resultRoute : undefined,
          };
        }
        if (
          isPatchTarget &&
          prop.proposedPlanPatch &&
          b.id === prop.proposedPlanPatch.planBlockId
        ) {
          const baseNodes = upgradeLegacyStepsToPlanNodes(b.steps, b.planNodes);
          const nextNodes = applyPatchOpsToNodes(
            baseNodes,
            prop.proposedPlanPatch.ops,
            actorName,
            now
          );
          const nextVer = (b.planVersion ?? 1) + 1;
          const cp = createTaskCheckpoint({
            chatId: chat.id,
            planBlockId: b.id,
            stageId: nextNodes[0]?.id ?? 'stage_patch',
            stageName: '采纳计划修订提案',
            reversible: true,
            label: `采纳计划补丁 v${nextVer}`,
            planNodes: baseNodes,
            planVersion: b.planVersion ?? 1,
            planTitle: b.planTitle,
            blocks: chat.blocks,
            chatStatus: chat.status,
          });
          return {
            ...b,
            planNodes: nextNodes,
            planVersion: nextVer,
            appliedPatchHashes: Array.from(
              new Set([
                ...(b.appliedPatchHashes ?? []),
                ...prop.proposedPlanPatch.ops.map((op) => op.opHash),
              ])
            ),
            checkpoints: [...(b.checkpoints ?? []), cp],
          };
        }
        return b;
      });

      const stillHasPending = updatedBlocks.some((b) => b.type === 'proposal');
      const finalBlocks = stillHasPending
        ? updatedBlocks
        : updatedBlocks.map((b) =>
            b.type === 'plan' && b.steps
              ? {
                  ...b,
                  planTitle: '已完成全部提案裁决',
                  steps: b.steps.map((s) => ({ ...s, status: 'done' as const })),
                }
              : b
          );

      return {
        ...chat,
        status: stillHasPending ? ('awaiting_verdict' as const) : ('completed' as const),
        updatedAt: now,
        blocks: finalBlocks,
      };
    });

    commit({
      ...state,
      items: nextItems,
      clusters: nextClusters,
      canvasFragments: nextCanvasFragments,
      proposals: nextProposals,
      events: [evt, ...state.events],
      chats: nextChats,
      lastVerdict: {
        proposalId: prop.id,
        proposalTitle: prop.title,
        decision,
        previousStatus,
        previousItems,
        previousClusters,
        previousChats,
        previousCanvasFragments,
        addedEventId: evtId,
        createdAtMs: Date.now(),
      },
    });
  },

  undoLastVerdict() {
    const snap = state.lastVerdict;
    if (!snap) return;
    commit({
      ...state,
      items: snap.previousItems,
      clusters: snap.previousClusters,
      chats: snap.previousChats,
      canvasFragments: snap.previousCanvasFragments ?? state.canvasFragments,
      proposals: state.proposals.map((p) =>
        p.id === snap.proposalId ? { ...p, status: snap.previousStatus } : p
      ),
      events: state.events.filter((e) => e.id !== snap.addedEventId),
      lastVerdict: null,
    });
  },

  dismissLastVerdict() {
    if (!state.lastVerdict) return;
    commit({ ...state, lastVerdict: null });
  },

  // --------------------------------------------------------------------------
  // Chat Actions (Visible Agent Workflow)
  // --------------------------------------------------------------------------
  startChatFromPrompt(
    prompt: string,
    clusterId?: string,
    mentions?: ChatMentionRef[]
  ): string {
    const cleanPrompt =
      prompt.trim() ||
      (mentions && mentions.length > 0
        ? `围绕引用的 ${mentions.map((m) => `@${m.label}`).join('、')} 展开梳理`
        : '');
    const chatId = makeId('chat');
    const now = nowIsoString();
    const safeMentions = mentions ?? [];

    const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
    const mentionedItemIds = safeMentions
      .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
      .map((m) => m.id);
    const mentionedProposalRef = safeMentions.find((m) => m.kind === 'proposal');
    const usesGamma = safeMentions.some((m) => m.kind === 'companion' && m.id === 'comp_gamma');

    const mentionedItems = mentionedItemIds
      .map((id) => state.items.find((i) => i.id === id))
      .filter((i): i is Item => Boolean(i));

    const targetCluster =
      (clusterId && state.clusters.find((c) => c.id === clusterId)) ||
      (mentionedClusterRef && state.clusters.find((c) => c.id === mentionedClusterRef.id)) ||
      (mentionedItems[0]?.clusterIds[0] &&
        state.clusters.find((c) => c.id === mentionedItems[0].clusterIds[0])) ||
      state.clusters[0];

    const fallbackMatchedItems = state.items.filter((i) =>
      cleanPrompt.includes('床垫')
        ? i.clusterIds.includes('cluster_001')
        : cleanPrompt.includes('Agent') || cleanPrompt.includes('架构')
        ? i.clusterIds.includes('cluster_002')
        : targetCluster
        ? i.clusterIds.includes(targetCluster.id)
        : false
    );

    const combinedItems = [
      ...mentionedItems,
      ...fallbackMatchedItems.filter((fi) => !mentionedItems.some((mi) => mi.id === fi.id)),
    ];

    const sources = combinedItems.slice(0, 3).map((i) => ({
      itemId: i.id,
      title: i.title,
      excerpt: i.summary,
    }));

    const isStyleIntent =
      /(风格|视觉|排版|模板|版面|主页|配色|蓝图|研报|刊物|简报|紧凑|舒展|置顶)/.test(
        cleanPrompt
      ) && Boolean(targetCluster);

    const isExploreIntent =
      !isStyleIntent &&
      /(Personal Model|个人模型|画像|思维方式|兴趣演化|认知|假设是否|推断是否)/.test(
        cleanPrompt
      );

    const isHandoffIntent =
      !isStyleIntent &&
      !isExploreIntent &&
      /(交接|打包|接手|上下文护照|Context Passport|继续.*梳理)/.test(cleanPrompt);

    const isExecuteRuleOrDefIntent =
      !isStyleIntent &&
      !isExploreIntent &&
      !isHandoffIntent &&
      /(红线|规则|协议|防幻觉|约束|定义|取舍|对比|BOM|路线)/.test(cleanPrompt);

    const demoMode: StartDemoMode = isStyleIntent
      ? 'style'
      : isExploreIntent
      ? 'explore'
      : isHandoffIntent
      ? 'handoff'
      : isExecuteRuleOrDefIntent
      ? 'execute'
      : usesGamma
      ? 'gamma'
      : 'default';

    const newPropId = makeId('prop');
    const sampleItem = mentionedItems[0] ?? combinedItems[0] ?? state.items[0];
    const proposedStyle =
      isStyleIntent && targetCluster
        ? generateAgentHomeStyle(
            targetCluster,
            state.items.filter((i) => targetCluster.itemIds.includes(i.id)),
            state.items.filter(
              (i) => i.category === 'object' && i.clusterIds.includes(targetCluster.id)
            ),
            state.proposals.filter(
              (p) => p.targetClusterId === targetCluster.id && p.status === 'pending'
            ).length,
            cleanPrompt,
            state.settings.companionName || 'Tau'
          )
        : undefined;

    const newProp: Proposal =
      isStyleIntent && targetCluster && proposedStyle
        ? {
            id: newPropId,
            type: 'style',
            typeLabel: '主页视觉',
            title: `将「${targetCluster.name}」主页设为「${PRESET_META[proposedStyle.preset].label}」风格`,
            reason: `依据你的指令“${cleanPrompt.slice(0, 30)}”，重新编排 Cluster 概览排版与视觉层次，优化信息交接与审阅效率。`,
            impactScope: `更新「${targetCluster.name}」主页气质、密度与板块顺序（支持随时撤销或调整）`,
            targetClusterId: targetCluster.id,
            proposedValue: PRESET_META[proposedStyle.preset].label,
            proposedHomeStyle: proposedStyle,
            status: 'pending',
            createdAt: now,
          }
        : demoMode === 'explore'
        ? {
            id: newPropId,
            type: 'portrait',
            typeLabel: usesGamma ? '画像校验' : '画像演化',
            title: usesGamma
              ? '校验推断：线下 5 分钟无感体感验证比参数清单更具决策权重'
              : '沉淀兴趣演化：分布式认知与状态锁驱动的可信人机协作',
            reason: usesGamma
              ? 'Gamma 核对了《杭州两家买手店首月转化数据》(6.2%→19.4%) 与《App 睡眠报告改版》，正反材料均支持“体感优先、去虚构评分”的行为倾向，但线下样本仍集中于华东区域。'
              : '横跨《用户对“可见过程”的信任度盲测》(2.3× 慎重度提升) 与《提案驱动写回协议》，你在个人模型中持续强化“可追溯过程优先于黑盒结论”的心智。',
            impactScope: '写入「Personal Model」作为可追溯节点（附来源依据，可随时修正或标为过时）',
            targetClusterId: targetCluster?.id,
            targetItemId: sampleItem?.id,
            proposedValue: usesGamma
              ? '线下 5 分钟体感验证比参数清单更具决策权重（需持续观察跨区域样本）'
              : '持续关注分布式认知、状态锁与可追溯过程对人机信任的塑造',
            proposedPortrait: {
              clusterLabel: targetCluster?.name ?? '「Agent 架构研究」',
              title: usesGamma ? '体感验证优先与去评分倾向' : '分布式认知与可见过程信任',
              assertion: usesGamma
                ? '产品判断持续偏向“线下真实体感验证”并删减无意义数字评分，但需警惕华东样本偏差'
                : '将“提案状态锁 + 可见推理过程”视为人机共同思考的核心基础设施而非辅助 UI',
              whyUnderstood: usesGamma
                ? '由杭州试销转化跃升实证与睡眠评分删减记录交叉归纳，经 Gamma 核验区域局限后提出。'
                : '结合盲测结果与写回协议手稿多轮出现同向主张，建议纳入长期兴趣图谱。',
              kind: 'trait',
              topicCategory: usesGamma ? 'patterns' : 'interests',
              origin: 'inferred',
              axis: '方向',
              evidenceItemId: sampleItem?.id,
            },
            status: 'pending',
            createdAt: now,
          }
        : demoMode === 'handoff'
        ? {
            id: newPropId,
            type: 'definition',
            typeLabel: '交接简报',
            title: `固化「${targetCluster?.name ?? '智能床垫'}」交接上下文摘要（含已定取舍与未决项）`,
            reason:
              '已将三轮华东访谈(42%置换床架顾虑)、BOM 测算(薄垫 ¥2,380 / 54% 毛利) 与杭州试销转化(19.4%) 浓缩为跨端交接边界，明确标注“渠道一线实证待补齐”阻塞点，避免接手 Agent 偏离既有路线。',
            impactScope: `更新「${targetCluster?.name ?? '当前项目'}」项目定位摘要，生成可直接对外交付的交接基线`,
            targetClusterId: targetCluster?.id ?? 'cluster_001',
            proposedValue:
              '聚焦“不换旧床架的 5 分钟体感薄垫”路线（BOM ¥2,380 · 毛利 54% · 杭州试销转化 19.4%）；当前待外部设计/渠道 Agent 优先补齐“5 年漏水赔付卡与陈列体验台”交付物。',
            status: 'pending',
            createdAt: now,
          }
        : demoMode === 'execute'
        ? /(红线|规则|协议|防幻觉|约束)/.test(cleanPrompt)
          ? {
              id: newPropId,
              type: 'portrait',
              typeLabel: '协作红线',
              title: '制定两条防幻觉写回红线：未裁决提案隔离 + 强制附带原始出处',
              reason:
                '基于《提案驱动写回协议》与上周 Multi-Agent 幻觉传播事故复盘，明确要求：1) 任何未由人类点击“采用”的提案严禁对下游 Planner 可见；2) 跨材料结论必须附带具体条目 ID 或原文出处。',
              impactScope: '写入「协作偏好红线」并在所有连接 GSC 的 Agent 会话中默认生效',
              targetClusterId: targetCluster?.id ?? 'cluster_002',
              targetItemId: sampleItem?.id ?? 'item_015',
              proposedValue:
                '红线 1：未裁决提案禁止被下游 Agent 当作事实读取；红线 2：结论必须绑定原始条目出处。',
              proposedPortrait: {
                clusterLabel: targetCluster?.name ?? '「Agent 架构研究」',
                title: '防幻觉双红线 · 状态锁与出处绑定',
                assertion:
                  '红线 1：未裁决提案对下游 Planner 不可见为事实；红线 2：跨材料断言必须显式绑定原始出处',
                whyUnderstood:
                  '结合《提案驱动写回协议》与 Multi-Agent 幻觉传播复盘由你主动制定。',
                kind: 'rule',
                topicCategory: 'preferences',
                origin: 'explicit',
                axis: '立场',
                evidenceItemId: sampleItem?.id ?? 'item_015',
              },
              status: 'pending',
              createdAt: now,
            }
          : {
              id: newPropId,
              type: 'definition',
              typeLabel: '项目定义',
              title: `更新「${targetCluster?.name ?? '智能床垫'}」定义：锁定分体薄垫优先路线`,
              reason:
                '对比《成本模型 v2》(分体薄垫 BOM ¥2,380 / 履约 ¥68 vs 一体床 BOM ¥5,640 / 履约 ¥620) 与《产品方向争议》量产窗口(提前 6 周且噪音 ≤26dB)，分体薄垫兼顾 54% 毛利与 28 点渠道返佣。',
              impactScope: `更新「${targetCluster?.name ?? '智能床垫'}」一句定位定义，保留 3 条能力问题链路`,
              targetClusterId: targetCluster?.id ?? 'cluster_001',
              proposedValue:
                '首代锁定“分体薄垫 + 静音水冷主机”路线（BOM ¥2,380 · 毛利 54% · 提前 6 周量产），绕开整床置换阻力并用 3 分钟降温体验台说服线下渠道。',
              status: 'pending',
              createdAt: now,
            }
        : usesGamma
        ? {
            id: newPropId,
            type: 'tag',
            typeLabel: '质询标签',
            title: sampleItem
              ? `标记「${sampleItem.title.slice(0, 18)}…」存在待核实反方视角`
              : '补充跨材料冲突对照标记「存在反证」',
            reason: `伴灵 Gamma 响应“${cleanPrompt.slice(0, 26)}”，检测到实验日志 A（45 份后中段召回跌至 61%）与外部长上下文主张直接冲突，建议在事实库中保留可证伪对照标记。`,
            impactScope: sampleItem
              ? `为条目 ${sampleItem.id} 增补「冲突对照」标签（待你裁决）`
              : '更新 Cluster 标签集',
            targetClusterId: targetCluster?.id,
            targetItemId: sampleItem?.id,
            proposedValue: '冲突对照',
            status: 'pending',
            createdAt: now,
          }
        : {
            id: newPropId,
            type: 'tag',
            typeLabel: '标签',
            title: mentionedProposalRef
              ? `围绕提案「${mentionedProposalRef.label.slice(0, 16)}」补充归档依据`
              : sampleItem
              ? `为「${sampleItem.title.slice(0, 18)}…」打上标签「待优先核查」`
              : '新建上下文梳理标签「优先级 P0」',
            reason: `根据你的指令“${cleanPrompt.slice(0, 24)}”，机器识别该条目对当前决策最关键。`,
            impactScope: sampleItem ? `更新条目 ${sampleItem.id} 标签集` : '更新 Cluster 标签',
            targetClusterId: targetCluster?.id,
            targetItemId: sampleItem?.id,
            proposedValue: '待优先核查',
            status: 'pending',
            createdAt: now,
          };

    const userBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'user',
      createdAt: now,
      text: cleanPrompt,
      mentions: safeMentions.length > 0 ? safeMentions : undefined,
    };

    const newSession: ChatSession = {
      id: chatId,
      title: cleanPrompt.length > 22 ? `${cleanPrompt.slice(0, 22)}…` : cleanPrompt,
      clusterId: targetCluster?.id,
      status: 'thinking',
      updatedAt: now,
      blocks: [userBlock],
    };

    const activeTier: ModelTierId = state.settings.modelTier ?? 'heavy';
    const shouldConsumeTierQuota = state.settings.modelSourceMode !== 'custom_api';
    const nextTierUsage = shouldConsumeTierQuota
      ? {
          ...state.subscription.tierUsage,
          [activeTier]: {
            ...state.subscription.tierUsage[activeTier],
            used: Math.min(
              state.subscription.tierUsage[activeTier].limit,
              state.subscription.tierUsage[activeTier].used + 1
            ),
          },
        }
      : state.subscription.tierUsage;

    commit({
      ...state,
      subscription: {
        ...state.subscription,
        tierUsage: nextTierUsage,
      },
      proposals: [newProp, ...state.proposals],
      chats: [newSession, ...state.chats],
    });

    // Smooth thinking beat before revealing collapsible reasoning + live streaming prose
    clearChatTimer(chatId);
    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanPrompt,
        usesGamma,
        isStyleIntent,
        demoMode,
        clusterName: targetCluster?.name,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const v3PlanNodes = buildV3PlanNodes({
        prompt: cleanPrompt,
        usesGamma,
        demoMode,
        clusterName: targetCluster?.name,
        sourcesCount: sources.length,
      });
      const planBlockId = makeId('blk');

      const visibleIds = new Set(state.items.map((i) => i.id));
      const uiFlowSpec = maybeBuildUiFlowSpec({
        prompt: cleanPrompt,
        clusterName: targetCluster?.name,
        sources,
        proposal: newProp,
        sampleItem,
        stageId: v3PlanNodes[1]?.id,
        visibleItemIds: visibleIds,
      });

      const uiFlowBlock: ChatBlock | null = uiFlowSpec
        ? {
            id: makeId('blk'),
            type: 'uiflow',
            createdAt: nowIsoString(),
            uiFlow: uiFlowSpec,
            uiEvents: [],
          }
        : null;

      const { extraBlocks, followUps } = buildRichArtifactBlocks({
        prompt: cleanPrompt,
        usesGamma,
        demoMode,
        clusterId: targetCluster?.id,
        clusterName: targetCluster?.name,
        sources,
        proposal: newProp,
        sampleItem,
      });

      const proposalBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: nowIsoString(),
        proposalId: newPropId,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        followUps,
      };

      const traceBeforePlan = extraBlocks.filter((b) => b.type === 'tool_trace');
      const richAfterPlan = extraBlocks.filter((b) => b.type !== 'tool_trace');

      const planBlock: ChatBlock = {
        id: planBlockId,
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
        planTitle: usesGamma
          ? `Gamma 跨视角对照：${cleanPrompt.slice(0, 18)}`
          : demoMode === 'explore'
          ? `Personal Model 演化推演：${cleanPrompt.slice(0, 16)}`
          : demoMode === 'handoff'
          ? `交接简报封装：${cleanPrompt.slice(0, 18)}`
          : `执行路径：${cleanPrompt.slice(0, 18)}`,
        planVersion: 1,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title:
              mentionedItems.length > 0
                ? `锁定显式 @ 引用的 ${mentionedItems.length} 项依据`
                : '划定当前 Cluster 上下文边界',
            detail:
              mentionedItems.length > 0
                ? `已载入 ${mentionedItems.map((i) => i.title).join('、')}。`
                : targetCluster
                ? `锁定「${targetCluster.name}」已勾选的 ${targetCluster.selectedSourceIds.length} 份材料。`
                : '扫描全局本地材料索引。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: usesGamma
              ? 'Gamma 反方检视与冲突定位'
              : demoMode === 'explore'
              ? '比对跨 Context 证据链与已有个人断言'
              : demoMode === 'handoff'
              ? '提炼已收敛共识、阻塞点与外部接手约束'
              : '交叉比对材料并起草可执行提案',
            detail: usesGamma
              ? '重点排查前置假设是否与既有材料冲突，生成可裁决质询提案。'
              : demoMode === 'explore'
              ? '区分系统推断与用户明确表达，确保每条新增理解都附带可溯源证据。'
              : demoMode === 'handoff'
              ? '打包核心指标与未决问题，防止下游 Agent 丢失既有边界。'
              : mentionedProposalRef
              ? `已关联待裁决提案「${mentionedProposalRef.label}」，等待核验影响范围。`
              : '生成结构化提案，严格遵守“未经人类裁决不写回”原则。',
            status: 'active',
            canUndo: true,
          },
          {
            id: makeId('step'),
            title: '等待你在消息流中就地裁决',
            detail: '点击 ✓ 采用 或 ✗ 不用，决定是否写入事实库或个人模型。',
            status: 'pending',
            canUndo: false,
          },
        ],
        planNodes: v3PlanNodes,
        checkpoints: [],
      };

      const appendedBlocks = [
        ...traceBeforePlan,
        planBlock,
        ...richAfterPlan,
        ...(uiFlowBlock ? [uiFlowBlock] : []),
        proposalBlock,
      ];

      const initialCheckpoint = createTaskCheckpoint({
        chatId,
        planBlockId,
        stageId: v3PlanNodes[0].id,
        stageName: v3PlanNodes[0].name,
        reversible: true,
        label: '初始计划图基线',
        planNodes: v3PlanNodes,
        planVersion: 1,
        planTitle: planBlock.planTitle,
        blocks: appendedBlocks,
        chatStatus: isInstant ? 'awaiting_verdict' : 'streaming',
      });
      planBlock.checkpoints = [initialCheckpoint];

      const updatedChats = state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: isInstant ? ('awaiting_verdict' as const) : ('streaming' as const),
              blocks: [...c.blocks, ...appendedBlocks],
            }
          : c
      );

      commit({ ...state, chats: updatedChats });
    }, delayMs);
    chatTimers.set(chatId, timerId);

    return chatId;
  },

  sendChatMessage(
    chatId: string,
    text: string,
    mentions?: ChatMentionRef[]
  ) {
    const safeMentions = mentions ?? [];
    const cleanText =
      text.trim() ||
      (safeMentions.length > 0
        ? `请基于引用的 ${safeMentions.map((m) => `@${m.label}`).join('、')} 展开分析`
        : '');
    if (!cleanText) return;
    const now = nowIsoString();

    const userBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'user',
      createdAt: now,
      text: cleanText,
      mentions: safeMentions.length > 0 ? safeMentions : undefined,
    };

    const currentChat = state.chats.find((c) => c.id === chatId);
    if (!currentChat) return;

    const activeTier: ModelTierId = state.settings.modelTier ?? 'heavy';
    const shouldConsumeTierQuota = state.settings.modelSourceMode !== 'custom_api';
    const nextTierUsage = shouldConsumeTierQuota
      ? {
          ...state.subscription.tierUsage,
          [activeTier]: {
            ...state.subscription.tierUsage[activeTier],
            used: Math.min(
              state.subscription.tierUsage[activeTier].limit,
              state.subscription.tierUsage[activeTier].used + 1
            ),
          },
        }
      : state.subscription.tierUsage;

    clearChatTimer(chatId);
    commit({
      ...state,
      subscription: {
        ...state.subscription,
        tierUsage: nextTierUsage,
      },
      chats: state.chats.map((c) =>
        c.id === chatId
          ? { ...c, status: 'thinking', updatedAt: now, blocks: [...c.blocks, userBlock] }
          : c
      ),
    });

    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
      const chatLatest = state.chats.find((c) => c.id === chatId);
      if (!chatLatest) return;

      const mentionedItems = safeMentions
        .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
        .map((m) => state.items.find((i) => i.id === m.id))
        .filter((i): i is Item => Boolean(i));

      const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
      const mentionedProposalRef = safeMentions.find((m) => m.kind === 'proposal');
      const usesGamma = safeMentions.some(
        (m) => m.kind === 'companion' && m.id === 'comp_gamma'
      );

      const targetClusterId =
        mentionedClusterRef?.id ?? chatLatest.clusterId ?? 'cluster_001';

      const clusterItems = targetClusterId
        ? state.items.filter((i) => i.clusterIds.includes(targetClusterId)).slice(0, 2)
        : [];

      const refItems = mentionedItems.length > 0 ? mentionedItems : clusterItems;
      const isFailureTest = cleanText.includes('失败') || cleanText.includes('报错');

      if (isFailureTest) {
        const errBlock: ChatBlock = {
          id: makeId('blk'),
          type: 'error',
          createdAt: nowIsoString(),
          errorReason: '本地材料索引未找到匹配的外部数据源快照，模型未强行编造回答。',
          errorSuggestion: '请先在左侧「同步」页触发本地文件夹同步，或使用 @ 直接引用已有条目。',
        };
        commit({
          ...state,
          chats: state.chats.map((c) =>
            c.id === chatId
              ? { ...c, status: 'error', blocks: [...c.blocks, errBlock] }
              : c
          ),
        });
        return;
      }

      const sources = refItems.map((i) => ({
        itemId: i.id,
        title: i.title,
        excerpt: i.summary,
      }));

      const newPropId = makeId('prop');
      const targetItem = refItems[0] ?? state.items[0];
      const newProp: Proposal = usesGamma
        ? {
            id: newPropId,
            type: 'tag',
            typeLabel: '跨视角对照',
            title: `Gamma 建议：将「${targetItem?.title.slice(0, 16) ?? '目标条目'}」标注为需补充反方实证`,
            reason: `响应跨视角质询“${cleanText.slice(0, 22)}”，当前仅存在单侧论据，建议标注以防过早收敛。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 添加标签「冲突对照」`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '冲突对照',
            status: 'pending',
            createdAt: nowIsoString(),
          }
        : {
            id: newPropId,
            type: 'rename',
            typeLabel: '改名',
            title: mentionedProposalRef
              ? `基于提案「${mentionedProposalRef.label.slice(0, 14)}」重命名关联条目`
              : `将「${targetItem?.title.slice(0, 16) ?? '目标条目'}」补充核心议题副标题`,
            reason: `响应追问“${cleanText.slice(0, 24)}”，建议提炼核心议题以便后续检索。`,
            impactScope: `仅更新条目可读标题（原 ID ${targetItem?.id ?? 'item_001'} 不变）`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: `${targetItem?.title ?? '材料'}（核心实证）`,
            status: 'pending',
            createdAt: nowIsoString(),
          };

      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanText,
        usesGamma,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const targetClusterObj = state.clusters.find((c) => c.id === targetClusterId);
      const sendDemoMode: StartDemoMode = usesGamma
        ? 'gamma'
        : /(交接|护照|Passport)/.test(cleanText)
        ? 'handoff'
        : 'execute';
      const v3PlanNodes = buildV3PlanNodes({
        prompt: cleanText,
        usesGamma,
        demoMode: sendDemoMode,
        clusterName: targetClusterObj?.name,
        sourcesCount: sources.length,
      });
      const planBlockId = makeId('blk');

      const visibleIds = new Set(state.items.map((i) => i.id));
      const uiFlowSpec = maybeBuildUiFlowSpec({
        prompt: cleanText,
        clusterName: targetClusterObj?.name,
        sources,
        proposal: newProp,
        sampleItem: targetItem,
        stageId: v3PlanNodes[1]?.id,
        visibleItemIds: visibleIds,
      });
      const uiFlowBlock: ChatBlock | null = uiFlowSpec
        ? {
            id: makeId('blk'),
            type: 'uiflow',
            createdAt: nowIsoString(),
            uiFlow: uiFlowSpec,
            uiEvents: [],
          }
        : null;

      const { extraBlocks, followUps } = buildRichArtifactBlocks({
        prompt: cleanText,
        usesGamma,
        demoMode: sendDemoMode,
        clusterId: targetClusterId,
        clusterName: targetClusterObj?.name,
        sources,
        proposal: newProp,
        sampleItem: targetItem,
      });

      const propBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: nowIsoString(),
        proposalId: newPropId,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        followUps,
      };

      const planBlock: ChatBlock = {
        id: planBlockId,
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
        planTitle: usesGamma
          ? 'Gamma 已完成跨材料反方对照并起草质询提案'
          : '已分析追问并起草下一步建议',
        planVersion: 1,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title: '读取引用材料上下文',
            detail:
              sources.length > 0
                ? `已载入 ${sources.map((s) => s.title).join('、')}。`
                : '未指定具体材料，标记为无依据推理。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: usesGamma ? '提交反方对照提案供裁决' : '提交改名提案供裁决',
            detail: '需要你确认后才会更新事实库。',
            status: 'active',
            canUndo: true,
          },
        ],
        planNodes: v3PlanNodes,
        checkpoints: [],
      };

      const traceBeforePlan = extraBlocks.filter((b) => b.type === 'tool_trace');
      const richAfterPlan = extraBlocks.filter((b) => b.type !== 'tool_trace');
      const appendedBlocks = [
        ...traceBeforePlan,
        planBlock,
        ...richAfterPlan,
        ...(uiFlowBlock ? [uiFlowBlock] : []),
        propBlock,
      ];

      const initialCp = createTaskCheckpoint({
        chatId,
        planBlockId,
        stageId: v3PlanNodes[0].id,
        stageName: v3PlanNodes[0].name,
        reversible: true,
        label: '初始追问计划基线',
        planNodes: v3PlanNodes,
        planVersion: 1,
        planTitle: planBlock.planTitle,
        blocks: appendedBlocks,
        chatStatus: isInstant ? 'awaiting_verdict' : 'streaming',
      });
      planBlock.checkpoints = [initialCp];

      commit({
        ...state,
        proposals: [newProp, ...state.proposals],
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: isInstant ? 'awaiting_verdict' : 'streaming',
                updatedAt: nowIsoString(),
                blocks: [...c.blocks, ...appendedBlocks],
              }
            : c
        ),
      });
    }, delayMs);
    chatTimers.set(chatId, timerId);
  },

  finishChatStreaming(chatId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const hasPendingProposal = chat.blocks.some(
      (b) =>
        b.type === 'proposal' &&
        b.proposalId &&
        state.proposals.some((p) => p.id === b.proposalId && p.status === 'pending')
    );
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: hasPendingProposal ? 'awaiting_verdict' : 'completed',
              blocks: c.blocks.map((b) =>
                b.isStreaming ? { ...b, isStreaming: false } : b
              ),
            }
          : c
      ),
    });
  },

  stopChatStreaming(chatId: string, truncatedText?: string) {
    clearChatTimer(chatId);
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;

    if (chat.status === 'thinking') {
      const stoppedBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: 'comp_tau',
        planTitle: '已手动停止思考',
        assistantText: '已按你的指令中止本次回应。',
        stopped: true,
        noSourceReason: true,
        steps: [],
      };
      const hasEarlierPending = chat.blocks.some(
        (b) =>
          b.type === 'proposal' &&
          b.proposalId &&
          state.proposals.some((p) => p.id === b.proposalId && p.status === 'pending')
      );
      commit({
        ...state,
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: hasEarlierPending ? 'awaiting_verdict' : 'completed',
                blocks: [...c.blocks, stoppedBlock],
              }
            : c
        ),
      });
      return;
    }

    const streamingIdx = chat.blocks.findIndex((b) => b.isStreaming);
    if (streamingIdx === -1) return;

    const discardedProposalIds = new Set<string>();
    const nextBlocks: ChatBlock[] = [];
    chat.blocks.forEach((b, idx) => {
      if (idx === streamingIdx) {
        const cleanTrunc = truncatedText?.trim();
        nextBlocks.push({
          ...b,
          assistantText: cleanTrunc && cleanTrunc.length > 0 ? cleanTrunc : b.assistantText,
          isStreaming: false,
          stopped: true,
        });
      } else if (idx > streamingIdx && b.type === 'proposal' && b.proposalId) {
        discardedProposalIds.add(b.proposalId);
      } else {
        nextBlocks.push(b);
      }
    });

    const nextProposals =
      discardedProposalIds.size > 0
        ? state.proposals.filter((p) => !discardedProposalIds.has(p.id))
        : state.proposals;

    const hasRemainingPending = nextBlocks.some(
      (b) =>
        b.type === 'proposal' &&
        b.proposalId &&
        nextProposals.some((p) => p.id === b.proposalId && p.status === 'pending')
    );

    commit({
      ...state,
      proposals: nextProposals,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: hasRemainingPending ? 'awaiting_verdict' : 'completed',
              blocks: nextBlocks,
            }
          : c
      ),
    });
  },

  regenerateChatTurn(chatId: string, userBlockId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const userIdx = chat.blocks.findIndex((b) => b.id === userBlockId && b.type === 'user');
    if (userIdx === -1) return;

    clearChatTimer(chatId);
    const userBlock = chat.blocks[userIdx];
    const nextUserIdx = chat.blocks.findIndex(
      (b, i) => i > userIdx && b.type === 'user'
    );
    const turnEndIdx = nextUserIdx === -1 ? chat.blocks.length : nextUserIdx;

    const removedSlice = chat.blocks.slice(userIdx + 1, turnEndIdx);
    const removedProposalIds = new Set(
      removedSlice
        .filter((b) => b.type === 'proposal' && b.proposalId)
        .map((b) => b.proposalId!)
    );

    const trimmedBlocks = [
      ...chat.blocks.slice(0, userIdx + 1),
      ...chat.blocks.slice(turnEndIdx),
    ];

    const safeMentions = userBlock.mentions ?? [];
    const cleanText = userBlock.text ?? '';
    const now = nowIsoString();

    commit({
      ...state,
      proposals:
        removedProposalIds.size > 0
          ? state.proposals.filter(
              (p) => !(removedProposalIds.has(p.id) && p.status === 'pending')
            )
          : state.proposals,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? { ...c, status: 'thinking', updatedAt: now, blocks: trimmedBlocks }
          : c
      ),
    });

    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
      const chatLatest = state.chats.find((c) => c.id === chatId);
      if (!chatLatest) return;

      const mentionedItems = safeMentions
        .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
        .map((m) => state.items.find((i) => i.id === m.id))
        .filter((i): i is Item => Boolean(i));
      const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
      const usesGamma = safeMentions.some(
        (m) => m.kind === 'companion' && m.id === 'comp_gamma'
      );
      const targetClusterId =
        mentionedClusterRef?.id ?? chatLatest.clusterId ?? 'cluster_001';
      const clusterItems = targetClusterId
        ? state.items.filter((i) => i.clusterIds.includes(targetClusterId)).slice(0, 2)
        : [];
      const refItems = mentionedItems.length > 0 ? mentionedItems : clusterItems;
      const sources = refItems.map((i) => ({
        itemId: i.id,
        title: i.title,
        excerpt: i.summary,
      }));

      const newPropId = makeId('prop');
      const targetItem = refItems[0] ?? state.items[0];
      const newProp: Proposal = usesGamma
        ? {
            id: newPropId,
            type: 'tag',
            typeLabel: '跨视角对照',
            title: `Gamma 重检：为「${targetItem?.title.slice(0, 14) ?? '目标条目'}」补齐反证边界`,
            reason: `重新梳理“${cleanText.slice(0, 20)}”后，建议保留独立反方视角标注以便对比核查。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 添加标签「反证复核」`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '反证复核',
            status: 'pending',
            createdAt: nowIsoString(),
          }
        : {
            id: newPropId,
            type: 'tag',
            typeLabel: '标签',
            title: `重新梳理：将「${targetItem?.title.slice(0, 15) ?? '目标条目'}」标记为「重点实证」`,
            reason: `再次核查“${cleanText.slice(0, 22)}”与当前边界材料，建议提炼关键标签提升检索精度。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 增补标签（待你裁决）`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '重点实证',
            status: 'pending',
            createdAt: nowIsoString(),
          };

      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanText,
        usesGamma,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const targetClusterObj = state.clusters.find((c) => c.id === targetClusterId);
      const v3PlanNodes = buildV3PlanNodes({
        prompt: cleanText,
        usesGamma,
        demoMode: usesGamma ? 'gamma' : 'execute',
        clusterName: targetClusterObj?.name,
        sourcesCount: sources.length,
      });
      const planBlockId = makeId('blk');

      const planBlock: ChatBlock = {
        id: planBlockId,
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
        planTitle: usesGamma
          ? 'Gamma 重新对照与提案重拟'
          : '已重新检索依据并拟定新提案',
        planVersion: 1,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title: '重检上下文与引用依据',
            detail:
              sources.length > 0
                ? `已重新核对 ${sources.map((s) => s.title).join('、')}。`
                : '基于当前会话规则重新推演。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: '提交更新后的待裁决提案',
            detail: '原有旧待裁决提案已替换为本轮最新建议。',
            status: 'active',
            canUndo: true,
          },
        ],
        planNodes: v3PlanNodes,
        checkpoints: [],
      };

      const { extraBlocks, followUps } = buildRichArtifactBlocks({
        prompt: cleanText,
        usesGamma,
        demoMode: usesGamma ? 'gamma' : 'execute',
        clusterId: targetClusterId,
        clusterName: targetClusterObj?.name,
        sources,
        proposal: newProp,
        sampleItem: targetItem,
      });

      const propBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: nowIsoString(),
        proposalId: newPropId,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        followUps,
      };

      const traceBeforePlan = extraBlocks.filter((b) => b.type === 'tool_trace');
      const richAfterPlan = extraBlocks.filter((b) => b.type !== 'tool_trace');

      const insertAt = chatLatest.blocks.findIndex((b) => b.id === userBlockId);
      const insertedBlocks = [...traceBeforePlan, planBlock, ...richAfterPlan, propBlock];
      planBlock.checkpoints = [
        createTaskCheckpoint({
          chatId,
          planBlockId,
          stageId: v3PlanNodes[0].id,
          stageName: v3PlanNodes[0].name,
          reversible: true,
          label: '重新生成计划基线',
          planNodes: v3PlanNodes,
          planVersion: 1,
          planTitle: planBlock.planTitle,
          blocks: insertedBlocks,
          chatStatus: isInstant ? 'awaiting_verdict' : 'streaming',
        }),
      ];
      const updatedBlocks =
        insertAt === -1
          ? [...chatLatest.blocks, ...insertedBlocks]
          : [
              ...chatLatest.blocks.slice(0, insertAt + 1),
              ...insertedBlocks,
              ...chatLatest.blocks.slice(insertAt + 1),
            ];

      commit({
        ...state,
        proposals: [newProp, ...state.proposals],
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: isInstant ? 'awaiting_verdict' : 'streaming',
                updatedAt: nowIsoString(),
                blocks: updatedBlocks,
              }
            : c
        ),
      });
    }, delayMs);
    chatTimers.set(chatId, timerId);
  },

  toggleChatChecklistItem(chatId: string, blockId: string, itemId: string) {
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id !== chatId
          ? c
          : {
              ...c,
              blocks: c.blocks.map((b) =>
                b.id !== blockId || !b.checklist
                  ? b
                  : {
                      ...b,
                      checklist: {
                        ...b.checklist,
                        items: b.checklist.items.map((it) =>
                          it.id === itemId ? { ...it, checked: !it.checked } : it
                        ),
                      },
                    }
              ),
            }
      ),
    });
  },

  saveChatArtifactAsRaw(payload: {
    chatId: string;
    blockId: string;
    title: string;
    body: string;
    clusterId?: string;
  }): string | null {
    const now = nowIsoString();
    const newId = makeId('item');
    const actorName = getActiveActorName(state);
    const firstCluster = payload.clusterId
      ? state.clusters.find((c) => c.id === payload.clusterId)
      : undefined;

    const newItem: Item = {
      id: newId,
      title: payload.title,
      category: 'raw',
      kind: 'document',
      domain: '对话沉淀',
      axis: '方向',
      sourceName: 'GSC 对话交付卡片',
      sourceType: '文档',
      summary: payload.body.slice(0, 110).replace(/[#*\n]+/g, ' ').trim(),
      content: payload.body,
      tags: ['对话沉淀', 'Context Passport'],
      clusterIds: firstCluster ? [firstCluster.id] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const nextClusters = firstCluster
      ? state.clusters.map((c) =>
          c.id === firstCluster.id
            ? {
                ...c,
                itemIds: [newId, ...c.itemIds],
                selectedSourceIds: [newId, ...c.selectedSourceIds],
                lastTouchedAt: now,
              }
            : c
        )
      : state.clusters;

    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId: newId,
      clusterId: firstCluster?.id,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将对话产出「${payload.title}」沉淀为原始材料`,
      sourceIcon: 'document',
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      events: [evt, ...state.events],
      chats: state.chats.map((c) =>
        c.id !== payload.chatId
          ? c
          : {
              ...c,
              blocks: c.blocks.map((b) =>
                b.id === payload.blockId && b.artifact
                  ? { ...b, artifact: { ...b.artifact, savedItemId: newId } }
                  : b
              ),
            }
      ),
    });

    return newId;
  },

  createBlankChatSession(clusterId?: string): string {
    const id = makeId('chat');
    const now = nowIsoString();
    const cluster = clusterId ? state.clusters.find((c) => c.id === clusterId) : undefined;
    const newSession: ChatSession = {
      id,
      title: cluster ? `${cluster.name} · 新会话` : '未命名操作会话',
      clusterId: cluster?.id,
      status: 'completed',
      updatedAt: now,
      blocks: [],
    };
    commit({
      ...state,
      chats: [newSession, ...state.chats],
    });
    return id;
  },

  deleteChatSession(chatId: string) {
    clearChatTimer(chatId);
    commit({
      ...state,
      chats: state.chats.filter((c) => c.id !== chatId),
    });
  },

  undoPlanStep(chatId: string, blockId: string, stepId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    let undoneTitle = '已执行步骤';
    const nextBlocks: ChatBlock[] = chat.blocks.map((b) => {
      if (b.id !== blockId || !b.steps) return b;
      return {
        ...b,
        steps: b.steps.map((s) => {
          if (s.id !== stepId) return s;
          undoneTitle = s.title;
          return { ...s, status: 'undone' as const, canUndo: false };
        }),
      };
    });

    const undoBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'undo',
      createdAt: now,
      text: `已撤销步骤「${undoneTitle}」，相关变更已回退并写入工作台痕迹。`,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在对话中撤销了步骤「${undoneTitle}」`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, updatedAt: now, blocks: [...nextBlocks, undoBlock] } : c
      ),
      events: [evt, ...state.events],
    });
  },

  triggerFailureDemo(chatId: string) {
    const now = nowIsoString();
    const errBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'error',
      createdAt: now,
      errorReason: '材料读取中断：未检测到已验证的模型网关密钥（当前为“已配置，未验证”状态）。',
      errorSuggestion: '前往「设置 → 模型」探测密钥状态，或改用本地预置规则引擎继续整理。',
    };
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, status: 'error', blocks: [...c.blocks, errBlock] } : c
      ),
    });
  },

  // --------------------------------------------------------------------------
  // V3.1 Plan Graph + V3.2 Catalog UiFlow + V3.3 Checkpoints & Check-in Actions
  // --------------------------------------------------------------------------
  authorizePlanExecution(chatId: string, blockId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    let authorizedTitle = '分层执行计划';
    const nextBlocks = chat.blocks.map((b) => {
      if (b.id !== blockId) return b;
      authorizedTitle = b.planTitle ?? authorizedTitle;
      const baseNodes = upgradeLegacyStepsToPlanNodes(b.steps, b.planNodes);
      let promoted = false;
      const nextNodes = baseNodes.map((n) => {
        if (!promoted && n.status === 'pending') {
          promoted = true;
          return { ...n, status: 'awaiting_user' as const };
        }
        return n;
      });
      const cp = createTaskCheckpoint({
        chatId,
        planBlockId: b.id,
        stageId: nextNodes[0]?.id ?? 'stage_auth',
        stageName: nextNodes[0]?.name ?? '计划授权',
        reversible: true,
        label: '授权执行前快照',
        planNodes: baseNodes,
        planVersion: b.planVersion ?? 1,
        planTitle: b.planTitle,
        blocks: chat.blocks,
        chatStatus: chat.status,
      });
      return {
        ...b,
        authorizedAt: now,
        authorizedBy: actorName,
        planNodes: nextNodes,
        checkpoints: [...(b.checkpoints ?? []), cp],
      };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 授权执行计划「${authorizedTitle}」`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, updatedAt: now, blocks: nextBlocks } : c
      ),
      events: [evt, ...state.events],
    });
  },

  toggleStageAcceptance(chatId: string, blockId: string, stageId: string) {
    const now = nowIsoString();
    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          updatedAt: now,
          blocks: c.blocks.map((b) => {
            if (b.id !== blockId) return b;
            const baseNodes = upgradeLegacyStepsToPlanNodes(b.steps, b.planNodes);
            return {
              ...b,
              planNodes: baseNodes.map((n) =>
                n.id === stageId
                  ? { ...n, acceptanceChecked: !Boolean(n.acceptanceChecked) }
                  : n
              ),
            };
          }),
        };
      }),
    });
  },

  advancePlanStage(
    chatId: string,
    blockId: string,
    stageId: string,
    confirmedIrreversible?: boolean
  ) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    let advancedName = '';
    const nextBlocks = chat.blocks.map((b) => {
      if (b.id !== blockId) return b;
      const baseNodes = upgradeLegacyStepsToPlanNodes(b.steps, b.planNodes);
      const targetNode = baseNodes.find((n) => n.id === stageId);
      if (!targetNode) return b;
      if (targetNode.reversible === false && !confirmedIrreversible) {
        return b;
      }
      advancedName = targetNode.name;
      const cp = createTaskCheckpoint({
        chatId,
        planBlockId: b.id,
        stageId: targetNode.id,
        stageName: targetNode.name,
        reversible: targetNode.reversible !== false,
        label:
          targetNode.reversible === false
            ? '不可逆阶段执行前快照'
            : `执行「${targetNode.name}」前快照`,
        planNodes: baseNodes,
        planVersion: b.planVersion ?? 1,
        planTitle: b.planTitle,
        blocks: chat.blocks,
        chatStatus: chat.status,
      });

      let promotedNext = false;
      const nextNodes: PlanNode[] = baseNodes.map((n) => {
        if (n.id === stageId) {
          return {
            ...n,
            status: 'done',
            acceptanceChecked: true,
            checkpointId: cp.id,
            updatedBy: actorName,
            updatedAt: now,
          };
        }
        if (!promotedNext && n.status === 'pending') {
          promotedNext = true;
          return { ...n, status: 'awaiting_user' };
        }
        return n;
      });

      return {
        ...b,
        authorizedAt: b.authorizedAt ?? now,
        authorizedBy: b.authorizedBy ?? actorName,
        planNodes: nextNodes,
        checkpoints: [...(b.checkpoints ?? []), cp],
      };
    });

    if (!advancedName) return;
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 推进并完成计划阶段「${advancedName}」（已保存检查点）`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, updatedAt: now, blocks: nextBlocks } : c
      ),
      events: [evt, ...state.events],
    });
  },

  applyPlanPatch(
    chatId: string,
    blockId: string,
    ops: PlanPatchOp[],
    commentBody?: string,
    targetStageId?: string
  ) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const targetBlock = chat.blocks.find((b) => b.id === blockId);
    if (!targetBlock) return;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const baseNodes = upgradeLegacyStepsToPlanNodes(targetBlock.steps, targetBlock.planNodes);
    const appliedHashes = new Set(targetBlock.appliedPatchHashes ?? []);
    const freshOps = ops.filter((op) => !appliedHashes.has(op.opHash));

    if (freshOps.length === 0 && !commentBody?.trim()) return;

    const cleanComment = commentBody?.trim();
    const withCommentNodes =
      cleanComment && targetStageId
        ? baseNodes.map((n) =>
            n.id === targetStageId
              ? {
                  ...n,
                  comments: [
                    ...(n.comments ?? []),
                    {
                      id: makeId('cm'),
                      stageId: targetStageId,
                      authorName: actorName,
                      body: cleanComment,
                      createdAt: now,
                      patchId: freshOps[0]?.id,
                    },
                  ],
                }
              : n
          )
        : baseNodes;

    const needsProposal = freshOps.some((op) => {
      if (op.requiresProposal) return true;
      if (op.targetStageId) {
        const st = baseNodes.find((n) => n.id === op.targetStageId);
        return st?.status === 'done' || st?.status === 'awaiting_user';
      }
      return false;
    });

    if (needsProposal && freshOps.length > 0) {
      const diffs = computePlanDiffPreview(baseNodes, freshOps);
      const propId = makeId('prop');
      const prop: Proposal = {
        id: propId,
        type: 'plan_patch',
        typeLabel: '计划修订',
        title: `修订执行计划：${freshOps.map((o) => o.summary).join('；')}`,
        reason: cleanComment
          ? `响应你在阶段节点中的审阅批注「${cleanComment}」，涉及已确认或正在等待确认的阶段。`
          : '该修订触及已确认或进行中的阶段，按状态锁保护先生成待裁决提案。',
        impactScope: `更新对话「${chat.title}」的计划图（v${(targetBlock.planVersion ?? 1) + 1}）`,
        targetClusterId: chat.clusterId,
        proposedValue: freshOps.map((o) => o.summary).join('；'),
        proposedPlanPatch: {
          chatId,
          planBlockId: blockId,
          ops: freshOps,
          diffEntries: diffs,
        },
        status: 'pending',
        createdAt: now,
      };
      const propBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: now,
        proposalId: propId,
      };

      commit({
        ...state,
        proposals: [prop, ...state.proposals],
        chats: state.chats.map((c) =>
          c.id !== chatId
            ? c
            : {
                ...c,
                status: 'awaiting_verdict',
                updatedAt: now,
                blocks: [
                  ...c.blocks.map((b) =>
                    b.id === blockId ? { ...b, planNodes: withCommentNodes } : b
                  ),
                  propBlock,
                ],
              }
        ),
      });
      return;
    }

    const cp = createTaskCheckpoint({
      chatId,
      planBlockId: blockId,
      stageId: targetStageId ?? withCommentNodes[0]?.id ?? 'stage_patch',
      stageName:
        withCommentNodes.find((n) => n.id === targetStageId)?.name ?? '计划补丁应用',
      reversible: true,
      label: `补丁 v${(targetBlock.planVersion ?? 1) + 1} 前快照`,
      planNodes: withCommentNodes,
      planVersion: targetBlock.planVersion ?? 1,
      planTitle: targetBlock.planTitle,
      blocks: chat.blocks,
      chatStatus: chat.status,
    });

    const nextNodes =
      freshOps.length > 0
        ? applyPatchOpsToNodes(withCommentNodes, freshOps, actorName, now)
        : withCommentNodes;
    const nextVersion =
      freshOps.length > 0 ? (targetBlock.planVersion ?? 1) + 1 : targetBlock.planVersion ?? 1;

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 更新计划图至 v${nextVersion}（${freshOps.map((o) => o.summary).join('、') || '追加审阅批注'}）`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      events: [evt, ...state.events],
      chats: state.chats.map((c) =>
        c.id !== chatId
          ? c
          : {
              ...c,
              updatedAt: now,
              blocks: c.blocks.map((b) =>
                b.id === blockId
                  ? {
                      ...b,
                      planNodes: nextNodes,
                      planVersion: nextVersion,
                      appliedPatchHashes: [
                        ...(b.appliedPatchHashes ?? []),
                        ...freshOps.map((o) => o.opHash),
                      ],
                      checkpoints: [...(b.checkpoints ?? []), cp],
                    }
                  : b
              ),
            }
      ),
    });
  },

  rollbackToCheckpoint(chatId: string, checkpointId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    let targetBlockId: string | null = null;
    let targetCp: TaskCheckpoint | undefined;
    for (const blk of chat.blocks) {
      const found = blk.checkpoints?.find((cp) => cp.id === checkpointId);
      if (found) {
        targetBlockId = blk.id;
        targetCp = found;
        break;
      }
    }
    if (!targetBlockId || !targetCp) return;

    const restoredNodes = JSON.parse(
      JSON.stringify(targetCp.snapshot.planNodes)
    ) as PlanNode[];
    const cpListAfterRollback = (
      chat.blocks.find((b) => b.id === targetBlockId)?.checkpoints ?? []
    );
    const cpIdx = cpListAfterRollback.findIndex((cp) => cp.id === checkpointId);
    const trimmedCheckpoints =
      cpIdx >= 0 ? cpListAfterRollback.slice(0, cpIdx + 1) : cpListAfterRollback;

    const undoBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'undo',
      createdAt: now,
      text: `已回滚至检查点 #${targetCp.stateHash}（${targetCp.stageName} · ${targetCp.label}），计划节点与关联表单草稿已恢复。`,
    };

    const nextBlocks = chat.blocks.map((b) => {
      if (b.id === targetBlockId) {
        return {
          ...b,
          planNodes: restoredNodes,
          planVersion: targetCp!.snapshot.planVersion,
          planTitle: targetCp!.snapshot.planTitle ?? b.planTitle,
          checkpoints: trimmedCheckpoints,
        };
      }
      if (b.uiFlow && targetCp!.snapshot.uiSpecs[b.id]) {
        return {
          ...b,
          uiFlow: JSON.parse(
            JSON.stringify(targetCp!.snapshot.uiSpecs[b.id])
          ) as UiFlowSpec,
        };
      }
      return b;
    });

    const restoredStatus: ChatSession['status'] =
      targetCp.snapshot.chatStatus === 'thinking' ||
      targetCp.snapshot.chatStatus === 'streaming'
        ? 'awaiting_verdict'
        : targetCp.snapshot.chatStatus;

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将会话计划回滚至检查点 #${targetCp.stateHash}（${targetCp.stageName}）`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      events: [evt, ...state.events],
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: restoredStatus,
              updatedAt: now,
              blocks: [...nextBlocks, undoBlock],
            }
          : c
      ),
    });
  },

  updateUiFlowFormField(
    chatId: string,
    blockId: string,
    nodeKey: string,
    fieldName: string,
    value: string | boolean
  ) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const cleanValue =
      typeof value === 'boolean' ? value : sanitizeUiValue(value).clean;

    let stageToSync: string | undefined;
    let feedbackLine = '';

    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        const step1 = c.blocks.map((b) => {
          if (b.id !== blockId || !b.uiFlow) return b;
          stageToSync = b.uiFlow.stageId;
          const nextNodes: UiFlowNode[] = b.uiFlow.nodes.map((node) => {
            if (node.key !== nodeKey || node.component !== 'form.fields') return node;
            return {
              ...node,
              props: {
                fields: node.props.fields.map((f) => {
                  if (f.name !== fieldName) return f;
                  feedbackLine = `界面回流：${f.label} = ${String(cleanValue)}`;
                  return { ...f, value: cleanValue };
                }),
              },
            };
          });
          const ev: UiFlowEvent = {
            id: makeId('uiev'),
            uiflowId: b.uiFlow.id,
            nodeKey,
            eventKind: 'change',
            value: `${fieldName}=${String(cleanValue)}`,
            createdAt: now,
          };
          return {
            ...b,
            uiFlow: { ...b.uiFlow, nodes: nextNodes },
            uiEvents: [...(b.uiEvents ?? []), ev],
          };
        });

        const step2 = feedbackLine
          ? step1.map((b) => {
              if (b.type !== 'plan' || !b.planNodes) return b;
              const targetIdx = stageToSync
                ? b.planNodes.findIndex((n) => n.id === stageToSync)
                : b.planNodes.findIndex((n) => n.status === 'awaiting_user');
              if (targetIdx === -1) return b;
              return {
                ...b,
                planNodes: b.planNodes.map((n, i) =>
                  i === targetIdx
                    ? {
                        ...n,
                        updatedBy: actorName,
                        updatedAt: now,
                        steps: [
                          ...n.steps.filter((s) => !s.startsWith(`界面回流：${fieldName}`)).slice(0, 7),
                          feedbackLine,
                        ],
                      }
                    : n
                ),
              };
            })
          : step1;

        return { ...c, updatedAt: now, blocks: step2 };
      }),
    });
  },

  updateUiFlowReviewCell(
    chatId: string,
    blockId: string,
    nodeKey: string,
    rowKey: string,
    value: string
  ) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const cleanValue = sanitizeUiValue(value).clean;

    let stageToSync: string | undefined;
    let feedbackLine = '';

    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        const step1 = c.blocks.map((b) => {
          if (b.id !== blockId || !b.uiFlow) return b;
          stageToSync = b.uiFlow.stageId;
          let eventLabel = `${rowKey} → ${cleanValue}`;
          const nextNodes: UiFlowNode[] = b.uiFlow.nodes.map((node) => {
            if (node.key !== nodeKey || node.component !== 'table.review') return node;
            return {
              ...node,
              props: {
                rows: node.props.rows.map((r) => {
                  if (r.key !== rowKey) return r;
                  const prevVal = r.previous ?? (r.value !== cleanValue ? r.value : undefined);
                  eventLabel = `${r.label}: ${prevVal ?? r.value} → ${cleanValue}`;
                  feedbackLine = `界面回流修订「${r.label}」→ ${cleanValue}`;
                  return {
                    ...r,
                    previous: prevVal,
                    value: cleanValue,
                  };
                }),
              },
            };
          });
          const ev: UiFlowEvent = {
            id: makeId('uiev'),
            uiflowId: b.uiFlow.id,
            nodeKey,
            eventKind: 'change',
            value: eventLabel,
            createdAt: now,
          };
          return {
            ...b,
            uiFlow: { ...b.uiFlow, nodes: nextNodes },
            uiEvents: [...(b.uiEvents ?? []), ev],
          };
        });

        const step2 = feedbackLine
          ? step1.map((b) => {
              if (b.type !== 'plan' || !b.planNodes) return b;
              const targetIdx = stageToSync
                ? b.planNodes.findIndex((n) => n.id === stageToSync)
                : b.planNodes.findIndex((n) => n.status === 'awaiting_user');
              if (targetIdx === -1) return b;
              return {
                ...b,
                planNodes: b.planNodes.map((n, i) =>
                  i === targetIdx
                    ? {
                        ...n,
                        updatedBy: actorName,
                        updatedAt: now,
                        steps: [...n.steps.slice(0, 7), feedbackLine],
                      }
                    : n
                ),
              };
            })
          : step1;

        return { ...c, updatedAt: now, blocks: step2 };
      }),
    });
  },

  toggleUiFlowChoice(
    chatId: string,
    blockId: string,
    nodeKey: string,
    optionId: string,
    isMulti: boolean
  ) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    let stageToSync: string | undefined;
    let choiceSummary = '';

    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        const step1 = c.blocks.map((b) => {
          if (b.id !== blockId || !b.uiFlow) return b;
          stageToSync = b.uiFlow.stageId;
          const nextNodes: UiFlowNode[] = b.uiFlow.nodes.map((node) => {
            if (
              node.key !== nodeKey ||
              (node.component !== 'choice.single' && node.component !== 'choice.multi')
            ) {
              return node;
            }
            const nextSelected = isMulti
              ? node.props.selectedIds.includes(optionId)
                ? node.props.selectedIds.filter((id) => id !== optionId)
                : [...node.props.selectedIds, optionId]
              : [optionId];
            choiceSummary = node.props.options
              .filter((o) => nextSelected.includes(o.id))
              .map((o) => o.label)
              .join('、');
            return {
              ...node,
              props: {
                ...node.props,
                selectedIds: nextSelected,
              },
            };
          });
          const ev: UiFlowEvent = {
            id: makeId('uiev'),
            uiflowId: b.uiFlow.id,
            nodeKey,
            eventKind: 'select',
            value: choiceSummary || optionId,
            createdAt: now,
          };
          return {
            ...b,
            uiFlow: { ...b.uiFlow, nodes: nextNodes },
            uiEvents: [...(b.uiEvents ?? []), ev],
          };
        });

        const step2 = choiceSummary
          ? step1.map((b) => {
              if (b.type !== 'plan' || !b.planNodes) return b;
              const targetIdx = stageToSync
                ? b.planNodes.findIndex((n) => n.id === stageToSync)
                : b.planNodes.findIndex((n) => n.status === 'awaiting_user');
              if (targetIdx === -1) return b;
              return {
                ...b,
                planNodes: b.planNodes.map((n, i) =>
                  i === targetIdx
                    ? {
                        ...n,
                        updatedBy: actorName,
                        updatedAt: now,
                        steps: [
                          ...n.steps.filter((s) => !s.startsWith('路径选择回流：')).slice(0, 7),
                          `路径选择回流：${choiceSummary}`,
                        ],
                      }
                    : n
                ),
              };
            })
          : step1;

        return { ...c, updatedAt: now, blocks: step2 };
      }),
    });
  },

  toggleUiFlowConfirmAck(
    chatId: string,
    blockId: string,
    nodeKey: string,
    acknowledged: boolean
  ) {
    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          blocks: c.blocks.map((b) => {
            if (b.id !== blockId || !b.uiFlow) return b;
            return {
              ...b,
              uiFlow: {
                ...b.uiFlow,
                nodes: b.uiFlow.nodes.map((node) =>
                  node.key === nodeKey && node.component === 'confirm.write'
                    ? { ...node, props: { ...node.props, acknowledged } }
                    : node
                ),
              },
            };
          }),
        };
      }),
    });
  },

  cancelUiFlow(chatId: string, blockId: string, nodeKey: string) {
    const now = nowIsoString();
    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        const nextBlocks = c.blocks.map((b) => {
          if (b.id !== blockId || !b.uiFlow) return b;
          const ev: UiFlowEvent = {
            id: makeId('uiev'),
            uiflowId: b.uiFlow.id,
            nodeKey,
            eventKind: 'cancel',
            value: '暂不写入（保留草稿）',
            createdAt: now,
          };
          return {
            ...b,
            uiFlow: { ...b.uiFlow, status: 'abandoned' as const },
            uiEvents: [...(b.uiEvents ?? []), ev],
          };
        });
        const cancelResult: ChatBlock = {
          id: makeId('blk'),
          type: 'result',
          createdAt: now,
          resultStatus: 'skipped',
          resultTitle: '已暂缓写入：保留交互草稿',
          resultDetail: '未向事实库或 Cluster 写入任何变更，你可以继续修改或回滚检查点。',
        };
        return {
          ...c,
          updatedAt: now,
          blocks: [...nextBlocks, cancelResult],
        };
      }),
    });
  },

  submitUiFlowConfirm(chatId: string, blockId: string, nodeKey: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const block = chat.blocks.find((b) => b.id === blockId);
    if (!block?.uiFlow) return;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const visibleIds = new Set(state.items.map((i) => i.id));
    const validated = validateAndNormalizeUiFlowSpec(block.uiFlow, visibleIds);
    const confirmNode = validated.nodes.find(
      (n) => n.key === nodeKey && n.component === 'confirm.write'
    );

    // If D2 guard stripped invalid confirm args, store the degraded spec cleanly and abort write
    if (!confirmNode || confirmNode.component !== 'confirm.write') {
      commit({
        ...state,
        chats: state.chats.map((c) =>
          c.id !== chatId
            ? c
            : {
                ...c,
                blocks: c.blocks.map((b) =>
                  b.id === blockId ? { ...b, uiFlow: validated } : b
                ),
              }
        ),
      });
      return;
    }

    const reviewNode = validated.nodes.find((n) => n.component === 'table.review');
    const editedSummary =
      reviewNode && reviewNode.component === 'table.review'
        ? reviewNode.props.rows.map((r) => `${r.label}：${r.value}`).join('；')
        : confirmNode.props.proposals.map((p) => p.label).join('；');

    const firstConfirm = confirmNode.props.proposals[0];
    const propId = makeId('prop');
    const newProp: Proposal = {
      id: propId,
      type:
        firstConfirm.kind === 'cluster_definition'
          ? 'definition'
          : firstConfirm.kind === 'meta_rename'
          ? 'rename'
          : 'tag',
      typeLabel: '界面确认写入',
      title: `写前确认提交：${firstConfirm.label}`,
      reason: `经由目录化界面审阅并确认 Diff 后生成（${editedSummary.slice(0, 80)}）。`,
      impactScope: `作用域 ${chat.clusterId ?? firstConfirm.arg}`,
      targetClusterId: chat.clusterId,
      targetItemId: state.items.some((i) => i.id === firstConfirm.arg)
        ? firstConfirm.arg
        : undefined,
      proposedValue: firstConfirm.after,
      status: 'pending',
      createdAt: now,
    };

    const nextBlocks = chat.blocks.map((b) => {
      if (b.id === blockId && b.uiFlow) {
        const ev: UiFlowEvent = {
          id: makeId('uiev'),
          uiflowId: validated.id,
          nodeKey,
          eventKind: 'confirm',
          value: editedSummary,
          createdAt: now,
        };
        return {
          ...b,
          uiFlow: {
            ...validated,
            status: 'done' as const,
            nodes: validated.nodes.map((n) =>
              n.key === nodeKey && n.component === 'confirm.write'
                ? { ...n, props: { ...n.props, submitted: true, acknowledged: true } }
                : n
            ),
          },
          uiEvents: [...(b.uiEvents ?? []), ev],
        };
      }
      if (b.type === 'plan' && b.planNodes) {
        const confirmStage =
          b.planNodes.find((n) => n.kind === 'confirm') ??
          b.planNodes[b.planNodes.length - 1];
        const cp = confirmStage
          ? createTaskCheckpoint({
              chatId,
              planBlockId: b.id,
              stageId: confirmStage.id,
              stageName: confirmStage.name,
              reversible: confirmStage.reversible !== false,
              label: '界面写前确认快照',
              planNodes: b.planNodes,
              planVersion: b.planVersion ?? 1,
              planTitle: b.planTitle,
              blocks: chat.blocks,
              chatStatus: chat.status,
            })
          : undefined;
        return {
          ...b,
          planNodes: b.planNodes.map((n) =>
            n.id === confirmStage?.id || n.status === 'awaiting_user'
              ? {
                  ...n,
                  status: 'done' as const,
                  acceptanceChecked: true,
                  updatedBy: actorName,
                  updatedAt: now,
                }
              : n
          ),
          checkpoints: cp ? [...(b.checkpoints ?? []), cp] : b.checkpoints,
        };
      }
      return b;
    });

    const proposalBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'proposal',
      createdAt: now,
      proposalId: propId,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 完成界面写前确认并提交提案「${newProp.title}」`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      proposals: [newProp, ...state.proposals],
      events: [evt, ...state.events],
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: 'awaiting_verdict',
              updatedAt: now,
              blocks: [...nextBlocks, proposalBlock],
            }
          : c
      ),
    });
  },

  triggerCheckInBlock(chatId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat || chat.status === 'thinking' || chat.status === 'streaming') return;

    // Avoid duplicating an unresolved check-in card
    const hasUnresolvedCheckIn = chat.blocks.some(
      (b) =>
        b.noteCheckIn &&
        b.uiFlow?.nodes[0]?.component === 'callout.note' &&
        !b.uiFlow.nodes[0].props.resolvedAction
    );
    if (hasUnresolvedCheckIn) return;

    const now = nowIsoString();
    const latestPlan = [...chat.blocks].reverse().find((b) => b.type === 'plan');
    const pendingStages =
      latestPlan?.planNodes?.filter((n) => n.status !== 'done').length ?? 0;
    const pendingProposalsCount = chat.blocks.filter(
      (b) =>
        b.type === 'proposal' &&
        b.proposalId &&
        state.proposals.some((p) => p.id === b.proposalId && p.status === 'pending')
    ).length;

    const noteText =
      pendingProposalsCount > 0 || pendingStages > 0
        ? `当前对话尚有 ${pendingStages} 个待推进阶段与 ${pendingProposalsCount} 条待裁决提案。你可以选择继续推进、先审阅计划图，或暂停本轮提醒。`
        : '当前会话已静置一段时间。需要我继续围绕当前边界补充核对，还是先审阅计划进度或暂停提醒？';

    const noteSpec = validateAndNormalizeUiFlowSpec({
      id: makeId('checkin'),
      title: '可选进度提醒',
      status: 'active',
      nodes: [
        {
          key: 'checkin_note',
          intent: 'note',
          component: 'callout.note',
          props: {
            text: noteText,
            tone: 'checkin',
            actions: [
              { id: 'continue', label: '继续' },
              { id: 'review', label: '先审阅' },
              { id: 'stop', label: '停止' },
            ],
          },
        },
      ],
    });

    const noteBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'note',
      createdAt: now,
      noteCheckIn: true,
      uiFlow: noteSpec,
    };

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, blocks: [...c.blocks, noteBlock] } : c
      ),
    });
  },

  handleCheckInAction(
    chatId: string,
    blockId: string,
    action: 'continue' | 'review' | 'stop'
  ) {
    const now = nowIsoString();
    commit({
      ...state,
      chats: state.chats.map((c) => {
        if (c.id !== chatId) return c;
        let nextBlocks = c.blocks.map((b) => {
          if (b.id !== blockId || !b.uiFlow) return b;
          return {
            ...b,
            uiFlow: {
              ...b.uiFlow,
              status: 'done' as const,
              nodes: b.uiFlow.nodes.map((node) =>
                node.component === 'callout.note'
                  ? {
                      ...node,
                      props: {
                        ...node.props,
                        resolvedAction: action,
                      },
                    }
                  : node
              ),
            },
          };
        });

        if (action === 'continue') {
          nextBlocks = nextBlocks.map((b) => {
            if (b.type !== 'plan' || !b.planNodes) return b;
            let promoted = false;
            return {
              ...b,
              planNodes: b.planNodes.map((n) => {
                if (!promoted && n.status === 'pending') {
                  promoted = true;
                  return { ...n, status: 'awaiting_user' as const };
                }
                return n;
              }),
            };
          });
        }

        return {
          ...c,
          updatedAt: action === 'continue' ? now : c.updatedAt,
          blocks: nextBlocks,
        };
      }),
    });
  },

  // --------------------------------------------------------------------------
  // Sync & User Canvas Actions
  // --------------------------------------------------------------------------
  syncSourceNow(sourceId: string) {
    const now = nowIsoString();
    commit({
      ...state,
      syncSources: state.syncSources.map((s) =>
        s.id === sourceId ? { ...s, status: 'syncing' } : s
      ),
    });
    window.setTimeout(() => {
      commit({
        ...state,
        syncSources: state.syncSources.map((s) =>
          s.id === sourceId ? { ...s, status: 'connected', lastSyncedAt: now } : s
        ),
      });
    }, 500);
  },

  addSyncSourceWithContent(payload: {
    sourceName: string;
    sourceType: string;
    itemTitle: string;
    content: string;
    kind?: RawItemKind;
  }) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const kind: RawItemKind = payload.kind ?? 'document';
    const itemId = makeId('item');
    const cleanSource = payload.sourceName.trim() || '本地工作区导入';
    const cleanTitle = payload.itemTitle.trim() || '新同步导入材料';
    const cleanContent = payload.content.trim() || '由本地同步工具引入的原始参考材料。';

    const newItem: Item = {
      id: itemId,
      title: cleanTitle,
      category: 'raw',
      kind,
      domain: '同步导入',
      axis: '信息',
      sourceName: cleanSource,
      sourceType: payload.sourceType || '本地文档',
      summary: cleanContent.slice(0, 90),
      content: cleanContent,
      tags: ['新导入'],
      clusterIds: [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const existingSource = state.syncSources.find((s) => s.name === cleanSource);
    const nextSources: SyncSource[] = existingSource
      ? state.syncSources.map((s) =>
          s.id === existingSource.id
            ? { ...s, lastSyncedAt: now, status: 'connected', itemCount: s.itemCount + 1 }
            : s
        )
      : [
          {
            id: makeId('src'),
            name: cleanSource,
            type: payload.sourceType || '本地 Markdown / 剪贴板',
            lastSyncedAt: now,
            status: 'connected',
            itemCount: 1,
          },
          ...state.syncSources,
        ];

    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 通过「${cleanSource}」同步导入了新材料「${cleanTitle}」`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      syncSources: nextSources,
      events: [evt, ...state.events],
    });
  },

  updateCanvasFragmentPosition(id: string, x: number, y: number) {
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => (f.id === id ? { ...f, x, y } : f)),
    });
  },

  addCanvasFragment(payload: {
    clusterLabel: string;
    title?: string;
    assertion: string;
    whyUnderstood?: string;
    topicCategory?: PersonalTopicCategory;
    origin?: PersonalOrigin;
    status?: PersonalNodeStatus;
    evidenceItemId?: string;
    evidenceItemIds?: string[];
    agentAccess?: string[];
    kind?: PortraitFragmentKind;
    axis?: AxisType;
  }): string | undefined {
    const cleanAssertion = payload.assertion.trim();
    if (!cleanAssertion) return undefined;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const topicCategory: PersonalTopicCategory =
      payload.topicCategory ?? (payload.kind === 'rule' ? 'preferences' : 'interests');
    const origin: PersonalOrigin = payload.origin ?? 'explicit';
    const status: PersonalNodeStatus = payload.status ?? 'confirmed';
    const sameCategoryCount = state.canvasFragments.filter(
      (f) => (f.topicCategory ?? 'patterns') === topicCategory
    ).length;

    const baseRegion =
      topicCategory === 'interests'
        ? { bx: 88, by: 132 }
        : topicCategory === 'goals'
        ? { bx: 752, by: 132 }
        : topicCategory === 'preferences'
        ? { bx: 88, by: 520 }
        : { bx: 752, by: 520 };

    const evidenceIds =
      payload.evidenceItemIds && payload.evidenceItemIds.length > 0
        ? payload.evidenceItemIds
        : payload.evidenceItemId
        ? [payload.evidenceItemId]
        : [];

    const newFrag: UserCanvasFragment = {
      id: makeId('frag'),
      clusterLabel: payload.clusterLabel.trim() || '个人理解模型',
      title: payload.title?.trim() || cleanAssertion.slice(0, 20),
      assertion: cleanAssertion,
      whyUnderstood:
        payload.whyUnderstood?.trim() ||
        (origin === 'explicit'
          ? '由你在 Personal Model 中直接陈述并确认。'
          : '由系统结合关联上下文梳理生成。'),
      topicCategory,
      origin,
      status,
      firstObservedAt: now,
      evidenceItemId: payload.evidenceItemId || evidenceIds[0],
      evidenceItemIds: evidenceIds,
      agentAccess: payload.agentAccess ?? ['Tau 伴灵'],
      relations: [],
      historyLog: [
        {
          id: makeId('hist'),
          timestamp: now,
          event:
            origin === 'explicit'
              ? `${actorName} 明确录入该理解节点`
              : '系统提取候选理解节点',
          status,
        },
      ],
      kind: payload.kind ?? 'trait',
      axis: payload.axis,
      updatedAt: now,
      x: baseRegion.bx + (sameCategoryCount % 2) * 288,
      y: baseRegion.by + Math.floor(sameCategoryCount / 2) * 156,
    };
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId: newFrag.evidenceItemId || undefined,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在 Personal Model 新增了「${newFrag.title}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({
      ...state,
      canvasFragments: [...state.canvasFragments, newFrag],
      events: [evt, ...state.events],
    });
    return newFrag.id;
  },

  updateCanvasFragment(
    id: string,
    patch: Partial<
      Pick<
        UserCanvasFragment,
        | 'clusterLabel'
        | 'title'
        | 'assertion'
        | 'whyUnderstood'
        | 'topicCategory'
        | 'origin'
        | 'status'
        | 'evidenceItemId'
        | 'evidenceItemIds'
        | 'agentAccess'
        | 'kind'
        | 'axis'
        | 'isPlaceholder'
      >
    >
  ) {
    const now = nowIsoString();
    const target = state.canvasFragments.find((f) => f.id === id);
    if (!target) return;
    const nextStatus = patch.status ?? target.status ?? 'confirmed';
    const nextHistory =
      patch.status && patch.status !== target.status
        ? [
            ...(target.historyLog ?? []),
            {
              id: makeId('hist'),
              timestamp: now,
              event:
                patch.status === 'confirmed'
                  ? '已人工确认并生效'
                  : patch.status === 'outdated'
                  ? '标记为历史已过时状态'
                  : patch.status === 'rejected'
                  ? '驳回该理解'
                  : '恢复为待确认状态',
              status: patch.status,
            },
          ]
        : target.historyLog;

    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) =>
        f.id === id
          ? {
              ...f,
              ...patch,
              status: nextStatus,
              historyLog: nextHistory,
              isPlaceholder:
                patch.isPlaceholder !== undefined
                  ? patch.isPlaceholder
                  : patch.assertion && f.isPlaceholder
                  ? false
                  : f.isPlaceholder,
              updatedAt: now,
            }
          : f
      ),
    });
  },

  setPersonalFragmentStatus(id: string, status: PersonalNodeStatus, note?: string) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const target = state.canvasFragments.find((f) => f.id === id);
    if (!target) return;

    const statusLabel =
      status === 'confirmed'
        ? '确认有效'
        : status === 'outdated'
        ? '标为已过时'
        : status === 'rejected'
        ? '驳回'
        : '转回待确认';

    const historyEntry = {
      id: makeId('hist'),
      timestamp: now,
      event: note || `${actorName} 将节点状态变更为「${statusLabel}」`,
      status,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在 Personal Model 中将「${
        target.title || target.assertion.slice(0, 18)
      }」${statusLabel}`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) =>
        f.id === id
          ? {
              ...f,
              status,
              isPlaceholder: status === 'confirmed' ? false : f.isPlaceholder,
              updatedAt: now,
              historyLog: [...(f.historyLog ?? []), historyEntry],
            }
          : f
      ),
      events: [evt, ...state.events],
    });
  },

  togglePersonalFragmentAgentAccess(id: string, agentName: string) {
    const now = nowIsoString();
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => {
        if (f.id !== id) return f;
        const current = f.agentAccess ?? [];
        const nextAccess = current.includes(agentName)
          ? current.filter((a) => a !== agentName)
          : [...current, agentName];
        return { ...f, agentAccess: nextAccess, updatedAt: now };
      }),
    });
  },

  addPersonalFragmentRelation(
    sourceId: string,
    targetId: string,
    type: PersonalRelationType,
    note?: string
  ) {
    if (sourceId === targetId) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const sourceNode = state.canvasFragments.find((f) => f.id === sourceId);
    const targetNode = state.canvasFragments.find((f) => f.id === targetId);
    if (!sourceNode || !targetNode) return;

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 建立理解关联：「${
        sourceNode.title || sourceNode.assertion.slice(0, 12)
      }」→「${targetNode.title || targetNode.assertion.slice(0, 12)}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => {
        if (f.id !== sourceId) return f;
        const existing = f.relations ?? [];
        const filtered = existing.filter((r) => r.targetId !== targetId);
        return {
          ...f,
          relations: [...filtered, { targetId, type, note }],
          updatedAt: now,
        };
      }),
      events: [evt, ...state.events],
    });
  },

  removePersonalFragmentRelation(sourceId: string, targetId: string) {
    const now = nowIsoString();
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) =>
        f.id === sourceId
          ? {
              ...f,
              relations: (f.relations ?? []).filter((r) => r.targetId !== targetId),
              updatedAt: now,
            }
          : f
      ),
    });
  },

  arrangeCanvasFragmentsGrid() {
    const buckets: Record<string, UserCanvasFragment[]> = {
      interests: [],
      goals: [],
      preferences: [],
      patterns: [],
    };
    state.canvasFragments.forEach((f) => {
      const cat = f.topicCategory ?? (f.kind === 'rule' ? 'preferences' : 'patterns');
      if (cat === 'interests') buckets.interests.push(f);
      else if (cat === 'goals') buckets.goals.push(f);
      else if (cat === 'preferences') buckets.preferences.push(f);
      else buckets.patterns.push(f);
    });

    const posMap = new Map<string, { x: number; y: number }>();
    const layoutBucket = (list: UserCanvasFragment[], bx: number, by: number) => {
      list.forEach((f, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        posMap.set(f.id, { x: bx + col * 288, y: by + row * 156 });
      });
    };

    layoutBucket(buckets.interests, 88, 132);
    layoutBucket(buckets.goals, 752, 132);
    layoutBucket(buckets.preferences, 88, 520);
    layoutBucket(buckets.patterns, 752, 520);

    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => {
        const nextPos = posMap.get(f.id);
        return nextPos ? { ...f, x: nextPos.x, y: nextPos.y } : f;
      }),
    });
  },

  deleteCanvasFragment(id: string) {
    commit({
      ...state,
      canvasFragments: state.canvasFragments
        .filter((f) => f.id !== id)
        .map((f) => ({
          ...f,
          relations: (f.relations ?? []).filter((r) => r.targetId !== id),
        })),
    });
  },

  // --------------------------------------------------------------------------
  // 碎片投喂箱（Drop-and-Forget）与分级治理（Tiered Governance）
  // --------------------------------------------------------------------------
  quickFeedDrop(
    rawText: string,
    clusterId?: string
  ): { item: Item; isDraft: boolean } | null {
    const clean = rawText.trim();
    if (!clean) return null;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const isUrl = /^https?:\/\//i.test(clean);
    const kind: RawItemKind = isUrl
      ? 'file'
      : clean.includes('：') || clean.includes('Q:') || clean.length < 140
      ? 'conversation'
      : 'document';

    const firstLine = clean.split('\n')[0].trim();
    const title = isUrl
      ? `网页坐标：${clean.replace(/^https?:\/\//i, '').slice(0, 34)}`
      : firstLine.length > 26
      ? `${firstLine.slice(0, 26)}…`
      : firstLine;

    const itemId = makeId('item');
    const isTiered = state.settings.governanceMode === 'tiered';
    const matchedCluster = clusterId
      ? state.clusters.find((c) => c.id === clusterId)
      : undefined;

    const newItem: Item = {
      id: itemId,
      title,
      category: 'raw',
      kind,
      domain: matchedCluster?.name ?? '碎片投喂箱',
      axis: '信息',
      sourceName: isUrl ? '网页快捷投喂' : '随手投喂碎片',
      sourceType: kind === 'conversation' ? '片段记录' : kind === 'file' ? '网页/坐标' : '文档摘录',
      summary: clean.slice(0, 96),
      content: clean,
      tags: isTiered ? ['草稿上下文', '待归组'] : ['待确认材料'],
      clusterIds: matchedCluster ? [matchedCluster.id] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      isDraft: isTiered,
    };

    const nextClusters = matchedCluster
      ? state.clusters.map((c) =>
          c.id === matchedCluster.id
            ? {
                ...c,
                itemIds: [itemId, ...c.itemIds],
                selectedSourceIds: [itemId, ...c.selectedSourceIds],
                needsRecompute: true,
                lastTouchedAt: now,
              }
            : c
        )
      : state.clusters;

    // 严格模式或未归组且开启自动标牌时，附上轻量归组建议供后续裁决
    const autoProposal: Proposal | null =
      !isTiered || state.settings.autoTagProposals
        ? {
            id: makeId('prop'),
            type: 'group',
            typeLabel: '归组',
            title: `建议将刚投喂的「${title.slice(0, 18)}」归入「${
              (matchedCluster ?? state.clusters[0])?.name ?? '待选 Cluster'
            }」`,
            reason: isTiered
              ? '已先行暂存为可撤回草稿；若确认纳入正式 Cluster 边界可点击采用。'
              : '严格治理模式：新投喂材料需由你裁决归属 Cluster。',
            impactScope: `归入 Cluster 并写入正式材料索引`,
            targetClusterId: (matchedCluster ?? state.clusters[0])?.id,
            targetItemId: itemId,
            proposedValue: (matchedCluster ?? state.clusters[0])?.name ?? '默认 Cluster',
            status: 'pending',
            createdAt: now,
          }
        : null;

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: matchedCluster?.id,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: isTiered
        ? `${actorName} 投喂了碎片「${title}」（已暂存为可撤回草稿）`
        : `${actorName} 投喂了材料「${title}」（严格模式 · 待确认）`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      proposals: autoProposal ? [autoProposal, ...state.proposals] : state.proposals,
      events: [evt, ...state.events],
    });

    return { item: newItem, isDraft: isTiered };
  },

  confirmDraftItem(itemId: string) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将草稿「${target.title}」确认为正式上下文材料`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  discardDraftItem(itemId: string) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const clusters = state.clusters.map((c) => ({
      ...c,
      itemIds: c.itemIds.filter((id) => id !== itemId),
      selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
    }));
    const proposals = state.proposals.filter((p) => p.targetItemId !== itemId);
    const items = state.items.filter((i) => i.id !== itemId);
    commit({ ...state, items, clusters, proposals });
  },

  confirmClusterDrafts(clusterId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) return;
    const draftIds = new Set(
      state.items
        .filter((i) => cluster.itemIds.includes(i.id) && i.isDraft)
        .map((i) => i.id)
    );
    if (draftIds.size === 0) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      draftIds.has(i.id)
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${cluster.name}」内 ${draftIds.size} 份草稿材料批量转为正式上下文`,
      sourceIcon: 'document',
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  confirmAllDraftItems() {
    const draftIds = new Set(
      state.items
        .filter((i) => i.isDraft && i.storageMode !== 'ephemeral_pending_purge')
        .map((i) => i.id)
    );
    if (draftIds.size === 0) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      draftIds.has(i.id)
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将工作台全部 ${draftIds.size} 条草稿材料一键转正为正式上下文`,
      sourceIcon: 'document',
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Global Add Material Modal & Dual-Track Ingestion
  // --------------------------------------------------------------------------
  openAddMaterialModal(defaultClusterId?: string, initialFiles?: File[]) {
    commit({
      ...state,
      addMaterialModalOpen: true,
      addMaterialDefaultClusterId: defaultClusterId,
      addMaterialPendingFiles:
        initialFiles && initialFiles.length > 0 ? initialFiles : undefined,
    });
  },

  consumeAddMaterialPendingFiles() {
    if (!state.addMaterialPendingFiles) return;
    commit({
      ...state,
      addMaterialPendingFiles: undefined,
    });
  },

  closeAddMaterialModal() {
    if (!state.addMaterialModalOpen && !state.addMaterialPendingFiles) return;
    commit({
      ...state,
      addMaterialModalOpen: false,
      addMaterialPendingFiles: undefined,
    });
  },

  ingestCloudVisualAsset(payload: {
    fileName: string;
    customTitle?: string;
    mimeType: string;
    fileSizeBytes: number;
    previewDataUrl?: string;
    width?: number;
    height?: number;
    isSvg?: boolean;
    clusterId?: string;
    note?: string;
    sourceUrl?: string;
  }): Item {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const id = makeId('item');
    const cleanTitle =
      payload.customTitle?.trim() ||
      payload.fileName.replace(/\.[^/.]+$/, '').trim() ||
      payload.fileName;
    const ext = payload.fileName.includes('.')
      ? payload.fileName.split('.').pop()?.toLowerCase() ?? 'bin'
      : 'bin';
    const safeSlug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'asset';
    const shortHash = id.slice(-6);
    const cloudUri = `gsc://cloud/visual-assets/${safeSlug}-${shortHash}.${ext}`;
    const dimText =
      payload.width && payload.height ? `${payload.width}×${payload.height} px` : '原始尺寸保留';

    const newItem: Item = {
      id,
      title: cleanTitle,
      category: 'raw',
      kind: 'file',
      domain: '视觉与品牌资产',
      sourceName: '云端视觉托管',
      sourceType: payload.isSvg ? '矢量 SVG（云端保留）' : '视觉图像（云端保留）',
      summary:
        payload.note?.trim() ||
        `云端保留原件「${payload.fileName}」（${dimText} · ${formatBytes(payload.fileSizeBytes)}），用于保持 Logo 与关键视觉元素高保真可引用。`,
      content: [
        `云端持久化地址：${cloudUri}`,
        `原始文件名：${payload.fileName}`,
        `规格：${payload.mimeType} · ${dimText} · ${formatBytes(payload.fileSizeBytes)}`,
        payload.sourceUrl ? `来源地址：${payload.sourceUrl}` : '',
        payload.note?.trim() ? `补充说明：${payload.note.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      tags: ['云端文件', '视觉保留'],
      clusterIds: payload.clusterId ? [payload.clusterId] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      sourceUrl: payload.sourceUrl,
      storageMode: 'cloud_visual',
      cloudAsset: {
        uri: cloudUri,
        previewDataUrl: payload.previewDataUrl,
        mimeType: payload.mimeType,
        fileSizeBytes: payload.fileSizeBytes,
        width: payload.width,
        height: payload.height,
        originalFileName: payload.fileName,
        isSvg: payload.isSvg,
      },
    };

    const nextClusters = payload.clusterId
      ? state.clusters.map((c) =>
          c.id === payload.clusterId
            ? {
                ...c,
                itemIds: [id, ...c.itemIds],
                selectedSourceIds: [id, ...c.selectedSourceIds],
                lastTouchedAt: now,
              }
            : c
        )
      : state.clusters;

    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId: id,
      clusterId: payload.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 上传视觉资产「${cleanTitle}」至云端并生成永久引用`,
      sourceIcon: 'file',
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      events: [evt, ...state.events],
    });

    return newItem;
  },

  submitFileToCanonicalPipeline(payload: {
    fileName: string;
    customTitle?: string;
    fileSizeBytes: number;
    rawText: string;
    pipelineId: PipelinePresetId;
    clusterId?: string;
    sourceUrl?: string;
  }): { proposal: Proposal; ephemeralItem: Item } {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const cluster = payload.clusterId
      ? state.clusters.find((c) => c.id === payload.clusterId)
      : undefined;
    const preset = getPipelinePreset(payload.pipelineId);
    const canonical = runCanonicalPipeline({
      fileName: payload.fileName,
      fileSizeBytes: payload.fileSizeBytes,
      rawText: payload.rawText,
      pipelineId: payload.pipelineId,
      clusterName: cluster?.name,
    });
    const finalCanonicalTitle = payload.customTitle?.trim()
      ? `${payload.customTitle.trim()}（标准口径）`
      : canonical.title;

    const ephemeralId = makeId('eph');
    const ephemeralItem: Item = {
      id: ephemeralId,
      title: `${payload.fileName}（待裁决后销毁）`,
      category: 'raw',
      kind: 'document',
      domain: canonical.domain,
      sourceName: payload.sourceUrl ? '网页摘录暂存区' : '流水线隔离暂存区',
      sourceType: `原始文档（待 ${preset.name} 裁决）`,
      summary: `已通过「${preset.name}」生成结构化提案，待采纳后永久销毁此原始文档。`,
      content: payload.rawText.slice(0, 6000),
      tags: ['待销毁原件'],
      clusterIds: payload.clusterId ? [payload.clusterId] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      sourceUrl: payload.sourceUrl,
      storageMode: 'ephemeral_pending_purge',
    };

    const proposalId = makeId('prop');
    const proposal: Proposal = {
      id: proposalId,
      type: 'pipeline_doc',
      typeLabel: '口径化文档',
      title: `采纳「${finalCanonicalTitle}」并丢弃原文档`,
      reason: `原始文档「${payload.fileName}」已通过「${preset.name}」流水线完成降噪与术语对齐，转化为口径统一的结构化文档（${preset.templateLabel}）。`,
      impactScope: `写入结构化文档「${finalCanonicalTitle}」${
        cluster ? `至「${cluster.name}」` : ''
      }，同时永久销毁原始文档「${payload.fileName}」（${formatBytes(payload.fileSizeBytes)}）。`,
      targetClusterId: payload.clusterId,
      targetItemId: ephemeralId,
      proposedValue: finalCanonicalTitle,
      proposedCanonicalDoc: {
        ...canonical,
        title: finalCanonicalTitle,
        ephemeralRawItemId: ephemeralId,
        originalFileName: payload.fileName,
        originalSizeBytes: payload.fileSizeBytes,
        sourceUrl: payload.sourceUrl,
      },
      status: 'pending',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: payload.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${payload.fileName}」送入「${preset.name}」提炼口径化文档，等待裁决后丢弃原件`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      items: [ephemeralItem, ...state.items],
      proposals: [proposal, ...state.proposals],
      events: [evt, ...state.events],
    });

    return { proposal, ephemeralItem };
  },

  // --------------------------------------------------------------------------
  // GSC Browser Extension (Context Gateway) Actions
  // --------------------------------------------------------------------------
  setExtensionConnection(status: 'connected' | 'offline') {
    const prevExt = state.extensionGateway;
    if (status === 'offline') {
      commit({
        ...state,
        extensionGateway: { ...prevExt, connectionStatus: 'offline' },
      });
      return { flushedCount: 0 };
    }

    const queued = prevExt.recentCaptures.filter((r) => r.status === 'queued_offline');
    if (queued.length === 0) {
      commit({
        ...state,
        extensionGateway: { ...prevExt, connectionStatus: 'connected' },
      });
      return { flushedCount: 0 };
    }

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const createdItems: Item[] = [];
    const createdEvents: TraceEvent[] = [];
    let nextClusters = state.clusters;
    const syncedMap = new Map<string, string>();

    queued.forEach((rec) => {
      const itemId = makeId('item');
      syncedMap.set(rec.id, itemId);
      const modeLabel =
        rec.mode === 'selection' ? '网页划词' : rec.mode === 'link' ? '网页链接' : '整页快照';
      const newItem: Item = {
        id: itemId,
        title: rec.title,
        category: 'raw',
        kind: rec.mode === 'link' ? 'file' : 'document',
        domain: rec.domain,
        axis: '信息',
        sourceName: `浏览器拓展 · ${rec.domain}`,
        sourceType: modeLabel,
        sourceUrl: rec.url,
        summary: (rec.excerpt || rec.note || `来自 ${rec.url} 的离线排队捕获`).slice(0, 120),
        content: [
          `来源网页：${rec.url}`,
          rec.excerpt ? `划选摘录：\n${rec.excerpt}` : '',
          rec.note ? `备注：${rec.note}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        tags: ['浏览器捕获', modeLabel],
        clusterIds: rec.contextIds,
        createdAt: rec.createdAt,
        lastTouchedAt: now,
        authorId: state.loggedInUserId,
        isDraft: true,
      };
      createdItems.push(newItem);

      if (rec.contextIds.length > 0) {
        nextClusters = nextClusters.map((c) =>
          rec.contextIds.includes(c.id)
            ? {
                ...c,
                itemIds: [itemId, ...c.itemIds],
                selectedSourceIds: [itemId, ...c.selectedSourceIds],
                needsRecompute: true,
                lastTouchedAt: now,
              }
            : c
        );
      }

      createdEvents.push({
        id: makeId('evt'),
        clusterId: rec.contextIds[0],
        itemId,
        actorId: state.loggedInUserId,
        actorName,
        narrative: `${actorName} 恢复拓展连接并同步离线捕获「${rec.title}」`,
        sourceIcon: newItem.kind,
        createdAt: now,
      });
    });

    const nextRecent = prevExt.recentCaptures.map((r) =>
      syncedMap.has(r.id)
        ? { ...r, itemId: syncedMap.get(r.id), status: 'draft' as const }
        : r
    );

    commit({
      ...state,
      items: [...createdItems, ...state.items],
      clusters: nextClusters,
      events: [...createdEvents, ...state.events],
      extensionGateway: {
        ...prevExt,
        connectionStatus: 'connected',
        recentCaptures: nextRecent,
      },
    });

    return { flushedCount: queued.length };
  },

  updateExtensionPreferences(
    patch: Partial<
      Pick<
        ExtensionGatewayState,
        'defaultCaptureMode' | 'rememberLastContext' | 'floatingPopoverEnabled'
      >
    >
  ) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        ...patch,
      },
    });
  },

  bindExtensionAccount(payload: {
    accountName: string;
    email: string;
    workspaceName?: string;
    authProvider?: ExtensionGatewayState['boundAccount']['authProvider'];
    syncEndpoint?: string;
    userId?: string;
  }) {
    const prevBound = state.extensionGateway.boundAccount;
    const nextUserId =
      payload.userId && state.users.some((u) => u.id === payload.userId)
        ? payload.userId
        : state.loggedInUserId;
    commit({
      ...state,
      loggedInUserId: nextUserId,
      extensionGateway: {
        ...state.extensionGateway,
        connectionStatus: 'connected',
        boundAccount: {
          isBound: true,
          accountName: payload.accountName.trim() || prevBound.accountName || 'Ceaser',
          email: payload.email.trim() || prevBound.email || 'zhaoceaser@gmail.com',
          workspaceName:
            payload.workspaceName?.trim() ||
            prevBound.workspaceName ||
            'GSC 全局工作台',
          authProvider: payload.authProvider ?? prevBound.authProvider,
          boundAt: nowIsoString(),
          syncEndpoint:
            payload.syncEndpoint?.trim() ||
            prevBound.syncEndpoint ||
            'https://gateway.gsc.local/v1',
        },
      },
    });
  },

  unbindExtensionAccount() {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        connectionStatus: 'offline',
        boundAccount: {
          ...state.extensionGateway.boundAccount,
          isBound: false,
        },
      },
    });
  },

  setExtensionLastContexts(contextIds: string[], uncategorized: boolean) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        lastContextIds: uncategorized ? [] : contextIds,
        lastUncategorized: uncategorized,
      },
    });
  },

  toggleExtensionAutoMode(enabled?: boolean) {
    const nextEnabled =
      enabled !== undefined ? enabled : !state.extensionGateway.autoModeEnabled;
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoModeEnabled: nextEnabled,
        autoPausedUntilMs: nextEnabled ? null : state.extensionGateway.autoPausedUntilMs,
      },
    });
  },

  pauseExtensionAutoMode(minutes: number | null) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoPausedUntilMs: minutes === null ? null : Date.now() + minutes * 60 * 1000,
      },
    });
  },

  addExtensionAutoRule(pattern: string, label: string) {
    const cleanPattern = pattern.trim().toLowerCase();
    if (!cleanPattern) return;
    if (
      state.extensionGateway.autoRules.some(
        (r) => r.pattern.toLowerCase() === cleanPattern
      )
    ) {
      return;
    }
    const newRule = {
      id: makeId('rule'),
      pattern: cleanPattern,
      label: label.trim() || cleanPattern,
      enabled: true,
    };
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: [newRule, ...state.extensionGateway.autoRules],
      },
    });
  },

  toggleExtensionAutoRule(ruleId: string) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: state.extensionGateway.autoRules.map((r) =>
          r.id === ruleId ? { ...r, enabled: !r.enabled } : r
        ),
      },
    });
  },

  removeExtensionAutoRule(ruleId: string) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: state.extensionGateway.autoRules.filter((r) => r.id !== ruleId),
      },
    });
  },

  excludeExtensionDomain(domain: string) {
    const clean = domain.trim().toLowerCase();
    if (!clean || state.extensionGateway.excludedDomains.includes(clean)) return;
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        excludedDomains: [clean, ...state.extensionGateway.excludedDomains],
      },
    });
  },

  removeExcludedExtensionDomain(domain: string) {
    const clean = domain.trim().toLowerCase();
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        excludedDomains: state.extensionGateway.excludedDomains.filter(
          (d) => d !== clean
        ),
      },
    });
  },

  captureFromExtension(payload: {
    title: string;
    url: string;
    domain: string;
    mode: ExtensionCaptureMode;
    content: string;
    excerpt?: string;
    note?: string;
    contextIds: string[];
    uncategorized: boolean;
    isAuto?: boolean;
    forceSaveDuplicate?: boolean;
  }): {
    status: 'saved' | 'dedup_skipped' | 'queued_offline';
    record: ExtensionCaptureRecord;
    item?: Item;
  } {
    const now = nowIsoString();
    const ext = state.extensionGateway;
    const actorName = getActiveActorName(state);
    const targetClusterIds = payload.uncategorized ? [] : payload.contextIds;
    const normUrl = normalizeUrlForDedup(payload.url);

    // 重复内容检测：对比已入库材料的 sourceUrl 与标题指纹
    const duplicateItem = !payload.forceSaveDuplicate
      ? state.items.find((item) => {
          if (item.sourceUrl && normalizeUrlForDedup(item.sourceUrl) === normUrl) {
            return true;
          }
          if (
            item.title.trim().toLowerCase() === payload.title.trim().toLowerCase() &&
            payload.mode === 'page'
          ) {
            return true;
          }
          return false;
        })
      : undefined;

    if (duplicateItem) {
      const skipRecord: ExtensionCaptureRecord = {
        id: makeId('extcap'),
        itemId: duplicateItem.id,
        mode: payload.mode,
        isAuto: Boolean(payload.isAuto),
        title: payload.title,
        url: payload.url,
        domain: payload.domain,
        excerpt: payload.excerpt,
        note: payload.note,
        contextIds: targetClusterIds,
        status: 'dedup_skipped',
        matchedDuplicateItemId: duplicateItem.id,
        matchedDuplicateTitle: duplicateItem.title,
        createdAt: now,
      };
      commit({
        ...state,
        extensionGateway: {
          ...ext,
          lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
          lastUncategorized: ext.rememberLastContext
            ? payload.uncategorized
            : ext.lastUncategorized,
          recentCaptures: [
            skipRecord,
            ...ext.recentCaptures.filter(
              (r) =>
                !(
                  r.status === 'dedup_skipped' &&
                  normalizeUrlForDedup(r.url) === normUrl
                )
            ),
          ].slice(0, 18),
        },
      });
      return { status: 'dedup_skipped', record: skipRecord };
    }

    if (ext.connectionStatus === 'offline') {
      const queuedRecord: ExtensionCaptureRecord = {
        id: makeId('extcap'),
        mode: payload.mode,
        isAuto: Boolean(payload.isAuto),
        title: payload.title,
        url: payload.url,
        domain: payload.domain,
        excerpt: payload.excerpt,
        note: payload.note,
        contextIds: targetClusterIds,
        status: 'queued_offline',
        createdAt: now,
      };
      commit({
        ...state,
        extensionGateway: {
          ...ext,
          lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
          lastUncategorized: ext.rememberLastContext
            ? payload.uncategorized
            : ext.lastUncategorized,
          recentCaptures: [queuedRecord, ...ext.recentCaptures].slice(0, 18),
        },
      });
      return { status: 'queued_offline', record: queuedRecord };
    }

    const itemId = makeId('item');
    const firstCluster = targetClusterIds[0]
      ? state.clusters.find((c) => c.id === targetClusterIds[0])
      : undefined;
    const modeLabel =
      payload.mode === 'selection'
        ? '网页划词'
        : payload.mode === 'link'
        ? '网页链接'
        : payload.isAuto
        ? '自动捕获'
        : '整页快照';

    const cleanSummary = (
      payload.excerpt ||
      payload.note ||
      payload.content ||
      `保存自 ${payload.domain}`
    )
      .trim()
      .slice(0, 120);

    const fullContent = [
      `来源地址：${payload.url}`,
      `采集模式：${modeLabel}${payload.isAuto ? '（Auto Mode 规则触发）' : ''}`,
      payload.excerpt ? `划选核心摘录：\n「${payload.excerpt.trim()}」` : '',
      payload.note?.trim() ? `附言备忘：${payload.note.trim()}` : '',
      payload.mode === 'page' ? `正文摘要：\n${payload.content.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const newItem: Item = {
      id: itemId,
      title:
        payload.mode === 'selection' && payload.excerpt
          ? `${payload.title.slice(0, 28)} · 摘录`
          : payload.title,
      category: 'raw',
      kind: payload.mode === 'link' ? 'file' : 'document',
      domain: firstCluster?.name ?? payload.domain,
      axis: '信息',
      sourceName: `Chrome 拓展 · ${payload.domain}`,
      sourceType: modeLabel,
      sourceUrl: payload.url,
      summary: cleanSummary,
      content: fullContent,
      tags: payload.isAuto
        ? ['Auto Mode', '草稿上下文']
        : ['浏览器捕获', modeLabel, '草稿上下文'],
      clusterIds: targetClusterIds,
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      isDraft: true,
    };

    const nextClusters =
      targetClusterIds.length > 0
        ? state.clusters.map((c) =>
            targetClusterIds.includes(c.id)
              ? {
                  ...c,
                  itemIds: [itemId, ...c.itemIds],
                  selectedSourceIds: [itemId, ...c.selectedSourceIds],
                  needsRecompute: true,
                  lastTouchedAt: now,
                }
              : c
          )
        : state.clusters;

    const captureRecord: ExtensionCaptureRecord = {
      id: makeId('extcap'),
      itemId,
      mode: payload.mode,
      isAuto: Boolean(payload.isAuto),
      title: newItem.title,
      url: payload.url,
      domain: payload.domain,
      excerpt: payload.excerpt,
      note: payload.note,
      contextIds: targetClusterIds,
      status: 'draft',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: targetClusterIds[0],
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: payload.isAuto
        ? `Auto Mode 自动捕获网页「${newItem.title}」至 GSC 草稿队列`
        : `${actorName} 通过浏览器拓展捕获「${newItem.title}」（${modeLabel}）`,
      sourceIcon: newItem.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      events: [evt, ...state.events],
      extensionGateway: {
        ...ext,
        lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
        lastUncategorized: ext.rememberLastContext
          ? payload.uncategorized
          : ext.lastUncategorized,
        recentCaptures: [captureRecord, ...ext.recentCaptures].slice(0, 18),
      },
    });

    return { status: 'saved', record: captureRecord, item: newItem };
  },

  undoExtensionCapture(recordId: string) {
    const rec = state.extensionGateway.recentCaptures.find((r) => r.id === recordId);
    if (!rec) return;
    const itemId = rec.itemId;
    const nextRecent = state.extensionGateway.recentCaptures.filter(
      (r) => r.id !== recordId
    );

    if (!itemId || rec.status === 'dedup_skipped' || rec.status === 'queued_offline') {
      commit({
        ...state,
        extensionGateway: {
          ...state.extensionGateway,
          recentCaptures: nextRecent,
        },
      });
      return;
    }

    const nextItems = state.items.filter((i) => i.id !== itemId);
    const nextClusters = state.clusters.map((c) => ({
      ...c,
      itemIds: c.itemIds.filter((id) => id !== itemId),
      selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
    }));
    const nextEvents = state.events.filter((e) => e.itemId !== itemId);

    commit({
      ...state,
      items: nextItems,
      clusters: nextClusters,
      events: nextEvents,
      extensionGateway: {
        ...state.extensionGateway,
        recentCaptures: nextRecent,
      },
    });
  },

  // --------------------------------------------------------------------------
  // Integrations Gateway Actions (MCP / CLI / REST API / Webhooks / Connectors)
  // --------------------------------------------------------------------------
  toggleMcpServer(serverId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: state.integrationsGateway.mcpServers.map((s) =>
          s.id === serverId ? { ...s, enabled: !s.enabled } : s
        ),
      },
    });
  },

  updateMcpServer(serverId: string, patch: Partial<McpServerConfig>) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: state.integrationsGateway.mcpServers.map((s) =>
          s.id === serverId ? { ...s, ...patch } : s
        ),
      },
    });
  },

  toggleMcpTool(serverId: string, tool: McpToolName) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: state.integrationsGateway.mcpServers.map((s) => {
          if (s.id !== serverId) return s;
          const exists = s.allowedTools.includes(tool);
          const allowedTools = exists
            ? s.allowedTools.filter((t) => t !== tool)
            : [...s.allowedTools, tool];
          return { ...s, allowedTools };
        }),
      },
    });
  },

  addMcpServer(payload: {
    name: string;
    clientTarget: McpServerConfig['clientTarget'];
    transport: McpServerConfig['transport'];
    endpoint: string;
  }) {
    const newServer: McpServerConfig = {
      id: makeId('mcp'),
      name: payload.name.trim() || '自定义 MCP 端点',
      clientTarget: payload.clientTarget,
      transport: payload.transport,
      endpoint:
        payload.endpoint.trim() ||
        (payload.transport === 'stdio'
          ? 'npx -y @gsc/mcp-server --workspace default'
          : 'http://127.0.0.1:3840/mcp'),
      enabled: true,
      readOnlyMode: true,
      allowedTools: ['search_context', 'read_cluster', 'submit_proposal'],
      scopedClusterIds: [],
    };
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: [newServer, ...state.integrationsGateway.mcpServers],
      },
    });
  },

  removeMcpServer(serverId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: state.integrationsGateway.mcpServers.filter((s) => s.id !== serverId),
      },
    });
  },

  pingMcpServer(serverId: string): number {
    const latency = 11 + Math.floor(Math.random() * 19);
    const now = nowIsoString();
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: state.integrationsGateway.mcpServers.map((s) =>
          s.id === serverId
            ? { ...s, enabled: true, lastPingAt: now, pingLatencyMs: latency }
            : s
        ),
      },
    });
    return latency;
  },

  updateCliConfig(patch: Partial<CliGatewayConfig>) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        cli: {
          ...state.integrationsGateway.cli,
          ...patch,
        },
      },
    });
  },

  recordCliCommand(command: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        cli: {
          ...state.integrationsGateway.cli,
          lastRunCommand: command,
          lastRunAt: nowIsoString(),
        },
      },
    });
  },

  updateRestBaseUrl(url: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        restBaseUrl: url.trim() || 'https://api.gsc.local/v1',
      },
    });
  },

  createApiToken(name: string, scopes: ApiScope[]): { record: ApiTokenRecord; rawSecret: string } {
    const randHex = () => Math.random().toString(16).slice(2, 6);
    const prefix = randHex();
    const suffix = randHex();
    const rawSecret = `gsc_live_${prefix}${randHex()}${randHex()}${suffix}`;
    const record: ApiTokenRecord = {
      id: makeId('tok'),
      name: name.trim() || '未命名接入令牌',
      maskedToken: `gsc_live_${prefix}••••••••${suffix}`,
      scopes: scopes.length > 0 ? scopes : ['read'],
      enabled: true,
      createdAt: nowIsoString(),
    };
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        apiTokens: [record, ...state.integrationsGateway.apiTokens],
      },
    });
    return { record, rawSecret };
  },

  toggleApiToken(tokenId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        apiTokens: state.integrationsGateway.apiTokens.map((t) =>
          t.id === tokenId ? { ...t, enabled: !t.enabled } : t
        ),
      },
    });
  },

  revokeApiToken(tokenId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        apiTokens: state.integrationsGateway.apiTokens.filter((t) => t.id !== tokenId),
      },
    });
  },

  addWebhookEndpoint(name: string, url: string, events: WebhookEventType[]) {
    const newHook: WebhookEndpointRecord = {
      id: makeId('wh'),
      name: name.trim() || '自定义 Webhook',
      url: url.trim(),
      events: events.length > 0 ? events : ['proposal.accepted'],
      enabled: true,
    };
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        webhooks: [newHook, ...state.integrationsGateway.webhooks],
      },
    });
  },

  toggleWebhookEndpoint(webhookId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        webhooks: state.integrationsGateway.webhooks.map((w) =>
          w.id === webhookId ? { ...w, enabled: !w.enabled } : w
        ),
      },
    });
  },

  removeWebhookEndpoint(webhookId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        webhooks: state.integrationsGateway.webhooks.filter((w) => w.id !== webhookId),
      },
    });
  },

  testWebhookEndpoint(webhookId: string) {
    const now = nowIsoString();
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        webhooks: state.integrationsGateway.webhooks.map((w) =>
          w.id === webhookId
            ? { ...w, lastTriggeredAt: now, lastStatusCode: 200 }
            : w
        ),
      },
    });
  },

  toggleConnectorInterface(connectorId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        connectors: state.integrationsGateway.connectors.map((c) => {
          if (c.id !== connectorId) return c;
          const nextEnabled = !c.enabled;
          return {
            ...c,
            enabled: nextEnabled,
            status: nextEnabled ? 'connected' : 'paused',
            lastSyncedAt: nextEnabled ? nowIsoString() : c.lastSyncedAt,
          };
        }),
      },
    });
  },

  pingConnectorInterface(connectorId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        connectors: state.integrationsGateway.connectors.map((c) =>
          c.id === connectorId
            ? { ...c, enabled: true, status: 'connected', lastSyncedAt: nowIsoString() }
            : c
        ),
      },
    });
  },

  regenerateCliPairingCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const part = (n: number) =>
      Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    const code = `${part(3)}-${part(3)}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        pairingSession: {
          ...state.integrationsGateway.pairingSession,
          code,
          status: 'awaiting',
          expiresAt,
        },
      },
    });
    return code;
  },

  async triggerCliHandshake(mode: 'simulate' | 'local_probe' = 'simulate'): Promise<{
    ok: boolean;
    daemonReachable: boolean;
  }> {
    let daemonReachable = mode === 'simulate';
    if (mode === 'local_probe') {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 900);
        const res = await fetch('http://127.0.0.1:3840/health', {
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        daemonReachable = res.ok;
      } catch {
        daemonReachable = false;
      }
      if (!daemonReachable) {
        commit({
          ...state,
          integrationsGateway: {
            ...state.integrationsGateway,
            pairingSession: {
              ...state.integrationsGateway.pairingSession,
              daemonReachable: false,
            },
          },
        });
        return { ok: false, daemonReachable: false };
      }
    }

    const now = nowIsoString();
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        cli: {
          ...state.integrationsGateway.cli,
          installed: true,
          lastRunCommand: `gsc link ${state.integrationsGateway.pairingSession.code}`,
          lastRunAt: now,
        },
        pairingSession: {
          ...state.integrationsGateway.pairingSession,
          status: 'paired',
          pairedAt: now,
          daemonReachable: true,
        },
        detectedClients: state.integrationsGateway.detectedClients.map((client) => ({
          ...client,
          lastCheckedAt: now,
        })),
      },
    });
    return { ok: true, daemonReachable: true };
  },

  disconnectCliDevice() {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        pairingSession: {
          ...state.integrationsGateway.pairingSession,
          status: 'awaiting',
          daemonReachable: false,
        },
      },
    });
  },

  oneClickInstallLocalClient(clientId: string) {
    const now = nowIsoString();
    const targetClient = state.integrationsGateway.detectedClients.find(
      (c) => c.id === clientId
    );
    if (!targetClient) return;

    let nextMcpServers = [...state.integrationsGateway.mcpServers];
    let linkedServerId = targetClient.linkedServerId;

    if (targetClient.target !== 'obsidian') {
      const existing =
        (linkedServerId && nextMcpServers.find((s) => s.id === linkedServerId)) ||
        nextMcpServers.find((s) => s.clientTarget === targetClient.target);

      if (existing) {
        linkedServerId = existing.id;
        nextMcpServers = nextMcpServers.map((s) =>
          s.id === existing.id
            ? {
                ...s,
                enabled: true,
                lastPingAt: now,
                pingLatencyMs: s.pingLatencyMs ?? 15,
              }
            : s
        );
      } else {
        const createdId = makeId('mcp');
        linkedServerId = createdId;
        const createdServer: McpServerConfig = {
          id: createdId,
          name: `${targetClient.name} Local Bridge`,
          clientTarget: targetClient.target,
          transport: targetClient.target === 'cursor' ? 'streamable_http' : 'stdio',
          endpoint:
            targetClient.target === 'cursor'
              ? 'http://127.0.0.1:3840/mcp'
              : 'npx -y @gsc/mcp-server --workspace default',
          enabled: true,
          readOnlyMode: true,
          allowedTools: ['search_context', 'read_cluster', 'submit_proposal'],
          scopedClusterIds: state.integrationsGateway.agentRuleConfig.scopedClusterIds,
          lastPingAt: now,
          pingLatencyMs: 14,
        };
        nextMcpServers = [createdServer, ...nextMcpServers];
      }
    }

    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        mcpServers: nextMcpServers,
        detectedClients: state.integrationsGateway.detectedClients.map((c) =>
          c.id === clientId
            ? { ...c, installed: true, linkedServerId, lastCheckedAt: now }
            : c
        ),
        connectors:
          targetClient.target === 'obsidian'
            ? state.integrationsGateway.connectors.map((conn) =>
                conn.id === 'conn_obsidian'
                  ? { ...conn, enabled: true, status: 'connected', lastSyncedAt: now }
                  : conn
              )
            : state.integrationsGateway.connectors,
      },
    });
  },

  toggleDetectedLocalClient(clientId: string) {
    const targetClient = state.integrationsGateway.detectedClients.find(
      (c) => c.id === clientId
    );
    if (!targetClient) return;
    if (!targetClient.installed) {
      gscActions.oneClickInstallLocalClient(clientId);
      return;
    }

    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        detectedClients: state.integrationsGateway.detectedClients.map((c) =>
          c.id === clientId ? { ...c, installed: false } : c
        ),
        mcpServers: targetClient.linkedServerId
          ? state.integrationsGateway.mcpServers.map((s) =>
              s.id === targetClient.linkedServerId ? { ...s, enabled: false } : s
            )
          : state.integrationsGateway.mcpServers,
      },
    });
  },

  addScopeMapping(localPath: string, clusterId: string) {
    const cleanPath = localPath.trim();
    if (!cleanPath || !clusterId) return;
    const mapping: CliScopeMapping = {
      id: makeId('map'),
      localPath: cleanPath,
      clusterId,
      enabled: true,
    };
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        scopeMappings: [mapping, ...state.integrationsGateway.scopeMappings],
      },
    });
  },

  toggleScopeMapping(mappingId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        scopeMappings: state.integrationsGateway.scopeMappings.map((m) =>
          m.id === mappingId ? { ...m, enabled: !m.enabled } : m
        ),
      },
    });
  },

  removeScopeMapping(mappingId: string) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        scopeMappings: state.integrationsGateway.scopeMappings.filter(
          (m) => m.id !== mappingId
        ),
      },
    });
  },

  updateAgentRuleConfig(patch: Partial<AgentRuleConfig>) {
    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        agentRuleConfig: {
          ...state.integrationsGateway.agentRuleConfig,
          ...patch,
        },
      },
    });
  },

  runFirstFlightCheck(
    surface: FirstFlightReceipt['surface'],
    customQuery?: string
  ): FirstFlightReceipt {
    const scopedIds = state.integrationsGateway.agentRuleConfig.scopedClusterIds;
    const activeClusters =
      scopedIds.length > 0
        ? state.clusters.filter((c) => scopedIds.includes(c.id))
        : state.clusters;

    const cleanQuery =
      customQuery?.trim() ||
      (activeClusters[0] ? `${activeClusters[0].name} 核心决策与资料` : '最近工作脉络');

    const queryTerms = cleanQuery
      .toLowerCase()
      .split(/[\s,，、/]+/)
      .filter((t) => t.length >= 2);

    const candidateItems = state.items.filter((item) => {
      if (scopedIds.length === 0) return true;
      return activeClusters.some(
        (c) => c.selectedSourceIds.includes(item.id) || c.itemIds.includes(item.id)
      );
    });

    const scored = candidateItems
      .map((item) => {
        const hay = `${item.title} ${item.content}`.toLowerCase();
        const hits = queryTerms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
        return { item, hits };
      })
      .sort((a, b) => b.hits - a.hits);

    const matchedItems = scored.slice(0, 3).map((s) => s.item);
    const matchedClusterIds = activeClusters
      .filter((c) =>
        matchedItems.some(
          (it) => c.itemIds.includes(it.id) || c.selectedSourceIds.includes(it.id)
        )
      )
      .map((c) => c.id);

    const receipt: FirstFlightReceipt = {
      id: makeId('ff'),
      surface,
      query: cleanQuery,
      matchedClusterIds:
        matchedClusterIds.length > 0
          ? matchedClusterIds
          : activeClusters.slice(0, 1).map((c) => c.id),
      matchedItemTitles:
        matchedItems.length > 0
          ? matchedItems.map((it) => it.title)
          : state.items.slice(0, 2).map((it) => it.title),
      latencyMs: 12 + Math.floor(Math.random() * 14),
      verifiedAt: nowIsoString(),
    };

    commit({
      ...state,
      integrationsGateway: {
        ...state.integrationsGateway,
        firstFlightReceipts: [
          receipt,
          ...state.integrationsGateway.firstFlightReceipts,
        ].slice(0, 8),
      },
    });
    return receipt;
  },

  addAutomationFromCatalog(preset: AutomationCatalogPreset): AutomationRule {
    const existing = state.automations.find(
      (a) => a.templateId && a.templateId === preset.templateId
    );
    if (existing) {
      commit({
        ...state,
        automations: state.automations.map((a) =>
          a.id === existing.id ? { ...a, enabled: true } : a
        ),
      });
      return { ...existing, enabled: true };
    }
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const created: AutomationRule = {
      id: makeId('auto'),
      templateId: preset.templateId,
      name: preset.name,
      description: preset.description,
      category: preset.category,
      icon: preset.icon,
      accentColor: preset.accentColor,
      triggerType: preset.triggerType,
      scheduleLabel: preset.scheduleLabel,
      promptInstruction: preset.promptInstruction,
      targetClusterId: preset.defaultClusterId ?? state.clusters[0]?.id,
      proposalKind: preset.proposalKind,
      enabled: true,
      runCount: 0,
      createdAt: now,
    };
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: created.targetClusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 启用了自动化任务「${created.name}」（${created.scheduleLabel}）`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({
      ...state,
      automations: [created, ...state.automations],
      events: [evt, ...state.events],
    });
    return created;
  },

  createCustomAutomation(payload: {
    name: string;
    description: string;
    category: AutomationCategory;
    icon: AutomationIconKey;
    accentColor: AutomationAccentColor;
    triggerType: AutomationTriggerType;
    scheduleLabel: string;
    promptInstruction: string;
    targetClusterId?: string;
    proposalKind?: Proposal['type'];
    enabled?: boolean;
    templateId?: string;
  }): AutomationRule {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const isEnabled = payload.enabled ?? true;
    const created: AutomationRule = {
      id: makeId('auto'),
      templateId: payload.templateId,
      name: payload.name.trim() || '未命名自动化任务',
      description:
        payload.description.trim() || '自定义触发的 GSC 常驻代理流水线任务。',
      category: payload.category,
      icon: payload.icon,
      accentColor: payload.accentColor,
      triggerType: payload.triggerType,
      scheduleLabel: payload.scheduleLabel.trim() || '每天 09:00',
      promptInstruction: payload.promptInstruction.trim(),
      targetClusterId: payload.targetClusterId || undefined,
      proposalKind: payload.proposalKind ?? 'tag',
      enabled: isEnabled,
      runCount: 0,
      createdAt: now,
    };
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: created.targetClusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 创建${isEnabled ? '并启用' : ''}了自动化「${created.name}」`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({
      ...state,
      automations: [created, ...state.automations],
      events: [evt, ...state.events],
    });
    return created;
  },

  toggleAutomation(automationId: string) {
    commit({
      ...state,
      automations: state.automations.map((a) =>
        a.id === automationId ? { ...a, enabled: !a.enabled } : a
      ),
    });
  },

  updateAutomation(
    automationId: string,
    patch: Partial<
      Pick<
        AutomationRule,
        | 'name'
        | 'description'
        | 'triggerType'
        | 'scheduleLabel'
        | 'promptInstruction'
        | 'targetClusterId'
        | 'proposalKind'
        | 'enabled'
      >
    >
  ) {
    commit({
      ...state,
      automations: state.automations.map((a) =>
        a.id === automationId ? { ...a, ...patch } : a
      ),
    });
  },

  deleteAutomation(automationId: string) {
    commit({
      ...state,
      automations: state.automations.filter((a) => a.id !== automationId),
      automationRuns: state.automationRuns.filter(
        (r) => r.automationId !== automationId
      ),
    });
  },

  runAutomationNow(automationId: string): {
    log: AutomationRunLog;
    proposal: Proposal;
  } | null {
    const rule = state.automations.find((a) => a.id === automationId);
    if (!rule) return null;

    const now = nowIsoString();
    const targetCluster =
      state.clusters.find((c) => c.id === rule.targetClusterId) ??
      state.clusters[0];
    const clusterName = targetCluster?.name ?? '全局工作台';
    const clusterItems = targetCluster
      ? state.items.filter((i) => i.clusterIds.includes(targetCluster.id))
      : state.items;
    const sampleItem = clusterItems[0] ?? state.items[0];
    const sampleSecondary = clusterItems[1] ?? state.items[1];
    const ungroupedDraft =
      state.items.find((i) => i.clusterIds.length === 0) ?? sampleItem;

    const proposalId = makeId('prop');
    const resolvedKind =
      rule.proposalKind ??
      (rule.templateId === 'tpl_portrait_scout' ||
      rule.name.includes('画像') ||
      rule.name.includes('Personal Model')
        ? 'portrait'
        : 'tag');

    let proposal: Proposal;
    if (resolvedKind === 'portrait') {
      proposal = {
        id: proposalId,
        type: 'portrait',
        typeLabel: '画像演化',
        title: `自动化「${rule.name}」发现新偏好边界`,
        reason: `基于近期${sampleItem ? `《${sampleItem.title}》等` : ''}多份上下文交叉比对：你在关键架构决策中稳定倾向「先验证反例边界、再沉淀规则」的协作方式。`,
        impactScope: `Personal Model · 待确认候选理解`,
        targetClusterId: targetCluster?.id,
        proposedValue: '重大技术与产品决策前强制保留至少 1 份对立假设对照证据',
        proposedPortrait: {
          clusterLabel: clusterName,
          title: '对立假设前置对照原则',
          assertion: '重大技术与产品决策前强制保留至少 1 份对立假设对照证据',
          whyUnderstood: `由自动化任务「${rule.name}」于巡检中从近期对话与证据链提取。`,
          kind: 'rule',
          topicCategory: 'preferences',
          origin: 'inferred',
          axis: '立场',
          evidenceItemId: sampleItem?.id,
        },
        status: 'pending',
        createdAt: now,
      };
    } else if (resolvedKind === 'definition' && targetCluster) {
      proposal = {
        id: proposalId,
        type: 'definition',
        typeLabel: '边界校准',
        title: `「${rule.name}」建议校准「${clusterName}」定义与风险提示`,
        reason: `自动化已核对「${clusterName}」近 ${clusterItems.length} 份核心材料${sampleItem ? `（含《${sampleItem.title}》` : ''}${sampleSecondary ? `与《${sampleSecondary.title}》` : ''}${sampleItem ? '）' : ''}，依据规则「${rule.promptInstruction.slice(0, 40)}…」提议显式标注适用边界。`,
        impactScope: `校准「${clusterName}」一句核心定义（支持 10 秒内撤回）`,
        targetClusterId: targetCluster.id,
        proposedValue: `${targetCluster.definition.replace(/。$/, '')}（已由「${rule.name}」标注反例与适用边界）。`,
        status: 'pending',
        createdAt: now,
      };
    } else if (resolvedKind === 'group' && targetCluster && ungroupedDraft) {
      proposal = {
        id: proposalId,
        type: 'group',
        typeLabel: '自动归类',
        title: `「${rule.name}」建议将《${ungroupedDraft.title}》归入「${clusterName}」`,
        reason: `检测到材料语义与「${clusterName}」当前核心问题高度匹配，按防静默写入护栏先提交归类提案供你确认。`,
        impactScope: `关联材料至「${clusterName}」上下文范围`,
        targetClusterId: targetCluster.id,
        targetItemId: ungroupedDraft.id,
        proposedValue: clusterName,
        status: 'pending',
        createdAt: now,
      };
    } else {
      proposal = {
        id: proposalId,
        type: 'tag',
        typeLabel: '自动化简报',
        title: `「${rule.name}」产出：为「${clusterName}」追加巡检标签与结论`,
        reason: `自动化已检索「${clusterName}」当前 ${
          clusterItems.length
        } 份材料${
          sampleItem ? `（重点核对《${sampleItem.title}》` : ''
        }${
          sampleSecondary ? ` 与《${sampleSecondary.title}》` : ''
        }${sampleItem ? '）' : ''}，按指令「${rule.promptInstruction.slice(
          0,
          42
        )}…」提炼出待人工裁决更新。`,
        impactScope: `${clusterName} · ${
          sampleItem ? `关联材料《${sampleItem.title}》` : '标签与摘要边界'
        }`,
        targetClusterId: targetCluster?.id,
        targetItemId: sampleItem?.id,
        proposedValue: '自动化已核验',
        status: 'pending',
        createdAt: now,
      };
    }

    const durationMs = 1180 + Math.floor(Math.random() * 940);
    const log: AutomationRunLog = {
      id: makeId('run'),
      automationId: rule.id,
      automationName: rule.name,
      status: 'completed',
      triggerMode: 'manual',
      startedAt: now,
      completedAt: now,
      durationMs,
      summary: `扫描「${clusterName}」${clusterItems.length} 份材料完成，生成 1 条待裁决提案并写入总览队列。`,
      generatedProposalId: proposal.id,
      generatedProposalTitle: proposal.title,
      targetClusterId: targetCluster?.id,
      steps: [
        `锁定范围：「${clusterName}」（${clusterItems.length} 份已入库材料）`,
        sampleItem
          ? `提取高关联证据：《${sampleItem.title}》`
          : '检索最新工作台上下文切片',
        `遵循 GSC 防静默篡改原则：构造待裁决提案「${proposal.title}」`,
      ],
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: targetCluster?.id,
      itemId: sampleItem?.id,
      actorId: 'actor_tau',
      actorName: state.settings.companionName || 'Tau',
      narrative: `自动化「${rule.name}」执行完毕，向「${clusterName}」提交待裁决提案`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      automations: state.automations.map((a) =>
        a.id === rule.id
          ? { ...a, runCount: a.runCount + 1, lastRunAt: now }
          : a
      ),
      automationRuns: [log, ...state.automationRuns],
      proposals: [proposal, ...state.proposals],
      events: [evt, ...state.events],
    });

    return { log, proposal };
  },
};
