import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  FileCheck2,
  FileEdit,
  FilePlus2,
  FolderGit2,
  FolderPlus,
  GitBranch,
  IdCard,
  Palette,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { OverviewAnalyticsDeck } from '../components/overview/OverviewAnalyticsDeck';
import { OverviewCommandDock } from '../components/overview/OverviewCommandDock';
import {
  OverviewInspectorDrawer,
  type OverviewInspectorTarget,
} from '../components/overview/OverviewInspectorDrawer';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { VerdictModal } from '../components/proposals/VerdictModal';
import {
  ActionButton,
  emitTactileToast,
  EmptyState,
  inertialScrollIntoView,
  MemberDots,
  PendingMarker,
  SegmentedControl,
} from '../components/ui/Primitives';
import { MaterialFormatLogo, resolveMaterialFormat } from '../components/ui/MaterialFormatLogo';
import { ClusterSymbol, TypeIcon } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AppLanguage, AxisType, ChatMentionRef, Cluster, Proposal } from '../types/gsc';
import {
  computeOverviewAnalytics,
  type MaterialTrackFilter,
} from '../utils/overviewAnalytics';
import { buildContextPassport } from '../utils/passport';
import { formatRelativeTime } from '../utils/time';
import { getAxisLabel } from '../components/ui/TypeIcon';

type ActionFocusTab = 'triage' | 'clusters' | 'materials' | 'events';
type ProposalFilterType = 'all' | Proposal['type'];

type ProposalSettlementPhase =
  | 'accepted'
  | 'rejected'
  | 'collapsing-accepted'
  | 'collapsing-rejected';

type DraftSettlementPhase =
  | 'confirmed'
  | 'discarded'
  | 'collapsing-confirmed'
  | 'collapsing-discarded';

const PROPOSAL_KIND_META: Record<
  Proposal['type'],
  {
    short: Record<AppLanguage, string>;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    toneClass: string;
  }
