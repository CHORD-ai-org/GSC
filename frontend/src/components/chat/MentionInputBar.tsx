import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AtSign, Hash, X } from 'lucide-react';
import { GammaSpirit, TauSpirit } from '../brand/BrandAssets';
import { pickLang, useI18n } from '../../i18n/locale';
import { useGscStore } from '../../store/store';
import type { ChatMentionRef, Cluster, MentionKind } from '../../types/gsc';
import { ClusterSymbol, TypeIcon, getKindLabel } from '../ui/TypeIcon';

type FilterTab = 'all' | 'cluster' | 'raw' | 'object' | 'proposal' | 'companion';
export type HashCommandCategory = 'workflow' | 'workspace' | 'mode';
type HashFilterTab = 'all' | HashCommandCategory;

export interface HashCommandItem {
  id: string;
  command: string;
  label: string;
  description: string;
  category: HashCommandCategory;
  icon: React.ReactNode;
  kindLabel: string;
  keywords?: string;
}

export interface ActiveHashMode {
  id: string;
  command: string;
  label: string;
}

interface TriggerMatch {
  atIndex: number;
  cursorPos: number;
  query: string;
}

function detectActiveAtTrigger(text: string, cursorPos: number): TriggerMatch | null {
  const safePos = Math.max(0, Math.min(cursorPos, text.length));
  const before = text.slice(0, safePos);
  const atIndex = before.lastIndexOf('@');
  if (atIndex === -1) return null;

  // 若 @ 前紧邻英文字母或数字（如邮箱），则不作为触发
  if (atIndex > 0 && /[A-Za-z0-9]/.test(before[atIndex - 1])) {
    return null;
  }

  const query = before.slice(atIndex + 1);
  // 若查询片段中已键入空格或换行，视作结束行内过滤
  if (/[\s@#]/.test(query)) return null;

  return { atIndex, cursorPos: safePos, query };
}

interface HashTriggerMatch {
  hashIndex: number;
  cursorPos: number;
  query: string;
}

function detectActiveHashTrigger(
  text: string,
  cursorPos: number
): HashTriggerMatch | null {
  const safePos = Math.max(0, Math.min(cursorPos, text.length));
  const before = text.slice(0, safePos);
  const hashIndex = before.lastIndexOf('#');
  if (hashIndex === -1) return null;

  if (hashIndex > 0 && /[A-Za-z0-9]/.test(before[hashIndex - 1])) {
    return null;
  }

  const query = before.slice(hashIndex + 1);
  if (/[\s@#]/.test(query)) return null;

  return { hashIndex, cursorPos: safePos, query };
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold text-[var(--gsc-ink-primary)] underline decoration-[var(--gsc-tau)] underline-offset-2">
        {text.slice(idx, idx + q.length)}
      </span>
      {text.slice(idx + q.length)}
    </>
  );
}

export const MentionGlyph: React.FC<{
  mention: Pick<ChatMentionRef, 'id' | 'kind' | 'itemKind'>;
  clusters?: Cluster[];
  size?: number;
}> = ({ mention, clusters = [], size = 14 }) => {
  if (mention.kind === 'companion') {
    return mention.id === 'comp_gamma' ? (
      <GammaSpirit size={size + 2} />
    ) : (
      <TauSpirit size={size + 2} />
    );
  }
  if (mention.kind === 'cluster') {
    const cl = clusters.find((c) => c.id === mention.id);
    return <ClusterSymbol symbol={cl?.symbol ?? 'default'} size={size} />;
  }
  if (mention.kind === 'proposal') {
    return (
      <span
        className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-tau)] shrink-0"
        aria-hidden="true"
      />
    );
  }
  return <TypeIcon kind={mention.itemKind ?? 'document'} size={size} />;
};

export const MentionChipBadge: React.FC<{
  mention: ChatMentionRef;
  clusters?: Cluster[];
  onRemove?: () => void;
  onClick?: () => void;
  variant?: 'composer' | 'message';
}> = ({ mention, clusters = [], onRemove, onClick, variant = 'composer' }) => {
  const { language } = useI18n();
  const isSemanticTau = mention.kind === 'proposal' || mention.id === 'comp_tau';
  const baseClass = `inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] px-2 text-[12px] shadow-[var(--gsc-rim-top)] transition-all duration-75 ${
    variant === 'composer'
      ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
      : 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)] hover:text-[var(--gsc-ink-primary)]'
  }`;

  const content = (
    <>
      <span
        className={`inline-flex items-center justify-center shrink-0 ${
          isSemanticTau ? 'text-[var(--gsc-tau)]' : 'text-[var(--gsc-ink-secondary)]'
        }`}
      >
        <MentionGlyph mention={mention} clusters={clusters} size={13} />
      </span>
      <span className="max-w-[180px] truncate">@{mention.label}</span>
    </>
  );

  if (onClick && !onRemove) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <span className={baseClass}>
      {content}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          aria-label={pickLang(language, {
            'zh-CN': `移除引用 ${mention.label}`,
            'zh-TW': `移除引用 ${mention.label}`,
            'en-US': `Remove mention ${mention.label}`,
          })}
        >
          <X className="h-3 w-3" strokeWidth={1.5} />
        </button>
      )}
    </span>
  );
};

