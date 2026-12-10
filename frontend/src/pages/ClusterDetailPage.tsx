import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUp,
  FileCode2,
  FolderTree,
  Maximize2,
  Minimize2,
  Network,
  RefreshCw,
} from 'lucide-react';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ClusterArchGraphView } from '../components/clusters/ClusterArchGraphView';
import { ClusterBriefHeader } from '../components/clusters/ClusterBriefHeader';
import { ClusterFilesView } from '../components/clusters/ClusterFilesView';
import {
  ClusterSourcesWorkbench,
  type SourcesSubTab,
} from '../components/clusters/ClusterSourcesWorkbench';
import { FilePreviewModal } from '../components/clusters/FilePreviewModal';
import {
  GovernanceMembersDrawer,
  type GovernanceDrawerTab,
} from '../components/clusters/GovernanceMembersDrawer';
import { InlineCompanionDrawer } from '../components/clusters/InlineCompanionDrawer';
import {
  MaterialLibraryPane,
  type LeftSourceFilter,
} from '../components/clusters/MaterialLibraryPane';
import { OverviewDocDrawer } from '../components/clusters/OverviewDocDrawer';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { VerdictModal } from '../components/proposals/VerdictModal';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  ChatMentionRef,
  Item,
  ProjectHomeStyle,
  Proposal,
} from '../types/gsc';
import { resolveHomeStyle } from '../utils/projectHomeStyle';
import { pickLang, useI18n } from '../i18n/locale';

interface ClusterDetailPageProps {
  clusterId?: string;
}

type WorkbenchView = 'files' | 'architecture' | 'sources';

