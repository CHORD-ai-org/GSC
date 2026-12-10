import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  IdCard,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, Item, ProjectHomeStyle, User } from '../../types/gsc';
import { generateClusterIntroVariant } from '../../utils/clusterWorkspaceProjection';
import { getAccentMeta } from '../../utils/projectHomeStyle';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, MemberDots } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';
import { SlideToOverviewTrack } from './SlideToOverviewTrack';

interface ClusterBriefHeaderProps {
  cluster: Cluster;
  allClusters: Cluster[];
  users: User[];
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingCount: number;
  activeHomeStyle: ProjectHomeStyle;
  isDark: boolean;
  recomputing: boolean;
  overviewOpen: boolean;
  onOpenOverview: () => void;
  onOpenGovernanceDrawer: (tab: 'proposals' | 'members' | 'traces') => void;
  onOpenPassport: () => void;
  onRecompute: () => void;
}

export const ClusterBriefHeader: React.FC<ClusterBriefHeaderProps> = ({
  cluster,
  allClusters,
  users,
  clusterItems,
  clusterObjects,
  pendingCount,
  activeHomeStyle,
  isDark,
  recomputing,
  overviewOpen,
  onOpenOverview,
  onOpenGovernanceDrawer,
  onOpenPassport,
  onRecompute,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [editingDef, setEditingDef] = useState(false);
  const [defDraft, setDefDraft] = useState(cluster.definition);
  const [introVariantIdx, setIntroVariantIdx] = useState(0);
  const [activeAngleLabel, setActiveAngleLabel] = useState<string | null>(null);
  const [isSpinningIntro, setIsSpinningIntro] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSwitcherOpen(false);
    setEditingDef(false);
    setDefDraft(cluster.definition);
  }, [cluster.id, cluster.definition]);

  useEffect(() => {
    setIntroVariantIdx(0);
    setActiveAngleLabel(null);
  }, [cluster.id]);

  useEffect(() => {
    if (!switcherOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [switcherOpen]);

  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';
  const accentMeta = getAccentMeta(language)[activeHomeStyle.accent];
  const accentColor = isDark ? accentMeta.darkColor : accentMeta.lightColor;
  const accentSoft = isDark ? accentMeta.darkSoft : accentMeta.lightSoft;

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;

  const handleGenerateNextIntro = () => {
    const generated = generateClusterIntroVariant(
      cluster,
      clusterItems,
      clusterObjects,
      ownerName,
      cluster.definition,
      introVariantIdx,
      language
    );
    setIntroVariantIdx(generated.nextIndex);
    setActiveAngleLabel(generated.angleLabel);
    setIsSpinningIntro(true);
    window.setTimeout(() => setIsSpinningIntro(false), 260);
    gscActions.updateClusterDefinition(cluster.id, generated.intro);
    if (editingDef) {
      setDefDraft(generated.intro);
    }
  };

  return (
    <div className="shrink-0 space-y-4">
      {/* ================================================================= */}
      {/* 1. 大头像 + [Cluster 名称] + [所属个人/组织] + 治理与携带操作     */}
      {/* ================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {/* Cluster Avatar Tile */}
          <div
            className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-[16px] border border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]"
            style={{
              backgroundColor: isDark ? cluster.darkTintHex : cluster.tintHex,
              backgroundImage: `radial-gradient(120% 100% at 18% 12%, ${accentSoft} 0%, transparent 72%)`,
              color: accentColor,
            }}
          >
            <ClusterSymbol symbol={cluster.symbol} size={28} />
          </div>

          {/* Cluster Name Switcher + Owner/Org Line */}
          <div className="min-w-0 space-y-1">
            <div className="relative" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-left group cursor-pointer max-w-full"
                aria-expanded={switcherOpen}
                title={L({ 'zh-CN': '切换其他 Cluster', 'zh-TW': '切換其他 Cluster', 'en-US': 'Switch Cluster' })}
              >
                <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)] truncate">
                  {cluster.name}
                </h1>
                <ChevronDown
                  className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0 transition-colors"
                  strokeWidth={2.2}
                />
              </button>

              {switcherOpen && (
                <div
                  className="cf-card absolute left-0 top-full mt-1.5 z-40 w-[264px] py-1.5"
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '切换 Cluster 工作台', 'zh-TW': '切換 Cluster 工作台', 'en-US': 'Switch Cluster Workspace' })}
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {allClusters.map((c) => {
                      const active = c.id === cluster.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            navigate(`/clusters/${c.id}`);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] cursor-pointer transition-colors duration-75 ${
                            active
                              ? 'bg-[var(--gsc-surface-muted)] font-bold text-[var(--gsc-ink-primary)]'
                              : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={15} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          {active && (
                            <Check
                              className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                              strokeWidth={2.2}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-secondary)] tabular-nums">
              <span className="font-semibold text-[var(--gsc-ink-primary)]">
                {ownerName}
              </span>
              <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                ·
              </span>
              <span>
                {cluster.sharedPublic
                  ? L({ 'zh-CN': '团队共享空间', 'zh-TW': '團隊共享空間', 'en-US': 'Team shared space' })
                  : L({ 'zh-CN': '个人专属工作区', 'zh-TW': '個人專屬工作區', 'en-US': 'Personal workspace' })}
              </span>
              <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => onOpenGovernanceDrawer('members')}
                className="inline-flex items-center gap-1.5 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={L({ 'zh-CN': '查看成员与权限', 'zh-TW': '查看成員與權限', 'en-US': 'View members & permissions' })}
              >
                <MemberDots members={cluster.members} users={users} maxVisible={4} />
                <span className="text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `${cluster.members.length} 位成员`,
                    'zh-TW': `${cluster.members.length} 位成員`,
                    'en-US': `${cluster.members.length} members`,
                  })}
                </span>
              </button>
              <span className="hidden md:inline text-[var(--gsc-ink-muted)]" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': `${clusterItems.length} 份材料 / ${clusterObjects.length} 项对象`,
                  'zh-TW': `${clusterItems.length} 份材料 / ${clusterObjects.length} 項對象`,
                  'en-US': `${clusterItems.length} materials / ${clusterObjects.length} objects`,
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Right Utility Actions (Proposals / Members / Passport / Recompute) */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton
            size="sm"
            variant={pendingCount > 0 ? 'tau' : 'outline'}
            onClick={() => onOpenGovernanceDrawer('proposals')}
          >
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>
              {pendingCount > 0
                ? L({
                    'zh-CN': `待裁决提案 (${pendingCount})`,
                    'zh-TW': `待裁決提案 (${pendingCount})`,
                    'en-US': `Pending (${pendingCount})`,
                  })
                : L({ 'zh-CN': '治理与产出', 'zh-TW': '治理與產出', 'en-US': 'Governance' })}
            </span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => onOpenGovernanceDrawer('members')}
          >
            <Users className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>{L({ 'zh-CN': '成员', 'zh-TW': '成員', 'en-US': 'Members' })}</span>
          </ActionButton>
          <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
            <IdCard className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
            <span>{L({ 'zh-CN': '携带卡', 'zh-TW': '攜帶卡', 'en-US': 'Passport' })}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant={cluster.needsRecompute ? 'cf-primary' : 'ghost'}
            disabled={recomputing}
            onClick={onRecompute}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${recomputing ? 'animate-spin' : ''}`}
              strokeWidth={2.2}
            />
            <span>
              {recomputing
                ? L({ 'zh-CN': '重算中…', 'zh-TW': '重算中…', 'en-US': 'Recomputing…' })
                : cluster.needsRecompute
                ? L({ 'zh-CN': '需重算', 'zh-TW': '需重算', 'en-US': 'Needs recompute' })
                : L({ 'zh-CN': '重算', 'zh-TW': '重算', 'en-US': 'Recompute' })}
            </span>
          </ActionButton>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. 简要信息胶囊（项目简介 + 一键迭代生成新简介 + 右下拖拽滑块）  */}
      {/* ================================================================= */}
      <div className="gsc-brief-capsule px-5 py-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
              <span className="font-bold text-[var(--cf-blue)]">
                {L({ 'zh-CN': '项目简介', 'zh-TW': '專案簡介', 'en-US': 'Project Brief' })}
              </span>
              <button
                type="button"
                onClick={handleGenerateNextIntro}
                className="cf-keycap inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] px-2.5 h-6 text-[11px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)] hover:text-[var(--cf-blue)] shadow-[var(--shadow-btn-secondary)] cursor-pointer whitespace-nowrap transition-colors"
                title={L({
                  'zh-CN': '点击基于当前材料与问题不断生成新角度的项目简介',
                  'zh-TW': '點擊基於當前材料與問題不斷生成新角度的專案簡介',
                  'en-US': 'Click to generate a new project brief angle based on current materials and CQs',
                })}
              >
                <Wand2
                  className={`h-3 w-3 text-[var(--cf-orange)] transition-transform duration-200 ${
                    isSpinningIntro ? 'rotate-180 scale-110' : ''
                  }`}
                  strokeWidth={2.2}
                />
                <span>{L({ 'zh-CN': '生成新简介', 'zh-TW': '生成新簡介', 'en-US': 'Regenerate Brief' })}</span>
                {activeAngleLabel && (
                  <span className="font-mono-tabular text-[10px] text-[var(--gsc-ink-muted)]">
                    · {activeAngleLabel}
                  </span>
                )}
              </button>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3 w-3" strokeWidth={2.2} />
                <span>
                  {L({
                    'zh-CN': `定时同步更新 · ${formatRelativeTime(cluster.lastTouchedAt, language)}`,
                    'zh-TW': `定時同步更新 · ${formatRelativeTime(cluster.lastTouchedAt, language)}`,
                    'en-US': `Scheduled sync · ${formatRelativeTime(cluster.lastTouchedAt, language)}`,
                  })}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {L({
                  'zh-CN': `已实证 ${answeredCount}/${cluster.questions.length} 项能力问题`,
                  'zh-TW': `已實證 ${answeredCount}/${cluster.questions.length} 項能力問題`,
                  'en-US': `${answeredCount}/${cluster.questions.length} CQs evidenced`,
                })}
              </span>
            </div>

            {editingDef ? (
              <div className="space-y-2 pt-0.5">
                <textarea
                  rows={2}
                  value={defDraft}
                  onChange={(e) => setDefDraft(e.target.value)}
                  className="cf-input-well w-full p-2.5 rounded-[8px] bg-[var(--gsc-surface)] text-[13.5px] border border-[var(--gsc-border-strong)] focus:outline-none focus:border-[var(--cf-blue)] resize-none"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <ActionButton
                    size="sm"
                    variant="cf-primary"
                    onClick={() => {
                      gscActions.updateClusterDefinition(cluster.id, defDraft);
                      setEditingDef(false);
                    }}
                  >
                    {L({ 'zh-CN': '保存简介', 'zh-TW': '儲存簡介', 'en-US': 'Save Brief' })}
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
              <div className="group flex items-start gap-2">
                <p
                  onClick={() => {
                    setDefDraft(cluster.definition);
                    setEditingDef(true);
                  }}
                  title={L({ 'zh-CN': '点击可编辑项目简介', 'zh-TW': '點擊可編輯專案簡介', 'en-US': 'Click to edit project brief' })}
                  className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] leading-relaxed cursor-text"
                >
                  {cluster.definition}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDefDraft(cluster.definition);
                    setEditingDef(true);
                  }}
                  className="mt-0.5 rounded-[6px] p-1 text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0 transition-opacity"
                  aria-label={L({ 'zh-CN': '编辑项目简介', 'zh-TW': '編輯專案簡介', 'en-US': 'Edit project brief' })}
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            )}

            {activeHomeStyle.heroNote && !editingDef && (
              <div className="flex items-start gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gsc-tau)]" strokeWidth={2.2} />
                <span>{activeHomeStyle.heroNote}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-start lg:items-end justify-end gap-1.5 shrink-0">
            <SlideToOverviewTrack
              isOpen={overviewOpen}
              onUnlock={onOpenOverview}
              label={L({
                'zh-CN': '右滑打开详细 Overview 文档',
                'zh-TW': '右滑打開詳細 Overview 文件',
                'en-US': 'Slide right for Overview doc',
              })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

