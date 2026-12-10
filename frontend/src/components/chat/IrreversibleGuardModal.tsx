import React, { useState } from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { ActionButton } from '../ui/Primitives';

interface IrreversibleGuardModalProps {
  open: boolean;
  title: string;
  targetLabel: string;
  impactDescription: string;
  confirmButtonLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const IrreversibleGuardModal: React.FC<IrreversibleGuardModalProps> = ({
  open,
  title,
  targetLabel,
  impactDescription,
  confirmButtonLabel,
  onCancel,
  onConfirm,
}) => {
  const { language, t } = useI18n();
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  const resolvedConfirmLabel =
    confirmButtonLabel ??
    pickLang(language, {
      'zh-CN': '确认执行不可逆操作',
      'zh-TW': '確認執行不可逆操作',
      'en-US': 'Confirm irreversible action',
    });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="irreversible-guard-title"
    >
      <div
        className="cf-card w-full max-w-[460px] p-5 space-y-4 bg-[var(--gsc-surface)]"
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--gsc-crimson-soft)] text-[var(--gsc-crimson)]">
              <ShieldAlert className="h-4 w-4" strokeWidth={2} />
            </div>
            <div>
              <h3
                id="irreversible-guard-title"
                className="text-[14.5px] font-semibold text-[var(--gsc-ink-primary)]"
              >
                {title}
              </h3>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                {pickLang(language, {
                  'zh-CN': '不可逆动作二次确认守卫 · V3.3 Task-State VM',
                  'zh-TW': '不可逆動作二次確認守衛 · V3.3 Task-State VM',
                  'en-US': 'Irreversible Action Guard · V3.3 Task-State VM',
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setChecked(false);
              onCancel();
            }}
            className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-[10px] border border-[var(--gsc-crimson)]/35 bg-[var(--gsc-crimson-soft)]/50 p-3.5 space-y-2 text-[12.5px]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--gsc-crimson)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {pickLang(language, {
                'zh-CN': `目标操作：${targetLabel}`,
                'zh-TW': `目標操作：${targetLabel}`,
                'en-US': `Target action: ${targetLabel}`,
              })}
            </span>
          </div>
          <p className="text-[var(--gsc-ink-secondary)] leading-relaxed">
            {impactDescription}
          </p>
        </div>

        <label className="flex items-start gap-2.5 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3 py-2.5 cursor-pointer text-[12.5px]">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--gsc-crimson)] cursor-pointer"
          />
          <span className="text-[var(--gsc-ink-primary)] leading-snug">
            {pickLang(language, {
              'zh-CN': '我已核对影响范围，理解该步骤执行后无法通过普通步骤撤销直接复原',
              'zh-TW': '我已核對影響範圍，理解該步驟執行後無法透過普通步驟撤銷直接復原',
              'en-US':
                'I have verified the impact scope and understand this step cannot be undone via a standard step rollback.',
            })}
          </span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-1">
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => {
              setChecked(false);
              onCancel();
            }}
          >
            {t.common.cancel}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="danger"
            disabled={!checked}
            onClick={() => {
              setChecked(false);
              onConfirm();
            }}
          >
            {resolvedConfirmLabel}
          </ActionButton>
        </div>
      </div>
    </div>
  );
};