interface MentionInputBarProps {
  value: string;
  onChange: (next: string) => void;
  mentions: ChatMentionRef[];
  onMentionsChange: (next: ChatMentionRef[]) => void;
  onSubmit: () => void;
  placeholder: string;
  preferredClusterId?: string;
  headerSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  submitSlot: React.ReactNode;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  inputClassName?: string;
  formClassName?: string;
  ariaLabel?: string;
  multiline?: boolean;
  variant?: 'default' | 'dock';
  isGenerating?: boolean;
  hintText?: string;
  dockFooterLeftSlot?: React.ReactNode;
  renderDockFooterLeft?: (helpers: {
    toggleAt: () => void;
    toggleHash: () => void;
    isAtOpen: boolean;
    isHashOpen: boolean;
  }) => React.ReactNode;
  hashCommands?: HashCommandItem[];
  onSelectHashCommand?: (cmd: HashCommandItem) => void;
  activeHashMode?: ActiveHashMode | null;
  onClearHashMode?: () => void;
}

export const MentionInputBar: React.FC<MentionInputBarProps> = ({
  value,
  onChange,
  mentions,
  onMentionsChange,
  onSubmit,
  placeholder,
  preferredClusterId,
  headerSlot,
  rightSlot,
  submitSlot,
  inputRef: externalInputRef,
  textareaRef: externalTextareaRef,
  inputClassName = 'h-9 text-[13px]',
  formClassName,
  ariaLabel,
  multiline = false,
  variant = 'default',
  isGenerating = false,
  hintText,
  dockFooterLeftSlot,
  renderDockFooterLeft,
  hashCommands = [],
  onSelectHashCommand,
  activeHashMode = null,
  onClearHashMode,
}) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const resolvedAriaLabel =
    ariaLabel ??
    pickLang(language, {
      'zh-CN': '指令输入框',
      'zh-TW': '指令輸入框',
      'en-US': 'Command input',
    });

  const filterTabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: t.common.all },
    { id: 'cluster', label: 'Cluster' },
    { id: 'raw', label: pickLang(language, { 'zh-CN': '材料', 'zh-TW': '材料', 'en-US': 'Materials' }) },
    { id: 'object', label: pickLang(language, { 'zh-CN': '对象', 'zh-TW': '物件', 'en-US': 'Objects' }) },
    { id: 'proposal', label: pickLang(language, { 'zh-CN': '提案', 'zh-TW': '提案', 'en-US': 'Proposals' }) },
    { id: 'companion', label: pickLang(language, { 'zh-CN': '伴灵', 'zh-TW': '伴靈', 'en-US': 'Companions' }) },
  ];

  const hashTabs: Array<{ id: HashFilterTab; label: string }> = [
    { id: 'all', label: t.common.all },
    { id: 'workflow', label: pickLang(language, { 'zh-CN': '对话编排', 'zh-TW': '對話編排', 'en-US': 'Workflow' }) },
    { id: 'workspace', label: pickLang(language, { 'zh-CN': '工作台动作', 'zh-TW': '工作台動作', 'en-US': 'Workspace' }) },
    { id: 'mode', label: pickLang(language, { 'zh-CN': '推理与视野', 'zh-TW': '推理與視野', 'en-US': 'Reasoning' }) },
  ];
  const internalInputRef = useRef<HTMLInputElement>(null);
  const internalTextareaRef = useRef<HTMLTextAreaElement>(null);
  const textInputRef = externalInputRef ?? internalInputRef;
  const textareaRef = externalTextareaRef ?? internalTextareaRef;
  const containerRef = useRef<HTMLDivElement>(null);
  const isComposingRef = useRef(false);

  const getField = (): HTMLInputElement | HTMLTextAreaElement | null =>
    multiline ? textareaRef.current : textInputRef.current;

  const [cursorPos, setCursorPos] = useState(value.length);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [hashTab, setHashTab] = useState<HashFilterTab>('all');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [hashHighlightIndex, setHashHighlightIndex] = useState(0);
  const [dismissedAtIndex, setDismissedAtIndex] = useState<number | null>(null);
  const [dismissedHashIndex, setDismissedHashIndex] = useState<number | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  // Auto-resize multiline textarea smoothly up to 168px (~7 lines)
  useEffect(() => {
    if (!multiline) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 24), 168);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 168 ? 'auto' : 'hidden';
  }, [value, multiline, textareaRef]);

  const rawAtTrigger = useMemo(
    () => detectActiveAtTrigger(value, cursorPos),
    [value, cursorPos]
  );

  const rawHashTrigger = useMemo(
    () =>
      hashCommands.length > 0
        ? detectActiveHashTrigger(value, cursorPos)
        : null,
    [value, cursorPos, hashCommands.length]
  );

  // If both @ and # appear before cursor, whichever is closer to cursor wins
  const activeTrigger = useMemo(() => {
    if (!rawAtTrigger) return null;
    if (rawHashTrigger && rawHashTrigger.hashIndex > rawAtTrigger.atIndex) {
      return null;
    }
    return rawAtTrigger;
  }, [rawAtTrigger, rawHashTrigger]);

  const activeHashTrigger = useMemo(() => {
    if (!rawHashTrigger) return null;
    if (rawAtTrigger && rawAtTrigger.atIndex > rawHashTrigger.hashIndex) {
      return null;
    }
    return rawHashTrigger;
  }, [rawAtTrigger, rawHashTrigger]);

  const isOpen =
    activeTrigger !== null && dismissedAtIndex !== activeTrigger.atIndex;
  const isHashOpen =
    activeHashTrigger !== null &&
    dismissedHashIndex !== activeHashTrigger.hashIndex;

  // 当出现新的 @ 或 # 位置时清除旧的关闭记录
  useEffect(() => {
    if (!activeTrigger) {
      setDismissedAtIndex(null);
    } else if (dismissedAtIndex !== null && activeTrigger.atIndex !== dismissedAtIndex) {
      setDismissedAtIndex(null);
    }
  }, [activeTrigger, dismissedAtIndex]);

  useEffect(() => {
    if (!activeHashTrigger) {
      setDismissedHashIndex(null);
    } else if (
      dismissedHashIndex !== null &&
      activeHashTrigger.hashIndex !== dismissedHashIndex
    ) {
      setDismissedHashIndex(null);
    }
  }, [activeHashTrigger, dismissedHashIndex]);

  // 点击外部收起浮层
  useEffect(() => {
    if (!isOpen && !isHashOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        if (activeTrigger) setDismissedAtIndex(activeTrigger.atIndex);
        if (activeHashTrigger) setDismissedHashIndex(activeHashTrigger.hashIndex);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen, isHashOpen, activeTrigger, activeHashTrigger]);

  // 聚合 5 类候选实体：项目、原始材料、结构化对象、待裁决提案、伴灵视角
  const currentClusterTag = pickLang(language, {
    'zh-CN': '当前 Cluster',
    'zh-TW': '當前 Cluster',
    'en-US': 'Current Cluster',
  });

  const allCandidates = useMemo<ChatMentionRef[]>(() => {
    const clusterItems: ChatMentionRef[] = store.clusters.map((c) => ({
      id: c.id,
      label: c.name,
      kind: 'cluster',
      subLabel: pickLang(language, {
        'zh-CN': `${c.itemIds.length} 份材料`,
        'zh-TW': `${c.itemIds.length} 份材料`,
        'en-US': `${c.itemIds.length} items`,
      }),
      badgeText: c.id === preferredClusterId ? currentClusterTag : undefined,
      clusterId: c.id,
    }));

    const rawItems: ChatMentionRef[] = store.items
      .filter(
        (i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge'
      )
      .map((i) => {
        const inPreferred = Boolean(
          preferredClusterId && i.clusterIds.includes(preferredClusterId)
        );
        return {
          id: i.id,
          label: i.title,
          kind: 'raw',
          itemKind: i.kind,
          subLabel:
            i.storageMode === 'cloud_visual'
              ? `${pickLang(language, { 'zh-CN': '云端视觉资产', 'zh-TW': '雲端視覺資產', 'en-US': 'Cloud visual' })} · ${i.cloudAsset?.uri ?? i.domain}`
              : `${i.sourceType} · ${i.domain}`,
          badgeText: inPreferred ? currentClusterTag : undefined,
          clusterId: i.clusterIds[0],
        };
      });

    const objectItems: ChatMentionRef[] = store.items
      .filter((i) => i.category === 'object')
      .map((i) => {
        const inPreferred = Boolean(
          preferredClusterId && i.clusterIds.includes(preferredClusterId)
        );
        return {
          id: i.id,
          label: i.title,
          kind: 'object',
          itemKind: i.kind,
          subLabel:
            i.storageMode === 'canonical_doc'
              ? `${pickLang(language, { 'zh-CN': '口径化文档', 'zh-TW': '口徑化文件', 'en-US': 'Canonical doc' })} · ${i.pipelineMeta?.pipelineName ?? i.domain}`
              : `${getKindLabel(i.kind, language)} · ${i.domain}`,
          badgeText: inPreferred ? currentClusterTag : undefined,
          clusterId: i.clusterIds[0],
        };
      });

    const proposalItems: ChatMentionRef[] = store.proposals
      .filter((p) => p.status === 'pending')
      .map((p) => {
        const inPreferred = Boolean(
          preferredClusterId && p.targetClusterId === preferredClusterId
        );
        return {
          id: p.id,
          label: p.title,
          kind: 'proposal',
          subLabel: `${pickLang(language, { 'zh-CN': '提案', 'zh-TW': '提案', 'en-US': 'Proposal' })} · ${p.typeLabel}`,
          badgeText: inPreferred ? `${currentClusterTag} · ${t.common.pending}` : t.common.pending,
          clusterId: p.targetClusterId,
        };
      });

    const companionItems: ChatMentionRef[] = [
      {
        id: 'comp_tau',
        label: pickLang(language, {
          'zh-CN': 'Tau（谨慎整理与提案）',
          'zh-TW': 'Tau（謹慎整理與提案）',
          'en-US': 'Tau (Synthesis & Proposals)',
        }),
        kind: 'companion',
        subLabel: pickLang(language, {
          'zh-CN': '主伴灵 · 梳理事实并生成待裁决提案',
          'zh-TW': '主伴靈 · 梳理事實並生成待裁決提案',
          'en-US': 'Primary companion · Organize facts & draft pending proposals',
        }),
      },
      {
        id: 'comp_gamma',
        label: pickLang(language, {
          'zh-CN': 'Gamma（跨视角对照质询）',
          'zh-TW': 'Gamma（跨視角對照質詢）',
          'en-US': 'Gamma (Cross-Perspective Audit)',
        }),
        kind: 'companion',
        subLabel: pickLang(language, {
          'zh-CN': '对照伴灵 · 寻找冲突观点与反方论证',
          'zh-TW': '對照伴靈 · 尋找衝突觀點與反方論證',
          'en-US': 'Contrast companion · Surface counter-arguments & blind spots',
        }),
      },
    ];

    const combined = [
      ...clusterItems,
      ...rawItems,
      ...objectItems,
      ...proposalItems,
      ...companionItems,
    ];

    if (!preferredClusterId) return combined;

    // 项目详情页下，把属于当前项目的实体置顶排序
    return [...combined].sort((a, b) => {
      const aHit = a.badgeText?.startsWith(currentClusterTag) ? 1 : 0;
      const bHit = b.badgeText?.startsWith(currentClusterTag) ? 1 : 0;
      return bHit - aHit;
    });
  }, [store.clusters, store.items, store.proposals, preferredClusterId, language, currentClusterTag, t.common.pending]);

  const filteredCandidates = useMemo(() => {
    const q = (activeTrigger?.query ?? '').trim().toLowerCase();
    return allCandidates
      .filter((c) => (activeTab === 'all' ? true : c.kind === activeTab))
      .filter((c) => {
        if (!q) return true;
        return (
          c.label.toLowerCase().includes(q) ||
          (c.subLabel?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 14);
  }, [allCandidates, activeTab, activeTrigger?.query]);

  const filteredHashCommands = useMemo(() => {
    const q = (activeHashTrigger?.query ?? '').trim().toLowerCase();
    return hashCommands
      .filter((cmd) => (hashTab === 'all' ? true : cmd.category === hashTab))
      .filter((cmd) => {
        if (!q) return true;
        return (
          cmd.label.toLowerCase().includes(q) ||
          cmd.command.toLowerCase().includes(q) ||
          cmd.description.toLowerCase().includes(q) ||
          (cmd.keywords?.toLowerCase().includes(q) ?? false)
        );
      });
  }, [hashCommands, hashTab, activeHashTrigger?.query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [activeTab, activeTrigger?.query, isOpen]);

  useEffect(() => {
    setHashHighlightIndex(0);
  }, [hashTab, activeHashTrigger?.query, isHashOpen]);

  const selectCandidate = (candidate: ChatMentionRef) => {
    if (!activeTrigger) return;
    const before = value.slice(0, activeTrigger.atIndex);
    const after = value.slice(activeTrigger.cursorPos);
    const nextValue =
      before.endsWith(' ') && after.startsWith(' ')
        ? `${before}${after.slice(1)}`
        : `${before}${after}`;

    const alreadySelected = mentions.some((m) => m.id === candidate.id);
    if (alreadySelected) {
      setDuplicateNotice(
        pickLang(language, {
          'zh-CN': `已引用「${candidate.label}」`,
          'zh-TW': `已引用「${candidate.label}」`,
          'en-US': `Already mentioned "${candidate.label}"`,
        })
      );
      window.setTimeout(() => setDuplicateNotice(null), 1600);
    } else {
      onMentionsChange([...mentions, candidate]);
    }

    onChange(nextValue);
    setActiveTab('all');

    const nextCursor = activeTrigger.atIndex;
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      const el = getField();
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const selectHashCommand = (cmd: HashCommandItem) => {
    if (activeHashTrigger) {
      const before = value.slice(0, activeHashTrigger.hashIndex);
      const after = value.slice(activeHashTrigger.cursorPos);
      const nextValue =
        before.endsWith(' ') && after.startsWith(' ')
          ? `${before}${after.slice(1)}`
          : `${before}${after}`;
      onChange(nextValue);
      const nextCursor = activeHashTrigger.hashIndex;
      setCursorPos(nextCursor);
      requestAnimationFrame(() => {
        const el = getField();
        if (el) {
          el.setSelectionRange(nextCursor, nextCursor);
        }
      });
    }
    setHashTab('all');
    setDismissedHashIndex(null);
    onSelectHashCommand?.(cmd);
  };

  const handleToggleAtButton = () => {
    const el = getField();
    if (isOpen && activeTrigger) {
      setDismissedAtIndex(activeTrigger.atIndex);
      el?.focus();
      return;
    }

    const pos = el?.selectionStart ?? value.length;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const insertText = needsSpace ? ' @' : '@';
    const nextValue = `${before}${insertText}${after}`;
    const nextPos = pos + insertText.length;

    setDismissedAtIndex(null);
    onChange(nextValue);
    setCursorPos(nextPos);
    requestAnimationFrame(() => {
      const target = getField();
      if (target) {
        target.focus();
        target.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleToggleHashButton = () => {
    if (hashCommands.length === 0) return;
    const el = getField();
    if (isHashOpen && activeHashTrigger) {
      setDismissedHashIndex(activeHashTrigger.hashIndex);
      el?.focus();
      return;
    }

    const pos = el?.selectionStart ?? value.length;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const insertText = needsSpace ? ' #' : '#';
    const nextValue = `${before}${insertText}${after}`;
    const nextPos = pos + insertText.length;

    setDismissedHashIndex(null);
    onChange(nextValue);
    setCursorPos(nextPos);
    requestAnimationFrame(() => {
      const target = getField();
      if (target) {
        target.focus();
        target.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const syncCursor = (el: HTMLInputElement | HTMLTextAreaElement) => {
    setCursorPos(el.selectionStart ?? el.value.length);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (isComposingRef.current) return;

    if (isHashOpen && filteredHashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHashHighlightIndex((i) => (i + 1) % filteredHashCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHashHighlightIndex(
          (i) =>
            (i - 1 + filteredHashCommands.length) %
            filteredHashCommands.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const picked =
          filteredHashCommands[hashHighlightIndex] ?? filteredHashCommands[0];
        if (picked) selectHashCommand(picked);
        return;
      }
    }

    if (isHashOpen && e.key === 'Escape' && activeHashTrigger) {
      e.preventDefault();
      setDismissedHashIndex(activeHashTrigger.hashIndex);
      return;
    }

    if (isOpen && filteredCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightIndex((i) => (i + 1) % filteredCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightIndex(
          (i) => (i - 1 + filteredCandidates.length) % filteredCandidates.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const picked = filteredCandidates[highlightIndex] ?? filteredCandidates[0];
        if (picked) selectCandidate(picked);
        return;
      }
    }

    if (isOpen && e.key === 'Escape' && activeTrigger) {
      e.preventDefault();
      setDismissedAtIndex(activeTrigger.atIndex);
      return;
    }

    // 多行模式下：Enter 发送，Shift+Enter 换行
    if (multiline && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (
        !isGenerating &&
        (value.trim().length > 0 || mentions.length > 0 || activeHashMode)
      ) {
        onSubmit();
      }
      return;
    }

    // 输入框光标在最左侧且没有激活浮层时，按 Backspace 移除最后一个已选引用标签或激活的功能标签
    const el = getField();
    if (
      !isOpen &&
      !isHashOpen &&
      e.key === 'Backspace' &&
      (el?.selectionStart ?? 0) === 0 &&
      (el?.selectionEnd ?? 0) === 0
    ) {
      if (mentions.length > 0) {
        e.preventDefault();
        onMentionsChange(mentions.slice(0, -1));
      } else if (activeHashMode && onClearHashMode) {
        e.preventDefault();
        onClearHashMode();
      }
    }
  };

  const kindLabel = (kind: MentionKind) => {
    switch (kind) {
      case 'cluster':
        return 'Cluster';
      case 'raw':
        return pickLang(language, { 'zh-CN': '材料', 'zh-TW': '材料', 'en-US': 'Material' });
      case 'object':
        return pickLang(language, { 'zh-CN': '对象', 'zh-TW': '物件', 'en-US': 'Object' });
      case 'proposal':
        return pickLang(language, { 'zh-CN': '提案', 'zh-TW': '提案', 'en-US': 'Proposal' });
      case 'companion':
        return pickLang(language, { 'zh-CN': '伴灵', 'zh-TW': '伴靈', 'en-US': 'Companion' });
      default:
        return pickLang(language, { 'zh-CN': '条目', 'zh-TW': '條目', 'en-US': 'Item' });
    }
  };

  const activeOptionId = isHashOpen
    ? filteredHashCommands[hashHighlightIndex]
      ? `hash-opt-${filteredHashCommands[hashHighlightIndex].id}`
      : undefined
    : isOpen && filteredCandidates[highlightIndex]
    ? `mention-opt-${filteredCandidates[highlightIndex].id}`
    : undefined;

  const isDock = variant === 'dock';
  const resolvedFormClass =
    formClassName ??
    (isDock
      ? 'gsc-matte-composer px-4 pt-3.5 pb-3 space-y-2.5'
      : 'cf-card cf-input-well p-2.5 space-y-2');

  return (
    <div ref={containerRef} className="relative w-full">
      {/* 行内 # 功能命令浮层：贴合在输入框上方 */}
      {isHashOpen && (
        <div
          className="cf-card absolute bottom-full left-0 mb-2 w-full max-w-[560px] p-2 z-40 transition-opacity duration-150"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
          role="dialog"
          aria-label={pickLang(language, {
            'zh-CN': '快捷功能与工作流菜单',
            'zh-TW': '快捷功能與工作流選單',
            'en-US': 'Command and workflow menu',
          })}
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-1.5 border-b border-[var(--gsc-border)]">
            <div
              className="flex flex-wrap items-center gap-1"
              role="tablist"
              aria-label={pickLang(language, {
                'zh-CN': '功能分类筛选',
                'zh-TW': '功能分類篩選',
                'en-US': 'Filter commands',
              })}
            >
              {hashTabs.map((tab) => {
                const active = hashTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setHashTab(tab.id)}
                    className={`px-2.5 h-6 rounded-[6px] text-[11px] whitespace-nowrap transition-all duration-75 cursor-pointer border ${
                      active
                        ? 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] font-medium text-[var(--gsc-ink-primary)]'
                        : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap hidden sm:inline">
              {pickLang(language, {
                'zh-CN': '↑↓ 选择 · Enter 触发',
                'zh-TW': '↑↓ 選擇 · Enter 觸發',
                'en-US': '↑↓ Navigate · Enter Select',
              })}
            </span>
          </div>

          {filteredHashCommands.length === 0 ? (
            <div className="px-3 py-5 text-center text-[12px] text-[var(--gsc-ink-muted)]">
              {pickLang(language, {
                'zh-CN': `未找到匹配「#${activeHashTrigger?.query}」的功能命令。`,
                'zh-TW': `未找到匹配「#${activeHashTrigger?.query}」的功能指令。`,
                'en-US': `No commands matching "#${activeHashTrigger?.query}".`,
              })}
            </div>
          ) : (
            <ul
              role="listbox"
              aria-label={pickLang(language, {
                'zh-CN': '可触发功能列表',
                'zh-TW': '可觸發功能列表',
                'en-US': 'Available commands',
              })}
              className="max-h-[264px] overflow-y-auto space-y-0.5"
            >
              {filteredHashCommands.map((cmd, idx) => {
                const isActive = idx === hashHighlightIndex;
                return (
                  <li key={cmd.id} role="presentation">
                    <button
                      id={`hash-opt-${cmd.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectHashCommand(cmd);
                      }}
                      onMouseEnter={() => setHashHighlightIndex(idx)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-left transition-colors duration-75 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
                          : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--gsc-rim-top)] text-[var(--cf-orange)]">
                          {cmd.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[13px] text-[var(--gsc-ink-primary)] truncate">
                            <span className="font-semibold">
                              #{renderHighlightedText(cmd.label, activeHashTrigger?.query ?? '')}
                            </span>
                            <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                              /{cmd.command}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                            {cmd.description}
                          </div>
                        </div>
                      </div>

                      <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0 whitespace-nowrap">
                        {cmd.kindLabel}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* 行内 @ 浮层：贴合在输入框上方，不抢输入框焦点 */}
      {isOpen && (
        <div
          className="cf-card absolute bottom-full left-0 mb-2 w-full max-w-[540px] p-2 z-40 transition-opacity duration-150"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
          role="dialog"
          aria-label={pickLang(language, {
            'zh-CN': '引用上下文菜单',
            'zh-TW': '引用上下文選單',
            'en-US': 'Mention context menu',
          })}
        >
          {/* 顶部分类分段条 */}
          <div className="flex items-center justify-between gap-2 pb-2 mb-1.5 border-b border-[var(--gsc-border)]">
            <div
              className="flex flex-wrap items-center gap-1"
              role="tablist"
              aria-label={pickLang(language, {
                'zh-CN': '引用分类筛选',
                'zh-TW': '引用分類篩選',
                'en-US': 'Filter mentions',
              })}
            >
              {filterTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 h-6 rounded-[6px] text-[11px] whitespace-nowrap transition-all duration-75 cursor-pointer border ${
                      active
                        ? 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] font-medium text-[var(--gsc-ink-primary)]'
                        : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap hidden sm:inline">
              {pickLang(language, {
                'zh-CN': '↑↓ 选择 · Enter 插入',
                'zh-TW': '↑↓ 選擇 · Enter 插入',
                'en-US': '↑↓ Navigate · Enter Insert',
              })}
            </span>
          </div>

          {/* 候选项列表（44px 紧凑行高，Zero-Pill 文本元信息） */}
          {filteredCandidates.length === 0 ? (
            <div className="px-3 py-5 text-center text-[12px] text-[var(--gsc-ink-muted)]">
              {pickLang(language, {
                'zh-CN': `未找到匹配「${activeTrigger?.query}」的 Cluster、材料、对象、提案或伴灵。`,
                'zh-TW': `未找到匹配「${activeTrigger?.query}」的 Cluster、材料、物件、提案或伴靈。`,
                'en-US': `No clusters, materials, objects, proposals, or companions matching "${activeTrigger?.query}".`,
              })}
            </div>
          ) : (
            <ul
              role="listbox"
              aria-label={pickLang(language, {
                'zh-CN': '可引用对象列表',
                'zh-TW': '可引用物件列表',
                'en-US': 'Mentionable entities',
              })}
              className="max-h-[240px] overflow-y-auto space-y-0.5"
            >
              {filteredCandidates.map((item, idx) => {
                const isActive = idx === highlightIndex;
                const alreadyAdded = mentions.some((m) => m.id === item.id);
                return (
                  <li key={`${item.kind}-${item.id}`} role="presentation">
                    <button
                      id={`mention-opt-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectCandidate(item);
                      }}
                      onMouseEnter={() => setHighlightIndex(idx)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-left transition-colors duration-75 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
                          : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--gsc-rim-top)] text-[var(--gsc-ink-primary)]">
                          <MentionGlyph mention={item} clusters={store.clusters} size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] text-[var(--gsc-ink-primary)] truncate">
                            {renderHighlightedText(item.label, activeTrigger?.query ?? '')}
                          </div>
                          {item.subLabel && (
                            <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                              {item.subLabel}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)] shrink-0 whitespace-nowrap">
                        {alreadyAdded && (
                          <span>
                            {pickLang(language, {
                              'zh-CN': '已引用 ·',
                              'zh-TW': '已引用 ·',
                              'en-US': 'Added ·',
                            })}
                          </span>
                        )}
                        {item.badgeText && (
                          <span
                            className={
                              item.kind === 'proposal'
                                ? 'text-[var(--gsc-tau)] font-medium'
                                : 'text-[var(--cf-orange)] font-medium'
                            }
                          >
                            {item.badgeText} ·
                          </span>
                        )}
                        <span>{kindLabel(item.kind)}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isHashOpen && filteredHashCommands.length > 0) return;
          if (isOpen && filteredCandidates.length > 0) return;
          if (!isGenerating) onSubmit();
        }}
        className={resolvedFormClass}
      >
        {headerSlot}

        {/* 已收拢的 # 功能模式标签与 @ 引用标签栏 */}
        {(activeHashMode || mentions.length > 0 || duplicateNotice) && (
          <div className="flex flex-wrap items-center gap-1.5 px-0.5">
            {activeHashMode && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] px-2 text-[12px] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--gsc-rim-top)]">
                <Hash className="h-3 w-3 text-[var(--cf-orange)] shrink-0" strokeWidth={2.2} />
                <span>{activeHashMode.label}</span>
                {onClearHashMode && (
                  <button
                    type="button"
                    onClick={onClearHashMode}
                    className="ml-0.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={pickLang(language, {
                      'zh-CN': `移除功能模式 ${activeHashMode.label}`,
                      'zh-TW': `移除功能模式 ${activeHashMode.label}`,
                      'en-US': `Remove mode ${activeHashMode.label}`,
                    })}
                  >
                    <X className="h-3 w-3" strokeWidth={1.7} />
                  </button>
                )}
              </span>
            )}
            {mentions.map((m) => (
              <MentionChipBadge
                key={m.id}
                mention={m}
                clusters={store.clusters}
                variant="composer"
                onRemove={() =>
                  onMentionsChange(mentions.filter((x) => x.id !== m.id))
                }
              />
            ))}
            {duplicateNotice && (
              <span className="text-[11px] text-[var(--gsc-ink-muted)] px-1">
                {duplicateNotice}
              </span>
            )}
          </div>
        )}

        {isDock ? (
          <div className="space-y-2">
            {multiline ? (
              <textarea
                ref={textareaRef}
                rows={1}
                value={value}
                role="combobox"
                aria-expanded={isOpen || isHashOpen}
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-label={resolvedAriaLabel}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  syncCursor(e.currentTarget);
                }}
                onChange={(e) => {
                  onChange(e.target.value);
                  syncCursor(e.currentTarget);
                }}
                onClick={(e) => syncCursor(e.currentTarget)}
                onKeyUp={(e) => {
                  if (!isComposingRef.current) syncCursor(e.currentTarget);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`block w-full resize-none bg-transparent text-[14px] leading-[1.55] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none ${inputClassName}`}
              />
            ) : (
              <input
                ref={textInputRef}
                type="text"
                value={value}
                role="combobox"
                aria-expanded={isOpen || isHashOpen}
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-label={resolvedAriaLabel}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  syncCursor(e.currentTarget);
                }}
                onChange={(e) => {
                  onChange(e.target.value);
                  syncCursor(e.currentTarget);
                }}
                onClick={(e) => syncCursor(e.currentTarget)}
                onKeyUp={(e) => {
                  if (!isComposingRef.current) syncCursor(e.currentTarget);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`block w-full bg-transparent text-[14px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none ${inputClassName}`}
              />
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              {renderDockFooterLeft ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  {renderDockFooterLeft({
                    toggleAt: handleToggleAtButton,
                    toggleHash: handleToggleHashButton,
                    isAtOpen: isOpen,
                    isHashOpen,
                  })}
                </div>
              ) : dockFooterLeftSlot ? (
                <div className="flex items-center gap-2 min-w-0">
                  {dockFooterLeftSlot}
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  {hintText && (
                    <span className="hidden sm:inline text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                      {hintText}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 shrink-0">
                {rightSlot}
                {submitSlot}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAtButton}
              className={`rounded-[6px] p-1.5 transition-colors cursor-pointer ${
                isOpen
                  ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-tau)]'
                  : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
              title={pickLang(language, {
                'zh-CN': '键入 @ 引用 Cluster、材料、对象、提案或伴灵',
                'zh-TW': '鍵入 @ 引用 Cluster、材料、物件、提案或伴靈',
                'en-US': 'Type @ to mention a Cluster, Material, Object, Proposal, or Companion',
              })}
              aria-label={pickLang(language, {
                'zh-CN': '插入 @ 引用',
                'zh-TW': '插入 @ 引用',
                'en-US': 'Insert @ mention',
              })}
            >
              <AtSign className="h-4 w-4" strokeWidth={1.5} />
            </button>

            {multiline ? (
              <textarea
                ref={textareaRef}
                rows={1}
                value={value}
                role="combobox"
                aria-expanded={isOpen}
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-label={resolvedAriaLabel}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  syncCursor(e.currentTarget);
                }}
                onChange={(e) => {
                  onChange(e.target.value);
                  syncCursor(e.currentTarget);
                }}
                onClick={(e) => syncCursor(e.currentTarget)}
                onKeyUp={(e) => {
                  if (!isComposingRef.current) syncCursor(e.currentTarget);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`flex-1 min-w-0 resize-none bg-transparent text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none ${inputClassName}`}
              />
            ) : (
              <input
                ref={textInputRef}
                type="text"
                value={value}
                role="combobox"
                aria-expanded={isOpen}
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-label={resolvedAriaLabel}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  syncCursor(e.currentTarget);
                }}
                onChange={(e) => {
                  onChange(e.target.value);
                  syncCursor(e.currentTarget);
                }}
                onClick={(e) => syncCursor(e.currentTarget)}
                onKeyUp={(e) => {
                  if (!isComposingRef.current) syncCursor(e.currentTarget);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`flex-1 min-w-0 bg-transparent text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none ${inputClassName}`}
              />
            )}

            {rightSlot}
            {submitSlot}
          </div>
        )}
      </form>
    </div>
  );
};
