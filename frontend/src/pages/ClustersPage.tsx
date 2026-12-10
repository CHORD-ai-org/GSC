import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Rows3, Search, X } from 'lucide-react';
import { CoverageMeter } from '../components/brand/CloudflareArt';
import { ClusterBentoWall } from '../components/clusters/ClusterBentoWall';
import { ActionButton, EmptyState, MemberDots } from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { pickLang, useI18n, type AppLanguage } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ClusterTemplateId } from '../types/gsc';
import { formatLocalizedNumber, formatRelativeTime } from '../utils/time';

function getClusterTemplates(language: AppLanguage): Array<{
  id: ClusterTemplateId;
  label: string;
  desc: string;
  defPlaceholder: string;
}> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      id: 'research',
      label: L({ 'zh-CN': '产品调研', 'zh-TW': '產品調研', 'en-US': 'Product research' }),
      desc: L({
        'zh-CN': '梳理访谈原话、踩坑经验与交付底线',
        'zh-TW': '梳理訪談原話、踩坑經驗與交付底線',
        'en-US': 'Organize interview quotes, lessons learned, and delivery guardrails',
      }),
      defPlaceholder: L({
        'zh-CN': '例如：汇总三轮用户访谈，明确首发版本的价格与功能取舍…',
        'zh-TW': '例如：彙總三輪用戶訪談，明確首發版本的價格與功能取捨…',
        'en-US': 'e.g., Synthesize 3 interview rounds to lock launch pricing and feature tradeoffs…',
      }),
    },
    {
      id: 'takeover',
      label: L({ 'zh-CN': '接手既有工作', 'zh-TW': '接手既有工作', 'en-US': 'Project takeover' }),
      desc: L({
        'zh-CN': '快速理清既有产出、被否方案与下一步卡点',
        'zh-TW': '快速理清既有產出、被否方案與下一步卡點',
        'en-US': 'Clarify existing deliverables, rejected options, and next blockers',
      }),
      defPlaceholder: L({
        'zh-CN': '例如：接手既有模块后，对齐历史决策与两周内关键目标…',
        'zh-TW': '例如：接手既有模組後，對齊歷史決策與兩週內關鍵目標…',
        'en-US': 'e.g., Align historical decisions and 2-week milestones after taking over…',
      }),
    },
    {
      id: 'handoff',
      label: L({ 'zh-CN': 'Agent 交接包', 'zh-TW': 'Agent 交接包', 'en-US': 'Agent handoff' }),
      desc: L({
        'zh-CN': '约定外部 Agent 输入边界、红线与最终交付物',
        'zh-TW': '約定外部 Agent 輸入邊界、紅線與最終交付物',
        'en-US': 'Define input boundaries, guardrails, and deliverables for external Agents',
      }),
      defPlaceholder: L({
        'zh-CN': '例如：给编程/研究 Agent 准备接手即可执行的约束与背景…',
        'zh-TW': '例如：給編程/研究 Agent 準備接手即可執行的約束與背景…',
        'en-US': 'e.g., Prepare ready-to-run constraints and background for coding/research Agents…',
      }),
    },
    {
      id: 'contrast',
      label: L({ 'zh-CN': '分歧对照', 'zh-TW': '分歧對照', 'en-US': 'Divergence matrix' }),
      desc: L({
        'zh-CN': '拆解双方共识、核心假设冲突与各自实证',
        'zh-TW': '拆解雙方共識、核心假設衝突與各自實證',
        'en-US': 'Break down shared consensus, conflicting assumptions, and supporting proof',
      }),
      defPlaceholder: L({
        'zh-CN': '例如：对比两份相反结论的备忘录，保留双视角依据…',
        'zh-TW': '例如：對比兩份相反結論的備忘錄，保留雙視角依據…',
        'en-US': 'e.g., Compare two conflicting memos while preserving evidence for both sides…',
      }),
    },
    {
      id: 'blank',
      label: L({ 'zh-CN': '空白 Cluster', 'zh-TW': '空白 Cluster', 'en-US': 'Blank Cluster' }),
      desc: L({
        'zh-CN': '暂不预置清单，稍后再手动补充',
        'zh-TW': '暫不預置清單，稍後再手動補充',
        'en-US': 'Start without preset questions and add them manually later',
      }),
      defPlaceholder: L({
        'zh-CN': '这个 Cluster 要回答什么问题、输出什么决策？',
        'zh-TW': '這個 Cluster 要回答什麼問題、輸出什麼決策？',
        'en-US': 'What questions should this Cluster answer and what decisions will it produce?',
      }),
    },
  ];
}