> = {
  pipeline_doc: {
    short: { 'zh-CN': '定稿', 'zh-TW': '定稿', 'en-US': 'Doc' },
    icon: FileCheck2,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
  definition: {
    short: { 'zh-CN': '定义', 'zh-TW': '定義', 'en-US': 'Def' },
    icon: FileEdit,
    toneClass: 'text-[var(--cf-orange)] bg-[var(--cf-orange-soft)] border-[var(--cf-orange)]/25',
  },
  group: {
    short: { 'zh-CN': '归组', 'zh-TW': '歸組', 'en-US': 'Group' },
    icon: FolderGit2,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  rename: {
    short: { 'zh-CN': '命名', 'zh-TW': '命名', 'en-US': 'Rename' },
    icon: Type,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
  tag: {
    short: { 'zh-CN': '标签', 'zh-TW': '標籤', 'en-US': 'Tag' },
    icon: Tag,
    toneClass: 'text-[var(--gsc-emerald)] bg-[var(--gsc-surface-muted)] border-[var(--gsc-emerald)]/30',
  },
  style: {
    short: { 'zh-CN': '风格', 'zh-TW': '風格', 'en-US': 'Style' },
    icon: Palette,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  portrait: {
    short: { 'zh-CN': '画像', 'zh-TW': '畫像', 'en-US': 'Model' },
    icon: IdCard,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  plan_patch: {
    short: { 'zh-CN': '计划', 'zh-TW': '計劃', 'en-US': 'Plan' },
    icon: GitBranch,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
};

export const OverviewPage: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const workspaceSectionRef = useRef<HTMLElement>(null);
  const proposalsSectionRef = useRef<HTMLDivElement>(null);
  const draftsSectionRef = useRef<HTMLDivElement>(null);
  const commandDockRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);

  const [inspectorTarget, setInspectorTarget] =
    useState<OverviewInspectorTarget>(null);
  const [focusTab, setFocusTab] = useState<ActionFocusTab>('triage');
  const [proposalFilter, setProposalFilter] = useState<ProposalFilterType>('all');
  const [trackFilter, setTrackFilter] = useState<MaterialTrackFilter>('all');
  const [axisFilter, setAxisFilter] = useState<AxisType | 'all'>('all');
  const [showAllProposals, setShowAllProposals] = useState(false);

  const [settledProposals, setSettledProposals] = useState<
    Record<string, ProposalSettlementPhase>
  >({});
  const [settledDrafts, setSettledDrafts] = useState<
    Record<string, DraftSettlementPhase>
  >({});

  const [inlineDraftText, setInlineDraftText] = useState('');
  const [copiedCloudUri, setCopiedCloudUri] = useState<string | null>(null);
  const [externalTauPrompt, setExternalTauPrompt] = useState<{
    text: string;
    mentions?: ChatMentionRef[];
    nonce: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const companionName = store.settings.companionName || 'Tau';

  const analytics = useMemo(
    () => computeOverviewAnalytics(store, language),
    [store, language]
  );

  const clusterById = useMemo(() => {
    const map = new Map<string, Cluster>();
    store.clusters.forEach((c) => map.set(c.id, c));
    return map;
  }, [store.clusters]);

  const handleCopySummary = () => {
    const compiled = buildContextPassport(store, { format: 'prompt' });
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(compiled.content);
    }
    setCopiedPassport(true);
    emitTactileToast(
      L({
        'zh-CN': '已复制工作台上下文摘要到剪贴板',
        'zh-TW': '已複製工作台上下文摘要到剪貼簿',
        'en-US': 'Workspace context summary copied to clipboard',
      }),
      'success'
    );
    window.setTimeout(() => setCopiedPassport(false), 2000);
  };

  const handleCopyUri = (uri: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(uri);
    }
    setCopiedCloudUri(uri);
    emitTactileToast(
      L({
        'zh-CN': '云端视觉地址已复制',
        'zh-TW': '雲端視覺位址已複製',
        'en-US': 'Cloud visual URI copied',
      }),
      'success'
    );
    window.setTimeout(() => setCopiedCloudUri(null), 1800);
  };

  // 两段式高权重裁决动画：定格确认 (260ms) -> 平滑收起 (360ms) -> 写入状态
  const handleWeightedAdjudicate = (
    proposal: Proposal,
    decision: 'accepted' | 'rejected'
  ) => {
    if (settledProposals[proposal.id]) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    const toastText =
      decision === 'accepted'
        ? L({
            'zh-CN': `已采纳「${proposal.title}」`,
            'zh-TW': `已採納「${proposal.title}」`,
            'en-US': `Accepted "${proposal.title}"`,
          })
        : L({
            'zh-CN': `已归档跳过「${proposal.title}」`,
            'zh-TW': `已歸檔跳過「${proposal.title}」`,
            'en-US': `Dismissed "${proposal.title}"`,
          });

    if (prefersReduced) {
      gscActions.adjudicateProposal(proposal.id, decision);
      emitTactileToast(toastText, decision === 'accepted' ? 'tau' : 'info');
      return;
    }

    setSettledProposals((prev) => ({ ...prev, [proposal.id]: decision }));

    const t1 = window.setTimeout(() => {
      setSettledProposals((prev) => ({
        ...prev,
        [proposal.id]:
          decision === 'accepted' ? 'collapsing-accepted' : 'collapsing-rejected',
      }));
    }, 260);

    const t2 = window.setTimeout(() => {
      gscActions.adjudicateProposal(proposal.id, decision);
      setSettledProposals((prev) => {
        const next = { ...prev };
        delete next[proposal.id];
        return next;
      });
      emitTactileToast(toastText, decision === 'accepted' ? 'tau' : 'info');
    }, 620);

    timersRef.current.push(t1, t2);
  };

  // 草稿转正 / 丢弃同样具备定格确认再平滑收起手感
  const handleWeightedDraftAction = (
    draftId: string,
    draftTitle: string,
    action: 'confirmed' | 'discarded'
  ) => {
    if (settledDrafts[draftId]) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    const toastConfirm = L({
      'zh-CN': `已将「${draftTitle}」转正入库`,
      'zh-TW': `已將「${draftTitle}」轉正入庫`,
      'en-US': `Promoted "${draftTitle}" to confirmed fact`,
    });
    const toastDiscard = L({
      'zh-CN': `已丢弃草稿「${draftTitle}」`,
      'zh-TW': `已丟棄草稿「${draftTitle}」`,
      'en-US': `Discarded draft "${draftTitle}"`,
    });

    if (prefersReduced) {
      if (action === 'confirmed') {
        gscActions.confirmDraftItem(draftId);
        emitTactileToast(toastConfirm, 'success');
      } else {
        gscActions.discardDraftItem(draftId);
        emitTactileToast(toastDiscard, 'info');
      }
      return;
    }

    setSettledDrafts((prev) => ({ ...prev, [draftId]: action }));

    const t1 = window.setTimeout(() => {
      setSettledDrafts((prev) => ({
        ...prev,
        [draftId]:
          action === 'confirmed' ? 'collapsing-confirmed' : 'collapsing-discarded',
      }));
    }, 220);

    const t2 = window.setTimeout(() => {
      if (action === 'confirmed') {
        gscActions.confirmDraftItem(draftId);
        emitTactileToast(toastConfirm, 'success');
      } else {
        gscActions.discardDraftItem(draftId);
        emitTactileToast(toastDiscard, 'info');
      }
      setSettledDrafts((prev) => {
        const next = { ...prev };
        delete next[draftId];
        return next;
      });
    }, 580);

    timersRef.current.push(t1, t2);
  };

  const handleFocusZone = (
    zone: 'proposals' | 'drafts' | 'projects' | 'materials'
  ) => {
    if (zone === 'projects') {
      setFocusTab('clusters');
    } else if (zone === 'materials') {
      setFocusTab('materials');
    } else {
      setFocusTab('triage');
    }

    window.requestAnimationFrame(() => {
      const targetEl =
        zone === 'proposals'
          ? proposalsSectionRef.current ?? workspaceSectionRef.current
          : zone === 'drafts'
          ? draftsSectionRef.current ?? workspaceSectionRef.current
          : workspaceSectionRef.current;
      inertialScrollIntoView(targetEl ?? null, 20);
    });
  };

  const handleAskTauAboutCluster = (cluster: Cluster) => {
    const mention: ChatMentionRef = {
      id: cluster.id,
      label: cluster.name,
      kind: 'cluster',
      clusterId: cluster.id,
    };
    setExternalTauPrompt({
      text: `帮我梳理 Cluster「${cluster.name}」的现状、关键依据与待补齐缺口`,
      mentions: [mention],
      nonce: Date.now(),
    });
    inertialScrollIntoView(commandDockRef.current, 20);
  };

  const handleEventClick = (clusterId?: string, itemId?: string) => {
    if (itemId && analytics.activeItems.some((i) => i.id === itemId)) {
      setInspectorTarget({ kind: 'item', itemId });
      return;
    }
    if (clusterId && store.clusters.some((c) => c.id === clusterId)) {
      setInspectorTarget({ kind: 'cluster', clusterId });
    }
  };

  const handleInlineDraftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inlineDraftText.trim();
    if (!clean) return;
    const res = gscActions.quickFeedDrop(clean);
    setInlineDraftText('');
    if (res) {
      emitTactileToast(
        L({
          'zh-CN': `已存入草稿「${res.item.title}」`,
          'zh-TW': `已存入草稿「${res.item.title}」`,
          'en-US': `Saved draft "${res.item.title}"`,
        }),
        'success'
      );
    }
  };

  const filteredProposals = useMemo(() => {
    if (proposalFilter === 'all') return analytics.pendingProposals;
    return analytics.pendingProposals.filter((p) => p.type === proposalFilter);
  }, [analytics.pendingProposals, proposalFilter]);

  const pendingToRender =
    !showAllProposals && filteredProposals.length > 5
      ? filteredProposals.slice(0, 5)
      : filteredProposals;

  const proposalTypeCounts = useMemo(() => {
    const counts: Record<Proposal['type'], number> = {
      pipeline_doc: 0,
      definition: 0,
      group: 0,
      rename: 0,
      tag: 0,
      style: 0,
      portrait: 0,
      plan_patch: 0,
    };
    analytics.pendingProposals.forEach((p) => {
      counts[p.type] = (counts[p.type] ?? 0) + 1;
    });
    return counts;
  }, [analytics.pendingProposals]);

  const filteredMaterials = useMemo(() => {
    return [...analytics.activeItems]
      .filter((item) => {
        if (axisFilter !== 'all' && (item.axis ?? '信息') !== axisFilter) {
          return false;
        }
        if (trackFilter === 'cloud_visual') {
          return item.storageMode === 'cloud_visual' || Boolean(item.cloudAsset);
        }
        if (trackFilter === 'canonical_doc') {
          return item.storageMode === 'canonical_doc';
        }
        if (trackFilter === 'standard_raw') {
          return (
            item.category === 'raw' &&
            item.storageMode !== 'cloud_visual' &&
            !item.cloudAsset
          );
        }
        return true;
      })
      .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt));
  }, [analytics.activeItems, axisFilter, trackFilter]);

  const displayedMaterials = filteredMaterials.slice(0, 18);
  const displayedEvents = store.events.slice(0, 20);

  const triageCount =
    analytics.pendingProposals.length + analytics.draftItems.length;

  const focusTabs: Array<{ id: ActionFocusTab; label: string; count?: number }> = [
    { id: 'triage', label: L({ 'zh-CN': '待处理', 'zh-TW': '待處理', 'en-US': 'Triage' }), count: triageCount },
    { id: 'clusters', label: 'Cluster', count: store.clusters.length },
    { id: 'materials', label: L({ 'zh-CN': '近期资料', 'zh-TW': '近期資料', 'en-US': 'Materials' }), count: analytics.activeItems.length },
    { id: 'events', label: L({ 'zh-CN': '动态', 'zh-TW': '動態', 'en-US': 'Activity' }), count: store.events.length },
  ];

  return (
    <div className="gsc-page-enter max-w-[1240px] space-y-6 pb-12">
      {/* 1. 顶部工作台标题 & 高频导出条 */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-balance">
            {L({
              'zh-CN': `${currentUser?.name ?? 'Ceaser'} 的工作台`,
              'zh-TW': `${currentUser?.name ?? 'Ceaser'} 的工作台`,
              'en-US': `${currentUser?.name ?? 'Ceaser'}'s Workspace`,
            })}
          </h1>
          <p className="text-[13.5px] text-[var(--gsc-ink-secondary)]">
            {L({ 'zh-CN': '今天有 ', 'zh-TW': '今天有 ', 'en-US': 'Today: ' })}
            <span className="font-semibold font-mono-tabular text-[var(--gsc-tau)]">
              {analytics.pendingProposals.length}
            </span>
            {L({
              'zh-CN': ` 条来自 ${companionName} 的建议等待你拍板，${store.clusters.length} 个 Cluster 推进中。`,
              'zh-TW': ` 條來自 ${companionName} 的建議等待你拍板，${store.clusters.length} 個 Cluster 推進中。`,
              'en-US': ` proposals from ${companionName} awaiting verdict across ${store.clusters.length} active Clusters.`,
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => gscActions.openAddMaterialModal()}
          >
            <FilePlus2
              className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
              strokeWidth={1.7}
            />
            <span>{L({ 'zh-CN': '添加资料', 'zh-TW': '新增資料', 'en-US': 'Add Material' })}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={handleCopySummary}
          >
            {copiedPassport ? (
              <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)] shrink-0" strokeWidth={1.8} />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            )}
            <span>
              {copiedPassport
                ? L({ 'zh-CN': '已复制上下文', 'zh-TW': '已複製上下文', 'en-US': 'Copied Context' })
                : L({ 'zh-CN': '复制上下文', 'zh-TW': '複製上下文', 'en-US': 'Copy Context' })}
            </span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setPassportOpen(true)}
          >
            <IdCard className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span>
              {L({
                'zh-CN': '带走 Context Passport',
                'zh-TW': '帶走 Context Passport',
                'en-US': 'Export Context Passport',
              })}
            </span>
          </ActionButton>
        </div>
      </section>

      {/* 2. 顶部合一指令栏 */}
      <div ref={commandDockRef}>
        <OverviewCommandDock
          externalTauPrompt={externalTauPrompt}
          onOpenCluster={(clusterId) =>
            setInspectorTarget({ kind: 'cluster', clusterId })
          }
          onOpenItem={(itemId) => setInspectorTarget({ kind: 'item', itemId })}
          onOpenVerdict={(proposal) => setVerdictTarget(proposal)}
        />
      </div>

      {/* 3 & 4. 全局数据看板区 */}
      <OverviewAnalyticsDeck
        analytics={analytics}
        activeTrackFilter={trackFilter}
        activeAxisFilter={axisFilter}
        onSelectTrackFilter={setTrackFilter}
        onSelectAxisFilter={setAxisFilter}
        onOpenCluster={(clusterId) =>
          setInspectorTarget({ kind: 'cluster', clusterId })
        }
        onFocusZone={handleFocusZone}
      />

      {/* 5. 视觉降噪后的「工作区行动与内容处理」 */}
      <section
        ref={workspaceSectionRef}
        aria-label={L({ 'zh-CN': '行动与处理工作区', 'zh-TW': '行動與處理工作區', 'en-US': 'Action & triage workspace' })}
        className="pt-2 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] pb-3">
          <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '工作区行动与内容处理',
              'zh-TW': '工作區行動與內容處理',
              'en-US': 'Workspace Actions & Triage',
            })}
          </h2>

          <SegmentedControl<ActionFocusTab>
            ariaLabel={L({ 'zh-CN': '行动区视图筛选', 'zh-TW': '行動區檢視篩選', 'en-US': 'Action view filter' })}
            value={focusTab}
            onChange={setFocusTab}
            options={focusTabs}
          />
        </div>

        <div key={focusTab} className="gsc-tab-glide">
          {/* ============================================================== */}
          {/* 视图 1：待处理（默认聚焦：单层扁平细线队列 + 随手记收件箱） */}
          {/* ============================================================== */}
          {focusTab === 'triage' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 items-start">
              {/* 左侧：扁平细线提案队列（无嵌套卡片、单行摘要） */}
              <div ref={proposalsSectionRef} className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-[14.5px] font-semibold">
                      {L({ 'zh-CN': '待拍板建议', 'zh-TW': '待拍板建議', 'en-US': 'Pending Proposals' })}
                    </h3>
                    {analytics.pendingProposals.length > 0 && (
                      <PendingMarker
                        label={L({
                          'zh-CN': `${analytics.pendingProposals.length} 条`,
                          'zh-TW': `${analytics.pendingProposals.length} 條`,
                          'en-US': `${analytics.pendingProposals.length}`,
                        })}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/chat/chat_002')}
                    className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {L({ 'zh-CN': '对话流裁决 →', 'zh-TW': '對話流裁決 →', 'en-US': 'Review in Chat →' })}
                  </button>
                </div>

                {store.lastVerdict && (
                  <div className="cf-panel flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 text-[12px]">
                    <span className="text-[var(--gsc-ink-secondary)] truncate">
                      {store.lastVerdict.decision === 'accepted'
                        ? L({ 'zh-CN': '刚刚已采纳：「', 'zh-TW': '剛剛已採納：「', 'en-US': 'Just accepted "' })
                        : L({ 'zh-CN': '刚刚已跳过：「', 'zh-TW': '剛剛已跳過：「', 'en-US': 'Just dismissed "' })}
                      <span className="font-medium text-[var(--gsc-ink-primary)]">
                        {store.lastVerdict.proposalTitle}
                      </span>
                      {L({ 'zh-CN': '」', 'zh-TW': '」', 'en-US': '"' })}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          gscActions.undoLastVerdict();
                          emitTactileToast(
                            L({ 'zh-CN': '已撤回上一次裁决', 'zh-TW': '已撤回上一次裁決', 'en-US': 'Undid last verdict' }),
                            'info'
                          );
                        }}
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                        <span>{L({ 'zh-CN': '撤回', 'zh-TW': '撤回', 'en-US': 'Undo' })}</span>
                      </ActionButton>
                      <button
                        type="button"
                        onClick={() => gscActions.dismissLastVerdict()}
                        className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label={L({ 'zh-CN': '关闭撤回提示', 'zh-TW': '關閉撤回提示', 'en-US': 'Dismiss undo banner' })}
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                )}

                {analytics.pendingProposals.length === 0 ? (
                  <EmptyState
                    description={L({
                      'zh-CN': '所有待确认建议都已处理完毕，当前没有积压提案。',
                      'zh-TW': '所有待確認建議都已處理完畢，目前沒有積壓提案。',
                      'en-US': 'All pending proposals have been reviewed. No backlog right now.',
                    })}
                    actionLabel={L({
                      'zh-CN': '打开智能床垫补充新材料',
                      'zh-TW': '開啟智慧床墊補充新材料',
                      'en-US': 'Open Cluster to add material',
                    })}
                    onAction={() =>
                      setInspectorTarget({
                        kind: 'cluster',
                        clusterId: store.clusters[0]?.id ?? 'cluster_001',
                      })
                    }
                  />
                ) : (
                  <div className="cf-card overflow-hidden">
                    {/* 顶部紧凑类型过滤条（替代原来的 4 个嵌套卡片头） */}
                    <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-3 py-2">
                      {(
                        [
                          { id: 'all', label: L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' }), count: analytics.pendingProposals.length },
                          { id: 'portrait', label: PROPOSAL_KIND_META.portrait.short[language], count: proposalTypeCounts.portrait },
                          { id: 'pipeline_doc', label: PROPOSAL_KIND_META.pipeline_doc.short[language], count: proposalTypeCounts.pipeline_doc },
                          { id: 'definition', label: PROPOSAL_KIND_META.definition.short[language], count: proposalTypeCounts.definition },
                          { id: 'group', label: PROPOSAL_KIND_META.group.short[language], count: proposalTypeCounts.group },
                          { id: 'rename', label: PROPOSAL_KIND_META.rename.short[language], count: proposalTypeCounts.rename },
                          { id: 'tag', label: PROPOSAL_KIND_META.tag.short[language], count: proposalTypeCounts.tag },
                        ] as const
                      )
                        .filter((f) => f.id === 'all' || f.count > 0)
                        .map((f) => {
                          const active = proposalFilter === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setProposalFilter(f.id)}
                              className={`cf-keycap inline-flex items-center gap-1 rounded-[5px] px-2.5 h-6 text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                                active
                                  ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                  : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                              }`}
                            >
                              <span>{f.label}</span>
                              <span className="font-mono-tabular text-[10.5px] opacity-75">
                                {f.count}
                              </span>
                            </button>
                          );
                        })}
                    </div>

                    {/* 扁平细线队列 */}
                    <ul className="divide-y divide-[var(--gsc-border)]">
                      {pendingToRender.map((p) => {
                        const phase = settledProposals[p.id];
                        const isSettling = Boolean(phase);
                        const isAccepted =
                          phase === 'accepted' || phase === 'collapsing-accepted';
                        const isCollapsed =
                          phase === 'collapsing-accepted' ||
                          phase === 'collapsing-rejected';
                        const meta = PROPOSAL_KIND_META[p.type];
                        const KindIcon = meta.icon;
                        const shortLabel = meta.short[language];
                        const targetCluster = p.targetClusterId
                          ? clusterById.get(p.targetClusterId)
                          : undefined;

                        return (
                          <li
                            key={p.id}
                            className="gsc-collapse-wrap"
                            data-collapsed={isCollapsed ? 'true' : 'false'}
                          >
                            <div className="gsc-collapse-inner">
                              <div
                                className={`gsc-row-glide flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 ${
                                  isSettling
                                    ? isAccepted
                                      ? 'bg-[var(--gsc-tau-soft)]/55'
                                      : 'bg-[var(--gsc-surface-muted)] opacity-70'
                                    : 'hover:bg-[var(--gsc-surface-muted)]/50'
                                }`}
                              >
                                {/* 左侧：类型图形小方章 + 单行标题 + 一句核心理由 */}
                                <button
                                  type="button"
                                  disabled={isSettling}
                                  onClick={() => setVerdictTarget(p)}
                                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                                >
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border ${meta.toneClass}`}
                                    title={shortLabel}
                                  >
                                    <KindIcon className="h-3.5 w-3.5" strokeWidth={1.7} />
                                  </span>

                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)] shrink-0">
                                        [{shortLabel}]
                                      </span>
                                      <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] truncate transition-colors">
                                        {p.title}
                                      </span>
                                      {targetCluster && (
                                        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                          <ClusterSymbol symbol={targetCluster.symbol} size={11} />
                                          <span className="max-w-[90px] truncate">
                                            {targetCluster.name}
                                          </span>
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                                      {p.reason}
                                    </p>
                                  </div>
                                </button>

                                {/* 右侧：直接采用 / 不用键帽 */}
                                {isSettling ? (
                                  <span
                                    className={`text-[11.5px] font-semibold whitespace-nowrap shrink-0 ${
                                      isAccepted
                                        ? 'text-[var(--gsc-tau)]'
                                        : 'text-[var(--gsc-ink-muted)]'
                                    }`}
                                  >
                                    {isAccepted
                                      ? L({ 'zh-CN': '✓ 已采纳落定', 'zh-TW': '✓ 已採納落定', 'en-US': '✓ Accepted' })
                                      : L({ 'zh-CN': '已归档不用', 'zh-TW': '已歸檔不用', 'en-US': 'Dismissed' })}
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <ActionButton
                                      size="sm"
                                      variant="tau"
                                      onClick={() =>
                                        handleWeightedAdjudicate(p, 'accepted')
                                      }
                                    >
                                      <Check className="h-3 w-3" strokeWidth={1.7} />
                                      <span>{L({ 'zh-CN': '采用', 'zh-TW': '採用', 'en-US': 'Accept' })}</span>
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        handleWeightedAdjudicate(p, 'rejected')
                                      }
                                    >
                                      <X className="h-3 w-3" strokeWidth={1.7} />
                                      <span>{L({ 'zh-CN': '不用', 'zh-TW': '不用', 'en-US': 'Dismiss' })}</span>
                                    </ActionButton>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {filteredProposals.length > 5 && (
                      <div className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 px-4 py-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setShowAllProposals((v) => !v)}
                          className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                        >
                          {showAllProposals
                            ? L({
                                'zh-CN': '收起部分待拍板建议',
                                'zh-TW': '收起部分待拍板建議',
                                'en-US': 'Show fewer proposals',
                              })
                            : L({
                                'zh-CN': `展开其余 ${filteredProposals.length - 5} 条待拍板建议`,
                                'zh-TW': `展開其餘 ${filteredProposals.length - 5} 條待拍板建議`,
                                'en-US': `Show ${filteredProposals.length - 5} more proposals`,
                              })}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 右侧：随手记 & 草稿收件箱 */}
              <div ref={draftsSectionRef} className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold">
                    {L({
                      'zh-CN': '随手记 & 草稿收件箱',
                      'zh-TW': '隨手記 & 草稿收件匣',
                      'en-US': 'Quick Notes & Draft Inbox',
                    })}
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': `${analytics.draftItems.length} 条`,
                        'zh-TW': `${analytics.draftItems.length} 條`,
                        'en-US': `${analytics.draftItems.length}`,
                      })}
                    </span>
                    {analytics.draftItems.length > 0 && (
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          gscActions.confirmAllDraftItems();
                          emitTactileToast(
                            L({
                              'zh-CN': '已将全部草稿一键转正入库',
                              'zh-TW': '已將全部草稿一鍵轉正入庫',
                              'en-US': 'Promoted all drafts to confirmed facts',
                            }),
                            'success'
                          );
                        }}
                      >
                        <Check
                          className="h-3 w-3 text-[var(--gsc-emerald)]"
                          strokeWidth={1.8}
                        />
                        <span>{L({ 'zh-CN': '全部转正', 'zh-TW': '全部轉正', 'en-US': 'Confirm All' })}</span>
                      </ActionButton>
                    )}
                  </div>
                </div>

                <div className="cf-card overflow-hidden">
                  <form
                    onSubmit={handleInlineDraftSubmit}
                    className="flex items-center gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 p-3"
                  >
                    <input
                      type="text"
                      value={inlineDraftText}
                      onChange={(e) => setInlineDraftText(e.target.value)}
                      placeholder={L({
                        'zh-CN': '快速记一条备忘、要点或链接…',
                        'zh-TW': '快速記一條備忘、要點或連結…',
                        'en-US': 'Jot down a quick note, point, or URL…',
                      })}
                      className="cf-input-well flex-1 h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:border-[var(--cf-orange)] focus:outline-none"
                    />
                    <ActionButton
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={!inlineDraftText.trim()}
                    >
                      <Plus className="h-3 w-3" strokeWidth={1.8} />
                      <span>{L({ 'zh-CN': '存入', 'zh-TW': '存入', 'en-US': 'Save' })}</span>
                    </ActionButton>
                  </form>

                  {analytics.draftItems.length === 0 ? (
                    <div className="px-4 py-7 text-center text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '草稿箱已清空，上方输入随时可记下新灵感。',
                        'zh-TW': '草稿匣已清空，上方輸入隨時可記下新靈感。',
                        'en-US': 'Draft inbox is empty. Jot down an idea above anytime.',
                      })}
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--gsc-border)]">
                      {analytics.draftItems.map((draft) => {
                        const phase = settledDrafts[draft.id];
                        const isSettling = Boolean(phase);
                        const isConfirmed =
                          phase === 'confirmed' || phase === 'collapsing-confirmed';
                        const isCollapsed =
                          phase === 'collapsing-confirmed' ||
                          phase === 'collapsing-discarded';

                        return (
                          <li
                            key={draft.id}
                            className="gsc-collapse-wrap"
                            data-collapsed={isCollapsed ? 'true' : 'false'}
                          >
                            <div className="gsc-collapse-inner">
                              <div
                                className={`gsc-row-glide flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors duration-150 ${
                                  isSettling
                                    ? isConfirmed
                                      ? 'text-[var(--gsc-emerald)] bg-[var(--gsc-surface-muted)]/60'
                                      : 'opacity-55'
                                    : 'hover:bg-[var(--gsc-surface-muted)]/45'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={isSettling}
                                  onClick={() =>
                                    setInspectorTarget({
                                      kind: 'item',
                                      itemId: draft.id,
                                    })
                                  }
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:text-[var(--cf-blue)] cursor-pointer"
                                >
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]">
                                    <TypeIcon
                                      kind={draft.kind}
                                      size={13}
                                      className="text-[var(--gsc-ink-muted)]"
                                    />
                                  </span>
                                  <span className="text-[12.5px] font-medium truncate">
                                    {draft.title}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                                    {formatRelativeTime(draft.createdAt, language)}
                                  </span>
                                </button>

                                {isSettling ? (
                                  <span className="text-[11.5px] font-semibold whitespace-nowrap shrink-0">
                                    {isConfirmed
                                      ? L({ 'zh-CN': '✓ 已转正', 'zh-TW': '✓ 已轉正', 'en-US': '✓ Confirmed' })
                                      : L({ 'zh-CN': '已丢弃', 'zh-TW': '已丟棄', 'en-US': 'Discarded' })}
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        handleWeightedDraftAction(
                                          draft.id,
                                          draft.title,
                                          'confirmed'
                                        )
                                      }
                                    >
                                      <Check
                                        className="h-3 w-3 text-[var(--gsc-emerald)]"
                                        strokeWidth={1.75}
                                      />
                                      <span>{L({ 'zh-CN': '转正', 'zh-TW': '轉正', 'en-US': 'Confirm' })}</span>
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        handleWeightedDraftAction(
                                          draft.id,
                                          draft.title,
                                          'discarded'
                                        )
                                      }
                                      aria-label={L({
                                        'zh-CN': `丢弃草稿 ${draft.title}`,
                                        'zh-TW': `丟棄草稿 ${draft.title}`,
                                        'en-US': `Discard draft ${draft.title}`,
                                      })}
                                    >
                                      <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                                    </ActionButton>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 2：Cluster 进度（视觉信号网格：大符号 + 3 格就绪槽 + 成员圆点） */}
          {/* ============================================================== */}
          {focusTab === 'clusters' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-semibold">
                  {L({ 'zh-CN': '推进中的 Cluster', 'zh-TW': '推進中的 Cluster', 'en-US': 'Active Clusters' })}
                </h3>
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                >
                  <FolderPlus className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
                  <span>{L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新增 Cluster', 'en-US': 'New Cluster' })}</span>
                </ActionButton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {store.clusters.map((cluster) => {
                  const answered = cluster.questions.filter(
                    (q) => q.supportingItemIds.length > 0
                  ).length;
                  const total = cluster.questions.length;
                  const pendingForCluster = store.proposals.filter(
                    (p) => p.status === 'pending' && p.targetClusterId === cluster.id
                  ).length;

                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() =>
                        setInspectorTarget({ kind: 'cluster', clusterId: cluster.id })
                      }
                      className="cf-card-interactive group p-4 text-left flex flex-col justify-between gap-4 hover:border-[var(--cf-orange)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]">
                            <ClusterSymbol symbol={cluster.symbol} size={18} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold truncate text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-orange)] transition-colors">
                              {cluster.name}
                            </div>
                            <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                              {L({
                                'zh-CN': `${cluster.itemIds.length} 份材料`,
                                'zh-TW': `${cluster.itemIds.length} 份材料`,
                                'en-US': `${cluster.itemIds.length} materials`,
                              })}
                              {pendingForCluster > 0
                                ? L({
                                    'zh-CN': ` · ${pendingForCluster} 待确认`,
                                    'zh-TW': ` · ${pendingForCluster} 待確認`,
                                    'en-US': ` · ${pendingForCluster} pending`,
                                  })
                                : ''}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 3-槽可视化准备度信号（替代大段文字定义） */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
                          <span>
                            {L({
                              'zh-CN': '能力问题就绪槽',
                              'zh-TW': '能力問題就緒槽',
                              'en-US': 'Capability Slots',
                            })}
                          </span>
                          <span className="font-mono-tabular font-medium text-[var(--gsc-ink-primary)]">
                            {total > 0
                              ? `${answered}/${total}`
                              : L({ 'zh-CN': '未设问题', 'zh-TW': '未設問題', 'en-US': 'No questions' })}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(total > 0
                            ? cluster.questions.slice(0, 3)
                            : [null, null, null]
                          ).map((q, idx) => {
                            const filled = Boolean(q && q.supportingItemIds.length > 0);
                            const rawAxis = q?.axis ?? (['信息', '轨迹', '立场'][idx] as AxisType);
                            const label = getAxisLabel(rawAxis, language);
                            return (
                              <div
                                key={q?.id ?? idx}
                                className={`flex items-center justify-between rounded-[4px] border px-2 py-1 text-[10.5px] ${
                                  filled
                                    ? answered === total
                                      ? 'border-[var(--gsc-emerald)]/35 bg-[var(--gsc-surface-muted)] text-[var(--gsc-emerald)] font-medium'
                                      : 'border-[var(--cf-orange)]/40 bg-[var(--cf-orange-soft)] text-[var(--cf-orange)] font-medium'
                                    : 'border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/40 text-[var(--gsc-ink-muted)]'
                                }`}
                              >
                                <span className="truncate">{label}</span>
                                <span className="font-mono-tabular">
                                  {q ? q.supportingItemIds.length : 0}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-[var(--gsc-border)]/70">
                        <MemberDots members={cluster.members} users={store.users} />
                        <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {formatRelativeTime(cluster.lastTouchedAt, language)}
                        </span>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                  className="cf-keycap rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/40 hover:border-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)]/50 p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer min-h-[164px]"
                >
                  <FolderPlus
                    className="h-5 w-5 text-[var(--cf-orange)]"
                    strokeWidth={1.6}
                  />
                  <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                    {L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新增 Cluster', 'en-US': 'New Cluster' })}
                  </span>
                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '在抽屉内创建并套用模板',
                      'zh-TW': '在抽屜內建立並套用模板',
                      'en-US': 'Create with starter templates in drawer',
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 3：近期资料与云端视觉资产（缩略图视觉画廊，去文字化） */}
          {/* ============================================================== */}
          {focusTab === 'materials' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-[14.5px] font-semibold">
                    {L({
                      'zh-CN': '近期资料与云端视觉资产',
                      'zh-TW': '近期資料與雲端視覺資產',
                      'en-US': 'Recent Materials & Cloud Visuals',
                    })}
                  </h3>
                  {axisFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setAxisFilter('all')}
                      className="text-[11.5px] text-[var(--cf-orange)] hover:underline cursor-pointer"
                    >
                      {L({ 'zh-CN': '维度：', 'zh-TW': '維度：', 'en-US': 'Axis: ' })}
                      {getAxisLabel(axisFilter, language)} ×
                    </button>
                  )}
                </div>

                <SegmentedControl<MaterialTrackFilter>
                  ariaLabel={L({ 'zh-CN': '资料轨道筛选', 'zh-TW': '資料軌道篩選', 'en-US': 'Material track filter' })}
                  size="xs"
                  value={trackFilter}
                  onChange={setTrackFilter}
                  options={[
                    { id: 'all', label: L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' }) },
                    { id: 'cloud_visual', label: L({ 'zh-CN': '云端视觉', 'zh-TW': '雲端視覺', 'en-US': 'Visuals' }) },
                    { id: 'canonical_doc', label: L({ 'zh-CN': '标准文档', 'zh-TW': '標準文件', 'en-US': 'Canonical' }) },
                    { id: 'standard_raw', label: L({ 'zh-CN': '原始材料', 'zh-TW': '原始材料', 'en-US': 'Raw' }) },
                  ]}
                />
              </div>

              {displayedMaterials.length === 0 ? (
                <EmptyState
                  description={L({
                    'zh-CN': '当前筛选条件下暂无资料，可上传视觉原件或文档。',
                    'zh-TW': '目前篩選條件下暫無資料，可上傳視覺原件或文件。',
                    'en-US': 'No materials match this filter. Upload a visual or document.',
                  })}
                  actionLabel={L({ 'zh-CN': '立即添加资料', 'zh-TW': '立即新增資料', 'en-US': 'Add Material' })}
                  onAction={() => gscActions.openAddMaterialModal()}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayedMaterials.map((item) => {
                    const { badgeLabel } = resolveMaterialFormat(item);
                    const trackLabel =
                      item.storageMode === 'cloud_visual'
                        ? L({ 'zh-CN': '云端视觉', 'zh-TW': '雲端視覺', 'en-US': 'Cloud Visual' })
                        : item.storageMode === 'canonical_doc'
                        ? L({ 'zh-CN': '标准文档', 'zh-TW': '標準文件', 'en-US': 'Canonical' })
                        : badgeLabel;
                    return (
                      <div
                        key={item.id}
                        className="cf-card-interactive group overflow-hidden flex flex-col"
                      >
                        {/* 上半区：真实文件格式/来源品牌 Logo 或云图缩略舞台 */}
                        <div className="relative h-[96px] border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorTarget({ kind: 'item', itemId: item.id })
                            }
                            className="w-full h-full flex items-center justify-center cursor-pointer"
                            aria-label={L({
                              'zh-CN': `预览 ${item.title}`,
                              'zh-TW': `預覽 ${item.title}`,
                              'en-US': `Preview ${item.title}`,
                            })}
                          >
                            {item.cloudAsset?.previewDataUrl ? (
                              <div
                                className="w-full h-full p-2.5 flex items-center justify-center"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                                  backgroundSize: '10px 10px',
                                  backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
                                }}
                              >
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                                />
                              </div>
                            ) : (
                              <div className="relative w-full h-full cf-dot-grid flex flex-col items-center justify-center gap-1.5">
                                <div className="transition-transform duration-300 [transition-timing-function:var(--ease-glide-lag)] group-hover:scale-105">
                                  <MaterialFormatLogo item={item} size={40} />
                                </div>
                                <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate max-w-[85%]">
                                  {item.sourceName}
                                </span>
                              </div>
                            )}
                          </button>

                          <span className="pointer-events-none absolute left-2 top-2 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/92 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gsc-ink-secondary)]">
                            {trackLabel}
                          </span>

                          {item.cloudAsset && (
                            <button
                              type="button"
                              onClick={() => handleCopyUri(item.cloudAsset!.uri)}
                              className="cf-keycap absolute right-2 top-2 inline-flex items-center gap-1 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 px-2 h-6 text-[10.5px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                            >
                              {copiedCloudUri === item.cloudAsset.uri ? (
                                <>
                                  <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                                  <span>{L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>URI</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {/* 下半区：单行标题 + 极简时间 */}
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorTarget({ kind: 'item', itemId: item.id })
                          }
                          className="px-3.5 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                            {formatRelativeTime(item.lastTouchedAt, language)}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 4：最近工作动态（时间线节点视图） */}
          {/* ============================================================== */}
          {focusTab === 'events' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-semibold">
                  {L({ 'zh-CN': '最近工作动态', 'zh-TW': '最近工作動態', 'en-US': 'Recent Workspace Activity' })}
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/recent')}
                  className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {L({ 'zh-CN': '查看完整时间线 →', 'zh-TW': '查看完整時間軸 →', 'en-US': 'Full Timeline →' })}
                </button>
              </div>

              {store.events.length === 0 ? (
                <EmptyState
                  description={L({
                    'zh-CN': '工作台还没有活动记录，添加资料或向 Tau 提问后将自动留痕。',
                    'zh-TW': '工作台還沒有活動記錄，新增資料或向 Tau 提問後將自動留痕。',
                    'en-US': 'No workspace activity yet. Add materials or ask Tau to get started.',
                  })}
                  actionLabel={L({ 'zh-CN': '添加第一份资料', 'zh-TW': '新增第一份資料', 'en-US': 'Add First Material' })}
                  onAction={() => gscActions.openAddMaterialModal()}
                />
              ) : (
                <div className="cf-card px-5 py-4">
                  <ul className="relative space-y-1 before:absolute before:left-[13px] before:top-3 before:bottom-3 before:w-[1px] before:bg-[var(--gsc-border)]">
                    {displayedEvents.map((evt) => {
                      const clickable = Boolean(
                        (evt.itemId &&
                          analytics.activeItems.some((i) => i.id === evt.itemId)) ||
                          (evt.clusterId &&
                            store.clusters.some((c) => c.id === evt.clusterId))
                      );
                      return (
                        <li
                          key={evt.id}
                          onClick={() =>
                            clickable && handleEventClick(evt.clusterId, evt.itemId)
                          }
                          className={`relative flex items-center justify-between gap-3 py-2 pl-9 pr-2 rounded-[6px] ${
                            clickable
                              ? 'gsc-row-glide hover:bg-[var(--gsc-surface-muted)]/75 cursor-pointer'
                              : ''
                          }`}
                        >
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                            <TypeIcon
                              kind={evt.sourceIcon}
                              size={13}
                              className="text-[var(--gsc-ink-muted)]"
                            />
                          </span>
                          <span className="text-[12.5px] text-[var(--gsc-ink-primary)] truncate">
                            {evt.narrative}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                            <Clock className="h-3 w-3 opacity-60" strokeWidth={1.5} />
                            {formatRelativeTime(evt.createdAt, language)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 7. 页内右侧抽屉 + 提案裁决弹窗 + Context Passport 弹窗 */}
      <OverviewInspectorDrawer
        target={inspectorTarget}
        onChangeTarget={setInspectorTarget}
        onAskTauAboutCluster={handleAskTauAboutCluster}
      />

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) =>
          gscActions.adjudicateProposal(id, decision)
        }
      />

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
      />
    </div>
  );
};
