import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Quote,
  Sparkles,
  StickyNote,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type { Cluster, Item, User } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import { formatRelativeTime } from '../../utils/time';
import { parseStructuredContent } from '../materials/RawDocumentInspector';
import {
  MaterialFormatLogo,
  resolveMaterialFormat,
} from '../ui/MaterialFormatLogo';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { getAxisLabel } from '../ui/TypeIcon';

interface FilePreviewModalProps {
  item: Item | null;
  items: Item[];
  cluster: Cluster;
  users: User[];
  onClose: () => void;
  onSelectItem: (itemId: string) => void;
  onOpenInWorkbench: (itemId: string) => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  item,
  items,
  cluster,
  users,
  onClose,
  onSelectItem,
  onOpenInWorkbench,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [previewSurfaceDark, setPreviewSurfaceDark] = useState(true);
  const [imageZoomed, setImageZoomed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'body' | 'uri' | 'url' | null>(null);

  const currentIndex = useMemo(() => {
    if (!item) return -1;
    return items.findIndex((it) => it.id === item.id);
  }, [item, items]);

  const canStep = items.length > 1 && currentIndex >= 0;

  const stepPrev = () => {
    if (!canStep) return;
    const prevIdx = (currentIndex - 1 + items.length) % items.length;
    onSelectItem(items[prevIdx].id);
  };

  const stepNext = () => {
    if (!canStep) return;
    const nextIdx = (currentIndex + 1) % items.length;
    onSelectItem(items[nextIdx].id);
  };

  useEffect(() => {
    setImageZoomed(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && canStep) {
        e.preventDefault();
        stepPrev();
      } else if (e.key === 'ArrowRight' && canStep) {
        e.preventDefault();
        stepNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const parsed = useMemo(
    () => (item ? parseStructuredContent(item) : { blocks: [] }),
    [item]
  );

  if (!item) return null;

  const { badgeLabel } = resolveMaterialFormat(item, language);
  const isSelected = cluster.selectedSourceIds.includes(item.id);
  const author = users.find((u) => u.id === item.authorId);

  const copyWithFeedback = (
    text: string,
    key: 'body' | 'uri' | 'url',
    toastLabel: string
  ) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    emitTactileToast(toastLabel, 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${L({ 'zh-CN': '文件预览器：', 'zh-TW': '檔案預覽器：', 'en-US': 'File previewer: ' })}${item.title}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gsc-page-enter relative flex h-full max-h-[88vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[20px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-canvas)]"
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        {/* Top Header Toolbar */}
        <header className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
              <MaterialFormatLogo item={item} size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
                  {item.title}
                </h2>
                <span className="shrink-0 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold text-[var(--gsc-ink-secondary)]">
                  {badgeLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                <span>{item.sourceName}</span>
                <span aria-hidden="true">·</span>
                <span>{item.domain}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {L({ 'zh-CN': '更新于 ', 'zh-TW': '更新於 ', 'en-US': 'Updated ' })}
                  {formatRelativeTime(item.lastTouchedAt, language)}
                </span>
                {canStep && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {currentIndex + 1} / {items.length}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {canStep && (
              <div className="inline-flex items-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-0.5 mr-1">
                <button
                  type="button"
                  onClick={stepPrev}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-[6px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title={L({ 'zh-CN': '上一份材料 (←)', 'zh-TW': '上一份材料 (←)', 'en-US': 'Previous material (←)' })}
                  aria-label={L({ 'zh-CN': '上一份材料', 'zh-TW': '上一份材料', 'en-US': 'Previous material' })}
                >
                  <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={stepNext}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-[6px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title={L({ 'zh-CN': '下一份材料 (→)', 'zh-TW': '下一份材料 (→)', 'en-US': 'Next material (→)' })}
                  aria-label={L({ 'zh-CN': '下一份材料', 'zh-TW': '下一份材料', 'en-US': 'Next material' })}
                >
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            )}

            {item.isDraft && (
              <ActionButton
                size="sm"
                variant="tau"
                onClick={() => {
                  gscActions.confirmDraftItem(item.id);
                  emitTactileToast(
                    L({ 'zh-CN': '已转为正式材料', 'zh-TW': '已轉為正式材料', 'en-US': 'Promoted to formal material' }),
                    'success'
                  );
                }}
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{L({ 'zh-CN': '转为正式', 'zh-TW': '轉為正式', 'en-US': 'Promote' })}</span>
              </ActionButton>
            )}

            {item.category === 'raw' && (
              <ActionButton
                size="sm"
                variant={isSelected ? 'cf-primary' : 'outline'}
                onClick={() => gscActions.toggleClusterSource(cluster.id, item.id)}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>
                  {isSelected
                    ? L({ 'zh-CN': '已纳入边界', 'zh-TW': '已納入邊界', 'en-US': 'In scope' })
                    : L({ 'zh-CN': '纳入边界', 'zh-TW': '納入邊界', 'en-US': 'Add to scope' })}
                </span>
              </ActionButton>
            )}

            <button
              type="button"
              onClick={() =>
                copyWithFeedback(
                  `${item.title}\n\n${item.content}`,
                  'body',
                  L({ 'zh-CN': '已复制完整材料内容', 'zh-TW': '已複製完整材料內容', 'en-US': 'Copied full material content' })
                )
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12px] font-bold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] cursor-pointer whitespace-nowrap"
              title={L({ 'zh-CN': '复制全文', 'zh-TW': '複製全文', 'en-US': 'Copy full text' })}
            >
              {copiedKey === 'body' ? (
                <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" strokeWidth={2.2} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={2.2} />
              )}
              <span className="hidden sm:inline">
                {copiedKey === 'body'
                  ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                  : L({ 'zh-CN': '复制', 'zh-TW': '複製', 'en-US': 'Copy' })}
              </span>
            </button>

            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => {
                onClose();
                onOpenInWorkbench(item.id);
              }}
            >
              <span>{L({ 'zh-CN': '在工作台深读', 'zh-TW': '在工作台深讀', 'en-US': 'Open in workbench' })}</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </ActionButton>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] cursor-pointer"
              title={L({ 'zh-CN': '关闭预览器 (Esc)', 'zh-TW': '關閉預覽器 (Esc)', 'en-US': 'Close previewer (Esc)' })}
              aria-label={L({ 'zh-CN': '关闭文件预览器', 'zh-TW': '關閉檔案預覽器', 'en-US': 'Close file previewer' })}
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {/* Scrollable Preview Body (Obsidian Borderless) */}
        <div className="gsc-doc-stage flex-1 overflow-y-auto px-6 py-7 sm:px-12 sm:py-10">
          <div className="mx-auto max-w-[740px] space-y-6">
            {/* High-Resolution Cloud Visual Asset Canvas */}
            {item.cloudAsset && (
              <section aria-label={L({ 'zh-CN': '视觉预览', 'zh-TW': '視覺預覽', 'en-US': 'Visual preview' })} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-bold text-[var(--gsc-ink-primary)]">
                    {L({ 'zh-CN': '视觉原件预览', 'zh-TW': '視覺原件預覽', 'en-US': 'Original visual preview' })}
                    {item.cloudAsset.width && item.cloudAsset.height
                      ? ` · ${item.cloudAsset.width}×${item.cloudAsset.height}`
                      : ''}
                    {` · ${formatBytes(item.cloudAsset.fileSizeBytes)}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setImageZoomed((z) => !z)}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11px] font-bold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      {imageZoomed ? (
                        <>
                          <ZoomOut className="h-3 w-3" strokeWidth={2.2} />
                          <span>{L({ 'zh-CN': '适应', 'zh-TW': '適應', 'en-US': 'Fit' })}</span>
                        </>
                      ) : (
                        <>
                          <ZoomIn className="h-3 w-3" strokeWidth={2.2} />
                          <span>{L({ 'zh-CN': '放大', 'zh-TW': '放大', 'en-US': 'Zoom in' })}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSurfaceDark((v) => !v)}
                      className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      {previewSurfaceDark
                        ? L({ 'zh-CN': '浅色底板', 'zh-TW': '淺色底板', 'en-US': 'Light canvas' })
                        : L({ 'zh-CN': '深色底板', 'zh-TW': '深色底板', 'en-US': 'Dark canvas' })}
                    </button>
                  </div>
                </div>

                {item.cloudAsset.previewDataUrl && (
                  <div
                    className={`flex items-center justify-center rounded-[12px] border border-[var(--gsc-border)] p-5 overflow-auto ${
                      imageZoomed ? 'min-h-[340px] max-h-[540px]' : 'min-h-[240px] max-h-[360px]'
                    } ${previewSurfaceDark ? 'bg-[#121214]' : 'bg-[#F8FAFC]'}`}
                    style={{
                      backgroundImage: previewSurfaceDark
                        ? 'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)'
                        : 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                    }}
                  >
                    <img
                      src={item.cloudAsset.previewDataUrl}
                      alt={item.title}
                      className={`object-contain transition-transform duration-200 ${
                        imageZoomed ? 'max-h-[490px] scale-110' : 'max-h-[310px] max-w-full'
                      }`}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-b border-[var(--gsc-border-subtle)] pb-2">
                  <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-secondary)] truncate">
                    {item.cloudAsset.uri}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(
                        item.cloudAsset!.uri,
                        'uri',
                        L({ 'zh-CN': '已复制云端资产 URI', 'zh-TW': '已複製雲端資產 URI', 'en-US': 'Copied cloud asset URI' })
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-semibold text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'uri' ? (
                      <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedKey === 'uri'
                        ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                        : L({ 'zh-CN': '复制 URI', 'zh-TW': '複製 URI', 'en-US': 'Copy URI' })}
                    </span>
                  </button>
                </div>
              </section>
            )}

            {/* Source URL Strip */}
            {(parsed.extractedSourceUrl || parsed.extractedCaptureMode) && (
              <div className="border-y border-[var(--gsc-border-subtle)] py-2 flex flex-wrap items-center justify-between gap-2.5 text-[12px]">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--cf-blue)]" strokeWidth={2.2} />
                  {parsed.extractedSourceUrl ? (
                    <a
                      href={parsed.extractedSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono-tabular text-[12px] text-[var(--cf-blue)] hover:underline truncate inline-flex items-center gap-1"
                    >
                      <span className="truncate">{parsed.extractedSourceUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                    </a>
                  ) : (
                    <span className="text-[12px] text-[var(--gsc-ink-secondary)]">
                      {item.sourceName}
                    </span>
                  )}
                </div>
                {parsed.extractedSourceUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(
                        parsed.extractedSourceUrl!,
                        'url',
                        L({ 'zh-CN': '已复制来源链接', 'zh-TW': '已複製來源連結', 'en-US': 'Copied source URL' })
                      )
                    }
                    className="text-[11.5px] font-semibold text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    {copiedKey === 'url'
                      ? L({ 'zh-CN': '已复制链接', 'zh-TW': '已複製連結', 'en-US': 'URL copied' })
                      : L({ 'zh-CN': '复制链接', 'zh-TW': '複製連結', 'en-US': 'Copy URL' })}
                  </button>
                )}
              </div>
            )}

            {/* Structured Summary Callout (Obsidian Borderless) */}
            {item.summary && (
              <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-4 py-3.5 space-y-1">
                <div className="text-[11px] font-semibold tracking-wider text-[var(--cf-blue)] uppercase">
                  {L({ 'zh-CN': '结构化摘要', 'zh-TW': '結構化摘要', 'en-US': 'Structured summary' })}
                </div>
                <p className="text-[14.5px] font-medium text-[var(--gsc-ink-primary)] leading-[1.72]">
                  {item.summary}
                </p>
              </div>
            )}

            {/* Rich Parsed Content Sheet */}
            <article className="gsc-doc-sheet space-y-4">
              {parsed.blocks.length === 0 ? (
                <p className="text-[14px] text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '当前文件暂无可展示文本正文。', 'zh-TW': '目前檔案暫無可展示文字正文。', 'en-US': 'No displayable text content in this file.' })}
                </p>
              ) : (
                parsed.blocks.map((block, bIdx) => {
                  if (block.type === 'section') {
                    return (
                      <h3
                        key={bIdx}
                        className="pt-2 text-[12px] font-bold tracking-wide text-[var(--gsc-ink-muted)] uppercase"
                      >
                        {block.title}
                      </h3>
                    );
                  }
                  if (block.type === 'excerpt') {
                    return (
                      <blockquote
                        key={bIdx}
                        className="rounded-[8px] bg-[var(--cf-blue-soft)]/45 px-4 py-3.5 space-y-1"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--cf-blue)]">
                          <Quote className="h-3.5 w-3.5" strokeWidth={2.2} />
                          <span>{L({ 'zh-CN': '划选核心摘录', 'zh-TW': '劃選核心摘錄', 'en-US': 'Selected excerpt' })}</span>
                        </div>
                        <p className="text-[14.5px] leading-[1.75] text-[var(--gsc-ink-primary)]">
                          “{block.text}”
                        </p>
                      </blockquote>
                    );
                  }
                  if (block.type === 'note') {
                    return (
                      <div
                        key={bIdx}
                        className="rounded-[8px] bg-[var(--cf-orange-soft)]/45 px-4 py-3 space-y-1"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--cf-orange)]">
                          <StickyNote className="h-3.5 w-3.5" strokeWidth={2.2} />
                          <span>{L({ 'zh-CN': '采集附言备忘', 'zh-TW': '擷取附言備忘', 'en-US': 'Capture note' })}</span>
                        </div>
                        <p className="text-[14px] leading-[1.7] text-[var(--gsc-ink-primary)]">
                          {block.text}
                        </p>
                      </div>
                    );
                  }
                  if (block.type === 'conclusion') {
                    return (
                      <div
                        key={bIdx}
                        className="rounded-[8px] bg-[var(--gsc-emerald-soft)]/45 px-4 py-3.5 space-y-1"
                      >
                        <div className="text-[11px] font-bold text-[var(--gsc-emerald)]">
                          {block.label}
                        </div>
                        <p className="text-[14.5px] font-medium leading-[1.75] text-[var(--gsc-ink-primary)]">
                          {block.text}
                        </p>
                      </div>
                    );
                  }
                  if (block.type === 'dialogue') {
                    const matchedUser = users.find(
                      (u) => u.name.toLowerCase() === block.speaker.toLowerCase()
                    );
                    return (
                      <div
                        key={bIdx}
                        className="rounded-[8px] bg-[var(--gsc-surface-muted)]/35 px-4 py-3 flex items-start gap-3"
                      >
                        <span
                          className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{
                            backgroundColor: matchedUser?.color ?? '#475569',
                          }}
                        >
                          {block.speaker.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[12px] font-bold text-[var(--gsc-ink-primary)]">
                            {block.speaker}
                          </div>
                          <p className="text-[14px] leading-[1.7] text-[var(--gsc-ink-secondary)]">
                            {block.text}
                          </p>
                        </div>
                      </div>
                    );
                  }
                  if (block.type === 'ordered') {
                    return (
                      <ol key={bIdx} className="space-y-2 pl-0.5">
                        {block.items.map((li, lIdx) => (
                          <li
                            key={lIdx}
                            className="flex items-start gap-3 text-[14px] leading-[1.75] text-[var(--gsc-ink-primary)]"
                          >
                            <span className="mt-0.5 font-mono-tabular text-[12px] font-bold text-[var(--cf-orange)] shrink-0">
                              {li.num}
                            </span>
                            <span className="min-w-0">{li.text}</span>
                          </li>
                        ))}
                      </ol>
                    );
                  }
                  if (block.type === 'bullet') {
                    return (
                      <ul key={bIdx} className="space-y-1.5 pl-1">
                        {block.items.map((li, lIdx) => (
                          <li
                            key={lIdx}
                            className="flex items-start gap-2.5 text-[14px] leading-[1.75] text-[var(--gsc-ink-primary)]"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-[10px] h-1.5 w-1.5 rounded-[2px] bg-[var(--cf-blue)] shrink-0"
                            />
                            <span className="min-w-0">{li}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <p
                      key={bIdx}
                      className="text-[14.5px] leading-[1.82] text-[var(--gsc-ink-primary)]"
                    >
                      {block.text}
                    </p>
                  );
                })
              )}
            </article>

            {/* Author & Tags Metadata Strip */}
            <div className="border-t border-[var(--gsc-border-subtle)] pt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--gsc-ink-muted)]">
              <div className="flex flex-wrap items-center gap-2">
                {author && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--gsc-ink-secondary)]">
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                      style={{ backgroundColor: author.color }}
                    >
                      {author.initial}
                    </span>
                    <span>{author.name}</span>
                  </span>
                )}
                {item.axis && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {getAxisLabel(item.axis, language)}
                      {language === 'en-US' ? ' axis' : language === 'zh-TW' ? '軸' : '轴'}
                    </span>
                  </>
                )}
              </div>

              {item.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11.5px] font-semibold text-[var(--cf-blue)]/85"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
