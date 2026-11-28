import { useCallback, useEffect, useRef, useState } from 'react';
import {
  listProfileFragments, getSpatialLayout, putSpatialLayout, listEventsFor,
  type ProfileFragment,
} from '../../services/api.ts';
import type { ItemDTO } from '../../lib/items.ts';
import { narrate, type FeedLine } from '../../lib/narrate.ts';
import styles from './profile.module.css';

/**
 * 画像碎片画布 v4 —— G4_ZOOM_DESIGN 四级语义缩放完整落地 + 相机感交互。
 * 四级（设计原文）：L0 远景·肖像（coverage 可视化）→ L1 中景·碎片群（维度聚落）→
 * L2 近景·碎片（读断言，默认）→ L3 特写·证据链（下钻）。
 * 交互（P2/P3/P6）：连续滚轮+光标锚点+离散吸附（地图手感）· 跨级交叉淡入（语义渐变非硬切）·
 * 空间恒常（各级共用分区锚位，下钻不跳变）· 概览+细节（minimap+ZoomDock 常驻）。
 * 视觉：Heptabase RE token（分区淡色面/便签黄/发丝线/ease-snap）。
 */

/* 7 色 fill/solid 成对（RE token）。 */
const KIND_STYLE: Record<string, { fill: string; solid: string; label: string }> = {
  ask: { fill: '#f5e6a8', solid: '#c0a04a', label: '画像' },
  trait: { fill: '#e4edf6', solid: '#5c86b8', label: '偏好' },
  expertise: { fill: '#f6ebe1', solid: '#c08a52', label: '专长' },
  experience: { fill: '#e9f0e4', solid: '#6f9a6a', label: '经历' },
  placeholder: { fill: '#efeee9', solid: '#97948c', label: '待了解' },
};
const KIND_ORDER = ['ask', 'trait', 'expertise', 'experience', 'placeholder'] as const;

/** 分区锚位（空间恒常：L0/L1/L2 共用同一套几何——缩放像移动相机，不是换世界）。 */
const SECTIONS: Record<string, { x: number; y: number; w: number; h: number }> = {
  ask: { x: 2.5, y: 4, w: 36, h: 45 },
  expertise: { x: 41.5, y: 4, w: 56, h: 34 },
  trait: { x: 2.5, y: 52, w: 36, h: 44 },
  experience: { x: 41.5, y: 41, w: 27, h: 55 },
  placeholder: { x: 71, y: 41, w: 26.5, h: 55 },
};

/* ── 缩放模型：连续 zoom + 离散吸附（L0 0.42 / L1 0.66 / L2 1.0）── */
const LEVEL_ZOOM: readonly number[] = [0.42, 0.66, 1];
const ZOOM_MIN = 0.32;
const ZOOM_MAX = 1.3;

type Level = 0 | 1 | 2 | 3;
function levelOf(zoom: number): 0 | 1 | 2 {
  return zoom < 0.54 ? 0 : zoom < 0.87 ? 1 : 2;
}
/** 跨级交叉淡入（语义渐变：卡片→胶囊→肖像形状连续过渡）。 */
function layerOps(zoom: number): { portrait: number; mid: number; cards: number } {
  const portrait = zoom < 0.5 ? 1 : zoom < 0.58 ? (0.58 - zoom) / 0.08 : 0;
  const mid = zoom < 0.5 ? 0 : zoom < 0.58 ? (zoom - 0.5) / 0.08 : zoom < 0.84 ? 1 : zoom < 0.94 ? (0.94 - zoom) / 0.1 : 0;
  const cards = zoom < 0.84 ? 0 : zoom < 0.94 ? (zoom - 0.84) / 0.1 : 1;
  return { portrait, mid, cards };
}
/** L0 肖像形状大小=coverage（strong 大/thin 小/absent 虚线）。 */
function shapeSize(f: ProfileFragment): number {
  if (f.kind === 'placeholder') return 40;
  if (f.confidence === 'confirmed' && f.sources >= 3) return 62;
  if (f.confidence === 'confirmed') return 46;
  return 32;
}

const LEVEL_NAME: Record<Level, string> = { 0: '肖像', 1: '碎片群', 2: '碎片', 3: '证据链' };

