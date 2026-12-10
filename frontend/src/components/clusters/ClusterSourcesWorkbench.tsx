import React, { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  FolderMinus,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { AxisType, Cluster, Item } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, EmptyState } from '../ui/Primitives';
import { getAxisLabel, TypeIcon } from '../ui/TypeIcon';

export type SourcesSubTab = 'reader' | 'questions' | 'objects';
type AxisFilter = 'all' | AxisType;
type ObjectKindFilter = 'all' | 'concept' | 'decision' | 'hypothesis';

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

interface ClusterSourcesWorkbenchProps {
  cluster: Cluster;
  allItems: Item[];
  clusterItems: Item[];
  clusterObjects: Item[];
  companionName: string;
  subTab: SourcesSubTab;
  onChangeSubTab: (tab: SourcesSubTab) => void;
  focusedSourceId: string | null;
  onSelectSource: (itemId: string) => void;
  expandedCqIds: string[];
  onToggleExpandCq: (cqId: string) => void;
  onSetExpandedCqIds: (ids: string[]) => void;
  highlightedObjId: string | null;
  onSetHighlightedObjId: (id: string | null) => void;
  showAddCqForm: boolean;
  onSetShowAddCqForm: (show: boolean) => void;
  showAddObjForm: boolean;
  onSetShowAddObjForm: (show: boolean) => void;
  onDraftQuestionWithCompanion: (prompt: string, supportingIds: string[]) => void;
  onOpenLeftLibrary: () => void;
}

