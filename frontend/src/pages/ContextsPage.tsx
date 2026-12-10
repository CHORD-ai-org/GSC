import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Search,
  X,
} from 'lucide-react';
import { parseStructuredContent } from '../components/materials/RawDocumentInspector';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon, getAxisLabel, getKindLabel } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType, ChatMentionRef } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ContextsPageProps {
  initialQuery?: string;
  embedded?: boolean;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] rounded-[2px] px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const ContextsPage: React.FC<ContextsPageProps> = ({
  initialQuery = '',
  embedded = false,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [queryText, setQueryText] = useState(initialQuery);
  const [axisFilter, setAxisFilter] = useState<'all' | AxisType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'raw' | 'object'>('all');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const [listCollapsed, setListCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const matched = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return store.items.filter((item) => {
      if (item.storageMode === 'ephemeral_pending_purge') return false;
      if (axisFilter !== 'all' && item.axis !== axisFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (clusterFilter !== 'all' && !item.clusterIds.includes(clusterFilter)) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [store.items, queryText, axisFilter, categoryFilter, clusterFilter]);

  const activeItem = matched.find((i) => i.id === selectedId) ?? matched[0];
  const activeIndex = activeItem
    ? matched.findIndex((i) => i.id === activeItem.id)
    : -1;

  const parsedActive = useMemo(
    () => (activeItem ? parseStructuredContent(activeItem) : { blocks: [] }),
    [activeItem]
  );

  const activeAuthor = useMemo(
    () => (activeItem ? store.users.find((u) => u.id === activeItem.authorId) : undefined),
    [activeItem, store.users]
  );

  const handleResetFilters = () => {
    setQueryText('');
    setAxisFilter('all');
    setCategoryFilter('all');
    setClusterFilter('all');
  };

  const stepActiveItem = (delta: -1 | 1) => {
    if (matched.length === 0) return;
    const baseIdx = activeIndex >= 0 ? activeIndex : 0;
    const nextIdx = (baseIdx + delta + matched.length) % matched.length;
    setSelectedId(matched[nextIdx].id);
  };

  const handleStartChatFromResults = () => {
    if (matched.length === 0) return;
    const topItems = matched.slice(0, 5);
    const mentions: ChatMentionRef[] = topItems.map((item) => ({
      id: item.id,
      kind: item.category === 'raw' ? 'raw' : 'object',
      itemKind: item.kind,
      label: item.title,
      subLabel: `${getKindLabel(item.kind, language)}${
        item.axis
          ? ` · ${L({
              'zh-CN': `${getAxisLabel(item.axis, language)}轴`,
              'zh-TW': `${getAxisLabel(item.axis, language)}軸`,
              'en-US': `${getAxisLabel(item.axis, language)} axis`,
            })}`
          : ''
      }`,
      clusterId: item.clusterIds[0],
    }));
    const chatId = gscActions.startChatFromPrompt(
      queryText.trim()
        ? L({
            'zh-CN': `围绕“${queryText.trim()}”检索出的 ${topItems.length} 条上下文，梳理核心结论与分歧点`,
            'zh-TW': `圍繞「${queryText.trim()}」檢索出的 ${topItems.length} 條上下文，梳理核心結論與分歧點`,
            'en-US': `Synthesize key takeaways and conflicts across the ${topItems.length} contexts matched for "${queryText.trim()}"`,
          })
        : L({
            'zh-CN': `围绕当前筛选出的 ${topItems.length} 条上下文材料，梳理关联结论与待补齐缺口`,
            'zh-TW': `圍繞當前篩選出的 ${topItems.length} 條上下文材料，梳理關聯結論與待補齊缺口`,
            'en-US': `Synthesize linked takeaways and open gaps across these ${topItems.length} filtered contexts`,
          }),
      clusterFilter !== 'all' ? clusterFilter : undefined,
      mentions
    );
    navigate(`/chat/${chatId}`);
  };

  const handleCiteSingleItem = () => {
    if (!activeItem) return;
    const chatId = gscActions.startChatFromPrompt(
      L({
        'zh-CN': `基于「${activeItem.title}」延伸提炼结构化对象或关联 Cluster`,
        'zh-TW': `基於「${activeItem.title}」延伸提煉結構化對象或關聯 Cluster`,
        'en-US': `Extract structured objects or link Clusters based on "${activeItem.title}"`,
      }),
      activeItem.clusterIds[0],
      [
        {
          id: activeItem.id,
          kind: activeItem.category === 'raw' ? 'raw' : 'object',
          itemKind: activeItem.kind,
          label: activeItem.title,
          subLabel: `${getKindLabel(activeItem.kind, language)}${
            activeItem.axis
              ? ` · ${L({
                  'zh-CN': `${getAxisLabel(activeItem.axis, language)}轴`,
                  'zh-TW': `${getAxisLabel(activeItem.axis, language)}軸`,
                  'en-US': `${getAxisLabel(activeItem.axis, language)} axis`,
                })}`
              : ''
          }`,
          clusterId: activeItem.clusterIds[0],
        },
      ]
    );
    navigate(`/chat/${chatId}`);
  };

  return (
    <div
      className={`${
        embedded ? '' : 'gsc-page-enter '
      }flex h-full w-full flex-col overflow-hidden bg-[var(--gsc-canvas)]`}
    >
      {/* 顶部多维联合过滤条 */}
      <div className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/70 px-5 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            {!embedded && (
              <h1 className="text-[18px] font-semibold tracking-tight mr-2">
                {L({ 'zh-CN': '上下文集合', 'zh-TW': '上下文集合', 'en-US': 'Contexts' })}
              </h1>
            )}
            <span className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '四轴：', 'zh-TW': '四軸：', 'en-US': 'Axes:' })}
            </span>
            <div
              className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(['all', '信息', '轨迹', '方向', '立场'] as const).map((ax) => (
                <button
                  key={ax}
                  type="button"
                  onClick={() => setAxisFilter(ax)}
                  className={`px-2.5 h-6 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer whitespace-nowrap ${
                    axisFilter === ax
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {ax === 'all'
                    ? L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' })
                    : getAxisLabel(ax, language)}
                </button>
              ))}
            </div>

            <span className="hidden sm:inline text-[var(--gsc-border)] px-1" aria-hidden="true">
              |
            </span>

            <span className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '类别：', 'zh-TW': '類別：', 'en-US': 'Category:' })}
            </span>
            <div
              className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(
                [
                  { id: 'all', label: L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' }) },
                  { id: 'raw', label: L({ 'zh-CN': '原始材料', 'zh-TW': '原始材料', 'en-US': 'Raw materials' }) },
                  { id: 'object', label: L({ 'zh-CN': '结构化对象', 'zh-TW': '結構化對象', 'en-US': 'Objects' }) },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 h-6 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={L({ 'zh-CN': '按所属 Cluster 筛选', 'zh-TW': '按所屬 Cluster 篩選', 'en-US': 'Filter by Cluster' })}
              value={clusterFilter}
              onChange={(e) => setClusterFilter(e.target.value)}
              className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="all">
                {L({ 'zh-CN': '全部 Cluster 范围', 'zh-TW': '全部 Cluster 範圍', 'en-US': 'All Clusters' })}
              </option>
              {store.clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-2.5 top-2.5 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={L({
                  'zh-CN': '输入关键词收窄上下文…',
                  'zh-TW': '輸入關鍵詞收窄上下文…',
                  'en-US': 'Filter contexts by keyword…',
                })}
                className="cf-input-well h-8 w-48 sm:w-52 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-8 pr-7 text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label={L({ 'zh-CN': '清空关键词', 'zh-TW': '清空關鍵詞', 'en-US': 'Clear keyword' })}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            {matched.length > 0 && (
              <ActionButton variant="cf-primary" size="sm" onClick={handleStartChatFromResults}>
                <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>
                  {L({
                    'zh-CN': `带前 ${Math.min(5, matched.length)} 项起对话`,
                    'zh-TW': `帶前 ${Math.min(5, matched.length)} 項起對話`,
                    'en-US': `Chat with top ${Math.min(5, matched.length)}`,
                  })}
                </span>
              </ActionButton>
            )}
          </div>
        </div>
      </div>

      {/* 主体双栏可收缩工作台 */}
      {matched.length === 0 ? (
        <div className="flex-1 p-8 max-w-[720px] mx-auto">
          <EmptyState
            description={L({
              'zh-CN': `没有符合“${queryText || (axisFilter === 'all' ? '当前条件' : getAxisLabel(axisFilter, language))}”的上下文条目。`,
              'zh-TW': `沒有符合「${queryText || (axisFilter === 'all' ? '當前條件' : getAxisLabel(axisFilter, language))}」的上下文條目。`,
              'en-US': `No context items match "${queryText || (axisFilter === 'all' ? 'current filters' : getAxisLabel(axisFilter, language))}".`,
            })}
            actionLabel={L({ 'zh-CN': '清空条件查看全部', 'zh-TW': '清空條件查看全部', 'en-US': 'Clear filters' })}
            onAction={handleResetFilters}
          />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col md:flex-row overflow-hidden">
          {/* 左侧：命中上下文列表（可收起为 44px 窄轨） */}
          {listCollapsed ? (
            <aside
              aria-label={L({ 'zh-CN': '上下文目录已收起', 'zh-TW': '上下文目錄已收起', 'en-US': 'Context list collapsed' })}
              className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-2.5"
            >
              <button
                type="button"
                onClick={() => setListCollapsed(false)}
                className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
                title={L({ 'zh-CN': '展开命中条目列表', 'zh-TW': '展開命中條目列表', 'en-US': 'Expand matched items' })}
                aria-label={L({ 'zh-CN': '展开命中条目列表', 'zh-TW': '展開命中條目列表', 'en-US': 'Expand matched items' })}
              >
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
              </button>

              {matched.length > 1 && (
                <div className="flex md:flex-col items-center gap-1 md:border-y md:border-[var(--gsc-border-subtle)] md:py-1.5">
                  <button
                    type="button"
                    onClick={() => stepActiveItem(-1)}
                    className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    title={L({ 'zh-CN': '上一条', 'zh-TW': '上一條', 'en-US': 'Previous' })}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepActiveItem(1)}
                    className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    title={L({ 'zh-CN': '下一条', 'zh-TW': '下一條', 'en-US': 'Next' })}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setListCollapsed(false)}
                className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
              >
                {L({ 'zh-CN': '命中条目', 'zh-TW': '命中條目', 'en-US': 'Matches' })} · {matched.length}
              </button>
            </aside>
          ) : (
            <section
              aria-label={L({ 'zh-CN': '命中上下文列表', 'zh-TW': '命中上下文列表', 'en-US': 'Matched context list' })}
              className={`flex flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/35 overflow-hidden ${
                rightCollapsed
                  ? 'flex-1 min-w-0'
                  : 'h-[260px] md:h-full w-full md:w-[320px] lg:w-[360px] xl:w-[400px] shrink-0'
              }`}
            >
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)]/75 px-4">
                <span className="font-mono-tabular text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `命中 ${matched.length} 条上下文`,
                    'zh-TW': `命中 ${matched.length} 條上下文`,
                    'en-US': `${matched.length} matched contexts`,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setListCollapsed(true)}
                  className="cf-keycap rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title={L({ 'zh-CN': '收起命中列表', 'zh-TW': '收起命中列表', 'en-US': 'Collapse match list' })}
                  aria-label={L({ 'zh-CN': '收起命中列表', 'zh-TW': '收起命中列表', 'en-US': 'Collapse match list' })}
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-2.5 py-2.5">
                <ul className="space-y-1">
                  {matched.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left rounded-[10px] border transition-all duration-150 cursor-pointer ${
                          activeItem?.id === item.id
                            ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                            : 'border-transparent hover:bg-[var(--gsc-surface)]/80 hover:border-[var(--gsc-border-subtle)]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <TypeIcon
                            kind={item.kind}
                            size={15}
                            className="mt-0.5 shrink-0 text-[var(--gsc-ink-muted)]"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="text-[13.5px] font-medium leading-snug line-clamp-2">
                              {renderHighlighted(item.title, queryText)}
                            </div>
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                              {getKindLabel(item.kind, language)} ·{' '}
                              {item.axis
                                ? getAxisLabel(item.axis, language)
                                : L({ 'zh-CN': '未标轴', 'zh-TW': '未標軸', 'en-US': 'Unassigned axis' })}{' '}
                              · {item.sourceName}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0 font-mono-tabular pt-0.5">
                          {formatRelativeTime(item.lastTouchedAt, language)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* 右侧：精排阅读预览器 */}
          {rightCollapsed ? (
            <aside
              aria-label={L({ 'zh-CN': '上下文正文已收起', 'zh-TW': '上下文正文已收起', 'en-US': 'Context reader collapsed' })}
              className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-t md:border-t-0 md:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
            >
              <button
                type="button"
                onClick={() => setRightCollapsed(false)}
                className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
                title={L({ 'zh-CN': '展开上下文阅读器', 'zh-TW': '展開上下文閱讀器', 'en-US': 'Expand context reader' })}
                aria-label={L({ 'zh-CN': '展开上下文阅读器', 'zh-TW': '展開上下文閱讀器', 'en-US': 'Expand context reader' })}
              >
                <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => setRightCollapsed(false)}
                className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
              >
                {L({ 'zh-CN': '条目阅读', 'zh-TW': '條目閱讀', 'en-US': 'Reader' })}
              </button>
            </aside>
          ) : (
            activeItem && (
              <section
                aria-label={L({ 'zh-CN': '上下文条目阅读区', 'zh-TW': '上下文條目閱讀區', 'en-US': 'Context item reader' })}
                className="gsc-doc-stage flex-1 min-w-0 h-full flex flex-col overflow-hidden"
              >
                <header className="cf-glass-bar flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5">
                  <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-secondary)] min-w-0">
                    <TypeIcon kind={activeItem.kind} size={14} />
                    <span className="font-medium text-[var(--gsc-ink-primary)] shrink-0">
                      {getKindLabel(activeItem.kind, language)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{activeItem.domain}</span>
                    {activeItem.axis && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 text-[var(--gsc-ink-muted)]">
                          {L({
                            'zh-CN': `${getAxisLabel(activeItem.axis, language)}轴`,
                            'zh-TW': `${getAxisLabel(activeItem.axis, language)}軸`,
                            'en-US': `${getAxisLabel(activeItem.axis, language)} axis`,
                          })}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setListCollapsed((v) => !v)}
                      className="cf-keycap inline-flex h-7 items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      title={listCollapsed
                        ? L({ 'zh-CN': '展开列表', 'zh-TW': '展開列表', 'en-US': 'Expand list' })
                        : L({ 'zh-CN': '专注阅读', 'zh-TW': '專注閱讀', 'en-US': 'Focus mode' })}
                    >
                      {listCollapsed ? (
                        <Minimize2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden lg:inline">
                        {listCollapsed
                          ? L({ 'zh-CN': '还原列表', 'zh-TW': '還原列表', 'en-US': 'Restore list' })
                          : L({ 'zh-CN': '专注阅读', 'zh-TW': '專注閱讀', 'en-US': 'Focus' })}
                      </span>
                    </button>

                    <ActionButton size="sm" variant="outline" onClick={handleCiteSingleItem}>
                      <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                      <span className="hidden sm:inline">
                        {L({ 'zh-CN': '引用起对话', 'zh-TW': '引用起對話', 'en-US': 'Cite in chat' })}
                      </span>
                    </ActionButton>

                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() =>
                        navigate(
                          activeItem.category === 'raw'
                            ? `/raw/${activeItem.id}`
                            : `/knowledge/objects/${activeItem.id}`
                        )
                      }
                    >
                      <span>{L({ 'zh-CN': '打开完整条目', 'zh-TW': '打開完整條目', 'en-US': 'Open item' })}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </ActionButton>

                    <button
                      type="button"
                      onClick={() => setRightCollapsed(true)}
                      className="cf-keycap rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      title={L({ 'zh-CN': '收起阅读器', 'zh-TW': '收起閱讀器', 'en-US': 'Collapse reader' })}
                      aria-label={L({ 'zh-CN': '收起阅读器', 'zh-TW': '收起閱讀器', 'en-US': 'Collapse reader' })}
                    >
                      <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto px-6 py-7 sm:px-12 sm:py-10">
                  <article className="gsc-doc-sheet mx-auto max-w-[740px] space-y-6">
                    <header className="space-y-3.5 border-b border-[var(--gsc-border-subtle)] pb-5">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                        {activeAuthor && (
                          <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] font-medium">
                            <span
                              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-semibold text-white"
                              style={{ backgroundColor: activeAuthor.color }}
                            >
                              {activeAuthor.initial}
                            </span>
                            <span>{activeAuthor.name}</span>
                          </span>
                        )}
                        {activeAuthor && <span aria-hidden="true">·</span>}
                        <span>{activeItem.sourceName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {formatRelativeTime(activeItem.lastTouchedAt, language)}
                        </span>
                      </div>

                      <h2 className="text-[24px] sm:text-[27px] font-semibold leading-[1.28] tracking-[-0.018em] text-[var(--gsc-ink-primary)]">
                        {renderHighlighted(activeItem.title, queryText)}
                      </h2>

                      {activeItem.summary && (
                        <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-4 py-3 text-[14px] leading-[1.72] text-[var(--gsc-ink-secondary)]">
                          {renderHighlighted(activeItem.summary, queryText)}
                        </div>
                      )}
                    </header>

                    <div className="space-y-3.5">
                      {parsedActive.blocks.map((block, bIdx) => {
                        if (block.type === 'section') {
                          return (
                            <h3
                              key={bIdx}
                              className="pt-2 text-[12.5px] font-semibold tracking-wide text-[var(--gsc-ink-muted)] uppercase"
                            >
                              {block.title}
                            </h3>
                          );
                        }
                        if (block.type === 'ordered') {
                          return (
                            <ol key={bIdx} className="space-y-2 pl-0.5">
                              {block.items.map((li, lIdx) => (
                                <li
                                  key={lIdx}
                                  className="flex items-start gap-3 text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]"
                                >
                                  <span className="mt-1 font-mono-tabular text-[12px] font-semibold text-[var(--cf-orange)] shrink-0">
                                    {li.num}
                                  </span>
                                  <span className="min-w-0">
                                    {renderHighlighted(li.text, queryText)}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          );
                        }
                        if (block.type === 'bullet') {
                          return (
                            <ul key={bIdx} className="space-y-2 pl-1">
                              {block.items.map((li, lIdx) => (
                                <li
                                  key={lIdx}
                                  className="flex items-start gap-2.5 text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="mt-[10px] h-1.5 w-1.5 rounded-[2px] bg-[var(--cf-blue)] shrink-0"
                                  />
                                  <span className="min-w-0">
                                    {renderHighlighted(li, queryText)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          );
                        }
                        const txt = 'text' in block ? block.text : '';
                        return (
                          <p
                            key={bIdx}
                            className="text-[15px] leading-[1.82] text-[var(--gsc-ink-primary)]"
                          >
                            {renderHighlighted(txt, queryText)}
                          </p>
                        );
                      })}
                    </div>

                    {activeItem.clusterIds.length > 0 && (
                      <footer className="border-t border-[var(--gsc-border-subtle)] pt-4 flex flex-wrap items-center gap-2">
                        <span className="text-[12px] text-[var(--gsc-ink-muted)] mr-1">
                          {L({ 'zh-CN': '所属 Cluster', 'zh-TW': '所屬 Cluster', 'en-US': 'Linked Clusters' })}
                        </span>
                        {activeItem.clusterIds.map((cid) => {
                          const cl = store.clusters.find((c) => c.id === cid);
                          if (!cl) return null;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => navigate(`/clusters/${cid}`)}
                              className="cf-keycap gsc-inner-well inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[12px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)]/45 hover:text-[var(--cf-blue)] cursor-pointer"
                            >
                              <ClusterSymbol symbol={cl.symbol} size={12} />
                              <span>{cl.name}</span>
                            </button>
                          );
                        })}
                      </footer>
                    )}
                  </article>
                </div>
              </section>
            )
          )}

          {listCollapsed && rightCollapsed && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
              <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '条目列表与阅读器均已收起，可随时按需展开。',
                  'zh-TW': '條目列表與閱讀器均已收起，可隨時按需展開。',
                  'en-US': 'Both the match list and reader are collapsed. Reopen either pane at any time.',
                })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <ActionButton size="sm" variant="outline" onClick={() => setListCollapsed(false)}>
                  {L({ 'zh-CN': '展开命中列表', 'zh-TW': '展開命中列表', 'en-US': 'Expand match list' })}
                </ActionButton>
                <ActionButton size="sm" variant="cf-primary" onClick={() => setRightCollapsed(false)}>
                  {L({ 'zh-CN': '展开条目阅读', 'zh-TW': '展開條目閱讀', 'en-US': 'Expand reader' })}
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
