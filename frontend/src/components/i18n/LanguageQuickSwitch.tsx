import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { AppLanguageMode } from '../../types/gsc';
import { detectBrowserLanguage } from '../../utils/time';
import { emitTactileToast } from '../ui/Primitives';

interface LanguageQuickSwitchProps {
  compact?: boolean;
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  className?: string;
}

export const LanguageQuickSwitch: React.FC<LanguageQuickSwitchProps> = ({
  compact = false,
  align = 'right',
  direction = 'down',
  className = '',
}) => {
  const store = useGscStore();
  const { t, language } = useI18n();
  const mode: AppLanguageMode = store.settings.languageMode ?? language;
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const detected = detectBrowserLanguage();
  const resolvedLabel =
    detected === 'en-US'
      ? t.lang.enUS
      : detected === 'zh-TW'
      ? t.lang.zhTW
      : t.lang.zhCN;

  const triggerShortLabel =
    mode === 'auto'
      ? `${t.lang.autoShort} · ${
          language === 'en-US'
            ? t.lang.enUSShort
            : language === 'zh-TW'
            ? t.lang.zhTWShort
            : t.lang.zhCNShort
        }`
      : mode === 'en-US'
      ? t.lang.enUSShort
      : mode === 'zh-TW'
      ? t.lang.zhTWShort
      : t.lang.zhCNShort;

  const options: Array<{
    id: AppLanguageMode;
    label: string;
    sub?: string;
    toast: string;
  }> = [
    {
      id: 'auto',
      label: t.lang.autoOption,
      sub: resolvedLabel,
      toast:
        detected === 'en-US'
          ? 'Language synced to browser (English)'
          : detected === 'zh-TW'
          ? '已切換為跟隨瀏覽器（繁體中文）'
          : '已切换为跟随浏览器（简体中文）',
    },
    {
      id: 'zh-CN',
      label: t.lang.zhCN,
      toast: '已切换为简体中文',
    },
    {
      id: 'zh-TW',
      label: t.lang.zhTW,
      toast: '已切換為繁體中文',
    },
    {
      id: 'en-US',
      label: t.lang.enUS,
      toast: 'Language switched to English',
    },
  ];

  return (
    <div ref={wrapRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.lang.switcherLabel}
        title={t.lang.switcherLabel}
        className={`gsc-machined-keycap inline-flex items-center gap-1.5 rounded-[8px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-8 px-2.5 text-[12px]' : 'h-9 px-3 text-[12.5px]'
        }`}
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={1.9} />
        <span>{triggerShortLabel}</span>
        <ChevronDown
          className={`h-3 w-3 text-[var(--gsc-ink-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={2}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.lang.switcherLabel}
          className={`cf-card gsc-row-drop-in absolute z-50 w-52 p-1.5 space-y-0.5 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          {options.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  gscActions.updateSettings({ languageMode: opt.id });
                  emitTactileToast(opt.toast, 'info');
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                    : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                <span className="min-w-0 truncate">
                  <span>{opt.label}</span>
                  {opt.sub && (
                    <span className="ml-1.5 text-[11px] font-normal text-[var(--gsc-ink-muted)]">
                      · {opt.sub}
                    </span>
                  )}
                </span>
                {active && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={2.3} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
