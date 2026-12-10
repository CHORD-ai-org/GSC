import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Check, Info, Sparkles } from 'lucide-react';
import { useI18n } from '../../i18n/locale';
import type { ClusterMember, User } from '../../types/gsc';
import { CfCornerTicks, CfTechIllustration } from '../brand/CloudflareArt';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'cf-primary' | 'primary' | 'secondary' | 'outline' | 'ghost' | 'tau' | 'danger';
  size?: 'sm' | 'md';
}

/**
 * 统一硬件键感按钮原语：1.5px 实体按压下沉 + 底座阴影收紧回弹
 */
export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const sizeClass =
    size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-9 px-4 text-[13px]';

  const variantClass =
    variant === 'cf-primary'
      ? 'cf-keycap cf-keycap-primary bg-[var(--cf-orange)] text-white hover:bg-[var(--cf-orange-hover)] border border-transparent'
      : variant === 'primary'
      ? 'cf-keycap cf-keycap-secondary bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90 border border-transparent'
      : variant === 'tau'
      ? 'cf-keycap cf-keycap-tau bg-[var(--gsc-tau)] text-white hover:bg-[var(--gsc-tau-hover)] border border-transparent'
      : variant === 'danger'
      ? 'cf-keycap cf-keycap-secondary bg-[var(--gsc-crimson)] text-white hover:opacity-90 border border-transparent'
      : variant === 'ghost'
      ? 'cf-keycap bg-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
      : variant === 'outline'
      ? 'cf-keycap cf-keycap-secondary bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)]'
      : 'cf-keycap cf-keycap-secondary bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  tone?: 'surface' | 'orange';
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * 精密物理滑块分段控件：实测定位 + 420ms 主滑块 + 620ms 阻尼拖尾残影
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  tone = 'surface',
  size = 'sm',
  className = '',
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumbStyle, setThumbStyle] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const measureThumb = useCallback(() => {
    const activeBtn = btnRefs.current[value];
    if (!activeBtn) return;
    setThumbStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measureThumb();
  }, [measureThumb, options]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureThumb());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureThumb]);

  const heightCls = size === 'xs' ? 'h-6 px-2.5 text-[11.5px]' : 'h-7 px-3 text-[12px]';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 ${className}`}
      style={{ boxShadow: 'var(--gsc-well-inset)' }}
    >
      {thumbStyle.ready && (
        <>
          {/* 阻尼拖尾伴随层：比主滑块晚 200ms 归位，切换时拉出真实拖尾 */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[6px] transition-[transform,width] duration-[620ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
              tone === 'orange'
                ? 'bg-[var(--cf-orange)]/20'
                : 'bg-[var(--gsc-border-strong)]/35'
            }`}
            style={{
              width: `${thumbStyle.width}px`,
              transform: `translate3d(${thumbStyle.left}px, 0, 0)`,
            }}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[6px] transition-[transform,width] duration-[420ms] [transition-timing-function:var(--ease-glide)] will-change-transform ${
              tone === 'orange'
                ? 'bg-[var(--cf-orange)] shadow-[var(--shadow-btn-primary)]'
                : 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
            }`}
            style={{
              width: `${thumbStyle.width}px`,
              transform: `translate3d(${thumbStyle.left}px, 0, 0)`,
            }}
          />
        </>
      )}

      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(node) => {
              btnRefs.current[opt.id] = node;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[6px] whitespace-nowrap shrink-0 transition-colors duration-250 active:translate-y-[0.75px] cursor-pointer ${heightCls} ${
              active
                ? tone === 'orange'
                  ? 'text-white font-medium'
                  : 'text-[var(--gsc-ink-primary)] font-medium'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`font-mono-tabular text-[11px] transition-colors duration-250 ${
                  active && tone === 'orange'
                    ? 'text-white/85'
                    : 'text-[var(--gsc-ink-muted)]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const INERTIAL_SCROLL_EVENT = 'gsc:inertial-scroll-to';

/**
 * 触发最近阻尼滚动容器平滑滑动到目标元素，替代生硬的原生跳转
 */
export function inertialScrollIntoView(
  targetEl: HTMLElement | null,
  offsetPx = 20
) {
  if (!targetEl) return;
  const container = targetEl.closest('[data-inertial-scroll="y"]') as HTMLElement | null;
  if (!container) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const containerRect = container.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - offsetPx;
  container.dispatchEvent(
    new CustomEvent<{ top: number }>(INERTIAL_SCROLL_EVENT, {
      detail: { top: Math.max(0, nextTop) },
    })
  );
}

/**
 * 阻尼惯性滑动 Hook：指数衰减惯性拖尾滚动 + 横向按住拖拽甩动，
 * 避免浏览器异步 scroll 事件打断动画，并自动避让弹窗/内嵌滚动区及 reduce-motion。
 */
export function useInertialScroll(
  ref: React.RefObject<HTMLElement | null>,
  options?: { axis?: 'y' | 'x'; damping?: number; dragThrow?: boolean }
) {
  const axis = options?.axis ?? 'y';
  const damping = options?.damping ?? 5.2;
  const dragThrow = options?.dragThrow ?? false;
  const targetRef = useRef(0);
  const currentRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const ignoreScrollUntilRef = useRef(0);
  const lastTimeRef = useRef(0);

  const isReducedMotion = () =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('reduce-motion'));

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      const el = ref.current;
      if (!el) {
        rafRef.current = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const maxScroll =
        axis === 'y'
          ? Math.max(0, el.scrollHeight - el.clientHeight)
          : Math.max(0, el.scrollWidth - el.clientWidth);

      targetRef.current = Math.max(0, Math.min(maxScroll, targetRef.current));

      const diff = targetRef.current - currentRef.current;
      ignoreScrollUntilRef.current = now + 90;

      if (Math.abs(diff) < 0.2) {
        currentRef.current = targetRef.current;
        if (axis === 'y') el.scrollTop = targetRef.current;
        else el.scrollLeft = targetRef.current;
        rafRef.current = null;
        return;
      }

      const alpha = 1 - Math.exp(-damping * dt);
      currentRef.current += diff * alpha;
      if (axis === 'y') el.scrollTop = currentRef.current;
      else el.scrollLeft = currentRef.current;

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [axis, damping, ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (axis === 'y') {
      el.setAttribute('data-inertial-scroll', 'y');
    }

    const getScrollPos = () => (axis === 'y' ? el.scrollTop : el.scrollLeft);
    targetRef.current = getScrollPos();
    currentRef.current = getScrollPos();

    const hasNestedScrollable = (targetEl: HTMLElement | null, delta: number) => {
      let node = targetEl;
      while (node && node !== el) {
        if (node.tagName === 'TEXTAREA' || node.tagName === 'SELECT') return true;
        const style = window.getComputedStyle(node);
        const overflow = axis === 'y' ? style.overflowY : style.overflowX;
        if (overflow === 'auto' || overflow === 'scroll') {
          const size = axis === 'y' ? node.scrollHeight : node.scrollWidth;
          const client = axis === 'y' ? node.clientHeight : node.clientWidth;
          if (size > client + 1) {
            const pos = axis === 'y' ? node.scrollTop : node.scrollLeft;
            if ((delta < 0 && pos > 0.5) || (delta > 0 && pos + client < size - 0.5)) {
              return true;
            }
          }
        }
        node = node.parentElement;
      }
      return false;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || isReducedMotion()) return;
      const targetEl = e.target as HTMLElement | null;
      if (axis === 'y' && targetEl?.closest('[role="dialog"]')) return;

      const rawDelta =
        axis === 'y'
          ? e.deltaY
          : Math.abs(e.deltaX) > Math.abs(e.deltaY)
          ? e.deltaX
          : e.shiftKey
          ? e.deltaY
          : 0;

      if (Math.abs(rawDelta) < 0.5) return;
      if (hasNestedScrollable(targetEl, rawDelta)) return;

      const lineMult = e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? el.clientHeight : 1;
      const deltaPx = rawDelta * lineMult * 1.15;
      const maxScroll =
        axis === 'y'
          ? Math.max(0, el.scrollHeight - el.clientHeight)
          : Math.max(0, el.scrollWidth - el.clientWidth);

      if (maxScroll <= 0) return;

      const baseTarget = rafRef.current !== null ? targetRef.current : getScrollPos();
      if ((deltaPx < 0 && baseTarget <= 0) || (deltaPx > 0 && baseTarget >= maxScroll)) {
        return;
      }

      e.preventDefault();
      if (rafRef.current === null) {
        const nowPos = getScrollPos();
        currentRef.current = nowPos;
        targetRef.current = nowPos;
      }
      targetRef.current = Math.max(0, Math.min(maxScroll, targetRef.current + deltaPx));
      startLoop();
    };

    const onScroll = () => {
      if (performance.now() < ignoreScrollUntilRef.current) return;
      const pos = getScrollPos();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      currentRef.current = pos;
      targetRef.current = pos;
    };

    const onScrollbarOrKeyInteract = () => {
      ignoreScrollUntilRef.current = 0;
    };

    const onInertialTo = (e: Event) => {
      const detail = (e as CustomEvent<{ top: number }>).detail;
      if (!detail || axis !== 'y') return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const dest = Math.max(0, Math.min(maxScroll, detail.top));
      if (isReducedMotion()) {
        el.scrollTop = dest;
        return;
      }
      if (rafRef.current === null) {
        currentRef.current = el.scrollTop;
      }
      targetRef.current = dest;
      startLoop();
    };

    // 可选横向拖拽甩动惯性（保持正常点击无干扰）
    let pointerDown = false;
    let isDragging = false;
    let suppressClick = false;
    let startPos = 0;
    let lastPos = 0;
    let startScroll = 0;
    let velocity = 0;
    let lastMoveTs = 0;

    const onPointerDown = (e: PointerEvent) => {
      ignoreScrollUntilRef.current = 0;
      if (!dragThrow || axis !== 'x' || e.button !== 0 || isReducedMotion()) return;
      pointerDown = true;
      isDragging = false;
      startPos = e.clientX;
      lastPos = e.clientX;
      startScroll = el.scrollLeft;
      velocity = 0;
      lastMoveTs = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dxTotal = e.clientX - startPos;
      if (!isDragging && Math.abs(dxTotal) > 6) {
        isDragging = true;
        suppressClick = true;
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      }
      if (!isDragging) return;
      const now = performance.now();
      const dt = Math.max(4, now - lastMoveTs);
      const dx = e.clientX - lastPos;
      velocity = -(dx / dt);
      lastPos = e.clientX;
      lastMoveTs = now;
      ignoreScrollUntilRef.current = now + 90;
      const next = startScroll - dxTotal;
      el.scrollLeft = next;
      currentRef.current = el.scrollLeft;
      targetRef.current = el.scrollLeft;
    };

    const onPointerUp = () => {
      if (!pointerDown) return;
      pointerDown = false;
      if (isDragging) {
        isDragging = false;
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        currentRef.current = el.scrollLeft;
        targetRef.current = Math.max(
          0,
          Math.min(maxScroll, el.scrollLeft + velocity * 260)
        );
        startLoop();
        window.setTimeout(() => {
          suppressClick = false;
        }, 50);
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('keydown', onScrollbarOrKeyInteract, { passive: true });
    el.addEventListener(INERTIAL_SCROLL_EVENT, onInertialTo);
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    el.addEventListener('click', onClickCapture, true);

    return () => {
      if (axis === 'y') el.removeAttribute('data-inertial-scroll');
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('keydown', onScrollbarOrKeyInteract);
      el.removeEventListener(INERTIAL_SCROLL_EVENT, onInertialTo);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('click', onClickCapture, true);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [axis, dragThrow, ref, startLoop]);

  const scrollBySmooth = useCallback(
    (delta: number) => {
      const el = ref.current;
      if (!el) return;
      const maxScroll =
        axis === 'y'
          ? Math.max(0, el.scrollHeight - el.clientHeight)
          : Math.max(0, el.scrollWidth - el.clientWidth);
      if (isReducedMotion()) {
        if (axis === 'y') el.scrollTop += delta;
        else el.scrollLeft += delta;
        return;
      }
      if (rafRef.current === null) {
        const nowPos = axis === 'y' ? el.scrollTop : el.scrollLeft;
        currentRef.current = nowPos;
        targetRef.current = nowPos;
      }
      targetRef.current = Math.max(0, Math.min(maxScroll, targetRef.current + delta));
      startLoop();
    },
    [axis, ref, startLoop]
  );

  return { scrollBySmooth };
}

/**
 * 抽屉 / 弹窗进退场生命周期托管：关闭时先播放阻尼退场动画再卸载 DOM
 */
export function useOverlayLifecycle(isOpen: boolean, exitMs = 240) {
  const [mounted, setMounted] = useState(isOpen);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    if (isOpen) {
      setMounted(true);
      if (prefersReduced) {
        setVisible(true);
        return;
      }
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    if (!mounted) return;
    if (prefersReduced) {
      setMounted(false);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, exitMs, mounted]);

  return { mounted, visible };
}

export type TactileToastTone = 'success' | 'tau' | 'info';

interface TactileToastDetail {
  id: number;
  message: string;
  tone: TactileToastTone;
}

const TOAST_EVENT_NAME = 'gsc:tactile-toast';
let tactileToastEnabled = true;

export function setTactileToastEnabled(enabled: boolean) {
  tactileToastEnabled = enabled;
}

/**
 * 全局静默纯视觉确认信号（零声音、阻尼浮出与收起）
 */
export function emitTactileToast(
  message: string,
  tone: TactileToastTone = 'success'
) {
  if (typeof window === 'undefined' || !tactileToastEnabled) return;
  window.dispatchEvent(
    new CustomEvent<TactileToastDetail>(TOAST_EVENT_NAME, {
      detail: { id: Date.now() + Math.random(), message, tone },
    })
  );
}

export const TactileToastHost: React.FC = () => {
  const [toast, setToast] = useState<TactileToastDetail | null>(null);
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<TactileToastDetail>).detail;
      if (!detail) return;
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (unmountTimerRef.current) window.clearTimeout(unmountTimerRef.current);

      setToast(detail);
      requestAnimationFrame(() => setVisible(true));

      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        unmountTimerRef.current = window.setTimeout(() => setToast(null), 260);
      }, 2150);
    };

    window.addEventListener(TOAST_EVENT_NAME, handler);
    return () => {
      window.removeEventListener(TOAST_EVENT_NAME, handler);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (unmountTimerRef.current) window.clearTimeout(unmountTimerRef.current);
    };
  }, []);

  if (!toast) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 px-4"
    >
      <div
        className={`cf-card flex items-center gap-2.5 px-4 py-2 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] transition-all duration-[340ms] [transition-timing-function:var(--ease-glide-lag)] ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-4 scale-[0.96]'
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        {toast.tone === 'tau' ? (
          <Sparkles
            className="h-3.5 w-3.5 text-[var(--gsc-tau)] shrink-0"
            strokeWidth={1.8}
          />
        ) : toast.tone === 'info' ? (
          <Info
            className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0"
            strokeWidth={1.8}
          />
        ) : (
          <Check
            className="h-3.5 w-3.5 text-[var(--gsc-emerald)] shrink-0"
            strokeWidth={2}
          />
        )}
        <span className="whitespace-nowrap">{toast.message}</span>
      </div>
    </div>
  );
};

/**
 * “待确认”伴灵粉标牌（仅在机器待裁决处出现，严格遵循 Zero-Pill 无胶囊规范）
 */
export const PendingMarker: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-tau)] whitespace-nowrap shrink-0">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]" aria-hidden="true" />
      <span>{label ?? t.common.pending}</span>
    </span>
  );
};

/**
 * 220ms 阻尼数字计数动画
 */
export const AnimatedNumber: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === value) return;
    prevRef.current = value;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const duration = 240;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Cubic ease-out for weighted deceleration
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (value - startVal) * eased);
      setDisplay(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
};

/**
 * 成员首字母圆点组（最多 5 个圆点后接 +N）
 */
export const MemberDots: React.FC<{
  members: ClusterMember[];
  users: User[];
  maxVisible?: number;
}> = ({ members, users, maxVisible = 5 }) => {
  const visible = members.slice(0, maxVisible);
  const overflow = members.length - visible.length;

  return (
    <div className="inline-flex items-center -space-x-1.5">
      {visible.map((m, idx) => {
        const u = users.find((user) => user.id === m.userId);
        const initial = u?.initial ?? m.userId.replace('user_', '').slice(0, 1).toUpperCase();
        const bg = u?.color ?? '#475569';
        const title = u ? `${u.name} (${u.roleLabel})` : m.userId;
        return (
          <span
            key={`${m.userId}-${idx}`}
            title={title}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium text-white ring-2 ring-[var(--gsc-surface)]"
            style={{ backgroundColor: bg }}
          >
            {initial}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="inline-flex h-5 px-1.5 items-center justify-center rounded-full bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[10px] font-medium text-[var(--gsc-ink-secondary)] ring-2 ring-[var(--gsc-surface)] tabular-nums">
          +{overflow}
        </span>
      )}
    </div>
  );
};

/**
 * 空态规范组件：高精等距线框插画 + 工程角标准星 + 可执行动词动作
 */
export const EmptyState: React.FC<{
  description: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}> = ({ description, actionLabel, onAction, secondaryLabel, onSecondaryAction }) => (
  <div className="relative flex flex-col sm:flex-row sm:items-center justify-between cf-card p-6 gap-5">
    <CfCornerTicks />
    <div className="space-y-3 min-w-0 relative z-10">
      <p className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton variant="cf-primary" size="sm" onClick={onAction}>
          {actionLabel}
        </ActionButton>
        {secondaryLabel && onSecondaryAction && (
          <ActionButton variant="outline" size="sm" onClick={onSecondaryAction}>
            {secondaryLabel}
          </ActionButton>
        )}
      </div>
    </div>
    <CfTechIllustration variant="empty" className="hidden sm:block relative z-10" />
  </div>
);
