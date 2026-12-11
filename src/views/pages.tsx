import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { narrate, type FeedLine } from '../lib/narrate.ts';
import { Composer } from '../app/Composer.tsx';
import { NewsPanel } from '../components/NewsPanel.tsx';
import { GscLogo } from '../components/GscLogo.tsx';
import { SectionLabel } from '../components/ui.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { PROVIDERS, detectProvider, isProviderId, providerProfile, type ProviderId, type ProviderProfile } from '../lib/providers.ts';
import { useToast } from '../components/Toast.tsx';
import type { ComposerMode, ModelName, UiPrefs } from '../lib/prefs.ts';
import { ANIMATION_QUALITIES, DENSITIES, QUALITY_LABELS, THEMES } from '../lib/prefs.ts';
import type { AnimationQuality, ThemeMode, DensityMode } from '../lib/prefs.ts';
import { ITEM_LABELS, OBJECT_TYPES, RAW_TYPES } from '../lib/items.ts';
import type { ItemDTO } from '../lib/items.ts';
import type { ContextDTO } from '../lib/contexts.ts';
import { TIME_GROUPS, TIME_GROUP_KEYS, timeGroup } from '../lib/format.ts';
import type { TimeGroup } from '../lib/format.ts';
import { buildActivityDays } from '../lib/activity.ts';
import { ActivityMap } from '../components/ActivityMap.tsx';
import { SemLegend } from '../components/SemTag.tsx';
import type { ReactNode } from 'react';
import { useI18n, useRelativeTime, useT } from '../lib/i18n.tsx';
import { useViewMode, ViewToggle } from '../lib/viewMode.tsx';
import { GridCard } from './collections.tsx';
import { NewsAdmin } from '../components/NewsAdmin.tsx';
import { Glyph } from '../components/Glyph.tsx';
import type { GlyphKind } from '../components/Glyph.tsx';
import type { TagDefinitionDTO } from '../lib/tags.ts';
import type { LlmPublicConfig } from '../services/api.ts';
import * as api from '../services/api.ts';
import { MCP_CLIENT_TARGETS, MCP_SNIPPET_FILE, mcpSnippet, type McpClientTarget } from '../lib/mcpSnippets.ts';
import { consumeCheckoutParam } from '../lib/checkout-return.ts';
import styles from './views.module.css';
import conn from './connections.module.css';
import bill from './billing.module.css';

export type ContextIndexEntry = ContextDTO & { member_ids: string[] };

/* ── Start (the composer home; formerly "Overview") ───────────────────── */

/** 「下一步我们 ____？」——固定句 Inter Bold，短语随时间轮换且各配字体（创始人定调）。 */
const NEXT_PROMPTS: { text: string; font: string }[] = [
  { text: '添加些什么', font: "'Inter', 'Segoe UI', sans-serif" },
  { text: '审查一个新项目', font: "Georgia, 'Times New Roman', serif" },
  { text: '随便逛逛', font: "'Cascadia Mono', ui-monospace, monospace" },
  { text: '聊聊最近的事', font: "'Segoe Print', 'Comic Sans MS', cursive" },
];

