import { useEffect, useMemo, useRef, useState } from 'react';
import {
  listItems, listClusters, listProposals, listTagDefinitions, listProfileFragments,
} from '../services/api.ts';
import {
  MENTION_KIND_META, MENTION_KIND_ORDER, loadRecentMentions, type Mention, type MentionKind,
} from '../lib/mentions.ts';
import styles from './mention.module.css';

/**
 * COMPOSER_AT_PLAN AT-1：@ 选择器（主页 composer 与 chat composer 共用）。
 * - 六组（条目/关联组/提案/标签/画像碎片）+「最近 @ 过」置顶（≤3）
 * - 窗口捕获阶段接管 ↑↓/Enter/Esc（textarea 不感知），全键盘可达
 * - 数据懒加载一次（各源既有只读端点，零新窗）
 */

type Row = { group: string; mention: Mention };

export function MentionPicker({
  query, onPick, onDismiss,
}: {
  query: string;
  onPick: (m: Mention) => void;
  onDismiss: () => void;
}) {
  const [items, setItems] = useState<{ id: string; title: string }[]>([]);
  const [clusters, setClusters] = useState<{ id: string; title: string }[]>([]);
  const [proposals, setProposals] = useState<{ id: string; kind: string; proposed_value: string }[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string }[]>([]);
  const [fragments, setFragments] = useState<{ id: string; conclusion: string; dimension: string }[]>([]);
  const [active, setActive] = useState(0);
  const recents = useMemo(() => loadRecentMentions(), []);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.allSettled([
      listItems({}).then((r) => alive && setItems(r.items.map((i) => ({ id: i.id, title: i.title })))),
      listClusters().then((r) => alive && setClusters(r.clusters.map((c) => ({ id: c.id, title: c.title })))),
      listProposals('pending').then((r) => alive && setProposals(r.proposals.map((p) => ({ id: p.id, kind: p.kind, proposed_value: p.proposed_value })))),
      listTagDefinitions().then((r) => alive && setTags(r.definitions.map((d) => ({ id: d.id, name: d.name })))),
      listProfileFragments().then((r) => alive && setFragments(r.fragments.map((f) => ({ id: f.id, conclusion: f.conclusion, dimension: f.dimension })))),
    ]);
    return () => { alive = false; };
  }, []);

  const rows: Row[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool: Record<MentionKind, Mention[]> = {
      item: items.map((i) => ({ kind: 'item', id: i.id, title: i.title })),
      cluster: clusters.map((c) => ({ kind: 'cluster', id: c.id, title: c.title })),
      proposal: proposals.map((p) => ({ kind: 'proposal', id: p.id, title: `${p.kind} · ${p.proposed_value}`.slice(0, 48) })),
      tag: tags.map((d) => ({ kind: 'tag', id: d.id, title: d.name })),
      fragment: fragments.map((f) => ({ kind: 'fragment', id: f.id, title: `${f.dimension}：${f.conclusion}`.slice(0, 40) })),
    };
    const match = (m: Mention) => !q || m.title.toLowerCase().includes(q);
    const out: Row[] = [];
    const recentHit = recents.filter(match);
    for (const m of recentHit) out.push({ group: '最近', mention: m });
    for (const kind of MENTION_KIND_ORDER) {
      const hits = pool[kind].filter(match).filter((m) => !recents.some((r) => r.kind === m.kind && r.id === m.id)).slice(0, 6);
      for (const m of hits) out.push({ group: MENTION_KIND_META[kind].label, mention: m });
    }
    return out;
  }, [items, clusters, proposals, tags, fragments, recents, query]);

  useEffect(() => { setActive(0); }, [query]);

  /* 捕获阶段接管键盘：选择器开着时 ↑↓/Enter/Esc 不落到 textarea。 */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDismiss(); return; }
      if (rows.length === 0) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setActive((i) => (i + 1) % rows.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setActive((i) => (i - 1 + rows.length) % rows.length); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); onPick(rows[Math.min(active, rows.length - 1)].mention); }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rows, active, onPick, onDismiss]);

  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="1"]') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div className={styles.picker} role="listbox" aria-label="@ 引用选择器" ref={listRef}>
      <div className={styles.pickerHead}>
        {query ? `搜索「${query}」` : '引用元素（↑↓ 选择 · Enter 确认 · Esc 关闭）'}
      </div>
      {rows.length === 0 ? (
        <div className={styles.pickerEmpty}>{query ? '没有匹配的元素' : '数据加载中或此工作区还没有可引用元素…'}</div>
      ) : (() => {
        let lastGroup = '';
        return rows.map((row, i) => {
          const header = row.group !== lastGroup ? row.group : '';
          lastGroup = row.group;
          const meta = MENTION_KIND_META[row.mention.kind];
          return (
            <div key={`${row.mention.kind}:${row.mention.id}`}>
              {header ? <div className={styles.groupLabel}>{header}</div> : null}
              <button
                type="button"
                data-active={i === active ? '1' : '0'}
                className={i === active ? `${styles.option} ${styles.optionOn}` : styles.option}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); onPick(row.mention); }}
              >
                <span className={styles.kindDot} style={{ background: meta.color }} />
                <span className={styles.optionTitle}>{row.mention.title}</span>
                <span className={styles.optionKind}>{meta.label}</span>
              </button>
            </div>
          );
        });
      })()}
    </div>
  );
}
