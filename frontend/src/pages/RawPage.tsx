import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderPlus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { RawDocumentInspector } from '../components/materials/RawDocumentInspector';
import { MaterialFormatLogo } from '../components/ui/MaterialFormatLogo';
import { ActionButton, EmptyState, emitTactileToast } from '../components/ui/Primitives';
import { getKindLabel } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { Item, RawItemKind } from '../types/gsc';
import { formatBytes } from '../utils/materialPipeline';
import { DEMO_BASE_NOW_MS, formatRelativeTime } from '../utils/time';

interface RawPageProps {
  selectedId?: string;
}

export const RawPage: React.FC<RawPageProps> = ({ selectedId }) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [kindFilter, setKindFilter] = useState<'all' | RawItemKind | 'cloud_visual'>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | '7d'>('all');
  const [searchText, setSearchText] = useState('');
  const [onlyUngrouped, setOnlyUngrouped] = useState(false);

  // 三个子页均可独立收缩
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const preFocusStateRef = useRef<{ filters: boolean; list: boolean } | null>(null);

  // 左侧筛选项内部折叠态，避免纵向拥挤
  const [kindGroupOpen, setKindGroupOpen] = useState(true);
  const [domainGroupOpen, setDomainGroupOpen] = useState(true);
  const [timeGroupOpen, setTimeGroupOpen] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [groupingId, setGroupingId] = useState<string | null>(null);

  const rawItems = useMemo(
    () =>
      store.items
        .filter(
          (i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge'
        )
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.items]
  );

  const domains = useMemo(
    () => Array.from(new Set(rawItems.map((i) => i.domain))),
    [rawItems]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rawItems.filter((item) => {
      if (kindFilter === 'cloud_visual') {
        if (item.storageMode !== 'cloud_visual') return false;
      } else if (kindFilter !== 'all' && item.kind !== kindFilter) {
        return false;
      }
      if (domainFilter !== 'all' && item.domain !== domainFilter) return false;
      if (onlyUngrouped && item.clusterIds.length > 0) return false;
      if (timeFilter === '24h') {
        const diffH = (DEMO_BASE_NOW_MS - new Date(item.lastTouchedAt).getTime()) / 3600000;
        if (diffH > 24) return false;
      } else if (timeFilter === '7d') {
        const diffD = (DEMO_BASE_NOW_MS - new Date(item.lastTouchedAt).getTime()) / 86400000;
        if (diffD > 7) return false;
      }
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.content} ${item.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawItems, kindFilter, domainFilter, timeFilter, searchText, onlyUngrouped]);

  const activeItem: Item | undefined =
    filtered.find((i) => i.id === selectedId) ??
    rawItems.find((i) => i.id === selectedId) ??
    filtered[0];

  const activeIndex = activeItem
    ? filtered.findIndex((i) => i.id === activeItem.id)
    : -1;

  const hasActiveFilter =
    kindFilter !== 'all' ||
    domainFilter !== 'all' ||
    timeFilter !== 'all' ||
    onlyUngrouped ||
    searchText.trim().length > 0;

  const resetFilters = () => {
    setKindFilter('all');
    setDomainFilter('all');
    setTimeFilter('all');
    setSearchText('');
    setOnlyUngrouped(false);
  };

  const isFocusMode = filtersCollapsed && listCollapsed && !rightCollapsed;

  const handleToggleFocusMode = () => {
    if (isFocusMode) {
      const prev = preFocusStateRef.current;
      setFiltersCollapsed(prev ? prev.filters : false);
      setListCollapsed(prev ? prev.list : false);
      preFocusStateRef.current = null;
    } else {
      preFocusStateRef.current = {
        filters: filtersCollapsed,
        list: listCollapsed,
      };
      setFiltersCollapsed(true);
      setListCollapsed(true);
      setRightCollapsed(false);
    }
  };

  const stepActiveItem = (delta: -1 | 1) => {
    if (filtered.length === 0) return;
    const baseIdx = activeIndex >= 0 ? activeIndex : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    navigate(`/raw/${filtered[nextIdx].id}`);
  };

  if (rawItems.length === 0) {
    return (
      <div className="gsc-page-enter mx-auto max-w-[960px] px-6 py-8">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">
          {L({ 'zh-CN': '原始信息', 'zh-TW': '原始資訊', 'en-US': 'Raw Materials' })}
        </h1>
        <EmptyState
          description={L({
            'zh-CN': '工作台里还没有原始文档、对话或文件。',
            'zh-TW': '工作台裡還沒有原始文件、對話或檔案。',
            'en-US': 'No raw documents, conversations, or files in the workspace yet.',
          })}
          actionLabel={L({ 'zh-CN': '去同步来源', 'zh-TW': '去同步來源', 'en-US': 'Sync sources' })}
          onAction={() => navigate('/sync')}
          secondaryLabel={L({
            'zh-CN': '新建 Cluster 并导入',
            'zh-TW': '新建 Cluster 並匯入',
            'en-US': 'Create Cluster & import',
          })}
          onSecondaryAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const allCollapsed = filtersCollapsed && listCollapsed && rightCollapsed;

  return (
    <div className="gsc-page-enter flex h-full w-full flex-col md:flex-row overflow-hidden bg-[var(--gsc-canvas)]">
      {/* 子页 1：筛选与分类面板（可独立收缩为 44px 窄轨） */}
      {filtersCollapsed ? (
        <aside
          aria-label={L({ 'zh-CN': '筛选面板已收起', 'zh-TW': '篩選面板已收起', 'en-US': 'Filter panel collapsed' })}
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setFiltersCollapsed(false)}
            className="cf-keycap relative rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '展开筛选视图', 'zh-TW': '展開篩選檢視', 'en-US': 'Expand filters' })}
            aria-label={L({ 'zh-CN': '展开筛选视图', 'zh-TW': '展開篩選檢視', 'en-US': 'Expand filters' })}
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
            {hasActiveFilter && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setFiltersCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            {L({ 'zh-CN': '筛选视图', 'zh-TW': '篩選檢視', 'en-US': 'Filters' })}
          </button>
        </aside>
      ) : (
        <aside
          aria-label={L({ 'zh-CN': '筛选与分类', 'zh-TW': '篩選與分類', 'en-US': 'Filters & categories' })}
          className="flex w-full md:w-[204px] xl:w-[222px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 overflow-hidden max-h-[260px] md:max-h-none"
        >
          {/* 顶部栏 */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border-subtle)] px-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({ 'zh-CN': '筛选视图', 'zh-TW': '篩選檢視', 'en-US': 'Filters' })}
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                  title={L({ 'zh-CN': '重置筛选条件', 'zh-TW': '重設篩選條件', 'en-US': 'Reset filters' })}
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>{L({ 'zh-CN': '重置', 'zh-TW': '重設', 'en-US': 'Reset' })}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFiltersCollapsed(true)}
              className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
              title={L({ 'zh-CN': '收起筛选子页', 'zh-TW': '收起篩選子頁', 'en-US': 'Collapse filters' })}
              aria-label={L({ 'zh-CN': '收起筛选子页', 'zh-TW': '收起篩選子頁', 'en-US': 'Collapse filters' })}
            >
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4">
            <div className="space-y-2.5">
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
                    'zh-CN': '搜索标题或正文…',
                    'zh-TW': '搜尋標題或正文…',
                    'en-US': 'Search title or body…',
                  })}
                  className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[7px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label={L({ 'zh-CN': '清空搜索', 'zh-TW': '清空搜尋', 'en-US': 'Clear search' })}
                    className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 px-1 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyUngrouped}
                  onChange={(e) => setOnlyUngrouped(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)]"
                />
                <span>
                  {L({
                    'zh-CN': '仅看尚未归组材料',
                    'zh-TW': '僅看尚未歸組材料',
                    'en-US': 'Unassigned only',
                  })}
                </span>
              </label>
            </div>

            {/* 筛选分组：类型 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setKindGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>{L({ 'zh-CN': '类型', 'zh-TW': '類型', 'en-US': 'Type' })}</span>
                {kindGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {kindGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  {[
                    { id: 'all', label: L({ 'zh-CN': '全部类型', 'zh-TW': '全部類型', 'en-US': 'All types' }) },
                    { id: 'cloud_visual', label: L({ 'zh-CN': '云端视觉资产', 'zh-TW': '雲端視覺資產', 'en-US': 'Cloud visual assets' }) },
                    { id: 'document', label: getKindLabel('document', language) },
                    { id: 'conversation', label: getKindLabel('conversation', language) },
                    { id: 'file', label: getKindLabel('file', language) },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setKindFilter(opt.id as 'all' | RawItemKind | 'cloud_visual')
                      }
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                        kindFilter === opt.id
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 筛选分组：领域 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setDomainGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>
                  {L({
                    'zh-CN': `域 (${domains.length})`,
                    'zh-TW': `域 (${domains.length})`,
                    'en-US': `Domains (${domains.length})`,
                  })}
                </span>
                {domainGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {domainGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setDomainFilter('all')}
                    className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                      domainFilter === 'all'
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {L({ 'zh-CN': '全部领域', 'zh-TW': '全部領域', 'en-US': 'All domains' })}
                  </button>
                  {domains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomainFilter(dom)}
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] truncate transition-all duration-100 cursor-pointer ${
                        domainFilter === dom
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 筛选分组：时间 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setTimeGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>{L({ 'zh-CN': '时间范围', 'zh-TW': '時間範圍', 'en-US': 'Time range' })}</span>
                {timeGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {timeGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  {[
                    { id: 'all', label: L({ 'zh-CN': '全部时间', 'zh-TW': '全部時間', 'en-US': 'All time' }) },
                    { id: '24h', label: L({ 'zh-CN': '24 小时内', 'zh-TW': '24 小時內', 'en-US': 'Past 24 hours' }) },
                    { id: '7d', label: L({ 'zh-CN': '最近 7 天', 'zh-TW': '最近 7 天', 'en-US': 'Last 7 days' }) },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTimeFilter(opt.id as 'all' | '24h' | '7d')}
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                        timeFilter === opt.id
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 子页 2：材料目录列表（可独立收缩为 44px 窄轨并附上下篇快速翻页） */}
      {listCollapsed ? (
        <aside
          aria-label={L({ 'zh-CN': '材料列表已收起', 'zh-TW': '材料列表已收起', 'en-US': 'Material list collapsed' })}
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-2.5"
        >
          <button
            type="button"
            onClick={() => setListCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '展开材料目录', 'zh-TW': '展開材料目錄', 'en-US': 'Expand material list' })}
            aria-label={L({ 'zh-CN': '展开材料目录', 'zh-TW': '展開材料目錄', 'en-US': 'Expand material list' })}
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>

          {filtered.length > 1 && (
            <div className="flex md:flex-col items-center gap-1 md:border-y md:border-[var(--gsc-border-subtle)] md:py-1.5">
              <button
                type="button"
                onClick={() => stepActiveItem(-1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={L({ 'zh-CN': '上一份材料', 'zh-TW': '上一份材料', 'en-US': 'Previous material' })}
                aria-label={L({ 'zh-CN': '上一份材料', 'zh-TW': '上一份材料', 'en-US': 'Previous material' })}
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepActiveItem(1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={L({ 'zh-CN': '下一份材料', 'zh-TW': '下一份材料', 'en-US': 'Next material' })}
                aria-label={L({ 'zh-CN': '下一份材料', 'zh-TW': '下一份材料', 'en-US': 'Next material' })}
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
            {L({ 'zh-CN': '材料目录', 'zh-TW': '材料目錄', 'en-US': 'Materials' })} · {filtered.length}
          </button>
        </aside>
      ) : (
        <section
          aria-label={L({ 'zh-CN': '原始材料列表', 'zh-TW': '原始材料列表', 'en-US': 'Raw material list' })}
          className={`flex flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/35 overflow-hidden ${
            rightCollapsed
              ? 'flex-1 min-w-0'
              : 'h-[280px] md:h-full w-full md:w-[270px] lg:w-[310px] xl:w-[350px] shrink-0'
          }`}
        >
          {/* 列表顶栏 */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-4">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({ 'zh-CN': '原始信息', 'zh-TW': '原始資訊', 'en-US': 'Raw Materials' })}
              </h1>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                {filtered.length}/{rawItems.length}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {filtersCollapsed && (
                <button
                  type="button"
                  onClick={() => setFiltersCollapsed(false)}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                >
                  {L({ 'zh-CN': '筛选', 'zh-TW': '篩選', 'en-US': 'Filters' })}
                </button>
              )}
              <button
                type="button"
                onClick={() => setListCollapsed(true)}
                className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                title={L({ 'zh-CN': '收起材料列表子页', 'zh-TW': '收起材料列表子頁', 'en-US': 'Collapse material list' })}
                aria-label={L({ 'zh-CN': '收起材料列表子页', 'zh-TW': '收起材料列表子頁', 'en-US': 'Collapse material list' })}
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-2.5">
            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  description={L({
                    'zh-CN': '当前筛选条件下没有匹配的原始材料。',
                    'zh-TW': '當前篩選條件下沒有符合的原始材料。',
                    'en-US': 'No raw materials match the current filters.',
                  })}
                  actionLabel={L({ 'zh-CN': '重置筛选', 'zh-TW': '重設篩選', 'en-US': 'Reset filters' })}
                  onAction={resetFilters}
                />
              </div>
            ) : (
              <ul className="space-y-1">
                {filtered.map((item) => {
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <li key={item.id} className="group relative">
                      {renamingId === item.id ? (
                        <div className="flex min-h-[54px] items-center gap-2 rounded-[9px] border border-[var(--cf-orange)] bg-[var(--gsc-surface)] px-3 py-2">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                gscActions.renameItem(item.id, renameText);
                                setRenamingId(null);
                                emitTactileToast(
                                  L({ 'zh-CN': '已更新材料标题', 'zh-TW': '已更新材料標題', 'en-US': 'Material title updated' }),
                                  'success'
                                );
                              } else if (e.key === 'Escape') {
                                setRenamingId(null);
                              }
                            }}
                            autoFocus
                            className="cf-input-well flex-1 bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[13px] rounded-[6px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                          />
                          <ActionButton
                            size="sm"
                            variant="cf-primary"
                            onClick={() => {
                              gscActions.renameItem(item.id, renameText);
                              setRenamingId(null);
                              emitTactileToast(
                                L({ 'zh-CN': '已更新材料标题', 'zh-TW': '已更新材料標題', 'en-US': 'Material title updated' }),
                                'success'
                              );
                            }}
                          >
                            {L({ 'zh-CN': '保存', 'zh-TW': '儲存', 'en-US': 'Save' })}
                          </ActionButton>
                        </div>
                      ) : (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => navigate(`/raw/${item.id}`)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate(`/raw/${item.id}`);
                            }
                          }}
                          className={`relative flex items-start gap-3 rounded-[10px] border px-3 py-2.5 transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                              : 'border-transparent hover:bg-[var(--gsc-surface)]/80 hover:border-[var(--gsc-border-subtle)]'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {item.cloudAsset?.previewDataUrl ? (
                              <div
                                className="h-8 w-8 rounded-[6px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
                                style={{
                                  backgroundImage:
                                    'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                  backgroundSize: '8px 8px',
                                }}
                              >
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                            ) : (
                              <MaterialFormatLogo item={item} size={24} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-[1.4]">
                              {item.title}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                              <span className="truncate">
                                {item.storageMode === 'cloud_visual'
                                  ? L({ 'zh-CN': '云端视觉', 'zh-TW': '雲端視覺', 'en-US': 'Cloud visual' })
                                  : getKindLabel(item.kind, language)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">
                                {item.cloudAsset
                                  ? formatBytes(item.cloudAsset.fileSizeBytes)
                                  : item.sourceName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular shrink-0">
                                {formatRelativeTime(item.lastTouchedAt, language)}
                              </span>
                              {item.clusterIds.length === 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[var(--gsc-amber)] shrink-0">
                                    {L({ 'zh-CN': '未归组', 'zh-TW': '未歸組', 'en-US': 'Unassigned' })}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* 悬浮操作胶囊：绝对定位叠层，绝不挤压标题宽度 */}
                          <div
                            className="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 backdrop-blur-md p-0.5 shadow-sm opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity duration-150"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setGroupingId(groupingId === item.id ? null : item.id)
                              }
                              className="inline-flex items-center gap-1 rounded-[5px] px-1.5 h-6 text-[11px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                              title={L({ 'zh-CN': '加进 Cluster', 'zh-TW': '加進 Cluster', 'en-US': 'Add to Cluster' })}
                            >
                              <FolderPlus className="h-3 w-3" strokeWidth={1.6} />
                              <span>{L({ 'zh-CN': '归组', 'zh-TW': '歸組', 'en-US': 'Group' })}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(item.id);
                                setRenameText(item.title);
                              }}
                              className="inline-flex items-center justify-center rounded-[5px] w-6 h-6 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                              title={L({ 'zh-CN': '重命名', 'zh-TW': '重新命名', 'en-US': 'Rename' })}
                              aria-label={L({ 'zh-CN': '重命名', 'zh-TW': '重新命名', 'en-US': 'Rename' })}
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>
                      )}

                      {groupingId === item.id && (
                        <div
                          className="cf-card mt-1.5 mb-2 mx-1 p-3 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span>
                              {L({
                                'zh-CN': '选择要归入的 Cluster：',
                                'zh-TW': '選擇要歸入的 Cluster：',
                                'en-US': 'Select Cluster to assign:',
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() => setGroupingId(null)}
                              className="hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                            >
                              {L({ 'zh-CN': '关闭', 'zh-TW': '關閉', 'en-US': 'Close' })}
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {store.clusters.map((c) => {
                              const alreadyIn = c.itemIds.includes(item.id);
                              return (
                                <ActionButton
                                  key={c.id}
                                  size="sm"
                                  variant={alreadyIn ? 'ghost' : 'outline'}
                                  disabled={alreadyIn}
                                  onClick={() => {
                                    gscActions.addMaterialToCluster(c.id, {
                                      existingItemId: item.id,
                                    });
                                    setGroupingId(null);
                                    emitTactileToast(
                                      L({
                                        'zh-CN': `已收入「${c.name}」`,
                                        'zh-TW': `已收入「${c.name}」`,
                                        'en-US': `Added to "${c.name}"`,
                                      }),
                                      'success'
                                    );
                                  }}
                                >
                                  {alreadyIn
                                    ? L({
                                        'zh-CN': `已在 ${c.name}`,
                                        'zh-TW': `已在 ${c.name}`,
                                        'en-US': `In ${c.name}`,
                                      })
                                    : L({
                                        'zh-CN': `收入 ${c.name}`,
                                        'zh-TW': `收入 ${c.name}`,
                                        'en-US': `Add to ${c.name}`,
                                      })}
                                </ActionButton>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* 子页 3：最右侧文档阅读器（10x 质感编辑阅读器，可独立收缩） */}
      {rightCollapsed ? (
        <aside
          aria-label={L({ 'zh-CN': '文档面板已收起', 'zh-TW': '文件面板已收起', 'en-US': 'Document panel collapsed' })}
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-t md:border-t-0 md:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '展开文档正文', 'zh-TW': '展開文件正文', 'en-US': 'Expand document reader' })}
            aria-label={L({ 'zh-CN': '展开文档正文', 'zh-TW': '展開文件正文', 'en-US': 'Expand document reader' })}
          >
            <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            {L({ 'zh-CN': '文档阅读', 'zh-TW': '文件閱讀', 'en-US': 'Reader' })}
          </button>
        </aside>
      ) : (
        <section
          aria-label={L({ 'zh-CN': '文档阅读区', 'zh-TW': '文件閱讀區', 'en-US': 'Document reader' })}
          className="flex-1 min-w-0 h-full overflow-hidden"
        >
          <RawDocumentInspector
            item={activeItem}
            isFocusMode={isFocusMode}
            onToggleFocusMode={handleToggleFocusMode}
            onCollapseRight={() => setRightCollapsed(true)}
          />
        </section>
      )}

      {/* 当三个子页全部被用户主动收起时，展示柔和的恢复引导区 */}
      {allCollapsed && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '三个子页均已收起，可随时按需展开任意工作面板。',
              'zh-TW': '三個子頁均已收起，可隨時按需展開任意工作面板。',
              'en-US': 'All three panes are collapsed. Reopen any pane whenever needed.',
            })}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setFiltersCollapsed(false)}
            >
              {L({ 'zh-CN': '展开筛选视图', 'zh-TW': '展開篩選檢視', 'en-US': 'Expand filters' })}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setListCollapsed(false)}
            >
              {L({ 'zh-CN': '展开材料目录', 'zh-TW': '展開材料目錄', 'en-US': 'Expand material list' })}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => setRightCollapsed(false)}
            >
              {L({ 'zh-CN': '展开文档阅读', 'zh-TW': '展開文件閱讀', 'en-US': 'Expand reader' })}
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );
};
