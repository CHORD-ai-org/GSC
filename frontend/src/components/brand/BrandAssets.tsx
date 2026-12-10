import React from 'react';
import tauSpiritImg from '../../assets/brand/tau-spirit.png';
import gammaSpiritImg from '../../assets/brand/gamma-spirit.png';
import { pickLang, useI18n } from '../../i18n/locale';

interface LogoProps {
  height?: number;
  className?: string;
}

/**
 * GSC 几何方块字标（依据 PDF 规格嵌入原图 1:1 矢量化，透明底、无描边无投影，最小高度 20pt）
 */
export const GSCLogo: React.FC<LogoProps> = ({ height = 22, className = '' }) => {
  const safeHeight = Math.max(20, height);
  const width = Math.round((safeHeight * 299) / 157);
  return (
    <svg
      width={width}
      height={safeHeight}
      viewBox="0 0 299 157"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="GSC"
    >
      <path
        fill="currentColor"
        d="M0 0H115V41H41V116H97V72H134V116H184V83H140V40H184V0H299V41H227V116H299V157H0V0Z"
      />
    </svg>
  );
};

interface SpiritProps {
  size?: number;
  className?: string;
}

/**
 * 伴灵 Tau（主）：直接引用规格 PDF 内嵌高分辨率透明 PNG 资产。用于引导、空态、思考态。
 */
export const TauSpirit: React.FC<SpiritProps> = ({ size = 56, className = '' }) => {
  const { language } = useI18n();
  return (
    <img
      src={tauSpiritImg}
      alt={pickLang(language, {
        'zh-CN': '伴灵 Tau',
        'zh-TW': '伴靈 Tau',
        'en-US': 'Companion Tau',
      })}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
      draggable={false}
    />
  );
};

/**
 * 伴灵 Gamma（备）：直接引用规格 PDF 内嵌高分辨率透明 PNG 资产，用于“另一个视角”场景。
 */
export const GammaSpirit: React.FC<SpiritProps> = ({ size = 52, className = '' }) => {
  const { language } = useI18n();
  return (
    <img
      src={gammaSpiritImg}
      alt={pickLang(language, {
        'zh-CN': '伴灵 Gamma',
        'zh-TW': '伴靈 Gamma',
        'en-US': 'Companion Gamma',
      })}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
      draggable={false}
    />
  );
};

/**
 * 三枚渐变光球（Chat 思考态，替代转圈骨架）
 */
export const ThinkingOrbs: React.FC<{ label?: string }> = ({ label }) => {
  const { language } = useI18n();
  const effectiveLabel =
    label ??
    pickLang(language, {
      'zh-CN': 'Tau 正在整理提案…',
      'zh-TW': 'Tau 正在整理提案…',
      'en-US': 'Tau is preparing a proposal…',
    });
  return (
    <div className="inline-flex items-center gap-3 py-1" role="status" aria-live="polite">
      <div className="flex items-center gap-1.5">
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #f79fc3, var(--gsc-tau))',
          }}
        />
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #f3a8c7, #b56888)',
          }}
        />
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #d8d8d8, #777777)',
          }}
        />
      </div>
      <span className="text-[12px] text-[var(--gsc-ink-muted)]">{effectiveLabel}</span>
    </div>
  );
};