export const ClusterDetailPage: React.FC<ClusterDetailPageProps> = ({ clusterId }) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const cluster =
    store.clusters.find((c) => c.id === clusterId) ?? store.clusters[0];

  // 左栏「资料库」状态
  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    typeof window !== 'undefined' &&
    store.settings.rememberLeftCollapsed &&
    window.innerWidth < 1280
  );
  const [expandedPane, setExpandedPane] = useState<'none' | 'library' | 'workbench'>('none');
  const [sourceFilter, setSourceFilter] = useState<LeftSourceFilter>('all');
  const [sourceSearch, setSourceSearch] = useState('');

  // 右栏「工作台」三视图切换（文件 / 架构图 / 来源）
  const [workbenchView, setWorkbenchView] = useState<WorkbenchView>('files');
  const [sourcesSubTab, setSourcesSubTab] = useState<SourcesSubTab>('reader');
  const [focusedSourceId, setFocusedSourceId] = useState<string | null>(null);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  // Overview 滑动抽屉 & 视觉风格实时预览
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [styleDrawerOpen, setStyleDrawerOpen] = useState(false);
  const [previewStyleDraft, setPreviewStyleDraft] = useState<ProjectHomeStyle | null>(null);

  // 能力问题与结构化对象联动状态
  const [expandedCqIds, setExpandedCqIds] = useState<string[]>([]);
  const [showAddCqForm, setShowAddCqForm] = useState(false);
  const [showAddObjForm, setShowAddObjForm] = useState(false);
  const [highlightedObjId, setHighlightedObjId] = useState<string | null>(null);

  // 治理抽屉（提案 / 成员 / 痕迹）
  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [governanceTab, setGovernanceTab] = useState<GovernanceDrawerTab>('proposals');
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [fadingAcceptedId, setFadingAcceptedId] = useState<string | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [recomputing, setRecomputing] = useState(false);

  // 底部伴灵输入框 + 轻抽屉
  const [bottomPrompt, setBottomPrompt] = useState('');
  const [bottomMentions, setBottomMentions] = useState<ChatMentionRef[]>([]);
  const [activeDrawerChatId, setActiveDrawerChatId] = useState<string | null>(null);

  useEffect(() => {
    setWorkbenchView('files');
    setSourcesSubTab('reader');
    setOverviewOpen(false);
    setStyleDrawerOpen(false);
    setPreviewStyleDraft(null);
    setGovernanceOpen(false);
    setShowAddCqForm(false);
    setShowAddObjForm(false);
    setActiveDrawerChatId(null);
    setFocusedSourceId(null);
    setHighlightedObjId(null);
    setExpandedCqIds([]);
    setSourceFilter('all');
    setSourceSearch('');
    setExpandedPane('none');
    setPreviewItemId(null);
  }, [cluster?.id]);

  useEffect(() => {
    if (expandedPane === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !previewItemId &&
        !overviewOpen &&
        !governanceOpen &&
        !passportOpen &&
        !verdictTarget
      ) {
        setExpandedPane('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedPane, previewItemId, overviewOpen, governanceOpen, passportOpen, verdictTarget]);

  if (!cluster) {
    return (
      <div className="p-6">
        <EmptyState
          description={L({
            'zh-CN': '找不到该 Cluster，或列表已被清空。',
            'zh-TW': '找不到該 Cluster，或列表已被清空。',
            'en-US': 'Cluster not found, or the list is empty.',
          })}
          actionLabel={L({
            'zh-CN': '返回 Cluster 列表',
            'zh-TW': '返回 Cluster 列表',
            'en-US': 'Back to Clusters',
          })}
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const clusterItems: Item[] = useMemo(
    () =>
      cluster.itemIds
        .map((id) => store.items.find((i) => i.id === id))
        .filter(
          (i): i is Item =>
            i !== undefined && i.storageMode !== 'ephemeral_pending_purge'
        ),
    [cluster.itemIds, store.items]
  );

  const clusterObjects: Item[] = useMemo(
    () =>
      store.items.filter(
        (i) => i.category === 'object' && i.clusterIds.includes(cluster.id)
      ),
    [store.items, cluster.id]
  );

  const draftItems = useMemo(
    () => clusterItems.filter((i) => Boolean(i.isDraft)),
    [clusterItems]
  );

  const filteredSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    return clusterItems.filter((item) => {
      if (sourceFilter === 'selected' && !cluster.selectedSourceIds.includes(item.id)) {
        return false;
      }
      if (sourceFilter === 'draft' && !item.isDraft) {
        return false;
      }
      if (sourceFilter === 'shared' && item.clusterIds.length <= 1) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.sourceType.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [clusterItems, sourceFilter, sourceSearch, cluster.selectedSourceIds]);

  const unattachedGlobalItems = useMemo(
    () =>
      store.items.filter(
        (i) =>
          i.category === 'raw' &&
          i.storageMode !== 'ephemeral_pending_purge' &&
          !cluster.itemIds.includes(i.id)
      ),
    [store.items, cluster.itemIds]
  );

  const clusterProposals = useMemo(
    () => store.proposals.filter((p) => p.targetClusterId === cluster.id),
    [store.proposals, cluster.id]
  );

  const pendingProposals = clusterProposals.filter((p) => p.status === 'pending');
  const acceptedProposals = clusterProposals.filter((p) => p.status === 'accepted');

  const clusterEvents = useMemo(
    () =>
      store.events
        .filter((e) => e.clusterId === cluster.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [store.events, cluster.id]
  );

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;

  const isDark = store.settings.theme === 'dark';
  const companionName = store.settings.companionName || 'Tau';
  const savedHomeStyle = resolveHomeStyle(cluster);
  const activeHomeStyle = previewStyleDraft ?? savedHomeStyle;
  const isPreviewingStyle =
    previewStyleDraft !== null &&
    JSON.stringify(previewStyleDraft) !== JSON.stringify(savedHomeStyle);

  const activeDrawerChat = activeDrawerChatId
    ? store.chats.find((c) => c.id === activeDrawerChatId)
    : undefined;

  const handleRecompute = () => {
    setRecomputing(true);
    window.setTimeout(() => {
      gscActions.recomputeCluster(cluster.id);
      setRecomputing(false);
    }, 500);
  };

  const handleAdjudicate = (id: string, decision: 'accepted' | 'rejected') => {
    if (decision === 'accepted') {
      setFadingAcceptedId(id);
      window.setTimeout(() => {
        gscActions.adjudicateProposal(id, decision);
        setFadingAcceptedId(null);
      }, 200);
    } else {
      gscActions.adjudicateProposal(id, decision);
    }
  };

  const handleBottomSubmit = () => {
    if (!bottomPrompt.trim() && bottomMentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      bottomPrompt,
      cluster.id,
      bottomMentions
    );
    setBottomPrompt('');
    setBottomMentions([]);
    setActiveDrawerChatId(chatId);
  };

  const handleDraftQuestionWithCompanion = (
    promptText: string,
    supportingIds: string[]
  ) => {
    const mentions: ChatMentionRef[] = supportingIds
      .map((id) => store.items.find((i) => i.id === id))
      .filter((it): it is Item => Boolean(it))
      .slice(0, 2)
      .map((it) => ({
        id: it.id,
        label: it.title,
        kind: 'raw',
        itemKind: it.kind,
        subLabel: it.sourceType,
      }));
    const chatId = gscActions.startChatFromPrompt(
      L({
        'zh-CN': `围绕能力问题「${promptText}」，基于当前已勾选来源起草可验证结论与标签建议。`,
        'zh-TW': `圍繞能力問題「${promptText}」，基於目前己勾選來源起草可驗證結論與標籤建議。`,
        'en-US': `Draft verifiable conclusions and tag suggestions for capability question "${promptText}" based on the selected sources.`,
      }),
      cluster.id,
      mentions
    );
    setActiveDrawerChatId(chatId);
  };

  const handleCopyHandoff = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const lines = [
      `# ${cluster.name}`,
      `> ${cluster.definition}`,
      '',
      L({
        'zh-CN': `## 能力问题（已答 ${answeredCount} / ${cluster.questions.length}）`,
        'zh-TW': `## 能力問題（已答 ${answeredCount} / ${cluster.questions.length}）`,
        'en-US': `## Capability Questions (${answeredCount} / ${cluster.questions.length} answered)`,
      }),
      ...cluster.questions.map(
        (q) =>
          `- [${q.axis}] ${q.prompt}\n  - ${L({
            'zh-CN': '摘要：',
            'zh-TW': '摘要：',
            'en-US': 'Summary: ',
          })}${q.answerSummary || L({ 'zh-CN': '待补充', 'zh-TW': '待補充', 'en-US': 'Pending' })}\n  - ${L({
            'zh-CN': `支撑材料：${q.supportingItemIds.length} 份`,
            'zh-TW': `支撐材料：${q.supportingItemIds.length} 份`,
            'en-US': `Supporting materials: ${q.supportingItemIds.length}`,
          })}`
      ),
      '',
      L({
        'zh-CN': `## 已沉淀结构化对象（${clusterObjects.length}）`,
        'zh-TW': `## 已沉澱結構化對象（${clusterObjects.length}）`,
        'en-US': `## Structured Objects (${clusterObjects.length})`,
      }),
      ...clusterObjects.map(
        (obj) => `- [${obj.sourceType}] ${obj.title}: ${obj.summary}`
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedHandoff(true);
      window.setTimeout(() => setCopiedHandoff(false), 1800);
    } catch {
      navigate('/sync');
    }
  };

  const openGovernanceDrawer = (tab: GovernanceDrawerTab) => {
    setGovernanceTab(tab);
    setGovernanceOpen(true);
  };

  const openFilePreviewer = (itemId: string) => {
    setFocusedSourceId(itemId);
    setPreviewItemId(itemId);
  };

  const openDeepSource = (itemId: string) => {
    setFocusedSourceId(itemId);
    setWorkbenchView('sources');
    setSourcesSubTab('reader');
  };

  const isLibraryExpanded = expandedPane === 'library';
  const isWorkbenchExpanded = expandedPane === 'workbench';
  const isAnyExpanded = expandedPane !== 'none';

  return (
    <div className="gsc-page-enter relative flex h-full w-full flex-col overflow-hidden">
      {/* Main Cluster Stage Body (Full-page when either Library or Workbench is expanded) */}
      <div
        className={`flex-1 min-h-0 flex flex-col gap-4 ${
          isAnyExpanded
            ? 'px-4 sm:px-6 py-4 overflow-hidden'
            : 'px-5 lg:px-7 pt-5 pb-3 overflow-y-auto lg:overflow-hidden'
        }`}
      >
        {/* 1. 大头像 + 名称/组织 + 动态简介胶囊 & 右下角物理滑块 (hidden in full-page expand mode) */}
        {!isAnyExpanded && (
          <ClusterBriefHeader
            cluster={cluster}
            allClusters={store.clusters}
            users={store.users}
            clusterItems={clusterItems}
            clusterObjects={clusterObjects}
            pendingCount={pendingProposals.length}
            activeHomeStyle={activeHomeStyle}
            isDark={isDark}
            recomputing={recomputing}
            overviewOpen={overviewOpen}
            onOpenOverview={() => setOverviewOpen(true)}
            onOpenGovernanceDrawer={openGovernanceDrawer}
            onOpenPassport={() => setPassportOpen(true)}
            onRecompute={handleRecompute}
          />
        )}

        {/* Needs recompute quiet notification ribbon */}
        {!isAnyExpanded && (cluster.needsRecompute || recomputing) && (
          <div className="shrink-0 flex items-center justify-between rounded-[12px] border border-[var(--gsc-tau)]/35 bg-[var(--gsc-tau-soft)] px-4 py-2 text-[12px]">
            <span className="font-semibold text-[var(--gsc-ink-primary)]">
              {recomputing
                ? L({
                    'zh-CN': '正在依据已勾选的来源重算能力问题与上下文…',
                    'zh-TW': '正在依據已勾選的來源重算能力問題與上下文…',
                    'en-US': 'Recomputing capability questions and context from selected sources…',
                  })
                : L({
                    'zh-CN': '来源边界已变更，点击右侧重算以刷新依据',
                    'zh-TW': '來源邊界已變更，點擊右側重算以重新整理依據',
                    'en-US': 'Source boundary changed. Recompute to refresh evidence.',
                  })}
            </span>
            {!recomputing && (
              <ActionButton size="sm" variant="tau" onClick={handleRecompute}>
                <RefreshCw className="h-3 w-3" strokeWidth={2.2} />
                <span>{L({ 'zh-CN': '立即重算', 'zh-TW': '立即重算', 'en-US': 'Recompute' })}</span>
              </ActionButton>
            )}
          </div>
        )}

        {/* 2. 下方主体重构双栏 / 整页展开：左资料库 + 右工作台 */}
        <div
          className={`flex-1 flex flex-col lg:flex-row gap-4 ${
            isAnyExpanded
              ? 'min-h-0 h-full overflow-hidden'
              : 'min-h-[380px] lg:min-h-0 overflow-visible lg:overflow-hidden'
          }`}
        >
          {!isWorkbenchExpanded && (
            <MaterialLibraryPane
              cluster={cluster}
              clusterItems={clusterItems}
              filteredSources={filteredSources}
              draftCount={draftItems.length}
              unattachedGlobalItems={unattachedGlobalItems}
              sourceFilter={sourceFilter}
              sourceSearch={sourceSearch}
              collapsed={leftCollapsed}
              expanded={isLibraryExpanded}
              activeFocusedItemId={focusedSourceId}
              onToggleCollapse={setLeftCollapsed}
              onToggleExpand={() => {
                setLeftCollapsed(false);
                setExpandedPane((prev) =>
                  prev === 'library' ? 'none' : 'library'
                );
              }}
              onChangeFilter={setSourceFilter}
              onChangeSearch={setSourceSearch}
              onOpenItem={openFilePreviewer}
            />
          )}

          {/* Right Workbench Shell */}
          {!isLibraryExpanded && (
            <section
              aria-label={L({
                'zh-CN': 'Cluster 工作台',
                'zh-TW': 'Cluster 工作台',
                'en-US': 'Cluster Workbench',
              })}
              className="gsc-workbench-shell flex flex-1 min-w-0 h-full flex-col overflow-hidden"
            >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border-subtle)] px-5 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <h2
                  className={`font-bold tracking-tight text-[var(--gsc-ink-primary)] ${
                    isWorkbenchExpanded ? 'text-[18px]' : 'text-[16px]'
                  }`}
                >
                  {L({ 'zh-CN': '工作台', 'zh-TW': '工作台', 'en-US': 'Workbench' })}
                </h2>
                {isWorkbenchExpanded && (
                  <span className="hidden sm:inline text-[12px] text-[var(--gsc-ink-muted)] truncate">
                    · {cluster.name}
                  </span>
                )}
                <span className="hidden sm:inline-block text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                  {workbenchView === 'files'
                    ? `${clusterItems.length} files mapped`
                    : workbenchView === 'architecture'
                    ? `${cluster.selectedSourceIds.length} active inputs · 4 endpoints`
                    : `${clusterItems.length} sources · ${cluster.questions.length} CQs`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* 3-View Toggle Capsule */}
                <div
                  className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] p-1"
                  style={{ boxShadow: 'var(--gsc-well-inset)' }}
                  role="tablist"
                  aria-label={L({
                    'zh-CN': '工作台视图切换',
                    'zh-TW': '工作台視圖切換',
                    'en-US': 'Switch workbench view',
                  })}
                >
                  {(
                    [
                      {
                        id: 'files',
                        label: L({ 'zh-CN': '文件', 'zh-TW': '檔案', 'en-US': 'Files' }),
                        icon: FolderTree,
                      },
                      {
                        id: 'architecture',
                        label: L({ 'zh-CN': '架构图', 'zh-TW': '架構圖', 'en-US': 'Architecture' }),
                        icon: Network,
                      },
                      {
                        id: 'sources',
                        label: L({ 'zh-CN': '来源', 'zh-TW': '來源', 'en-US': 'Sources' }),
                        icon: FileCode2,
                      },
                    ] as const
                  ).map((view) => {
                    const Icon = view.icon;
                    const active = workbenchView === view.id;
                    return (
                      <button
                        key={view.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setWorkbenchView(view.id)}
                        className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 h-7 text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all duration-150 ${
                          active
                            ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border-strong)] shadow-[var(--shadow-btn-secondary)]'
                            : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                        <span>{view.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Workbench Full-Page Expand / Collapse Button */}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPane((prev) =>
                      prev === 'workbench' ? 'none' : 'workbench'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-[9px] px-2.5 h-8 text-[12px] font-bold transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                    isWorkbenchExpanded
                      ? 'border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                  title={
                    isWorkbenchExpanded
                      ? L({
                          'zh-CN': '收起全页，恢复 Cluster 视图',
                          'zh-TW': '收起全頁，恢復 Cluster 視圖',
                          'en-US': 'Exit full-page workbench',
                        })
                      : L({
                          'zh-CN': '全页展开工作区',
                          'zh-TW': '全頁展開工作區',
                          'en-US': 'Expand workbench',
                        })
                  }
                  aria-label={
                    isWorkbenchExpanded
                      ? L({
                          'zh-CN': '收起全页，恢复 Cluster 视图',
                          'zh-TW': '收起全頁，恢復 Cluster 視圖',
                          'en-US': 'Exit full-page workbench',
                        })
                      : L({
                          'zh-CN': '全页展开工作区',
                          'zh-TW': '全頁展開工作區',
                          'en-US': 'Expand workbench',
                        })
                  }
                >
                  {isWorkbenchExpanded ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>{L({ 'zh-CN': '收起', 'zh-TW': '收起', 'en-US': 'Collapse' })}</span>
                    </>
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                  )}
                </button>
              </div>
            </div>

            {/* Active Workbench View Body */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {workbenchView === 'files' && (
                <ClusterFilesView
                  cluster={cluster}
                  clusterItems={clusterItems}
                  clusterObjects={clusterObjects}
                  selectedFileId={focusedSourceId}
                  onSelectFile={(id) => setFocusedSourceId(id)}
                  onOpenPreviewer={openFilePreviewer}
                  onOpenDeepSource={openDeepSource}
                />
              )}

              {workbenchView === 'architecture' && (
                <ClusterArchGraphView
                  cluster={cluster}
                  clusterItems={clusterItems}
                  clusterObjects={clusterObjects}
                  pendingProposals={pendingProposals}
                  extension={store.extensionGateway}
                  onFilterByItemIds={(firstId) => {
                    if (firstId) {
                      openDeepSource(firstId);
                    } else {
                      setWorkbenchView('sources');
                    }
                  }}
                  onOpenOverviewDoc={() => setOverviewOpen(true)}
                  onOpenPassport={() => setPassportOpen(true)}
                  onOpenGovernance={openGovernanceDrawer}
                />
              )}

              {workbenchView === 'sources' && (
                <ClusterSourcesWorkbench
                  cluster={cluster}
                  allItems={store.items}
                  clusterItems={clusterItems}
                  clusterObjects={clusterObjects}
                  companionName={companionName}
                  subTab={sourcesSubTab}
                  onChangeSubTab={setSourcesSubTab}
                  focusedSourceId={focusedSourceId}
                  onSelectSource={setFocusedSourceId}
                  expandedCqIds={expandedCqIds}
                  onToggleExpandCq={(cqId) =>
                    setExpandedCqIds((prev) =>
                      prev.includes(cqId)
                        ? prev.filter((id) => id !== cqId)
                        : [...prev, cqId]
                    )
                  }
                  onSetExpandedCqIds={setExpandedCqIds}
                  highlightedObjId={highlightedObjId}
                  onSetHighlightedObjId={setHighlightedObjId}
                  showAddCqForm={showAddCqForm}
                  onSetShowAddCqForm={setShowAddCqForm}
                  showAddObjForm={showAddObjForm}
                  onSetShowAddObjForm={setShowAddObjForm}
                  onDraftQuestionWithCompanion={handleDraftQuestionWithCompanion}
                  onOpenLeftLibrary={() => setLeftCollapsed(false)}
                />
              )}
            </div>
          </section>
          )}
        </div>
      </div>

      {/* Inline Companion Drawer + Bottom @ Mention Input Bar */}
      <InlineCompanionDrawer
        chat={activeDrawerChat}
        proposals={store.proposals}
        companionName={companionName}
        onClose={() => setActiveDrawerChatId(null)}
        onInspectProposal={(p) => setVerdictTarget(p)}
        onQuickAdjudicate={(id, decision) => {
          handleAdjudicate(id, decision);
          if (decision === 'accepted') {
            setPreviewStyleDraft(null);
          }
        }}
        onOpenSourceItem={openDeepSource}
        onPreviewHomeStyle={(style) => {
          setPreviewStyleDraft(style);
          setOverviewOpen(true);
        }}
      />

      {!isAnyExpanded && (
        <div className="cf-glass-bar shrink-0 border-t border-[var(--gsc-border-subtle)] px-5 lg:px-7 py-2.5">
          <MentionInputBar
            value={bottomPrompt}
            onChange={setBottomPrompt}
            mentions={bottomMentions}
            onMentionsChange={setBottomMentions}
            onSubmit={handleBottomSubmit}
            preferredClusterId={cluster.id}
            placeholder={L({
              'zh-CN': `基于这 ${cluster.selectedSourceIds.length} 份材料向 ${companionName} 提问或起草提案，键入 @ 引用…`,
              'zh-TW': `基於這 ${cluster.selectedSourceIds.length} 份材料向 ${companionName} 提問或起草提案，鍵入 @ 引用…`,
              'en-US': `Ask ${companionName} or draft a proposal from these ${cluster.selectedSourceIds.length} materials, type @ to cite…`,
            })}
            ariaLabel={L({
              'zh-CN': 'Cluster 上下文指令输入框',
              'zh-TW': 'Cluster 上下文指令輸入框',
              'en-US': 'Cluster context prompt input',
            })}
            rightSlot={
              <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap hidden sm:inline">
                {L({
                  'zh-CN': `${cluster.selectedSourceIds.length} 份边界`,
                  'zh-TW': `${cluster.selectedSourceIds.length} 份邊界`,
                  'en-US': `${cluster.selectedSourceIds.length} in scope`,
                })}
              </span>
            }
            submitSlot={
              <ActionButton
                type="submit"
                size="sm"
                variant="cf-primary"
                disabled={!bottomPrompt.trim() && bottomMentions.length === 0}
                aria-label={L({
                  'zh-CN': '发送 Cluster 指令',
                  'zh-TW': '發送 Cluster 指令',
                  'en-US': 'Send Cluster prompt',
                })}
              >
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} />
              </ActionButton>
            }
          />
        </div>
      )}

      {/* Full-Page Overview Document Drawer (triggered by dragging right on Brief Capsule slider) */}
      <OverviewDocDrawer
        open={overviewOpen}
        cluster={cluster}
        allItems={store.items}
        clusterItems={clusterItems}
        clusterObjects={clusterObjects}
        pendingProposals={pendingProposals}
        draftItems={draftItems}
        clusterEvents={clusterEvents}
        homeStyle={activeHomeStyle}
        isPreviewingStyle={isPreviewingStyle}
        styleDrawerOpen={styleDrawerOpen}
        isDark={isDark}
        companionName={companionName}
        copiedHandoff={copiedHandoff}
        onClose={() => {
          setOverviewOpen(false);
          setStyleDrawerOpen(false);
        }}
        onToggleStyleDrawer={() => setStyleDrawerOpen((v) => !v)}
        onDraftStyleChange={(next) => setPreviewStyleDraft(next)}
        onApplyPreviewStyle={() => {
          if (previewStyleDraft) {
            gscActions.updateClusterHomeStyle(cluster.id, previewStyleDraft);
            setPreviewStyleDraft(null);
          }
          setStyleDrawerOpen(false);
        }}
        onCancelPreviewStyle={() => setPreviewStyleDraft(null)}
        onResetDefaultStyle={() => {
          gscActions.resetClusterHomeStyle(cluster.id);
          setPreviewStyleDraft(null);
        }}
        onCloseStyleDrawer={() => {
          setPreviewStyleDraft(null);
          setStyleDrawerOpen(false);
        }}
        onAdjudicate={handleAdjudicate}
        onInspectProposal={(p) => setVerdictTarget(p)}
        onOpenQuestion={(cqId) => {
          setWorkbenchView('sources');
          setSourcesSubTab('questions');
          setExpandedCqIds((prev) =>
            prev.includes(cqId) ? prev : [...prev, cqId]
          );
        }}
        onOpenObject={(objId) => {
          setWorkbenchView('sources');
          setSourcesSubTab('objects');
          setHighlightedObjId(objId);
        }}
        onOpenSource={openDeepSource}
        onOpenAddMaterial={() => {
          setLeftCollapsed(false);
          gscActions.openAddMaterialModal(cluster.id);
        }}
        onOpenCreateQuestion={() => {
          setWorkbenchView('sources');
          setSourcesSubTab('questions');
          setShowAddCqForm(true);
        }}
        onOpenCreateObject={() => {
          setWorkbenchView('sources');
          setSourcesSubTab('objects');
          setShowAddObjForm(true);
        }}
        onDraftQuestionWithCompanion={handleDraftQuestionWithCompanion}
        onFilterDrafts={() => {
          setLeftCollapsed(false);
          setSourceFilter('draft');
        }}
        onCopyHandoff={handleCopyHandoff}
        onOpenPassport={() => setPassportOpen(true)}
      />

      {/* Slide-Over Governance, Members & Traces Drawer */}
      <GovernanceMembersDrawer
        open={governanceOpen}
        initialTab={governanceTab}
        cluster={cluster}
        users={store.users}
        pendingProposals={pendingProposals}
        acceptedProposals={acceptedProposals}
        clusterEvents={clusterEvents}
        answeredCount={answeredCount}
        objectCount={clusterObjects.length}
        fadingAcceptedId={fadingAcceptedId}
        copiedHandoff={copiedHandoff}
        onClose={() => setGovernanceOpen(false)}
        onInspectProposal={(p) => setVerdictTarget(p)}
        onAdjudicate={handleAdjudicate}
        onCopyHandoff={handleCopyHandoff}
        onOpenPassport={() => setPassportOpen(true)}
      />

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={handleAdjudicate}
      />

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
        initialClusterId={cluster.id}
      />

      <FilePreviewModal
        item={
          previewItemId
            ? clusterItems.find((i) => i.id === previewItemId) ??
              clusterObjects.find((i) => i.id === previewItemId) ??
              store.items.find((i) => i.id === previewItemId) ??
              null
            : null
        }
        items={filteredSources.length > 0 ? filteredSources : clusterItems}
        cluster={cluster}
        users={store.users}
        onClose={() => setPreviewItemId(null)}
        onSelectItem={(id) => {
          setPreviewItemId(id);
          setFocusedSourceId(id);
        }}
        onOpenInWorkbench={(id) => {
          setExpandedPane('none');
          openDeepSource(id);
        }}
      />
    </div>
  );
};