function RotatingPrompt() {
  const [idx, setIdx] = useState(0);
  const [on, setOn] = useState(true);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setInterval(() => {
      if (reduce) { setIdx((i) => (i + 1) % NEXT_PROMPTS.length); return; }
      setOn(false);
      window.setTimeout(() => { setIdx((i) => (i + 1) % NEXT_PROMPTS.length); setOn(true); }, 260);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);
  const p = NEXT_PROMPTS[idx];
  return (
    <div className={styles.nextPrompt}>
      <span className={styles.nextFixed}>下一步我们</span>
      <span className={on ? styles.nextSlot : styles.nextSlotOff} style={{ fontFamily: p.font }}>{p.text}</span>
      <span className={styles.nextFixed}>？</span>
    </div>
  );
}

export function StartView({
  onSubmit,
  onCanvas,
  onProfileInit,
  onOpenFile,
  onLightUp,
  onConfigChange,
  llmConfig,
  empty,
  onLoadSample,
  onOpenRecent,
}: {
  onSubmit: (payload: { text: string; mode: ComposerMode; model: ModelName; provider: string }) => void | Promise<void>;
  onOpenRecent?: () => void;
  onCanvas: () => void;
  onProfileInit?: () => void;
  onOpenFile: () => void;
  onLightUp: () => void;
  onConfigChange: (patch: { provider?: string; base_url?: string; model?: string; api_key?: string }) => Promise<void>;
  llmConfig?: LlmPublicConfig | null;
  empty?: boolean;
  onLoadSample?: () => Promise<void>;
}) {
  const t = useT();
  const [sampleBusy, setSampleBusy] = useState(false);
  return (
    <div className={styles.overview}>
      <NewsPanel />
      {onOpenRecent ? (
        <button type="button" className={styles.recentTrigger} onClick={onOpenRecent}>
          <span aria-hidden="true">◷</span> {t('nav.recently')}
        </button>
      ) : null}
      <GscLogo height={64} className={styles.overviewLogo} />
      <RotatingPrompt />
      {empty ? (
        <h1 className={styles.valueTitle}>{t('start.valueTitle')}</h1>
      ) : null}
      <div className={styles.overviewComposer}>
        <Composer onSubmit={onSubmit} onConfigChange={onConfigChange} llmConfig={llmConfig} />
      </div>
      {empty && onLoadSample ? (
        <div className={styles.quickActions}>
          <button
            type="button"
            className={styles.quickButton}
            disabled={sampleBusy}
            onClick={async () => {
              setSampleBusy(true);
              try { await onLoadSample(); } finally { setSampleBusy(false); }
            }}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>
            {sampleBusy ? t('start.loadingSample') : t('start.seeExample')}
          </button>
          <button type="button" className={styles.quickButton} onClick={() => document.querySelector('textarea')?.focus()}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 13L13 3M6 3h7v7" /></svg>
            {t('start.startNow')}
          </button>
        </div>
      ) : (
        <div className={styles.quickActions}>
          <button type="button" className={styles.quickButton} onClick={onLightUp}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M8 2.5v7M5 6l3-3.5L11 6" /><path d="M3 10.5v2h10v-2" /></svg>
            Light Up
          </button>
          <button type="button" className={styles.quickButton} onClick={onCanvas}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="2.5" y="3" width="11" height="10" rx="1.5" /><path d="M5 8h6" /></svg>
            {t('start.canvasPreview')}
          </button>
          {onProfileInit ? (
            <button type="button" className={styles.quickButton} onClick={onProfileInit}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="5.5" r="2.5" /><path d="M3 13.5c0-2.8 2.2-4.5 5-4.5s5 1.7 5 4.5" /></svg>
              初始化画像
            </button>
          ) : null}
          <button type="button" className={styles.quickButton} onClick={onOpenFile}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 2.5h6l3.5 3.5v7.5H3z" /><path d="M9 2.5V6h3.5" /></svg>
            {t('start.openFile')}
            <span className={styles.quickKey}>Ctrl O</span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Overview: entry to the Context Space ─────────────────────────────── */

/** UI_PARITY：提案原文可读化——metadata 的 JSON 展开为 name: value，其余截断。 */
const PROPOSAL_KIND_LABEL: Record<string, string> = {
  meta_tag: '打标', cluster: '归块', semantic_name: '语义命名', classification: '分类',
  metadata: '元信息', association: '关联', dedupe: '去重', pending_definition: '新标签',
};

export function humanizeProposalValue(kind: string, value: string): string {
  if (kind === 'project_brief' && value.startsWith('{')) {
    try {
      const o = JSON.parse(value) as { summary?: unknown; questions?: unknown };
      const n = Array.isArray(o.questions) ? o.questions.length : 0;
      const summary = typeof o.summary === 'string' ? o.summary : '';
      return `${summary}${n ? ` · ${n} 条能力问题` : ''}`.slice(0, 90) || '项目定义草稿';
    } catch { /* 保留原文 */ }
  }
  if (kind === 'metadata' && value.startsWith('{')) {
    try {
      const o = JSON.parse(value) as { name?: unknown; value?: unknown };
      if (o && typeof o.name === 'string') return `${o.name}: ${String(o.value ?? '')}`.slice(0, 80);
    } catch { /* 保留原文 */ }
  }
  return value.length > 80 ? value.slice(0, 78) + '…' : value;
}

export function OverviewPage({
  items,
  clusters,
  pendingProposals,
  tagSummary,
  onNew,
  onOpenQueue,
  onOpenItem,
  onOpenCluster,
  onPickDay,
  onSeeAll,
  onResolve,
  homeMode,
  onHomeMode,
  onOpenProfile,
}: {
  items: ItemDTO[];
  contexts: ContextIndexEntry[];
  clusters: (ContextIndexEntry | { id: string; title: string; description: string; created_at: string; updated_at: string; member_ids: string[] })[];
  pendingProposals: { id: string; kind: string; proposed_value: string; source: string; created_at: string }[];
  tagSummary: { name: string; count: number }[];
  onNew: () => void;
  onOpenQueue: () => void;
  onOpenItem: (id: string) => void;
  onOpenContext: (id: string) => void;
  onOpenCluster: (id: string) => void;
  onPickDay: (day: string) => void;
  onSeeAll: () => void;
  onResolve: (id: string, status: 'accepted' | 'rejected') => Promise<void>;
  homeMode?: 'start' | 'overview';
  onHomeMode?: (m: 'start' | 'overview') => void;
  onOpenProfile?: () => void;
}) {
  const t = useT();
  const rt = useRelativeTime();
  const [ovProfile, setOvProfile] = useState<{ user_name: string; xConnected: boolean }>({ user_name: '', xConnected: false });
  const [ovStats, setOvStats] = useState<{ days: { date: string; count: number }[]; today_items: number; today_proposals: number } | null>(null);
  const [ovFeed, setOvFeed] = useState<FeedLine[]>([]);
  const bandRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({ active: false, startX: 0, startLeft: 0, moved: false });
  useEffect(() => {
    void fetch('/api/profile/status').then((r) => r.json())
      .then((d) => { if (d.ok) setOvProfile((p) => ({ ...p, user_name: d.user_name || '' })); })
      .catch(() => undefined);
    void fetch('/api/auth/x/status').then((r) => r.json())
      .then((d) => { if (d.ok) setOvProfile((p) => ({ ...p, xConnected: Boolean(d.connected) })); })
      .catch(() => undefined);
    void fetch('/api/overview/stats').then((r) => r.json())
      .then((d) => { if (d.ok) setOvStats({ days: d.days, today_items: d.today_items, today_proposals: d.today_proposals }); })
      .catch(() => undefined);
    void fetch('/api/overview/feed?limit=5').then((r) => r.json())
      .then((d) => { if (d.ok) setOvFeed((d.feed ?? []) as FeedLine[]); })
      .catch(() => undefined);
  }, []);
  /* 待处理区块默认收起 3 条，点「展开」看全部——不跳页，就在原地看。 */
  const [queueExpanded, setQueueExpanded] = useState(false);
  const [view, setView] = useViewMode('overview');
  const rawCount = items.filter((i) => i.type.startsWith('raw.')).length;
  const objCount = items.filter((i) => i.type.startsWith('object.')).length;
  const recent = useMemo(
    () => [...items].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6),
    [items],
  );
  const recentClusters = useMemo(
    () => [...clusters].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 4),
    [clusters],
  );
  const activity = useMemo(() => buildActivityDays(items, pendingProposals), [items, pendingProposals]);
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  const weekItems = items.filter((i) => i.created_at >= weekStart.toISOString()).length;
  const weekPending = pendingProposals.length;
  return (
    <div className={styles.page}>
      <div className={styles.welcomeRow}>
        <div>
          <h1 className={styles.welcomeTitle}>欢迎回来，{ovProfile.user_name || 'Ceaser'}</h1>
          <div className={styles.welcomeSub}>发生了哪些新故事？</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {onHomeMode ? (
            <div className={styles.seg}>
              <button type="button" className={homeMode === 'start' ? `${styles.segBtn} ${styles.segOn}` : styles.segBtn} onClick={() => onHomeMode('start')}>Start</button>
              <button type="button" className={(homeMode ?? 'overview') === 'overview' ? `${styles.segBtn} ${styles.segOn}` : styles.segBtn} onClick={() => onHomeMode('overview')}>Overview</button>
            </div>
          ) : null}
          <button type="button" className={styles.primaryButton} onClick={onNew}>+ {t('common.new')}</button>
        </div>
      </div>

      <div className={styles.sourceRow}>
        <button type="button" className={styles.ovSourceBtn} title="X（已连接）" aria-label="X">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="#171717" aria-hidden="true">
            <path d="M17.5 3h3.1l-6.8 7.8L21.9 21h-6.3l-4.9-6.4L5.1 21H2l7.3-8.4L2.4 3h6.4l4.4 5.9L17.5 3zm-1.1 16.2h1.7L7.6 4.7H5.8l10.6 14.5z" />
          </svg>
          {ovProfile.xConnected ? <span className={styles.ovGreenCheck}>✓</span> : null}
        </button>
        <button type="button" className={styles.ovSourceBtn} title="书签" aria-label="书签">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#171717" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6.5 3h11v18l-5.5-4.2L6.5 21z" />
          </svg>
        </button>
        <button type="button" className={styles.ovSourceBtn} title="灵感" aria-label="灵感">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#171717" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        <button type="button" className={styles.ovSourceBtn} title="知识库" aria-label="知识库">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#171717" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20l3-1 11-11-2-2L5 17z" />
            <path d="M15 5l2 2" />
          </svg>
        </button>
        <button type="button" className={styles.profileQueueBtn} onClick={onOpenProfile ?? onOpenQueue}>
          进入用户画像
          <svg width="26" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M0 6h22M17 1.5L22.5 6 17 10.5" />
          </svg>
        </button>
        {ovStats ? (
          <div className={styles.dataCard}>
            <div className={styles.dataCardTitle}>今日数据传输量</div>
            <div className={styles.dataCardSub}>流量图</div>
            <svg width="252" height="76" viewBox="0 0 252 76" role="img" aria-label="近 7 日信息写入量">
              {(() => {
                const max = Math.max(1, ...ovStats.days.map((d) => d.count));
                const bw = 26;
                const gap = 10;
                return ovStats.days.map((d, i) => {
                  const h = Math.max(3, Math.round((d.count / max) * 58));
                  const x = i * (bw + gap) + 6;
                  return (
                    <g key={d.date}>
                      <rect x={x} y={64 - h} width={bw} height={h} rx="5" fill={i === 6 ? 'var(--accent)' : '#B9B6AD'}>
                        <title>{d.date}：{d.count} 条</title>
                      </rect>
                    </g>
                  );
                });
              })()}
              <rect x="0" y="70" width="252" height="1" fill="var(--line)" />
            </svg>
            <div className={styles.dataCardMeta}>今日新增 {ovStats.today_items} 条 · {ovStats.today_proposals} 条提案</div>
          </div>
        ) : null}
      </div>

      <div className={styles.section}>
        <SectionLabel title="历史记录" count={`${ovFeed.length}`} />
        <div className={styles.feedList}>
          {ovFeed.length === 0 ? (
            <div className={styles.emptyLine}>还没有活动——去采集一些信息，这里就会开始讲故事。</div>
          ) : [...ovFeed].reverse().map((e, i, arr) => {
            const last = i === arr.length - 1;
            return (
              <div key={`${e.at}-${i}`} className={last ? styles.feedRowOn : styles.feedRow}>
                <span className={last ? styles.feedIconOn : styles.feedIcon} aria-hidden="true">
                  {e.kind === 'proposal' ? (
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4M3.5 3.5l2.5 2.5M10 10l2.5 2.5M12.5 3.5L10 6M6 10l-2.5 2.5" /></svg>
                  ) : e.actor === 'user' ? (
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="5.5" r="2.4" /><path d="M3 13.2c0-2.6 2.2-4.2 5-4.2s5 1.6 5 4.2" /></svg>
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="4" height="4" /><rect x="7" y="1" width="4" height="4" /><rect x="1" y="7" width="4" height="4" /><rect x="7" y="7" width="4" height="4" /></svg>
                  )}
                </span>
                <span className={styles.feedText}>{narrate(e)}</span>
                <span className={last ? styles.feedTimeOn : styles.feedTime}>{rt(e.at)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.section}>
        <SectionLabel title="下面想编辑什么？" count="类别包含各个 cluster" />
        <div
          className={styles.clusterBand}
          ref={bandRef}
          tabIndex={0}
          role="group"
          aria-label="cluster 横滑选择（左右键滚动）"
          onKeyDown={(e) => {
            const el = bandRef.current;
            if (!el) return;
            if (e.key === 'ArrowRight') { e.preventDefault(); el.scrollBy({ left: 250, behavior: 'smooth' }); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); el.scrollBy({ left: -250, behavior: 'smooth' }); }
          }}
          onMouseDown={(e) => {
            const el = bandRef.current;
            if (!el) return;
            dragState.current = { active: true, startX: e.pageX, startLeft: el.scrollLeft, moved: false };
            el.style.cursor = 'grabbing';
          }}
          onMouseMove={(e) => {
            const el = bandRef.current;
            if (!el || !dragState.current.active) return;
            const dx = e.pageX - dragState.current.startX;
            if (Math.abs(dx) > 4) dragState.current.moved = true;
            el.scrollLeft = dragState.current.startLeft - dx;
          }}
          onMouseUp={() => {
            const el = bandRef.current;
            dragState.current.active = false;
            if (el) el.style.cursor = 'grab';
          }}
          onMouseLeave={() => {
            const el = bandRef.current;
            dragState.current.active = false;
            if (el) el.style.cursor = 'grab';
          }}
        >
          {clusters.length === 0 ? (
            <div className={styles.emptyLine}>还没有关联组——采集归块后这里会长出来。</div>
          ) : clusters.slice(0, 12).map((c) => (
            <button
              key={c.id}
              type="button"
              className={styles.clusterTile}
              onClick={() => { if (!dragState.current.moved) onOpenCluster(c.id); }}
            >
              <span className={styles.clusterTileTitle}>{c.title}</span>
              <span className={styles.clusterTileMeta}>{c.member_ids?.length ?? 0} 个条目</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.statGrid}>
        <button type="button" className={styles.statCard} onClick={onSeeAll}>
          <span className={styles.statNum}>{rawCount}</span>
          <span className={styles.statLabel}>{t('overview.info')}</span>
        </button>
        <button type="button" className={styles.statCard} onClick={onSeeAll}>
          <span className={styles.statNum}>{objCount}</span>
          <span className={styles.statLabel}>{t('overview.objects')}</span>
        </button>
      </div>

      {/* OV5 长页节奏：待裁决+最近 双栏（笔记底部两块并排） */}
      <div className={styles.ovColumns}>
      {/* Review queue: proposal cards with inline ✓/✗ (P3)；UI_PARITY：原文可读化，不暴露 JSON */}
      {pendingProposals.length > 0 ? (
        <div className={styles.section}>
          <SectionLabel title={t('overview.queue')} count={t('overview.pendingCount', { n: pendingProposals.length })} />
          <div className={styles.proposalGrid}>
            {(queueExpanded ? pendingProposals : pendingProposals.slice(0, 3)).map((p) => (
              <div key={p.id} className={styles.proposalCard}>
                <div className={styles.proposalMain}>
                  <span className={styles.proposalKind}>{PROPOSAL_KIND_LABEL[p.kind] ?? p.kind}</span>
                  <span className={styles.proposalValue}>{humanizeProposalValue(p.kind, p.proposed_value)}</span>
                  <span className={styles.proposalMeta}>{p.source === 'detector' ? '检测' : 'Agent'} · {rt(p.created_at)}</span>
                </div>
                <div className={styles.proposalActions}>
                  <button type="button" className={styles.acceptButton} aria-label="accept" onClick={() => void onResolve(p.id, 'accepted')}>✓</button>
                  <button type="button" className={styles.rejectButton} aria-label="reject" onClick={() => void onResolve(p.id, 'rejected')}>✕</button>
                </div>
              </div>
            ))}
            {pendingProposals.length > 3 ? (
              <button
                type="button"
                className={styles.proposalMore}
                onClick={() => setQueueExpanded((v) => !v)}
              >
                {queueExpanded
                  ? t('overview.collapse')
                  : t('overview.expandAll', { n: pendingProposals.length })}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Recent: the single listRow-style section kept on this page (P3) */}
      <div className={styles.section}>
        <div className={styles.sectionHeadRow}>
          <SectionLabel title={t('overview.recent')} count={`${recent.length}`} />
          <ViewToggle mode={view} onChange={setView} />
        </div>
        {view === 'grid' ? (
          <div className={styles.gridView}>
            {recent.map((item) => (
              <GridCard
                key={item.id}
                glyph={<Glyph kind={item.type} />}
                typeLabel={ITEM_LABELS[item.type]}
                title={item.title}
                time={rt(item.updated_at)}
                onClick={() => onOpenItem(item.id)}
              />
            ))}
          </div>
        ) : (
          <div className={styles.list}>
            {recent.map((item) => (
              <button key={item.id} type="button" className={styles.listRow} onClick={() => onOpenItem(item.id)}>
                <span className={styles.rowGlyph}><Glyph kind={item.type} /></span>
                <span className={styles.rowTitle}>{item.title}</span>
                <span className={styles.rowType}>{ITEM_LABELS[item.type]}</span>
                <span className={styles.rowTime}>{rt(item.updated_at)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      </div>

      {/* Clusters + Contexts: badge clouds instead of repeated list rows (P3) */}
      <div className={styles.section}>
        <SectionLabel title={t('overview.clusters')} count={`${clusters.length}`} />
        <div className={styles.badgeCloud}>
          {recentClusters.length === 0 ? (
            <div className={styles.emptyLine}>{t('overview.noClusters')}</div>
          ) : recentClusters.map((c) => (
            <button key={c.id} type="button" className={styles.cloudChip} onClick={() => onOpenCluster(c.id)}>
              <span className={styles.cloudGlyph}>CLU</span>
              {c.title}
              <span className={styles.cloudCount}>{c.member_ids.length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <SectionLabel title={t('overview.activity')} count={t('overview.weekCount', { n: weekItems, m: weekPending })} />
        <SemLegend />
        <div style={{ marginTop: 10 }}>
          <ActivityMap cells={activity} onPickDay={onPickDay} />
        </div>
      </div>

      {/* Meta tags: tag cloud (P3) */}
      <div className={styles.section}>
        <SectionLabel title={t('overview.metaTags')} count={t('overview.values', { n: tagSummary.reduce((n, x) => n + x.count, 0) })} />
        <div className={styles.badgeCloud}>
          {tagSummary.length === 0 ? (
            <div className={styles.emptyLine}>{t('overview.noTags')}</div>
          ) : tagSummary.map((entry) => (
            <span key={entry.name} className={`${styles.cloudChip} ${styles.cloudStatic}`}>
              {entry.name}
              <span className={styles.cloudCount}>{entry.count}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Recently: time-grouped continuity ────────────────────────────────── */

type RecentKind = 'all' | 'information' | 'objects' | 'contexts';

type RecentRow = {
  key: string;
  title: string;
  tag: string;
  glyph: GlyphKind;
  at: string;
  visited: boolean;
  open: () => void;
};

export function RecentlyPage({
  items,
  contexts,
  visits,
  dayFilter,
  onClearDay,
  onOpenItem,
  onOpenContext,
}: {
  items: ItemDTO[];
  contexts: ContextIndexEntry[];
  visits: Record<string, string | undefined>;
  dayFilter: string;
  onClearDay: () => void;
  onOpenItem: (id: string) => void;
  onOpenContext: (id: string) => void;
}) {
  const t = useT();
  const rt = useRelativeTime();
  const [kind, setKind] = useState<RecentKind>('all');
  const [activity, setActivity] = useState<'accessed' | 'created' | 'modified'>('accessed');
  const [view, setView] = useViewMode('recently');

  const rows = useMemo(() => {
    const out: RecentRow[] = [];
    for (const item of items) {
      if (kind === 'information' && !item.type.startsWith('raw.')) continue;
      if (kind === 'objects' && !item.type.startsWith('object.')) continue;
      if (kind === 'contexts') continue;
      const visitedAt = visits[item.id];
      // §4.6: distinguish accessed (real visits), created, and modified.
      let at: string;
      if (activity === 'accessed') {
        if (!visitedAt) continue;
        at = visitedAt;
      } else if (activity === 'created') {
        at = item.created_at;
      } else {
        if (item.updated_at <= item.created_at) continue; // untouched since creation
        at = item.updated_at;
      }
      const useVisit = Boolean(visitedAt && visitedAt > item.updated_at);
      if (dayFilter && !at.startsWith(dayFilter) && !item.created_at.startsWith(dayFilter)) continue;
      out.push({
        key: item.id,
        title: item.title,
        tag: ITEM_LABELS[item.type],
        glyph: item.type,
        at,
        visited: useVisit,
        open: () => onOpenItem(item.id),
      });
    }
    if (kind === 'all' || kind === 'contexts') {
      for (const c of contexts) {
        const visitedAt = visits[c.id];
        let at: string;
        if (activity === 'accessed') {
          if (!visitedAt) continue;
          at = visitedAt;
        } else if (activity === 'created') {
          at = c.created_at;
        } else {
          if (c.updated_at <= c.created_at) continue;
          at = c.updated_at;
        }
        const useVisit = Boolean(visitedAt && visitedAt > c.updated_at);
        if (dayFilter && !at.startsWith(dayFilter) && !c.created_at.startsWith(dayFilter)) continue;
        out.push({
          key: c.id,
          title: c.title,
          tag: t('common.context'),
          glyph: 'context' as GlyphKind,
          at,
          visited: useVisit,
          open: () => onOpenContext(c.id),
        });
      }
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [items, contexts, visits, kind, activity, dayFilter, onOpenItem, onOpenContext, t]);

  const grouped = useMemo(() => {
    const map = new Map<TimeGroup, RecentRow[]>();
    for (const row of rows) {
      const g = timeGroup(row.at);
      const list = map.get(g) ?? [];
      list.push(row);
      map.set(g, list);
    }
    return map;
  }, [rows]);

  const tabs: { id: RecentKind; labelKey: string }[] = [
    { id: 'all', labelKey: 'recently.all' },
    { id: 'information', labelKey: 'recently.information' },
    { id: 'objects', labelKey: 'recently.objects' },
    { id: 'contexts', labelKey: 'recently.contexts' },
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{t('nav.recently')}</h1>

      {dayFilter ? (
        <div className={styles.tabRow}>
          <span className={styles.rowType}>{t('recently.dayFilter', { day: dayFilter })}</span>
          <button type="button" className={styles.tab} onClick={onClearDay}>{t('recently.clear')}</button>
        </div>
      ) : null}

      <div className={styles.tabRow}>
        {(['accessed', 'created', 'modified'] as const).map((a) => (
          <button
            key={a}
            type="button"
            className={`${styles.tab} ${activity === a ? styles.on : ''}`}
            onClick={() => setActivity(a)}
          >
            {t(a === 'accessed' ? 'recently.accessed' : a === 'created' ? 'recently.created' : 'recently.modified')}
          </button>
        ))}
        <span style={{ width: 12 }} />
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`${styles.tab} ${kind === tab.id ? styles.on : ''}`}
            onClick={() => setKind(tab.id)}
          >
            {t(tab.labelKey)}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <ViewToggle mode={view} onChange={setView} />
      </div>

      {rows.length === 0 ? (
        <div className={styles.emptyLine}>{t('recently.empty')}</div>
      ) : view === 'grid' ? (
        TIME_GROUPS.filter((g) => grouped.has(g)).map((g) => (
          <div className={styles.section} key={g}>
            <SectionLabel title={t(TIME_GROUP_KEYS[g])} count={`${grouped.get(g)!.length}`} />
            <div className={styles.gridView}>
              {grouped.get(g)!.map((row) => (
                <GridCard
                  key={row.key}
                  glyph={<Glyph kind={row.glyph} />}
                  typeLabel={row.tag}
                  title={row.title}
                  time={`${row.visited ? t('recently.visited') : t('recently.badgeModified')} · ${rt(row.at)}`}
                  onClick={row.open}
                />
              ))}
            </div>
          </div>
        ))
      ) : TIME_GROUPS.filter((g) => grouped.has(g)).map((g) => (
        <div className={styles.section} key={g}>
          <SectionLabel title={t(TIME_GROUP_KEYS[g])} count={`${grouped.get(g)!.length}`} />
          <div className={styles.list}>
            {grouped.get(g)!.map((row, ri, arr) => {
              const sameTime = ri > 0 && rt(arr[ri - 1].at) === rt(row.at);
              return (
                <button key={row.key} type="button" className={styles.listRow} onClick={row.open}>
                  <span className={styles.rowGlyph}><Glyph kind={row.glyph} /></span>
                  <span className={styles.rowTitle}>{row.title}</span>
                  <span className={styles.rowType}>{row.tag}</span>
                  <span className={styles.rowTime}>{row.visited ? t('recently.visited') : t('recently.badgeModified')}{sameTime ? '' : ` · ${rt(row.at)}`}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Settings: secondary navigation ───────────────────────────────────── */

/* T301 — Token / Agent access management (GAP-04): see, create, revoke PATs.
   Visuals: CONNECTIONS_VISUAL_PLAN (token cards + labeled fields). */
function TokenSection() {
  const t = useT();
  const [tokens, setTokens] = useState<api.TokenSummary[]>([]);
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'read' | 'rw'>('rw');
  const [fresh, setFresh] = useState('');
  const load = useCallback(() => {
    void api.listTokens().then((r) => setTokens(r.tokens)).catch(() => setTokens([]));
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <section className={conn.section}>
      <div className={conn.sectionHead}>
        <span className={conn.sectionTitle}>{t('settings.tokens')}</span>
        {tokens.length > 0 ? <span className={conn.sectionCount}>{tokens.length}</span> : null}
      </div>
      <div className={conn.fields}>
        <div className={conn.field}>
          <span className={conn.fieldLabel}>{t('settings.tokenName')}</span>
          <input className={conn.input} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className={conn.field}>
          <span className={conn.fieldLabel}>{t('conn.scopeLabel')}</span>
          <select className={conn.select} value={scope} onChange={(e) => setScope(e.target.value as 'read' | 'rw')}>
            <option value="rw">rw</option>
            <option value="read">read</option>
          </select>
        </div>
      </div>
      <div>
        <button type="button" className={conn.primary} onClick={() => {
          if (!name.trim()) return;
          void api.createToken(name.trim(), scope).then((r) => { setFresh(r.token); setName(''); load(); });
        }}>{t('settings.tokenCreate')}</button>
      </div>
      {fresh ? (
        <div className={conn.freshRow}>
          {t('settings.tokenCreated')}
          <code>{fresh}</code>
        </div>
      ) : null}
      {tokens.length === 0 ? (
        <div className={conn.empty}>{t('settings.tokenEmpty')}</div>
      ) : (
        <div className={conn.tokenList}>
          {tokens.map((tok) => (
            <div className={conn.tokenCard} key={tok.id}>
              <span className={conn.tokenName}>{tok.name}</span>
              <span className={`${conn.chip} ${tok.scope === 'rw' ? conn.chipSolid : conn.chipOutline}`}>{tok.scope}</span>
              <span className={conn.tokenMeta}>{tok.userId}</span>
              <span className={conn.tokenMeta}>{tok.created_at ? tok.created_at.slice(0, 10) : '—'}</span>
              <span className={conn.tokenSpacer} />
              <button type="button" className={conn.dangerText} onClick={() => { void api.revokeToken(tok.id).then(load); }}>{t('settings.tokenRevoke')}</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

type SettingsSection = 'general' | 'account' | 'billing' | 'data' | 'connections' | 'model' | 'tags' | 'news' | 'privacy';

/* PAYMENT_SYSTEM_PLAN batch D — billing console (v4 plans from the API). */
function BillingSection() {
  const t = useT();
  const toast = useToast();
  const [plans, setPlans] = useState<api.BillingPlanDTO[]>([]);
  const [ent, setEnt] = useState<api.EntitlementDTO | null>(null);
  const [balance, setBalance] = useState<api.AcBalanceDTO | null>(null);
  const [usage, setUsage] = useState<api.UsageRowDTO[]>([]);
  const [usageCursor, setUsageCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [yearly, setYearly] = useState(false);

  const loadBalance = useCallback(() => {
    void api.getBillingBalance().then((r) => setBalance(r.balance)).catch(() => setBalance(null));
    void api.getBillingUsage({ limit: 20 }).then((r) => {
      setUsage(r.usage); setUsageCursor(r.next_cursor);
    }).catch(() => { setUsage([]); setUsageCursor(null); });
  }, []);
  const load = useCallback(() => {
    void api.getBillingPlans().then((r) => setPlans(r.plans)).catch(() => setPlans([]));
    void api.getBillingEntitlement().then((r) => setEnt(r.entitlement)).catch(() => setEnt(null));
    loadBalance();
  }, [loadBalance]);
  useEffect(() => {
    load();
    /* C2: PayPal returns to /settings?section=billing&checkout=return —
       refresh balances immediately so a bought pack is visible. */
    const handled = consumeCheckoutParam(window.location.search);
    const checkout = handled.action;
    if (checkout) {
      const paypalToken = new URLSearchParams(window.location.search).get('token') ?? '';
      const clean = new URLSearchParams(handled.url.startsWith('?') ? handled.url.slice(1) : handled.url);
      clean.delete('token'); // PayPal's return token is single-use; strip it.
      const qs = clean.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
      let tries = 0;
      let timer = 0;
      const startRefresh = () => {
        timer = window.setInterval(() => {
          tries += 1;
          load();
          if (tries >= 6) window.clearInterval(timer);
        }, 1500);
      };
      if (checkout === 'return' && paypalToken) {
        /* D2: approval alone does not move money. Capture the order first;
           the webhook then credits AC and the retry loop picks it up. */
        void api.captureBillingOrder({ provider_order_id: paypalToken })
          .then(startRefresh)
          .catch(() => { toast(t('billing.captureFailed'), 'error'); startRefresh(); });
      } else {
        startRefresh();
      }
      toast(checkout === 'return' ? t('billing.paidRefreshing') : t('billing.checkoutCanceled'), checkout === 'return' ? 'ok' : 'error');
      return () => window.clearInterval(timer);
    }
    return undefined;
  }, [load, t, toast]);

  function subscribe(planId: string) {
    setBusy(planId);
    void api.createBillingCheckout(planId).then((r) => {
      window.location.href = r.approve_url;
    }).catch(() => {
      toast(t('billing.loadFailed'), 'error');
      setBusy('');
    });
  }

  function meter(label: string, used: number, total: number, display: string) {
    const ratio = total > 0 ? Math.min(1, used / total) : 0;
    const cls = ratio >= 0.95 ? bill.meterFillOver : ratio >= 0.8 ? bill.meterFillWarn : bill.meterFill;
    return (
      <div className={bill.meterRow}>
        <span className={bill.meterLabel}>{label}</span>
        <div className={bill.meterTrack}><div className={cls} style={{ width: `${ratio * 100}%` }} /></div>
        <span className={bill.meterLabel}>{display}</span>
      </div>
    );
  }

  const tagKey: Record<string, string> = { pro: 'billing.proTag', max: 'billing.maxTag', business: 'billing.businessTag' };

  return (
    <div className={bill.wrap}>
      <p className={bill.lead}>{t('billing.lead')}</p>
      <div className={bill.statusCard}>
        <div className={bill.statusHead}>
          <span className={bill.statusPlan}>{ent ? ent.plan : t('billing.noPlan')}</span>
          <span className={`${bill.chip} ${ent?.status === 'active' ? bill.chipActive : ''}`}>
            {ent?.status ?? 'pay as you go'}
          </span>
        </div>
        {ent ? (
          meter('BT', ent.used_bt_bytes, ent.bt_allowance_bytes,
            t('billing.usedOf').replace('{used}', `${(ent.used_bt_bytes / 1_000_000_000).toFixed(1)} GB`)
              .replace('{total}', `${Math.round(ent.bt_allowance_bytes / 1_000_000_000)} GB`))
        ) : (
          <div className={bill.rates}>
            <span className={bill.meterLabel}>{t('billing.usageRates')}</span>
            <span>{t('billing.standard')}: $1/GB · $3/1,000 AC</span>
            <span>{t('billing.subscriber')}: $0.50/GB · $2/1,000 AC</span>
          </div>
        )}
        {balance ? (
          <div className={bill.balanceGrid}>
            <div className={bill.balanceMain}>
              <span className={bill.meterLabel}>{t('billing.available')}</span>
              <strong className={bill.balanceValue}>{balance.available}</strong>
              <span className={bill.balanceUnit}>{t('billing.acUnit')}</span>
            </div>
            <div className={bill.balanceLine}>
              <span>{t('billing.subRemaining')}</span><span>{balance.subscription_remaining}</span>
            </div>
            <div className={bill.balanceLine}>
              <span>{t('billing.packBalance')}</span><span>{balance.pack_balance}</span>
            </div>
            <div className={bill.balanceLine}>
              <span>{t('billing.usedPeriod')}</span><span>{balance.used_this_period}</span>
            </div>
            {/* 只在「多席档」或「已超额」时显示：个人档 1/1 没有信息量，
                但 6/1 这种超额必须让人看见。 */}
            {balance.seats > 1 || balance.seats_used > balance.seats ? (
              <div
                className={bill.balanceLine}
                title={t('billing.seatsNote')}
                style={balance.seats_used > balance.seats ? { color: '#c0392b' } : undefined}
              >
                <span>{t('billing.seatsLabel')}</span>
                <span>
                  {balance.seats_used} / {balance.seats}
                  {balance.seats_used > balance.seats ? ` · ${t('billing.seatsOver')}` : ''}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
        {balance?.source === 'subscription' && balance.period_end ? <p className={bill.note}>{t('billing.renews')}: {String(balance.period_end).slice(0, 10)}</p> : null}
      </div>

      <div className={bill.usageBlock}>
        <h2 className={styles.settingCaption}>{t('billing.usageLedger')}</h2>
        {usage.length === 0 ? (
          <p className={bill.note}>{t('billing.usageEmpty')}</p>
        ) : (
          <div className={bill.usageList}>
            {usage.map((row) => (
              <div className={bill.usageRow} key={row.id}>
                <span className={bill.usageWhen}>{String(row.created_at).slice(0, 16).replace('T', ' ')}</span>
                <span className={bill.usageKind}>{row.kind.toUpperCase()}</span>
                <span className={bill.usageModel}>{row.model ?? '—'}</span>
                <span className={bill.usageAmount}>{row.kind === 'ac' ? '+' : ''}{row.amount}</span>
              </div>
            ))}
          </div>
        )}
        {usageCursor ? (
          <button type="button" className={bill.periodOpt} onClick={() => {
            void api.getBillingUsage({ limit: 20, cursor: usageCursor }).then((r) => {
              setUsage((prev) => [...prev, ...r.usage]); setUsageCursor(r.next_cursor);
            }).catch(() => setUsageCursor(null));
          }}>{t('billing.loadMore')}</button>
        ) : null}
      </div>

      <div className={bill.planHead}>
        <h2 className={styles.settingCaption}>{t('billing.choosePlan')}</h2>
        <button type="button" className={bill.periodToggle} onClick={() => setYearly(!yearly)} aria-pressed={yearly}>
          <span className={`${bill.periodOpt} ${!yearly ? bill.periodOn : ''}`}>{t('billing.monthly')}</span>
          <span className={`${bill.periodOpt} ${yearly ? bill.periodOn : ''}`}>{t('billing.yearly')}</span>
          {yearly ? <span className={bill.saveBadge}>{t('billing.saveTwoMonths')}</span> : null}
        </button>
      </div>
      <div className={bill.plans}>
        {plans.filter((p) => p.id !== 'free').map((p) => {
          const recommended = p.id === 'max';
          const months = yearly ? 10 : 1;
          return (
            <div className={`${bill.planCard} ${recommended ? bill.planCardFeatured : ''}`} key={p.id}>
              <div className={bill.planTop}>
                <span className={bill.planName}>{p.id}</span>
                {recommended ? <span className={bill.recommended}>{t('billing.recommended')}</span> : null}
              </div>
              <div className={bill.planPrice}>
                ${((p.price_usd_cents * months) / 100).toFixed(2)}
                <small> {yearly ? `/ ${t('billing.yearly')}` : t('billing.perMonth')}</small>
              </div>
              <p className={bill.planTag}>{t(tagKey[p.id] ?? '')}</p>
              <ul className={bill.features}>
                <li>{t('billing.btMonth').replace('{n}', String(p.bt_gb))}</li>
                <li>{t('billing.acMonth').replace('{n}', String(p.ac))}</li>
                <li>{t('billing.seats').replace('{n}', String(p.seats))}</li>
                <li>{t('billing.discountRate')}</li>
                {p.id === 'business' ? <li>{t('billing.teamPool')}</li> : null}
              </ul>
              <button type="button" className={`${bill.planCta} ${recommended ? bill.planCtaFeatured : ''}`} disabled={busy === p.id} onClick={() => subscribe(p.id)}>
                {busy === p.id ? '…' : t('billing.subscribe')}
              </button>
            </div>
          );
        })}
      </div>
      <p className={bill.note}>{t('billing.noCard')}</p>
    </div>
  );
}

/* MCP_CONFIG_UI_PLAN U-1/U-3 — Settings › MCP onboarding card. */
/* G2 integrations management (founder 2026-11-24): download / config / link test. */
function IntegrationsSection() {
  const t = useT();
  const toast = useToast();
  const [status, setStatus] = useState<api.IntegrationStatusResponse | null>(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => {
    void api.listIntegrationStatus().then(setStatus).catch(() => setStatus(null));
  }, []);
  useEffect(() => { load(); }, [load]);

  const download = async (file: string, asName: string) => {
    try {
      const r = await api.downloadIntegrationFile(file);
      const bin = atob(r.content_base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([arr], { type: 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = asName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast(t('integrations.downloadFailed'), 'error');
    }
  };

  const test = async (client: string) => {
    setBusy(client);
    try {
      const r = await api.testIntegration(client);
      toast(t('integrations.testOk', { n: r.result.imported }), 'ok');
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('integrations.testFailed'), 'error');
    } finally {
      setBusy('');
    }
  };

  const lamp = (client: string) => {
    const c = status?.clients.find((x) => x.client === client);
    if (!c?.connected) return t('integrations.off');
    return c.last_activity ? t('integrations.on', { time: c.last_activity.slice(5, 16).replace('T', ' ') }) : t('integrations.onNoTime');
  };

  const cards: { client: string; title: string; files: { file: string; as: string }[]; cmd: string }[] = [
    {
      client: 'opencode', title: 'opencode',
      files: [{ file: 'opencode-plugin.js', as: 'gsc-push.js' }, { file: 'gsc-push.mjs', as: 'gsc-push.mjs' }],
      cmd: 'mkdir -p ~/.config/opencode/plugins && cp gsc-push.js gsc-push.mjs ~/.config/opencode/plugins/',
    },
    {
      client: 'codex', title: 'codex',
      files: [{ file: 'codex-dispatcher.mjs', as: 'notify-dispatcher.mjs' }, { file: 'codex-readme.md', as: 'codex-README.md' }],
      cmd: 'notify = [ "node", "D:////////github projects////////GSC////////integrations////////codex////////notify-dispatcher.mjs" ]',
    },
    {
      client: 'workbuddy', title: 'WorkBuddy',
      files: [{ file: 'workbuddy-skill.md', as: 'SKILL.md' }],
      cmd: 'mkdir -p ~/.workbuddy/skills/gsc-push && cp SKILL.md ~/.workbuddy/skills/gsc-push/',
    },
    {
      client: 'manual', title: t('integrations.manual'),
      files: [{ file: 'gsc-push.mjs', as: 'gsc-push.mjs' }],
      cmd: 'node gsc-push.mjs --client manual --project X --session Y --file notes.md',
    },
  ];

  return (
    <section className={conn.section}>
      <div className={conn.sectionHead}>
        <span className={conn.sectionTitle}>{t('integrations.title')}</span>
      </div>
      <p className={conn.sectionLead}>{t('integrations.configHint')}</p>
      {cards.map((c) => {
        const on = Boolean(status?.clients.find((x) => x.client === c.client)?.connected);
        return (
          <div className={conn.intRow} key={c.client}>
            <span className={conn.intName}>{c.title}</span>
            <span className={`${conn.intLamp} ${on ? conn.intLampOn : ''}`}>{lamp(c.client)}</span>
            {c.files.map((f) => (
              <button key={f.file} type="button" className={conn.ghost} onClick={() => void download(f.file, f.as)}>
                {t('integrations.download')} {f.as}
              </button>
            ))}
            <button
              type="button"
              className={conn.ghost}
              onClick={() => { void navigator.clipboard?.writeText(c.cmd).then(() => toast(t('integrations.copied'), 'ok')); }}
            >
              {t('integrations.copyCmd')}
            </button>
            <button
              type="button"
              className={conn.primary}
              disabled={busy === c.client}
              onClick={() => void test(c.client)}
            >
              {t('integrations.test')}
            </button>
          </div>
        );
      })}
    </section>
  );
}

/* CONNECTIONS_VISUAL_PLAN — MCP onboarding as a console: labeled fields,
   client tabs, code block with floating copy; tool surface in its own card. */
function McpConfigCard({ meta }: { meta: api.McpMetaResponse | null }) {
  const t = useT();
  const toast = useToast();
  const [target, setTarget] = useState<McpClientTarget>('claude-code');
  const [token, setToken] = useState('');
  const [root, setRoot] = useState('');
  const [copied, setCopied] = useState(false);
  const snippet = mcpSnippet(target, {
    // dev splits frontend/API origins — prefer the API base the server reports
    url: meta?.env.find((e) => e.name === 'GSC_API_URL')?.example
      ?? (typeof window === 'undefined' ? 'http://127.0.0.1:8788' : window.location.origin),
    token,
    root: root.trim() || undefined,
  });
  return (
    <section className={conn.section}>
      <div className={conn.sectionHead}>
        <span className={conn.sectionTitle}>{t('mcp.cardTitle')}</span>
        {meta ? <span className={conn.sectionCount}>{meta.server.name} v{meta.server.version}</span> : null}
      </div>
      <p className={conn.sectionLead}>{t('mcp.intro')}</p>
      {meta ? (
        <div className={conn.command}>{t('mcp.command')}: <code>{meta.command}</code></div>
      ) : (
        <div className={conn.empty}>{t('mcp.loadFailed')}</div>
      )}
      <div className={conn.fields}>
        <div className={conn.field}>
          <span className={conn.fieldLabel}>{t('mcp.repoRoot')}</span>
          <input className={conn.input} placeholder="<GSC_ROOT>" value={root} onChange={(e) => setRoot(e.target.value)} />
        </div>
        <div className={conn.field}>
          <span className={conn.fieldLabel}>{t('mcp.tokenHint')}</span>
          <input className={conn.input} placeholder="<GSC_API_TOKEN>" value={token} onChange={(e) => setToken(e.target.value)} />
        </div>
      </div>
      <div className={conn.tabs} role="tablist">
        {MCP_CLIENT_TARGETS.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={target === c}
            className={`${conn.tab} ${target === c ? conn.tabOn : ''}`}
            onClick={() => setTarget(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className={conn.freshRow}>
        {t('mcp.snippetFile')}: <code>{MCP_SNIPPET_FILE[target]}</code>
        <span className={`${conn.chip} ${conn.chipOutline}`}>{t('mcp.needRw')}</span>
      </div>
      <div className={conn.codeWrap}>
        <pre className={conn.code}><code>{snippet}</code></pre>
        <button
          type="button"
          className={`${conn.copy} ${copied ? conn.copyDone : ''}`}
          onClick={() => {
            void navigator.clipboard.writeText(snippet).then(() => {
              setCopied(true);
              toast(t('mcp.copied'));
              setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? t('mcp.copied') : t('mcp.copy')}
        </button>
      </div>
    </section>
  );
}

function ToolsCard({ meta }: { meta: api.McpMetaResponse | null }) {
  const t = useT();
  return (
    <section className={conn.section}>
      <div className={conn.sectionHead}>
        <span className={conn.sectionTitle}>{t('mcp.tools')}</span>
        {meta ? <span className={conn.sectionCount}>{meta.tools.length}</span> : null}
      </div>
      {meta ? (
        <div className={conn.tools}>
          {meta.tools.map((tool) => (
            <div className={conn.toolRow} key={tool.name}>
              <code className={conn.chipMono}>{tool.name}</code>
              <span className={`${conn.chip} ${tool.annotations?.readOnlyHint ? conn.chipOutline : conn.chipSolid}`}>
                {tool.annotations?.readOnlyHint ? t('mcp.readOnly') : t('mcp.write')}
              </span>
              <span className={conn.toolDesc} title={tool.description}>{tool.description}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className={conn.empty}>{t('mcp.loadFailed')}</div>
      )}
    </section>
  );
}

function ConnectionsView() {
  const t = useT();
  const [meta, setMeta] = useState<api.McpMetaResponse | null>(null);
  useEffect(() => {
    void api.getMcpMeta().then(setMeta).catch(() => setMeta(null));
  }, []);
  return (
    <>
      <h1 className={styles.pageTitle}>{t('settings.connections')}</h1>
      <p className={conn.lead}>{t('conn.lead')}</p>
      <div className={conn.wrap}>
        <div className={conn.col}>
          <TokenSection />
          <McpConfigCard meta={meta} />
        </div>
        <ToolsCard meta={meta} />
      </div>
      <IntegrationsSection />
    </>
  );
}

const SETTINGS_NAV: { id: SettingsSection; labelKey: string }[] = [
  { id: 'general', labelKey: 'settings.general' },
  { id: 'account', labelKey: 'settings.account' },
  { id: 'billing', labelKey: 'settings.billing' },
  { id: 'data', labelKey: 'settings.data' },
  { id: 'connections', labelKey: 'settings.connections' },
  { id: 'model', labelKey: 'settings.model' },
  { id: 'tags', labelKey: 'settings.tags' },
  { id: 'news', labelKey: 'settings.news' },
  { id: 'privacy', labelKey: 'settings.privacy' },
];

/* T203 trash panel (Settings → 数据) */
function TrashPanel() {
  const t = useT();
  const toast = useToast();
  const [items, setItems] = useState<ItemDTO[]>([]);
  const load = useCallback(() => {
    void api.listTrash().then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className={styles.settingBlock}>
      <div className={styles.settingCaption}>{t('trash.title')}</div>
      {items.length === 0 ? (
        <div className={styles.hint}>{t('trash.empty')}</div>
      ) : items.map((item) => (
        <div key={item.id} className={styles.refRow}>
          <span className={styles.refKind}>{ITEM_LABELS[item.type]}</span>
          <span className={styles.kvValue}>{item.title}</span>
          <button type="button" className={styles.secondaryButton} onClick={() => {
            void api.restoreItem(item.id).then(() => { toast(t('trash.restored')); load(); });
          }}>{t('trash.restore')}</button>
          <button type="button" className={styles.dangerButton} onClick={() => {
            if (window.confirm(t('trash.purgeConfirm'))) {
              void api.purgeItem(item.id).then(() => { toast(t('trash.purged')); load(); });
            }
          }}>{t('trash.purge')}</button>
        </div>
      ))}
    </div>
  );
}

export function SettingsPage({
  prefs,
  onChange,
  itemCount,
  contextCount,
  onExportJson,
  onExportMarkdown,
  onExportAgent,
  onManageData,
  onReplayOnboarding,
  onClearAll,
  tagDefinitions,
  onCreateTagDefinition,
  profileBlock,
  llmConfig,
  onSaveLlm,
  onCheckLlm,
}: {
  prefs: UiPrefs;
  onChange: (next: UiPrefs) => void;
  itemCount: number;
  contextCount: number;
  onExportJson: () => void;
  onExportMarkdown: () => void;
  onExportAgent: () => void;
  onManageData: () => void;
  onReplayOnboarding?: () => void;
  onClearAll?: () => Promise<void>;
  tagDefinitions: TagDefinitionDTO[];
  onCreateTagDefinition: (name: string, description: string, groupIds?: string[]) => Promise<void>;
  profileBlock?: ReactNode;
  llmConfig?: LlmPublicConfig | null;
  onSaveLlm: (patch: { provider?: string; base_url?: string; model?: string; api_key?: string }) => Promise<void>;
  onCheckLlm: () => Promise<{ model: string; ms: number; reply: string }>;
}) {
  const { lang, setLang, t } = useI18n();
  const toast = useToast();
  const [section, setSection] = useState<SettingsSection>(() => {
    /* deep link: /settings?section=connections */
    const raw = new URLSearchParams(window.location.search).get('section');
    const allowed: SettingsSection[] = ['general', 'account', 'billing', 'data', 'connections', 'model', 'tags', 'news', 'privacy'];
    return raw && (allowed as string[]).includes(raw) ? (raw as SettingsSection) : 'general';
  });
  const [newTagName, setNewTagName] = useState('');
  const [newTagDesc, setNewTagDesc] = useState('');
  /* META_TAG_V1: multi-parent group selection for new tags. */
  const [newTagGroups, setNewTagGroups] = useState<string[]>([]);
  const [metaGroups, setMetaGroups] = useState<{ id: string; key: string; name: string }[]>([]);
  useEffect(() => {
    api.listMetaGroups()
      .then((r) => setMetaGroups(r.groups.map((g) => ({ id: g.id, key: g.key, name: g.name }))))
      .catch(() => undefined);
  }, []);
  const saveTimer = useRef<number | undefined>(undefined);

  /* debounced "已保存" toast — every prefs change saves instantly already (P2) */
  function changePrefs(next: UiPrefs) {
    onChange(next);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => toast(t('common.savedToast')), 600);
  }

  return (
    <div className={styles.settingsLayout}>
      <nav className={styles.settingsNav}>
        {SETTINGS_NAV.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`${styles.settingsNavItem} ${section === s.id ? styles.on : ''}`}
            onClick={() => setSection(s.id)}
          >
            {t(s.labelKey)}
          </button>
        ))}
      </nav>
      <div className={styles.settingsContent}>
        {section === 'general' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.general')}</h1>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.workspaceName')}</div>
              <input
                className={styles.settingInput}
                value={prefs.workspaceName}
                onChange={(e) => changePrefs({ ...prefs, workspaceName: e.target.value })}
              />
            </div>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.language')}</div>
              <select className={styles.settingInput} value={lang} onChange={(e) => setLang(e.target.value === 'en' ? 'en' : 'zh')}>
                <option value="zh">中文</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.interface')}</div>
              <div className={styles.settingRow}>
                <div className={styles.settingLabel}>{t('settings.theme')}</div>
                <div className={styles.qualityRow}>
                  {THEMES.map((t: ThemeMode) => (
                    <button
                      key={t}
                      type="button"
                      className={`${styles.qualityPill} ${prefs.theme === t ? styles.on : ''}`}
                      onClick={() => changePrefs({ ...prefs, theme: t })}
                    >
                      {t === 'dark' ? 'Dark' : 'Light'}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.settingRow}>
                <div className={styles.settingLabel}>{t('settings.density')}</div>
                <div className={styles.qualityRow}>
                  {DENSITIES.map((d: DensityMode) => (
                    <button
                      key={d}
                      type="button"
                      className={`${styles.qualityPill} ${prefs.density === d ? styles.on : ''}`}
                      onClick={() => changePrefs({ ...prefs, density: d })}
                    >
                      {t(d === 'compact' ? 'settings.densityCompact' : 'settings.densityComfortable')}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.settingRow}>
                <div className={styles.settingLabel}>{t('settings.animQuality')}</div>
                <div className={styles.qualityRow}>
                  {ANIMATION_QUALITIES.map((q: AnimationQuality) => (
                    <button
                      key={q}
                      type="button"
                      className={`${styles.qualityPill} ${prefs.quality === q ? styles.on : ''}`}
                      onClick={() => changePrefs({ ...prefs, quality: q })}
                    >
                      {QUALITY_LABELS[q]}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.settingRow}>
                <div className={styles.settingLabel}>{t('settings.pageTransition')}</div>
                <div className={styles.qualityRow}>
                  {([true, false] as const).map((on) => (
                    <button
                      key={String(on)}
                      type="button"
                      className={`${styles.qualityPill} ${prefs.pageTransition === on ? styles.on : ''}`}
                      onClick={() => changePrefs({ ...prefs, pageTransition: on })}
                    >
                      {on ? t('common.on') : t('common.off')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.data2')}</div>
              <button type="button" className={styles.secondaryButton} onClick={onManageData}>{t('settings.manageData')}</button>
              {onReplayOnboarding ? (
                <button type="button" className={styles.secondaryButton} style={{ marginLeft: 8 }} onClick={onReplayOnboarding}>{t('ob.replay')}</button>
              ) : null}
              {onClearAll ? (
                <button
                  type="button"
                  className={styles.dangerButton}
                  style={{ marginLeft: 8 }}
                  onClick={() => {
                    if (window.confirm(t('ob.clearConfirm'))) void onClearAll();
                  }}
                >
                  {t('ob.clearAll')}
                </button>
              ) : null}
            </div>
          </>
        ) : section === 'account' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.account')}</h1>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.workspace')}</div>
              <div className={styles.settingValue}>{prefs.workspaceName}</div>
            </div>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.provider')}</div>
              <div className={styles.settingValue}>{t('settings.providerLine', { provider: prefs.provider, model: prefs.defaultModel })}</div>
            </div>
          </>
        ) : section === 'billing' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.billing')}</h1>
            <BillingSection />
          </>
        ) : section === 'data' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.data')}</h1>
            <div className={styles.countLine}>items: {itemCount} · contexts: {contextCount}</div>
            <div className={styles.exportGrid}>
              <div className={styles.exportCard}>
                <strong>{t('settings.exportFull')}</strong>
                <span className={styles.exportName}>gsc-export.json</span>
                <button type="button" className={styles.downloadButton} onClick={onExportJson}>{t('common.download')}</button>
              </div>
              <div className={styles.exportCard}>
                <strong>{t('settings.exportMd')}</strong>
                <span className={styles.exportName}>gsc-bundle.md</span>
                <button type="button" className={styles.downloadButton} onClick={onExportMarkdown}>{t('common.download')}</button>
              </div>
              <div className={styles.exportCard}>
                <strong>{t('settings.exportAgent')}</strong>
                <span className={styles.exportName}>GSC-CONTEXT.md</span>
                <button type="button" className={styles.downloadButton} onClick={onExportAgent}>{t('common.download')}</button>
              </div>
            </div>
            <TrashPanel />
          </>
        ) : section === 'connections' ? (
          <ConnectionsView />
        ) : section === 'model' ? (
          <ModelSection llmConfig={llmConfig} onSave={onSaveLlm} onCheck={onCheckLlm} />
        ) : section === 'tags' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.tags')}</h1>
            {tagDefinitions.map((d) => (
              <div className={styles.settingBlock} key={d.id}>
                <div className={styles.settingCaption}>{d.name.toUpperCase()}</div>
                <div className={styles.settingValue}>{d.description || t('settings.noDesc')}</div>
              </div>
            ))}
            {profileBlock ? (
              <div className={styles.settingBlock}>
                <div className={styles.settingCaption}>USER PROFILE</div>
                <div className={styles.settingValue}>{t('settings.userProfile')}</div>
                {profileBlock}
              </div>
            ) : null}
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.newDimension')}</div>
              <div className={styles.tagForm}>
                <input
                  className={styles.search}
                  placeholder={t('settings.dimName')}
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                />
                <input
                  className={styles.search}
                  placeholder={t('settings.dimDesc')}
                  value={newTagDesc}
                  onChange={(e) => setNewTagDesc(e.target.value)}
                />
                {metaGroups.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {metaGroups.map((g) => {
                      const on = newTagGroups.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className={on ? styles.primaryButton : styles.search}
                          style={{ fontSize: 11, padding: '3px 10px', cursor: 'pointer' }}
                          onClick={() => setNewTagGroups((prev) => (on ? prev.filter((x) => x !== g.id) : [...prev, g.id]))}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  className={styles.primaryButton}
                  disabled={!newTagName.trim()}
                  onClick={() => {
                    const name = newTagName.trim();
                    if (!name) return;
                    setNewTagName('');
                    setNewTagDesc('');
                    const groups = newTagGroups;
                    setNewTagGroups([]);
                    void onCreateTagDefinition(name, newTagDesc.trim(), groups);
                  }}
                >
                  {t('settings.addDimension')}
                </button>
              </div>
            </div>
          </>
        ) : section === 'news' ? (
          <>
            <h1 className={styles.pageTitle}>{t('settings.news')}</h1>
            <NewsAdmin />
          </>
        ) : (
          <>
            <h1 className={styles.pageTitle}>{t('settings.privacy')}</h1>
            <div className={styles.settingBlock}>
              <div className={styles.settingCaption}>{t('settings.storage')}</div>
              <div className={styles.settingValue}>{t('settings.storageValue')}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Settings → Model. "Different providers require different things": the picked
 * provider drives its own endpoint, model presets, per-provider key slot, key
 * format hint and auth note. Base URL is editable for every provider so regional
 * or proxy endpoints work; each provider keeps its own API key.
 */
function ModelSection({
  llmConfig,
  onSave,
  onCheck,
}: {
  llmConfig?: LlmPublicConfig | null;
  onSave: (patch: { provider?: string; base_url?: string; model?: string; api_key?: string }) => Promise<void>;
  onCheck: () => Promise<{ model: string; ms: number; reply: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [provider, setProvider] = useState<ProviderId>(() =>
    isProviderId(llmConfig?.provider) ? (llmConfig!.provider as ProviderId) : detectProvider(llmConfig?.base_url ?? ''),
  );
  const profile = providerProfile(provider);
  const [baseUrl, setBaseUrl] = useState(llmConfig?.base_url ?? '');
  const [model, setModel] = useState(llmConfig?.model ?? '');
  const [apiKey, setApiKey] = useState('');
  const [keyOpen, setKeyOpen] = useState(false);
  const [keySet, setKeySet] = useState(Boolean(llmConfig?.key_set));
  const [keyHint, setKeyHint] = useState(llmConfig?.key_hint ?? '');
  const [checking, setChecking] = useState(false);
  const [checkLine, setCheckLine] = useState('');
  const [usage, setUsage] = useState<{ prompt_tokens: number; completion_tokens: number; estimated_usd: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const saveTimer = useRef<number | undefined>(undefined);

  /* LLM cost accounting: factual tokens + labelled estimate */
  useEffect(() => {
    api.getLlmUsage().then((r) => setUsage(r.usage)).catch(() => {});
  }, []);

  /* llmConfig refreshes after every save — keep per-provider key status in sync */
  useEffect(() => {
    if (!llmConfig) return;
    setKeySet(llmConfig.key_set);
    setKeyHint(llmConfig.key_hint);
  }, [llmConfig]);

  /* debounced auto-save — no Save button (P2 INTERACTION_UX_PLAN) */
  function queueSave(patch: { provider?: string; base_url?: string; model?: string; api_key?: string }) {
    setDirty(true);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      try {
        await onSave(patch);
        setDirty(false);
        toast(t('common.savedToast'));
      } catch (e) {
        setDirty(false);
        toast(e instanceof Error ? e.message : t('model.saveFailed'), 'error');
      }
    }, 700);
  }

  function pickProvider(p: ProviderProfile) {
    setProvider(p.id);
    setKeyOpen(false);
    // The new provider has its own key slot; status refreshes from the save response.
    setKeySet(false);
    setKeyHint('');
    const nextBase = p.id === 'custom' ? '' : p.defaultBase;
    setBaseUrl(nextBase);
    const firstModel = p.models[0] ?? '';
    setModel(firstModel);
    queueSave({ provider: p.id, base_url: nextBase || undefined, model: firstModel || undefined });
  }

  async function check() {
    setChecking(true);
    setCheckLine('');
    try {
      const r = await onCheck();
      setCheckLine(t('model.checkOk', { model: r.model, ms: r.ms, reply: r.reply }));
    } catch (e) {
      setCheckLine(e instanceof Error ? `✗ ${e.message}` : t('model.checkFail'));
    } finally {
      setChecking(false);
      api.getLlmUsage().then((u) => setUsage(u.usage)).catch(() => {});
    }
  }

  return (
    <>
      <h1 className={styles.pageTitle}>{t('settings.model')}</h1>

      <div className={styles.settingBlock}>
        <div className={styles.settingCaption}>{t('model.providerPick')}</div>
        <div className={styles.providerRow}>
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`${styles.providerCard} ${provider === p.id ? styles.on : ''}`}
              onClick={() => pickProvider(p)}
            >
              {p.brand ? <BrandLogo kind={p.brand} size={22} /> : <span className={styles.providerGlyph}>⚙</span>}
              <span className={styles.providerName}>{t(p.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.settingBlock}>
        <div className={styles.settingCaption}>{t('model.baseUrl')}</div>
        <div className={styles.keyRow}>
          <input
            className={styles.settingInput}
            value={baseUrl}
            placeholder={profile.defaultBase || t('model.customBaseHint')}
            onChange={(e) => { setBaseUrl(e.target.value); queueSave({ base_url: e.target.value }); }}
          />
          {profile.defaultBase && baseUrl !== profile.defaultBase ? (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => { setBaseUrl(profile.defaultBase); queueSave({ base_url: profile.defaultBase }); }}
            >
              {t('model.resetBase')}
            </button>
          ) : null}
        </div>
      </div>

      <div className={styles.settingBlock}>
        <div className={styles.settingCaption}>{t('model.model')}</div>
        <input
          className={styles.settingInput}
          value={model}
          placeholder={profile.models[0] ?? ''}
          onChange={(e) => { setModel(e.target.value); queueSave({ model: e.target.value }); }}
        />
        {profile.models.length > 0 ? (
          <div className={styles.modelChipRow}>
            {profile.models.map((m) => (
              <button
                key={m}
                type="button"
                className={`${styles.modelChip} ${model === m ? styles.on : ''}`}
                onClick={() => { setModel(m); queueSave({ model: m }); }}
              >
                {m}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className={styles.settingBlock}>
        <div className={styles.settingCaption}>{t('model.apiKey')}</div>
        {keySet && !keyOpen ? (
          <div className={styles.keyRow}>
            <span className={styles.keyBadge}>🔑 {llmConfig?.key_verified
              ? t('model.keyVerified', { hint: keyHint })
              : t('model.keySetShort', { hint: keyHint })}</span>
            <button type="button" className={styles.secondaryButton} onClick={() => setKeyOpen(true)}>{t('model.changeKey')}</button>
          </div>
        ) : (
          <input
            className={styles.settingInput}
            type="password"
            value={apiKey}
            placeholder={keySet ? t('model.keySet', { hint: keyHint }) : t('model.keyPlaceholder')}
            onChange={(e) => setApiKey(e.target.value)}
            onBlur={() => {
              if (apiKey.trim()) {
                queueSave({ api_key: apiKey.trim() });
                setApiKey('');
                setKeyOpen(false);
              }
            }}
            autoComplete="off"
          />
        )}
        {/* 这份 key 是谁的：platform 时用户无需配置即可用 AI */}
        {llmConfig?.key_source === 'platform' ? (
          <div className={styles.settingCaption} style={{ marginTop: 6, opacity: 0.75 }}>{t('model.keySourcePlatform')}</div>
        ) : llmConfig?.key_source === 'user' ? (
          <div className={styles.settingCaption} style={{ marginTop: 6, opacity: 0.75 }}>{t('model.keySourceUser')}</div>
        ) : llmConfig?.key_source === 'none' ? (
          <div className={styles.settingCaption} style={{ marginTop: 6, color: '#c0392b' }}>{t('model.keySourceNone')}</div>
        ) : null}
        <div className={styles.settingValue}>
          {profile.keyExample ? t('model.keyFormat', { fmt: profile.keyExample }) : null}
          {profile.consoleUrl ? (
            <>
              {profile.keyExample ? ' · ' : ''}
              <a className={styles.plainLink} href={profile.consoleUrl} target="_blank" rel="noreferrer">{t('model.getKey')}</a>
            </>
          ) : null}
        </div>
      </div>

      {profile.noteKey ? <div className={styles.settingValue}>{t(profile.noteKey)}</div> : null}

      <div className={styles.settingRow}>
        <button type="button" className={styles.secondaryButton} disabled={checking} onClick={() => void check()}>
          {checking ? t('model.testing') : t('model.test')}
        </button>
        {dirty ? <span className={styles.settingValue}>…</span> : null}
      </div>
      {checkLine ? (
        <div className={`${styles.checkLine} ${checkLine.startsWith('✓') ? styles.checkOk : styles.checkFail}`}>{checkLine}</div>
      ) : null}
      {usage && usage.prompt_tokens + usage.completion_tokens > 0 ? (
        <div className={styles.settingValue}>
          {t('model.usage', { p: String(usage.prompt_tokens), c: String(usage.completion_tokens), usd: usage.estimated_usd.toFixed(4) })}
        </div>
      ) : null}
    </>
  );
}

/* ── User page: account card + preferences + User Profile (左下角 user 入口) ── */

export function UserView({
  prefs,
  onChange,
  llmConfig,
  profileBlock,
  itemCount,
  contextCount,
  onOpenSettings,
  account,
  onExportBackup,
  onDeleteAccount,
}: {
  prefs: UiPrefs;
  onChange: (next: UiPrefs) => void;
  llmConfig?: LlmPublicConfig | null;
  profileBlock?: ReactNode;
  itemCount: number;
  contextCount: number;
  onOpenSettings: () => void;
  account?: { id: string; name: string; created_at: string } | null;
  onExportBackup?: () => void;
  onDeleteAccount?: () => Promise<void>;
}) {
  const t = useT();
  const toast = useToast();
  const { lang, setLang } = useI18n();
  const initial = ((account?.name ?? prefs.workspaceName).trim()[0] ?? 'G').toUpperCase();

  return (
    <div className={styles.page}>
      <div className={styles.userHero}>
        <span className={styles.userHeroAvatar} aria-hidden="true">{initial}</span>
        <div>
          <h1 className={styles.pageTitle}>{prefs.workspaceName}</h1>
        </div>
      </div>

      <div className={styles.section}>
        <SectionLabel title={t('user.account')} />
        {account ? (
          <div className={styles.settingBlock}>
            <div className={styles.settingCaption}>{t('acc.card')}</div>
            <div className={styles.settingValue}>{account.name} · {t('acc.createdAt', { date: account.created_at.slice(0, 10) })} · {t('acc.localAccount')}</div>
            {onDeleteAccount ? (
              <button
                type="button"
                className={styles.dangerButton}
                style={{ marginTop: 10 }}
                onClick={() => {
                  if (!window.confirm(t('acc.deleteConfirm1'))) return;
                  onExportBackup?.();
                  if (window.confirm(t('acc.deleteConfirm2'))) {
                    void onDeleteAccount().then(() => toast(t('acc.deleted')));
                  }
                }}
              >
                {t('acc.deleteAccount')}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className={styles.userCardGrid}>
          <div className={styles.settingBlock}>
            <div className={styles.settingCaption}>{t('user.workspace')}</div>
            <input
              className={styles.settingInput}
              value={prefs.workspaceName}
              onChange={(e) => onChange({ ...prefs, workspaceName: e.target.value })}
            />
          </div>
          <div className={styles.settingBlock}>
            <div className={styles.settingCaption}>{t('settings.provider')}</div>
            <div className={styles.settingValue}>
              {llmConfig?.model
                ? t('user.modelLine', { model: llmConfig.model, base: llmConfig.base_url })
                : t('model.keyMissing')}
            </div>
          </div>
          <div className={styles.settingBlock}>
            <div className={styles.settingCaption}>{t('user.storage')}</div>
            <div className={styles.settingValue}>{t('user.storageValue')}</div>
            <div className={styles.hint} style={{ marginTop: 6 }}>items: {itemCount} · contexts: {contextCount}</div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <SectionLabel title={t('user.preferences')} />
        <div className={styles.settingRow}>
          <div className={styles.settingLabel}>{t('settings.theme')}</div>
          <div className={styles.qualityRow}>
            {THEMES.map((m: ThemeMode) => (
              <button
                key={m}
                type="button"
                className={`${styles.qualityPill} ${prefs.theme === m ? styles.on : ''}`}
                onClick={() => onChange({ ...prefs, theme: m })}
              >
                {m === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.settingRow}>
          <div className={styles.settingLabel}>{t('settings.language')}</div>
          <div className={styles.qualityRow}>
            {(['zh', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                className={`${styles.qualityPill} ${lang === l ? styles.on : ''}`}
                onClick={() => setLang(l)}
              >
                {l === 'zh' ? '中文' : 'English'}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.settingRow}>
          <button type="button" className={styles.secondaryButton} onClick={onOpenSettings}>{t('user.openSettings')}</button>
        </div>
      </div>

      {profileBlock ? (
        <div className={styles.section}>
          <SectionLabel title={t('user.profile')} />
          {profileBlock}
        </div>
      ) : null}
    </div>
  );
}

export const OBJECT_TAB_TYPES = OBJECT_TYPES;
export const RAW_TAB_TYPES = RAW_TYPES;
