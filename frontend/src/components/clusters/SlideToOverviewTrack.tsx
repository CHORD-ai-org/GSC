import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronsRight } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';

interface SlideToOverviewTrackProps {
  isOpen: boolean;
  onUnlock: () => void;
  label?: string;
}

const THUMB_SIZE = 30;
const TRACK_PADDING = 4;
const TRIGGER_RATIO = 0.82;

export const SlideToOverviewTrack: React.FC<SlideToOverviewTrackProps> = ({
  isOpen,
  onUnlock,
  label,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const resolvedLabel =
    label ??
    L({
      'zh-CN': '右滑打开详细 Overview 文档',
      'zh-TW': '右滑打開詳細 Overview 文件',
      'en-US': 'Slide right for Overview doc',
    });

  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [unlockedFlash, setUnlockedFlash] = useState(false);

  // Reset slider automatically when Overview drawer closes
  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      setDragging(false);
      setUnlockedFlash(false);
    }
  }, [isOpen]);

  const computeRatioFromClientX = (clientX: number): number => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.width - THUMB_SIZE - TRACK_PADDING * 2);
    const delta = clientX - rect.left - TRACK_PADDING - THUMB_SIZE / 2;
    return Math.min(1, Math.max(0, delta / maxTravel));
  };

  const triggerOpen = () => {
    setProgress(1);
    setDragging(false);
    setUnlockedFlash(true);
    window.setTimeout(() => {
      onUnlock();
    }, 150);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isOpen) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    const next = computeRatioFromClientX(e.clientX);
    setProgress(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (progress >= TRIGGER_RATIO) {
      triggerOpen();
    } else {
      setDragging(false);
      setProgress(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      triggerOpen();
    }
  };

  const trackWidth = trackRef.current?.clientWidth ?? 276;
  const maxTravelPx = Math.max(0, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  const translateX = progress * maxTravelPx;
  const isReady = progress >= TRIGGER_RATIO;

  const displayHint = unlockedFlash
    ? L({ 'zh-CN': '正在展开 Overview…', 'zh-TW': '正在展開 Overview…', 'en-US': 'Opening Overview…' })
    : isReady
    ? L({ 'zh-CN': '松开进入完整 Overview', 'zh-TW': '鬆開進入完整 Overview', 'en-US': 'Release to open Overview' })
    : resolvedLabel;

  return (
    <div
      ref={trackRef}
      className="gsc-slider-track relative flex h-[38px] w-full sm:w-[280px] items-center rounded-[12px] p-1 select-none overflow-hidden"
      role="group"
      aria-label={L({
        'zh-CN': '滑动进入项目详细 Overview 文档',
        'zh-TW': '滑動進入專案詳細 Overview 文件',
        'en-US': 'Slide to open detailed project Overview document',
      })}
    >
      {/* Dynamic progress fill */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-1 left-1 rounded-[8px] ${
          dragging ? '' : 'transition-[width,background-color] duration-200 ease-out'
        }`}
        style={{
          width: `calc(${THUMB_SIZE}px + ${translateX}px)`,
          background: isReady
            ? 'linear-gradient(90deg, rgba(245, 148, 69, 0.28), rgba(245, 148, 69, 0.42))'
            : 'linear-gradient(90deg, rgba(121, 168, 232, 0.16), rgba(245, 148, 69, 0.22))',
        }}
      />

      {/* Centered guidance caption */}
      <div
        className="pointer-events-none relative z-10 flex w-full items-center justify-end pr-3 pl-10 text-[11.5px] font-semibold tracking-tight transition-opacity duration-150"
        style={{
          color: isReady ? 'var(--cf-orange)' : 'var(--gsc-ink-muted)',
          opacity: progress > 0.45 && !isReady ? 0.85 : 1,
        }}
      >
        <span className="truncate">{displayHint}</span>
        <ChevronsRight
          className={`ml-1 h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            isReady ? 'translate-x-0.5 text-[var(--cf-orange)]' : 'opacity-65'
          }`}
        />
      </div>

      {/* Tactile draggable anodized thumb */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={triggerOpen}
        onKeyDown={handleKeyDown}
        title={L({
          'zh-CN': '按住向右拖动打开详细 Overview（支持双击或回车快捷打开）',
          'zh-TW': '按住向右拖動打開詳細 Overview（支援雙擊或 Enter 快捷打開）',
          'en-US': 'Drag right to open Overview (or double-click / press Enter)',
        })}
        aria-label={L({
          'zh-CN': '向右拖动滑块进入 Overview 文档',
          'zh-TW': '向右拖動滑塊進入 Overview 文件',
          'en-US': 'Drag slider right to open Overview document',
        })}
        className={`absolute left-1 top-1 z-20 flex h-[30px] w-[30px] items-center justify-center rounded-[8px] border cursor-grab active:cursor-grabbing touch-none ${
          dragging ? '' : 'transition-transform duration-200 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
        } ${
          isReady || unlockedFlash
            ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white shadow-[0_2px_8px_rgba(243,128,32,0.4)]'
            : 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)] hover:border-[var(--cf-orange)]/60'
        }`}
        style={{
          transform: `translate3d(${translateX}px, 0, 0)`,
        }}
      >
        {unlockedFlash ? (
          <BookOpen className="h-3.5 w-3.5" strokeWidth={2.2} />
        ) : (
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        )}
      </button>
    </div>
  );
};
