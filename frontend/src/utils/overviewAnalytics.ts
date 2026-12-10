import { pickLang } from '../i18n/locale';
import type { GscState } from '../store/store';
import type { AppLanguage, AxisType, ChatMentionRef, Cluster, Item, Proposal, SyncSource } from '../types/gsc';
import { DEMO_BASE_NOW_MS } from './time';

export type MaterialTrackFilter = 'all' | 'cloud_visual' | 'canonical_doc' | 'standard_raw';

export interface AxisDistributionRow {
  axis: AxisType;
  label: string;
  description: string;
  count: number;
  pct: number;
}

export interface TrackDistributionRow {
  id: Exclude<MaterialTrackFilter, 'all'> | 'structured_object';
  label: string;
  filterKey?: MaterialTrackFilter;
  count: number;
  pct: number;
}

export interface ClusterReadinessRow {
  cluster: Cluster;
  answeredCount: number;
  totalQuestions: number;
  itemCount: number;
  readinessPct: number;
  unansweredCount: number;
}

export type SignalAction =
  | { kind: 'open_cluster'; clusterId: string }
  | { kind: 'sync_source'; sourceId: string }
  | { kind: 'confirm_all_drafts' }
  | { kind: 'focus_proposals' };

export interface BridgeSignal {
  id: string;
  text: string;
  actionLabel: string;
  action: SignalAction;
}

export interface OverviewAnalytics {
  activeItems: Item[];
  pendingProposals: Proposal[];
  draftItems: Item[];
  confirmedItemsCount: number;
  cloudVisualCount: number;
  canonicalDocCount: number;
  standardRawCount: number;
  structuredObjectCount: number;
  totalQuestions: number;
  answeredQuestions: number;
  connectedSyncCount: number;
  staleSyncSources: SyncSource[];
  latestSyncIso: string;
  sevenDayBars: Array<{ day: string; count: number; isToday: boolean }>;
  maxBarCount: number;
  sevenDayTotal: number;
  todayCount: number;
  axisRows: AxisDistributionRow[];
  trackRows: TrackDistributionRow[];
  clusterReadiness: ClusterReadinessRow[];
  bridgeSignals: BridgeSignal[];
}

function getAxisMeta(language: AppLanguage): Array<{ axis: AxisType; label: string; description: string }> {
  return [
    {
      axis: '信息',
      label: pickLang(language, { 'zh-CN': '事实信息', 'zh-TW': '事實資訊', 'en-US': 'Facts & Info' }),
      description: pickLang(language, {
        'zh-CN': '一手访谈、客观记录与视觉原件',
        'zh-TW': '一手訪談、客觀記錄與視覺原件',
        'en-US': 'Primary interviews, objective logs, and visual originals',
      }),
    },
    {
      axis: '轨迹',
      label: pickLang(language, { 'zh-CN': '演进轨迹', 'zh-TW': '演進軌跡', 'en-US': 'Trajectory' }),
      description: pickLang(language, {
        'zh-CN': '过程变更、实验复盘与排期脉络',
        'zh-TW': '過程變更、實驗復盤與排期脈絡',
        'en-US': 'Iteration logs, experiment retros, and timeline context',
      }),
    },
    {
      axis: '方向',
      label: pickLang(language, { 'zh-CN': '方向规划', 'zh-TW': '方向規劃', 'en-US': 'Direction' }),
      description: pickLang(language, {
        'zh-CN': '目标假设、路线选择与迭代边界',
        'zh-TW': '目標假設、路線選擇與迭代邊界',
        'en-US': 'Target hypotheses, roadmap choices, and iteration scope',
      }),
    },
    {
      axis: '立场',
      label: pickLang(language, { 'zh-CN': '观点立场', 'zh-TW': '觀點立場', 'en-US': 'Stance' }),
      description: pickLang(language, {
        'zh-CN': '已拍板原则、取舍红线与分歧结论',
        'zh-TW': '已拍板原則、取捨紅線與分歧結論',
        'en-US': 'Decided principles, non-negotiables, and divergence verdicts',
      }),
    },
  ];
}

