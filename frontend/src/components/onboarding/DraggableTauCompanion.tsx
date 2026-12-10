import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripHorizontal, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { TauSpirit } from '../brand/BrandAssets';

interface DraggableTauCompanionProps {
  visible: boolean;
  companionName: string;
  speechText: string;
  isSpeaking: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onReplaySpeech: () => void;
}

const TAU_BADGE_SIZE = 74;
const VIEWPORT_MARGIN = 18;

export const DraggableTauCompanion: React.FC<DraggableTauCompanionProps> = ({
  visible,
  companionName,
  speechText,
  isSpeaking,
  isMuted,
  onToggleMute,
  onReplaySpeech,
}) => {
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const getInitialPos = useCallback(() => {
    if (typeof window === 'undefined') return { x: 40, y: 120 };
    const safeX = Math.max(VIEWPORT_MARGIN, Math.min(window.innerWidth - 110, 48));
    const safeY = Math.max(88, Math.min(window.innerHeight - 130, 124));
    return { x: safeX, y: safeY };
  }, []);

  const [pos, setPos] = useState<{ x: number; y: number }>(getInitialPos);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const clampPos = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y };
    const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - TAU_BADGE_SIZE - VIEWPORT_MARGIN);
    const maxY = Math.max(VIEWPORT_MARGIN + 48, window.innerHeight - TAU_BADGE_SIZE - VIEWPORT_MARGIN);
    return {
      x: Math.min(Math.max(VIEWPORT_MARGIN, x), maxX),
      y: Math.min(Math.max(VIEWPORT_MARGIN + 44, y), maxY),
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPos(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPos]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;
      if (!ds.moved && Math.hypot(dx, dy) > 4) {
        ds.moved = true;
      }
      setPos(clampPos(ds.originX + dx, ds.originY + dy));
    };

    const handlePointerUp = () => {
      if (!dragStateRef.current.active) return;
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      setDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [clampPos]);

  if (!visible) return null;

  const isNearRightEdge =
    typeof window !== 'undefined' && pos.x > window.innerWidth * 0.54;
  const isNearBottomEdge =
    typeof window !== 'undefined' && pos.y > window.innerHeight * 0.68;
  const cleanPartner = companionName.trim() || 'Tau';

  return (
    <div
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
      }}
      className={`fixed top-0 left-0 z-40 select-none ${
        dragging ? '' : 'transition-transform duration-150 ease-out'
      }`}
    >
      <div className="relative flex items-start">
        {/* Draggable Spirit Avatar Trigger */}
        <div
          role="button"
          tabIndex={0}
          aria-label={L({
            'zh-CN': `拖动伴灵 ${cleanPartner}`,
            'zh-TW': `拖動伴靈 ${cleanPartner}`,
            'en-US': `Drag companion ${cleanPartner}`,
          })}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button[data-tau-control="true"]')) {
              return;
            }
            e.preventDefault();
            dragStateRef.current = {
              active: true,
              pointerId: e.pointerId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              originX: pos.x,
              originY: pos.y,
              moved: false,
            };
            setDragging(true);
          }}
          onDoubleClick={() => setPos(getInitialPos())}
          className={`group relative flex flex-col items-center touch-none ${
            dragging ? 'cursor-grabbing scale-[1.06]' : 'cursor-grab hover:scale-[1.03]'
          } transition-transform duration-150`}
        >
          {/* Ambient halo while speaking or dragging */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-2 rounded-full transition-opacity duration-300 ${
              isSpeaking || dragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-70'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(227, 93, 148, 0.22) 0%, rgba(227, 93, 148, 0) 72%)',
            }}
          />

          <TauSpirit
            size={66}
            className={`relative drop-shadow-[0_10px_22px_rgba(227,93,148,0.22)] ${
              dragging ? '-rotate-3' : ''
            } transition-transform duration-200`}
          />

          {/* Subtle Drag Handle Label on Hover / Active Drag */}
          <span
            className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--gsc-ink-muted)] bg-[var(--gsc-surface)]/90 border border-[var(--gsc-border)] backdrop-blur-sm transition-opacity duration-150 whitespace-nowrap ${
              dragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <GripHorizontal className="h-3 w-3" />
            {L({
              'zh-CN': '可拖动',
              'zh-TW': '可拖動',
              'en-US': 'Drag me',
            })}
          </span>
        </div>

        {/* Floating Speech Bubble Anchored Relative to Tau */}
        {speechText.trim().length > 0 && (
          <div
            className={`gsc-stage-fade-up absolute w-[248px] sm:w-[272px] rounded-xl bg-[var(--gsc-surface)]/95 border border-[var(--gsc-border)] px-3.5 py-2.5 shadow-[var(--shadow-overlay)] backdrop-blur-md ${
              isNearRightEdge ? 'right-[82px]' : 'left-[82px]'
            } ${isNearBottomEdge ? 'bottom-0' : 'top-0'}`}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--gsc-border-subtle)]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11.5px] font-semibold text-[var(--gsc-tau)] truncate">
                  {cleanPartner}
                </span>
                {isSpeaking && !isMuted && (
                  <span className="inline-flex items-center gap-[2px] h-3" aria-hidden="true">
                    <span className="gsc-voice-bar w-[2px] h-2.5 rounded-full bg-[var(--gsc-tau)]" />
                    <span
                      className="gsc-voice-bar w-[2px] h-3 rounded-full bg-[var(--gsc-tau)]"
                      style={{ animationDelay: '120ms' }}
                    />
                    <span
                      className="gsc-voice-bar w-[2px] h-2 rounded-full bg-[var(--gsc-tau)]"
                      style={{ animationDelay: '240ms' }}
                    />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-tau-control="true"
                  onClick={onReplaySpeech}
                  title={L({
                    'zh-CN': '重播语音',
                    'zh-TW': '重播語音',
                    'en-US': 'Replay voice',
                  })}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  data-tau-control="true"
                  onClick={onToggleMute}
                  title={
                    isMuted
                      ? L({
                          'zh-CN': '开启 Tau 语音',
                          'zh-TW': '開啟 Tau 語音',
                          'en-US': 'Unmute voice',
                        })
                      : L({
                          'zh-CN': '静音',
                          'zh-TW': '靜音',
                          'en-US': 'Mute voice',
                        })
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] transition-colors"
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[var(--gsc-tau)]" />
                  )}
                </button>
              </div>
            </div>

            <p className="mt-1.5 text-[12.5px] leading-[1.58] text-[var(--gsc-ink-primary)]">
              {speechText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
