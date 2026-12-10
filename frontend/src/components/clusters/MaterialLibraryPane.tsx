import React, { useState } from 'react';
import {
  Check,
  Eye,
  FolderMinus,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type { Cluster, Item } from '../../types/gsc';
import { MaterialFormatLogo, resolveMaterialFormat } from '../ui/MaterialFormatLogo';
import { ActionButton, EmptyState } from '../ui/Primitives';

export type LeftSourceFilter = 'all' | 'selected' | 'draft' | 'shared';
export type LibraryViewMode = 'list' | 'grid';

interface MaterialLibraryPaneProps {
  cluster: Cluster;
  clusterItems: Item[];
  filteredSources: Item[];
  draftCount: number;
  unattachedGlobalItems: Item[];
  sourceFilter: LeftSourceFilter;
  sourceSearch: string;
  collapsed: boolean;
  expanded: boolean;
  activeFocusedItemId: string | null;
  onToggleCollapse: (collapsed: boolean) => void;
  onToggleExpand: () => void;
  onChangeFilter: (filter: LeftSourceFilter) => void;
  onChangeSearch: (q: string) => void;
  onOpenItem: (itemId: string) => void;
}

export const MaterialLibraryPane: React.FC<MaterialLibraryPaneProps> = ({
  cluster,
  clusterItems,
  filteredSources,
  draftCount,
  unattachedGlobalItems,
  sourceFilter,
  sourceSearch,
  collapsed,
  expanded,
  activeFocusedItemId,
  onToggleCollapse,
  onToggleExpand,
  onChangeFilter,
  onChangeSearch,
  onOpenItem,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  const [viewMode, setViewMode] = useState<LibraryViewMode>('list');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatContent, setNewMatContent] = useState('');
  const [dragOverLeft, setDragOverLeft] = useState(false);

  const allSelected =
    clusterItems.length > 0 &&
    cluster.selectedSourceIds.length === clusterItems.length;

  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverLeft(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      files.forEach((f) => {
        gscActions.addMaterialToCluster(cluster.id, {
          title: f.name.replace(/\.[^.]+$/, ''),
          kind: 'file',
          content: L({
            'zh-CN': `从本地拖入文件：${f.name}（${Math.max(1, Math.round(f.size / 1024))} KB）。`,
            'zh-TW': `從本地拖入檔案：${f.name}（${Math.max(1, Math.round(f.size / 1024))} KB）。`,
            'en-US': `Dropped local file: ${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB).`,
          }),
        });
      });
    } else {
      const droppedText = e.dataTransfer.getData('text/plain');
      if (droppedText) {
        gscActions.addMaterialToCluster(cluster.id, {
          title: droppedText.slice(0, 28),
          kind: 'document',
          content: droppedText,
        });
      }
    }
  };

  const handleAddNewMaterial = () => {
    if (!newMatTitle.trim()) return;
    gscActions.addMaterialToCluster(cluster.id, {
      title: newMatTitle,
      kind: 'document',
      content: newMatContent.trim() || undefined,
    });
    setNewMatTitle('');
    setNewMatContent('');
    setShowAddMenu(false);
  };

  const handleToggleExpand = () => {
    if (!expanded && viewMode === 'list') {
      // Automatically present gallery grid when expanding to full stage
      setViewMode('grid');
    }
    onToggleExpand();
  };

  if (collapsed && !expanded) {
    return (
      <button
        type="button"
        onClick={() => onToggleCollapse(false)}
        className="flex w-full lg:w-8 shrink-0 flex-row lg:flex-col items-center justify-between rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-4 py-2.5 lg:px-0 lg:py-4 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer"
        title={L({ 'zh-CN': '展开资料库', 'zh-TW': '展開資料庫', 'en-US': 'Expand material library' })}
        aria-label={L({ 'zh-CN': '展开资料库', 'zh-TW': '展開資料庫', 'en-US': 'Expand material library' })}
      >
        <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={2.2} />
        <span className="text-[11px] font-bold tabular-nums tracking-widest lg:[writing-mode:vertical-rl]">
          {L({
            'zh-CN': `资料库 · ${clusterItems.length} 份（已选 ${cluster.selectedSourceIds.length}）`,
            'zh-TW': `資料庫 · ${clusterItems.length} 份（已選 ${cluster.selectedSourceIds.length}）`,
            'en-US': `Library · ${clusterItems.length} (${cluster.selectedSourceIds.length} selected)`,
          })}
        </span>
        <span className="h-3" />
      </button>
    );
  }

  const filterTabs: Array<{ id: LeftSourceFilter; label: string }> = [
    { id: 'all', label: L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' }) },
    { id: 'selected', label: L({ 'zh-CN': '已选', 'zh-TW': '已選', 'en-US': 'Selected' }) },
    {
      id: 'draft',
      label: draftCount > 0
        ? L({ 'zh-CN': `草稿 ${draftCount}`, 'zh-TW': `草稿 ${draftCount}`, 'en-US': `Drafts ${draftCount}` })
        : L({ 'zh-CN': '草稿', 'zh-TW': '草稿', 'en-US': 'Drafts' }),
    },
    { id: 'shared', label: L({ 'zh-CN': '跨项目', 'zh-TW': '跨專案', 'en-US': 'Shared' }) },
  ];

  return (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        setDragOverLeft(true);
      }}
      onDragLeave={() => setDragOverLeft(false)}
      onDrop={handleDropFiles}
      aria-label={L({ 'zh-CN': '资料库', 'zh-TW': '資料庫', 'en-US': 'Material library' })}
      className={`flex flex-col rounded-[18px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 transition-all overflow-hidden ${
        expanded
          ? 'flex-1 w-full h-full min-h-0'
          : 'w-full lg:w-[304px] shrink-0 max-h-[420px] lg:max-h-none'
      } ${dragOverLeft ? 'border-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)]/25' : ''}`}
    >
      {/* Header + Controls */}
      <div
        className={`border-b border-[var(--gsc-border-subtle)] ${
          expanded ? 'px-5 py-4 space-y-3.5' : 'p-3.5 space-y-2.5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <span
              className={`font-bold tracking-tight text-[var(--gsc-ink-primary)] ${
                expanded ? 'text-[19px]' : 'text-[14px]'
              }`}
            >
              {L({ 'zh-CN': '资料库', 'zh-TW': '資料庫', 'en-US': 'Library' })}
            </span>
            <span className="text-[12px] font-semibold font-mono-tabular text-[var(--gsc-ink-muted)] tabular-nums shrink-0">
              {L({ 'zh-CN': `${clusterItems.length} 份`, 'zh-TW': `${clusterItems.length} 份`, 'en-US': `${clusterItems.length}` })}
            </span>
            {expanded && (
              <span className="hidden sm:inline text-[12px] text-[var(--gsc-ink-muted)] truncate">
                · {cluster.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Expanded Inline Search */}
            {expanded && (
              <div className="relative w-48 sm:w-64 mr-1">
                <Search
                  className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)] pointer-events-none"
                  strokeWidth={2.2}
                />
                <input
                  type="text"
                  value={sourceSearch}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder={L({ 'zh-CN': '搜索资料库…', 'zh-TW': '搜尋資料庫…', 'en-US': 'Search library…' })}
                  className="cf-input-well w-full h-8.5 pl-8.5 pr-7 rounded-[9px] bg-[var(--gsc-rail)]/80 border border-[var(--gsc-border)] text-[12.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                {sourceSearch && (
                  <button
                    type="button"
                    onClick={() => onChangeSearch('')}
                    className="absolute right-2.5 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({ 'zh-CN': '清除搜索', 'zh-TW': '清除搜尋', 'en-US': 'Clear search' })}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                )}
              </div>
            )}

            {/* Grid / List View Switcher */}
            <div
              className="inline-flex items-center rounded-[8px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
              role="group"
              aria-label={L({ 'zh-CN': '资料库视角切换', 'zh-TW': '資料庫視角切換', 'en-US': 'Library view toggle' })}
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex h-6 w-6 items-center justify-center rounded-[6px] cursor-pointer transition-all duration-100 ${
                  viewMode === 'grid'
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border-strong)] shadow-[var(--shadow-btn-secondary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                }`}
                title={L({ 'zh-CN': '网格视角', 'zh-TW': '網格視角', 'en-US': 'Grid view' })}
                aria-label={L({ 'zh-CN': '网格视角', 'zh-TW': '網格視角', 'en-US': 'Grid view' })}
                aria-pressed={viewMode === 'grid'}
              >
                <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex h-6 w-6 items-center justify-center rounded-[6px] cursor-pointer transition-all duration-100 ${
                  viewMode === 'list'
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border-strong)] shadow-[var(--shadow-btn-secondary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                }`}
                title={L({ 'zh-CN': '列表视角', 'zh-TW': '列表視角', 'en-US': 'List view' })}
                aria-label={L({ 'zh-CN': '列表视角', 'zh-TW': '列表視角', 'en-US': 'List view' })}
                aria-pressed={viewMode === 'list'}
              >
                <List className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => gscActions.openAddMaterialModal(cluster.id)}
              className={`rounded-[7px] px-2.5 font-bold cursor-pointer whitespace-nowrap transition-colors duration-75 ${
                expanded
                  ? 'h-8 bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90 text-[12px]'
                  : 'h-7 text-[11.5px] text-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)]'
              }`}
              title={L({ 'zh-CN': '上传文件并智能分流', 'zh-TW': '上傳檔案並智慧分流', 'en-US': 'Upload files & smart route' })}
            >
              {L({ 'zh-CN': '+ 导入', 'zh-TW': '+ 匯入', 'en-US': '+ Import' })}
            </button>

            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="rounded-[7px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
              title={L({ 'zh-CN': '快速文本录入或关联已有材料', 'zh-TW': '快速文字錄入或關聯已有材料', 'en-US': 'Quick text note or link existing' })}
              aria-label={L({ 'zh-CN': '快速文本录入或关联已有材料', 'zh-TW': '快速文字錄入或關聯已有材料', 'en-US': 'Quick text note or link existing' })}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>

            {/* Expand / Restore Split View Toggle */}
            <button
              type="button"
              onClick={handleToggleExpand}
              className={`inline-flex items-center gap-1 rounded-[7px] px-1.5 h-7 text-[11.5px] font-bold transition-colors duration-75 cursor-pointer whitespace-nowrap ${
                expanded
                  ? 'border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)]'
                  : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
              title={expanded
                ? L({ 'zh-CN': '退出展开，恢复工作台分栏', 'zh-TW': '退出展開，恢復工作台分欄', 'en-US': 'Restore split view' })
                : L({ 'zh-CN': '展开资料库全屏视图', 'zh-TW': '展開資料庫全螢幕視圖', 'en-US': 'Expand library view' })}
              aria-label={expanded
                ? L({ 'zh-CN': '退出展开，恢复工作台分栏', 'zh-TW': '退出展開，恢復工作台分欄', 'en-US': 'Restore split view' })
                : L({ 'zh-CN': '展开资料库全屏视图', 'zh-TW': '展開資料庫全螢幕視圖', 'en-US': 'Expand library view' })}
            >
              {expanded ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span className="hidden sm:inline">{L({ 'zh-CN': '收起', 'zh-TW': '收起', 'en-US': 'Collapse' })}</span>
                </>
              ) : (
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
              )}
            </button>

            {!expanded && (
              <button
                type="button"
                onClick={() => onToggleCollapse(true)}
                className="rounded-[7px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                title={L({ 'zh-CN': '折叠资料库', 'zh-TW': '摺疊資料庫', 'en-US': 'Collapse library' })}
                aria-label={L({ 'zh-CN': '折叠资料库', 'zh-TW': '摺疊資料庫', 'en-US': 'Collapse library' })}
              >
                <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>

        {showAddMenu && (
          <div className="cf-card p-3 space-y-2.5 max-w-xl">
            <div className="text-[12px] font-bold text-[var(--gsc-ink-primary)]">
              {L({ 'zh-CN': '录入或关联材料（支持直接拖入文件）', 'zh-TW': '錄入或關聯材料（支援直接拖入檔案）', 'en-US': 'Add or link material (drag & drop supported)' })}
            </div>
            <input
              type="text"
              value={newMatTitle}
              onChange={(e) => setNewMatTitle(e.target.value)}
              placeholder={L({ 'zh-CN': '输入材料标题…', 'zh-TW': '輸入材料標題…', 'en-US': 'Material title…' })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newMatTitle.trim()) {
                  handleAddNewMaterial();
                }
              }}
              className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <textarea
              rows={2}
              value={newMatContent}
              onChange={(e) => setNewMatContent(e.target.value)}
              placeholder={L({ 'zh-CN': '可选：粘贴正文摘要或关键原话…', 'zh-TW': '可選：貼上正文摘要或關鍵原話…', 'en-US': 'Optional: paste summary or key quote…' })}
              className="cf-input-well w-full p-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
            />
            <div className="flex justify-end gap-1.5">
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setShowAddMenu(false)}
              >
                {L({ 'zh-CN': '收起', 'zh-TW': '收起', 'en-US': 'Close' })}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="cf-primary"
                disabled={!newMatTitle.trim()}
                onClick={handleAddNewMaterial}
              >
                {L({ 'zh-CN': '导入并勾选', 'zh-TW': '匯入並勾選', 'en-US': 'Import & Select' })}
              </ActionButton>
            </div>
            {unattachedGlobalItems.length > 0 && (
              <div className="pt-1.5 border-t border-[var(--gsc-border)] space-y-1">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '从全局原始库关联：', 'zh-TW': '從全域原始庫關聯：', 'en-US': 'Link from global Raw library:' })}
                </div>
                <div className="max-h-24 overflow-y-auto space-y-0.5">
                  {unattachedGlobalItems.slice(0, 6).map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        gscActions.addMaterialToCluster(cluster.id, {
                          existingItemId: it.id,
                        });
                        setShowAddMenu(false);
                      }}
                      className="block w-full text-left truncate rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                    >
                      + {it.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filter Tabs Row (Compact 4-tab well when narrow; spacious horizontal bar when expanded) */}
        {expanded ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--gsc-surface-muted)] p-1 border border-[var(--gsc-border)]"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
              role="tablist"
              aria-label={L({ 'zh-CN': '资料库筛选', 'zh-TW': '資料庫篩選', 'en-US': 'Library filter' })}
            >
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={sourceFilter === tab.id}
                  onClick={() => onChangeFilter(tab.id)}
                  className={`h-7 px-3.5 rounded-[7px] text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all duration-100 ${
                    sourceFilter === tab.id
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border-strong)] shadow-[var(--shadow-btn-secondary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[12px] text-[var(--gsc-ink-muted)]">
              <span className="font-mono-tabular tabular-nums">
                {L({
                  'zh-CN': `已勾选 ${cluster.selectedSourceIds.length} / ${clusterItems.length} 份进入推理边界`,
                  'zh-TW': `已勾選 ${cluster.selectedSourceIds.length} / ${clusterItems.length} 份進入推理邊界`,
                  'en-US': `${cluster.selectedSourceIds.length} / ${clusterItems.length} in reasoning boundary`,
                })}
              </span>
              <button
                type="button"
                onClick={() => gscActions.toggleAllClusterSources(cluster.id)}
                className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 h-7 text-[11.5px] font-bold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] whitespace-nowrap cursor-pointer"
              >
                {allSelected
                  ? L({ 'zh-CN': '全部取消', 'zh-TW': '全部取消', 'en-US': 'Clear all' })
                  : L({ 'zh-CN': '全选边界', 'zh-TW': '全選邊界', 'en-US': 'Select all' })}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              className="grid grid-cols-4 gap-0.5 rounded-[8px] bg-[var(--gsc-surface-muted)] p-0.5 border border-[var(--gsc-border)]"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
              role="tablist"
              aria-label={L({ 'zh-CN': '资料库筛选', 'zh-TW': '資料庫篩選', 'en-US': 'Library filter' })}
            >
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={sourceFilter === tab.id}
                  onClick={() => onChangeFilter(tab.id)}
                  className={`h-7 rounded-[6px] text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all duration-100 ${
                    sourceFilter === tab.id
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
                  strokeWidth={2.2}
                />
                <input
                  type="text"
                  value={sourceSearch}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder={L({ 'zh-CN': '搜索材料…', 'zh-TW': '搜尋材料…', 'en-US': 'Search materials…' })}
                  className="cf-input-well w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>
              <button
                type="button"
                onClick={() => gscActions.toggleAllClusterSources(cluster.id)}
                className="text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap cursor-pointer px-1.5"
              >
                {allSelected
                  ? L({ 'zh-CN': '全不选', 'zh-TW': '全不選', 'en-US': 'None' })
                  : L({ 'zh-CN': '全选', 'zh-TW': '全選', 'en-US': 'All' })}
              </button>
            </div>
          </>
        )}

        {sourceFilter === 'draft' && draftCount > 0 && (
          <div className="flex items-center justify-between pt-0.5 text-[11px]">
            <span className="text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': `${draftCount} 份随手草稿待清理`,
                'zh-TW': `${draftCount} 份隨手草稿待清理`,
                'en-US': `${draftCount} quick draft(s) to confirm`,
              })}
            </span>
            <button
              type="button"
              onClick={() => gscActions.confirmClusterDrafts(cluster.id)}
              className="font-bold text-[var(--cf-orange)] hover:underline cursor-pointer"
            >
              {L({ 'zh-CN': '全部转正', 'zh-TW': '全部轉正', 'en-US': 'Confirm All' })}
            </button>
          </div>
        )}
      </div>

      {/* Body: Grid View or List View */}
      <div
        className={`gsc-no-scrollbar flex-1 overflow-y-auto ${
          expanded ? 'p-5' : 'p-2.5'
        }`}
      >
        {filteredSources.length === 0 ? (
          <div className="p-4">
            <EmptyState
              description={
                clusterItems.length === 0
                  ? L({ 'zh-CN': '这个 Cluster 还没有材料。', 'zh-TW': '這個 Cluster 還沒有材料。', 'en-US': 'No materials in this Cluster yet.' })
                  : L({ 'zh-CN': '当前筛选下没有匹配材料。', 'zh-TW': '當前篩選下沒有符合材料。', 'en-US': 'No matching materials.' })
              }
              actionLabel={
                clusterItems.length === 0
                  ? L({ 'zh-CN': '导入第一份材料', 'zh-TW': '匯入第一份材料', 'en-US': 'Import First Material' })
                  : L({ 'zh-CN': '显示全部来源', 'zh-TW': '顯示全部來源', 'en-US': 'Show All Sources' })
              }
              onAction={() => {
                if (clusterItems.length === 0) {
                  setShowAddMenu(true);
                } else {
                  onChangeFilter('all');
                  onChangeSearch('');
                }
              }}
            />
          </div>
        ) : viewMode === 'grid' ? (
          <div
            className={
              expanded
                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5'
                : 'grid grid-cols-2 gap-2'
            }
          >
            {filteredSources.map((item) => {
              const checked = cluster.selectedSourceIds.includes(item.id);
              const isFocused = activeFocusedItemId === item.id;
              const sharedAcross = item.clusterIds.length > 1;
              const { badgeLabel } = resolveMaterialFormat(item);

              return (
                <div
                  key={item.id}
                  onClick={() => onOpenItem(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenItem(item.id);
                    }
                  }}
                  title={item.title}
                  className={`group relative flex flex-col rounded-[14px] border overflow-hidden cursor-pointer transition-all duration-150 ${
                    isFocused
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-tau)]/65 shadow-[var(--shadow-card-hover)]'
                      : checked
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]'
                      : 'bg-[var(--gsc-surface)]/80 border-[var(--gsc-border)] opacity-85 hover:opacity-100 hover:-translate-y-0.5 hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  {/* Card Top Bar: Mini Format Logo + Title + Selection Checkbox */}
                  <div
                    className={`flex items-center gap-2 border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)] ${
                      expanded ? 'px-3 py-2.5' : 'px-2 py-1.5'
                    }`}
                  >
                    <MaterialFormatLogo item={item} size={expanded ? 16 : 14} />
                    <span
                      className={`flex-1 truncate font-bold text-[var(--gsc-ink-primary)] ${
                        expanded ? 'text-[12px]' : 'text-[11px]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() =>
                        gscActions.toggleClusterSource(cluster.id, item.id)
                      }
                      aria-label={L({ 'zh-CN': `勾选 ${item.title}`, 'zh-TW': `勾選 ${item.title}`, 'en-US': `Select ${item.title}` })}
                      className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer shrink-0 rounded"
                    />
                  </div>

                  {/* Visual Thumbnail / Oversized Matte Format Canvas */}
                  <div
                    className={`relative flex items-center justify-center overflow-hidden bg-[var(--gsc-rail)] ${
                      expanded ? 'h-[146px]' : 'h-[86px]'
                    }`}
                  >
                    {item.cloudAsset?.previewDataUrl ? (
                      <img
                        src={item.cloudAsset.previewDataUrl}
                        alt={item.title}
                        className="h-full w-full object-contain p-2.5 transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 transition-transform duration-200 group-hover:scale-105">
                        <MaterialFormatLogo
                          item={item}
                          size={expanded ? 48 : 32}
                        />
                        {expanded && (
                          <span className="text-[10.5px] font-mono-tabular font-bold tracking-wide text-[var(--gsc-ink-muted)]">
                            {badgeLabel}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Status dot corner */}
                    {(item.isDraft || sharedAcross || checked) && (
                      <span
                        className={`absolute top-2 left-2 h-1.5 w-1.5 rounded-full ${
                          item.isDraft
                            ? 'bg-[var(--gsc-tau)]'
                            : checked
                            ? 'bg-[var(--cf-orange)]'
                            : 'bg-[var(--cf-blue)]'
                        }`}
                        title={
                          item.isDraft
                            ? L({ 'zh-CN': '草稿', 'zh-TW': '草稿', 'en-US': 'Draft' })
                            : checked
                            ? L({ 'zh-CN': '已纳入推理边界', 'zh-TW': '已納入推理邊界', 'en-US': 'In reasoning boundary' })
                            : L({ 'zh-CN': '跨项目复用', 'zh-TW': '跨專案復用', 'en-US': 'Shared across Clusters' })
                        }
                      />
                    )}

                    {/* Hover Quick Actions */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-2 right-2 flex items-center gap-0.5 rounded-[8px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]/92 backdrop-blur-sm p-0.5 shadow-[var(--shadow-btn-secondary)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
                    >
                      {item.isDraft && (
                        <button
                          type="button"
                          onClick={() => gscActions.confirmDraftItem(item.id)}
                          className="p-1 rounded-[6px] text-[var(--gsc-tau)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                          title={L({ 'zh-CN': '转为正式材料', 'zh-TW': '轉為正式材料', 'en-US': 'Promote to regular material' })}
                          aria-label={L({ 'zh-CN': `转正 ${item.title}`, 'zh-TW': `轉正 ${item.title}`, 'en-US': `Confirm ${item.title}` })}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.2} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenItem(item.id)}
                        className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                        title={L({ 'zh-CN': '打开文件预览器', 'zh-TW': '打開檔案預覽器', 'en-US': 'Open file viewer' })}
                        aria-label={L({ 'zh-CN': `预览 ${item.title}`, 'zh-TW': `預覽 ${item.title}`, 'en-US': `Preview ${item.title}` })}
                      >
                        <Eye className="h-3 w-3" strokeWidth={2.2} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          gscActions.removeMaterialFromCluster(cluster.id, item.id)
                        }
                        className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                        title={L({ 'zh-CN': '从当前 Cluster 移出', 'zh-TW': '從當前 Cluster 移出', 'en-US': 'Remove from Cluster' })}
                        aria-label={L({ 'zh-CN': `移出 ${item.title}`, 'zh-TW': `移出 ${item.title}`, 'en-US': `Remove ${item.title}` })}
                      >
                        <FolderMinus className="h-3 w-3" strokeWidth={2.2} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className={
              expanded
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2'
                : 'space-y-1'
            }
          >
            {filteredSources.map((item) => {
              const checked = cluster.selectedSourceIds.includes(item.id);
              const isFocused = activeFocusedItemId === item.id;
              const sharedAcross = item.clusterIds.length > 1;
              return (
                <div
                  key={item.id}
                  className={`group flex h-[44px] items-center gap-2 rounded-[10px] border px-2.5 transition-all duration-100 ${
                    isFocused
                      ? 'bg-[var(--gsc-tau-soft)]/35 border-[var(--gsc-tau)]/55 shadow-[var(--shadow-card)]'
                      : checked
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent hover:bg-[var(--gsc-surface-muted)]/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      gscActions.toggleClusterSource(cluster.id, item.id)
                    }
                    aria-label={L({ 'zh-CN': `勾选 ${item.title}`, 'zh-TW': `勾選 ${item.title}`, 'en-US': `Select ${item.title}` })}
                    className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer shrink-0 rounded"
                  />

                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    title={item.title}
                    className="flex flex-1 items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    {item.cloudAsset?.previewDataUrl ? (
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--gsc-border)] overflow-hidden p-0.5"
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
                      </span>
                    ) : (
                      <MaterialFormatLogo item={item} size={22} />
                    )}

                    <span className="truncate text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] group-hover:text-[var(--gsc-ink-primary)]">
                      {item.title}
                    </span>

                    {(item.isDraft || sharedAcross) && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          item.isDraft
                            ? 'bg-[var(--gsc-tau)]'
                            : 'bg-[var(--cf-blue)]'
                        }`}
                        title={
                          item.isDraft
                            ? L({ 'zh-CN': '草稿', 'zh-TW': '草稿', 'en-US': 'Draft' })
                            : L({ 'zh-CN': '跨项目复用材料', 'zh-TW': '跨專案復用材料', 'en-US': 'Shared across Clusters' })
                        }
                      />
                    )}
                  </button>

                  {/* Hover Quick Actions */}
                  <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    {item.isDraft && (
                      <button
                        type="button"
                        onClick={() => gscActions.confirmDraftItem(item.id)}
                        className="p-1 rounded-[6px] text-[var(--gsc-tau)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                        title={L({ 'zh-CN': '转为正式材料', 'zh-TW': '轉為正式材料', 'en-US': 'Promote to regular material' })}
                        aria-label={L({ 'zh-CN': `转正 ${item.title}`, 'zh-TW': `轉正 ${item.title}`, 'en-US': `Confirm ${item.title}` })}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenItem(item.id)}
                      className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                      title={L({ 'zh-CN': '打开文件预览器', 'zh-TW': '打開檔案預覽器', 'en-US': 'Open file viewer' })}
                      aria-label={L({ 'zh-CN': `预览 ${item.title}`, 'zh-TW': `預覽 ${item.title}`, 'en-US': `Preview ${item.title}` })}
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        gscActions.removeMaterialFromCluster(cluster.id, item.id)
                      }
                      className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                      title={L({ 'zh-CN': '从当前 Cluster 移出', 'zh-TW': '從當前 Cluster 移出', 'en-US': 'Remove from Cluster' })}
                      aria-label={L({ 'zh-CN': `移出 ${item.title}`, 'zh-TW': `移出 ${item.title}`, 'en-US': `Remove ${item.title}` })}
                    >
                      <FolderMinus className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Boundary Summary */}
      <div className="px-4 py-2.5 border-t border-[var(--gsc-border-subtle)] text-[11px] font-semibold text-[var(--gsc-ink-muted)] flex items-center justify-between">
        <span>
          {L({
            'zh-CN': '勾选即推理边界 · 点击直接预览文件',
            'zh-TW': '勾選即推理邊界 · 點擊直接預覽檔案',
            'en-US': 'Checked = Reasoning boundary · Click to preview',
          })}
        </span>
        <span className="font-mono-tabular tabular-nums">
          {cluster.selectedSourceIds.length}/{clusterItems.length}
        </span>
      </div>
    </aside>
  );
};

