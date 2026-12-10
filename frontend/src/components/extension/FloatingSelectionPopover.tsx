import React from 'react';
import { Check, Highlighter, PanelRight, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { formatLocalizedNumber } from '../../utils/time';

export interface FloatingSelectionAnchor {
  x: number;
  y: number;
  text: string;
}

interface FloatingSelectionPopoverProps {
  anchor: FloatingSelectionAnchor | null;
  justSaved: boolean;
  activeContextLabel: string;
  onQuickSave: () => void;
  onSendToPanel: () => void;
  onDismiss: () => void;
}

export const FloatingSelectionPopover: React.FC<FloatingSelectionPopoverProps> = ({
  anchor,
  justSaved,
  activeContextLabel,
  onQuickSave,
  onSendToPanel,
  onDismiss,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);

  if (!anchor) return null;

  return (
    <div
      role="toolbar"
      aria-label={L({
        'zh-CN': '网页划词快捷采集浮窗',
        'zh-TW': '網頁劃詞快捷採集浮窗',
        'en-US': 'Quick selection capture toolbar',
      })}
      onMouseDown={(e) => e.preventDefault()}
      style={{
        left: `${anchor.x}px`,
        top: `${anchor.y}px`,
      }}
      className="gsc-glass-popover gsc-popover-enter fixed z-50 flex items-center gap-1 rounded-[10px] border border-[var(--gsc-border)] px-1.5 py-1 text-[12px]"
    >
      <span className="px-2 font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] whitespace-nowrap">
        {L({
          'zh-CN': `${formatLocalizedNumber(anchor.text.length, language)} 字`,
          'zh-TW': `${formatLocalizedNumber(anchor.text.length, language)} 字`,
          'en-US': `${formatLocalizedNumber(anchor.text.length, language)} chars`,
        })}
      </span>

      <span className="h-3.5 w-[1px] bg-[var(--gsc-border)]" aria-hidden="true" />

      {justSaved ? (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium text-[var(--gsc-emerald)] whitespace-nowrap">
          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>
            {L({
              'zh-CN': `已摘录至 ${activeContextLabel}`,
              'zh-TW': `已摘錄至 ${activeContextLabel}`,
              'en-US': `Clipped to ${activeContextLabel}`,
            })}
          </span>
        </span>
      ) : (
        <>
          <button
            type="button"
            onClick={onQuickSave}
            className="cf-keycap inline-flex items-center gap-1.5 rounded-[7px] bg-gradient-to-b from-[#ff8f33] to-[var(--cf-orange)] px-2.5 py-1 text-[11.5px] font-medium text-white shadow-[var(--shadow-btn-primary)] hover:brightness-[1.05] cursor-pointer whitespace-nowrap"
          >
            <Highlighter className="h-3 w-3 shrink-0" strokeWidth={2} />
            <span>
              {L({
                'zh-CN': '直接摘录',
                'zh-TW': '直接摘錄',
                'en-US': 'Quick Clip',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={onSendToPanel}
            className="cf-keycap inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/80 cursor-pointer whitespace-nowrap"
          >
            <PanelRight className="h-3 w-3 text-[var(--gsc-ink-secondary)]" strokeWidth={1.8} />
            <span>
              {L({
                'zh-CN': '送入面板',
                'zh-TW': '送入面板',
                'en-US': 'Send to Panel',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={L({
              'zh-CN': '关闭划词浮窗',
              'zh-TW': '關閉劃詞浮窗',
              'en-US': 'Close selection toolbar',
            })}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/70 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-3 w-3" strokeWidth={1.8} />
          </button>
        </>
      )}
    </div>
  );
};