export function computeOverviewAnalytics(
  state: GscState,
  language: AppLanguage = state.settings.language ?? 'zh-CN'
): OverviewAnalytics {
  const axisMeta = getAxisMeta(language);
  const activeItems = state.items.filter(
    (i) => i.storageMode !== 'ephemeral_pending_purge'
  );
  const pendingProposals = state.proposals.filter((p) => p.status === 'pending');
  const draftItems = activeItems.filter((i) => Boolean(i.isDraft));
  const confirmedItemsCount = activeItems.filter((i) => !i.isDraft).length;

  const cloudVisualCount = activeItems.filter(
    (i) => i.storageMode === 'cloud_visual' || Boolean(i.cloudAsset)
  ).length;
  const canonicalDocCount = activeItems.filter(
    (i) => i.storageMode === 'canonical_doc'
  ).length;
  const standardRawCount = activeItems.filter(
    (i) =>
      i.category === 'raw' &&
      i.storageMode !== 'cloud_visual' &&
      !i.cloudAsset
  ).length;
  const structuredObjectCount = activeItems.filter(
    (i) => i.category === 'object' && i.storageMode !== 'canonical_doc'
  ).length;

  const totalQuestions = state.clusters.reduce((acc, c) => acc + c.questions.length, 0);
  const answeredQuestions = state.clusters.reduce(
    (acc, c) => acc + c.questions.filter((q) => q.supportingItemIds.length > 0).length,
    0
  );

  const connectedSyncCount = state.syncSources.filter((s) => s.status === 'connected').length;
  const staleSyncSources = state.syncSources.filter((s) => s.status === 'stale');
  const latestSyncIso =
    state.syncSources.length > 0
      ? [...state.syncSources].sort((a, b) =>
          b.lastSyncedAt.localeCompare(a.lastSyncedAt)
        )[0].lastSyncedAt
      : '';

  // 7-day timeline bars
  const dayMs = 86400000;
  const baseDayStart = new Date(DEMO_BASE_NOW_MS);
  baseDayStart.setUTCHours(0, 0, 0, 0);
  const todayStartMs = baseDayStart.getTime();
  const baselineHistory = state.events.length > 0 ? [3, 5, 4, 6, 5, 7, 0] : [0, 0, 0, 0, 0, 0, 0];

  const sevenDayBars = Array.from({ length: 7 }, (_, idx) => {
    const offsetDays = 6 - idx;
    const winStart = todayStartMs - offsetDays * dayMs;
    const winEnd = winStart + dayMs;
    const d = new Date(winStart);
    const todayLabel = pickLang(language, { 'zh-CN': '今天', 'zh-TW': '今天', 'en-US': 'Today' });
    const label =
      offsetDays === 0 ? todayLabel : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;

    const realHits = state.events.filter((e) => {
      const ts = new Date(e.createdAt).getTime();
      return ts >= winStart && ts < winEnd;
    }).length;

    return {
      day: label,
      count: baselineHistory[idx] + realHits,
      isToday: offsetDays === 0,
    };
  });

  const maxBarCount = Math.max(8, ...sevenDayBars.map((b) => b.count));
  const sevenDayTotal = sevenDayBars.reduce((acc, b) => acc + b.count, 0);
  const todayCount = sevenDayBars[sevenDayBars.length - 1]?.count ?? 0;

  // 4-dimension distribution
  const maxAxisCount = Math.max(
    1,
    ...axisMeta.map(
      (meta) => activeItems.filter((i) => (i.axis ?? '信息') === meta.axis).length
    )
  );
  const axisRows: AxisDistributionRow[] = axisMeta.map((meta) => {
    const count = activeItems.filter((i) => (i.axis ?? '信息') === meta.axis).length;
    return {
      axis: meta.axis,
      label: meta.label,
      description: meta.description,
      count,
      pct: activeItems.length === 0 ? 0 : Math.round((count / maxAxisCount) * 100),
    };
  });

  const totalAssetBase = Math.max(1, activeItems.length);
  const trackRows: TrackDistributionRow[] = [
    {
      id: 'standard_raw',
      label: pickLang(language, { 'zh-CN': '原始材料', 'zh-TW': '原始材料', 'en-US': 'Raw Sources' }),
      filterKey: 'standard_raw',
      count: standardRawCount,
      pct: activeItems.length === 0 ? 0 : Math.round((standardRawCount / totalAssetBase) * 100),
    },
    {
      id: 'cloud_visual',
      label: pickLang(language, { 'zh-CN': '云端视觉', 'zh-TW': '雲端視覺', 'en-US': 'Cloud Visuals' }),
      filterKey: 'cloud_visual',
      count: cloudVisualCount,
      pct: activeItems.length === 0 ? 0 : Math.round((cloudVisualCount / totalAssetBase) * 100),
    },
    {
      id: 'canonical_doc',
      label: pickLang(language, { 'zh-CN': '标准文档', 'zh-TW': '標準文件', 'en-US': 'Canonical Docs' }),
      filterKey: 'canonical_doc',
      count: canonicalDocCount,
      pct: activeItems.length === 0 ? 0 : Math.round((canonicalDocCount / totalAssetBase) * 100),
    },
    {
      id: 'structured_object',
      label: pickLang(language, { 'zh-CN': '结构结论', 'zh-TW': '結構結論', 'en-US': 'Objects' }),
      count: structuredObjectCount,
      pct:
        activeItems.length === 0
          ? 0
          : Math.round((structuredObjectCount / totalAssetBase) * 100),
    },
  ];

  // Cluster readiness sorted by unanswered gaps first, then touched time
  const clusterReadiness: ClusterReadinessRow[] = [...state.clusters]
    .map((cluster) => {
      const answeredCount = cluster.questions.filter(
        (q) => q.supportingItemIds.length > 0
      ).length;
      const totalQ = cluster.questions.length;
      const unansweredCount = Math.max(0, totalQ - answeredCount);
      const itemCount = cluster.itemIds.filter((id) =>
        activeItems.some((item) => item.id === id)
      ).length;
      return {
        cluster,
        answeredCount,
        totalQuestions: totalQ,
        itemCount,
        readinessPct: totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 100,
        unansweredCount,
      };
    })
    .sort((a, b) => b.unansweredCount - a.unansweredCount);

  // Deterministic actionable bridge signals
  const bridgeSignals: BridgeSignal[] = [];

  const gapCluster = clusterReadiness.find((r) => r.unansweredCount > 0);
  if (gapCluster) {
    bridgeSignals.push({
      id: `sig_gap_${gapCluster.cluster.id}`,
      text: pickLang(language, {
        'zh-CN': `「${gapCluster.cluster.name}」还有 ${gapCluster.unansweredCount} 个核心问题缺少实证依据`,
        'zh-TW': `「${gapCluster.cluster.name}」還有 ${gapCluster.unansweredCount} 個核心問題缺少實證依據`,
        'en-US': `"${gapCluster.cluster.name}" has ${gapCluster.unansweredCount} key questions needing evidence`,
      }),
      actionLabel: pickLang(language, { 'zh-CN': '去补齐', 'zh-TW': '去補齊', 'en-US': 'Fill gaps' }),
      action: { kind: 'open_cluster', clusterId: gapCluster.cluster.id },
    });
  }

  if (staleSyncSources.length > 0) {
    const firstStale = staleSyncSources[0];
    bridgeSignals.push({
      id: `sig_sync_${firstStale.id}`,
      text: pickLang(language, {
        'zh-CN': `「${firstStale.name}」有待刷新变更`,
        'zh-TW': `「${firstStale.name}」有待重新整理變更`,
        'en-US': `"${firstStale.name}" has pending sync changes`,
      }),
      actionLabel: pickLang(language, { 'zh-CN': '立即同步', 'zh-TW': '立即同步', 'en-US': 'Sync now' }),
      action: { kind: 'sync_source', sourceId: firstStale.id },
    });
  }

  if (draftItems.length > 0) {
    bridgeSignals.push({
      id: 'sig_drafts',
      text: pickLang(language, {
        'zh-CN': `${draftItems.length} 条随手记草稿等待转正`,
        'zh-TW': `${draftItems.length} 條隨手記草稿等待轉正`,
        'en-US': `${draftItems.length} quick drafts awaiting promotion`,
      }),
      actionLabel: pickLang(language, { 'zh-CN': '全部转正', 'zh-TW': '全部轉正', 'en-US': 'Promote all' }),
      action: { kind: 'confirm_all_drafts' },
    });
  } else if (pendingProposals.length > 0) {
    bridgeSignals.push({
      id: 'sig_proposals',
      text: pickLang(language, {
        'zh-CN': `${pendingProposals.length} 条提案等待你确认定稿`,
        'zh-TW': `${pendingProposals.length} 條提案等待你確認定稿`,
        'en-US': `${pendingProposals.length} pending proposals awaiting review`,
      }),
      actionLabel: pickLang(language, { 'zh-CN': '去拍板', 'zh-TW': '去拍板', 'en-US': 'Review' }),
      action: { kind: 'focus_proposals' },
    });
  }

  return {
    activeItems,
    pendingProposals,
    draftItems,
    confirmedItemsCount,
    cloudVisualCount,
    canonicalDocCount,
    standardRawCount,
    structuredObjectCount,
    totalQuestions,
    answeredQuestions,
    connectedSyncCount,
    staleSyncSources,
    latestSyncIso,
    sevenDayBars,
    maxBarCount,
    sevenDayTotal,
    todayCount,
    axisRows,
    trackRows,
    clusterReadiness,
    bridgeSignals: bridgeSignals.slice(0, 3),
  };
}