type ViewMode = 'wall' | 'grid' | 'table';
type SortMode = 'recent' | 'pending' | 'items';

export const ClustersPage: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const clusterTemplates = useMemo(() => getClusterTemplates(language), [language]);

  const [viewMode, setViewMode] = useState<ViewMode>('wall');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [searchText, setSearchText] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDef, setNewDef] = useState('');
  const [templateId, setTemplateId] = useState<ClusterTemplateId>('research');

  useEffect(() => {
    if (!showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreate(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCreate]);

  const getPendingCount = (clusterId: string) =>
    store.proposals.filter(
      (p) => p.status === 'pending' && p.targetClusterId === clusterId
    ).length;

  const getCoverage = (questions: { supportingItemIds: string[] }[]) => {
    if (questions.length === 0) {
      return {
        answered: 0,
        total: 0,
        pct: 0,
        label: L({
          'zh-CN': '尚无能力问题',
          'zh-TW': '尚無能力問題',
          'en-US': 'No CQs yet',
        }),
      };
    }
    const answered = questions.filter((q) => q.supportingItemIds.length > 0).length;
    return {
      answered,
      total: questions.length,
      pct: Math.round((answered / questions.length) * 100),
      label: L({
        'zh-CN': `已答 ${answered} / ${questions.length}`,
        'zh-TW': `已答 ${answered} / ${questions.length}`,
        'en-US': `${answered} / ${questions.length} answered`,
      }),
    };
  };

  const visibleClusters = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return [...store.clusters]
      .filter((c) => {
        if (onlyPending && getPendingCount(c.id) === 0) return false;
        if (q) {
          return (
            c.name.toLowerCase().includes(q) ||
            c.definition.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'pending') {
          return getPendingCount(b.id) - getPendingCount(a.id);
        }
        if (sortMode === 'items') {
          return b.itemIds.length - a.itemIds.length;
        }
        return b.lastTouchedAt.localeCompare(a.lastTouchedAt);
      });
  }, [store.clusters, store.proposals, searchText, onlyPending, sortMode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await gscActions.createCluster(newName, newDef, {
      withTemplateQuestions: templateId !== 'blank',
      templateId,
    });
    if (!created) return;   /* 失败：保留输入，不清表单 */
    setNewName('');
    setNewDef('');
    setShowCreate(false);
    navigate(`/clusters/${created.id}`);
  };

  return (
    <div className="gsc-page-enter space-y-6 max-w-[1200px]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Cluster</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
            role="tablist"
            aria-label={L({
              'zh-CN': 'Cluster 视图切换',
              'zh-TW': 'Cluster 視圖切換',
              'en-US': 'Switch Cluster view',
            })}
          >
            {[
              {
                id: 'wall',
                label: L({ 'zh-CN': '卡片墙', 'zh-TW': '卡片牆', 'en-US': 'Cards' }),
                icon: Rows3,
              },
              {
                id: 'grid',
                label: L({ 'zh-CN': '网格', 'zh-TW': '網格', 'en-US': 'Grid' }),
                icon: LayoutGrid,
              },
              {
                id: 'table',
                label: L({ 'zh-CN': '表格', 'zh-TW': '表格', 'en-US': 'Table' }),
                icon: List,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(tab.id as ViewMode)}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 h-7 text-[12px] whitespace-nowrap transition-all duration-75 cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <ActionButton variant="cf-primary" size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}</span>
          </ActionButton>
        </div>
      </div>

      {store.clusters.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={L({
                  'zh-CN': '筛选 Cluster 名称或定义…',
                  'zh-TW': '篩選 Cluster 名稱或定義…',
                  'en-US': 'Filter Cluster name or definition…',
                })}
                className="cf-input-well h-8 w-56 pl-8 pr-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyPending((v) => !v)}
              className={`h-8 px-3 rounded-[6px] border text-[12px] whitespace-nowrap transition-all duration-75 cursor-pointer ${
                onlyPending
                  ? 'bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/45 text-[var(--gsc-tau)] font-medium shadow-[var(--shadow-btn-secondary)]'
                  : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              {L({
                'zh-CN': '仅看待裁决 Cluster',
                'zh-TW': '僅看待裁決 Cluster',
                'en-US': 'Pending verdicts only',
              })}
            </button>
          </div>

          <div className="flex items-center gap-2 text-[12px]">
            <span className="text-[var(--gsc-ink-muted)] whitespace-nowrap">
              {L({ 'zh-CN': '排序：', 'zh-TW': '排序：', 'en-US': 'Sort:' })}
            </span>
            <select
              aria-label={L({
                'zh-CN': 'Cluster 排序方式',
                'zh-TW': 'Cluster 排序方式',
                'en-US': 'Cluster sort order',
              })}
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="recent">
                {L({ 'zh-CN': '最近更新', 'zh-TW': '最近更新', 'en-US': 'Recently updated' })}
              </option>
              <option value="pending">
                {L({
                  'zh-CN': '待裁决数量优先',
                  'zh-TW': '待裁決數量優先',
                  'en-US': 'Most pending verdicts',
                })}
              </option>
              <option value="items">
                {L({
                  'zh-CN': '材料数量优先',
                  'zh-TW': '材料數量優先',
                  'en-US': 'Most materials',
                })}
              </option>
            </select>
          </div>
        </div>
      )}

      {store.clusters.length === 0 ? (
        <EmptyState
          description={L({
            'zh-CN': '工作台里还没有 Cluster，建一个 Cluster 开始整理你的材料。',
            'zh-TW': '工作台裡還沒有 Cluster，建一個 Cluster 開始整理你的材料。',
            'en-US': 'No Clusters in your workspace yet. Create one to start organizing materials.',
          })}
          actionLabel={L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}
          onAction={() => setShowCreate(true)}
        />
      ) : visibleClusters.length === 0 ? (
        <EmptyState
          description={L({
            'zh-CN': '当前筛选条件下没有匹配的 Cluster。',
            'zh-TW': '目前篩選條件下沒有符合的 Cluster。',
            'en-US': 'No Clusters match your current filter.',
          })}
          actionLabel={L({ 'zh-CN': '重置筛选', 'zh-TW': '重設篩選', 'en-US': 'Reset filters' })}
          onAction={() => {
            setSearchText('');
            setOnlyPending(false);
          }}
        />
      ) : viewMode === 'wall' ? (
        <ClusterBentoWall
          clusters={visibleClusters}
          items={store.items}
          proposals={store.proposals}
          users={store.users}
          isDark={store.settings.theme === 'dark'}
          isFiltered={Boolean(searchText.trim() || onlyPending)}
          onSelectCluster={(id) => navigate(`/clusters/${id}`)}
          onCreateCluster={() => setShowCreate(true)}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleClusters.map((cluster) => {
            const pending = getPendingCount(cluster.id);
            const cov = getCoverage(cluster.questions);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                className="cf-card-interactive group flex items-start justify-between gap-4 hover:border-[var(--cf-orange)] p-4 text-left cursor-pointer"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="group-hover:text-[var(--cf-orange)] transition-colors duration-75">
                      <ClusterSymbol symbol={cluster.symbol} size={18} />
                    </span>
                    <span className="text-[15px] font-semibold truncate">{cluster.name}</span>
                  </div>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                    {cluster.definition}
                  </p>
                  {cov.total > 0 && (
                    <CoverageMeter
                      value={cov.answered}
                      max={cov.total}
                      accent={pending > 0 ? 'tau' : 'blue'}
                    />
                  )}
                  <div className="pt-1 flex items-center gap-3 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <MemberDots members={cluster.members} users={store.users} />
                    <span>{cov.label}</span>
                    <span>·</span>
                    <span>
                      {L({
                        'zh-CN': `${formatLocalizedNumber(cluster.itemIds.length, language)} 份材料`,
                        'zh-TW': `${formatLocalizedNumber(cluster.itemIds.length, language)} 份材料`,
                        'en-US': `${formatLocalizedNumber(cluster.itemIds.length, language)} items`,
                      })}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 pt-1">
                  {pending > 0 ? (
                    <span className="text-[12px] font-medium text-[var(--gsc-tau)] tabular-nums">
                      {pending}
                    </span>
                  ) : (
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-border)]" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="cf-card overflow-x-auto overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-muted)]">
                <th className="py-2.5 pl-4 pr-4 font-medium">Cluster</th>
                <th className="py-2.5 pr-4 font-medium">
                  {L({ 'zh-CN': '成员', 'zh-TW': '成員', 'en-US': 'Members' })}
                </th>
                <th className="py-2.5 pr-4 font-medium">
                  {L({ 'zh-CN': '材料', 'zh-TW': '材料', 'en-US': 'Materials' })}
                </th>
                <th className="py-2.5 pr-4 font-medium">
                  {L({ 'zh-CN': '覆盖率', 'zh-TW': '覆蓋率', 'en-US': 'Coverage' })}
                </th>
                <th className="py-2.5 pr-4 font-medium text-right">
                  {L({ 'zh-CN': '待裁决', 'zh-TW': '待裁決', 'en-US': 'Pending' })}
                </th>
                <th className="py-2.5 pl-4 pr-4 font-medium text-right">
                  {L({ 'zh-CN': '最近更新', 'zh-TW': '最近更新', 'en-US': 'Updated' })}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--gsc-border)] text-[13px]">
              {visibleClusters.map((cluster) => {
                const pending = getPendingCount(cluster.id);
                const cov = getCoverage(cluster.questions);
                return (
                  <tr
                    key={cluster.id}
                    onClick={() => navigate(`/clusters/${cluster.id}`)}
                    className="h-[44px] hover:bg-[var(--gsc-surface-muted)]/60 transition-colors duration-75 cursor-pointer"
                  >
                    <td className="py-2 pl-4 pr-4 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <ClusterSymbol symbol={cluster.symbol} size={16} />
                        <span>{cluster.name}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      <MemberDots members={cluster.members} users={store.users} />
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--gsc-ink-secondary)]">
                      {L({
                        'zh-CN': `${formatLocalizedNumber(cluster.itemIds.length, language)} 份`,
                        'zh-TW': `${formatLocalizedNumber(cluster.itemIds.length, language)} 份`,
                        'en-US': `${formatLocalizedNumber(cluster.itemIds.length, language)}`,
                      })}
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--gsc-ink-secondary)]">
                      {cov.label}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {pending > 0 ? (
                        <span className="font-medium text-[var(--gsc-tau)]">{pending}</span>
                      ) : (
                        <span className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-border)]" />
                      )}
                    </td>
                    <td className="py-2 pl-4 pr-4 text-right tabular-nums text-[var(--gsc-ink-muted)]">
                      {formatRelativeTime(cluster.lastTouchedAt, language)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] px-4"
          onClick={() => setShowCreate(false)}
          role="dialog"
          aria-modal="true"
          aria-label={L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="cf-card w-full max-w-[440px] p-6 space-y-4"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">
                {L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                aria-label={L({ 'zh-CN': '关闭', 'zh-TW': '關閉', 'en-US': 'Close' })}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="new-cluster-name">
                {L({ 'zh-CN': 'Cluster 名称', 'zh-TW': 'Cluster 名稱', 'en-US': 'Cluster name' })}
              </label>
              <input
                id="new-cluster-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={L({
                  'zh-CN': '例如：Q4 渠道调研与定价实验',
                  'zh-TW': '例如：Q4 管道調研與定價實驗',
                  'en-US': 'e.g., Q4 Channel Research & Pricing',
                })}
                autoFocus
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>
            <div className="space-y-1.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {L({ 'zh-CN': '选择你的场景起点', 'zh-TW': '選擇你的場景起點', 'en-US': 'Starting template' })}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {clusterTemplates.map((tpl) => {
                  const active = templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateId(tpl.id)}
                      className={`rounded-[6px] border px-2.5 py-2 text-left transition-all duration-75 cursor-pointer ${
                        active
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white shadow-[var(--shadow-btn-primary)]'
                          : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      <div className="text-[12px] font-medium">{tpl.label}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[var(--gsc-ink-muted)]">
                {clusterTemplates.find((t) => t.id === templateId)?.desc}
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="new-cluster-def">
                {L({
                  'zh-CN': '一句话目标（可选）',
                  'zh-TW': '一句話目標（可選）',
                  'en-US': 'One-line goal (optional)',
                })}
              </label>
              <textarea
                id="new-cluster-def"
                rows={3}
                value={newDef}
                onChange={(e) => setNewDef(e.target.value)}
                placeholder={
                  clusterTemplates.find((t) => t.id === templateId)?.defPlaceholder
                }
                className="cf-input-well w-full p-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] resize-none focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton variant="outline" onClick={() => setShowCreate(false)}>
                {L({ 'zh-CN': '暂不创建', 'zh-TW': '暫不建立', 'en-US': 'Cancel' })}
              </ActionButton>
              <ActionButton type="submit" variant="cf-primary" disabled={!newName.trim()}>
                {L({ 'zh-CN': '创建 Cluster', 'zh-TW': '建立 Cluster', 'en-US': 'Create Cluster' })}
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

