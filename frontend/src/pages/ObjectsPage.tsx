import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { ObjectDocumentInspector } from '../components/objects/ObjectDocumentInspector';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { TypeIcon, getAxisLabel, getKindLabel } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType, StructuredItemKind } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ObjectsPageProps {
  selectedId?: string;
  embedded?: boolean;
  onSelectObject?: (id: string) => void;
}

const GROUP_KINDS: StructuredItemKind[] = ['concept', 'decision', 'hypothesis', 'cq'];

const AXES: Array<'all' | AxisType> = ['all', '信息', '轨迹', '方向', '立场'];

export const ObjectsPage: React.FC<ObjectsPageProps> = ({
  selectedId,
  embedded = false,
  onSelectObject,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [groupFilter, setGroupFilter] = useState<'all' | StructuredItemKind>('all');
  const [axisFilter, setAxisFilter] = useState<'all' | AxisType>('all');
  const [onlyPending, setOnlyPending] = useState(false);
  const [search, setSearch] = useState('');

  // 三栏独立可收缩状态（对齐 RawPage  workbench 手感）
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const preFocusStateRef = useRef<{ filters: boolean; list: boolean } | null>(null);

  // 左侧筛选折叠分组
  const [kindGroupOpen, setKindGroupOpen] = useState(true);
  const [axisGroupOpen, setAxisGroupOpen] = useState(true);

  const objectItems = useMemo(
    () =>
      store.items
        .filter((i) => i.category === 'object')
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.items]
  );

  const pendingTargetIds = useMemo(() => {
    const set = new Set<string>();
    store.proposals.forEach((p) => {
      if (p.status === 'pending' && p.targetItemId) {
        set.add(p.targetItemId);
      }
    });
    return set;
  }, [store.proposals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return objectItems.filter((item) => {
      if (groupFilter !== 'all' && item.kind !== groupFilter) return false;
      if (axisFilter !== 'all' && item.axis !== axisFilter) return false;
      if (onlyPending && !pendingTargetIds.has(item.id)) return false;
      if (q) {
        const fieldsText = Object.entries(item.fields ?? {})
          .map(([k, v]) => `${k} ${v}`)
          .join(' ');
        const hay = `${item.title} ${item.summary} ${item.content} ${item.domain} ${fieldsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [objectItems, groupFilter, axisFilter, onlyPending, pendingTargetIds, search]);

  const activeObj =
    filtered.find((i) => i.id === selectedId) ??
    filtered[0] ??
    (groupFilter === 'all' && axisFilter === 'all' && !onlyPending && !search.trim()
      ? objectItems.find((i) => i.id === selectedId)
      : undefined);

  const activeIndex = activeObj
    ? filtered.findIndex((i) => i.id === activeObj.id)
    : -1;

  const hasActiveFilter =
    groupFilter !== 'all' ||
    axisFilter !== 'all' ||
    onlyPending ||
    search.trim().length > 0;

  const resetFilters = () => {
    setGroupFilter('all');
    setAxisFilter('all');
    setOnlyPending(false);
    setSearch('');
  };

  const selectObjectById = (id: string) => {
    if (onSelectObject) {
      onSelectObject(id);
    } else {
      navigate(`/knowledge/objects/${id}`);
    }
  };

  const stepActiveObject = (delta: -1 | 1) => {
    if (filtered.length === 0) return;
    const baseIdx = activeIndex >= 0 ? activeIndex : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    selectObjectById(filtered[nextIdx].id);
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

  if (objectItems.length === 0) {
    return (
      <div className={embedded ? 'p-8 max-w-[960px] mx-auto' : 'gsc-page-enter p-8 max-w-[960px] mx-auto'}>
        {!embedded && (
          <h1 className="text-[28px] font-semibold tracking-tight mb-6">
            {L({ 'zh-CN': '结构化对象', 'zh-TW': '結構化對象', 'en-US': 'Structured Objects' })}
          </h1>
        )}
        <EmptyState
          description={L({
            'zh-CN': '尚未提炼概念、决策、假设或能力问题对象。',
            'zh-TW': '尚未提煉概念、決策、假設或能力問題對象。',
            'en-US': 'No concepts, decisions, hypotheses, or key questions extracted yet.',
          })}
          actionLabel={L({ 'zh-CN': '发起对话提炼对象', 'zh-TW': '發起對話提煉對象', 'en-US': 'Start chat to extract' })}
          onAction={() => navigate('/chat')}
        />
      </div>
    );
  }

  const allCollapsed = filtersCollapsed && listCollapsed && rightCollapsed;

  return (
    <div
      className={`${
        embedded ? '' : 'gsc-page-enter '
      }flex h-full w-full flex-col md:flex-row overflow-hidden bg-[var(--gsc-canvas)]`}
    >
      {/* 子页 1：对象筛选面板（可独立收缩为 44px 窄轨） */}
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
          aria-label={L({ 'zh-CN': '对象筛选与维度', 'zh-TW': '對象篩選與維度', 'en-US': 'Object filters & axes' })}
          className="flex w-full md:w-[208px] xl:w-[224px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 overflow-hidden max-h-[260px] md:max-h-none"
        >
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
                  className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-2.5 top-2.5 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={L({
                    'zh-CN': '搜索标题、正文或字段…',
                    'zh-TW': '搜尋標題、正文或欄位…',
                    'en-US': 'Search title, body, or fields…',
                  })}
                  className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[7px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({ 'zh-CN': '清空对象检索', 'zh-TW': '清空對象檢索', 'en-US': 'Clear object search' })}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 px-1 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyPending}
                  onChange={(e) => setOnlyPending(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                />
                <span>
                  {L({
                    'zh-CN': '仅看含待裁决建议',
                    'zh-TW': '僅看含待裁決建議',
                    'en-US': 'With pending proposals only',
                  })}
                </span>
              </label>
            </div>

            {/* 对象类型筛选 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setKindGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>{L({ 'zh-CN': '对象类型', 'zh-TW': '對象類型', 'en-US': 'Object type' })}</span>
                {kindGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {kindGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setGroupFilter('all')}
                    className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                      groupFilter === 'all'
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    <span>{L({ 'zh-CN': '全部对象', 'zh-TW': '全部對象', 'en-US': 'All objects' })}</span>
                    <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                      {objectItems.length}
                    </span>
                  </button>
                  {GROUP_KINDS.map((kind) => {
                    const count = objectItems.filter((i) => i.kind === kind).length;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setGroupFilter(kind)}
                        className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                          groupFilter === kind
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                            : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <TypeIcon kind={kind} size={13} />
                          <span>{getKindLabel(kind, language)}</span>
                        </span>
                        <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 四轴维度筛选 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setAxisGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>{L({ 'zh-CN': '四轴维度', 'zh-TW': '四軸維度', 'en-US': 'Four axes' })}</span>
                {axisGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {axisGroupOpen && (
                <div className="flex flex-wrap gap-1 px-0.5">
                  {AXES.map((ax) => (
                    <button
                      key={ax}
                      type="button"
                      onClick={() => setAxisFilter(ax)}
                      className={`px-2.5 h-7 rounded-[6px] border text-[12px] cursor-pointer transition-all duration-75 ${
                        axisFilter === ax
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                          : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {ax === 'all'
                        ? L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' })
                        : getAxisLabel(ax, language)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 子页 2：对象目录列表（可独立收缩为 44px 窄轨并支持上/下快速切换） */}
      {listCollapsed ? (
        <aside
          aria-label={L({ 'zh-CN': '对象列表已收起', 'zh-TW': '對象列表已收起', 'en-US': 'Object list collapsed' })}
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-2.5"
        >
          <button
            type="button"
            onClick={() => setListCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '展开对象目录', 'zh-TW': '展開對象目錄', 'en-US': 'Expand objects' })}
            aria-label={L({ 'zh-CN': '展开对象目录', 'zh-TW': '展開對象目錄', 'en-US': 'Expand objects' })}
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>

          {filtered.length > 1 && (
            <div className="flex md:flex-col items-center gap-1 md:border-y md:border-[var(--gsc-border-subtle)] md:py-1.5">
              <button
                type="button"
                onClick={() => stepActiveObject(-1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={L({ 'zh-CN': '上一个对象', 'zh-TW': '上一個對象', 'en-US': 'Previous object' })}
                aria-label={L({ 'zh-CN': '上一个对象', 'zh-TW': '上一個對象', 'en-US': 'Previous object' })}
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepActiveObject(1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={L({ 'zh-CN': '下一个对象', 'zh-TW': '下一個對象', 'en-US': 'Next object' })}
                aria-label={L({ 'zh-CN': '下一个对象', 'zh-TW': '下一個對象', 'en-US': 'Next object' })}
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
            {L({ 'zh-CN': '对象目录', 'zh-TW': '對象目錄', 'en-US': 'Objects' })} · {filtered.length}
          </button>
        </aside>
      ) : (
        <section
          aria-label={L({ 'zh-CN': '结构化对象目录', 'zh-TW': '結構化對象目錄', 'en-US': 'Structured object list' })}
          className={`flex flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/35 overflow-hidden ${
            rightCollapsed
              ? 'flex-1 min-w-0'
              : 'h-[260px] md:h-full w-full md:w-[270px] lg:w-[310px] xl:w-[340px] shrink-0'
          }`}
        >
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-4">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({ 'zh-CN': '结构化对象', 'zh-TW': '結構化對象', 'en-US': 'Structured Objects' })}
              </h2>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                {filtered.length}/{objectItems.length}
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
                title={L({ 'zh-CN': '收起对象目录子页', 'zh-TW': '收起對象目錄子頁', 'en-US': 'Collapse objects' })}
                aria-label={L({ 'zh-CN': '收起对象目录子页', 'zh-TW': '收起對象目錄子頁', 'en-US': 'Collapse objects' })}
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
            {store.lastVerdict && (
              <div className="cf-card flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                <span className="text-[var(--gsc-ink-secondary)] truncate">
                  {store.lastVerdict.decision === 'accepted'
                    ? L({
                        'zh-CN': `已采用「${store.lastVerdict.proposalTitle}」`,
                        'zh-TW': `已採用「${store.lastVerdict.proposalTitle}」`,
                        'en-US': `Accepted "${store.lastVerdict.proposalTitle}"`,
                      })
                    : L({
                        'zh-CN': `已跳过「${store.lastVerdict.proposalTitle}」`,
                        'zh-TW': `已跳過「${store.lastVerdict.proposalTitle}」`,
                        'en-US': `Skipped "${store.lastVerdict.proposalTitle}"`,
                      })}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => gscActions.undoLastVerdict()}
                    className="inline-flex items-center gap-0.5 font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{L({ 'zh-CN': '撤回', 'zh-TW': '撤回', 'en-US': 'Undo' })}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => gscActions.dismissLastVerdict()}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({ 'zh-CN': '关闭撤回提示', 'zh-TW': '關閉撤回提示', 'en-US': 'Dismiss undo banner' })}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  description={L({
                    'zh-CN': '当前筛选条件下没有匹配的结构化对象。',
                    'zh-TW': '當前篩選條件下沒有符合的結構化對象。',
                    'en-US': 'No structured objects match the current filters.',
                  })}
                  actionLabel={L({ 'zh-CN': '重置筛选条件', 'zh-TW': '重設篩選條件', 'en-US': 'Reset filters' })}
                  onAction={resetFilters}
                />
              </div>
            ) : (
              GROUP_KINDS.filter((kind) => groupFilter === 'all' || groupFilter === kind).map((kind) => {
                const groupRows = filtered.filter((i) => i.kind === kind);
                if (groupRows.length === 0) return null;
                return (
                  <div key={kind} className="space-y-1">
                    <div className="flex items-center justify-between px-2.5 text-[11px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                      <span>{getKindLabel(kind, language)}</span>
                      <span className="font-mono-tabular">{groupRows.length}</span>
                    </div>
                    <ul className="space-y-1">
                      {groupRows.map((obj) => {
                        const isSelected = activeObj?.id === obj.id;
                        const objPending = store.proposals.filter(
                          (p) => p.targetItemId === obj.id && p.status === 'pending'
                        ).length;
                        return (
                          <li key={obj.id}>
                            <button
                              type="button"
                              onClick={() => selectObjectById(obj.id)}
                              className={`flex w-full items-start justify-between gap-2.5 px-3 py-2.5 text-left rounded-[10px] border transition-all duration-150 cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                                  : 'border-transparent hover:bg-[var(--gsc-surface)]/80 hover:border-[var(--gsc-border-subtle)]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <TypeIcon
                                  kind={obj.kind}
                                  size={15}
                                  className="mt-0.5 shrink-0 text-[var(--gsc-ink-muted)]"
                                />
                                <div className="min-w-0 space-y-1">
                                  <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-[1.4]">
                                    {obj.title}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                    <span>{obj.domain}</span>
                                    {obj.axis && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          {L({
                                            'zh-CN': `${getAxisLabel(obj.axis, language)}轴`,
                                            'zh-TW': `${getAxisLabel(obj.axis, language)}軸`,
                                            'en-US': `${getAxisLabel(obj.axis, language)} axis`,
                                          })}
                                        </span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tabular">
                                      {formatRelativeTime(obj.lastTouchedAt, language)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              {objPending > 0 && (
                                <span className="shrink-0 pt-0.5">
                                  <PendingMarker label={`${objPending}`} />
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* 子页 3：最右侧 10x 编辑级对象文档阅读器（支持专注阅读与独立收起） */}
      {rightCollapsed ? (
        <aside
          aria-label={L({ 'zh-CN': '对象文档面板已收起', 'zh-TW': '對象文件面板已收起', 'en-US': 'Object inspector collapsed' })}
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-t md:border-t-0 md:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '展开对象文档正文', 'zh-TW': '展開對象文件正文', 'en-US': 'Expand object reader' })}
            aria-label={L({ 'zh-CN': '展开对象文档正文', 'zh-TW': '展開對象文件正文', 'en-US': 'Expand object reader' })}
          >
            <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            {L({ 'zh-CN': '对象文档', 'zh-TW': '對象文件', 'en-US': 'Object Doc' })}
          </button>
        </aside>
      ) : (
        <section
          aria-label={L({ 'zh-CN': '对象文档阅读区', 'zh-TW': '對象文件閱讀區', 'en-US': 'Object reader pane' })}
          className="flex-1 min-w-0 h-full overflow-hidden"
        >
          <ObjectDocumentInspector
            item={activeObj}
            isFocusMode={isFocusMode}
            onToggleFocusMode={handleToggleFocusMode}
            onCollapseRight={() => setRightCollapsed(true)}
            onSelectObject={selectObjectById}
          />
        </section>
      )}

      {/* 当三个子页全部被收起时，展示快速恢复引导 */}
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
              {L({ 'zh-CN': '展开对象目录', 'zh-TW': '展開對象目錄', 'en-US': 'Expand objects' })}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => setRightCollapsed(false)}
            >
              {L({ 'zh-CN': '展开对象文档', 'zh-TW': '展開對象文件', 'en-US': 'Expand reader' })}
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );
};
