import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Folder,
  FolderOpen,
  FolderTree,
  GitBranch,
  Maximize2,
  Monitor,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type { Cluster, Item } from '../../types/gsc';
import {
  projectClusterRepoTree,
  type RepoFileEntry,
} from '../../utils/clusterWorkspaceProjection';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, EmptyState } from '../ui/Primitives';

interface ClusterFilesViewProps {
  cluster: Cluster;
  clusterItems: Item[];
  clusterObjects: Item[];
  selectedFileId: string | null;
  onSelectFile: (itemId: string) => void;
  onOpenPreviewer: (itemId: string) => void;
  onOpenDeepSource: (itemId: string) => void;
}

export const ClusterFilesView: React.FC<ClusterFilesViewProps> = ({
  cluster,
  clusterItems,
  clusterObjects,
  selectedFileId,
  onSelectFile,
  onOpenPreviewer,
  onOpenDeepSource,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  const folderGroups = useMemo(
    () => projectClusterRepoTree(cluster, clusterItems, clusterObjects, language),
    [cluster, clusterItems, clusterObjects, language]
  );

  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [treeQuery, setTreeQuery] = useState('');

  const filteredFolderGroups = useMemo(() => {
    const q = treeQuery.trim().toLowerCase();
    if (!q) return folderGroups;
    return folderGroups
      .map((folder) => ({
        ...folder,
        files: folder.files.filter(
          (f) =>
            f.fileName.toLowerCase().includes(q) ||
            f.item.title.toLowerCase().includes(q) ||
            folder.name.toLowerCase().includes(q)
        ),
      }))
      .filter((folder) => folder.files.length > 0);
  }, [folderGroups, treeQuery]);

  const allFiles = useMemo(
    () => folderGroups.flatMap((g) => g.files),
    [folderGroups]
  );

  const activeFile: RepoFileEntry | null = useMemo(() => {
    if (selectedFileId) {
      const found = allFiles.find((f) => f.id === selectedFileId);
      if (found) return found;
    }
    return allFiles[0] ?? null;
  }, [selectedFileId, allFiles]);

  const allFoldersClosed =
    filteredFolderGroups.length > 0 &&
    filteredFolderGroups.every((g) => Boolean(collapsedFolders[g.id]));

  const toggleFolder = (folderId: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const toggleAllFolders = () => {
    if (allFoldersClosed) {
      setCollapsedFolders({});
    } else {
      const next: Record<string, boolean> = {};
      folderGroups.forEach((g) => {
        next[g.id] = true;
      });
      setCollapsedFolders(next);
    }
  };

  if (allFiles.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <EmptyState
          description={L({
            'zh-CN': '当前 Cluster 尚未映射任何目录文件。导入本地资料或扩展摘录后，系统会自动按研究、规范、数据与资产建立文件树。',
            'zh-TW': '當前 Cluster 尚未映射任何目錄檔案。匯入本地資料或擴充摘錄後，系統會自動按研究、規範、資料與資產建立檔案樹。',
            'en-US': 'No directory files mapped in this Cluster yet. Import local files or browser clips to auto-build the file tree by research, specs, data, and assets.',
          })}
          actionLabel={L({ 'zh-CN': '导入第一份材料', 'zh-TW': '匯入第一份材料', 'en-US': 'Import First Material' })}
          onAction={() => gscActions.openAddMaterialModal(cluster.id)}
        />
      </div>
    );
  }

  const workspaceSlug = cluster.id.replace('cluster_', 'cluster-');
  const selectedFileCount = allFiles.filter((f) => f.selected).length;

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row overflow-hidden">
      {/* Left Repo Directory Tree */}
      <div className="flex w-full md:w-[328px] lg:w-[352px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-rail)]/45">
        {/* Machined Repo Header Toolbar */}
        <div className="px-3.5 py-3 border-b border-[var(--gsc-border-subtle)] space-y-2.5 bg-[var(--gsc-surface)]/45">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)]">
                <FolderTree className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)] truncate">
                {L({ 'zh-CN': '项目文件树', 'zh-TW': '專案檔案樹', 'en-US': 'Project Files' })}
              </span>
              <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                {folderGroups.length}d · {allFiles.length}f
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleAllFolders}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                title={allFoldersClosed
                  ? L({ 'zh-CN': '全部展开目录', 'zh-TW': '全部展開目錄', 'en-US': 'Expand all folders' })
                  : L({ 'zh-CN': '全部折叠目录', 'zh-TW': '全部摺疊目錄', 'en-US': 'Collapse all folders' })}
                aria-label={allFoldersClosed
                  ? L({ 'zh-CN': '全部展开目录', 'zh-TW': '全部展開目錄', 'en-US': 'Expand all folders' })
                  : L({ 'zh-CN': '全部折叠目录', 'zh-TW': '全部摺疊目錄', 'en-US': 'Collapse all folders' })}
              >
                {allFoldersClosed ? (
                  <ChevronsUpDown className="h-3.5 w-3.5" strokeWidth={2.2} />
                ) : (
                  <ChevronsDownUp className="h-3.5 w-3.5" strokeWidth={2.2} />
                )}
              </button>
              <button
                type="button"
                onClick={() => gscActions.openAddMaterialModal(cluster.id)}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 h-6 text-[11px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] hover:text-[var(--cf-orange)] shadow-[var(--shadow-btn-secondary)] cursor-pointer transition-colors whitespace-nowrap"
              >
                <Plus className="h-3 w-3" strokeWidth={2.2} />
                <span>{L({ 'zh-CN': '添加', 'zh-TW': '新增', 'en-US': 'Add' })}</span>
              </button>
            </div>
          </div>

          {/* Inline File Filter Input */}
          <div className="relative">
            <Search
              className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--gsc-ink-muted)] pointer-events-none"
              strokeWidth={2.2}
            />
            <input
              type="text"
              value={treeQuery}
              onChange={(e) => setTreeQuery(e.target.value)}
              placeholder={L({ 'zh-CN': '过滤文件名或目录…', 'zh-TW': '過濾檔名或目錄…', 'en-US': 'Filter filename or folder…' })}
              className="cf-input-well w-full h-7.5 pl-8 pr-7 rounded-[7px] bg-[var(--gsc-surface-muted)]/90 border border-[var(--gsc-border)] text-[11.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-blue)]"
            />
            {treeQuery && (
              <button
                type="button"
                onClick={() => setTreeQuery('')}
                className="absolute right-2 top-1.5 rounded p-0.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label={L({ 'zh-CN': '清除文件树过滤', 'zh-TW': '清除檔案樹過濾', 'en-US': 'Clear file filter' })}
              >
                <X className="h-3 w-3" strokeWidth={2.2} />
              </button>
            )}
          </div>

          {/* Repo URI & Branch Meta Strip */}
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--gsc-ink-muted)] font-mono-tabular px-0.5">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)] shrink-0"
                style={{ boxShadow: '0 0 6px var(--gsc-emerald)' }}
              />
              <Monitor className="h-3 w-3 shrink-0" strokeWidth={2.2} />
              <span className="truncate">gsc://{workspaceSlug}</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <GitBranch className="h-3 w-3" strokeWidth={2.2} />
              <span>main</span>
              <span
                className="text-[var(--cf-orange)] font-bold"
                title={L({ 'zh-CN': '已纳入边界文件数', 'zh-TW': '已納入邊界檔案數', 'en-US': 'Files included in boundary' })}
              >
                +{selectedFileCount}
              </span>
            </span>
          </div>
        </div>

        {/* Scrollable Folder & File Hierarchy with Crisp Vertical Guide Rails */}
        <div className="gsc-no-scrollbar flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {filteredFolderGroups.length === 0 ? (
            <div className="px-3 py-6 text-center text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': `没有匹配「${treeQuery}」的目录或文件`,
                'zh-TW': `沒有符合「${treeQuery}」的目錄或檔案`,
                'en-US': `No folders or files matching "${treeQuery}"`,
              })}
            </div>
          ) : (
            filteredFolderGroups.map((folder) => {
              const isClosed = !treeQuery.trim() && Boolean(collapsedFolders[folder.id]);
              const selectedInFolder = folder.files.filter((f) => f.selected).length;

              return (
                <div key={folder.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleFolder(folder.id)}
                    className="group flex w-full items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-left hover:bg-[var(--gsc-surface)]/80 transition-colors cursor-pointer"
                    title={folder.description}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {isClosed ? (
                        <ChevronRight
                          className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0 transition-colors"
                          strokeWidth={2.2}
                        />
                      ) : (
                        <ChevronDown
                          className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0 transition-colors"
                          strokeWidth={2.2}
                        />
                      )}
                      <span
                        className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-[6px] border"
                        style={{
                          backgroundColor: `${folder.tintColor}18`,
                          borderColor: `${folder.tintColor}38`,
                          color: folder.tintColor,
                        }}
                      >
                        {isClosed ? (
                          <Folder className="h-3.5 w-3.5" strokeWidth={2.2} />
                        ) : (
                          <FolderOpen className="h-3.5 w-3.5" strokeWidth={2.2} />
                        )}
                      </span>
                      <span className="text-[12px] font-bold font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                        {folder.pathLabel}
                      </span>
                    </span>
                    <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                      {selectedInFolder > 0 ? (
                        <span>
                          <span className="text-[var(--cf-orange)] font-bold">{selectedInFolder}</span>
                          /{folder.files.length}
                        </span>
                      ) : (
                        folder.files.length
                      )}
                    </span>
                  </button>

                  {!isClosed && (
                    <ul className="relative ml-[15px] pl-3 border-l border-[var(--gsc-border-strong)]/60 space-y-0.5 py-0.5">
                      {folder.files.map((file) => {
                        const isActive = activeFile?.id === file.id;
                        return (
                          <li key={file.id} className="relative">
                            {/* Branch connector tick */}
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute -left-3 top-1/2 h-px w-2.5 transition-colors ${
                                isActive
                                  ? 'bg-[var(--cf-orange)]'
                                  : 'bg-[var(--gsc-border-strong)]/50'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => onSelectFile(file.id)}
                              onDoubleClick={() => onOpenPreviewer(file.id)}
                              title={L({
                                'zh-CN': '单击在右侧查看，双击打开文件预览器',
                                'zh-TW': '單擊在右側查看，雙擊打開檔案預覽器',
                                'en-US': 'Click to preview inline, double-click to open file viewer',
                              })}
                              className={`relative flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5 text-left cursor-pointer transition-all duration-100 ${
                                isActive
                                  ? 'bg-[var(--gsc-surface-elevated)] border border-[var(--gsc-border-strong)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                  : 'border border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:border-[var(--gsc-border)] hover:text-[var(--gsc-ink-primary)]'
                              }`}
                            >
                              {isActive && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--cf-orange)]"
                                />
                              )}
                              <span className="flex items-center gap-2 min-w-0">
                                <MaterialFormatLogo item={file.item} size={17} />
                                <span className="truncate text-[12px] font-semibold">
                                  {file.fileName}
                                </span>
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                {file.selected && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
                                    title={L({ 'zh-CN': '已纳入当前推理边界', 'zh-TW': '已納入當前推理邊界', 'en-US': 'Included in active boundary' })}
                                  />
                                )}
                                {file.isDraft && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]"
                                    title={L({ 'zh-CN': '随手草稿', 'zh-TW': '隨手草稿', 'en-US': 'Quick draft' })}
                                  />
                                )}
                                <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                  {file.sizeLabel}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Inline File Preview & Boundary Inspector (Obsidian Borderless) */}
      <div className="gsc-doc-stage flex-1 min-w-0 overflow-y-auto px-6 py-6 lg:px-10 lg:py-8">
        {activeFile && (
          <div className="mx-auto max-w-[700px] space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--gsc-border-subtle)]">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--gsc-surface-muted)]/60">
                  <MaterialFormatLogo item={activeFile.item} size={24} />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    <span className="text-[var(--gsc-ink-secondary)]">{workspaceSlug}</span>
                    <span aria-hidden="true">/</span>
                    <span>{activeFile.folderId}</span>
                    <span aria-hidden="true">/</span>
                    <span className="font-bold text-[var(--gsc-ink-primary)] truncate">
                      {activeFile.fileName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeFile.sizeLabel}</span>
                  </div>
                  <h3 className="text-[20px] font-bold text-[var(--gsc-ink-primary)] leading-snug tracking-tight">
                    {activeFile.item.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <span>{activeFile.item.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeFile.item.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {L({
                        'zh-CN': `更新于 ${formatRelativeTime(activeFile.item.lastTouchedAt, language)}`,
                        'zh-TW': `更新於 ${formatRelativeTime(activeFile.item.lastTouchedAt, language)}`,
                        'en-US': `Updated ${formatRelativeTime(activeFile.item.lastTouchedAt, language)}`,
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenPreviewer(activeFile.item.id)}
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>{L({ 'zh-CN': '打开预览器', 'zh-TW': '打開預覽器', 'en-US': 'Open Viewer' })}</span>
                </ActionButton>
                {activeFile.item.category === 'raw' && (
                  <ActionButton
                    size="sm"
                    variant={activeFile.selected ? 'tau' : 'outline'}
                    onClick={() =>
                      gscActions.toggleClusterSource(cluster.id, activeFile.item.id)
                    }
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    <span>
                      {activeFile.selected
                        ? L({ 'zh-CN': '已纳入边界', 'zh-TW': '已納入邊界', 'en-US': 'In Boundary' })
                        : L({ 'zh-CN': '纳入边界', 'zh-TW': '納入邊界', 'en-US': 'Include' })}
                    </span>
                  </ActionButton>
                )}
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenDeepSource(activeFile.item.id)}
                >
                  <span>{L({ 'zh-CN': '在「来源」中深读', 'zh-TW': '在「來源」中深讀', 'en-US': 'Read in Sources' })}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </ActionButton>
              </div>
            </div>

            {activeFile.item.cloudAsset?.previewDataUrl && (
              <div
                onClick={() => onOpenPreviewer(activeFile.item.id)}
                title={L({ 'zh-CN': '点击在文件预览器中查看大图', 'zh-TW': '點擊在檔案預覽器中檢視大圖', 'en-US': 'Click to inspect image in file viewer' })}
                className="rounded-[8px] p-4 flex items-center justify-center max-h-[240px] overflow-hidden cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundImage:
                    'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                  backgroundSize: '14px 14px',
                }}
              >
                <img
                  src={activeFile.item.cloudAsset.previewDataUrl}
                  alt={activeFile.item.title}
                  className="max-h-[200px] object-contain"
                />
              </div>
            )}

            <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-4 py-3 space-y-1">
              <div className="text-[11px] font-semibold tracking-wider text-[var(--cf-blue)] uppercase">
                {L({ 'zh-CN': '结构化摘要', 'zh-TW': '結構化摘要', 'en-US': 'Structured Summary' })}
              </div>
              <p className="text-[14px] font-medium text-[var(--gsc-ink-primary)] leading-[1.72]">
                {activeFile.item.summary}
              </p>
            </div>

            <div className="text-[14.5px] text-[var(--gsc-ink-primary)] leading-[1.82] whitespace-pre-wrap">
              {activeFile.item.content}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