export const ClusterSourcesWorkbench: React.FC<ClusterSourcesWorkbenchProps> = ({
  cluster,
  allItems,
  clusterItems,
  clusterObjects,
  companionName,
  subTab,
  onChangeSubTab,
  focusedSourceId,
  onSelectSource,
  expandedCqIds,
  onToggleExpandCq,
  onSetExpandedCqIds,
  highlightedObjId,
  onSetHighlightedObjId,
  showAddCqForm,
  onSetShowAddCqForm,
  showAddObjForm,
  onSetShowAddObjForm,
  onDraftQuestionWithCompanion,
  onOpenLeftLibrary,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [axisFilter, setAxisFilter] = useState<AxisFilter>('all');
  const [unansweredOnly, setUnansweredOnly] = useState(false);

  // CQ forms
  const [newCqAxis, setNewCqAxis] = useState<AxisType>('信息');
  const [newCqPrompt, setNewCqPrompt] = useState('');
  const [newCqSummary, setNewCqSummary] = useState('');
  const [editingCqId, setEditingCqId] = useState<string | null>(null);
  const [cqAxisDraft, setCqAxisDraft] = useState<AxisType>('信息');
  const [cqPromptDraft, setCqPromptDraft] = useState('');
  const [cqSummaryDraft, setCqSummaryDraft] = useState('');

  // Structured object forms
  const [objKindFilter, setObjKindFilter] = useState<ObjectKindFilter>('all');
  const [newObjKind, setNewObjKind] = useState<'concept' | 'decision' | 'hypothesis'>('decision');
  const [newObjAxis, setNewObjAxis] = useState<AxisType>('立场');
  const [newObjTitle, setNewObjTitle] = useState('');
  const [newObjSummary, setNewObjSummary] = useState('');
  const [newObjEvidenceIds, setNewObjEvidenceIds] = useState<string[]>([]);
  const [editingObjId, setEditingObjId] = useState<string | null>(null);
  const [objTitleDraft, setObjTitleDraft] = useState('');
  const [objSummaryDraft, setObjSummaryDraft] = useState('');

  const resolvedFocusedSource =
    (focusedSourceId
      ? clusterItems.find((i) => i.id === focusedSourceId)
      : null) ??
    clusterItems[0] ??
    null;

  const filteredQuestions = cluster.questions.filter((q) => {
    if (axisFilter !== 'all' && q.axis !== axisFilter) return false;
    if (unansweredOnly && q.supportingItemIds.length > 0) return false;
    return true;
  });

  const filteredObjects =
    objKindFilter === 'all'
      ? clusterObjects
      : clusterObjects.filter((o) => o.kind === objKindFilter);

  const allExpanded =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => expandedCqIds.includes(q.id));

  const toggleExpandAllCqs = () => {
    if (allExpanded) {
      onSetExpandedCqIds([]);
    } else {
      onSetExpandedCqIds(filteredQuestions.map((q) => q.id));
    }
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCqPrompt.trim()) return;
    gscActions.addCapabilityQuestion(cluster.id, {
      axis: newCqAxis,
      prompt: newCqPrompt,
      answerSummary: newCqSummary,
    });
    setNewCqPrompt('');
    setNewCqSummary('');
    onSetShowAddCqForm(false);
  };

  const handleCreateObject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjTitle.trim() || !newObjSummary.trim()) return;
    const created = gscActions.createStructuredObjectInCluster(cluster.id, {
      title: newObjTitle,
      kind: newObjKind,
      axis: newObjAxis,
      summary: newObjSummary,
      evidenceItemIds: newObjEvidenceIds,
    });
    setNewObjTitle('');
    setNewObjSummary('');
    setNewObjEvidenceIds([]);
    onSetShowAddObjForm(false);
    if (created) {
      onSetHighlightedObjId(created.id);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Sub-navigation Strip inside 「来源」 */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border-subtle)] px-5 py-2.5 bg-[var(--gsc-surface)]/45">
        <div
          className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] p-0.5"
          role="tablist"
          aria-label={L({ 'zh-CN': '来源与知识工作台', 'zh-TW': '來源與知識工作台', 'en-US': 'Sources & knowledge workbench' })}
        >
          {(
            [
              {
                id: 'reader',
                label: L({
                  'zh-CN': `来源深读 (${clusterItems.length})`,
                  'zh-TW': `來源深讀 (${clusterItems.length})`,
                  'en-US': `Reader (${clusterItems.length})`,
                }),
              },
              {
                id: 'questions',
                label: L({
                  'zh-CN': `能力问题 (${cluster.questions.length})`,
                  'zh-TW': `能力問題 (${cluster.questions.length})`,
                  'en-US': `Questions (${cluster.questions.length})`,
                }),
              },
              {
                id: 'objects',
                label: L({
                  'zh-CN': `结构化对象 (${clusterObjects.length})`,
                  'zh-TW': `結構化物件 (${clusterObjects.length})`,
                  'en-US': `Objects (${clusterObjects.length})`,
                }),
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => onChangeSubTab(t.id)}
              className={`px-2.5 h-7 rounded-[6px] text-[11.5px] font-semibold whitespace-nowrap cursor-pointer tabular-nums transition-all ${
                subTab === t.id
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {subTab === 'reader' && resolvedFocusedSource && (
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => navigate(`/raw/${resolvedFocusedSource.id}`)}
            >
              <span>{L({ 'zh-CN': '全局原始库打开', 'zh-TW': '全域原始庫開啟', 'en-US': 'Open in Raw library' })}</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </ActionButton>
          )}
          {subTab === 'questions' && (
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => onSetShowAddCqForm(!showAddCqForm)}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>{L({ 'zh-CN': '新增能力问题', 'zh-TW': '新增能力問題', 'en-US': 'Add question' })}</span>
            </ActionButton>
          )}
          {subTab === 'objects' && (
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => onSetShowAddObjForm(!showAddObjForm)}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>{L({ 'zh-CN': '新建对象', 'zh-TW': '新增物件', 'en-US': 'New object' })}</span>
            </ActionButton>
          )}
        </div>
      </div>

      {/* Scrollable Sub-View Body */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-4">
        {subTab === 'reader' && (
          <>
            {clusterItems.length === 0 ? (
              <EmptyState
                description={L({
                  'zh-CN': 'Cluster 内暂无来源材料，先在左侧资料库导入或拖入一份吧。',
                  'zh-TW': 'Cluster 內暫無來源材料，先在左側資料庫匯入或拖入一份吧。',
                  'en-US': 'No sources in this Cluster yet. Import or drag a file from the left library.',
                })}
                actionLabel={L({ 'zh-CN': '去资料库导入', 'zh-TW': '去資料庫匯入', 'en-US': 'Import from library' })}
                onAction={onOpenLeftLibrary}
              />
            ) : (
              <>
                <div className="gsc-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                  {clusterItems.map((it) => {
                    const active = resolvedFocusedSource?.id === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => onSelectSource(it.id)}
                        className={`inline-flex items-center gap-2 px-2.5 h-8 rounded-[8px] border text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                          active
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-bold shadow-[var(--shadow-btn-secondary)]'
                            : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <MaterialFormatLogo item={it} size={16} />
                        <span className="max-w-[160px] truncate">{it.title}</span>
                        {it.isDraft && (
                          <span className="text-[10px] opacity-80">
                            {L({ 'zh-CN': '草稿', 'zh-TW': '草稿', 'en-US': 'Draft' })}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {resolvedFocusedSource && (
                  <div className="cf-card p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <MaterialFormatLogo item={resolvedFocusedSource} size={34} />
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <BookOpen
                              className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0"
                              strokeWidth={2.2}
                            />
                            <h3 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                              {resolvedFocusedSource.title}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                            <span>{resolvedFocusedSource.sourceName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{resolvedFocusedSource.domain}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {L({ 'zh-CN': '更新于 ', 'zh-TW': '更新於 ', 'en-US': 'Updated ' })}
                              {formatRelativeTime(resolvedFocusedSource.lastTouchedAt, language)}
                            </span>
                            {resolvedFocusedSource.isDraft && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[var(--gsc-tau)] font-semibold">
                                  {L({ 'zh-CN': '待转正草稿', 'zh-TW': '待轉正草稿', 'en-US': 'Draft pending promotion' })}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <ActionButton
                          size="sm"
                          variant={
                            cluster.selectedSourceIds.includes(resolvedFocusedSource.id)
                              ? 'tau'
                              : 'outline'
                          }
                          onClick={() =>
                            gscActions.toggleClusterSource(
                              cluster.id,
                              resolvedFocusedSource.id
                            )
                          }
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                          <span>
                            {cluster.selectedSourceIds.includes(resolvedFocusedSource.id)
                              ? L({ 'zh-CN': '已纳入边界', 'zh-TW': '已納入邊界', 'en-US': 'In scope' })
                              : L({ 'zh-CN': '纳入边界', 'zh-TW': '納入邊界', 'en-US': 'Add to scope' })}
                          </span>
                        </ActionButton>

                        {resolvedFocusedSource.isDraft && (
                          <>
                            <ActionButton
                              size="sm"
                              variant="cf-primary"
                              onClick={() =>
                                gscActions.confirmDraftItem(resolvedFocusedSource.id)
                              }
                            >
                              {L({ 'zh-CN': '转为正式材料', 'zh-TW': '轉為正式材料', 'en-US': 'Promote' })}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                gscActions.discardDraftItem(resolvedFocusedSource.id)
                              }
                            >
                              {L({ 'zh-CN': '丢弃草稿', 'zh-TW': '丟棄草稿', 'en-US': 'Discard draft' })}
                            </ActionButton>
                          </>
                        )}

                        <ActionButton
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            gscActions.removeMaterialFromCluster(
                              cluster.id,
                              resolvedFocusedSource.id
                            )
                          }
                        >
                          <FolderMinus className="h-3.5 w-3.5" strokeWidth={2.2} />
                          <span>{L({ 'zh-CN': '移出此 Cluster', 'zh-TW': '移出此 Cluster', 'en-US': 'Remove from Cluster' })}</span>
                        </ActionButton>
                      </div>
                    </div>

                    <div className="cf-panel cf-input-well p-4 text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed whitespace-pre-wrap">
                      {resolvedFocusedSource.content}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-1.5">
                        <div className="text-[12px] font-bold text-[var(--gsc-ink-muted)]">
                          {L({ 'zh-CN': '支撑的能力问题', 'zh-TW': '支撐的能力問題', 'en-US': 'Supported key questions' })}
                        </div>
                        {(() => {
                          const linkedCqs = cluster.questions.filter((q) =>
                            q.supportingItemIds.includes(resolvedFocusedSource.id)
                          );
                          if (linkedCqs.length === 0) {
                            return (
                              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                                {L({ 'zh-CN': '尚未挂载到任何能力问题', 'zh-TW': '尚未掛載到任何能力問題', 'en-US': 'Not attached to any key question yet' })}
                              </p>
                            );
                          }
                          return (
                            <ul className="space-y-1">
                              {linkedCqs.map((q) => (
                                <li key={q.id}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangeSubTab('questions');
                                      if (!expandedCqIds.includes(q.id)) {
                                        onSetExpandedCqIds([...expandedCqIds, q.id]);
                                      }
                                    }}
                                    className="text-left text-[12px] text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                                  >
                                    [{getAxisLabel(q.axis, language)}] {q.prompt}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[12px] font-bold text-[var(--gsc-ink-muted)]">
                          {L({ 'zh-CN': '关联的结构化对象', 'zh-TW': '關聯的結構化物件', 'en-US': 'Linked structured objects' })}
                        </div>
                        {(() => {
                          const linkedObjs = clusterObjects.filter(
                            (o) =>
                              o.evidenceItemIds?.includes(resolvedFocusedSource.id) ||
                              o.relations?.some(
                                (r) => r.targetId === resolvedFocusedSource.id
                              )
                          );
                          if (linkedObjs.length === 0) {
                            return (
                              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                                {L({ 'zh-CN': '尚未关联任何 Cluster 对象', 'zh-TW': '尚未關聯任何 Cluster 物件', 'en-US': 'Not linked to any Cluster object yet' })}
                              </p>
                            );
                          }
                          return (
                            <ul className="space-y-1">
                              {linkedObjs.map((o) => (
                                <li key={o.id}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangeSubTab('objects');
                                      onSetHighlightedObjId(o.id);
                                    }}
                                    className="text-left text-[12px] text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                                  >
                                    [{o.sourceType}] {o.title}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {subTab === 'questions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(['all', ...AXES] as const).map((axis) => (
                  <button
                    key={axis}
                    type="button"
                    onClick={() => setAxisFilter(axis)}
                    className={`px-2.5 h-7 rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                      axisFilter === axis
                        ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-bold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {axis === 'all'
                      ? L({ 'zh-CN': '全部维度', 'zh-TW': '全部維度', 'en-US': 'All axes' })
                      : getAxisLabel(axis, language)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[12px]">
                <label className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={unansweredOnly}
                    onChange={(e) => setUnansweredOnly(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--gsc-tau)] cursor-pointer"
                  />
                  <span>{L({ 'zh-CN': '仅看未答', 'zh-TW': '僅看未答', 'en-US': 'Unanswered only' })}</span>
                </label>
                {filteredQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleExpandAllCqs}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    {allExpanded
                      ? L({ 'zh-CN': '全部收起', 'zh-TW': '全部收起', 'en-US': 'Collapse all' })
                      : L({ 'zh-CN': '全部展开', 'zh-TW': '全部展開', 'en-US': 'Expand all' })}
                  </button>
                )}
              </div>
            </div>

            {showAddCqForm && (
              <form onSubmit={handleCreateQuestion} className="cf-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold">
                    {L({ 'zh-CN': '手动新增能力问题', 'zh-TW': '手動新增能力問題', 'en-US': 'Add key question manually' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetShowAddCqForm(false)}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({ 'zh-CN': '取消新增问题', 'zh-TW': '取消新增問題', 'en-US': 'Cancel adding question' })}
                  >
                    <X className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '所属轴向：', 'zh-TW': '所屬軸向：', 'en-US': 'Axis:' })}
                  </span>
                  {AXES.map((ax) => (
                    <button
                      key={ax}
                      type="button"
                      onClick={() => setNewCqAxis(ax)}
                      className={`px-2.5 h-7 rounded-[6px] text-[12px] border cursor-pointer transition-all duration-75 ${
                        newCqAxis === ax
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-bold shadow-[var(--shadow-btn-primary)]'
                          : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      {getAxisLabel(ax, language)}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={newCqPrompt}
                  onChange={(e) => setNewCqPrompt(e.target.value)}
                  placeholder={L({ 'zh-CN': '输入必须被该 Cluster 回答的核心问题…', 'zh-TW': '輸入必須被該 Cluster 回答的核心問題…', 'en-US': 'Enter a core question this Cluster must answer…' })}
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                  autoFocus
                />

                <textarea
                  rows={2}
                  value={newCqSummary}
                  onChange={(e) => setNewCqSummary(e.target.value)}
                  placeholder={L({ 'zh-CN': '可选：先写下目前的初步判断或结论摘要…', 'zh-TW': '可選：先寫下目前的初步判斷或結論摘要…', 'en-US': 'Optional: add an initial hypothesis or takeaway summary…' })}
                  className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
                />

                <div className="flex justify-end gap-2">
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => onSetShowAddCqForm(false)}
                  >
                    {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                  </ActionButton>
                  <ActionButton
                    type="submit"
                    size="sm"
                    variant="cf-primary"
                    disabled={!newCqPrompt.trim()}
                  >
                    {L({ 'zh-CN': '添加到 Cluster', 'zh-TW': '新增到 Cluster', 'en-US': 'Add to Cluster' })}
                  </ActionButton>
                </div>
              </form>
            )}

            {filteredQuestions.length === 0 ? (
              <EmptyState
                description={
                  cluster.questions.length === 0
                    ? L({
                        'zh-CN': `这个 Cluster 还没有拆解能力问题。你可以手动新增问题，或由 ${companionName} 生成草案。`,
                        'zh-TW': `這個 Cluster 還沒有拆解能力問題。你可以手動新增問題，或由 ${companionName} 產生草案。`,
                        'en-US': `No key questions in this Cluster yet. Add one manually or let ${companionName} generate a draft.`,
                      })
                    : L({
                        'zh-CN': '当前筛选条件下没有匹配的能力问题。',
                        'zh-TW': '目前篩選條件下沒有匹配的能力問題。',
                        'en-US': 'No key questions match the current filters.',
                      })
                }
                actionLabel={
                  cluster.questions.length === 0
                    ? L({ 'zh-CN': '新增第一条能力问题', 'zh-TW': '新增第一條能力問題', 'en-US': 'Add first question' })
                    : L({ 'zh-CN': '查看全部问题', 'zh-TW': '檢視全部問題', 'en-US': 'Show all questions' })
                }
                onAction={() => {
                  if (cluster.questions.length === 0) {
                    onSetShowAddCqForm(true);
                  } else {
                    setAxisFilter('all');
                    setUnansweredOnly(false);
                  }
                }}
              />
            ) : (
              <div className="divide-y divide-[var(--gsc-border)]">
                {filteredQuestions.map((q) => {
                  const supCount = q.supportingItemIds.length;
                  const isOpen = expandedCqIds.includes(q.id);
                  const isEditing = editingCqId === q.id;
                  const availableToAttach = clusterItems.filter(
                    (it) => !q.supportingItemIds.includes(it.id)
                  );

                  return (
                    <div key={q.id} className="py-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleExpandCq(q.id)}
                        className="flex w-full items-center justify-between gap-4 text-left py-0.5 cursor-pointer group"
                      >
                        <div className="flex items-baseline gap-3 min-w-0">
                          <span className="text-[12px] font-bold text-[var(--gsc-ink-muted)] shrink-0 min-w-[2.5rem]">
                            {getAxisLabel(q.axis, language)}
                          </span>
                          <span className="text-[14px] font-bold text-[var(--gsc-ink-primary)] group-hover:underline">
                            {q.prompt}
                          </span>
                        </div>
                        <span
                          className={`text-[12px] font-semibold shrink-0 tabular-nums ${
                            supCount > 0
                              ? 'text-[var(--gsc-ink-secondary)]'
                              : 'text-[var(--gsc-tau)]'
                          }`}
                        >
                          {supCount > 0
                            ? L({
                                'zh-CN': `已答 · ${supCount} 证据`,
                                'zh-TW': `已答 · ${supCount} 證據`,
                                'en-US': `Answered · ${supCount} evidence`,
                              })
                            : L({ 'zh-CN': '未答', 'zh-TW': '未答', 'en-US': 'Unanswered' })}
                        </span>
                      </button>

                      {q.answerSummary && !isEditing && (
                        <p className="mt-1 pl-11 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                          {q.answerSummary}
                        </p>
                      )}

                      {isOpen && (
                        <div className="cf-card mt-3 ml-0 sm:ml-11 p-4 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                            <span>
                              {L({ 'zh-CN': '维度：', 'zh-TW': '維度：', 'en-US': 'Dimension: ' })}
                              {q.axis === '信息'
                                ? L({ 'zh-CN': '核心事实与约束边界', 'zh-TW': '核心事實與約束邊界', 'en-US': 'Core facts & constraints' })
                                : q.axis === '轨迹'
                                ? L({ 'zh-CN': '历史尝试与踩坑依据', 'zh-TW': '歷史嘗試與踩坑依據', 'en-US': 'Prior attempts & lessons' })
                                : q.axis === '方向'
                                ? L({ 'zh-CN': '阶段目标与优先级', 'zh-TW': '階段目標與優先級', 'en-US': 'Stage goals & priorities' })
                                : L({ 'zh-CN': '判断准则与取舍底线', 'zh-TW': '判斷準則與取捨底線', 'en-US': 'Decision criteria & boundaries' })}
                            </span>

                            <div className="flex items-center gap-2">
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCqId(q.id);
                                    setCqAxisDraft(q.axis);
                                    setCqPromptDraft(q.prompt);
                                    setCqSummaryDraft(q.answerSummary ?? '');
                                  }}
                                  className="inline-flex items-center gap-1 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" strokeWidth={2.2} />
                                  <span>{L({ 'zh-CN': '编辑问题与摘要', 'zh-TW': '編輯問題與摘要', 'en-US': 'Edit question & summary' })}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onDraftQuestionWithCompanion(
                                    q.prompt,
                                    q.supportingItemIds
                                  )
                                }
                                className="inline-flex items-center gap-1 text-[var(--gsc-tau)] hover:underline cursor-pointer"
                              >
                                <Sparkles className="h-3 w-3" strokeWidth={2.2} />
                                <span>
                                  {L({
                                    'zh-CN': `让${companionName}起草`,
                                    'zh-TW': `讓${companionName}起草`,
                                    'en-US': `Draft with ${companionName}`,
                                  })}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  gscActions.deleteCapabilityQuestion(cluster.id, q.id)
                                }
                                className="inline-flex items-center gap-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={2.2} />
                                <span>{L({ 'zh-CN': '删除', 'zh-TW': '刪除', 'en-US': 'Delete' })}</span>
                              </button>
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="space-y-2.5 pt-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {AXES.map((ax) => (
                                  <button
                                    key={ax}
                                    type="button"
                                    onClick={() => setCqAxisDraft(ax)}
                                    className={`px-2.5 h-6 rounded-[6px] text-[11px] border cursor-pointer transition-all duration-75 ${
                                      cqAxisDraft === ax
                                        ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-bold shadow-[var(--shadow-btn-primary)]'
                                        : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)]'
                                    }`}
                                  >
                                    {getAxisLabel(ax, language)}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={cqPromptDraft}
                                onChange={(e) => setCqPromptDraft(e.target.value)}
                                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                              />
                              <textarea
                                rows={2}
                                value={cqSummaryDraft}
                                onChange={(e) => setCqSummaryDraft(e.target.value)}
                                placeholder={L({ 'zh-CN': '用一两句话概括该能力问题当前的结论依据…', 'zh-TW': '用一兩句話概括該能力問題目前的結論依據…', 'en-US': 'Summarize the current evidence-backed answer in 1–2 sentences…' })}
                                className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
                                autoFocus
                              />
                              <div className="flex gap-2">
                                <ActionButton
                                  size="sm"
                                  variant="cf-primary"
                                  onClick={() => {
                                    gscActions.updateCapabilityQuestion(
                                      cluster.id,
                                      q.id,
                                      {
                                        axis: cqAxisDraft,
                                        prompt: cqPromptDraft,
                                        answerSummary: cqSummaryDraft,
                                      }
                                    );
                                    setEditingCqId(null);
                                  }}
                                >
                                  {L({ 'zh-CN': '保存修订', 'zh-TW': '儲存修訂', 'en-US': 'Save' })}
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingCqId(null)}
                                >
                                  {L({ 'zh-CN': '放弃', 'zh-TW': '放棄', 'en-US': 'Discard' })}
                                </ActionButton>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                              {q.answerSummary ||
                                L({
                                  'zh-CN': '尚未填写结论摘要，可点击右上角「编辑问题与摘要」补充。',
                                  'zh-TW': '尚未填寫結論摘要，可點擊右上角「編輯問題與摘要」補充。',
                                  'en-US': 'No summary yet. Click "Edit question & summary" above to add one.',
                                })}
                            </p>
                          )}

                          <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
                            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                              {L({
                                'zh-CN': `已挂载的支撑材料（${supCount}）`,
                                'zh-TW': `已掛載的支撐材料（${supCount}）`,
                                'en-US': `Attached supporting materials (${supCount})`,
                              })}
                            </div>
                            {supCount === 0 ? (
                              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                                {L({
                                  'zh-CN': '尚未挂载支撑材料，从下方选取一份即可使该问题有实证依托。',
                                  'zh-TW': '尚未掛載支撐材料，從下方選取一份即可使該問題有實證依託。',
                                  'en-US': 'No supporting materials attached yet. Pick one below to back this question with evidence.',
                                })}
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {q.supportingItemIds.map((sid) => {
                                  const mat = allItems.find((i) => i.id === sid);
                                  return (
                                    <li
                                      key={sid}
                                      className="cf-panel flex items-center justify-between gap-2 text-[13px] px-3 py-1.5"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onSelectSource(sid);
                                          onChangeSubTab('reader');
                                        }}
                                        className="truncate text-left hover:underline cursor-pointer"
                                      >
                                        {mat?.title ?? sid}
                                      </button>
                                      <ActionButton
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                          gscActions.detachEvidenceFromCQ(
                                            cluster.id,
                                            q.id,
                                            sid
                                          )
                                        }
                                      >
                                        {L({ 'zh-CN': '撤下', 'zh-TW': '撤下', 'en-US': 'Detach' })}
                                      </ActionButton>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>

                          {availableToAttach.length > 0 && (
                            <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
                              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                                {L({ 'zh-CN': '挂上 Cluster 内材料：', 'zh-TW': '掛上 Cluster 內材料：', 'en-US': 'Attach material from Cluster:' })}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {availableToAttach.slice(0, 6).map((mat) => (
                                  <ActionButton
                                    key={mat.id}
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      gscActions.attachEvidenceToCQ(
                                        cluster.id,
                                        q.id,
                                        mat.id
                                      )
                                    }
                                  >
                                    <Link2 className="h-3 w-3" strokeWidth={2.2} />
                                    <span className="max-w-[200px] truncate">
                                      {L({ 'zh-CN': '挂材料：', 'zh-TW': '掛材料：', 'en-US': 'Attach: ' })}
                                      {mat.title}
                                    </span>
                                  </ActionButton>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === 'objects' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', label: L({ 'zh-CN': '全部对象', 'zh-TW': '全部物件', 'en-US': 'All objects' }) },
                    { id: 'decision', label: L({ 'zh-CN': '决策', 'zh-TW': '決策', 'en-US': 'Decision' }) },
                    { id: 'concept', label: L({ 'zh-CN': '概念', 'zh-TW': '概念', 'en-US': 'Concept' }) },
                    { id: 'hypothesis', label: L({ 'zh-CN': '假设', 'zh-TW': '假設', 'en-US': 'Hypothesis' }) },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setObjKindFilter(opt.id)}
                    className={`px-2.5 h-7 rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                      objKindFilter === opt.id
                        ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-bold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate('/knowledge/objects')}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>{L({ 'zh-CN': '在知识台查看全部对象', 'zh-TW': '在知識台檢視全部物件', 'en-US': 'View all objects in Knowledge' })}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            {showAddObjForm && (
              <form onSubmit={handleCreateObject} className="cf-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold">
                    {L({
                      'zh-CN': `在「${cluster.name}」内沉淀结构化对象`,
                      'zh-TW': `在「${cluster.name}」內沉澱結構化物件`,
                      'en-US': `Create structured object in "${cluster.name}"`,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetShowAddObjForm(false)}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({ 'zh-CN': '取消新建对象', 'zh-TW': '取消新增物件', 'en-US': 'Cancel new object' })}
                  >
                    <X className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({ 'zh-CN': '类型：', 'zh-TW': '類型：', 'en-US': 'Type:' })}
                    </span>
                    {(
                      [
                        { id: 'decision', label: L({ 'zh-CN': '决策', 'zh-TW': '決策', 'en-US': 'Decision' }) },
                        { id: 'concept', label: L({ 'zh-CN': '概念', 'zh-TW': '概念', 'en-US': 'Concept' }) },
                        { id: 'hypothesis', label: L({ 'zh-CN': '假设', 'zh-TW': '假設', 'en-US': 'Hypothesis' }) },
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setNewObjKind(k.id)}
                        className={`px-2.5 h-7 rounded-[6px] text-[12px] border cursor-pointer transition-all duration-75 ${
                          newObjKind === k.id
                            ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-bold shadow-[var(--shadow-btn-primary)]'
                            : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)]'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({ 'zh-CN': '轴向：', 'zh-TW': '軸向：', 'en-US': 'Axis:' })}
                    </span>
                    {AXES.map((ax) => (
                      <button
                        key={ax}
                        type="button"
                        onClick={() => setNewObjAxis(ax)}
                        className={`px-2 h-7 rounded-[6px] text-[11px] border cursor-pointer transition-all duration-75 ${
                          newObjAxis === ax
                            ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-bold shadow-[var(--shadow-btn-primary)]'
                            : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)]'
                        }`}
                      >
                        {getAxisLabel(ax, language)}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={newObjTitle}
                  onChange={(e) => setNewObjTitle(e.target.value)}
                  placeholder={L({ 'zh-CN': '对象标题…', 'zh-TW': '物件標題…', 'en-US': 'Object title…' })}
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                  autoFocus
                />

                <textarea
                  rows={2}
                  value={newObjSummary}
                  onChange={(e) => setNewObjSummary(e.target.value)}
                  placeholder={L({ 'zh-CN': '写下该对象确立的核心陈述或判断依据…', 'zh-TW': '寫下該物件確立的核心陳述或判斷依據…', 'en-US': 'Describe the core statement or rationale for this object…' })}
                  className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
                />

                {clusterItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {L({ 'zh-CN': '关联依据材料（可选）：', 'zh-TW': '關聯依據材料（可選）：', 'en-US': 'Link supporting materials (optional):' })}
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {clusterItems.slice(0, 8).map((mat) => {
                        const active = newObjEvidenceIds.includes(mat.id);
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() =>
                              setNewObjEvidenceIds((prev) =>
                                prev.includes(mat.id)
                                  ? prev.filter((id) => id !== mat.id)
                                  : [...prev, mat.id]
                              )
                            }
                            className={`px-2.5 py-1 rounded-[6px] border text-[11px] truncate max-w-[210px] cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-semibold'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)]'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {mat.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => onSetShowAddObjForm(false)}
                  >
                    {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                  </ActionButton>
                  <ActionButton
                    type="submit"
                    size="sm"
                    variant="cf-primary"
                    disabled={!newObjTitle.trim() || !newObjSummary.trim()}
                  >
                    {L({ 'zh-CN': '沉淀到 Cluster', 'zh-TW': '沉澱到 Cluster', 'en-US': 'Save to Cluster' })}
                  </ActionButton>
                </div>
              </form>
            )}

            {filteredObjects.length === 0 ? (
              <EmptyState
                description={
                  clusterObjects.length === 0
                    ? L({
                        'zh-CN': '该 Cluster 还没有沉淀出结构化对象。你可以手动新建概念、决策或假设，让结论长期可检索。',
                        'zh-TW': '該 Cluster 還沒有沉澱出結構化物件。你可以手動新增概念、決策或假設，讓結論長期可檢索。',
                        'en-US': 'No structured objects captured in this Cluster yet. Create concepts, decisions, or hypotheses to keep conclusions searchable.',
                      })
                    : L({
                        'zh-CN': '当前类型筛选下暂无结构化对象。',
                        'zh-TW': '目前類型篩選下暫無結構化物件。',
                        'en-US': 'No structured objects match this type filter.',
                      })
                }
                actionLabel={
                  clusterObjects.length === 0
                    ? L({ 'zh-CN': '新建第一个对象', 'zh-TW': '新增第一個物件', 'en-US': 'Create first object' })
                    : L({ 'zh-CN': '显示全部对象', 'zh-TW': '顯示全部物件', 'en-US': 'Show all objects' })
                }
                onAction={() => {
                  if (clusterObjects.length === 0) {
                    onSetShowAddObjForm(true);
                  } else {
                    setObjKindFilter('all');
                  }
                }}
              />
            ) : (
              <div className="divide-y divide-[var(--gsc-border)]">
                {filteredObjects.map((obj) => {
                  const isEditing = editingObjId === obj.id;
                  const isHighlighted = highlightedObjId === obj.id;
                  const evidenceIds = [
                    ...(obj.evidenceItemIds ?? []),
                    ...(obj.relations?.map((r) => r.targetId) ?? []),
                  ].filter((v, idx, arr) => arr.indexOf(v) === idx);

                  return (
                    <article
                      key={obj.id}
                      className={`py-4 space-y-2.5 transition-colors rounded-[8px] ${
                        isHighlighted
                          ? 'bg-[var(--gsc-tau-soft)]/35 border border-[var(--gsc-tau)]/40 px-3 -mx-3'
                          : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <TypeIcon
                            kind={obj.kind}
                            size={14}
                            className="shrink-0 translate-y-0.5"
                          />
                          <div className="min-w-0">
                            <h3 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                              {obj.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                              <span>{obj.sourceType}</span>
                              {obj.axis && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {getAxisLabel(obj.axis, language)}
                                    {L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{obj.sourceName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isEditing && (
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingObjId(obj.id);
                                setObjTitleDraft(obj.title);
                                setObjSummaryDraft(obj.summary);
                              }}
                            >
                              <Pencil className="h-3 w-3" strokeWidth={2.2} />
                              <span>{L({ 'zh-CN': '编辑', 'zh-TW': '編輯', 'en-US': 'Edit' })}</span>
                            </ActionButton>
                          )}
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() => navigate(`/knowledge/objects/${obj.id}`)}
                          >
                            <span>{L({ 'zh-CN': '详情', 'zh-TW': '詳情', 'en-US': 'Details' })}</span>
                            <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                          </ActionButton>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="cf-card p-3 space-y-2">
                          <input
                            type="text"
                            value={objTitleDraft}
                            onChange={(e) => setObjTitleDraft(e.target.value)}
                            className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                          />
                          <textarea
                            rows={2}
                            value={objSummaryDraft}
                            onChange={(e) => setObjSummaryDraft(e.target.value)}
                            className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
                          />
                          <div className="flex gap-2">
                            <ActionButton
                              size="sm"
                              variant="cf-primary"
                              onClick={() => {
                                gscActions.updateStructuredObjectSummary(obj.id, {
                                  title: objTitleDraft,
                                  summary: objSummaryDraft,
                                });
                                setEditingObjId(null);
                              }}
                            >
                              {L({ 'zh-CN': '保存修改', 'zh-TW': '儲存修改', 'en-US': 'Save changes' })}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingObjId(null)}
                            >
                              {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                            </ActionButton>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                          {obj.summary}
                        </p>
                      )}

                      {obj.fields && Object.keys(obj.fields).length > 0 && (
                        <dl className="cf-panel grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 px-3.5 py-2.5 text-[12px]">
                          {Object.entries(obj.fields).slice(0, 4).map(([k, v]) => (
                            <div key={k} className="flex items-baseline gap-2 min-w-0">
                              <dt className="text-[var(--gsc-ink-muted)] shrink-0">
                                {k}{L({ 'zh-CN': '：', 'zh-TW': '：', 'en-US': ': ' })}
                              </dt>
                              <dd className="text-[var(--gsc-ink-primary)] truncate">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      {evidenceIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-[var(--gsc-ink-muted)]">
                            {L({ 'zh-CN': '依据关联：', 'zh-TW': '依據關聯：', 'en-US': 'Evidence:' })}
                          </span>
                          {evidenceIds.slice(0, 4).map((eid) => {
                            const linked = allItems.find((i) => i.id === eid);
                            if (!linked) return null;
                            const isRawInCluster = cluster.itemIds.includes(linked.id);
                            return (
                              <button
                                key={eid}
                                type="button"
                                onClick={() => {
                                  if (isRawInCluster) {
                                    onSelectSource(linked.id);
                                    onChangeSubTab('reader');
                                  } else {
                                    navigate(
                                      linked.category === 'object'
                                        ? `/knowledge/objects/${linked.id}`
                                        : `/raw/${linked.id}`
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] px-2 py-0.5 text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-all"
                              >
                                <FileText className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                                <span className="max-w-[180px] truncate">{linked.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
