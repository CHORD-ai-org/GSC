import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Focus,
  GitBranch,
  LayoutGrid,
  Link2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type {
  PersonalRelationType,
  PersonalTopicCategory,
  UserCanvasFragment,
} from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import {
  getFragmentEvidenceIds,
  getOriginLabel,
  getRelationLabel,
  getSpatialClusterBoxes,
  resolveFragmentCategory,
  resolveFragmentOrigin,
  resolveFragmentStatus,
  resolveSpatialBucket,
} from './personalModelHelpers';

interface PersonalCanvasStageProps {
  selectedFragmentId: string | null;
  onSelectFragment: (id: string | null) => void;
  focusCategory?: PersonalTopicCategory | 'overview' | 'evolution';
}

type CanvasZoomLevel = 'L1' | 'L2' | 'L3';

const NODE_W = 248;
const NODE_H = 112;

function getZoomLevel(zoom: number): CanvasZoomLevel {
  if (zoom < 0.72) return 'L1';
  if (zoom < 1.18) return 'L2';
  return 'L3';
}

function snap16(v: number): number {
  return Math.round(v / 16) * 16;
}

export const PersonalCanvasStage: React.FC<PersonalCanvasStageProps> = ({
  selectedFragmentId,
  onSelectFragment,
  focusCategory,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const viewportRef = useRef<HTMLDivElement>(null);

  const spatialClusterBoxes = useMemo(
    () => getSpatialClusterBoxes(language),
    [language]
  );

  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 36, y: 24 });
  const [focusedClusterId, setFocusedClusterId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showEvidenceNodes, setShowEvidenceNodes] = useState(true);

  // Dragging node vs Panning canvas
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    nodeX: number;
    nodeY: number;
  }>({ clientX: 0, clientY: 0, nodeX: 0, nodeY: 0 });
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  }>({ clientX: 0, clientY: 0, panX: 0, panY: 0 });
  const didMoveRef = useRef(false);

  // Explicit semantic edge connection state
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [pendingRelationTarget, setPendingRelationTarget] = useState<{
    sourceId: string;
    targetId: string;
  } | null>(null);

  const level = getZoomLevel(zoom);

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  const itemsById = useMemo(
    () => new Map(activeItems.map((it) => [it.id, it])),
    [activeItems]
  );

  const fragments = useMemo(
    () =>
      store.canvasFragments.filter(
        (f) => resolveFragmentStatus(f) !== 'rejected'
      ),
    [store.canvasFragments]
  );

  const fragmentsById = useMemo(
    () => new Map(fragments.map((f) => [f.id, f])),
    [fragments]
  );

  const fitLandscape = useCallback(() => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) {
      setZoom(0.84);
      setPan({ x: 24, y: 20 });
      setFocusedClusterId(null);
      return;
    }
    const worldW = 1380;
    const worldH = 900;
    const fitScale = Math.min(
      1.05,
      Math.max(0.55, Math.min((rect.width - 48) / worldW, (rect.height - 48) / worldH))
    );
    const nextZoom = Number(fitScale.toFixed(2));
    setZoom(nextZoom);
    setPan({
      x: Math.round((rect.width - worldW * nextZoom) / 2),
      y: Math.round((rect.height - worldH * nextZoom) / 2),
    });
    setFocusedClusterId(null);
  }, []);

  const focusSpatialCluster = useCallback(
    (clusterId: string) => {
      const box = spatialClusterBoxes.find((b) => b.id === clusterId);
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!box || !rect) return;
      const targetZoom = Math.min(
        1.22,
        Math.max(
          0.88,
          Math.min(
            (rect.width - 80) / (box.w + 40),
            (rect.height - 80) / (box.h + 40)
          )
        )
      );
      const nextZoom = Number(targetZoom.toFixed(2));
      const centerX = box.x + box.w / 2;
      const centerY = box.y + box.h / 2;
      setZoom(nextZoom);
      setPan({
        x: Math.round(rect.width / 2 - centerX * nextZoom),
        y: Math.round(rect.height / 2 - centerY * nextZoom),
      });
      setFocusedClusterId(clusterId);
    },
    [spatialClusterBoxes]
  );

  // Preserve active topic when switching from Archive -> Canvas
  useEffect(() => {
    if (
      focusCategory &&
      focusCategory !== 'overview' &&
      focusCategory !== 'evolution'
    ) {
      const mapped = focusCategory === 'background' ? 'patterns' : focusCategory;
      focusSpatialCluster(mapped);
    } else {
      fitLandscape();
    }
  }, [focusCategory, fitLandscape, focusSpatialCluster]);

  // Esc cancels connection mode or cluster focus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingRelationTarget) {
          setPendingRelationTarget(null);
        } else if (connectSourceId) {
          setConnectSourceId(null);
        } else if (focusedClusterId) {
          fitLandscape();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingRelationTarget, connectSourceId, focusedClusterId, fitLandscape]);

  // Active focus neighborhood for anti-spiderweb visual clarity
  const activeFocusId = hoveredId ?? selectedFragmentId;
  const connectedNodeIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId) return set;
    set.add(activeFocusId);
    fragments.forEach((f) => {
      (f.relations ?? []).forEach((r) => {
        if (f.id === activeFocusId) set.add(r.targetId);
        if (r.targetId === activeFocusId) set.add(f.id);
      });
    });
    return set;
  }, [activeFocusId, fragments]);

  // Zoom around cursor
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? -0.08 : 0.08;
    const nextZoom = Number(
      Math.min(1.65, Math.max(0.45, zoom + factor)).toFixed(2)
    );
    if (nextZoom === zoom) return;

    const worldX = (cursorX - pan.x) / zoom;
    const worldY = (cursorY - pan.y) / zoom;
    setZoom(nextZoom);
    setPan({
      x: Math.round(cursorX - worldX * nextZoom),
      y: Math.round(cursorY - worldY * nextZoom),
    });
  };

  const handleViewportPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setPanning(true);
    didMoveRef.current = false;
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent) => {
    if (!panning) return;
    const dx = e.clientX - panStartRef.current.clientX;
    const dy = e.clientY - panStartRef.current.clientY;
    if (Math.hypot(dx, dy) > 4) didMoveRef.current = true;
    setPan({
      x: Math.round(panStartRef.current.panX + dx),
      y: Math.round(panStartRef.current.panY + dy),
    });
  };

  const handleViewportPointerUp = () => {
    if (panning && !didMoveRef.current) {
      if (connectSourceId) {
        setConnectSourceId(null);
      } else {
        onSelectFragment(null);
      }
    }
    setPanning(false);
  };

  const handleNodePointerDown = (
    e: React.PointerEvent,
    frag: UserCanvasFragment
  ) => {
    e.stopPropagation();
    if (connectSourceId && connectSourceId !== frag.id) {
      setPendingRelationTarget({ sourceId: connectSourceId, targetId: frag.id });
      setConnectSourceId(null);
      return;
    }

    setDraggingNodeId(frag.id);
    didMoveRef.current = false;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      nodeX: frag.x,
      nodeY: frag.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleNodePointerMove = (e: React.PointerEvent, frag: UserCanvasFragment) => {
    if (draggingNodeId !== frag.id) return;
    const dx = (e.clientX - dragStartRef.current.clientX) / zoom;
    const dy = (e.clientY - dragStartRef.current.clientY) / zoom;
    if (Math.hypot(dx, dy) > 4) didMoveRef.current = true;

    const nextX = Math.max(40, Math.min(1260, Math.round(dragStartRef.current.nodeX + dx)));
    const nextY = Math.max(40, Math.min(780, Math.round(dragStartRef.current.nodeY + dy)));
    gscActions.updateCanvasFragmentPosition(frag.id, nextX, nextY);
  };

  const handleNodePointerUp = (frag: UserCanvasFragment) => {
    if (draggingNodeId !== frag.id) return;
    if (didMoveRef.current) {
      // Gentle magnetic snap on drop without touching semantic relations
      gscActions.updateCanvasFragmentPosition(frag.id, snap16(frag.x), snap16(frag.y));
    } else {
      onSelectFragment(frag.id);
    }
    setDraggingNodeId(null);
  };

  // Compute semantic edges between fragments
  const semanticEdges = useMemo(() => {
    const list: Array<{
      id: string;
      source: UserCanvasFragment;
      target: UserCanvasFragment;
      type: PersonalRelationType;
      note?: string;
    }> = [];

    fragments.forEach((src) => {
      (src.relations ?? []).forEach((rel) => {
        const tgt = fragmentsById.get(rel.targetId);
        if (!tgt) return;
        list.push({
          id: `${src.id}__${tgt.id}`,
          source: src,
          target: tgt,
          type: rel.type,
          note: rel.note,
        });
      });
    });
    return list;
  }, [fragments, fragmentsById]);

  const evidenceSatellites = useMemo(() => {
    if (level !== 'L3' && !showEvidenceNodes) return [];
    const targets = fragments.filter((f) => {
      if (f.isPlaceholder) return false;
      if (level === 'L3') return true;
      return f.id === selectedFragmentId || f.id === hoveredId;
    });

    return targets
      .map((f) => {
        const evIds = getFragmentEvidenceIds(f);
        const item = evIds[0] ? itemsById.get(evIds[0]) : undefined;
        if (!item) return null;
        return {
          fragment: f,
          item,
          extraCount: Math.max(0, evIds.length - 1),
          ex: f.x + NODE_W + 28,
          ey: f.y + 18,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [fragments, itemsById, level, showEvidenceNodes, selectedFragmentId, hoveredId]);

  return (
    <div
      ref={viewportRef}
      onWheel={handleWheel}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) fitLandscape();
      }}
      className={`relative flex-1 overflow-hidden bg-[var(--gsc-canvas)] cf-dot-grid select-none ${
        panning ? 'cursor-grabbing' : connectSourceId ? 'cursor-crosshair' : 'cursor-grab'
      }`}
      style={{
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* Top-left floating spatial controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="cf-glass-bar absolute left-5 top-4 z-20 flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--gsc-border)] px-3 py-1.5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="inline-flex items-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11.5px]">
          {[
            {
              id: 'L1',
              label: L({ 'zh-CN': 'L1 全景', 'zh-TW': 'L1 全景', 'en-US': 'L1 Landscape' }),
              z: 0.62,
            },
            {
              id: 'L2',
              label: L({ 'zh-CN': 'L2 集群', 'zh-TW': 'L2 集群', 'en-US': 'L2 Clusters' }),
              z: 0.92,
            },
            {
              id: 'L3',
              label: L({ 'zh-CN': 'L3 实证', 'zh-TW': 'L3 實證', 'en-US': 'L3 Evidence' }),
              z: 1.24,
            },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setZoom(preset.z);
                if (preset.id === 'L1') setFocusedClusterId(null);
              }}
              className={`px-2.5 h-6 rounded-[5px] transition-colors cursor-pointer whitespace-nowrap ${
                level === preset.id
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowEvidenceNodes((v) => !v)}
          className={`h-7 px-2.5 rounded-[6px] border text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            showEvidenceNodes
              ? 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)]'
              : 'border-[var(--gsc-border)] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          {showEvidenceNodes
            ? L({
                'zh-CN': '实证节点：选中/近距显示',
                'zh-TW': '實證節點：選中/近距顯示',
                'en-US': 'Evidence nodes: Auto',
              })
            : L({
                'zh-CN': '隐藏实证节点',
                'zh-TW': '隱藏實證節點',
                'en-US': 'Hide evidence nodes',
              })}
        </button>

        <ActionButton
          size="sm"
          variant="ghost"
          onClick={() => {
            gscActions.arrangeCanvasFragmentsGrid();
            fitLandscape();
            emitTactileToast(
              L({
                'zh-CN': '已按空间集群网格重新整理节点排布',
                'zh-TW': '已按空間集群網格重新整理節點排布',
                'en-US': 'Re-arranged nodes along cluster grid',
              }),
              'info'
            );
          }}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">
            {L({
              'zh-CN': '整理集群',
              'zh-TW': '整理集群',
              'en-US': 'Tidy grid',
            })}
          </span>
        </ActionButton>

        <ActionButton size="sm" variant="ghost" onClick={fitLandscape}>
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">
            {L({
              'zh-CN': '全景归位',
              'zh-TW': '全景歸位',
              'en-US': 'Reset view',
            })}
          </span>
        </ActionButton>
      </div>

      {/* Connection mode banner */}
      {connectSourceId && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="cf-glass-bar absolute left-1/2 top-4 -translate-x-1/2 z-30 flex items-center gap-3 rounded-[10px] border border-[var(--cf-orange)]/60 px-4 py-2 text-[12px]"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          <GitBranch className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
          <span className="text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '请点击画布中的另一个理解节点建立显式关系',
              'zh-TW': '請點擊畫布中的另一個理解節點建立顯式關係',
              'en-US': 'Click another insight node to create an explicit link',
            })}
          </span>
          <button
            type="button"
            onClick={() => setConnectSourceId(null)}
            className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Explicit Semantic Relationship Selector Popover */}
      {pendingRelationTarget && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="cf-glass-bar absolute left-1/2 top-16 -translate-x-1/2 z-30 rounded-[12px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] p-4 w-[320px] space-y-3"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
              {L({
                'zh-CN': '选择语义连接类型',
                'zh-TW': '選擇語意連接類型',
                'en-US': 'Choose relationship type',
              })}
            </span>
            <button
              type="button"
              onClick={() => setPendingRelationTarget(null)}
              className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[11.5px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '拖动卡片仅改变布局；建立连接属于模型结构编辑，需明确语义关系：',
              'zh-TW': '拖動卡片僅改變佈局；建立連接屬於模型結構編輯，需明確語意關係：',
              'en-US': 'Dragging cards only changes layout; linking edits model structure and requires an explicit relation:',
            })}
          </p>
          <div className="space-y-1.5">
            {(
              [
                {
                  type: 'related_to',
                  title: L({
                    'zh-CN': 'Related to · 语义关联',
                    'zh-TW': 'Related to · 語意關聯',
                    'en-US': 'Related to',
                  }),
                  desc: L({
                    'zh-CN': '两个理解之间相互呼应或共同构成原则',
                    'zh-TW': '兩個理解之間相互呼應或共同構成原則',
                    'en-US': 'Two insights reinforce each other or form a joint principle',
                  }),
                },
                {
                  type: 'supported_by',
                  title: L({
                    'zh-CN': 'Supported by · 实证支撑',
                    'zh-TW': 'Supported by · 實證支撐',
                    'en-US': 'Supported by',
                  }),
                  desc: L({
                    'zh-CN': '当前节点由目标节点或实证判断提供支撑',
                    'zh-TW': '當前節點由目標節點或實證判斷提供支撐',
                    'en-US': 'Backed by evidence or judgment from the target node',
                  }),
                },
                {
                  type: 'evolved_from',
                  title: L({
                    'zh-CN': 'Evolved from · 演化承接',
                    'zh-TW': 'Evolved from · 演化承接',
                    'en-US': 'Evolved from',
                  }),
                  desc: L({
                    'zh-CN': '随时间与新证据从旧有判断迭代演化而来',
                    'zh-TW': '隨時間與新證據從舊有判斷迭代演化而來',
                    'en-US': 'Iterated over time from an earlier hypothesis',
                  }),
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => {
                  gscActions.addPersonalFragmentRelation(
                    pendingRelationTarget.sourceId,
                    pendingRelationTarget.targetId,
                    opt.type
                  );
                  setPendingRelationTarget(null);
                  emitTactileToast(
                    L({
                      'zh-CN': `已建立「${opt.title}」连接`,
                      'zh-TW': `已建立「${opt.title}」連接`,
                      'en-US': `Linked with "${opt.title}"`,
                    }),
                    'success'
                  );
                }}
                className="w-full text-left rounded-[8px] border border-[var(--gsc-border)] px-3 py-2 hover:border-[var(--cf-orange)] hover:bg-[var(--gsc-surface-muted)]/60 transition-colors cursor-pointer"
              >
                <div className="text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                  {opt.title}
                </div>
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* World Canvas Stage (Transform Layer) */}
      <div
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          width: '1420px',
          height: '920px',
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        {/* 1. Spatial Cluster Regions (No central YOU hub — user is the implied center) */}
        {spatialClusterBoxes.map((box) => {
          const clusterItems = fragments.filter(
            (f) => resolveSpatialBucket(f) === box.id
          );
          const sourceCount = new Set(
            clusterItems.flatMap((f) => getFragmentEvidenceIds(f))
          ).size;
          const isFocused = focusedClusterId === box.id;
          const dimmed = Boolean(focusedClusterId && focusedClusterId !== box.id);

          return (
            <div
              key={box.id}
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={() =>
                isFocused ? fitLandscape() : focusSpatialCluster(box.id)
              }
              style={{
                left: box.x,
                top: box.y,
                width: box.w,
                height: box.h,
              }}
              className={`absolute rounded-[18px] border transition-opacity duration-200 ${
                isFocused
                  ? 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]/30'
                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/18'
              } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
            >
              {/* Cluster Region Header */}
              <div className="flex items-center justify-between px-5 pt-4 pb-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-tabular text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
                    {box.index}
                  </span>
                  <span className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                    {box.label}
                  </span>
                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    {box.english}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                  <span>
                    {clusterItems.length} nodes · {sourceCount} sources
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      isFocused ? fitLandscape() : focusSpatialCluster(box.id)
                    }
                    title={
                      isFocused
                        ? L({
                            'zh-CN': '退出聚焦',
                            'zh-TW': '退出聚焦',
                            'en-US': 'Exit focus',
                          })
                        : L({
                            'zh-CN': '聚焦此集群',
                            'zh-TW': '聚焦此集群',
                            'en-US': 'Focus cluster',
                          })
                    }
                    className="inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  >
                    <Focus className="h-3 w-3" />
                    <span>
                      {isFocused
                        ? L({ 'zh-CN': '全览', 'zh-TW': '全覽', 'en-US': 'Fit all' })
                        : L({ 'zh-CN': '聚焦', 'zh-TW': '聚焦', 'en-US': 'Focus' })}
                    </span>
                  </button>
                </div>
              </div>

              {/* L1 Landscape Compact Preview inside cluster when zoomed out */}
              {level === 'L1' && (
                <div className="px-5 pt-4 grid grid-cols-2 gap-2.5">
                  {clusterItems.map((node) => {
                    const status = resolveFragmentStatus(node);
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => {
                          focusSpatialCluster(box.id);
                          onSelectFragment(node.id);
                        }}
                        className={`text-left rounded-[10px] border px-3.5 py-3 bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer ${
                          status === 'proposed'
                            ? 'border-dashed border-[var(--gsc-tau)]/50'
                            : 'border-[var(--gsc-border)]'
                        }`}
                      >
                        <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                          {status === 'proposed'
                            ? 'Proposed'
                            : status === 'outdated'
                            ? 'Outdated'
                            : 'Confirmed'}
                        </div>
                        <div className="mt-0.5 text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate">
                          {node.title || node.assertion}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* 2. Semantic Connections SVG Layer (Only rendered cleanly in L2 & L3) */}
        {level !== 'L1' && (
          <svg
            width="1420"
            height="920"
            viewBox="0 0 1420 920"
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            <defs>
              <marker
                id="pm-arrow-muted"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--gsc-ink-muted)" />
              </marker>
              <marker
                id="pm-arrow-active"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--cf-orange)" />
              </marker>
            </defs>

            {semanticEdges.map((edge) => {
              const sx = edge.source.x + NODE_W / 2;
              const sy = edge.source.y + NODE_H / 2;
              const tx = edge.target.x + NODE_W / 2;
              const ty = edge.target.y + NODE_H / 2;
              const mx = (sx + tx) / 2;
              const my = (sy + ty) / 2 - 22;
              const d = `M ${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}`;

              const isRelatedToFocus =
                activeFocusId &&
                (edge.source.id === activeFocusId || edge.target.id === activeFocusId);
              const opacity = activeFocusId
                ? isRelatedToFocus
                  ? 0.92
                  : 0.1
                : 0.34;

              const strokeDasharray =
                edge.type === 'supported_by'
                  ? '4 4'
                  : edge.type === 'evolved_from'
                  ? '6 3'
                  : undefined;

              return (
                <g key={edge.id} style={{ opacity, transition: 'opacity 180ms ease' }}>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      isRelatedToFocus ? 'var(--cf-orange)' : 'var(--gsc-ink-muted)'
                    }
                    strokeWidth={isRelatedToFocus ? 1.6 : 1.15}
                    strokeDasharray={strokeDasharray}
                    markerEnd={
                      edge.type === 'evolved_from'
                        ? isRelatedToFocus
                          ? 'url(#pm-arrow-active)'
                          : 'url(#pm-arrow-muted)'
                        : undefined
                    }
                  />
                  {isRelatedToFocus && (
                    <text
                      x={mx}
                      y={my - 4}
                      textAnchor="middle"
                      fill="var(--gsc-ink-secondary)"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {getRelationLabel(edge.type, language).split('·')[0].trim()}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Dashed links from Insight Nodes to Evidence Satellites */}
            {evidenceSatellites.map((sat) => {
              const sx = sat.fragment.x + NODE_W;
              const sy = sat.fragment.y + 42;
              const tx = sat.ex;
              const ty = sat.ey + 24;
              const cx = (sx + tx) / 2;
              return (
                <path
                  key={`ev-line-${sat.fragment.id}`}
                  d={`M ${sx} ${sy} C ${cx} ${sy}, ${cx} ${ty}, ${tx} ${ty}`}
                  fill="none"
                  stroke="var(--gsc-ink-muted)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  strokeOpacity="0.45"
                />
              );
            })}
          </svg>
        )}

        {/* 3. Nodes Layer (Insight Nodes, Proposed Nodes, Outdated Nodes) */}
        {level !== 'L1' &&
          fragments.map((frag) => {
            const status = resolveFragmentStatus(frag);
            const origin = resolveFragmentOrigin(frag);
            const cat = resolveFragmentCategory(frag);
            const evidenceCount = getFragmentEvidenceIds(frag).length;
            const isSelected = selectedFragmentId === frag.id;
            const isDragging = draggingNodeId === frag.id;
            const isConnectSource = connectSourceId === frag.id;
            const isFadedByFocus =
              Boolean(activeFocusId && !connectedNodeIds.has(frag.id)) ||
              Boolean(
                focusedClusterId && resolveSpatialBucket(frag) !== focusedClusterId
              );

            return (
              <div
                key={frag.id}
                onPointerEnter={() => setHoveredId(frag.id)}
                onPointerLeave={() =>
                  setHoveredId((cur) => (cur === frag.id ? null : cur))
                }
                onPointerDown={(e) => handleNodePointerDown(e, frag)}
                onPointerMove={(e) => handleNodePointerMove(e, frag)}
                onPointerUp={() => handleNodePointerUp(frag)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  focusSpatialCluster(resolveSpatialBucket(frag));
                  onSelectFragment(frag.id);
                }}
                style={{
                  left: 0,
                  top: 0,
                  width: `${NODE_W}px`,
                  transform: `translate3d(${frag.x}px, ${frag.y}px, 0)`,
                  opacity: isFadedByFocus ? 0.38 : 1,
                }}
                className={`group absolute rounded-[11px] bg-[var(--gsc-surface)] px-3.5 py-3 transition-[opacity,border-color,box-shadow] duration-150 ${
                  isDragging
                    ? 'z-30 cursor-grabbing shadow-[var(--shadow-overlay)]'
                    : 'z-10 cursor-grab hover:z-20'
                } ${
                  status === 'proposed' || frag.isPlaceholder
                    ? 'border border-dashed border-[var(--gsc-tau)]/60'
                    : status === 'outdated'
                    ? 'border border-[var(--gsc-border)] opacity-80'
                    : 'border border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]'
                } ${
                  isSelected || isConnectSource
                    ? 'ring-2 ring-[var(--cf-orange)]/40 border-[var(--cf-orange)]'
                    : ''
                }`}
              >
                {/* Top single-line metadata header */}
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--gsc-ink-muted)]">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    <span
                      className={`font-semibold ${
                        status === 'confirmed'
                          ? 'text-[var(--gsc-emerald)]'
                          : status === 'proposed'
                          ? 'text-[var(--gsc-tau)]'
                          : 'text-[var(--gsc-amber)]'
                      }`}
                    >
                      {status === 'confirmed'
                        ? 'Confirmed'
                        : status === 'proposed'
                        ? 'Proposed'
                        : 'Outdated'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">
                      {cat === 'interests'
                        ? 'Interest'
                        : cat === 'goals'
                        ? 'Goal'
                        : cat === 'preferences'
                        ? 'Preference'
                        : 'Pattern'}
                    </span>
                  </div>

                  {/* Quick link-creation handle */}
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConnectSourceId((cur) => (cur === frag.id ? null : frag.id));
                    }}
                    title={L({
                      'zh-CN': '从该节点发起语义连线',
                      'zh-TW': '從該節點發起語意連線',
                      'en-US': 'Create semantic link from this node',
                    })}
                    className={`rounded p-0.5 transition-opacity cursor-pointer ${
                      isConnectSource
                        ? 'opacity-100 text-[var(--cf-orange)]'
                        : 'opacity-0 group-hover:opacity-100 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    <Link2 className="h-3 w-3" />
                  </button>
                </div>

                {/* Node Title (Always visible Level 1/2) */}
                <div className="mt-1 flex items-start gap-1.5">
                  {frag.kind === 'rule' && (
                    <ShieldAlert className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0 mt-0.5" />
                  )}
                  <div className="text-[13px] font-bold leading-snug text-[var(--gsc-ink-primary)] line-clamp-2">
                    {frag.title || frag.assertion.slice(0, 24)}
                  </div>
                </div>

                {/* Progressive Disclosure Level 2: Assertion summary on hover/select or L3 */}
                {(isSelected || hoveredId === frag.id || level === 'L3') && (
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)] line-clamp-2">
                    {frag.assertion}
                  </p>
                )}

                {/* Bottom subtle footer */}
                <div className="mt-2 pt-1.5 border-t border-[var(--gsc-border)] flex items-center justify-between gap-2 text-[10.5px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                  <span className="truncate">
                    {evidenceCount} sources · {getOriginLabel(origin, language)}
                  </span>
                  <span>
                    {frag.updatedAt
                      ? formatRelativeTime(frag.updatedAt, language)
                      : L({ 'zh-CN': '刚刚', 'zh-TW': '剛剛', 'en-US': 'Just now' })}
                  </span>
                </div>

                {/* Quick inline confirm button for Proposed nodes */}
                {status === 'proposed' && !frag.isPlaceholder && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        gscActions.setPersonalFragmentStatus(
                          frag.id,
                          'confirmed',
                          '用户在画布节点直接确认'
                        );
                        emitTactileToast(
                          L({
                            'zh-CN': '已确认节点并转为实体卡片',
                            'zh-TW': '已確認節點並轉為實體卡片',
                            'en-US': 'Confirmed insight node',
                          }),
                          'tau'
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-[5px] bg-[var(--gsc-tau)]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--gsc-tau)] hover:bg-[var(--gsc-tau)]/25 cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                      <span>
                        {L({
                          'zh-CN': '确认纳入',
                          'zh-TW': '確認納入',
                          'en-US': 'Confirm',
                        })}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

        {/* 4. Lightweight Evidence Satellite Nodes (L3 or selected node) */}
        {level !== 'L1' &&
          evidenceSatellites.map((sat) => (
            <div
              key={`ev-${sat.fragment.id}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectFragment(sat.fragment.id);
              }}
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${sat.ex}px, ${sat.ey}px, 0)`,
              }}
              className="absolute z-10 w-[186px] rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/90 px-2.5 py-2 backdrop-blur-[4px] hover:border-[var(--gsc-border-strong)] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 text-[10px] text-[var(--gsc-ink-muted)]">
                <Sparkles className="h-2.5 w-2.5 shrink-0" />
                <span>Evidence · {sat.item.sourceType}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <MaterialFormatLogo item={sat.item} size={15} />
                <span className="text-[11px] font-medium text-[var(--gsc-ink-primary)] truncate">
                  {sat.item.title}
                </span>
              </div>
              {sat.extraCount > 0 && (
                <div className="mt-0.5 text-[10px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `+${sat.extraCount} 份关联来源`,
                    'zh-TW': `+${sat.extraCount} 份關聯來源`,
                    'en-US': `+${sat.extraCount} linked sources`,
                  })}
                </div>
              )}
            </div>
          ))}
      </div>

      {/* Bottom-right Zoom & Navigation Bar (- 100% +) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="cf-glass-bar absolute right-5 bottom-4 z-20 flex items-center gap-2 rounded-[10px] border border-[var(--gsc-border)] px-3 py-1.5 text-[11.5px]"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <span className="text-[var(--gsc-ink-muted)] hidden sm:inline">
          {L({
            'zh-CN': '拖动画布探索 · 拖动节点调位 ·',
            'zh-TW': '拖動畫布探索 · 拖動節點調位 ·',
            'en-US': 'Drag canvas to pan · Drag nodes to arrange ·',
          })}
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
          aria-label={L({
            'zh-CN': '缩小画布',
            'zh-TW': '縮小畫布',
            'en-US': 'Zoom out canvas',
          })}
          className="rounded p-1 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-11 text-center font-mono-tabular font-semibold text-[var(--gsc-ink-primary)]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.65, Number((z + 0.1).toFixed(2))))}
          aria-label={L({
            'zh-CN': '放大画布',
            'zh-TW': '放大畫布',
            'en-US': 'Zoom in canvas',
          })}
          className="rounded p-1 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
