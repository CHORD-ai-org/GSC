/**
 * COMPOSER_AT_PLAN AT-1：@ 引用的共享定义——类型/组元数据/最近使用（localStorage ≤3）。
 * 七组清单见计划 §2；动作组按默认项后置到 AT-4（不进选择器）。
 */

export type MentionKind = 'item' | 'cluster' | 'proposal' | 'tag' | 'fragment';

export type Mention = { kind: MentionKind; id: string; title: string };

export const MENTION_KIND_META: Record<MentionKind, { label: string; color: string }> = {
  item: { label: '条目', color: '#5c86b8' },
  cluster: { label: '关联组', color: '#6f9a6a' },
  proposal: { label: '提案', color: '#c08a52' },
  tag: { label: '标签', color: '#6b4b8f' },
  fragment: { label: '画像碎片', color: '#c0a04a' },
};

export const MENTION_KIND_ORDER: MentionKind[] = ['item', 'cluster', 'proposal', 'tag', 'fragment'];

const RECENT_KEY = 'gsc.recentMentions';

export function loadRecentMentions(): Mention[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x): x is Mention => Boolean(x) && typeof (x as Mention).id === 'string' && typeof (x as Mention).kind === 'string' && typeof (x as Mention).title === 'string')
      .slice(0, 3);
  } catch {
    return [];
  }
}

export function saveRecentMention(m: Mention): void {
  try {
    const prev = loadRecentMentions().filter((x) => !(x.kind === m.kind && x.id === m.id));
    localStorage.setItem(RECENT_KEY, JSON.stringify([m, ...prev].slice(0, 3)));
  } catch {
    /* 存储不可用忽略 */
  }
}
