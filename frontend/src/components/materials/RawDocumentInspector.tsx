import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  FolderPlus,
  Globe,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PanelRightClose,
  Pencil,
  Quote,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { getAxisLabel, getKindLabel } from '../ui/TypeIcon';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Item } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import { formatRelativeTime } from '../../utils/time';

interface RawDocumentInspectorProps {
  item?: Item;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onCollapseRight: () => void;
}

export type DocBlock =
  | { type: 'section'; title: string }
  | { type: 'excerpt'; text: string }
  | { type: 'note'; text: string }
  | { type: 'conclusion'; label: string; text: string }
  | { type: 'dialogue'; speaker: string; text: string }
  | { type: 'ordered'; items: { num: string; text: string }[] }
  | { type: 'bullet'; items: string[] }
  | { type: 'paragraph'; text: string };

export interface ParsedDocumentContent {
  extractedSourceUrl?: string;
  extractedCaptureMode?: string;
  blocks: DocBlock[];
}

export function parseStructuredContent(item: Item): ParsedDocumentContent {
  const raw = (item.content || '').trim();
  if (!raw) return { blocks: [] };

  let extractedSourceUrl = item.sourceUrl;
  let extractedCaptureMode: string | undefined;

  const paragraphs = raw.split(/\n{2,}/);
  const blocks: DocBlock[] = [];

  for (let idx = 0; idx < paragraphs.length; idx++) {
    const chunk = paragraphs[idx].trim();
    if (!chunk) continue;

    // 1. 提取浏览拓展元数据行，升格至顶部 Provenance Well，不在正文重复堆砌
    if (/^来源地址：/.test(chunk)) {
      const urlVal = chunk.replace(/^来源地址：/, '').trim();
      if (!extractedSourceUrl && urlVal) extractedSourceUrl = urlVal;
      continue;
    }
    if (/^采集模式：/.test(chunk)) {
      extractedCaptureMode = chunk.replace(/^采集模式：/, '').trim();
      continue;
    }

    // 2. 划选核心摘录
    if (/^划选核心摘录：\n?/.test(chunk)) {
      const excerptBody = chunk
        .replace(/^划选核心摘录：\n?/, '')
        .replace(/^「/, '')
        .replace(/」$/, '')
        .trim();
      if (excerptBody) {
        blocks.push({ type: 'excerpt', text: excerptBody });
      }
      continue;
    }

    // 3. 附言备忘
    if (/^附言备忘：/.test(chunk)) {
      const noteBody = chunk.replace(/^附言备忘：/, '').trim();
      if (noteBody) {
        blocks.push({ type: 'note', text: noteBody });
      }
      continue;
    }

    // 4. 逐行解析块内结构（小标题、编号列表、无序列表、说话人轮次、结论）
    const lines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // 「正文摘要：」如果后面紧跟正文，转为小节标题
      if (/^(正文摘要|核心发现|关键原话摘录|原话归类统计|BOM 关键对比[^：]*|会议共识|要点梳理)：$/.test(line)) {
        blocks.push({ type: 'section', title: line.replace(/：$/, '') });
        i++;
        continue;
      }

      // 任意短小节标题（末尾是中文冒号，且后面还有同块内容）
      if (line.length <= 28 && line.endsWith('：') && i < lines.length - 1) {
        blocks.push({ type: 'section', title: line.replace(/：$/, '') });
        i++;
        continue;
      }

      // 结论 / 启示高亮块
      const conclusionMatch = line.match(/^(结论指向|结论|启示|最终结论|核心判断)：\s*(.+)$/);
      if (conclusionMatch) {
        blocks.push({
          type: 'conclusion',
          label: conclusionMatch[1],
          text: conclusionMatch[2],
        });
        i++;
        continue;
      }

      // 有序列表聚集
      if (/^\d+[.、]\s+/.test(line)) {
        const listItems: { num: string; text: string }[] = [];
        while (i < lines.length) {
          const m = lines[i].match(/^(\d+)[.、]\s+(.+)$/);
          if (!m) break;
          listItems.push({ num: m[1].padStart(2, '0'), text: m[2] });
          i++;
        }
        blocks.push({ type: 'ordered', items: listItems });
        continue;
      }

      // 无序列表聚集
      if (/^[-•·]\s+/.test(line)) {
        const bulletItems: string[] = [];
        while (i < lines.length) {
          const m = lines[i].match(/^[-•·]\s+(.+)$/);
          if (!m) break;
          bulletItems.push(m[1]);
          i++;
        }
        blocks.push({ type: 'bullet', items: bulletItems });
        continue;
      }

      // 对话说话人轮次（如 Ceaser：... / Moelink：... / CHORD：...）
      const speakerMatch = line.match(/^([A-Za-z\u4e00-\u9fa5·_\-]{2,18})：\s*(.+)$/);
      if (
        speakerMatch &&
        (item.kind === 'conversation' ||
          ['Ceaser', 'Moelink', 'CHORD', '用户', '受访者', '主持人'].includes(
            speakerMatch[1]
          ))
      ) {
        blocks.push({
          type: 'dialogue',
          speaker: speakerMatch[1],
          text: speakerMatch[2],
        });
        i++;
        continue;
      }

      // 普通段落：若上一行也是普通段落且未触发其他规则，单独成段保持呼吸感
      blocks.push({ type: 'paragraph', text: line });
      i++;
    }
  }

  return {
    extractedSourceUrl,
    extractedCaptureMode,
    blocks,
  };
}

