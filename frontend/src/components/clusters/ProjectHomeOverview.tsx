import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Palette,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type {
  Cluster,
  Item,
  ProjectHomeSectionId,
  ProjectHomeStyle,
  Proposal,
  TraceEvent,
} from '../../types/gsc';
import { getAccentMeta, getPresetMeta } from '../../utils/projectHomeStyle';
import { formatRelativeTime } from '../../utils/time';
import { CoverageMeter } from '../brand/CloudflareArt';
import { ActionButton, EmptyState, PendingMarker } from '../ui/Primitives';
import { getAxisLabel } from '../ui/TypeIcon';

interface ProjectHomeOverviewProps {
  cluster: Cluster;
  allItems: Item[];
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingProposals: Proposal[];
  draftItems: Item[];
  clusterEvents: TraceEvent[];
  homeStyle: ProjectHomeStyle;
  isPreviewingStyle: boolean;
  isDark: boolean;
  companionName: string;
  onApplyPreviewStyle: () => void;
  onCancelPreviewStyle: () => void;
  onOpenStyleDrawer: () => void;
  onAdjudicate: (proposalId: string, decision: 'accepted' | 'rejected') => void;
  onInspectProposal: (proposal: Proposal) => void;
  onOpenQuestion: (cqId: string) => void;
  onOpenObject: (objId: string) => void;
  onOpenSource: (itemId: string) => void;
  onOpenAddMaterial: () => void;
  onOpenCreateQuestion: () => void;
  onOpenCreateObject: () => void;
  onDraftQuestionWithCompanion: (prompt: string, supportingIds: string[]) => void;
  onFilterDrafts: () => void;
}