export interface InlineTauAnswer {
  query: string;
  mentions: ChatMentionRef[];
  headline: string;
  bullets: string[];
  matchedClusters: Cluster[];
  matchedItems: Item[];
  matchedProposals: Proposal[];
  unansweredHint?: string;
}

export function answerOverviewQueryInline(
  state: GscState,
  rawQuery: string,
  mentions: ChatMentionRef[],
  language: AppLanguage = state.settings.language ?? 'zh-CN'
): InlineTauAnswer {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();
  const activeItems = state.items.filter(
    (i) => i.storageMode !== 'ephemeral_pending_purge'
  );
  const pendingProposals = state.proposals.filter((p) => p.status === 'pending');

  const mentionedClusterIds = new Set(
    mentions
      .filter((m) => m.kind === 'cluster')
      .map((m) => m.id)
      .concat(
        mentions
          .map((m) => m.clusterId)
          .filter((id): id is string => Boolean(id))
      )
  );
  const mentionedItemIds = new Set(
    mentions
      .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
      .map((m) => m.id)
  );

  const tokens = qLower
    .split(/[\s,，。？！?!、/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scoreText = (hay: string) => {
    const lower = hay.toLowerCase();
    let score = 0;
    if (qLower && lower.includes(qLower)) score += 6;
    for (const tok of tokens) {
      if (lower.includes(tok)) score += 2;
    }
    return score;
  };

  const matchedClusters = state.clusters
    .map((c) => {
      let score = mentionedClusterIds.has(c.id) ? 10 : 0;
      score += scoreText(`${c.name} ${c.definition}`);
      return { c, score };
    })
    .filter((x) => x.score > 0 || (tokens.length === 0 && mentions.length === 0))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.c);

  const clusterScopeIds = new Set(matchedClusters.map((c) => c.id));

  const matchedItems = activeItems
    .map((item) => {
      let score = mentionedItemIds.has(item.id) ? 12 : 0;
      if (item.clusterIds.some((cid) => clusterScopeIds.has(cid))) score += 2;
      score += scoreText(
        `${item.title} ${item.summary} ${item.content} ${item.domain} ${item.tags.join(' ')}`
      );
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.item);

  const matchedProposals = pendingProposals
    .filter((p) => {
      if (p.targetClusterId && clusterScopeIds.has(p.targetClusterId)) return true;
      return scoreText(`${p.title} ${p.reason} ${p.proposedValue}`) > 0;
    })
    .slice(0, 2);

  const bullets: string[] = [];

  if (matchedClusters.length > 0 && (matchedItems.length > 0 || qLower.includes('项目') || qLower.includes('cluster') || mentions.some((m) => m.kind === 'cluster'))) {
    const primaryCluster = matchedClusters[0];
    const answered = primaryCluster.questions.filter((cq) => cq.supportingItemIds.length > 0);
    const missing = primaryCluster.questions.filter((cq) => cq.supportingItemIds.length === 0);
    bullets.push(
      pickLang(language, {
        'zh-CN': `Cluster「${primaryCluster.name}」边界：${primaryCluster.definition}`,
        'zh-TW': `Cluster「${primaryCluster.name}」邊界：${primaryCluster.definition}`,
        'en-US': `Cluster "${primaryCluster.name}" scope: ${primaryCluster.definition}`,
      })
    );
    if (answered.length > 0) {
      bullets.push(
        pickLang(language, {
          'zh-CN': `已确认依据（${answered.length}/${primaryCluster.questions.length}）：${answered[0].answerSummary || answered[0].prompt}`,
          'zh-TW': `已確認依據（${answered.length}/${primaryCluster.questions.length}）：${answered[0].answerSummary || answered[0].prompt}`,
          'en-US': `Grounded (${answered.length}/${primaryCluster.questions.length}): ${answered[0].answerSummary || answered[0].prompt}`,
        })
      );
    }
    if (missing.length > 0) {
      bullets.push(
        pickLang(language, {
          'zh-CN': `当前缺口：还有 ${missing.length} 个核心问题待补充实证（如「${missing[0].prompt}」）。`,
          'zh-TW': `目前缺口：還有 ${missing.length} 個核心問題待補充實證（如「${missing[0].prompt}」）。`,
          'en-US': `Open gaps: ${missing.length} key questions still need evidence (e.g. "${missing[0].prompt}").`,
        })
      );
    }
  }

  for (const item of matchedItems.slice(0, 3)) {
    const tag =
      item.storageMode === 'cloud_visual'
        ? pickLang(language, { 'zh-CN': '云端视觉原件', 'zh-TW': '雲端視覺原件', 'en-US': 'Cloud Visual' })
        : item.storageMode === 'canonical_doc'
        ? pickLang(language, { 'zh-CN': '标准文档', 'zh-TW': '標準文件', 'en-US': 'Canonical Doc' })
        : item.category === 'object'
        ? pickLang(language, { 'zh-CN': '结构化结论', 'zh-TW': '結構化結論', 'en-US': 'Structured Object' })
        : item.isDraft
        ? pickLang(language, { 'zh-CN': '草稿', 'zh-TW': '草稿', 'en-US': 'Draft' })
        : pickLang(language, { 'zh-CN': '原始材料', 'zh-TW': '原始材料', 'en-US': 'Raw Source' });
    bullets.push(`[${tag}] ${item.title}: ${item.summary}`);
  }

  if (matchedProposals.length > 0) {
    bullets.push(
      pickLang(language, {
        'zh-CN': `另有 ${matchedProposals.length} 条相关待确认提案（如「${matchedProposals[0].title}」），可直接点击下方按钮查看。`,
        'zh-TW': `另有 ${matchedProposals.length} 條相關待確認提案（如「${matchedProposals[0].title}」），可直接點擊下方按鈕查看。`,
        'en-US': `${matchedProposals.length} related proposals await your confirmation (e.g. "${matchedProposals[0].title}"). Click below to review.`,
      })
    );
  }

  const companionName = state.settings.companionName || 'Tau';
  const headline =
    bullets.length > 0
      ? pickLang(language, {
          'zh-CN': `${companionName} 已检索工作台内已确认材料与 Cluster 边界，整理出以下要点：`,
          'zh-TW': `${companionName} 已檢索工作台內已確認材料與 Cluster 邊界，整理出以下要點：`,
          'en-US': `${companionName} searched your confirmed workspace facts and Cluster boundaries:`,
        })
      : pickLang(language, {
          'zh-CN': `${companionName} 在当前已确认工作台里暂未检索到直接命中「${q || '当前提问'}」的实证记录。`,
          'zh-TW': `${companionName} 在目前已知工作台裡暫未檢索到直接命中「${q || '目前提問'}」的實證記錄。`,
          'en-US': `${companionName} found no directly matching confirmed records for "${q || 'your query'}".`,
        });

  return {
    query: q,
    mentions,
    headline,
    bullets,
    matchedClusters,
    matchedItems,
    matchedProposals,
    unansweredHint:
      bullets.length === 0
        ? pickLang(language, {
            'zh-CN': '你可以直接在上方「添加资料」补充相关文档，或进入完整对话页让我基于跨 Cluster 材料深度推演。',
            'zh-TW': '你可以直接在上方「新增資料」補充相關文件，或進入完整對話頁讓我基於跨 Cluster 材料深度推演。',
            'en-US': 'Upload relevant materials via "Add Material" above, or open a full chat for deeper cross-Cluster synthesis.',
          })
        : undefined,
  };
}
