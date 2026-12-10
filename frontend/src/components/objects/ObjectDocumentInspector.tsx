import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Edit3,
  FileText,
  GitBranch,
  History,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PanelRightClose,
  Pencil,
  Plus,
  Quote,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Item } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { parseStructuredContent } from '../materials/RawDocumentInspector';
import { ActionButton, PendingMarker, emitTactileToast } from '../ui/Primitives';
import { ClusterSymbol, TypeIcon, getAxisLabel, getKindLabel } from '../ui/TypeIcon';

interface ObjectDocumentInspectorProps {
  item?: Item;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onCollapseRight: () => void;
  onSelectObject?: (id: string) => void;
}

export const ObjectDocumentInspector: React.FC<ObjectDocumentInspectorProps> = ({
  item,
  isFocusMode,
  onToggleFocusMode,
  onCollapseRight,
  onSelectObject,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  const [viewMode, setViewMode] = useState<'editorial' | 'markdown'>('editorial');
  const [copiedKey, setCopiedKey] = useState<'spec' | null>(null);

  // 内联重命名标题
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  // 正文与摘要内联编辑
  const [editingBody, setEditingBody] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [contentDraft, setContentDraft] = useState('');

  // 字段内联编辑
  const [editingFields, setEditingFields] = useState(false);
  const [draftFields, setDraftFields] = useState<Array<{ key: string; value: string }>>([]);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldVal, setNewFieldVal] = useState('');

  useEffect(() => {
    setEditingTitle(false);
    setEditingBody(false);
    setEditingFields(false);
  }, [item?.id]);

  const author = useMemo(
    () => (item ? store.users.find((u) => u.id === item.authorId) : undefined),
    [item, store.users]
  );

  const parsed = useMemo(
    () => (item ? parseStructuredContent(item) : { blocks: [] }),
    [item]
  );

  const relatedProposals = useMemo(
    () =>
      item
        ? store.proposals.filter(
            (p) => p.targetItemId === item.id && p.status === 'pending'
          )
        : [],
    [store.proposals, item]
  );

  const relatedEvents = useMemo(
    () =>
      item
        ? store.events.filter(
            (e) =>
              e.itemId === item.id ||
              item.clusterIds.includes(e.clusterId ?? '')
          )
        : [],
    [store.events, item]
  );

  const linkedClusters = useMemo(
    () =>
      item
        ? item.clusterIds
            .map((cid) => store.clusters.find((c) => c.id === cid))
            .filter((c): c is NonNullable<typeof c> => Boolean(c))
        : [],
    [item, store.clusters]
  );

  const markdownSource = useMemo(() => {
    if (!item) return '';
    const typeLbl = language === 'en-US' ? 'Type' : language === 'zh-TW' ? '類型' : '类型';
    const domLbl = language === 'en-US' ? 'Domain' : language === 'zh-TW' ? '領域' : '领域';
    const axisPrefix = language === 'en-US' ? 'Axis' : language === 'zh-TW' ? '四軸' : '四轴';
    const axisSuffix = language === 'en-US' ? '' : language === 'zh-TW' ? '軸' : '轴';
    const sumHeader = language === 'en-US' ? '## Core Summary' : '## 核心摘要';
    const specHeader = language === 'en-US' ? '## Specification & Rationale' : language === 'zh-TW' ? '## 規範正文與依據' : '## 规范正文与依据';
    const fieldsHeader = language === 'en-US' ? '## Structured Fields' : language === 'zh-TW' ? '## 結構化屬性欄位' : '## 结构化属性字段';
    const relHeader = language === 'en-US' ? '## Linked Evidence' : language === 'zh-TW' ? '## 關聯證據脈絡' : '## 关联证据脉络';

    const lines: string[] = [
      `# ${item.title}`,
      '',
      `> **${typeLbl}**: ${getKindLabel(item.kind, language)} · **${domLbl}**: ${item.domain}${
        item.axis ? ` · **${axisPrefix}**: ${getAxisLabel(item.axis, language)}${axisSuffix}` : ''
      }`,
      '',
      sumHeader,
      item.summary,
      '',
      specHeader,
      item.content,
    ];
    const fieldEntries = Object.entries(item.fields ?? {});
    if (fieldEntries.length > 0) {
      lines.push('', fieldsHeader);
      fieldEntries.forEach(([k, v]) => {
        lines.push(`- **${k}**: ${v}`);
      });
    }
    if (item.relations && item.relations.length > 0) {
      lines.push('', relHeader);
      item.relations.forEach((rel) => {
        const target = store.items.find((i) => i.id === rel.targetId);
        lines.push(`- [${rel.label}] ${target?.title ?? rel.targetId}`);
      });
    }
    return lines.join('\n');
  }, [item, store.items, language]);

  const copySpec = () => {
    if (!markdownSource) return;
    navigator.clipboard?.writeText(markdownSource).catch(() => {});
    setCopiedKey('spec');
    emitTactileToast(
      L({ 'zh-CN': '已复制对象完整 Markdown 规范', 'zh-TW': '已複製物件完整 Markdown 規範', 'en-US': 'Copied full object Markdown spec' }),
      'success'
    );
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  if (!item) {
    return (
      <div className="gsc-doc-stage flex h-full flex-col">
        <div className="cf-glass-bar flex h-12 shrink-0 items-center justify-between border-b border-[var(--gsc-border)] px-5">
          <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '对象文档阅读器', 'zh-TW': '物件文件閱讀器', 'en-US': 'Object document reader' })}
          </span>
          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
            title={L({ 'zh-CN': '收起对象文档面板', 'zh-TW': '收起物件文件面板', 'en-US': 'Collapse object document panel' })}
            aria-label={L({ 'zh-CN': '收起对象文档面板', 'zh-TW': '收起物件文件面板', 'en-US': 'Collapse object document panel' })}
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <p className="text-[13.5px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '从左侧对象目录中选择任意结构化对象，即可阅读其规范正文、属性矩阵与证据链。',
              'zh-TW': '從左側物件目錄中選擇任意結構化物件，即可閱讀其規範正文、屬性矩陣與證據鏈。',
              'en-US': 'Select any structured object from the left catalog to inspect its spec, attribute matrix, and evidence chain.',
            })}
          </p>
        </div>
      </div>
    );
  }

  const startEditFields = () => {
    const entries = Object.entries(item.fields ?? {}).map(([key, value]) => ({
      key,
      value,
    }));
    setDraftFields(entries);
    setNewFieldKey('');
    setNewFieldVal('');
    setEditingFields(true);
  };

  const handleSaveFields = () => {
    const next: Record<string, string> = {};
    draftFields.forEach((row) => {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) next[k] = v;
    });
    if (newFieldKey.trim() && newFieldVal.trim()) {
      next[newFieldKey.trim()] = newFieldVal.trim();
    }
    gscActions.updateObjectFields(item.id, next);
    setEditingFields(false);
    setNewFieldKey('');
    setNewFieldVal('');
    emitTactileToast(
      L({ 'zh-CN': '已更新对象结构化字段', 'zh-TW': '已更新物件結構化欄位', 'en-US': 'Object structured fields updated' }),
      'success'
    );
  };

  const handleStartEditBody = () => {
    setSummaryDraft(item.summary);
    setContentDraft(item.content);
    setEditingBody(true);
  };

  const handleSaveBody = () => {
    if (!contentDraft.trim()) return;
    gscActions.updateItemContent(
      item.id,
      contentDraft.trim(),
      summaryDraft.trim() || item.summary
    );
    setEditingBody(false);
    emitTactileToast(
      L({ 'zh-CN': '已保存对象正文与摘要修订', 'zh-TW': '已儲存物件正文與摘要修訂', 'en-US': 'Saved object body and summary' }),
      'success'
    );
  };

  const handleCiteInChat = () => {
    const chatId = gscActions.startChatFromPrompt(
      L({
        'zh-CN': `请核查并补充结构化对象「${item.title}」的字段属性与关联依据`,
        'zh-TW': `請核查並補充結構化物件「${item.title}」的欄位屬性與關聯依據`,
        'en-US': `Verify and enrich attributes and supporting evidence for "${item.title}"`,
      }),
      item.clusterIds[0],
      [
        {
          id: item.id,
          kind: 'object',
          itemKind: item.kind,
          label: item.title,
          subLabel: `${getKindLabel(item.kind, language)}${
            item.axis ? ` · ${getAxisLabel(item.axis, language)}${L({ 'zh-CN': '轴', 'zh-TW': '軸', 'en-US': ' axis' })}` : ''
          }`,
          clusterId: item.clusterIds[0],
        },
      ]
    );
    navigate(`/chat/${chatId}`);
  };

  const jumpToItem = (targetId: string) => {
    const target = store.items.find((i) => i.id === targetId);
    if (target?.category === 'raw') {
      navigate(`/raw/${targetId}`);
    } else if (onSelectObject) {
      onSelectObject(targetId);
    } else {
      navigate(`/knowledge/objects/${targetId}`);
    }
  };

  const fieldEntries = Object.entries(item.fields ?? {});

  return (
    <div className="gsc-doc-stage flex h-full min-w-0 flex-col overflow-hidden">
      {/* 顶部磨砂玻璃工具栏 */}
      <header className="cf-glass-bar flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5">
        <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[var(--gsc-ink-secondary)]">
          <TypeIcon kind={item.kind} size={15} />
          <span className="font-semibold text-[var(--gsc-ink-primary)] shrink-0">
            {getKindLabel(item.kind, language)}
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
          {/* 视图切换：精排文档 vs Markdown 源码 */}
          <div
            className="hidden sm:inline-flex items-center rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 mr-1"
            role="tablist"
            aria-label={L({ 'zh-CN': '文档展示模式', 'zh-TW': '文件展示模式', 'en-US': 'Document display mode' })}
          >
            <button
              type="button"
              onClick={() => setViewMode('editorial')}
              className={`inline-flex items-center gap-1 rounded-[5px] px-2 h-6 text-[11px] font-medium transition-colors cursor-pointer ${
                viewMode === 'editorial'
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              <FileText className="h-3 w-3" />
              <span>{L({ 'zh-CN': '阅读排版', 'zh-TW': '閱讀排版', 'en-US': 'Reader' })}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('markdown')}
              className={`inline-flex items-center gap-1 rounded-[5px] px-2 h-6 text-[11px] font-medium transition-colors cursor-pointer ${
                viewMode === 'markdown'
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>Markdown</span>
            </button>
          </div>

          <button
            type="button"
            onClick={copySpec}
            className="cf-keycap inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-transparent px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title={L({ 'zh-CN': '复制完整 Markdown 规范', 'zh-TW': '複製完整 Markdown 規範', 'en-US': 'Copy Markdown spec' })}
          >
            {copiedKey === 'spec' ? (
              <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span className="hidden xl:inline">
              {copiedKey === 'spec'
                ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                : L({ 'zh-CN': '复制规范', 'zh-TW': '複製規範', 'en-US': 'Copy spec' })}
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
            <span className="hidden lg:inline">
              {isFocusMode
                ? L({ 'zh-CN': '退出专注', 'zh-TW': '退出專注', 'en-US': 'Exit focus' })
                : L({ 'zh-CN': '专注阅读', 'zh-TW': '專注閱讀', 'en-US': 'Focus mode' })}
            </span>
          </button>

          <ActionButton size="sm" variant="outline" onClick={handleCiteInChat}>
            <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
            <span className="hidden md:inline">
              {L({ 'zh-CN': '在对话中引用', 'zh-TW': '在對話中引用', 'en-US': 'Cite in chat' })}
            </span>
          </ActionButton>

          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title={L({ 'zh-CN': '收起对象文档子页', 'zh-TW': '收起物件文件子頁', 'en-US': 'Collapse object document pane' })}
            aria-label={L({ 'zh-CN': '收起对象文档子页', 'zh-TW': '收起物件文件子頁', 'en-US': 'Collapse object document pane' })}
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* 可独立滚动的 Obsidian 无边框文档阅读画布 */}
      <div className="flex-1 overflow-y-auto px-6 py-7 sm:px-12 sm:py-10">
        <article className="gsc-doc-sheet mx-auto max-w-[740px] space-y-7">
          {viewMode === 'markdown' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--gsc-border-subtle)] pb-3">
                <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                  {item.id}.md · Canonical Object Spec
                </span>
                <ActionButton size="sm" variant="secondary" onClick={copySpec}>
                  <Copy className="h-3.5 w-3.5" />
                  <span>
                    {copiedKey === 'spec'
                      ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                      : L({ 'zh-CN': '复制 Markdown', 'zh-TW': '複製 Markdown', 'en-US': 'Copy Markdown' })}
                  </span>
                </ActionButton>
              </div>
              <pre className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 p-5 overflow-x-auto text-[13px] leading-[1.75] font-mono-tabular text-[var(--gsc-ink-primary)] whitespace-pre-wrap">
                {markdownSource}
              </pre>
            </div>
          ) : (
            <>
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
                      {L({ 'zh-CN': '更新于 ', 'zh-TW': '更新於 ', 'en-US': 'Updated ' })}
                      {formatRelativeTime(item.lastTouchedAt, language)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {relatedProposals.length > 0 && (
                      <PendingMarker
                        label={L({
                          'zh-CN': `${relatedProposals.length} 项待裁决`,
                          'zh-TW': `${relatedProposals.length} 項待裁決`,
                          'en-US': `${relatedProposals.length} pending`,
                        })}
                      />
                    )}
                    {item.pipelineMeta && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-emerald)]">
                        <Sparkles className="h-3 w-3" />
                        <span>{item.pipelineMeta.pipelineName}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* 可内联重命名的文档大标题 */}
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
                            L({ 'zh-CN': '已更新对象标题', 'zh-TW': '已更新物件標題', 'en-US': 'Object title updated' }),
                            'success'
                          );
                        } else if (e.key === 'Escape') {
                          setEditingTitle(false);
                        }
                      }}
                      autoFocus
                      className="cf-input-well flex-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-1.5 text-[20px] font-semibold text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        if (titleDraft.trim()) {
                          gscActions.renameItem(item.id, titleDraft.trim());
                          emitTactileToast(
                            L({ 'zh-CN': '已更新对象标题', 'zh-TW': '已更新物件標題', 'en-US': 'Object title updated' }),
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
                    <h1 className="text-[24px] sm:text-[27px] font-semibold leading-[1.28] tracking-[-0.018em] text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                      {item.title}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setTitleDraft(item.title);
                        setEditingTitle(true);
                      }}
                      className="mt-1 shrink-0 rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] opacity-0 group-hover/title:opacity-100 focus-visible:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-opacity cursor-pointer"
                      title={L({ 'zh-CN': '重命名对象标题', 'zh-TW': '重新命名物件標題', 'en-US': 'Rename object' })}
                      aria-label={L({ 'zh-CN': '重命名对象标题', 'zh-TW': '重新命名物件標題', 'en-US': 'Rename object' })}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* 口径化流水线原件已销毁提醒 */}
                {item.storageMode === 'canonical_doc' && item.pipelineMeta && (
                  <div className="rounded-[8px] bg-[var(--cf-orange-soft)]/45 px-3.5 py-2 text-[12px] text-[var(--gsc-ink-primary)]">
                    {language === 'en-US' ? (
                      <>
                        Normalized by “<span className="font-semibold">{item.pipelineMeta.pipelineName}</span>” · Original file “{item.pipelineMeta.originalFileName}” safely purged
                      </>
                    ) : language === 'zh-TW' ? (
                      <>
                        已由「<span className="font-semibold">{item.pipelineMeta.pipelineName}</span>」統一口徑 · 原件「{item.pipelineMeta.originalFileName}」已安全清理
                      </>
                    ) : (
                      <>
                        已由「<span className="font-semibold">{item.pipelineMeta.pipelineName}</span>」统一口径 · 原件「{item.pipelineMeta.originalFileName}」已安全清理
                      </>
                    )}
                  </div>
                )}

                {/* 核心摘要导语（Obsidian 无边框柔底引述） */}
                <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-4 py-3.5 space-y-1">
                  <div className="text-[11px] font-semibold tracking-wider text-[var(--cf-orange)] uppercase">
                    {L({ 'zh-CN': '核心判断与定位摘要', 'zh-TW': '核心判斷與定位摘要', 'en-US': 'Core judgment & summary' })}
                  </div>
                  <p className="text-[14.5px] leading-[1.75] text-[var(--gsc-ink-primary)]">
                    {item.summary}
                  </p>
                </div>
              </header>

              {/* 2. 待人工裁决的字段级建议（如有，优先置顶于正文之前以便一眼拍板） */}
              {relatedProposals.length > 0 && (
                <section aria-label={L({ 'zh-CN': '待裁决字段建议', 'zh-TW': '待裁決欄位建議', 'en-US': 'Pending field proposals' })} className="space-y-2.5">
                  <div className="text-[12px] font-semibold text-[var(--gsc-tau)] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': 'Tau 提出的字段与标签建议（等待裁决）',
                        'zh-TW': 'Tau 提出的欄位與標籤建議（等待裁決）',
                        'en-US': 'Tau field & tag proposals (awaiting verdict)',
                      })}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {relatedProposals.map((p) => (
                      <div
                        key={p.id}
                        className="gsc-inner-well rounded-[12px] p-4 space-y-2.5 border border-[var(--gsc-tau)]/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <PendingMarker
                            label={L({
                              'zh-CN': `${p.typeLabel}建议`,
                              'zh-TW': `${p.typeLabel}建議`,
                              'en-US': `${p.typeLabel} proposal`,
                            })}
                          />
                          {p.fieldKey && (
                            <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                              {L({ 'zh-CN': '目标字段：', 'zh-TW': '目標欄位：', 'en-US': 'Target field: ' })}
                              {p.fieldKey}
                            </span>
                          )}
                        </div>
                        <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                          {p.title}
                        </div>
                        <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                          {p.reason}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <ActionButton
                            size="sm"
                            variant="tau"
                            onClick={() => gscActions.adjudicateProposal(p.id, 'accepted')}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.7} />
                            <span>{L({ 'zh-CN': '采用并写入对象', 'zh-TW': '採用並寫入物件', 'en-US': 'Accept & write' })}</span>
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => gscActions.adjudicateProposal(p.id, 'rejected')}
                          >
                            <span>{L({ 'zh-CN': '暂不采纳', 'zh-TW': '暫不採納', 'en-US': 'Dismiss' })}</span>
                          </ActionButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 3. 结构化排版规格正文（支持内联编辑） */}
              <section aria-label={L({ 'zh-CN': '规范正文', 'zh-TW': '規範正文', 'en-US': 'Specification body' })} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[12.5px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                    {L({ 'zh-CN': '规范正文与判定依据', 'zh-TW': '規範正文與判定依據', 'en-US': 'Specification & rationale' })}
                  </h2>
                  {!editingBody && (
                    <button
                      type="button"
                      onClick={handleStartEditBody}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>{L({ 'zh-CN': '修订正文', 'zh-TW': '修訂正文', 'en-US': 'Edit body' })}</span>
                    </button>
                  )}
                </div>

                {editingBody ? (
                  <div className="gsc-inner-well rounded-[12px] p-4 space-y-3">
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '摘要定位', 'zh-TW': '摘要定位', 'en-US': 'Summary' })}
                      </label>
                      <textarea
                        rows={2}
                        value={summaryDraft}
                        onChange={(e) => setSummaryDraft(e.target.value)}
                        className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[13.5px] leading-relaxed text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '完整正文论述', 'zh-TW': '完整正文論述', 'en-US': 'Full specification body' })}
                      </label>
                      <textarea
                        rows={6}
                        value={contentDraft}
                        onChange={(e) => setContentDraft(e.target.value)}
                        className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[14px] leading-relaxed text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <ActionButton size="sm" variant="cf-primary" onClick={handleSaveBody}>
                        {L({ 'zh-CN': '保存修订', 'zh-TW': '儲存修訂', 'en-US': 'Save revision' })}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingBody(false)}
                      >
                        {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                      </ActionButton>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {parsed.blocks.map((block, bIdx) => {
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
                      if (block.type === 'excerpt') {
                        return (
                          <blockquote
                            key={bIdx}
                            className="rounded-[8px] bg-[var(--cf-blue-soft)]/45 px-4 py-3.5 space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cf-blue)]">
                              <Quote className="h-3.5 w-3.5" />
                              <span>{L({ 'zh-CN': '核心摘录', 'zh-TW': '核心摘錄', 'en-US': 'Key excerpt' })}</span>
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
                              <span>{L({ 'zh-CN': '附言备注', 'zh-TW': '附言備註', 'en-US': 'Note' })}</span>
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
                  </div>
                )}
              </section>

              {/* 4. 结构化属性字段矩阵 */}
              <section
                aria-label={L({ 'zh-CN': '结构化属性字段', 'zh-TW': '結構化屬性欄位', 'en-US': 'Structured attribute fields' })}
                className="border-t border-[var(--gsc-border-subtle)] pt-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-[12.5px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                    {L({ 'zh-CN': '结构化属性字段', 'zh-TW': '結構化屬性欄位', 'en-US': 'Structured fields' })}
                  </h2>
                  {editingFields ? (
                    <div className="flex items-center gap-1.5">
                      <ActionButton size="sm" variant="cf-primary" onClick={handleSaveFields}>
                        {L({ 'zh-CN': '保存字段', 'zh-TW': '儲存欄位', 'en-US': 'Save fields' })}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingFields(false)}
                      >
                        {L({ 'zh-CN': '放弃', 'zh-TW': '放棄', 'en-US': 'Discard' })}
                      </ActionButton>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={startEditFields}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" strokeWidth={1.6} />
                      <span>{L({ 'zh-CN': '编辑字段', 'zh-TW': '編輯欄位', 'en-US': 'Edit fields' })}</span>
                    </button>
                  )}
                </div>

                {editingFields ? (
                  <div className="gsc-inner-well rounded-[12px] p-4 space-y-2.5">
                    {draftFields.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.key}
                          onChange={(e) =>
                            setDraftFields((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                            )
                          }
                          placeholder={L({ 'zh-CN': '字段名', 'zh-TW': '欄位名', 'en-US': 'Field key' })}
                          className="cf-input-well w-[130px] h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                        />
                        <input
                          type="text"
                          value={row.value}
                          onChange={(e) =>
                            setDraftFields((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                            )
                          }
                          placeholder={L({ 'zh-CN': '字段值', 'zh-TW': '欄位值', 'en-US': 'Field value' })}
                          className="cf-input-well flex-1 min-w-0 h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftFields((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                          aria-label={L({ 'zh-CN': '删除字段', 'zh-TW': '刪除欄位', 'en-US': 'Delete field' })}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}

                    <div className="flex items-center gap-2 pt-2 border-t border-[var(--gsc-border-subtle)]">
                      <input
                        type="text"
                        value={newFieldKey}
                        onChange={(e) => setNewFieldKey(e.target.value)}
                        placeholder={L({ 'zh-CN': '新字段名', 'zh-TW': '新欄位名', 'en-US': 'New key' })}
                        className="cf-input-well w-[130px] h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                      <input
                        type="text"
                        value={newFieldVal}
                        onChange={(e) => setNewFieldVal(e.target.value)}
                        placeholder={L({ 'zh-CN': '输入字段值…', 'zh-TW': '輸入欄位值…', 'en-US': 'Enter value…' })}
                        className="cf-input-well flex-1 min-w-0 h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                      <button
                        type="button"
                        disabled={!newFieldKey.trim() || !newFieldVal.trim()}
                        onClick={() => {
                          setDraftFields((prev) => [
                            ...prev,
                            { key: newFieldKey.trim(), value: newFieldVal.trim() },
                          ]);
                          setNewFieldKey('');
                          setNewFieldVal('');
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)] disabled:opacity-40 cursor-pointer"
                        aria-label={L({ 'zh-CN': '追加字段', 'zh-TW': '追加欄位', 'en-US': 'Add field' })}
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                ) : fieldEntries.length > 0 ? (
                  <div className="divide-y divide-[var(--gsc-border-subtle)] border-y border-[var(--gsc-border-subtle)]">
                    {fieldEntries.map(([k, v]) => (
                      <div
                        key={k}
                        className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 sm:gap-4 py-2.5 text-[13px]"
                      >
                        <div className="font-medium text-[var(--gsc-ink-muted)]">{k}</div>
                        <div className="font-medium text-[var(--gsc-ink-primary)]">{v}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '尚未补充结构化字段，可点击右上角“编辑字段”添加键值对。',
                      'zh-TW': '尚未補充結構化欄位，可點擊右上角「編輯欄位」新增鍵值對。',
                      'en-US': 'No structured fields yet. Click "Edit fields" above to add key-value pairs.',
                    })}
                  </p>
                )}
              </section>

              {/* 5. 证据链与双向关联（Obsidian 反向链接列表） */}
              <section
                aria-label={L({ 'zh-CN': '证据脉络与关系', 'zh-TW': '證據脈絡與關係', 'en-US': 'Evidence trail & relations' })}
                className="border-t border-[var(--gsc-border-subtle)] pt-6 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>{L({ 'zh-CN': '证据来源与对象脉络', 'zh-TW': '證據來源與物件脈絡', 'en-US': 'Evidence & object trail' })}</span>
                </div>

                {item.relations && item.relations.length > 0 ? (
                  <div className="divide-y divide-[var(--gsc-border-subtle)]">
                    {item.relations.map((rel, idx) => {
                      const target = store.items.find((i) => i.id === rel.targetId);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => jumpToItem(rel.targetId)}
                          className="group w-full flex items-start justify-between gap-3 py-2.5 px-2 -mx-2 rounded-[6px] text-left hover:bg-[var(--gsc-surface-muted)]/45 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[11.5px] font-semibold text-[var(--cf-orange)] shrink-0">
                                {rel.label}
                              </span>
                              <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
                                ·
                              </span>
                              {target && (
                                <TypeIcon
                                  kind={target.kind}
                                  size={13}
                                  className="shrink-0 text-[var(--gsc-ink-muted)]"
                                />
                              )}
                              <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] truncate transition-colors">
                                {target?.title ?? rel.targetId}
                              </span>
                            </div>
                            {target?.summary && (
                              <p className="text-[12px] text-[var(--gsc-ink-muted)] line-clamp-1 leading-relaxed">
                                {target.summary}
                              </p>
                            )}
                          </div>
                          <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)] group-hover:text-[var(--cf-blue)] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '尚未挂接关联原始材料或支撑关系。', 'zh-TW': '尚未掛接關聯原始材料或支撐關係。', 'en-US': 'No linked source materials or support relations yet.' })}
                  </p>
                )}
              </section>

              {/* 6. 所属 Cluster 与演化痕迹时间线 */}
              <footer className="border-t border-[var(--gsc-border-subtle)] pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <div className="text-[12px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                    {L({ 'zh-CN': '所属 Context Cluster', 'zh-TW': '所屬 Context Cluster', 'en-US': 'Linked Context Clusters' })}
                  </div>
                  {linkedClusters.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {linkedClusters.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => navigate(`/clusters/${c.id}`)}
                          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--gsc-surface-muted)]/55 px-2.5 py-1 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] hover:bg-[var(--cf-blue-soft)]/60 hover:text-[var(--cf-blue)] transition-colors cursor-pointer"
                        >
                          <ClusterSymbol symbol={c.symbol} size={13} />
                          <span>{c.name}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({ 'zh-CN': '尚未归入任何 Cluster。', 'zh-TW': '尚未歸入任何 Cluster。', 'en-US': 'Not assigned to any Cluster yet.' })}
                    </p>
                  )}

                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5">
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
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                    <History className="h-3.5 w-3.5" />
                    <span>{L({ 'zh-CN': '演化痕迹时间线', 'zh-TW': '演化痕跡時間線', 'en-US': 'Evolution trace timeline' })}</span>
                  </div>
                  {relatedEvents.length > 0 ? (
                    <ul className="space-y-2 text-[12px]">
                      {relatedEvents.slice(0, 4).map((evt) => (
                        <li
                          key={evt.id}
                          className="flex items-start justify-between gap-2 text-[var(--gsc-ink-secondary)]"
                        >
                          <span className="leading-snug">{evt.narrative}</span>
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                            {formatRelativeTime(evt.createdAt, language)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({ 'zh-CN': '尚无关联演化记录。', 'zh-TW': '尚無關聯演化記錄。', 'en-US': 'No trace events yet.' })}
                    </p>
                  )}
                </div>
              </footer>
            </>
          )}
        </article>
      </div>
    </div>
  );
};
