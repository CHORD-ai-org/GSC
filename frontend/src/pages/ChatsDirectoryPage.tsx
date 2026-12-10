import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActionButton,
  EmptyState,
  emitTactileToast,
} from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatSession } from '../types/gsc';
import { formatLocalizedNumber, formatRelativeTime } from '../utils/time';

type ChatStatusFilter = 'all' | 'awaiting_verdict' | 'completed';
type ChatSortMode = 'recent' | 'turns';

function extractSearchableSnippet(chat: ChatSession): string {
  const parts: string[] = [];
  for (const blk of chat.blocks) {
    if (blk.text) parts.push(blk.text);
    if (blk.assistantText) parts.push(blk.assistantText);
    if (blk.planTitle) parts.push(blk.planTitle);
    if (blk.resultTitle) parts.push(blk.resultTitle);
    if (blk.sources) {
      blk.sources.forEach((s) => parts.push(s.title));
    }
  }
  return parts.join(' ');
}

function getPreviewLine(chat: ChatSession, emptyLabel: string): string {
  const reversed = [...chat.blocks].reverse();
  for (const blk of reversed) {
    if (blk.assistantText) {
      return blk.assistantText.replace(/[#*`]/g, '').replace(/\s+/g, ' ').trim();
    }
    if (blk.resultTitle) {
      return `${blk.resultTitle}${blk.resultDetail ? ` · ${blk.resultDetail}` : ''}`;
    }
    if (blk.text) {
      return blk.text.trim();
    }
  }
  return emptyLabel;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-[2px] bg-[var(--cf-orange-soft)] px-0.5 text-[var(--gsc-ink-primary)] font-semibold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const ChatsDirectoryPage: React.FC = () => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ChatStatusFilter>('all');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<ChatSortMode>('recent');
  const searchRef = useRef<HTMLInputElement>(null);

  const awaitingCount = useMemo(
    () =>
      store.chats.filter(
        (c) =>
          c.status === 'awaiting_verdict' ||
          c.status === 'thinking' ||
          c.status === 'streaming'
      ).length,
    [store.chats]
  );

  const completedCount = useMemo(
    () => store.chats.filter((c) => c.status === 'completed').length,
    [store.chats]
  );

  const filteredChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = store.chats.filter((chat) => {
      if (statusFilter === 'awaiting_verdict') {
        if (
          chat.status !== 'awaiting_verdict' &&
          chat.status !== 'thinking' &&
          chat.status !== 'streaming'
        ) {
          return false;
        }
      } else if (statusFilter === 'completed' && chat.status !== 'completed') {
        return false;
      }

      if (clusterFilter !== 'all' && chat.clusterId !== clusterFilter) {
        return false;
      }

      if (!q) return true;
      const clusterName =
        store.clusters.find((c) => c.id === chat.clusterId)?.name ?? '';
      const haystack = `${chat.title} ${clusterName} ${extractSearchableSnippet(
        chat
      )}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'turns') {
        const turnsDiff = b.blocks.length - a.blocks.length;
        if (turnsDiff !== 0) return turnsDiff;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [store.chats, store.clusters, query, statusFilter, clusterFilter, sortMode]);

  const handleNewChat = () => {
    const id = gscActions.createBlankChatSession(
      clusterFilter !== 'all' ? clusterFilter : undefined
    );
    navigate(`/chat/${id}`);
  };

  const handleDelete = (e: React.MouseEvent, chat: ChatSession) => {
    e.stopPropagation();
    gscActions.deleteChatSession(chat.id);
    emitTactileToast(
      pickLang(language, {
        'zh-CN': `已删除对话「${chat.title}」`,
        'zh-TW': `已刪除對話「${chat.title}」`,
        'en-US': `Deleted conversation "${chat.title}"`,
      }),
      'info'
    );
  };

  return (
    <div className="gsc-page-enter mx-auto max-w-[1040px] space-y-6">
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--gsc-border)] pb-5">
        <div className="space-y-1">
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
            {t.chat.allConversations}
          </h1>
          <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
            {pickLang(language, {
              'zh-CN': '按标题、对话正文、引用来源或所属 Cluster 检索所有协作推演会话。',
              'zh-TW': '按標題、對話正文、引用來源或所屬 Cluster 檢索所有協作推演會話。',
              'en-US': 'Search collaborative sessions by title, transcript, cited sources, or linked Cluster.',
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ActionButton size="sm" variant="cf-primary" onClick={handleNewChat}>
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>{t.chat.newConversation}</span>
          </ActionButton>
        </div>
      </header>

      {/* Search & Filters Toolbar */}
      <section
        aria-label={pickLang(language, {
          'zh-CN': '对话检索与筛选',
          'zh-TW': '對話檢索與篩選',
          'en-US': 'Search and filter conversations',
        })}
        className="space-y-3"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--gsc-ink-muted)]"
            strokeWidth={2}
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.chat.searchChatsPlaceholder}
            aria-label={t.chat.searchChatsPlaceholder}
            className="cf-input-well h-11 w-full rounded-[11px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-10 pr-10 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchRef.current?.focus();
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label={pickLang(language, {
                'zh-CN': '清空搜索',
                'zh-TW': '清空搜尋',
                'en-US': 'Clear search',
              })}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Tabs */}
          <div
            role="tablist"
            aria-label={pickLang(language, {
              'zh-CN': '对话状态筛选',
              'zh-TW': '對話狀態篩選',
              'en-US': 'Filter by conversation status',
            })}
            className="inline-flex items-center rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
          >
            {(
              [
                { id: 'all', label: t.common.all, count: store.chats.length },
                {
                  id: 'awaiting_verdict',
                  label: pickLang(language, {
                    'zh-CN': '待裁决',
                    'zh-TW': '待裁決',
                    'en-US': 'Awaiting verdict',
                  }),
                  count: awaitingCount,
                },
                {
                  id: 'completed',
                  label: pickLang(language, {
                    'zh-CN': '已完结',
                    'zh-TW': '已完結',
                    'en-US': 'Completed',
                  }),
                  count: completedCount,
                },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-[7px] px-3 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono-tabular text-[11px] opacity-75">
                    {formatLocalizedNumber(tab.count, language)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Cluster & Sort Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={pickLang(language, {
                'zh-CN': '按 Cluster 筛选对话',
                'zh-TW': '按 Cluster 篩選對話',
                'en-US': 'Filter chats by Cluster',
              })}
              value={clusterFilter}
              onChange={(e) => setClusterFilter(e.target.value)}
              className="cf-input-well h-8 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12px] text-[var(--gsc-ink-secondary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="all">{t.chat.allClustersScope}</option>
              {store.clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="inline-flex h-8 items-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-0.5 text-[12px]">
              {(
                [
                  {
                    id: 'recent',
                    label: pickLang(language, {
                      'zh-CN': '最近更新',
                      'zh-TW': '最近更新',
                      'en-US': 'Recently updated',
                    }),
                  },
                  {
                    id: 'turns',
                    label: pickLang(language, {
                      'zh-CN': '内容最多',
                      'zh-TW': '內容最多',
                      'en-US': 'Most turns',
                    }),
                  },
                ] as const
              ).map((sOpt) => (
                <button
                  key={sOpt.id}
                  type="button"
                  onClick={() => setSortMode(sOpt.id)}
                  className={`h-7 rounded-[6px] px-2.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sortMode === sOpt.id
                      ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] font-semibold'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {sOpt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Conversations List */}
      {filteredChats.length === 0 ? (
        <EmptyState
          description={
            query || statusFilter !== 'all' || clusterFilter !== 'all'
              ? pickLang(language, {
                  'zh-CN': '当前筛选条件或关键词下没有匹配的对话记录。',
                  'zh-TW': '當前篩選條件或關鍵詞下沒有匹配的對話記錄。',
                  'en-US': 'No conversations match your current filters or query.',
                })
              : pickLang(language, {
                  'zh-CN': '还没有任何对话记录，可以从 Start 或右上角新建对话。',
                  'zh-TW': '還沒有任何對話記錄，可以從 Start 或右上角新建對話。',
                  'en-US': 'No conversations yet. Create one from Start or the top-right button.',
                })
          }
          actionLabel={
            query || statusFilter !== 'all' || clusterFilter !== 'all'
              ? pickLang(language, {
                  'zh-CN': '清空筛选条件',
                  'zh-TW': '清空篩選條件',
                  'en-US': 'Reset filters',
                })
              : t.chat.newConversation
          }
          onAction={() => {
            if (query || statusFilter !== 'all' || clusterFilter !== 'all') {
              setQuery('');
              setStatusFilter('all');
              setClusterFilter('all');
            } else {
              handleNewChat();
            }
          }}
        />
      ) : (
        <section className="cf-card overflow-hidden divide-y divide-[var(--gsc-border)]">
          {filteredChats.map((chat, idx) => {
            const cluster = store.clusters.find((c) => c.id === chat.clusterId);
            const userTurns = chat.blocks.filter((b) => b.type === 'user').length;
            const proposalCount = chat.blocks.filter(
              (b) => b.type === 'proposal'
            ).length;
            const isAwaiting =
              chat.status === 'awaiting_verdict' ||
              chat.status === 'thinking' ||
              chat.status === 'streaming';
            const preview = getPreviewLine(
              chat,
              pickLang(language, {
                'zh-CN': '新对话 · 尚未发送指令',
                'zh-TW': '新對話 · 尚未發送指令',
                'en-US': 'New conversation · No prompts yet',
              })
            );

            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/chat/${chat.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/chat/${chat.id}`);
                  }
                }}
                style={{ '--stagger-idx': idx } as React.CSSProperties}
                className="gsc-stagger-item group flex min-h-[72px] items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[var(--gsc-surface-muted)]/55 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <MessageSquare
                      className={`h-4 w-4 shrink-0 ${
                        isAwaiting
                          ? 'text-[var(--gsc-tau)]'
                          : 'text-[var(--gsc-ink-muted)]'
                      }`}
                      strokeWidth={2}
                    />
                    <span className="text-[14.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      <HighlightMatch text={chat.title} query={query} />
                    </span>

                    {isAwaiting ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--gsc-tau)] shrink-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]"
                          aria-hidden="true"
                        />
                        <span>
                          {pickLang(language, {
                            'zh-CN': '待裁决',
                            'zh-TW': '待裁決',
                            'en-US': 'Awaiting verdict',
                          })}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        <CheckCircle2 className="h-3 w-3 text-[var(--gsc-emerald)]" />
                        <span>
                          {pickLang(language, {
                            'zh-CN': '已完结',
                            'zh-TW': '已完結',
                            'en-US': 'Completed',
                          })}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] truncate pl-6.5">
                    <HighlightMatch text={preview} query={query} />
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-6.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                    {cluster && (
                      <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)]">
                        <ClusterSymbol symbol={cluster.symbol} size={12} />
                        <HighlightMatch text={cluster.name} query={query} />
                      </span>
                    )}
                    <span className="font-mono-tabular">
                      {pickLang(language, {
                        'zh-CN': `${formatLocalizedNumber(Math.max(1, userTurns), language)} 轮提问`,
                        'zh-TW': `${formatLocalizedNumber(Math.max(1, userTurns), language)} 輪提問`,
                        'en-US': `${formatLocalizedNumber(Math.max(1, userTurns), language)} turns`,
                      })}
                    </span>
                    {proposalCount > 0 && (
                      <span className="font-mono-tabular">
                        {pickLang(language, {
                          'zh-CN': `${formatLocalizedNumber(proposalCount, language)} 条提案交互`,
                          'zh-TW': `${formatLocalizedNumber(proposalCount, language)} 條提案互動`,
                          'en-US': `${formatLocalizedNumber(proposalCount, language)} proposals`,
                        })}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="h-3 w-3" />
                      <span>{formatRelativeTime(chat.updatedAt, language)}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, chat)}
                    className="rounded-[7px] p-1.5 text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-crimson)] transition-opacity cursor-pointer"
                    aria-label={`${t.chat.deleteChat} ${chat.title}`}
                    title={t.chat.deleteChat}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] transition-colors">
                    <span className="hidden sm:inline">
                      {pickLang(language, {
                        'zh-CN': '打开',
                        'zh-TW': '打開',
                        'en-US': 'Open',
                      })}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
