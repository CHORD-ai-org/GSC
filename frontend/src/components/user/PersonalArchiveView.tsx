import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  History,
  MessageSquarePlus,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  PersonalTopicCategory,
  PortraitFragmentKind,
  Proposal,
  UserCanvasFragment,
} from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, emitTactileToast, useInertialScroll } from '../ui/Primitives';
import {
  getFragmentEvidenceIds,
  getOriginLabel,
  getPersonalTopicCategories,
  getStatusLabel,
  resolveFragmentCategory,
  resolveFragmentOrigin,
  resolveFragmentStatus,
} from './personalModelHelpers';

export type ArchiveSectionId = 'overview' | PersonalTopicCategory | 'evolution';

interface PersonalArchiveViewProps {
  activeSection: ArchiveSectionId;
  onChangeSection: (section: ArchiveSectionId) => void;
  selectedFragmentId: string | null;
  onSelectFragment: (id: string) => void;
  onOpenCreate: (kind?: PortraitFragmentKind, category?: PersonalTopicCategory) => void;
  onOpenVerdictModal: (proposal: Proposal) => void;
}

const OrbitalModelGraphic: React.FC = () => (
  <svg
    width="148"
    height="132"
    viewBox="0 0 148 132"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-85"
  >
    <circle
      cx="74"
      cy="66"
      r="50"
      stroke="var(--gsc-border-strong)"
      strokeWidth="1"
      strokeDasharray="3 4"
    />
    <ellipse
      cx="74"
      cy="66"
      rx="58"
      ry="24"
      transform="rotate(-24 74 66)"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="1"
      strokeOpacity="0.45"
    />
    <ellipse
      cx="74"
      cy="66"
      rx="46"
      ry="20"
      transform="rotate(32 74 66)"
      stroke="var(--gsc-emerald)"
      strokeWidth="1.15"
      strokeOpacity="0.65"
    />
    <circle cx="74" cy="66" r="14" stroke="var(--gsc-border-strong)" strokeWidth="1" />
    <circle cx="74" cy="66" r="3.5" fill="var(--gsc-ink-primary)" />
    <circle cx="116" cy="45" r="3" fill="var(--gsc-emerald)" />
    <circle cx="34" cy="84" r="2.5" fill="var(--cf-blue)" />
    <circle cx="88" cy="20" r="2.5" fill="var(--gsc-tau)" />
    <line
      x1="74"
      y1="66"
      x2="116"
      y2="45"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="0.9"
      strokeOpacity="0.4"
    />
    <line
      x1="74"
      y1="66"
      x2="34"
      y2="84"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="0.9"
      strokeOpacity="0.4"
    />
  </svg>
);

