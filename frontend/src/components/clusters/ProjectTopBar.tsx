import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  IdCard,
  Palette,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, ProjectHomeStyle, User } from '../../types/gsc';
import { getAccentMeta, getPresetMeta } from '../../utils/projectHomeStyle';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, MemberDots } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';

interface ProjectTopBarProps {
  cluster: Cluster;
  allClusters: Cluster[];
  users: User[];
  itemCount: number;
  objectCount: number;
  pendingCount: number;
  draftCount: number;
  activeHomeStyle: ProjectHomeStyle;
  isDark: boolean;
  recomputing: boolean;
  styleDrawerOpen: boolean;
  onToggleStyleDrawer: () => void;
  onRecompute: () => void;
  onOpenPassport: () => void;
  onFilterDrafts: () => void;
  onScrollToMembers: () => void;
}

export const ProjectTopBar: React.FC<ProjectTopBarProps> = ({
  cluster,
  allClusters,
  users,
  itemCount,
  objectCount,
  pendingCount,
  draftCount,
  activeHomeStyle,
  isDark,
  recomputing,
  styleDrawerOpen,
  onToggleStyleDrawer,
  onRecompute,
  onOpenPassport,
  onFilterDrafts,
  onScrollToMembers,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSwitcherOpen(false);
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

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;

  const accentMeta = getAccentMeta(language)[activeHomeStyle.accent];
  const accentHex = isDark ? accentMeta.darkColor : accentMeta.lightColor;
  const presetLabel = getPresetMeta(language)[activeHomeStyle.preset].label;

  return (
    <header
      aria-label={L({ 'zh-CN': 'Cluster 识别顶栏', 'zh-TW': 'Cluster 識別頂欄', 'en-US': 'Cluster Identity Top Bar' })}
      className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-5 lg:px-7 py-2.5"
    >
      {/* 左：徽标 + Cluster 切换 + 紧凑无胶囊元数据 */}
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <span style={{ color: accentHex }} className="shrink-0">
          <ClusterSymbol symbol={cluster.symbol} size={20} />
        </span>

        <div className="relative min-w-0" ref={switcherRef}>
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-left group cursor-pointer max-w-full"
            aria-expanded={switcherOpen}
            title={L({ 'zh-CN': '切换其他 Cluster', 'zh-TW': '切換其他 Cluster', 'en-US': 'Switch Cluster' })}
          >
            <h1 className="text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] truncate">
              {cluster.name}
            </h1>
            <ChevronDown
              className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0"
              strokeWidth={1.5}
            />
          </button>

          {switcherOpen && (
            <div
              className="cf-card absolute left-0 top-full mt-1.5 z-40 w-[260px] py-1.5"
              style={{ boxShadow: 'var(--shadow-overlay)' }}
            >
              <div className="px-3 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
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
                          ? 'bg-[var(--gsc-surface-muted)] font-medium text-[var(--gsc-ink-primary)]'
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
                          strokeWidth={1.6}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onScrollToMembers}
          className="hidden sm:inline-flex items-center gap-1.5 cursor-pointer"
          title={L({ 'zh-CN': '查看 Cluster 成员与权限', 'zh-TW': '查看 Cluster 成員與權限', 'en-US': 'View Cluster members & permissions' })}
        >
          <MemberDots members={cluster.members} users={users} maxVisible={4} />
        </button>

        <div className="hidden xl:flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
          <span>{L({ 'zh-CN': `${itemCount} 材料`, 'zh-TW': `${itemCount} 材料`, 'en-US': `${itemCount} files` })}</span>
          <span aria-hidden="true">·</span>
          <span>
            {L({ 'zh-CN': `${answeredCount}/${cluster.questions.length} 问题`, 'zh-TW': `${answeredCount}/${cluster.questions.length} 問題`, 'en-US': `${answeredCount}/${cluster.questions.length} CQs` })}
          </span>
          <span aria-hidden="true">·</span>
          <span>{L({ 'zh-CN': `${objectCount} 对象`, 'zh-TW': `${objectCount} 對象`, 'en-US': `${objectCount} objects` })}</span>
          {pendingCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--gsc-tau)]">
                {L({ 'zh-CN': `${pendingCount} 待裁决`, 'zh-TW': `${pendingCount} 待裁決`, 'en-US': `${pendingCount} pending` })}
              </span>
            </>
          )}
          {draftCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onFilterDrafts}
                className="font-medium text-[var(--gsc-tau)] hover:underline cursor-pointer"
              >
                {L({ 'zh-CN': `${draftCount} 草稿`, 'zh-TW': `${draftCount} 草稿`, 'en-US': `${draftCount} drafts` })}
              </button>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(cluster.lastTouchedAt, language)}</span>
        </div>
      </div>

      {/* 右：风格定制 + 携带卡 + 起草 + 重算 */}
      <div className="flex items-center gap-2 shrink-0">
        <ActionButton
          size="sm"
          variant={styleDrawerOpen ? 'cf-primary' : 'outline'}
          onClick={onToggleStyleDrawer}
        >
          <Palette
            className="h-3.5 w-3.5 shrink-0"
            style={styleDrawerOpen ? undefined : { color: accentHex }}
            strokeWidth={1.5}
          />
          <span>{presetLabel}</span>
        </ActionButton>
        <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
          <IdCard className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
          <span>{L({ 'zh-CN': '携带卡', 'zh-TW': '攜帶卡', 'en-US': 'Passport' })}</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant="outline"
          onClick={() => gscActions.draftClusterDefinition(cluster.id)}
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
          <span>{L({ 'zh-CN': '用材料起草', 'zh-TW': '用材料起草', 'en-US': 'Draft Brief' })}</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant={cluster.needsRecompute ? 'tau' : 'ghost'}
          disabled={recomputing}
          onClick={onRecompute}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${recomputing ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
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
    </header>
  );
};