export function ProfileCanvas({ items = [], onOpenItem }: { items?: ItemDTO[]; onOpenItem?: (id: string) => void }) {
  const [fragments, setFragments] = useState<ProfileFragment[]>([]);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [loading, setLoading] = useState(true);
  const [dragHint, setDragHint] = useState(false);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const suppressDbl = useRef(false);
  const [flashId, setFlashId] = useState<string | null>(null);

  /* ── 相机：zoom（连续）+ origin（光标锚点）+ snapping（吸附过渡）── */
  const deepLevel = (() => {
    const q = new URLSearchParams(window.location.search).get('level');
    return q === '0' ? 0 : q === '1' ? 1 : q === '3' ? 3 : 2;
  })();
  const [zoom, setZoom] = useState<number>(() => LEVEL_ZOOM[Math.min(deepLevel, 2) as 0 | 1 | 2]);
  const zoomRef = useRef<number>(LEVEL_ZOOM[Math.min(deepLevel, 2) as 0 | 1 | 2]);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const [snapping, setSnapping] = useState(false);
  const [level, setLevel] = useState<Level>(deepLevel as Level);
  const [focusId, setFocusId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('focus'));
  const [narrative, setNarrative] = useState<FeedLine[]>([]);

  const focus = fragments.find((f) => f.id === focusId) ?? null;
  const ops = layerOps(zoom);

  useEffect(() => {
    let alive = true;
    const t0 = Date.now();
    void Promise.all([listProfileFragments(), getSpatialLayout('user_profile_v2')])
      .then(([fr, sp]) => {
        if (!alive) return;
        const saved: Record<string, { x: number; y: number }> = {};
        for (const row of sp.positions ?? []) saved[row.item_id] = { x: row.x, y: row.y };
        setFragments(fr.fragments);
        setPos(saved);
        const remain = Math.max(0, 900 - (Date.now() - t0)); // R8：最短表演 900ms 仅视觉层
        window.setTimeout(() => alive && setLoading(false), remain);
      })
      .catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  /* L3 证据链叙事（R9）。 */
  useEffect(() => {
    if (level !== 3 || !focus || focus.source_ids.length === 0) { setNarrative([]); return; }
    void listEventsFor(focus.source_ids.slice(0, 20), { limit: 12 })
      .then((r) => {
        const rows: FeedLine[] = r.events.map((e) => ({
          at: e.at,
          actor: e.actor,
          kind: 'event' as const,
          verb: e.action,
          target_title: items.find((i) => i.id === e.item_id)?.title ?? '（已删除条目）',
        }));
        setNarrative(rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8));
      })
      .catch(() => setNarrative([]));
  }, [level, focusId]);

  /* 连续滚轮+光标锚点+离散吸附（P6 地图手感）：跟手缩放，停手 180ms 吸附最近级。 */
  useEffect(() => {
    const canvas = boxRef.current;
    if (!canvas) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      if (level === 3) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      setOrigin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
      setSnapping(false);
      const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomRef.current * Math.exp(-e.deltaY * 0.0016)));
      zoomRef.current = next;
      setZoom(next);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const target = LEVEL_ZOOM.reduce((a, b) => (Math.abs(b - zoomRef.current) < Math.abs(a - zoomRef.current) ? b : a));
        zoomRef.current = target;
        setSnapping(true);
        setZoom(target);
        setLevel(levelOf(target));
      }, 180);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => { canvas.removeEventListener('wheel', onWheel); window.clearTimeout(timer); };
  }, [level]);

  /** 相机飞到某级（吸附过渡；可带锚点=空间恒常，下钻不跳变）。 */
  const flyTo = useCallback((l: Level, anchor?: { x: number; y: number }, flash?: string) => {
    if (l === 3 && !focusId && !flash) return;
    const target = LEVEL_ZOOM[Math.min(l, 2) as 0 | 1 | 2];
    zoomRef.current = target;
    setSnapping(true);
    setZoom(target);
    if (anchor) setOrigin(anchor);
    setLevel(l);
    if (l !== 3) setFocusId(null);
    if (flash) {
      setFlashId(flash);
      window.setTimeout(() => setFlashId(null), 900);
    }
  }, [focusId]);

  const openEvidence = useCallback((id: string, anchor?: { x: number; y: number }) => {
    suppressDbl.current = false;
    zoomRef.current = 1;
    setSnapping(true);
    setZoom(1);
    if (anchor) setOrigin(anchor);
    setFocusId(id);
    setLevel(3);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const el = boxRef.current;
    if (!el || !drag.current || level !== 2) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    drag.current.moved = true;
    setPos((p) => ({ ...p, [drag.current!.id]: { x: Math.min(94, Math.max(3, x)), y: Math.min(88, Math.max(4, y)) } }));
  }, [level]);

  const onPointerUp = useCallback(() => {
    if (drag.current?.moved) {
      suppressDbl.current = true;
      window.setTimeout(() => { suppressDbl.current = false; }, 300);
      setDragHint(true); // R5：生成效应微反馈
      void putSpatialLayout(
        'user_profile_v2',
        Object.entries(pos).map(([item_id, xy]) => ({ item_id, x: Math.round(xy.x), y: Math.round(xy.y) })),
        true,
      ).catch(() => undefined);
    }
    drag.current = null;
  }, [pos]);

  /* ── L2 卡（C11；拖拽后升绝对位）── */
  let animIdx = 0;
  function renderCard(f: ProfileFragment) {
    const st = KIND_STYLE[f.kind] ?? KIND_STYLE.trait;
    const p = pos[f.id];
    const idx = animIdx++;
    return (
      <div
        key={f.id}
        className={[
          styles.card,
          f.kind === 'ask' ? styles.sticky : '',
          f.kind === 'placeholder' ? styles.cardGhost : '',
          loading ? styles.enter : '',
          p ? styles.cardFloat : '',
          flashId === f.id ? styles.flash : '',
        ].filter(Boolean).join(' ')}
        style={{
          ...(p ? { left: `${p.x}%`, top: `${p.y}%` } : {}),
          background: f.kind === 'placeholder' ? '#fbfbf9' : st.fill,
          animationDelay: `${Math.min(idx * 80, 800)}ms`,
        }}
        onPointerDown={(e) => {
          drag.current = { id: f.id, moved: false };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onDoubleClick={() => { if (!suppressDbl.current) openEvidence(f.id, pos[f.id]); }}
        title="双击看证据链"
      >
        <div className={styles.cardTitle} style={{ color: f.kind === 'ask' ? '#7a6420' : st.solid }}>{f.dimension}</div>
        <div className={styles.cardBody}>{f.conclusion}</div>
        <div className={styles.cardMeta}>
          {f.confidence === 'confirmed' ? '已确认' : '推断'} · {f.sources > 0 ? `${f.sources} 来源` : '暂无来源'}
        </div>
      </div>
    );
  }

  const zoomPct = Math.round(zoom * 100);

  return (
    <div className={styles.wrap}>
      <div className={styles.headRow}>
        <h1 className={styles.title}>你的画像</h1>
        {/* 面包屑：四级锚点（R6）——点级飞相机 */}
        <nav className={styles.crumb} aria-label="缩放层级">
          {([0, 1, 2, 3] as Level[]).map((l, i) => (
            <span key={l} className={styles.crumbSeg}>
              {i > 0 ? <span className={styles.crumbSep}>/</span> : null}
              <button
                type="button"
                className={level === l ? `${styles.crumbBtn} ${styles.crumbOn}` : styles.crumbBtn}
                disabled={l === 3 && !focusId}
                onClick={() => flyTo(l)}
              >
                {LEVEL_NAME[l]}
              </button>
            </span>
          ))}
        </nav>
        <span className={styles.sub}>
          {loading ? '正在聚合你的画像碎片…' : dragHint ? '你在塑造你的画像——布局已记住' : '滚轮缩放（随处锚定）· 拖拽整理 · 双击碎片看证据链'}
        </span>
      </div>
      <div
        ref={boxRef}
        className={styles.canvas}
        tabIndex={0}
        role="group"
        aria-label="画像碎片画布（滚轮缩放，双击看证据链）"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onDoubleClick={(e) => {
          if (level === 3 || suppressDbl.current) return;
          const r = boxRef.current!.getBoundingClientRect();
          const a = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
          flyTo((Math.min(level + 1, 2) as Level), a); // 背景双击=向内一级（锚点居中）
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            if (level === 3) flyTo(2);
            else flyTo((Math.max(level - 1, 0) as Level));
          } else if (e.key === '+' || e.key === '=') {
            flyTo((Math.min(level + 1, 3) as Level), undefined, focusId ?? undefined);
          } else if (e.key === '-') {
            flyTo((Math.max(level - 1, 0) as Level));
          } else if (e.key >= '0' && e.key <= '3') {
            flyTo(Number(e.key) as Level);
          }
        }}
      >
        {/* 相机层：所有表征共用一套分区几何（空间恒常），zoom/origin=相机 */}
        <div
          className={`${styles.camera} ${snapping ? styles.cameraSnap : ''}`}
          style={{ transform: `scale(${zoom})`, transformOrigin: `${origin.x}% ${origin.y}%` }}
        >
          {/* ── L0 远景·肖像：coverage 形状（strong 大/thin 小/absent 虚线）── */}
          <div className={styles.layer} style={{ opacity: ops.portrait, pointerEvents: ops.portrait > 0.5 ? 'auto' : 'none' }} aria-hidden={ops.portrait < 0.5}>
            {KIND_ORDER.map((kind) => {
              const st = KIND_STYLE[kind];
              const group = fragments.filter((f) => f.kind === kind);
              const r = SECTIONS[kind];
              return (
                <div key={kind} className={styles.section} style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, background: `${st.solid}1c` }}>
                  <span className={styles.sectionPill} style={{ background: st.solid, fontSize: 15, padding: '5px 16px' }}>{st.label} · {group.length}</span>
                  <div className={styles.shapeWrap}>
                    {group.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={f.kind === 'placeholder' ? styles.shapeGhost : styles.shape}
                        style={{
                          width: shapeSize(f), height: shapeSize(f),
                          background: f.kind === 'placeholder' ? 'transparent' : st.fill,
                          borderColor: `${st.solid}66`,
                        }}
                        title={f.conclusion}
                        onClick={() => flyTo(2, SECTIONS[kind], f.id)}
                      />
                    ))}
                    {group.length === 0 ? <span className={styles.zoneEmpty} style={{ fontSize: 15 }}>（还没有碎片）</span> : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── L1 中景·碎片群：维度聚落（胶囊）── */}
          <div className={styles.layer} style={{ opacity: ops.mid, pointerEvents: ops.mid > 0.5 ? 'auto' : 'none' }} aria-hidden={ops.mid < 0.5}>
            {KIND_ORDER.map((kind) => {
              const st = KIND_STYLE[kind];
              const group = fragments.filter((f) => f.kind === kind);
              const r = SECTIONS[kind];
              return (
                <div key={kind} className={styles.section} style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, background: `${st.solid}1c` }}>
                  <span className={styles.sectionPill} style={{ background: st.solid, fontSize: 13, padding: '4px 14px' }}>{st.label} · {group.length}</span>
                  <div className={styles.pillWrap}>
                    {group.length === 0 ? (
                      <span className={styles.zoneEmpty} style={{ fontSize: 13 }}>（还没有碎片）</span>
                    ) : group.slice(0, 8).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={styles.zonePill}
                        style={{ background: st.fill, color: '#1f1e1b', fontSize: 13, padding: '6px 15px' }}
                        onClick={() => flyTo(2, pos[f.id] ?? SECTIONS[kind], f.id)} // 空间恒常：飞到卡的锚位
                        title={f.conclusion}
                      >
                        {f.conclusion.slice(0, 12)}{f.conclusion.length > 12 ? '…' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── L2 近景·碎片：分区淡色面+卡阵（默认级）── */}
          <div className={styles.layer} style={{ opacity: ops.cards, pointerEvents: ops.cards > 0.5 ? 'auto' : 'none' }} aria-hidden={ops.cards < 0.5}>
            {KIND_ORDER.map((kind) => {
              const st = KIND_STYLE[kind];
              const group = fragments.filter((f) => f.kind === kind);
              const r = SECTIONS[kind];
              return (
                <div key={kind} className={styles.section} style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, background: `${st.solid}1c` }}>
                  <span className={styles.sectionPill} style={{ background: st.solid }}>{st.label} · {group.length}</span>
                  <div className={styles.cardFlow}>
                    {group.length === 0 ? (
                      <span className={styles.zoneEmpty}>（还没有碎片）</span>
                    ) : group.filter((f) => !pos[f.id]).map(renderCard)}
                  </div>
                </div>
              );
            })}
            <div className={styles.floatLayer}>
              {fragments.filter((f) => pos[f.id]).map(renderCard)}
            </div>
          </div>
        </div>

        {/* ── Minimap（C18：概览+细节，左下浮层）── */}
        {level < 3 ? (
          <div className={styles.minimap} role="img" aria-label="画布缩略图">
            {KIND_ORDER.map((kind) => {
              const r = SECTIONS[kind];
              return <span key={kind} className={styles.miniSection} style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, background: `${KIND_STYLE[kind].solid}33` }} />;
            })}
            <span
              className={styles.miniViewport}
              style={{
                left: `${Math.min(100, Math.max(0, origin.x - 50 / zoom))}%`,
                top: `${Math.min(100, Math.max(0, origin.y - 50 / zoom))}%`,
                width: `${Math.min(100, 100 / zoom)}%`,
                height: `${Math.min(100, 100 / zoom)}%`,
              }}
            />
          </div>
        ) : null}

        {/* ── ZoomDock（C20：缩放状态条，底部居中）── */}
        {level < 3 ? (
          <div className={styles.zoomDock}>
            <button type="button" className={styles.dockBtn} aria-label="缩小" onClick={() => flyTo((Math.max(levelOf(zoom) - 1, 0) as Level))}>−</button>
            <span className={styles.dockPct}>{zoomPct}%</span>
            <button type="button" className={styles.dockBtn} aria-label="放大" onClick={() => flyTo((Math.min(levelOf(zoom) + 1, 2) as Level))}>+</button>
            <span className={styles.dockChip}>{LEVEL_NAME[level]} · {fragments.length} 碎片</span>
          </div>
        ) : null}

        {/* ── L3 特写·证据链（锚点居中浮层）── */}
        {level === 3 && focus ? (
          <div className={styles.l3Overlay} onClick={() => flyTo(2)}>
            <div className={styles.l3Panel} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="证据链">
              <div className={styles.l3Head}>
                <span className={styles.l3Kind} style={{ color: (KIND_STYLE[focus.kind] ?? KIND_STYLE.trait).solid }}>
                  {(KIND_STYLE[focus.kind] ?? KIND_STYLE.trait).label} · {focus.dimension}
                </span>
                <button type="button" className={styles.l3Close} aria-label="关闭" onClick={() => flyTo(2)}>✕</button>
              </div>
              <div className={styles.l3Conclusion}>{focus.conclusion}</div>
              <div className={styles.l3Meta}>
                {focus.confidence === 'confirmed' ? '已确认' : '推断'} · {focus.sources} 来源
                {focus.event_at ? ` · ${new Date(focus.event_at).toLocaleDateString()}` : ''}
              </div>

              <div className={styles.l3Section}>来源文档</div>
              {(() => {
                const ev = focus.source_ids
                  .map((id) => items.find((it) => it.id === id))
                  .filter((x): x is ItemDTO => Boolean(x));
                if (ev.length === 0) return <div className={styles.l3Empty}>暂无可下钻的来源文档。</div>;
                return ev.map((it) => (
                  <button key={it.id} type="button" className={styles.l3EvidenceRow} onClick={() => { onOpenItem?.(it.id); flyTo(2); }}>
                    <span className={styles.l3EvidenceTitle}>{it.title}</span>
                    <span className={styles.l3EvidenceGo}>查看 →</span>
                  </button>
                ));
              })()}

              <div className={styles.l3Section}>时间叙事</div>
              {narrative.length === 0 ? (
                <div className={styles.l3Empty}>这段断言还没有留下时间足迹。</div>
              ) : narrative.map((n, i) => (
                <div key={`${n.at}-${i}`} className={styles.l3NarrRow}>
                  <span className={styles.l3NarrDot} />
                  <span className={styles.l3NarrText}>{narrate(n)}</span>
                  <span className={styles.l3NarrTime}>{new Date(n.at).toLocaleDateString()}</span>
                </div>
              ))}

              <div className={styles.l3Boundary}>
                边界：
                {focus.sources === 0
                  ? '此断言暂无来源——待校准后再下结论。'
                  : focus.id === 'ask_vision'
                    ? '推断自近期活跃统计，非单一来源——方向仅供参考。'
                    : focus.kind === 'placeholder'
                      ? '空白即信息：这一维度你还没留下确认的痕迹。'
                      : `来自 ${focus.sources} 条确认标注，可逐条下钻原始信息。`}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
