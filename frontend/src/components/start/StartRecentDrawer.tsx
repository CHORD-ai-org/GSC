import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  MessageSquarePlus,
  Search,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ChatMentionRef } from '../../types/gsc';
import { formatLocalizedNumber, formatRelativeTime } from '../../utils/time';
import { ClusterSymbol, TypeIcon, getKindLabel } from '../ui/TypeIcon';

type RecentDrawerScope = 'all' | 'raw' | 'object' | 'cluster';

interface StartRecentDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const StartRecentDrawer: React.FC<StartRecentDrawerProps> = ({
  open,
  onClose,
}) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const [scope, setScope] = useState<RecentDrawerScope>('all');
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = searchText.trim().toLowerCase();

  const recentItems = useMemo(
    () =>
      [...store.items]
        .filter((i) => {
          if (i.storageMode === 'ephemeral_pending_purge') return false;
          if (scope === 'raw' && i.category !== 'raw') return false;
          if (scope === 'object' && i.category !== 'object') return false;
          if (scope === 'cluster') return false;
          if (q) {
            return (
              i.title.toLowerCase().includes(q) ||
              i.sourceName.toLowerCase().includes(q) ||
              i.domain.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt))
        .slice(0, 14),
    [store.items, scope, q]
  );

  const recentClusters = useMemo(
    () =>
      [...store.clusters]
        .filter((c) => {
          if (scope === 'raw' || scope === 'object') return false;
          if (q) {
            return (
              c.name.toLowerCase().includes(q) ||
              c.definition.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.clusters, scope, q]
  );

  const startMentionChat = (mention: ChatMentionRef, clusterId?: string) => {
    onClose();
    const chatId = gscActions.startChatFromPrompt(
      pickLang(language, {
        'zh-CN': `围绕「${mention.label}」继续梳理`,
        'zh-TW': `圍繞「${mention.label}」繼續梳理`,
        'en-US': `Continue synthesizing around "${mention.label}"`,
      }),
      clusterId,
      [mention]
    );
    navigate(`/chat/${chatId}`);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.start.recentDrawerTitle}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[440px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[var(--cf-orange)]" strokeWidth={2.2} />
            <div>
              <h2 className="text-[15.5px] font-bold text-[var(--gsc-ink-primary)]">
                {t.nav.recent}
              </h2>
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {t.start.recentDrawerTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </header>

        {/* Search & Scope Tabs */}
        <div className="border-b border-[var(--gsc-border-subtle)] px-5 py-3 space-y-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
              strokeWidth={2}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t.common.searchPlaceholder}
              className="cf-input-well h-8.5 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] dark:bg-[var(--gsc-surface)] pl-8 pr-8 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2 top-2 rounded p-0.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label={t.common.reset}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5">
            {(
              [
                { id: 'all', label: t.common.all },
                { id: 'raw', label: t.nav.raw },
                { id: 'object', label: t.library.tabObjects },
                { id: 'cluster', label: 'Cluster' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`flex-1 rounded-[6px] h-7 text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap px-1.5 ${
                  scope === tab.id
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {recentItems.length === 0 && recentClusters.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-[13px] text-[var(--gsc-ink-muted)]">
                {pickLang(language, {
                  'zh-CN': `没有匹配「${searchText || scope}」的最近记录。`,
                  'zh-TW': `沒有匹配「${searchText || scope}」的最近記錄。`,
                  'en-US': `No recent records match "${searchText || scope}".`,
                })}
              </p>
              <button
                type="button"
                onClick={() => {
                  setScope('all');
                  setSearchText('');
                }}
                className="text-[12px] font-semibold text-[var(--cf-orange)] hover:underline cursor-pointer"
              >
                {t.common.reset}
              </button>
            </div>
          ) : (
            <>
              {(scope === 'all' || scope === 'cluster') &&
                recentClusters.length > 0 && (
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-2 text-[11.5px] font-semibold text-[var(--gsc-ink-muted)]">
                      <span>{t.overview.kpiClusters}</span>
                      <span className="font-mono-tabular">
                        {formatLocalizedNumber(recentClusters.length, language)}
                      </span>
                    </div>
                    <ul className="divide-y divide-[var(--gsc-border-subtle)]">
                      {recentClusters.map((c) => (
                        <li key={c.id} className="group">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              onClose();
                              navigate(`/clusters/${c.id}`);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onClose();
                                navigate(`/clusters/${c.id}`);
                              }
                            }}
                            className="flex items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2.5 hover:bg-[var(--gsc-surface-muted)]/60 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <ClusterSymbol symbol={c.symbol} size={15} />
                              <div className="min-w-0">
                                <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate">
                                  {c.name}
                                </div>
                                <div className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums truncate">
                                  {pickLang(language, {
                                    'zh-CN': `${c.itemIds.length} 份材料 · ${c.questions.length} 条能力问题`,
                                    'zh-TW': `${c.itemIds.length} 份材料 · ${c.questions.length} 條能力問題`,
                                    'en-US': `${c.itemIds.length} materials · ${c.questions.length} questions`,
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startMentionChat(
                                    {
                                      id: c.id,
                                      label: c.name,
                                      kind: 'cluster',
                                      clusterId: c.id,
                                    },
                                    c.id
                                  );
                                }}
                                className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-1.5 text-[var(--gsc-ink-secondary)] hover:text-[var(--cf-orange)] cursor-pointer transition-opacity"
                                title={pickLang(language, {
                                  'zh-CN': '引用起对话',
                                  'zh-TW': '引用起對話',
                                  'en-US': 'Mention in new chat',
                                })}
                                aria-label={`@${c.name}`}
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                {formatRelativeTime(c.lastTouchedAt, language)}
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

              {scope !== 'cluster' && recentItems.length > 0 && (
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between px-2 text-[11.5px] font-semibold text-[var(--gsc-ink-muted)]">
                    <span>
                      {pickLang(language, {
                        'zh-CN': '最近条目',
                        'zh-TW': '最近條目',
                        'en-US': 'Recent Items',
                      })}
                    </span>
                    <span className="font-mono-tabular">
                      {formatLocalizedNumber(recentItems.length, language)}
                    </span>
                  </div>
                  <ul className="divide-y divide-[var(--gsc-border-subtle)]">
                    {recentItems.map((item) => (
                      <li key={item.id} className="group">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            onClose();
                            navigate(
                              item.category === 'raw'
                                ? `/raw/${item.id}`
                                : `/knowledge/objects/${item.id}`
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClose();
                              navigate(
                                item.category === 'raw'
                                  ? `/raw/${item.id}`
                                  : `/knowledge/objects/${item.id}`
                              );
                            }
                          }}
                          className="flex items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2.5 hover:bg-[var(--gsc-surface-muted)]/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <TypeIcon
                              kind={item.kind}
                              size={15}
                              className="text-[var(--gsc-ink-muted)] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                                {getKindLabel(item.kind, language)} · {item.sourceName}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startMentionChat(
                                  {
                                    id: item.id,
                                    label: item.title,
                                    kind:
                                      item.category === 'raw'
                                        ? 'raw'
                                        : 'object',
                                    itemKind: item.kind,
                                    clusterId: item.clusterIds[0],
                                  },
                                  item.clusterIds[0]
                                );
                              }}
                              className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-1.5 text-[var(--gsc-ink-secondary)] hover:text-[var(--cf-orange)] cursor-pointer transition-opacity"
                              title={pickLang(language, {
                                'zh-CN': '引用起对话',
                                'zh-TW': '引用起對話',
                                'en-US': 'Mention in new chat',
                              })}
                              aria-label={`@${item.title}`}
                            >
                              <MessageSquarePlus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                              {formatRelativeTime(item.lastTouchedAt, language)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="border-t border-[var(--gsc-border-subtle)] px-5 py-3 flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
          <span>
            {pickLang(language, {
              'zh-CN': '按 Esc 收起最近面板',
              'zh-TW': '按 Esc 收起最近面板',
              'en-US': 'Press Esc to close',
            })}
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/raw');
            }}
            className="inline-flex items-center gap-1 font-semibold text-[var(--gsc-ink-primary)] hover:text-[var(--cf-orange)] cursor-pointer"
          >
            <span>
              {pickLang(language, {
                'zh-CN': '进入完整资料库',
                'zh-TW': '進入完整資料庫',
                'en-US': 'Open Full Library',
              })}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </footer>
      </aside>
    </div>
  );
};