export const PersonalArchiveView: React.FC<PersonalArchiveViewProps> = ({
  activeSection,
  onChangeSection,
  selectedFragmentId,
  onSelectFragment,
  onOpenCreate,
  onOpenVerdictModal,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const scrollRef = useRef<HTMLDivElement>(null);
  useInertialScroll(scrollRef, { axis: 'y', damping: 4.8 });

  const [portraitEvidenceOpen, setPortraitEvidenceOpen] = useState(false);

  const topicCategories = useMemo(
    () => getPersonalTopicCategories(language),
    [language]
  );

  const currentUser = useMemo(
    () => store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0],
    [store.users, store.loggedInUserId]
  );

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  const itemsById = useMemo(
    () => new Map(activeItems.map((it) => [it.id, it])),
    [activeItems]
  );

  const nonRejectedFragments = useMemo(
    () =>
      store.canvasFragments.filter(
        (f) => resolveFragmentStatus(f) !== 'rejected'
      ),
    [store.canvasFragments]
  );

  const confirmedFragments = useMemo(
    () =>
      nonRejectedFragments.filter(
        (f) => !f.isPlaceholder && resolveFragmentStatus(f) === 'confirmed'
      ),
    [nonRejectedFragments]
  );

  const proposedFragments = useMemo(
    () =>
      nonRejectedFragments.filter(
        (f) => resolveFragmentStatus(f) === 'proposed'
      ),
    [nonRejectedFragments]
  );

  const pendingPortraitProposals = useMemo(
    () =>
      store.proposals.filter(
        (p) => p.type === 'portrait' && p.status === 'pending'
      ),
    [store.proposals]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<PersonalTopicCategory, number> = {
      interests: 0,
      goals: 0,
      preferences: 0,
      patterns: 0,
      background: 0,
    };
    nonRejectedFragments.forEach((f) => {
      map[resolveFragmentCategory(f)] += 1;
    });
    return map;
  }, [nonRejectedFragments]);

  // Synthesize dynamic editorial Personal Portrait prose from live confirmed fragments
  const portraitSynthesis = useMemo(() => {
    const interests = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'interests'
    );
    const goals = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'goals'
    );
    const prefs = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'preferences'
    );
    const connectedAgents = new Set<string>();
    confirmedFragments.forEach((f) =>
      (f.agentAccess ?? []).forEach((a) => connectedAgents.add(a))
    );

    const interestPhrase =
      interests.length > 0
        ? interests
            .slice(0, 2)
            .map((f) => f.title || f.assertion.slice(0, 16))
            .join(language === 'en-US' ? ' & ' : ' 与 ')
        : L({
            'zh-CN': '知识工作流与上下文设计',
            'zh-TW': '知識工作流與上下文設計',
            'en-US': 'knowledge workflows & context design',
          });
    const goalPhrase =
      goals.length > 0
        ? goals[0].title || goals[0].assertion.slice(0, 24)
        : L({
            'zh-CN': '推动可验证的产品决策',
            'zh-TW': '推動可驗證的產品決策',
            'en-US': 'verifiable product decisions',
          });
    const prefPhrase =
      prefs.length > 0
        ? prefs[0].title || prefs[0].assertion.slice(0, 22)
        : L({
            'zh-CN': '所有变更均需你亲自确认生效',
            'zh-TW': '所有變更均需你親自確認生效',
            'en-US': 'explicit confirmation before any change takes effect',
          });
    const userName = currentUser?.name ?? 'Ceaser';
    const agentCount = connectedAgents.size || 1;

    return {
      lead: L({
        'zh-CN': `${userName} 近期持续聚焦于「${interestPhrase}」，当前核心推进围绕「${goalPhrase}」展开。`,
        'zh-TW': `${userName} 近期持續聚焦於「${interestPhrase}」，當前核心推進圍繞「${goalPhrase}」展開。`,
        'en-US': `${userName} has been focusing on "${interestPhrase}", with primary execution centered around "${goalPhrase}".`,
      }),
      body: L({
        'zh-CN': `在日常协作方式上，你明确要求遵守「${prefPhrase}」原则——偏好先看见原始依据与核心分歧点，再做决策。目前已有 ${confirmedFragments.length} 条已确认理解正在为 ${agentCount} 个已授权 Agent 提供可追溯的上下文基线。`,
        'zh-TW': `在日常協作方式上，你明確要求遵守「${prefPhrase}」原則——偏好先看見原始依據與核心分歧點，再做決策。目前已有 ${confirmedFragments.length} 條已確認理解正在為 ${agentCount} 個已授權 Agent 提供可追溯的上下文基線。`,
        'en-US': `In day-to-day collaboration, you require "${prefPhrase}" — reviewing primary evidence and key divergences before deciding. ${confirmedFragments.length} confirmed insights currently anchor a traceable baseline for ${agentCount} authorized Agent(s).`,
      }),
      supportingNodes: confirmedFragments.slice(0, 4),
    };
  }, [confirmedFragments, currentUser, language]);

  // Chronological Evolution History combining fragment logs and TraceEvents
  const timelineEvents = useMemo(() => {
    const rows: Array<{
      id: string;
      timestamp: string;
      title: string;
      detail: string;
      status: string;
      fragmentId?: string;
    }> = [];

    store.canvasFragments.forEach((f) => {
      (f.historyLog ?? []).forEach((h) => {
        rows.push({
          id: h.id,
          timestamp: h.timestamp,
          title: f.title || f.assertion.slice(0, 24),
          detail: h.event,
          status: h.status,
          fragmentId: f.id,
        });
      });
    });

    store.events
      .filter(
        (e) =>
          e.narrative.includes('画像') ||
          e.narrative.includes('Personal Model') ||
          e.narrative.includes('红线')
      )
      .slice(0, 8)
      .forEach((e) => {
        rows.push({
          id: e.id,
          timestamp: e.createdAt,
          title: e.actorName,
          detail: e.narrative,
          status: 'confirmed',
        });
      });

    return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [store.canvasFragments, store.events]);

  const visibleCategories = useMemo(() => {
    if (activeSection === 'overview') return topicCategories;
    if (activeSection === 'evolution') return [];
    return topicCategories.filter((c) => c.id === activeSection);
  }, [activeSection, topicCategories]);

  const handleCalibrateWithCompanion = () => {
    const prompt = L({
      'zh-CN': `对照我的 Personal Model（当前 ${confirmedFragments.length} 条已确认理解、${proposedFragments.length} 条候选理解），帮我检视是否有已过时的假设需要归档，或哪些兴趣之间存在未建立的新关联。`,
      'zh-TW': `對照我的 Personal Model（當前 ${confirmedFragments.length} 條已確認理解、${proposedFragments.length} 條候選理解），幫我檢視是否有已過時的假設需要歸檔，或哪些興趣之間存在未建立的新關聯。`,
      'en-US': `Review my Personal Model (${confirmedFragments.length} confirmed insights, ${proposedFragments.length} proposed) and check for outdated assumptions to archive or unlinked interests.`,
    });
    const newId = gscActions.startChatFromPrompt(prompt);
    navigate(`/chat/${newId}`);
  };

  const renderFragmentRow = (frag: UserCanvasFragment) => {
    const status = resolveFragmentStatus(frag);
    const origin = resolveFragmentOrigin(frag);
    const evidenceIds = getFragmentEvidenceIds(frag);
    const primaryItem = evidenceIds[0] ? itemsById.get(evidenceIds[0]) : undefined;
    const isSelected = selectedFragmentId === frag.id;
    const agentCount = frag.agentAccess?.length ?? 0;

    return (
      <div
        key={frag.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectFragment(frag.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectFragment(frag.id);
          }
        }}
        className={`group flex flex-col sm:flex-row sm:items-start justify-between gap-3 px-5 py-4 transition-colors cursor-pointer ${
          isSelected
            ? 'bg-[var(--gsc-surface-muted)]/75'
            : 'hover:bg-[var(--gsc-surface-muted)]/40'
        } ${frag.isPlaceholder ? 'opacity-85' : ''}`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Quiet typographic kicker (no pills) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
            <span
              className={`font-semibold ${
                status === 'confirmed'
                  ? 'text-[var(--gsc-emerald)]'
                  : status === 'proposed'
                  ? 'text-[var(--gsc-tau)]'
                  : 'text-[var(--gsc-amber)]'
              }`}
            >
              {getStatusLabel(status, language)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{getOriginLabel(origin, language)}</span>
            <span aria-hidden="true">·</span>
            <span>{frag.clusterLabel}</span>
            {frag.updatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatRelativeTime(frag.updatedAt, language)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {frag.kind === 'rule' && (
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" />
            )}
            <h4 className="text-[14px] font-bold text-[var(--gsc-ink-primary)] leading-snug">
              {frag.title || frag.assertion.slice(0, 26)}
            </h4>
          </div>

          <p className="text-[13px] leading-relaxed text-[var(--gsc-ink-secondary)]">
            {frag.assertion}
          </p>
        </div>

        <div className="flex sm:flex-col sm:items-end justify-between gap-2 shrink-0 pt-0.5">
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
            {primaryItem ? (
              <span className="inline-flex items-center gap-1.5 max-w-[180px] text-[var(--gsc-ink-secondary)]">
                <MaterialFormatLogo item={primaryItem} size={16} />
                <span className="truncate">{primaryItem.title}</span>
              </span>
            ) : (
              <span>
                {L({
                  'zh-CN': '待挂实证',
                  'zh-TW': '待掛實證',
                  'en-US': 'Pending evidence',
                })}
              </span>
            )}
            {evidenceIds.length > 1 && (
              <span className="font-mono-tabular">+{evidenceIds.length - 1}</span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
            {agentCount > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Bot className="h-3 w-3" />
                <span>{agentCount} Agents</span>
              </span>
            )}
            <ChevronRight
              className={`h-4 w-4 transition-transform ${
                isSelected
                  ? 'translate-x-0.5 text-[var(--gsc-ink-primary)]'
                  : 'group-hover:translate-x-0.5 group-hover:text-[var(--gsc-ink-primary)]'
              }`}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[var(--gsc-canvas)]">
      <div className="mx-auto max-w-[1060px] px-6 py-7 grid grid-cols-1 md:grid-cols-[192px_1fr] gap-8 items-start">
        {/* Left Internal Topic Navigation Rail */}
        <nav
          aria-label={L({
            'zh-CN': 'Personal Model 主题目录',
            'zh-TW': 'Personal Model 主題目錄',
            'en-US': 'Personal Model topic sections',
          })}
          className="md:sticky md:top-7 space-y-5"
        >
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': 'Model Sections',
                'zh-TW': 'Model Sections',
                'en-US': 'Model Sections',
              })}
            </div>

            <button
              type="button"
              onClick={() => onChangeSection('overview')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                activeSection === 'overview'
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                  : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
              }`}
            >
              <span>
                {L({
                  'zh-CN': 'Overview 总览',
                  'zh-TW': 'Overview 總覽',
                  'en-US': 'Overview',
                })}
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                {nonRejectedFragments.length}
              </span>
            </button>

            {topicCategories.map((cat) => {
              const active = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChangeSection(cat.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-[var(--gsc-border)]">
              <button
                type="button"
                onClick={() => onChangeSection('evolution')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                  activeSection === 'evolution'
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                    : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  <span>
                    {L({
                      'zh-CN': '演化时间线',
                      'zh-TW': '演化時間線',
                      'en-US': 'Evolution timeline',
                    })}
                  </span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                  {timelineEvents.length}
                </span>
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--gsc-border)] pt-4 px-2 space-y-2.5">
            <div className="text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '模型协作校准',
                'zh-TW': '模型協作校準',
                'en-US': 'Model calibration',
              })}
            </div>
            <p className="text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': `与 ${store.settings.companionName || 'Tau'} 定期审视理解是否过时或存在认知盲区。`,
                'zh-TW': `與 ${store.settings.companionName || 'Tau'} 定期審視理解是否過時或存在認知盲區。`,
                'en-US': `Periodically review with ${store.settings.companionName || 'Tau'} for outdated beliefs or blind spots.`,
              })}
            </p>
            <ActionButton
              size="sm"
              variant="outline"
              className="w-full"
              onClick={handleCalibrateWithCompanion}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>
                {L({
                  'zh-CN': '校准个人模型',
                  'zh-TW': '校準個人模型',
                  'en-US': 'Calibrate model',
                })}
              </span>
            </ActionButton>
          </div>
        </nav>

        {/* Main Editorial Document Stream */}
        <div className="min-w-0 space-y-8 pb-10">
          {activeSection === 'overview' && (
            <>
              {/* Personal Portrait ("How GSC Sees You") */}
              <section
                aria-label="How GSC Sees You"
                className="rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-2.5 max-w-[54ch]">
                    <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                      <span className="font-semibold text-[var(--gsc-emerald)]">
                        Evolving
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>How GSC Sees You</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {L({
                          'zh-CN': 'Stage 04 模型持续演化中',
                          'zh-TW': 'Stage 04 模型持續演化中',
                          'en-US': 'Stage 04 Continuously evolving',
                        })}
                      </span>
                    </div>
                    <h2 className="text-[20px] font-bold tracking-tight text-[var(--gsc-ink-primary)] leading-snug">
                      {L({
                        'zh-CN': '一份基于实证、可随时修正的个人协作模型',
                        'zh-TW': '一份基於實證、可隨時修正的個人協作模型',
                        'en-US': 'An evidence-backed personal collaboration model you can refine anytime',
                      })}
                    </h2>
                    <p className="text-[13.5px] leading-[1.7] text-[var(--gsc-ink-primary)]">
                      {portraitSynthesis.lead}
                    </p>
                    <p className="text-[13px] leading-[1.7] text-[var(--gsc-ink-secondary)]">
                      {portraitSynthesis.body}
                    </p>
                  </div>

                  <div className="hidden sm:flex items-center justify-center pr-2">
                    <OrbitalModelGraphic />
                  </div>
                </div>

                {/* Expandable evidence anchor for the portrait */}
                <div className="border-t border-[var(--gsc-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setPortraitEvidenceOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        portraitEvidenceOpen ? 'rotate-180' : ''
                      }`}
                    />
                    <span>
                      {portraitEvidenceOpen
                        ? L({
                            'zh-CN': '收起支持该总结的实证节点',
                            'zh-TW': '收起支持該總結的實證節點',
                            'en-US': 'Hide supporting insight nodes',
                          })
                        : L({
                            'zh-CN': `展开查看该段概述所依赖的 ${portraitSynthesis.supportingNodes.length} 条底层理解`,
                            'zh-TW': `展開查看該段概述所依賴的 ${portraitSynthesis.supportingNodes.length} 條底層理解`,
                            'en-US': `Inspect ${portraitSynthesis.supportingNodes.length} underlying insights behind this summary`,
                          })}
                    </span>
                  </button>

                  {portraitEvidenceOpen && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {portraitSynthesis.supportingNodes.map((node) => (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => onSelectFragment(node.id)}
                          className="text-left rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer"
                        >
                          <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                            {node.clusterLabel} · {getOriginLabel(resolveFragmentOrigin(node), language)}
                          </div>
                          <div className="mt-0.5 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                            {node.title || node.assertion}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Model Evolution & Understanding Proposals ("Recently understood") */}
              {(proposedFragments.length > 0 || pendingPortraitProposals.length > 0) && (
                <section
                  aria-label={L({
                    'zh-CN': '近期新理解与演进提案',
                    'zh-TW': '近期新理解與演進提案',
                    'en-US': 'Recent discoveries & model proposals',
                  })}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[var(--gsc-tau)]" />
                        <h3 className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                          {L({
                            'zh-CN': '近期新发现 · Your model has evolved',
                            'zh-TW': '近期新發現 · Your model has evolved',
                            'en-US': 'Recent discoveries · Your model has evolved',
                          })}
                        </h3>
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {L({
                          'zh-CN': 'GSC 仅在发现高价值或可能影响 Agent 行为的新线索时请您裁决，不打扰日常心流。',
                          'zh-TW': 'GSC 僅在發現高價值或可能影響 Agent 行為的新線索時請您裁決，不打擾日常心流。',
                          'en-US': 'GSC only asks for your verdict on high-signal clues that meaningfully change how Agents work with you.',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-dashed border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)]">
                    {proposedFragments.map((frag) => (
                      <div
                        key={frag.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--gsc-surface-muted)]/35 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectFragment(frag.id)}
                          className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span className="font-semibold text-[var(--gsc-tau)]">
                              {L({
                                'zh-CN': 'Proposed · 候选理解',
                                'zh-TW': 'Proposed · 候選理解',
                                'en-US': 'Proposed insight',
                              })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{frag.clusterLabel}</span>
                          </div>
                          <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {frag.title || frag.assertion}
                          </div>
                          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                            {frag.whyUnderstood || frag.assertion}
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectFragment(frag.id)}
                          >
                            {L({
                              'zh-CN': '检验依据',
                              'zh-TW': '檢驗依據',
                              'en-US': 'Inspect evidence',
                            })}
                          </ActionButton>
                          {!frag.isPlaceholder && (
                            <>
                              <ActionButton
                                size="sm"
                                variant="tau"
                                onClick={() => {
                                  gscActions.setPersonalFragmentStatus(
                                    frag.id,
                                    'confirmed',
                                    '从近期发现队列确认纳入'
                                  );
                                  emitTactileToast(
                                    L({
                                      'zh-CN': '已确认并纳入 Personal Model',
                                      'zh-TW': '已確認並納入 Personal Model',
                                      'en-US': 'Confirmed into Personal Model',
                                    }),
                                    'tau'
                                  );
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {L({
                                    'zh-CN': '确认',
                                    'zh-TW': '確認',
                                    'en-US': 'Confirm',
                                  })}
                                </span>
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  gscActions.setPersonalFragmentStatus(
                                    frag.id,
                                    'rejected',
                                    '用户驳回候选理解'
                                  );
                                  emitTactileToast(
                                    L({
                                      'zh-CN': '已驳回该候选理解',
                                      'zh-TW': '已駁回該候選理解',
                                      'en-US': 'Dismissed candidate insight',
                                    }),
                                    'info'
                                  );
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                              </ActionButton>
                            </>
                          )}
                        </div>
                      </div>
                    ))}

                    {pendingPortraitProposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--gsc-surface-muted)]/35 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span className="font-semibold text-[var(--gsc-tau)]">
                              {L({
                                'zh-CN': '伴灵提议',
                                'zh-TW': '伴靈提議',
                                'en-US': 'Companion proposal',
                              })}{' '}
                              ·{' '}
                              {prop.proposedPortrait?.kind === 'rule'
                                ? L({
                                    'zh-CN': '协作边界',
                                    'zh-TW': '協作邊界',
                                    'en-US': 'Collaboration rule',
                                  })
                                : L({
                                    'zh-CN': '画像观察',
                                    'zh-TW': '畫像觀察',
                                    'en-US': 'Model observation',
                                  })}
                            </span>
                            {prop.proposedPortrait?.clusterLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{prop.proposedPortrait.clusterLabel}</span>
                              </>
                            )}
                          </div>
                          <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {prop.title}
                          </div>
                          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                            {prop.reason}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenVerdictModal(prop)}
                          >
                            {L({
                              'zh-CN': '详情',
                              'zh-TW': '詳情',
                              'en-US': 'Details',
                            })}
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="tau"
                            onClick={() => {
                              gscActions.adjudicateProposal(prop.id, 'accepted');
                              emitTactileToast(
                                L({
                                  'zh-CN': '已采纳并写入 Personal Model',
                                  'zh-TW': '已採納並寫入 Personal Model',
                                  'en-US': 'Accepted into Personal Model',
                                }),
                                'tau'
                              );
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {L({
                                'zh-CN': '采用',
                                'zh-TW': '採用',
                                'en-US': 'Accept',
                              })}
                            </span>
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              gscActions.adjudicateProposal(prop.id, 'rejected');
                              emitTactileToast(
                                L({
                                  'zh-CN': '已跳过该建议',
                                  'zh-TW': '已跳過該建議',
                                  'en-US': 'Skipped proposal',
                                }),
                                'info'
                              );
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                          </ActionButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Topic-Based Personal Model Sections */}
          {visibleCategories.map((cat) => {
            const list = nonRejectedFragments.filter(
              (f) => resolveFragmentCategory(f) === cat.id
            );
            return (
              <section key={cat.id} aria-label={cat.label} className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                        {cat.index}
                      </span>
                      <h3 className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
                        {cat.label}
                      </h3>
                      <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {cat.english} · {list.length}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {cat.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenCreate(cat.id === 'preferences' ? 'rule' : 'trait', cat.id)
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': '新增条目',
                        'zh-TW': '新增條目',
                        'en-US': 'Add entry',
                      })}
                    </span>
                  </button>
                </div>

                {list.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[var(--gsc-border)] px-5 py-6 text-[12.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '当前分类尚未录入条目，可点击右侧「新增条目」或从近期对话沉淀理解。',
                      'zh-TW': '當前分類尚未錄入條目，可點擊右側「新增條目」或從近期對話沉澱理解。',
                      'en-US': 'No entries in this section yet. Click "Add entry" or distill insights from recent chats.',
                    })}
                  </div>
                ) : (
                  <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)] overflow-hidden">
                    {list.map(renderFragmentRow)}
                  </div>
                )}
              </section>
            );
          })}

          {/* Evolution History Timeline View */}
          {activeSection === 'evolution' && (
            <section
              aria-label={L({
                'zh-CN': '模型演化时间线',
                'zh-TW': '模型演化時間線',
                'en-US': 'Model evolution timeline',
              })}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                  Personal Model Evolution History
                </h3>
                <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '追溯每一条兴趣、协作准则与认知假设是如何从首次观察、确认生效演变为当前状态或历史档案的。',
                    'zh-TW': '追溯每一條興趣、協作準則與認知假設是如何從首次觀察、確認生效演變為當前狀態或歷史檔案的。',
                    'en-US': 'Trace how each interest, collaboration rule, and hypothesis evolved from first observation to its current or archived state.',
                  })}
                </p>
              </div>

              <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6">
                {timelineEvents.length === 0 ? (
                  <div className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '暂无模型演化记录。',
                      'zh-TW': '暫無模型演化記錄。',
                      'en-US': 'No model evolution history yet.',
                    })}
                  </div>
                ) : (
                  <div className="space-y-5 border-l border-[var(--gsc-border-strong)] pl-5">
                    {timelineEvents.map((ev) => (
                      <div key={ev.id} className="relative space-y-1">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-[var(--gsc-surface)] bg-[var(--gsc-ink-primary)]"
                        />
                        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Clock className="h-3 w-3" />
                            <span>{formatRelativeTime(ev.timestamp, language)}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              ev.status === 'confirmed'
                                ? 'text-[var(--gsc-emerald)]'
                                : ev.status === 'proposed'
                                ? 'text-[var(--gsc-tau)]'
                                : 'text-[var(--gsc-amber)]'
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                              {ev.title}
                            </div>
                            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                              {ev.detail}
                            </p>
                          </div>
                          {ev.fragmentId && (
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() => onSelectFragment(ev.fragmentId!)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>
                                {L({
                                  'zh-CN': '查看节点',
                                  'zh-TW': '查看節點',
                                  'en-US': 'View node',
                                })}
                              </span>
                            </ActionButton>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
