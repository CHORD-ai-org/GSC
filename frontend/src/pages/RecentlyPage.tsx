import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Search } from 'lucide-react';
import { EmptyState } from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

type RecentScope = 'all' | 'raw' | 'object' | 'cluster';

export const RecentlyPage: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [scope, setScope] = useState<RecentScope>('all');
  const [searchText, setSearchText] = useState('');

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
        .slice(0, 20),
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
    const chatId = gscActions.startChatFromPrompt(
      L({
        'zh-CN': `围绕「${mention.label}」继续梳理`,
        'zh-TW': `圍繞「${mention.label}」繼續梳理`,
        'en-US': `Continue exploring "${mention.label}"`,
      }),
      clusterId,
      [mention]
    );
    navigate(`/chat/${chatId}`);
  };

  if (store.items.length === 0 && store.clusters.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">
          {L({ 'zh-CN': '最近', 'zh-TW': '最近', 'en-US': 'Recent' })}
        </h1>
        <EmptyState
          description={L({
            'zh-CN': '工作台里还没有近期触碰的 Cluster 或条目。',
            'zh-TW': '工作台裡還沒有近期觸碰的 Cluster 或條目。',
            'en-US': 'No recently touched Clusters or items in the workspace yet.',
          })}
          actionLabel={L({ 'zh-CN': '回到开始页', 'zh-TW': '回到開始頁', 'en-US': 'Back to Start' })}
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="gsc-page-enter max-w-[1100px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            {L({ 'zh-CN': '最近', 'zh-TW': '最近', 'en-US': 'Recent' })}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '按最后触碰时间排序的近期条目与活跃 Cluster，支持快捷带入对话。',
              'zh-TW': '按最後觸碰時間排序的近期條目與活躍 Cluster，支援快捷帶入對話。',
              'en-US': 'Recently touched items and active Clusters sorted by last activity, ready to cite in chat.',
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={L({ 'zh-CN': '筛选最近记录…', 'zh-TW': '篩選最近記錄…', 'en-US': 'Filter recent items…' })}
              className="cf-input-well h-8 w-48 pl-8 pr-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>

          <div
            className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
            role="tablist"
            aria-label={L({ 'zh-CN': '最近记录类别筛选', 'zh-TW': '最近記錄類別篩選', 'en-US': 'Recent category filter' })}
          >
            {[
              { id: 'all', label: L({ 'zh-CN': '全部', 'zh-TW': '全部', 'en-US': 'All' }) },
              { id: 'raw', label: L({ 'zh-CN': '原始材料', 'zh-TW': '原始材料', 'en-US': 'Raw' }) },
              { id: 'object', label: L({ 'zh-CN': '结构化对象', 'zh-TW': '結構化對象', 'en-US': 'Objects' }) },
              { id: 'cluster', label: 'Cluster' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={scope === tab.id}
                onClick={() => setScope(tab.id as RecentScope)}
                className={`px-2.5 h-7 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer whitespace-nowrap ${
                  scope === tab.id
                    ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {recentItems.length === 0 && recentClusters.length === 0 ? (
        <EmptyState
          description={L({
            'zh-CN': `没有匹配「${searchText || scope}」的近期记录。`,
            'zh-TW': `沒有符合「${searchText || scope}」的近期記錄。`,
            'en-US': `No recent records match "${searchText || scope}".`,
          })}
          actionLabel={L({ 'zh-CN': '重置筛选', 'zh-TW': '重設篩選', 'en-US': 'Reset filters' })}
          onAction={() => {
            setScope('all');
            setSearchText('');
          }}
        />
      ) : (
        <section
          className={`grid gap-8 ${
            scope === 'all' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {scope !== 'cluster' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">
                  {L({ 'zh-CN': '最近触碰的条目', 'zh-TW': '最近觸碰的條目', 'en-US': 'Recently touched items' })}
                </h2>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {L({
                    'zh-CN': `${recentItems.length} 条`,
                    'zh-TW': `${recentItems.length} 條`,
                    'en-US': `${recentItems.length} items`,
                  })}
                </span>
              </div>
              <ul className="cf-card divide-y divide-[var(--gsc-border)] p-1.5">
                {recentItems.map((item) => (
                  <li key={item.id} className="group relative">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        navigate(
                          item.category === 'raw' ? `/raw/${item.id}` : `/knowledge/objects/${item.id}`
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(
                            item.category === 'raw' ? `/raw/${item.id}` : `/knowledge/objects/${item.id}`
                          );
                        }
                      }}
                      className="flex w-full min-h-[44px] items-center justify-between gap-3 px-2.5 py-2 text-left rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/75 transition-colors duration-75 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <TypeIcon
                          kind={item.kind}
                          size={15}
                          className="text-[var(--gsc-ink-muted)]"
                        />
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                            {item.title}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {getKindLabel(item.kind, language)} · {item.sourceName}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startMentionChat(
                              {
                                id: item.id,
                                label: item.title,
                                kind: item.category === 'raw' ? 'raw' : 'object',
                                itemKind: item.kind,
                                clusterId: item.clusterIds[0],
                              },
                              item.clusterIds[0]
                            );
                          }}
                          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] px-2 h-7 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] transition-all duration-75 cursor-pointer"
                          title={L({ 'zh-CN': '带着此条目发起对话', 'zh-TW': '帶著此條目發起對話', 'en-US': 'Start chat with this item' })}
                        >
                          <MessageSquarePlus className="h-3 w-3" strokeWidth={1.5} />
                          <span>{L({ 'zh-CN': '引用对话', 'zh-TW': '引用對話', 'en-US': 'Cite in chat' })}</span>
                        </button>
                        <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                          {formatRelativeTime(item.lastTouchedAt, language)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(scope === 'all' || scope === 'cluster') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">
                  {L({ 'zh-CN': '最近活跃的 Cluster', 'zh-TW': '最近活躍的 Cluster', 'en-US': 'Recently active Clusters' })}
                </h2>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {L({
                    'zh-CN': `${recentClusters.length} 个`,
                    'zh-TW': `${recentClusters.length} 個`,
                    'en-US': `${recentClusters.length}`,
                  })}
                </span>
              </div>
              <ul className="cf-card divide-y divide-[var(--gsc-border)] p-1.5">
                {recentClusters.map((c) => (
                  <li key={c.id} className="group relative">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/clusters/${c.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/clusters/${c.id}`);
                        }
                      }}
                      className="flex w-full min-h-[44px] items-center justify-between gap-3 px-2.5 py-2 text-left rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/75 transition-colors duration-75 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <ClusterSymbol symbol={c.symbol} size={16} />
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                            {c.name}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {L({
                              'zh-CN': `${c.itemIds.length} 份材料 · ${c.questions.length} 条能力问题`,
                              'zh-TW': `${c.itemIds.length} 份材料 · ${c.questions.length} 條能力問題`,
                              'en-US': `${c.itemIds.length} materials · ${c.questions.length} key questions`,
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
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
                          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] px-2 h-7 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] transition-all duration-75 cursor-pointer"
                          title={L({ 'zh-CN': '带着此 Cluster 发起对话', 'zh-TW': '帶著此 Cluster 發起對話', 'en-US': 'Start chat with this Cluster' })}
                        >
                          <MessageSquarePlus className="h-3 w-3" strokeWidth={1.5} />
                          <span>{L({ 'zh-CN': '引用对话', 'zh-TW': '引用對話', 'en-US': 'Cite in chat' })}</span>
                        </button>
                        <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                          {formatRelativeTime(c.lastTouchedAt, language)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