export const ProjectHomeOverview: React.FC<ProjectHomeOverviewProps> = ({
  cluster,
  allItems,
  clusterItems,
  clusterObjects,
  pendingProposals,
  draftItems,
  clusterEvents,
  homeStyle,
  isPreviewingStyle,
  isDark,
  companionName,
  onApplyPreviewStyle,
  onCancelPreviewStyle,
  onOpenStyleDrawer,
  onAdjudicate,
  onInspectProposal,
  onOpenQuestion,
  onOpenObject,
  onOpenSource,
  onOpenAddMaterial,
  onOpenCreateQuestion,
  onOpenCreateObject,
  onDraftQuestionWithCompanion,
  onFilterDrafts,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [editingDef, setEditingDef] = useState(false);
  const [defDraft, setDefDraft] = useState(cluster.definition);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(homeStyle.heroNote ?? '');

  useEffect(() => {
    setEditingDef(false);
    setDefDraft(cluster.definition);
  }, [cluster.id, cluster.definition]);

  useEffect(() => {
    setEditingNote(false);
    setNoteDraft(homeStyle.heroNote ?? '');
  }, [cluster.id, homeStyle.heroNote]);

  const accent = getAccentMeta(language)[homeStyle.accent];
  const accentColor = isDark ? accent.darkColor : accent.lightColor;
  const accentSoft = isDark ? accent.darkSoft : accent.lightSoft;
  const presetInfo = getPresetMeta(language)[homeStyle.preset];

  const isCompact = homeStyle.density === 'compact';
  const isEditorial = homeStyle.preset === 'editorial';
  const isBlueprint = homeStyle.preset === 'blueprint';
  const isExecutive = homeStyle.preset === 'executive';

  const sectionGap = isCompact ? 'space-y-4' : 'space-y-7';
  const cardPad = isCompact ? 'p-4' : 'p-5';
  const cardRadius = isBlueprint ? 'rounded-[6px]' : 'rounded-[8px]';

  const decisions = clusterObjects.filter((o) => o.kind === 'decision');
  const conceptsAndHypotheses = clusterObjects.filter((o) => o.kind !== 'decision');
  const answeredQuestions = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  );
  const openQuestions = cluster.questions.filter(
    (q) => q.supportingItemIds.length === 0
  );

  const blueprintGridBg = isBlueprint
    ? {
        backgroundImage: isDark
          ? 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)'
          : 'linear-gradient(to right, rgba(0,0,0,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.035) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }
    : undefined;

  const editorialTintBg = isEditorial
    ? { backgroundColor: isDark ? cluster.darkTintHex : cluster.tintHex }
    : undefined;

  const renderSectionHeader = (
    indexNum: number,
    title: string,
    subtitle?: string,
    rightAction?: React.ReactNode
  ) => (
    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--gsc-border)]">
      <div className="flex items-baseline gap-2.5 min-w-0">
        {isBlueprint && (
          <span
            className="text-[11px] font-mono-tabular font-semibold shrink-0"
            style={{ color: accentColor }}
          >
            0{indexNum}.
          </span>
        )}
        <h2
          className={`font-semibold text-[var(--gsc-ink-primary)] ${
            isEditorial ? 'text-[17px]' : 'text-[15px]'
          }`}
          style={
            isEditorial
              ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
              : undefined
          }
        >
          {title}
        </h2>
        {subtitle && (
          <span className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
            {subtitle}
          </span>
        )}
      </div>
      {rightAction}
    </div>
  );

  const renderBriefSection = (idx: number) => (
    <section
      key="brief"
      className={`${cardRadius} border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-4`}
      style={{
        ...(blueprintGridBg ?? {}),
        ...(editorialTintBg ?? {}),
        ...(homeStyle.preset === 'workspace' || isExecutive
          ? { backgroundColor: 'var(--gsc-surface)' }
          : {}),
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
            {isBlueprint && (
              <span className="font-mono-tabular font-semibold" style={{ color: accentColor }}>
                0{idx}.
              </span>
            )}
            <span>{L({ 'zh-CN': 'Cluster 项目简介', 'zh-TW': 'Cluster 專案簡介', 'en-US': 'Cluster Brief' })}</span>
            <span aria-hidden="true">·</span>
            <span>
              {L({ 'zh-CN': '风格：', 'zh-TW': '風格：', 'en-US': 'Style: ' })}
              {presetInfo.label}
            </span>
            {homeStyle.styledBy && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {L({
                    'zh-CN': `由 ${homeStyle.styledBy} 编排`,
                    'zh-TW': `由 ${homeStyle.styledBy} 編排`,
                    'en-US': `Curated by ${homeStyle.styledBy}`,
                  })}
                </span>
              </>
            )}
          </div>

          {editingDef ? (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                value={defDraft}
                onChange={(e) => setDefDraft(e.target.value)}
                className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[14px] border border-[var(--gsc-border)] focus:outline-none resize-none"
                autoFocus
              />
              <div className="flex gap-2">
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  onClick={() => {
                    gscActions.updateClusterDefinition(cluster.id, defDraft);
                    setEditingDef(false);
                  }}
                >
                  {L({ 'zh-CN': '保存定义', 'zh-TW': '儲存定義', 'en-US': 'Save definition' })}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingDef(false)}
                >
                  {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                </ActionButton>
              </div>
            </div>
          ) : (
            <div className="group flex items-start gap-2 pt-0.5">
              <p
                onClick={() => {
                  setDefDraft(cluster.definition);
                  setEditingDef(true);
                }}
                title={L({ 'zh-CN': '点击可直接修订 Cluster 定义', 'zh-TW': '點擊可直接修訂 Cluster 定義', 'en-US': 'Click to edit Cluster definition' })}
                className={`text-[var(--gsc-ink-primary)] leading-relaxed cursor-text ${
                  isEditorial ? 'text-[16px]' : 'text-[15px]'
                }`}
                style={
                  isEditorial
                    ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
                    : undefined
                }
              >
                {cluster.definition}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDefDraft(cluster.definition);
                  setEditingDef(true);
                }}
                className="mt-1 p-1 rounded-[6px] text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
                aria-label={L({ 'zh-CN': '编辑 Cluster 定义', 'zh-TW': '編輯 Cluster 定義', 'en-US': 'Edit Cluster definition' })}
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenStyleDrawer}
          className="inline-flex items-center gap-1.5 text-[12px] hover:underline cursor-pointer shrink-0"
          style={{ color: accentColor }}
        >
          <Palette className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{L({ 'zh-CN': '调整主页风格', 'zh-TW': '調整主頁風格', 'en-US': 'Customize home style' })}</span>
        </button>
      </div>

      {/* 伴灵导读 / 阶段摘要 */}
      <div
        className={`${cardRadius} px-3.5 py-2.5 border border-[var(--gsc-border)]`}
        style={{ backgroundColor: accentSoft }}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-medium" style={{ color: accentColor }}>
            {L({
              'zh-CN': `${companionName} 阶段导读`,
              'zh-TW': `${companionName} 階段導讀`,
              'en-US': `${companionName} stage brief`,
            })}
          </span>
          {!editingNote && (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(homeStyle.heroNote ?? '');
                setEditingNote(true);
              }}
              className="text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              {L({ 'zh-CN': '修订导读', 'zh-TW': '修訂導讀', 'en-US': 'Edit brief' })}
            </button>
          )}
        </div>

        {editingNote ? (
          <div className="space-y-2">
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={L({ 'zh-CN': '用一句话说明目前做到哪一步、进页优先看什么…', 'zh-TW': '用一句話說明目前做到哪一步、進頁優先看什麼…', 'en-US': 'Summarize current progress and what to focus on first…' })}
              className="cf-input-well w-full p-2 rounded-[6px] bg-[var(--gsc-surface)] text-[12px] border border-[var(--gsc-border)] focus:outline-none resize-none"
              autoFocus
            />
            <div className="flex gap-2">
              <ActionButton
                size="sm"
                variant="cf-primary"
                onClick={() => {
                  gscActions.updateClusterHomeStyle(cluster.id, {
                    ...homeStyle,
                    heroNote: noteDraft.trim(),
                  });
                  setEditingNote(false);
                }}
              >
                {L({ 'zh-CN': '保存导读', 'zh-TW': '儲存導讀', 'en-US': 'Save brief' })}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setEditingNote(false)}
              >
                {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
              </ActionButton>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed">
            {homeStyle.heroNote ||
              L({
                'zh-CN': `当前收录 ${clusterItems.length} 份来源材料与 ${clusterObjects.length} 项结构化对象，可从下方行动清单继续推进。`,
                'zh-TW': `目前收錄 ${clusterItems.length} 份來源材料與 ${clusterObjects.length} 項結構化物件，可從下方行動清單繼續推進。`,
                'en-US': `Currently includes ${clusterItems.length} source materials and ${clusterObjects.length} structured objects. Continue from the action checklist below.`,
              })}
          </p>
        )}
      </div>

      {/* 实证覆盖度可视化条 */}
      {cluster.questions.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
            <span>{L({ 'zh-CN': '能力问题实证覆盖率', 'zh-TW': '能力問題實證覆蓋率', 'en-US': 'Evidence coverage' })}</span>
            <span>
              {L({
                'zh-CN': `${answeredQuestions.length} / ${cluster.questions.length} 已实证`,
                'zh-TW': `${answeredQuestions.length} / ${cluster.questions.length} 已實證`,
                'en-US': `${answeredQuestions.length} / ${cluster.questions.length} evidenced`,
              })}
            </span>
          </div>
          <CoverageMeter
            value={answeredQuestions.length}
            max={cluster.questions.length}
            accent={homeStyle.accent === 'indigo' ? 'blue' : homeStyle.accent === 'tau' ? 'tau' : homeStyle.accent === 'teal' ? 'emerald' : 'orange'}
          />
        </div>
      )}

      {/* 决策简报风格：附带高对比实数速览格 */}
      {isExecutive && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {[
            {
              label: L({ 'zh-CN': '已选上下文边界', 'zh-TW': '已選上下文邊界', 'en-US': 'Selected scope' }),
              value: `${cluster.selectedSourceIds.length} / ${clusterItems.length}`,
            },
            {
              label: L({ 'zh-CN': '已拍板决策', 'zh-TW': '已拍板決策', 'en-US': 'Decisions' }),
              value: L({ 'zh-CN': `${decisions.length} 项`, 'zh-TW': `${decisions.length} 項`, 'en-US': `${decisions.length}` }),
            },
            {
              label: L({ 'zh-CN': '待解决关键问题', 'zh-TW': '待解決關鍵問題', 'en-US': 'Open questions' }),
              value: L({ 'zh-CN': `${openQuestions.length} 个`, 'zh-TW': `${openQuestions.length} 個`, 'en-US': `${openQuestions.length}` }),
            },
            {
              label: L({ 'zh-CN': '待确认提案', 'zh-TW': '待確認提案', 'en-US': 'Pending review' }),
              value: L({ 'zh-CN': `${pendingProposals.length} 条`, 'zh-TW': `${pendingProposals.length} 條`, 'en-US': `${pendingProposals.length}` }),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] px-3 py-2"
            >
              <dt className="text-[11px] text-[var(--gsc-ink-muted)]">{stat.label}</dt>
              <dd className="text-[15px] font-semibold text-[var(--gsc-ink-primary)] tabular-nums mt-0.5">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {clusterItems.length === 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <ActionButton size="sm" variant="cf-primary" onClick={onOpenAddMaterial}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{L({ 'zh-CN': '导入第一份材料', 'zh-TW': '匯入第一份材料', 'en-US': 'Import first material' })}</span>
          </ActionButton>
          <ActionButton size="sm" variant="outline" onClick={onOpenCreateQuestion}>
            <span>{L({ 'zh-CN': '先拆一条能力问题', 'zh-TW': '先拆一條能力問題', 'en-US': 'Add a key question' })}</span>
          </ActionButton>
        </div>
      )}
    </section>
  );

  const renderActionsSection = (idx: number) => {
    const totalPendingActions =
      pendingProposals.length + openQuestions.length + draftItems.length;

    return (
      <section key="actions" className="space-y-3">
        {renderSectionHeader(
          idx,
          L({ 'zh-CN': '待你处理与当前卡点', 'zh-TW': '待你處理與目前卡點', 'en-US': 'Action items & blockers' }),
          totalPendingActions > 0
            ? L({
                'zh-CN': `共 ${totalPendingActions} 项需要推进`,
                'zh-TW': `共 ${totalPendingActions} 項需要推進`,
                'en-US': `${totalPendingActions} items need attention`,
              })
            : L({ 'zh-CN': '当前已全部对齐', 'zh-TW': '目前已全部對齊', 'en-US': 'All aligned' }),
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreateQuestion}
              className="text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              {L({ 'zh-CN': '+ 补充问题', 'zh-TW': '+ 補充問題', 'en-US': '+ Add question' })}
            </button>
          </div>
        )}

        {totalPendingActions === 0 ? (
          <div
            className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] px-4 py-3 text-[13px] text-[var(--gsc-ink-secondary)] flex flex-wrap items-center justify-between gap-3`}
          >
            <span>
              {L({
                'zh-CN': '目前没有阻塞卡点或待裁决提案，可以继续沉淀结构化决策或生成携带卡交接。',
                'zh-TW': '目前沒有阻塞卡點或待裁決提案，可以繼續沉澱結構化決策或產生 Context Passport 交接。',
                'en-US': 'No blockers or pending verdicts right now. Keep capturing structured decisions or export a Context Passport.',
              })}
            </span>
            <ActionButton size="sm" variant="outline" onClick={onOpenCreateObject}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{L({ 'zh-CN': '沉淀新决策', 'zh-TW': '沉澱新決策', 'en-US': 'Record decision' })}</span>
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* 1. 待裁决机器提案 */}
            {pendingProposals.map((p) => (
              <div
                key={p.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-tau)]/55 shadow-[var(--shadow-card)] ${
                  isCompact ? 'p-3' : 'p-4'
                } flex flex-wrap items-start justify-between gap-3`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PendingMarker label={L({ 'zh-CN': '待你拍板', 'zh-TW': '待你拍板', 'en-US': 'Needs verdict' })} />
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {p.typeLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectProposal(p)}
                    className="text-left text-[14px] font-medium text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                  >
                    {p.title}
                  </button>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                    {p.reason}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="tau"
                    onClick={() => onAdjudicate(p.id, 'accepted')}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>{L({ 'zh-CN': '采用', 'zh-TW': '採用', 'en-US': 'Accept' })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onAdjudicate(p.id, 'rejected')}
                  >
                    <span>{L({ 'zh-CN': '不用', 'zh-TW': '不用', 'en-US': 'Dismiss' })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onInspectProposal(p)}
                  >
                    <span>{L({ 'zh-CN': '详情', 'zh-TW': '詳情', 'en-US': 'Details' })}</span>
                  </ActionButton>
                </div>
              </div>
            ))}

            {/* 2. 未答能力问题（卡点） */}
            {openQuestions.map((q) => (
              <div
                key={q.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${
                  isCompact ? 'p-3' : 'p-4'
                } flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                    <span>{L({ 'zh-CN': '未答卡点', 'zh-TW': '未答卡點', 'en-US': 'Open question' })}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {getAxisLabel(q.axis, language)}
                      {L({ 'zh-CN': '维度', 'zh-TW': '維度', 'en-US': ' axis' })}
                    </span>
                  </div>
                  <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                    {q.prompt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenQuestion(q.id)}
                  >
                    <span>{L({ 'zh-CN': '挂载材料', 'zh-TW': '掛載材料', 'en-US': 'Attach source' })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onDraftQuestionWithCompanion(q.prompt, q.supportingItemIds)
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
                    <span>
                      {L({
                        'zh-CN': `让${companionName}起草`,
                        'zh-TW': `讓${companionName}起草`,
                        'en-US': `Draft with ${companionName}`,
                      })}
                    </span>
                  </ActionButton>
                </div>
              </div>
            ))}

            {/* 3. 待整理随手草稿 */}
            {draftItems.length > 0 && (
              <div
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
                  {language === 'en-US' ? (
                    <>
                      <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">{draftItems.length}</span>{' '}
                      quick drafts awaiting promotion to formal materials
                    </>
                  ) : language === 'zh-TW' ? (
                    <>
                      有 <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">{draftItems.length}</span> 份隨手投餵的草稿尚未轉為正式材料
                    </>
                  ) : (
                    <>
                      有 <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">{draftItems.length}</span> 份随手投喂的草稿尚未转为正式材料
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={onFilterDrafts}
                  >
                    <span>{L({ 'zh-CN': '在左栏查看', 'zh-TW': '在左欄檢視', 'en-US': 'View in sidebar' })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="cf-primary"
                    onClick={() => gscActions.confirmClusterDrafts(cluster.id)}
                  >
                    <span>{L({ 'zh-CN': '全部转正', 'zh-TW': '全部轉正', 'en-US': 'Promote all' })}</span>
                  </ActionButton>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderConsensusSection = (idx: number) => {
    const hasContent =
      decisions.length > 0 ||
      answeredQuestions.length > 0 ||
      conceptsAndHypotheses.length > 0;

    return (
      <section key="consensus" className="space-y-3">
        {renderSectionHeader(
          idx,
          L({ 'zh-CN': '已拍板共识与核心结论', 'zh-TW': '已拍板共識與核心結論', 'en-US': 'Confirmed consensus & takeaways' }),
          L({
            'zh-CN': `${decisions.length} 项决策 · ${answeredQuestions.length} 条实证结论`,
            'zh-TW': `${decisions.length} 項決策 · ${answeredQuestions.length} 條實證結論`,
            'en-US': `${decisions.length} decisions · ${answeredQuestions.length} evidenced answers`,
          }),
          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={onOpenCreateObject}
              className="text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              {L({ 'zh-CN': '+ 新建决策/概念', 'zh-TW': '+ 新增決策/概念', 'en-US': '+ New decision/concept' })}
            </button>
          </div>
        )}

        {!hasContent ? (
          <EmptyState
            description={L({
              'zh-CN': '目前还没有已确认的决策或有实证支撑的结论。挂载支撑材料到能力问题，或直接在 Cluster 内新建结构化决策。',
              'zh-TW': '目前還沒有已確認的決策或有實證支撐的結論。掛載支撐材料到能力問題，或直接在 Cluster 內新增結構化決策。',
              'en-US': 'No confirmed decisions or evidenced conclusions yet. Attach sources to key questions or create a structured decision inside this Cluster.',
            })}
            actionLabel={L({ 'zh-CN': '沉淀第一条决策', 'zh-TW': '沉澱第一條決策', 'en-US': 'Record first decision' })}
            onAction={onOpenCreateObject}
          />
        ) : (
          <div className="space-y-3">
            {/* 1. 核心决策（完整展示不截断） */}
            {decisions.map((dec) => {
              const evIds = [
                ...(dec.evidenceItemIds ?? []),
                ...(dec.relations?.map((r) => r.targetId) ?? []),
              ].filter((v, i, arr) => arr.indexOf(v) === i);
              return (
                <article
                  key={dec.id}
                  className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-2`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                      <span className="font-semibold" style={{ color: accentColor }}>
                        {L({ 'zh-CN': '已拍板决策', 'zh-TW': '已拍板決策', 'en-US': 'Confirmed decision' })}
                      </span>
                      {dec.axis && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {getAxisLabel(dec.axis, language)}
                            {L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{dec.sourceName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenObject(dec.id)}
                      className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <span>{L({ 'zh-CN': '查看对象', 'zh-TW': '檢視物件', 'en-US': 'View object' })}</span>
                      <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  </div>

                  <h3
                    className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]"
                    style={
                      isEditorial
                        ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
                        : undefined
                    }
                  >
                    {dec.title}
                  </h3>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                    {dec.summary}
                  </p>

                  {evIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '依据出处：', 'zh-TW': '依據出處：', 'en-US': 'Evidence:' })}
                      </span>
                      {evIds.map((eid) => {
                        const mat = allItems.find((i) => i.id === eid);
                        if (!mat) return null;
                        const inCluster = cluster.itemIds.includes(mat.id);
                        return (
                          <button
                            key={eid}
                            type="button"
                            onClick={() =>
                              inCluster ? onOpenSource(mat.id) : onOpenObject(mat.id)
                            }
                            className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                          >
                            <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                            <span>{mat.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}

            {/* 2. 已答能力问题结论（完整展示不截断） */}
            {answeredQuestions.map((q) => (
              <article
                key={q.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-2`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                    <span className="font-medium text-[var(--gsc-ink-primary)]">
                      {getAxisLabel(q.axis, language)}
                      {L({ 'zh-CN': '结论', 'zh-TW': '結論', 'en-US': ' conclusion' })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {L({
                        'zh-CN': `${q.supportingItemIds.length} 份实证支撑`,
                        'zh-TW': `${q.supportingItemIds.length} 份實證支撐`,
                        'en-US': `${q.supportingItemIds.length} supporting items`,
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQuestion(q.id)}
                    className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <span>{L({ 'zh-CN': '去修订', 'zh-TW': '去修訂', 'en-US': 'Revise' })}</span>
                    <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </div>

                <h3 className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                  {q.prompt}
                </h3>

                <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                  {q.answerSummary ||
                    L({
                      'zh-CN': '已挂载支撑材料，可点击右侧「去修订」补充一句话结论摘要。',
                      'zh-TW': '已掛載支撐材料，可點擊右側「去修訂」補充一句話結論摘要。',
                      'en-US': 'Supporting materials attached. Click "Revise" on the right to add a concise takeaway.',
                    })}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '支撑材料：', 'zh-TW': '支撐材料：', 'en-US': 'Sources:' })}
                  </span>
                  {q.supportingItemIds.map((sid) => {
                    const mat = allItems.find((i) => i.id === sid);
                    if (!mat) return null;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onOpenSource(sid)}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      >
                        <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                        <span>{mat.title}</span>
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}

            {/* 3. 核心概念与假设索引 */}
            {conceptsAndHypotheses.length > 0 && (
              <div className="pt-1 space-y-2">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `关联概念与待验证假设（${conceptsAndHypotheses.length}）`,
                    'zh-TW': `關聯概念與待驗證假設（${conceptsAndHypotheses.length}）`,
                    'en-US': `Linked concepts & hypotheses (${conceptsAndHypotheses.length})`,
                  })}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {conceptsAndHypotheses.map((obj) => (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => onOpenObject(obj.id)}
                      className={`${cardRadius} cf-card-interactive p-3 text-left cursor-pointer space-y-1`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                        <span>{obj.sourceType}</span>
                        {obj.axis && (
                          <span>
                            {getAxisLabel(obj.axis, language)}
                            {L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                        {obj.title}
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2 leading-relaxed">
                        {obj.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderPulseSection = (idx: number) => (
    <section key="pulse" className="space-y-3">
      {renderSectionHeader(
        idx,
        L({ 'zh-CN': '最近 Cluster 脉搏', 'zh-TW': '最近 Cluster 脈搏', 'en-US': 'Recent Cluster pulse' }),
        clusterEvents.length > 0
          ? L({ 'zh-CN': '接上上次离开时的上下文', 'zh-TW': '接上上次離開時的上下文', 'en-US': 'Pick up where you left off' })
          : L({ 'zh-CN': '暂无操作动态', 'zh-TW': '暫無操作動態', 'en-US': 'No recent activity' })
      )}
      {clusterEvents.length === 0 ? (
        <p className="text-[12px] text-[var(--gsc-ink-muted)]">
          {L({
            'zh-CN': '暂无轨迹记录。你在工作台里的导入、修订、起草与裁决都会记录在这里。',
            'zh-TW': '暫無軌跡記錄。你在工作台裡的匯入、修訂、起草與裁決都會記錄在這裡。',
            'en-US': 'No trace events yet. Imports, edits, drafts, and verdicts inside the workbench will appear here.',
          })}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--gsc-border)]">
          {clusterEvents.slice(0, 4).map((evt) => (
            <li
              key={evt.id}
              className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[13px]"
            >
              <span className="text-[var(--gsc-ink-primary)]">{evt.narrative}</span>
              <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums shrink-0">
                {evt.actorName} · {formatRelativeTime(evt.createdAt, language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const sectionMap: Record<ProjectHomeSectionId, (idx: number) => React.ReactNode> = {
    brief: renderBriefSection,
    actions: renderActionsSection,
    consensus: renderConsensusSection,
    pulse: renderPulseSection,
  };

  return (
    <div className={sectionGap}>
      {/* 实时预览提示条 */}
      {isPreviewingStyle && (
        <div
          className={`${cardRadius} border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
          style={{
            backgroundColor: accentSoft,
            borderColor: accentColor,
          }}
        >
          <div className="text-[12px] text-[var(--gsc-ink-primary)]">
            {language === 'en-US' ? (
              <>
                Live previewing “<span className="font-semibold">{presetInfo.label}</span>” home style (unsaved).
              </>
            ) : language === 'zh-TW' ? (
              <>
                正在即時預覽「<span className="font-semibold">{presetInfo.label}</span>」主頁風格，尚未寫入儲存。
              </>
            ) : (
              <>
                正在实时预览「<span className="font-semibold">{presetInfo.label}</span>」主页风格，尚未写入保存。
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ActionButton size="sm" variant="ghost" onClick={onCancelPreviewStyle}>
              {L({ 'zh-CN': '取消预览', 'zh-TW': '取消預覽', 'en-US': 'Cancel preview' })}
            </ActionButton>
            <ActionButton size="sm" variant="cf-primary" onClick={onApplyPreviewStyle}>
              <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{L({ 'zh-CN': '应用到此 Cluster', 'zh-TW': '套用到此 Cluster', 'en-US': 'Apply to Cluster' })}</span>
            </ActionButton>
          </div>
        </div>
      )}

      {homeStyle.sectionOrder.map((secId, index) => sectionMap[secId](index + 1))}
    </div>
  );
};
