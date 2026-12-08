import { useCallback, useEffect, useState } from 'react';
import * as api from '../services/api.ts';
import { useT } from '../lib/i18n.tsx';
import styles from './views.module.css';
import rd from './recentDrawer.module.css';

/* AUTOMATIONS_BACKEND_PLAN B4 — the Recent drawer reads /api/recent, so it
   shows the same visibility-scoped data as every other list. */

const SCOPES = ['all', 'raw', 'object', 'cluster', 'context'] as const;
type Scope = (typeof SCOPES)[number];

const SCOPE_KEY: Record<Scope, string> = {
  all: 'recent.scope.all',
  raw: 'recent.scope.raw',
  object: 'recent.scope.object',
  cluster: 'recent.scope.cluster',
  context: 'recent.scope.context',
};

export function RecentDrawer({
  open,
  onClose,
  onOpenEntry,
  onMention,
}: {
  open: boolean;
  onClose: () => void;
  onOpenEntry: (entry: api.RecentEntryDTO) => void;
  onMention: (entry: api.RecentEntryDTO) => void;
}) {
  const t = useT();
  const [scope, setScope] = useState<Scope>('all');
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<api.RecentEntryDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    void api.listRecent({ scope, limit: 30 })
      .then((r) => setEntries(r.recent))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [scope]);

  useEffect(() => { if (open) load(); }, [open, load]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const shown = entries.filter((e) =>
    !query.trim() || e.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <div className={`${rd.mask} ${open ? rd.maskOn : ''}`} onClick={onClose} />
      <aside className={`${rd.panel} ${open ? rd.panelOn : ''}`} aria-hidden={!open}>
        <div className={rd.head}>
          <span className={rd.title}>{t('nav.recently')}</span>
          <button type="button" className={rd.close} onClick={onClose} aria-label="close">×</button>
        </div>
        <input
          className={rd.search}
          placeholder={t('recent.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={rd.tabs}>
          {SCOPES.map((s) => (
            <button key={s} type="button" className={`${rd.tab} ${scope === s ? rd.tabOn : ''}`} onClick={() => setScope(s)}>
              {t(SCOPE_KEY[s])}
            </button>
          ))}
        </div>
        <div className={rd.list}>
          {loading ? <p className={styles.hint}>{t('recent.loading')}</p> : null}
          {!loading && shown.length === 0 ? <p className={styles.hint}>{t('recent.empty')}</p> : null}
          {shown.map((e) => (
            <div key={`${e.kind}:${e.id}`} className={rd.row}>
              <button type="button" className={rd.rowMain} onClick={() => onOpenEntry(e)}>
                <span className={rd.kind}>{e.kind}</span>
                <span className={rd.rowTitle}>{e.title}</span>
                <span className={rd.time}>{e.updated_at.slice(5, 16).replace('T', ' ')}</span>
              </button>
              <button type="button" className={rd.mention} title={t('recent.mention')} onClick={() => onMention(e)}>@</button>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
