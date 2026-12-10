import React, { useId, useState } from 'react';

export type TechIllustrationVariant =
  | 'empty'
  | 'adjudication'
  | 'sync'
  | 'onboarding'
  | 'canvas';

/**
 * 建筑级四角工程准星刻度（纯线框几何点缀，无冗余文字）
 */
export const CfCornerTicks: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
    <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-[var(--gsc-border-strong)] rounded-tl-[2px]" />
    <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-[var(--gsc-border-strong)] rounded-tr-[2px]" />
    <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-[var(--gsc-border-strong)] rounded-bl-[2px]" />
    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-[var(--gsc-border-strong)] rounded-br-[2px]" />
  </div>
);

/**
 * Cloudflare 风格高精多平面轴测技术插画（含渐变光照、层叠景深与双主题自适应）
 */
export const CfTechIllustration: React.FC<{
  variant: TechIllustrationVariant;
  className?: string;
}> = ({ variant, className = '' }) => {
  const uid = useId().replace(/:/g, '');

  switch (variant) {
    case 'adjudication':
      // 三平面轴测裁决链路：原始输入板 -> Tau 隔离玻璃层 -> 已验证事实晶体
      return (
        <svg
          viewBox="0 0 380 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-full max-w-[380px] h-auto ${className}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-plate`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--gsc-surface)" />
              <stop offset="100%" stopColor="var(--gsc-surface-muted)" />
            </linearGradient>
            <linearGradient id={`${uid}-tau-beam`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--gsc-border-strong)" />
              <stop offset="100%" stopColor="var(--gsc-tau)" />
            </linearGradient>
            <linearGradient id={`${uid}-cf-beam`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--gsc-tau)" />
              <stop offset="100%" stopColor="var(--cf-orange)" />
            </linearGradient>
            <radialGradient id={`${uid}-glow-tau`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--gsc-tau)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--gsc-tau)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-glow-cf`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--cf-orange)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Isometric Base Grid */}
          <path
            d="M24 90H356M48 76H332"
            stroke="var(--gsc-border)"
            strokeWidth="0.75"
            strokeDasharray="2 4"
          />

          {/* Ambient Glow Halos */}
          <circle cx="190" cy="56" r="46" fill={`url(#${uid}-glow-tau)`} />
          <circle cx="316" cy="56" r="42" fill={`url(#${uid}-glow-cf)`} />

          {/* Optical Filament Links */}
          <path
            d="M104 56C118 56 120 56 134 56"
            stroke={`url(#${uid}-tau-beam)`}
            strokeWidth="1.75"
            strokeDasharray="3 3"
          />
          <path
            d="M244 56C258 56 260 56 274 56"
            stroke={`url(#${uid}-cf-beam)`}
            strokeWidth="1.75"
            strokeDasharray="3 3"
          />
          <circle cx="134" cy="56" r="3" fill="var(--gsc-tau)" />
          <circle cx="274" cy="56" r="3" fill="var(--cf-orange)" />

          {/* Node 1: Layered Raw Fragment Stack */}
          <rect
            x="22"
            y="34"
            width="80"
            height="52"
            rx="6"
            fill="var(--gsc-surface-muted)"
            stroke="var(--gsc-border)"
            strokeWidth="1"
          />
          <rect
            x="16"
            y="26"
            width="84"
            height="54"
            rx="6"
            fill={`url(#${uid}-plate)`}
            stroke="var(--gsc-border-strong)"
            strokeWidth="1.25"
          />
          <line x1="28" y1="40" x2="62" y2="40" stroke="var(--gsc-ink-muted)" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="28" y1="51" x2="86" y2="51" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="28" y1="62" x2="72" y2="62" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="84" cy="40" r="2.5" fill="var(--cf-blue)" />

          {/* Node 2: Calibrated Quarantine Layer (Tau) */}
          <rect
            x="140"
            y="24"
            width="104"
            height="68"
            rx="7"
            fill="var(--gsc-surface-muted)"
            stroke="var(--gsc-tau)"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <rect
            x="134"
            y="16"
            width="108"
            height="70"
            rx="7"
            fill={`url(#${uid}-plate)`}
            stroke="var(--gsc-tau)"
            strokeWidth="1.5"
          />
          <circle cx="150" cy="31" r="3.5" fill="var(--gsc-tau)" />
          <line x1="160" y1="31" x2="224" y2="31" stroke="var(--gsc-ink-primary)" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="146" y1="46" x2="228" y2="46" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="146" y1="55" x2="206" y2="55" stroke="var(--gsc-border)" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="146" y="66" width="34" height="10" rx="3" fill="var(--gsc-tau-soft)" stroke="var(--gsc-tau)" strokeWidth="1" />
          <rect x="186" y="66" width="34" height="10" rx="3" fill="var(--gsc-surface)" stroke="var(--gsc-border-strong)" strokeWidth="1" />

          {/* Node 3: Verified Fact Store (Cloudflare Orange) */}
          <rect
            x="280"
            y="34"
            width="80"
            height="52"
            rx="6"
            fill="var(--gsc-surface-muted)"
            stroke="var(--cf-orange)"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <rect
            x="274"
            y="26"
            width="84"
            height="54"
            rx="6"
            fill={`url(#${uid}-plate)`}
            stroke="var(--cf-orange)"
            strokeWidth="1.5"
          />
          <rect x="286" y="40" width="24" height="24" rx="5" fill="var(--cf-orange-soft)" stroke="var(--cf-orange)" strokeWidth="1" />
          <path
            d="M293 52L297 56L305 47"
            stroke="var(--cf-orange)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="318" y1="45" x2="346" y2="45" stroke="var(--gsc-ink-primary)" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="318" y1="55" x2="340" y2="55" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'sync':
      // 多平面边缘接入与护照导出拓扑
      return (
        <svg
          viewBox="0 0 280 76"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-[240px] h-auto shrink-0 ${className}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sync-hub`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--gsc-surface)" />
              <stop offset="100%" stopColor="var(--gsc-surface-muted)" />
            </linearGradient>
            <radialGradient id={`${uid}-sync-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--cf-orange)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="140" cy="38" r="36" fill={`url(#${uid}-sync-glow)`} />
          <path
            d="M62 21C88 21 92 38 112 38M62 55C88 55 92 38 112 38M168 38H218"
            stroke="var(--gsc-border-strong)"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <rect x="12" y="10" width="50" height="22" rx="5" fill={`url(#${uid}-sync-hub)`} stroke="var(--gsc-border-strong)" strokeWidth="1.25" />
          <circle cx="22" cy="21" r="2.75" fill="var(--gsc-emerald)" />
          <line x1="30" y1="21" x2="52" y2="21" stroke="var(--gsc-ink-muted)" strokeWidth="1.5" strokeLinecap="round" />

          <rect x="12" y="44" width="50" height="22" rx="5" fill={`url(#${uid}-sync-hub)`} stroke="var(--gsc-border-strong)" strokeWidth="1.25" />
          <circle cx="22" cy="55" r="2.75" fill="var(--cf-blue)" />
          <line x1="30" y1="55" x2="52" y2="55" stroke="var(--gsc-ink-muted)" strokeWidth="1.5" strokeLinecap="round" />

          {/* Stacked Hub */}
          <rect x="116" y="21" width="52" height="40" rx="6" fill="var(--gsc-surface-muted)" stroke="var(--cf-orange)" strokeOpacity="0.35" strokeWidth="1" />
          <rect x="112" y="16" width="56" height="42" rx="6" fill={`url(#${uid}-sync-hub)`} stroke="var(--cf-orange)" strokeWidth="1.5" />
          <rect x="124" y="26" width="32" height="4" rx="2" fill="var(--cf-orange)" />
          <rect x="124" y="35" width="22" height="3" rx="1.5" fill="var(--gsc-border-strong)" />
          <rect x="124" y="42" width="28" height="3" rx="1.5" fill="var(--gsc-border-strong)" />

          {/* Passport Plate */}
          <rect x="218" y="18" width="50" height="40" rx="6" fill={`url(#${uid}-sync-hub)`} stroke="var(--cf-blue)" strokeWidth="1.35" />
          <line x1="228" y1="30" x2="256" y2="30" stroke="var(--cf-blue)" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="228" y1="38" x2="250" y2="38" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="228" y1="45" x2="244" y2="45" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'onboarding':
      // 坐标汇聚为结构化画像流水线
      return (
        <svg
          viewBox="0 0 260 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-[240px] h-auto ${className}`}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-onb-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--gsc-tau)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--gsc-tau)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="130" cy="32" r="32" fill={`url(#${uid}-onb-glow)`} />
          <path d="M56 32H102M158 32H204" stroke="var(--gsc-border-strong)" strokeWidth="1.25" strokeDasharray="3 3" />
          <rect x="12" y="16" width="44" height="32" rx="6" fill="var(--gsc-surface)" stroke="var(--gsc-border-strong)" strokeWidth="1.25" />
          <circle cx="25" cy="32" r="3.5" fill="var(--cf-blue)" />
          <line x1="34" y1="32" x2="46" y2="32" stroke="var(--gsc-ink-muted)" strokeWidth="1.5" strokeLinecap="round" />

          <rect x="102" y="13" width="56" height="38" rx="6" fill="var(--gsc-surface)" stroke="var(--gsc-tau)" strokeWidth="1.5" />
          <circle cx="121" cy="32" r="4" fill="var(--gsc-tau)" />
          <circle cx="139" cy="32" r="4" fill="var(--cf-orange)" />

          <rect x="204" y="16" width="44" height="32" rx="6" fill="var(--gsc-surface)" stroke="var(--cf-orange)" strokeWidth="1.5" />
          <path d="M218 32L224 38L235 26" stroke="var(--cf-orange)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'canvas':
      return (
        <svg
          viewBox="0 0 180 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-[160px] h-auto ${className}`}
          aria-hidden="true"
        >
          <path d="M40 30L90 12L140 30L90 48Z" stroke="var(--cf-orange)" strokeWidth="1.5" fill="var(--cf-orange-soft)" />
          <circle cx="90" cy="12" r="3" fill="var(--cf-orange)" />
          <circle cx="140" cy="30" r="3" fill="var(--cf-blue)" />
          <circle cx="90" cy="48" r="3" fill="var(--gsc-tau)" />
          <circle cx="40" cy="30" r="3" fill="var(--gsc-emerald)" />
        </svg>
      );

    case 'empty':
    default:
      return (
        <svg
          viewBox="0 0 156 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-[136px] h-auto shrink-0 ${className}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-emp-plate`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--gsc-surface)" />
              <stop offset="100%" stopColor="var(--gsc-surface-muted)" />
            </linearGradient>
            <radialGradient id={`${uid}-emp-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--cf-orange)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="122" cy="44" r="32" fill={`url(#${uid}-emp-glow)`} />
          {/* Background Ghost Layer */}
          <rect
            x="16"
            y="22"
            width="76"
            height="50"
            rx="6"
            fill="var(--gsc-surface-muted)"
            stroke="var(--gsc-border)"
            strokeWidth="1"
          />
          {/* Foreground Card Plate */}
          <rect
            x="10"
            y="14"
            width="78"
            height="52"
            rx="6"
            fill={`url(#${uid}-emp-plate)`}
            stroke="var(--gsc-border-strong)"
            strokeWidth="1.25"
          />
          <line x1="22" y1="28" x2="58" y2="28" stroke="var(--gsc-ink-muted)" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="22" y1="39" x2="74" y2="39" stroke="var(--gsc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="22" y1="49" x2="52" y2="49" stroke="var(--gsc-border)" strokeWidth="1.5" strokeLinecap="round" />

          <path d="M88 41H108" stroke="var(--cf-orange)" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect
            x="108"
            y="24"
            width="34"
            height="34"
            rx="6"
            fill={`url(#${uid}-emp-plate)`}
            stroke="var(--cf-orange)"
            strokeWidth="1.5"
          />
          <circle cx="125" cy="41" r="4" fill="var(--cf-orange)" />
        </svg>
      );
  }
};

/**
 * 定制生成的 Cloudflare 工业精密配图画框（含对比遮罩、内高光框与零破图兜底）
 */
export const CfFramedArtwork: React.FC<{
  src: string;
  alt: string;
  caption?: string;
  fallbackVariant?: TechIllustrationVariant;
  className?: string;
}> = ({ src, alt, caption, fallbackVariant = 'adjudication', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`relative overflow-hidden rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-5 flex flex-col items-center justify-center ${className}`}
      >
        <CfCornerTicks />
        <CfTechIllustration variant={fallbackVariant} />
        {caption && (
          <div className="mt-2 text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
            {caption}
          </div>
        )}
      </div>
    );
  }

  return (
    <figure
      className={`group relative overflow-hidden rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-card)] ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
      />
      {/* Specular inner rim overlay */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[8px]"
        style={{
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12)',
        }}
        aria-hidden="true"
      />
      {caption && (
        <figcaption
          className="pointer-events-none absolute inset-x-0 bottom-0 px-3.5 py-2.5 text-[11px] font-mono-tabular text-white/90"
          style={{
            background:
              'linear-gradient(to top, rgba(9, 9, 11, 0.82) 0%, rgba(9, 9, 11, 0.36) 65%, transparent 100%)',
          }}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

/**
 * Cloudflare 风格结构化分段光带刻度条（带内凹轨道与发光高光端帽）
 */
export const CoverageMeter: React.FC<{
  value: number;
  max: number;
  accent?: 'orange' | 'blue' | 'tau' | 'emerald';
  className?: string;
}> = ({ value, max, accent = 'orange', className = '' }) => {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const fillVar =
    accent === 'tau'
      ? 'var(--gsc-tau)'
      : accent === 'blue'
      ? 'var(--cf-blue)'
      : accent === 'emerald'
      ? 'var(--gsc-emerald)'
      : 'var(--cf-orange)';

  return (
    <div
      className={`relative h-2 w-full rounded-[3px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] overflow-hidden ${className}`}
      style={{ boxShadow: 'var(--gsc-well-inset)' }}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={safeMax}
    >
      <div
        className="h-full rounded-[2px] transition-[width] duration-[480ms] [transition-timing-function:var(--ease-glide-lag)] relative"
        style={{
          width: `${pct}%`,
          backgroundColor: value > 0 ? fillVar : 'transparent',
          boxShadow:
            value > 0
              ? 'inset 0 1px 0 rgba(255, 255, 255, 0.32)'
              : undefined,
        }}
      />
    </div>
  );
};
