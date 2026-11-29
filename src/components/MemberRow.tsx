import { useEffect, useRef, useState } from 'react';
import { useT } from '../lib/i18n.tsx';
import styles from './member.module.css';

export type MemberRowEntry = { user_id: string; name: string; role: 'view' | 'add' };

const TINTS = ['#456990', '#5a7d5a', '#8a6a4f', '#6b5b8a', '#4f7d84', '#8a5a5a'];

/** Stable per-person tint: same name always gets the same dot colour. */
function tintOf(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return TINTS[hash % TINTS.length];
}

function initial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  /* CJK names read better as the last character; latin names as the first letter. */
  return /^[\u4e00-\u9fff]/.test(trimmed) ? trimmed.slice(-1) : trimmed.slice(0, 1).toUpperCase();
}

/**
 * Team row (G9 T0): a compact stack of member dots under the unit title.
 * Renders nothing when the unit is private (no external shares yet) — a row of
 * empty avatars on every page is noise, and "私有" is a legitimate default state.
 */
export function MemberRow({
  members, max = 5, onRevoke,
}: {
  members: MemberRowEntry[];
  max?: number;
  onRevoke?: (userId: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (members.length === 0) return null;

  const shown = members.slice(0, max);
  const hidden = members.length - shown.length;

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.row}>
        <span className={styles.label}>{t('members.label')}</span>
        {shown.map((m) => (
          <button
            key={m.user_id}
            type="button"
            className={styles.avatar}
            style={{ background: tintOf(m.name) }}
            title={`${m.name} · ${m.role === 'add' ? t('detail.roleAdd') : t('detail.roleView')}`}
            onClick={() => setOpen((v) => !v)}
          >
            {initial(m.name)}
          </button>
        ))}
        {hidden > 0 ? (
          <button type="button" className={styles.more} onClick={() => setOpen((v) => !v)} title={t('members.open')}>
            +{hidden}
          </button>
        ) : (
          <button type="button" className={styles.ghostCount} onClick={() => setOpen((v) => !v)}>
            {t('members.count', { n: members.length })}
          </button>
        )}
      </div>

      {open ? (
        <div className={styles.panel} role="dialog" aria-label={t('members.label')}>
          <div className={styles.panelHead}>
            <span>{t('members.label')}</span>
          </div>
          {members.map((m) => (
            <div key={m.user_id} className={styles.item}>
              <span className={styles.dot} style={{ background: tintOf(m.name) }}>{initial(m.name)}</span>
              <span className={styles.name}>{m.name}</span>
              <span className={styles.role}>{m.role === 'add' ? t('detail.roleAdd') : t('detail.roleView')}</span>
              {onRevoke ? (
                <button type="button" className={styles.revoke} onClick={() => onRevoke(m.user_id)}>
                  {t('detail.revoke')}
                </button>
              ) : null}
            </div>
          ))}
          <div className={styles.panelFoot}>{t('members.hint')}</div>
        </div>
      ) : null}
    </div>
  );
}
