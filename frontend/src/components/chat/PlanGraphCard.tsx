import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  GitBranch,
  History,
  MessageSquarePlus,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type {
  PlanDiffEntry,
  PlanNode,
  PlanPatchOp,
  PlanStageKind,
  PlanStageStatus,
  TaskCheckpoint,
} from '../../types/gsc';
import {
  computePlanDiffPreview,
  parseNaturalLanguagePatch,
} from '../../utils/planGraph';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton } from '../ui/Primitives';
import { IrreversibleGuardModal } from './IrreversibleGuardModal';

interface PlanGraphCardProps {
  chatId: string;
  blockId: string;
  planTitle?: string;
  planVersion?: number;
  authorizedAt?: string;
  authorizedBy?: string;
  nodes: PlanNode[];
  checkpoints?: TaskCheckpoint[];
  defaultExpanded?: boolean;
  externalFocusTrigger?: number;
}

export const PlanGraphCard: React.FC<PlanGraphCardProps> = ({
  chatId,
  blockId,
  planTitle,
  planVersion = 1,
  authorizedAt,
  authorizedBy,
  nodes,
  checkpoints = [],
  defaultExpanded = false,
  externalFocusTrigger = 0,
}) => {
  const { language, t } = useI18n();

  const kindLabel: Record<PlanStageKind, string> = useMemo(
    () =>
      pickLang(language, {
        'zh-CN': {
          collect: '采集检索',
          synthesize: '对比融合',
          compose: '组装草稿',
          confirm: '写前确认',
        },
        'zh-TW': {
          collect: '採集檢索',
          synthesize: '對比融合',
          compose: '組裝草稿',
          confirm: '寫前確認',
        },
        'en-US': {
          collect: 'Collect & retrieve',
          synthesize: 'Contrast & merge',
          compose: 'Compose draft',
          confirm: 'Pre-write confirm',
        },
      }),
    [language]
  );

  const statusLabel: Record<PlanStageStatus, string> = useMemo(
    () =>
      pickLang(language, {
        'zh-CN': {
          pending: '待执行',
          running: '执行中',
          awaiting_user: '待你审阅/确认',
          done: '已完成',
          failed: '已回退/中断',
        },
        'zh-TW': {
          pending: '待執行',
          running: '執行中',
          awaiting_user: '待你審閱/確認',
          done: '已完成',
          failed: '已回退/中斷',
        },
        'en-US': {
          pending: 'Pending',
          running: 'Running',
          awaiting_user: 'Awaiting review',
          done: 'Done',
          failed: 'Rolled back / failed',
        },
      }),
    [language]
  );

  const quickStagePresets = useMemo(
    () =>
      pickLang(language, {
        'zh-CN': [
          '这里不该直接融合，先按主题分类',
          '补充前置假设核对步骤',
          '上移优先级提前核验',
          '删除此阶段',
        ],
        'zh-TW': [
          '這裡不該直接融合，先按主題分類',
          '補充前置假設核對步驟',
          '上移優先級提前核驗',
          '刪除此階段',
        ],
        'en-US': [
          'Group by topic before merging here',
          'Add pre-assumption verification step',
          'Raise priority and verify earlier',
          'Remove this stage',
        ],
      }),
    [language]
  );

  // Default collapsed to phases (§5.1); expanded when user clicks or triggers "先审阅"
  const [cardExpanded, setCardExpanded] = useState(defaultExpanded);
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [activeCommentStageId, setActiveCommentStageId] = useState<string | null>(null);
  const [stageCommentText, setStageCommentText] = useState('');
  const [stagePreviewDiff, setStagePreviewDiff] = useState<{
    stageId: string;
    ops: PlanPatchOp[];
    diffs: PlanDiffEntry[];
    comment: string;
  } | null>(null);

  const [cardPatchText, setCardPatchText] = useState('');
  const [cardPreviewDiff, setCardPreviewDiff] = useState<{
    ops: PlanPatchOp[];
    diffs: PlanDiffEntry[];
    comment: string;
  } | null>(null);

  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const [guardStage, setGuardStage] = useState<PlanNode | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<TaskCheckpoint | null>(null);

  // When Check-in "先审阅" fires, open card & reveal first awaiting_user or pending stage without altering any data
  React.useEffect(() => {
    if (externalFocusTrigger > 0) {
      setCardExpanded(true);
      const focusNode =
        nodes.find((n) => n.status === 'awaiting_user' || n.status === 'running') ??
        nodes[0];
      if (focusNode) {
        setExpandedStages((prev) => ({ ...prev, [focusNode.id]: true }));
      }
    }
  }, [externalFocusTrigger, nodes]);

  const phaseGroups = useMemo(() => {
    const map = new Map<string, PlanNode[]>();
    nodes.forEach((n) => {
      const arr = map.get(n.phase) ?? [];
      arr.push(n);
      map.set(n.phase, arr);
    });
    return Array.from(map.entries());
  }, [nodes]);

  const completedCount = nodes.filter((n) => n.status === 'done').length;

  const toggleStage = (stageId: string) => {
    setExpandedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const openStageComment = (stageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedStages((prev) => ({ ...prev, [stageId]: true }));
    if (activeCommentStageId === stageId) {
      setActiveCommentStageId(null);
      setStagePreviewDiff(null);
      setStageCommentText('');
      return;
    }
    setActiveCommentStageId(stageId);
    setStageCommentText('');
    setStagePreviewDiff(null);
  };

  const handleStageCommentChange = (stageId: string, val: string) => {
    setStageCommentText(val);
    if (!val.trim()) {
      setStagePreviewDiff(null);
      return;
    }
    const ops = parseNaturalLanguagePatch(val, nodes, stageId, language);
    const diffs = computePlanDiffPreview(nodes, ops, language);
    setStagePreviewDiff({ stageId, ops, diffs, comment: val.trim() });
  };

  const commitStagePatch = () => {
    if (!stagePreviewDiff) return;
    gscActions.applyPlanPatch(
      chatId,
      blockId,
      stagePreviewDiff.ops,
      stagePreviewDiff.comment,
      stagePreviewDiff.stageId
    );
    setActiveCommentStageId(null);
    setStageCommentText('');
    setStagePreviewDiff(null);
  };

  const handleCardPatchChange = (val: string) => {
    setCardPatchText(val);
    if (!val.trim()) {
      setCardPreviewDiff(null);
      return;
    }
    const ops = parseNaturalLanguagePatch(val, nodes, undefined, language);
    const diffs = computePlanDiffPreview(nodes, ops, language);
    setCardPreviewDiff({ ops, diffs, comment: val.trim() });
  };

  const commitCardPatch = () => {
    if (!cardPreviewDiff) return;
    gscActions.applyPlanPatch(chatId, blockId, cardPreviewDiff.ops, cardPreviewDiff.comment);
    setCardPatchText('');
    setCardPreviewDiff(null);
  };

  const renderDiffBlock = (diffs: PlanDiffEntry[]) => (
    <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 space-y-2 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
        <span>
          {pickLang(language, {
            'zh-CN': '计划变更 Diff 预览（确认后生效）',
            'zh-TW': '計劃變更 Diff 預覽（確認後生效）',
            'en-US': 'Plan diff preview (takes effect on confirmation)',
          })}
        </span>
        {diffs.some((d) => d.requiresProposal) && (
          <span className="text-[var(--gsc-tau)]">
            {pickLang(language, {
              'zh-CN': '含已确认阶段变更 · 将生成待裁决提案',
              'zh-TW': '含已確認階段變更 · 將生成待裁決提案',
              'en-US': 'Includes confirmed stage edit · Will emit proposal',
            })}
          </span>
        )}
      </div>
      <div className="space-y-2">
        {diffs.map((d) => (
          <div key={d.opId} className="space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)]">
              <span
                className={`font-mono-tabular font-semibold ${
                  d.op === 'add_stage'
                    ? 'text-[var(--gsc-emerald)]'
                    : d.op === 'remove_stage'
                    ? 'text-[var(--gsc-crimson)]'
                    : 'text-[var(--cf-orange)]'
                }`}
              >
                {d.op === 'add_stage' ? '+' : d.op === 'remove_stage' ? '−' : '~'}
              </span>
              <span>{d.stageName}</span>
              <span className="text-[11px] text-[var(--gsc-ink-muted)]">· {d.phase}</span>
            </div>
            <div className="pl-4 space-y-1">
              {d.fieldChanges.map((fc, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                  <span className="text-[var(--gsc-ink-muted)]">{fc.field}：</span>
                  {fc.before && (
                    <span className="rounded-[4px] bg-[var(--gsc-crimson-soft)] px-1.5 py-0.5 text-[var(--gsc-crimson)] line-through">
                      - {fc.before}
                    </span>
                  )}
                  {fc.after && (
                    <span className="rounded-[4px] bg-[var(--gsc-emerald-soft)] px-1.5 py-0.5 text-[var(--gsc-emerald)] font-medium">
                      + {fc.after}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-2.5">
      {/* Top accordion toggle bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCardExpanded((v) => !v)}
          aria-expanded={cardExpanded}
          className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer min-w-0"
        >
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              cardExpanded ? 'rotate-90' : 'rotate-0'
            }`}
            strokeWidth={1.7}
          />
          <span className="truncate font-medium text-[var(--gsc-ink-primary)]">
            {planTitle || t.chat.planGraphTitle}
          </span>
          <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
            {pickLang(language, {
              'zh-CN': `· v${planVersion} · ${phaseGroups.length} 阶段组 · ${completedCount}/${nodes.length} 已完成`,
              'zh-TW': `· v${planVersion} · ${phaseGroups.length} 階段組 · ${completedCount}/${nodes.length} 已完成`,
              'en-US': `· v${planVersion} · ${phaseGroups.length} phases · ${completedCount}/${nodes.length} done`,
            })}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {checkpoints.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCardExpanded(true);
                setShowCheckpoints((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap"
            >
              <History className="h-3 w-3" />
              <span className="font-mono-tabular">
                {pickLang(language, {
                  'zh-CN': `${checkpoints.length} 检查点`,
                  'zh-TW': `${checkpoints.length} 檢查點`,
                  'en-US': `${checkpoints.length} checkpoints`,
                })}
              </span>
            </button>
          )}

          {!authorizedAt ? (
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => gscActions.authorizePlanExecution(chatId, blockId)}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>
                {pickLang(language, {
                  'zh-CN': '授权执行',
                  'zh-TW': '授權執行',
                  'en-US': 'Authorize',
                })}
              </span>
            </ActionButton>
          ) : (
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-emerald)] whitespace-nowrap">
              {pickLang(language, {
                'zh-CN': `✓ ${authorizedBy ?? 'Ceaser'} 已授权`,
                'zh-TW': `✓ ${authorizedBy ?? 'Ceaser'} 已授權`,
                'en-US': `✓ Authorized by ${authorizedBy ?? 'Ceaser'}`,
              })}
            </span>
          )}
        </div>
      </div>

      {/* Collapsed Phase Overview Strip (always accessible in 1 glance) */}
      {!cardExpanded && (
        <div
          onClick={() => setCardExpanded(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCardExpanded(true);
            }
          }}
          className="cf-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:border-[var(--gsc-border-strong)] transition-colors"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--gsc-ink-secondary)]">
            {phaseGroups.map(([phaseName, phaseNodes], pIdx) => {
              const doneInPhase = phaseNodes.filter((n) => n.status === 'done').length;
              return (
                <span key={phaseName} className="inline-flex items-center gap-1.5">
                  {pIdx > 0 && (
                    <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                      →
                    </span>
                  )}
                  <span className="font-medium text-[var(--gsc-ink-primary)]">{phaseName}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                    ({doneInPhase}/{phaseNodes.length})
                  </span>
                </span>
              );
            })}
          </div>
          <span className="text-[11.5px] text-[var(--cf-blue)] font-medium whitespace-nowrap">
            {pickLang(language, {
              'zh-CN': '展开节点审阅与批注 →',
              'zh-TW': '展開節點審閱與批註 →',
              'en-US': 'Expand to review & annotate →',
            })}
          </span>
        </div>
      )}

      {/* Expanded Hierarchical Plan Graph */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          cardExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
        aria-hidden={!cardExpanded}
      >
        <div className="overflow-hidden min-h-0">
          <div className="cf-panel p-3.5 space-y-3.5">
            {/* Progress segmented strip */}
            <div className="flex gap-1">
              {nodes.map((n) => (
                <div
                  key={n.id}
                  className="h-1 flex-1 rounded-[2px] transition-colors"
                  style={{
                    backgroundColor:
                      n.status === 'done'
                        ? 'var(--gsc-emerald)'
                        : n.status === 'awaiting_user'
                        ? 'var(--gsc-tau)'
                        : n.status === 'running'
                        ? 'var(--cf-orange)'
                        : n.status === 'failed'
                        ? 'var(--gsc-crimson)'
                        : 'var(--gsc-border)',
                  }}
                />
              ))}
            </div>

            {/* V3.3 Checkpoint Timeline Drawer */}
            {showCheckpoints && checkpoints.length > 0 && (
              <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--cf-blue)]" />
                    {pickLang(language, {
                      'zh-CN': '阶段检查点与恢复快照（Task-State VM）',
                      'zh-TW': '階段檢查點與恢復快照（Task-State VM）',
                      'en-US': 'Stage Checkpoints & Snapshots (Task-State VM)',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCheckpoints(false)}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer text-[11px]"
                  >
                    {pickLang(language, {
                      'zh-CN': '收起',
                      'zh-TW': '收起',
                      'en-US': 'Collapse',
                    })}
                  </button>
                </div>
                <div className="divide-y divide-[var(--gsc-border-subtle)] max-h-44 overflow-y-auto">
                  {checkpoints.slice().reverse().map((cp) => (
                    <div
                      key={cp.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-[11.5px]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <code className="font-mono-tabular text-[11px] text-[var(--cf-blue)]">
                            #{cp.stateHash}
                          </code>
                          <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                            {cp.stageName}
                          </span>
                          <span className="text-[var(--gsc-ink-muted)]">· {cp.label}</span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {formatRelativeTime(cp.createdAt, language)} ·{' '}
                          {cp.reversible
                            ? pickLang(language, {
                                'zh-CN': '可逆检查点',
                                'zh-TW': '可逆檢查點',
                                'en-US': 'Reversible checkpoint',
                              })
                            : pickLang(language, {
                                'zh-CN': '不可逆动作前快照',
                                'zh-TW': '不可逆動作前快照',
                                'en-US': 'Pre-irreversible snapshot',
                              })}
                        </div>
                      </div>

                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => setRollbackTarget(cp)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>
                          {pickLang(language, {
                            'zh-CN': '回滚至此',
                            'zh-TW': '回滾至此',
                            'en-US': 'Rollback',
                          })}
                        </span>
                      </ActionButton>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Phase -> Stage 2-Level Hierarchy (depth <= 2) */}
            <div className="space-y-3">
              {phaseGroups.map(([phaseName, phaseNodes]) => (
                <div key={phaseName} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)]">
                    <span>{phaseName}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                      {phaseNodes.filter((n) => n.status === 'done').length}/{phaseNodes.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--gsc-border-subtle)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] overflow-hidden">
                    {phaseNodes.map((node, sIdx) => {
                      const isStageOpen = Boolean(expandedStages[node.id]);
                      const isCommenting = activeCommentStageId === node.id;
                      const commentCount = node.comments?.length ?? 0;

                      return (
                        <div key={node.id} className="transition-colors">
                          {/* Stage Summary Row (Click 1: expand assumption/acceptance/steps) */}
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 hover:bg-[var(--gsc-surface-muted)]/45">
                            <button
                              type="button"
                              onClick={() => toggleStage(node.id)}
                              aria-expanded={isStageOpen}
                              className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              {isStageOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)]" />
                              )}
                              <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                0{sIdx + 1}
                              </span>
                              <span
                                className={`text-[12.5px] truncate ${
                                  node.status === 'done'
                                    ? 'font-medium text-[var(--gsc-ink-secondary)]'
                                    : node.status === 'awaiting_user'
                                    ? 'font-semibold text-[var(--gsc-tau)]'
                                    : node.status === 'failed'
                                    ? 'line-through text-[var(--gsc-crimson)]'
                                    : 'font-semibold text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {node.name}
                              </span>
                              <span className="hidden sm:inline text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                · {kindLabel[node.kind]}
                              </span>
                              {node.reversible === false && (
                                <span className="text-[11px] font-medium text-[var(--gsc-crimson)] shrink-0">
                                  {pickLang(language, {
                                    'zh-CN': '· 不可逆',
                                    'zh-TW': '· 不可逆',
                                    'en-US': '· Irreversible',
                                  })}
                                </span>
                              )}
                              {commentCount > 0 && (
                                <span className="font-mono-tabular text-[11px] text-[var(--cf-blue)] shrink-0">
                                  {pickLang(language, {
                                    'zh-CN': `· ${commentCount} 条批注`,
                                    'zh-TW': `· ${commentCount} 條批註`,
                                    'en-US': `· ${commentCount} notes`,
                                  })}
                                </span>
                              )}
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-medium whitespace-nowrap ${
                                  node.status === 'done'
                                    ? 'text-[var(--gsc-emerald)]'
                                    : node.status === 'awaiting_user'
                                    ? 'text-[var(--gsc-tau)]'
                                    : node.status === 'running'
                                    ? 'text-[var(--cf-orange)]'
                                    : node.status === 'failed'
                                    ? 'text-[var(--gsc-crimson)]'
                                    : 'text-[var(--gsc-ink-muted)]'
                                }`}
                              >
                                {statusLabel[node.status]}
                              </span>

                              {/* Click 2 (or direct 1-click): In-node comment box trigger */}
                              <button
                                type="button"
                                onClick={(e) => openStageComment(node.id, e)}
                                className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                                  isCommenting
                                    ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                                    : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/70 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                <MessageSquarePlus className="h-3 w-3" />
                                <span>{t.chat.planEditStageComment}</span>
                              </button>
                            </div>
                          </div>

                          {/* Expanded Stage Details (Assumption + Acceptance + Steps + In-node Comment) */}
                          {isStageOpen && (
                            <div className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 px-3.5 py-3 space-y-3 text-[12px]">
                              {/* Assumption */}
                              {node.assumption && (
                                <div className="rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 space-y-0.5">
                                  <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                    {pickLang(language, {
                                      'zh-CN': '前置假设（可评论或推翻）',
                                      'zh-TW': '前置假設（可評論或推翻）',
                                      'en-US': 'Assumption (comment or challenge)',
                                    })}
                                  </div>
                                  <p className="text-[12.5px] text-[var(--gsc-ink-primary)] leading-relaxed">
                                    {node.assumption}
                                  </p>
                                </div>
                              )}

                              {/* Acceptance Criteria Checkbox */}
                              {node.acceptance && (
                                <label className="flex items-start gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(node.acceptanceChecked)}
                                    onChange={() =>
                                      gscActions.toggleStageAcceptance(
                                        chatId,
                                        blockId,
                                        node.id
                                      )
                                    }
                                    className="mt-0.5 h-3.5 w-3.5 accent-[var(--gsc-emerald)] cursor-pointer"
                                  />
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                      {pickLang(language, {
                                        'zh-CN': '验收标准',
                                        'zh-TW': '驗收標準',
                                        'en-US': 'Acceptance criteria',
                                      })}
                                    </div>
                                    <div
                                      className={`text-[12px] ${
                                        node.acceptanceChecked
                                          ? 'line-through text-[var(--gsc-ink-muted)]'
                                          : 'text-[var(--gsc-ink-primary)]'
                                      }`}
                                    >
                                      {node.acceptance}
                                    </div>
                                  </div>
                                </label>
                              )}

                              {/* Plain-text steps (not tree nodes, max 8) */}
                              {node.steps.length > 0 && (
                                <ul className="space-y-1 pl-1">
                                  {node.steps.map((stepText, idx) => (
                                    <li
                                      key={idx}
                                      className="flex items-start gap-2 text-[12px] text-[var(--gsc-ink-secondary)]"
                                    >
                                      <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                                        {idx + 1}.
                                      </span>
                                      <span>{stepText}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {/* Existing Stage Comments */}
                              {node.comments && node.comments.length > 0 && (
                                <div className="space-y-1 pt-1">
                                  <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                    {pickLang(language, {
                                      'zh-CN': '节点审阅批注记录',
                                      'zh-TW': '節點審閱批註記錄',
                                      'en-US': 'Stage review comments',
                                    })}
                                  </div>
                                  {node.comments.map((cm) => (
                                    <div
                                      key={cm.id}
                                      className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1.5 text-[11.5px] flex items-center justify-between gap-2"
                                    >
                                      <span className="text-[var(--gsc-ink-primary)]">
                                        <strong className="font-medium mr-1.5">
                                          {cm.authorName}：
                                        </strong>
                                        {cm.body}
                                      </span>
                                      <span className="font-mono-tabular text-[10.5px] text-[var(--gsc-ink-muted)] shrink-0">
                                        {formatRelativeTime(cm.createdAt, language)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Stage Action Row */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                  {node.checkpointId
                                    ? pickLang(language, {
                                        'zh-CN': `检查点 ${node.checkpointId.slice(-6)}`,
                                        'zh-TW': `檢查點 ${node.checkpointId.slice(-6)}`,
                                        'en-US': `Checkpoint ${node.checkpointId.slice(-6)}`,
                                      })
                                    : pickLang(language, {
                                        'zh-CN': '未生成检查点',
                                        'zh-TW': '未生成檢查點',
                                        'en-US': 'No checkpoint yet',
                                      })}
                                  {node.updatedBy
                                    ? pickLang(language, {
                                        'zh-CN': ` · 由 ${node.updatedBy} 修订`,
                                        'zh-TW': ` · 由 ${node.updatedBy} 修訂`,
                                        'en-US': ` · Edited by ${node.updatedBy}`,
                                      })
                                    : ''}
                                </div>

                                <div className="flex items-center gap-2">
                                  {node.status !== 'done' && (
                                    <ActionButton
                                      size="sm"
                                      variant={
                                        node.reversible === false ? 'danger' : 'outline'
                                      }
                                      onClick={() => {
                                        if (node.reversible === false) {
                                          setGuardStage(node);
                                        } else {
                                          gscActions.advancePlanStage(
                                            chatId,
                                            blockId,
                                            node.id
                                          );
                                        }
                                      }}
                                    >
                                      <Play className="h-3 w-3" />
                                      <span>
                                        {node.status === 'pending'
                                          ? pickLang(language, {
                                              'zh-CN': '执行此阶段',
                                              'zh-TW': '執行此階段',
                                              'en-US': 'Run stage',
                                            })
                                          : pickLang(language, {
                                              'zh-CN': '标记阶段完成',
                                              'zh-TW': '標記階段完成',
                                              'en-US': 'Mark done',
                                            })}
                                      </span>
                                    </ActionButton>
                                  )}
                                </div>
                              </div>

                              {/* Inline In-Node Comment Box + Diff Preview (Confirmed Decision 3) */}
                              {isCommenting && (
                                <div className="rounded-[10px] border border-[var(--cf-orange)]/45 bg-[var(--gsc-surface)] p-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--gsc-ink-primary)]">
                                    <span>
                                      {pickLang(language, {
                                        'zh-CN': `针对「${node.name}」提出修改意见或推翻假设`,
                                        'zh-TW': `針對「${node.name}」提出修改意見或推翻假設`,
                                        'en-US': `Suggest edit or challenge assumption on "${node.name}"`,
                                      })}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveCommentStageId(null);
                                        setStagePreviewDiff(null);
                                      }}
                                      className="text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                    >
                                      {t.common.close}
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5">
                                    {quickStagePresets.map((preset) => (
                                      <button
                                        key={preset}
                                        type="button"
                                        onClick={() =>
                                          handleStageCommentChange(node.id, preset)
                                        }
                                        className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                      >
                                        {preset}
                                      </button>
                                    ))}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      autoFocus
                                      value={stageCommentText}
                                      onChange={(e) =>
                                        handleStageCommentChange(node.id, e.target.value)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && stagePreviewDiff) {
                                          e.preventDefault();
                                          commitStagePatch();
                                        }
                                      }}
                                      placeholder={pickLang(language, {
                                        'zh-CN': '例如：这里不该先融合，先按主题分类…',
                                        'zh-TW': '例如：這裡不該先融合，先按主題分類…',
                                        'en-US': 'e.g. Group by topic before merging here…',
                                      })}
                                      className="cf-input-well h-8 flex-1 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12px] text-[var(--gsc-ink-primary)]"
                                    />
                                    <ActionButton
                                      size="sm"
                                      variant="cf-primary"
                                      disabled={!stagePreviewDiff}
                                      onClick={commitStagePatch}
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>
                                        {stagePreviewDiff?.diffs.some(
                                          (d) => d.requiresProposal
                                        )
                                          ? pickLang(language, {
                                              'zh-CN': '生成修订提案',
                                              'zh-TW': '生成修訂提案',
                                              'en-US': 'Create revision proposal',
                                            })
                                          : t.chat.planConfirmPatch}
                                      </span>
                                    </ActionButton>
                                  </div>

                                  {stagePreviewDiff &&
                                    stagePreviewDiff.stageId === node.id &&
                                    renderDiffBlock(stagePreviewDiff.diffs)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Card-level Natural Language PATCH: "还有想添加的？" (§5.3) */}
            <div className="pt-1 space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={cardPatchText}
                    onChange={(e) => handleCardPatchChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && cardPreviewDiff) {
                        e.preventDefault();
                        commitCardPatch();
                      }
                    }}
                    placeholder={t.chat.planAddMorePlaceholder}
                    className="cf-input-well h-8 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-3 pr-3 text-[12px] text-[var(--gsc-ink-primary)]"
                  />
                </div>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  disabled={!cardPreviewDiff}
                  onClick={commitCardPatch}
                >
                  <Plus className="h-3 w-3" />
                  <span>{t.chat.planConfirmPatch}</span>
                </ActionButton>
              </div>

              {cardPreviewDiff && renderDiffBlock(cardPreviewDiff.diffs)}
            </div>
          </div>
        </div>
      </div>

      {/* V3.3 Irreversible Stage Confirmation Modal */}
      <IrreversibleGuardModal
        open={Boolean(guardStage)}
        title={pickLang(language, {
          'zh-CN': '确认执行不可逆阶段',
          'zh-TW': '確認執行不可逆階段',
          'en-US': 'Confirm irreversible stage',
        })}
        targetLabel={guardStage?.name ?? ''}
        impactDescription={
          guardStage?.assumption ||
          pickLang(language, {
            'zh-CN': '该阶段标注为不可逆（reversible = false），执行后将创建正式写入提案或落库动作。系统已在执行前自动保存检查点快照。',
            'zh-TW': '該階段標註為不可逆（reversible = false），執行後將建立正式寫入提案或落庫動作。系統已在執行前自動保存檢查點快照。',
            'en-US': 'This stage is marked irreversible (reversible = false). Running it emits a formal write proposal or persistence action. A checkpoint snapshot has been saved.',
          })
        }
        onCancel={() => setGuardStage(null)}
        onConfirm={() => {
          if (guardStage) {
            gscActions.advancePlanStage(chatId, blockId, guardStage.id, true);
          }
          setGuardStage(null);
        }}
      />

      {/* Checkpoint Rollback Confirmation Modal */}
      <IrreversibleGuardModal
        open={Boolean(rollbackTarget)}
        title={t.chat.planRollbackCheckpoint}
        targetLabel={
          rollbackTarget
            ? `#${rollbackTarget.stateHash} · ${rollbackTarget.stageName}`
            : ''
        }
        impactDescription={pickLang(language, {
          'zh-CN': '回滚将把计划图阶段状态与关联未提交界面表单恢复至该检查点快照，并在消息流中写入一条可追溯撤回记录。',
          'zh-TW': '回滾將把計劃圖階段狀態與關聯未提交介面表單恢復至該檢查點快照，並在訊息流中寫入一條可追溯撤回記錄。',
          'en-US': 'Rolling back restores stage statuses and unsubmitted UI forms to this checkpoint snapshot, recording a traceable undo entry in the thread.',
        })}
        confirmButtonLabel={pickLang(language, {
          'zh-CN': '确认回滚至此快照',
          'zh-TW': '確認回滾至此快照',
          'en-US': 'Confirm rollback to snapshot',
        })}
        onCancel={() => setRollbackTarget(null)}
        onConfirm={() => {
          if (rollbackTarget) {
            gscActions.rollbackToCheckpoint(chatId, rollbackTarget.id);
          }
          setRollbackTarget(null);
        }}
      />

      {/* Tiny inline helper icon check to avoid unused import warnings if AlertTriangle only used inside child */}
      {nodes.some((n) => n.status === 'failed') && (
        <div className="flex items-center justify-between rounded-[8px] border border-[var(--gsc-crimson)]/35 bg-[var(--gsc-crimson-soft)]/45 px-3 py-2 text-[12px]">
          <span className="inline-flex items-center gap-1.5 text-[var(--gsc-crimson)] font-medium">
            <AlertTriangle className="h-3.5 w-3.5" />
            {pickLang(language, {
              'zh-CN': '检测到阶段异常中断，可通过上方检查点快速回滚',
              'zh-TW': '偵測到階段異常中斷，可透過上方檢查點快速回滾',
              'en-US': 'Stage interruption detected. Roll back quickly using a checkpoint above.',
            })}
          </span>
          {checkpoints.length > 0 && (
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setRollbackTarget(checkpoints[checkpoints.length - 1])}
            >
              <RotateCcw className="h-3 w-3" />
              <span>
                {pickLang(language, {
                  'zh-CN': '回滚至最近检查点',
                  'zh-TW': '回滾至最近檢查點',
                  'en-US': 'Rollback to latest checkpoint',
                })}
              </span>
            </ActionButton>
          )}
        </div>
      )}
    </div>
  );
};