export const RawDocumentInspector: React.FC<RawDocumentInspectorProps> = ({
  item,
  isFocusMode,
  onToggleFocusMode,
  onCollapseRight,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [previewSurfaceDark, setPreviewSurfaceDark] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'uri' | 'url' | 'body' | null>(null);
  const [clusterPickerOpen, setClusterPickerOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const author = useMemo(
    () => (item ? store.users.find((u) => u.id === item.authorId) : undefined),
    [item, store.users]
  );

  const parsed = useMemo(
    () => (item ? parseStructuredContent(item) : { blocks: [] }),
    [item]
  );

  const copyWithFeedback = (text: string, key: 'uri' | 'url' | 'body', toastLabel: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    emitTactileToast(toastLabel, 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1600);
  };

  if (!item) {
    return (
      <div className="gsc-doc-stage flex h-full flex-col">
        <div className="cf-glass-bar flex h-12 shrink-0 items-center justify-between border-b border-[var(--gsc-border)] px-5">
          <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '文档阅读器', 'zh-TW': '文件閱讀器', 'en-US': 'Document reader' })}
          </span>
          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '收起文档面板', 'zh-TW': '收起文件面板', 'en-US': 'Collapse document panel' })}
            aria-label={L({ 'zh-CN': '收起文档面板', 'zh-TW': '收起文件面板', 'en-US': 'Collapse document panel' })}
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <p className="text-[13.5px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '从左侧材料列表中选择任意条目，即可在此阅读完整结构化正文与来源脉络。',
              'zh-TW': '從左側材料列表中選擇任意條目，即可在此閱讀完整結構化正文與來源脈絡。',
              'en-US': 'Select any material from the list on the left to read its structured body and provenance.',
            })}
          </p>
        </div>
      </div>
    );
  }

  const showSummaryCallout =
    Boolean(item.summary?.trim()) &&
    !item.content.trim().startsWith(item.summary.trim().slice(0, 28));

  const linkedClusters = item.clusterIds
    .map((cid) => store.clusters.find((c) => c.id === cid))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const unlinkedClusters = store.clusters.filter(
    (c) => !item.clusterIds.includes(c.id)
  );

  return (
    <div className="gsc-doc-stage flex h-full min-w-0 flex-col overflow-hidden">
      {/* 顶部磨砂玻璃工具栏 */}
      <header className="cf-glass-bar flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-5">
        <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[var(--gsc-ink-secondary)]">
          {item.storageMode === 'cloud_visual' ? (
            <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" strokeWidth={1.7} />
          ) : (
            <MaterialFormatLogo item={item} size={18} />
          )}
          <span className="font-medium text-[var(--gsc-ink-primary)] shrink-0">
            {item.storageMode === 'cloud_visual'
              ? L({ 'zh-CN': '云端视觉资产', 'zh-TW': '雲端視覺資產', 'en-US': 'Cloud visual asset' })
              : getKindLabel(item.kind, language)}
          </span>
          <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
            ·
          </span>
          <span className="truncate">{item.domain}</span>
          {item.axis && (
            <>
              <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
                ·
              </span>
              <span className="shrink-0 text-[var(--gsc-ink-muted)]">
                {getAxisLabel(item.axis, language)}
                {L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              copyWithFeedback(
                `${item.title}\n\n${item.content}`,
                'body',
                L({ 'zh-CN': '已复制完整材料文本', 'zh-TW': '已複製完整材料文本', 'en-US': 'Copied full material text' })
              )
            }
            className="cf-keycap inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-transparent px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title={L({ 'zh-CN': '复制正文', 'zh-TW': '複製正文', 'en-US': 'Copy body' })}
          >
            {copiedKey === 'body' ? (
              <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span className="hidden sm:inline">
              {copiedKey === 'body'
                ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                : L({ 'zh-CN': '复制全文', 'zh-TW': '複製全文', 'en-US': 'Copy text' })}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`cf-keycap inline-flex h-7 items-center gap-1.5 rounded-[6px] border px-2 text-[11.5px] font-medium transition-colors cursor-pointer ${
              isFocusMode
                ? 'border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                : 'border-transparent text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
            }`}
            title={
              isFocusMode
                ? L({ 'zh-CN': '还原三栏工作台', 'zh-TW': '還原三欄工作台', 'en-US': 'Restore 3-pane workbench' })
                : L({ 'zh-CN': '专注阅读（收起左侧筛选与列表）', 'zh-TW': '專注閱讀（收起左側篩選與列表）', 'en-US': 'Focus mode (collapse filters & list)' })
            }
          >
            {isFocusMode ? (
              <Minimize2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.7} />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span className="hidden xl:inline">
              {isFocusMode
                ? L({ 'zh-CN': '退出专注', 'zh-TW': '退出專注', 'en-US': 'Exit focus' })
                : L({ 'zh-CN': '专注阅读', 'zh-TW': '專注閱讀', 'en-US': 'Focus mode' })}
            </span>
          </button>

          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title={L({ 'zh-CN': '收起文档子页', 'zh-TW': '收起文件子頁', 'en-US': 'Collapse document pane' })}
            aria-label={L({ 'zh-CN': '收起文档子页', 'zh-TW': '收起文件子頁', 'en-US': 'Collapse document pane' })}
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* 可独立滚动的 Obsidian 无边框阅读画布 */}
      <div className="flex-1 overflow-y-auto px-6 py-7 sm:px-12 sm:py-10">
        <article className="gsc-doc-sheet mx-auto max-w-[740px] space-y-6">
          {/* 1. Editorial Masthead */}
          <header className="space-y-4 border-b border-[var(--gsc-border-subtle)] pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {author && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] font-medium">
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-semibold text-white"
                      style={{ backgroundColor: author.color }}
                    >
                      {author.initial}
                    </span>
                    <span>{author.name}</span>
                  </span>
                )}
                {author && <span aria-hidden="true">·</span>}
                <span className="truncate">{item.sourceName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatRelativeTime(item.lastTouchedAt, language)}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {item.isDraft && (
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gsc-tau)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]" />
                    <span>{L({ 'zh-CN': '草稿上下文', 'zh-TW': '草稿上下文', 'en-US': 'Draft context' })}</span>
                  </span>
                )}
                {item.pipelineMeta && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-emerald)]">
                    <Sparkles className="h-3 w-3" />
                    <span>{item.pipelineMeta.pipelineName}</span>
                  </span>
                )}
              </div>
            </div>

            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && titleDraft.trim()) {
                      gscActions.renameItem(item.id, titleDraft.trim());
                      setEditingTitle(false);
                      emitTactileToast(
                        L({ 'zh-CN': '已更新材料标题', 'zh-TW': '已更新材料標題', 'en-US': 'Material title updated' }),
                        'success'
                      );
                    } else if (e.key === 'Escape') {
                      setEditingTitle(false);
                    }
                  }}
                  autoFocus
                  className="cf-input-well flex-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-1.5 text-[18px] font-semibold text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  onClick={() => {
                    if (titleDraft.trim()) {
                      gscActions.renameItem(item.id, titleDraft.trim());
                      emitTactileToast(
                        L({ 'zh-CN': '已更新材料标题', 'zh-TW': '已更新材料標題', 'en-US': 'Material title updated' }),
                        'success'
                      );
                    }
                    setEditingTitle(false);
                  }}
                >
                  {L({ 'zh-CN': '保存', 'zh-TW': '儲存', 'en-US': 'Save' })}
                </ActionButton>
              </div>
            ) : (
              <div className="group/title flex items-start justify-between gap-3">
                <h1 className="text-[23px] sm:text-[26px] font-semibold leading-[1.28] tracking-[-0.015em] text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                  {item.title}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(item.title);
                    setEditingTitle(true);
                  }}
                  className="mt-1 shrink-0 rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] opacity-0 group-hover/title:opacity-100 focus-visible:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-opacity cursor-pointer"
                  title={L({ 'zh-CN': '重命名标题', 'zh-TW': '重新命名標題', 'en-US': 'Rename title' })}
                  aria-label={L({ 'zh-CN': '重命名标题', 'zh-TW': '重新命名標題', 'en-US': 'Rename title' })}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* 网页来源地址条 */}
            {(parsed.extractedSourceUrl || parsed.extractedCaptureMode) && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-y border-[var(--gsc-border-subtle)] py-2 text-[12px]">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.7} />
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

                <div className="flex items-center gap-2.5 shrink-0">
                  {parsed.extractedCaptureMode && (
                    <span className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                      {parsed.extractedCaptureMode}
                    </span>
                  )}
                  {parsed.extractedSourceUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(
                          parsed.extractedSourceUrl!,
                          'url',
                          L({ 'zh-CN': '已复制来源网址', 'zh-TW': '已複製來源網址', 'en-US': 'Copied source URL' })
                        )
                      }
                      className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      {copiedKey === 'url'
                        ? L({ 'zh-CN': '已复制链接', 'zh-TW': '已複製連結', 'en-US': 'URL copied' })
                        : L({ 'zh-CN': '复制链接', 'zh-TW': '複製連結', 'en-US': 'Copy URL' })}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 核心摘要导语（Obsidian 无边框柔底引述） */}
            {showSummaryCallout && (
              <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-4 py-3.5 space-y-1">
                <div className="text-[11px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                  {L({ 'zh-CN': '核心摘要', 'zh-TW': '核心摘要', 'en-US': 'Core summary' })}
                </div>
                <p className="text-[14px] leading-[1.72] text-[var(--gsc-ink-secondary)]">
                  {item.summary}
                </p>
              </div>
            )}
          </header>

          {/* 2. 云端视觉资产高保真预览舞台 */}
          {item.cloudAsset && (
            <section aria-label={L({ 'zh-CN': '视觉预览', 'zh-TW': '視覺預覽', 'en-US': 'Visual preview' })} className="space-y-2.5">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span className="font-medium">
                  {L({ 'zh-CN': '视觉高保真预览', 'zh-TW': '視覺高保真預覽', 'en-US': 'Hi-res visual preview' })}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewSurfaceDark((v) => !v)}
                  className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  {previewSurfaceDark
                    ? L({ 'zh-CN': '切换浅色底板', 'zh-TW': '切換淺色底板', 'en-US': 'Light canvas' })
                    : L({ 'zh-CN': '切换深色底板', 'zh-TW': '切換深色底板', 'en-US': 'Dark canvas' })}
                </button>
              </div>

              {item.cloudAsset.previewDataUrl && (
                <div
                  className={`flex min-h-[200px] max-h-[290px] items-center justify-center rounded-[12px] border border-[var(--gsc-border)] p-6 overflow-hidden ${
                    previewSurfaceDark ? 'bg-[#09090B]' : 'bg-[#F8FAFC]'
                  }`}
                  style={{
                    backgroundImage: previewSurfaceDark
                      ? 'radial-gradient(rgba(244,244,245,0.09) 1px, transparent 1px)'
                      : 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
                    backgroundSize: '16px 16px',
                  }}
                >
                  <img
                    src={item.cloudAsset.previewDataUrl}
                    alt={item.title}
                    className="max-h-[240px] max-w-full object-contain drop-shadow-sm"
                  />
                </div>
              )}

              <div className="gsc-inner-well rounded-[10px] px-3 py-2 flex items-center justify-between gap-2">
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
                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 h-6 text-[11px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] shrink-0 cursor-pointer"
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

          {/* 3. 结构化排版正文阅读区 */}
          <section aria-label={L({ 'zh-CN': '文档正文', 'zh-TW': '文件正文', 'en-US': 'Document body' })} className="space-y-4">
            {parsed.blocks.map((block, bIdx) => {
              if (block.type === 'section') {
                return (
                  <h2
                    key={bIdx}
                    className="pt-2 text-[12.5px] font-semibold tracking-wide text-[var(--gsc-ink-muted)] uppercase"
                  >
                    {block.title}
                  </h2>
                );
              }

              if (block.type === 'excerpt') {
                return (
                  <blockquote
                    key={bIdx}
                    className="rounded-[8px] bg-[var(--cf-blue-soft)]/45 px-4 py-3.5 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cf-blue)]">
                      <Quote className="h-3.5 w-3.5" />
                      <span>{L({ 'zh-CN': '划选核心摘录', 'zh-TW': '劃選核心摘錄', 'en-US': 'Selected excerpt' })}</span>
                    </div>
                    <p className="text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]">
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
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cf-orange)]">
                      <StickyNote className="h-3.5 w-3.5" />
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
                    <div className="text-[11px] font-semibold text-[var(--gsc-emerald)]">
                      {block.label}
                    </div>
                    <p className="text-[14.5px] font-medium leading-[1.75] text-[var(--gsc-ink-primary)]">
                      {block.text}
                    </p>
                  </div>
                );
              }

              if (block.type === 'dialogue') {
                const matchedUser = store.users.find(
                  (u) => u.name.toLowerCase() === block.speaker.toLowerCase()
                );
                return (
                  <div
                    key={bIdx}
                    className="rounded-[8px] bg-[var(--gsc-surface-muted)]/35 px-4 py-3 flex items-start gap-3"
                  >
                    <span
                      className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                      style={{
                        backgroundColor: matchedUser?.color ?? '#475569',
                      }}
                    >
                      {block.speaker.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                        {block.speaker}
                      </div>
                      <p className="text-[14.5px] leading-[1.75] text-[var(--gsc-ink-secondary)]">
                        {block.text}
                      </p>
                    </div>
                  </div>
                );
              }

              if (block.type === 'ordered') {
                return (
                  <ol key={bIdx} className="space-y-2.5 pl-0.5">
                    {block.items.map((li, lIdx) => (
                      <li
                        key={lIdx}
                        className="flex items-start gap-3 text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]"
                      >
                        <span className="mt-1 font-mono-tabular text-[12px] font-semibold text-[var(--cf-orange)] shrink-0">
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
                        <span className="min-w-0">{li}</span>
                      </li>
                    ))}
                  </ul>
                );
              }

              return (
                <p
                  key={bIdx}
                  className="text-[15px] leading-[1.85] text-[var(--gsc-ink-primary)]"
                >
                  {block.text}
                </p>
              );
            })}
          </section>

          {/* 4. Obsidian Properties 属性区块 & 标签 */}
          <section
            aria-label={L({ 'zh-CN': '来源属性', 'zh-TW': '來源屬性', 'en-US': 'Source properties' })}
            className="border-t border-[var(--gsc-border-subtle)] pt-5 space-y-4"
          >
            <div className="text-[11.5px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
              {L({ 'zh-CN': 'Properties · 文档属性', 'zh-TW': 'Properties · 文件屬性', 'en-US': 'Properties' })}
            </div>
            <div className="divide-y divide-[var(--gsc-border-subtle)] border-y border-[var(--gsc-border-subtle)]">
              <div className="grid grid-cols-[120px_1fr] gap-4 py-2 text-[12.5px]">
                <div className="text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '来源渠道', 'zh-TW': '來源通路', 'en-US': 'Source' })}
                </div>
                <div className="font-medium text-[var(--gsc-ink-primary)] truncate">
                  {item.sourceName}
                </div>
              </div>

              <div className="grid grid-cols-[120px_1fr] gap-4 py-2 text-[12.5px]">
                <div className="text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '所属领域', 'zh-TW': '所屬領域', 'en-US': 'Domain' })}
                </div>
                <div className="font-medium text-[var(--gsc-ink-primary)] truncate">
                  {item.domain}
                </div>
              </div>

              <div className="grid grid-cols-[120px_1fr] gap-4 py-2 text-[12.5px]">
                <div className="text-[var(--gsc-ink-muted)]">
                  {item.cloudAsset
                    ? L({ 'zh-CN': '规格与体积', 'zh-TW': '規格與體積', 'en-US': 'Dimensions & size' })
                    : L({ 'zh-CN': '信息轴', 'zh-TW': '資訊軸', 'en-US': 'Axis' })}
                </div>
                <div className="font-medium text-[var(--gsc-ink-primary)] truncate font-mono-tabular">
                  {item.cloudAsset
                    ? `${
                        item.cloudAsset.width && item.cloudAsset.height
                          ? `${item.cloudAsset.width}×${item.cloudAsset.height} · `
                          : ''
                      }${formatBytes(item.cloudAsset.fileSizeBytes)}`
                    : item.axis
                    ? `${getAxisLabel(item.axis, language)}${L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}`
                    : L({ 'zh-CN': '未指定', 'zh-TW': '未指定', 'en-US': 'Unassigned' })}
                </div>
              </div>

              <div className="grid grid-cols-[120px_1fr] gap-4 py-2 text-[12.5px]">
                <div className="text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '最后更新', 'zh-TW': '最後更新', 'en-US': 'Last updated' })}
                </div>
                <div className="font-medium text-[var(--gsc-ink-primary)] font-mono-tabular">
                  {formatRelativeTime(item.lastTouchedAt, language)}
                </div>
              </div>
            </div>

            {item.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '标签', 'zh-TW': '標籤', 'en-US': 'Tags' })}
                </span>
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[12px] font-medium text-[var(--cf-blue)]/85"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 5. 所属 Context Cluster & 底部动作栏 */}
          <footer className="border-t border-[var(--gsc-border-subtle)] pt-5 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                  {L({ 'zh-CN': '所属 Context Cluster', 'zh-TW': '所屬 Context Cluster', 'en-US': 'Linked Context Clusters' })}
                </span>
                {unlinkedClusters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setClusterPickerOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>
                      {clusterPickerOpen
                        ? L({ 'zh-CN': '收起选择', 'zh-TW': '收起選擇', 'en-US': 'Collapse' })
                        : L({ 'zh-CN': '归入 Cluster', 'zh-TW': '歸入 Cluster', 'en-US': 'Add to Cluster' })}
                    </span>
                  </button>
                )}
              </div>

              {linkedClusters.length === 0 ? (
                <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/40 px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                    {L({ 'zh-CN': '尚未归入任何项目上下文 Cluster', 'zh-TW': '尚未歸入任何專案上下文 Cluster', 'en-US': 'Not assigned to any Context Cluster yet' })}
                  </span>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/knowledge/lightup')}
                  >
                    {L({ 'zh-CN': '去知识台点亮', 'zh-TW': '去知識台點亮', 'en-US': 'Assign in Lightup' })}
                  </ActionButton>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {linkedClusters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/clusters/${c.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--gsc-surface-muted)]/55 px-2.5 py-1 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] hover:bg-[var(--cf-blue-soft)]/60 hover:text-[var(--cf-blue)] transition-colors cursor-pointer"
                    >
                      <span>{c.name}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                    </button>
                  ))}
                </div>
              )}

              {clusterPickerOpen && unlinkedClusters.length > 0 && (
                <div className="gsc-inner-well rounded-[10px] p-3 flex flex-wrap gap-2">
                  {unlinkedClusters.map((c) => (
                    <ActionButton
                      key={c.id}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        gscActions.addMaterialToCluster(c.id, {
                          existingItemId: item.id,
                        });
                        setClusterPickerOpen(false);
                        emitTactileToast(
                          L({
                            'zh-CN': `已将材料收入「${c.name}」`,
                            'zh-TW': `已將材料收入「${c.name}」`,
                            'en-US': `Added to "${c.name}"`,
                          }),
                          'success'
                        );
                      }}
                    >
                      + {c.name}
                    </ActionButton>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <ActionButton
                size="md"
                variant="cf-primary"
                onClick={() => {
                  const chatId = gscActions.startChatFromPrompt(
                    L({
                      'zh-CN': `围绕「${item.title}」梳理关键依据`,
                      'zh-TW': `圍繞「${item.title}」梳理關鍵依據`,
                      'en-US': `Synthesize key evidence around "${item.title}"`,
                    }),
                    item.clusterIds[0],
                    [
                      {
                        id: item.id,
                        label: item.title,
                        kind: 'raw',
                        itemKind: item.kind,
                        clusterId: item.clusterIds[0],
                      },
                    ]
                  );
                  navigate(`/chat/${chatId}`);
                }}
              >
                <MessageSquarePlus className="h-4 w-4" strokeWidth={1.6} />
                <span>{L({ 'zh-CN': '带着此材料起对话', 'zh-TW': '帶著此材料起對話', 'en-US': 'Start chat with this material' })}</span>
              </ActionButton>

              {item.isDraft && (
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/knowledge/lightup')}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" />
                  <span>{L({ 'zh-CN': '前往手动点亮', 'zh-TW': '前往手動點亮', 'en-US': 'Open Lightup' })}</span>
                </ActionButton>
              )}
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
};
