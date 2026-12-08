import { useCallback, useEffect, useState } from 'react';
import * as api from '../services/api.ts';
import { useT } from '../lib/i18n.tsx';
import styles from './views.module.css';
import au from './automations.module.css';

/* AUTOMATIONS_BACKEND_PLAN — the catalog and "your automations" both come from
   the server. Nothing here is local state that pretends to persist. */

const CATEGORY_KEY: Record<api.AutomationDTO['category'], string> = {
  gsc_pipeline: 'auto.cat.gsc',
  news: 'auto.cat.news',
  research: 'auto.cat.research',
  productivity: 'auto.cat.prod',
};

export function AutomationsView({ onAdded }: { onAdded?: () => void }) {
  const t = useT();
  const [templates, setTemplates] = useState<api.AutomationTemplateDTO[]>([]);
  const [mine, setMine] = useState<api.AutomationDTO[]>([]);
  const [category, setCategory] = useState<'all' | api.AutomationDTO['category']>('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [runs, setRuns] = useState<api.AutomationRunDTO[]>([]);
  const [running, setRunning] = useState(false);

  const load = useCallback(() => {
    void api.listAutomationTemplates().then((r) => setTemplates(r.templates)).catch(() => setTemplates([]));
    void api.listAutomations().then((r) => setMine(r.automations)).catch(() => setMine([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const enabledNames = new Set(mine.map((m) => m.name));
  const visible = templates.filter((tpl) => {
    if (category !== 'all' && tpl.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return tpl.name.toLowerCase().includes(q) || tpl.description.toLowerCase().includes(q);
  });
  const active = mine.filter((m) => m.status === 'active').length;

  async function add(templateId: string) {
    setBusy(templateId);
    try {
      await api.createAutomation({ template_id: templateId });
      load();
      onAdded?.();
    } finally { setBusy(''); }
  }

  async function toggle(auto: api.AutomationDTO) {
    setBusy(auto.id);
    try {
      await api.patchAutomation(auto.id, { status: auto.status === 'active' ? 'paused' : 'active' });
      load();
    } finally { setBusy(''); }
  }

  async function runNow(auto: api.AutomationDTO) {
    setOpenId(auto.id);
    setRunning(true);
    try {
      const r = await api.runAutomationNow(auto.id);
      setRuns((prev) => [r.run, ...prev.filter((x) => x.id !== r.run.id)]);
      load();
    } finally { setRunning(false); }
  }

  async function openRuns(auto: api.AutomationDTO) {
    setOpenId(auto.id);
    const r = await api.listAutomationRuns(auto.id).catch(() => ({ ok: true as const, runs: [] }));
    setRuns(r.runs);
  }

  const current = mine.find((m) => m.id === openId);

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{t('nav.automations')}</h1>
      <p className={styles.pageSub}>{t('auto.lead')}</p>

      <div className={au.statRow}>
        <span>{mine.length} {t('auto.count')} · {active} {t('auto.active')}</span>
      </div>

      <div className={au.toolbar}>
        <input
          className={au.search}
          placeholder={t('auto.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={au.tabs}>
          {(['all', 'gsc_pipeline', 'news', 'research', 'productivity'] as const).map((c) => (
            <button
              key={c}
              type="button"
              className={`${au.tab} ${category === c ? au.tabOn : ''}`}
              onClick={() => setCategory(c)}
            >
              {c === 'all' ? t('auto.cat.all') : t(CATEGORY_KEY[c])}
            </button>
          ))}
        </div>
      </div>

      {mine.length > 0 ? (
        <section className={au.mineBlock}>
          <h2 className={styles.sectionTitle}>{t('auto.mine')}</h2>
          <div className={au.mineList}>
            {mine.map((m) => (
              <div key={m.id} className={au.mineRow}>
                <span className={au.mineName}>{m.name}</span>
                <span className={au.mineMeta}>
                  {m.last_run_at ? t('auto.lastRun').replace('{t}', m.last_run_at.slice(5, 16).replace('T', ' ')) : t('auto.never')}
                  {' · '}{m.proposal_count} {t('auto.proposals')}
                </span>
                <div className={au.mineActions}>
                  <button type="button" className={au.ghost} disabled={busy === m.id} onClick={() => void toggle(m)}>
                    {m.status === 'active' ? t('auto.pause') : t('auto.resume')}
                  </button>
                  <button type="button" className={au.ghost} onClick={() => void openRuns(m)}>{t('auto.logs')}</button>
                  <button type="button" className={au.primary} disabled={running} onClick={() => void runNow(m)}>
                    {t('auto.runNow')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className={styles.sectionTitle}>{t('auto.catalog')}</h2>
        <div className={au.grid}>
          {visible.map((tpl) => {
            const added = enabledNames.has(tpl.name);
            return (
              <div key={tpl.id} className={au.card}>
                <div className={au.cardHead}>
                  <span className={au.badge} style={{ background: tpl.tint }} />
                  <span className={au.cardTitle}>{tpl.name}</span>
                </div>
                <p className={au.cardDesc}>{tpl.description}</p>
                <div className={au.cardFoot}>
                  <span className={au.cardMeta}>{tpl.schedule_label}</span>
                  <button
                    type="button"
                    className={added ? au.ghost : au.primary}
                    disabled={added || busy === tpl.id}
                    onClick={() => void add(tpl.id)}
                  >
                    {added ? t('auto.added') : t('auto.add')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {current ? (
        <section className={au.runsBlock}>
          <h2 className={styles.sectionTitle}>{current.name} · {t('auto.logs')}</h2>
          {runs.length === 0 ? <p className={styles.hint}>{t('auto.noRuns')}</p> : (
            <div className={au.runList}>
              {runs.map((run) => (
                <div key={run.id} className={au.runRow}>
                  <div className={au.runHead}>
                    <span className={au.runStatus} data-status={run.status}>{run.status}</span>
                    <span className={au.mineMeta}>{run.started_at.slice(5, 16).replace('T', ' ')}</span>
                  </div>
                  <ol className={au.steps}>
                    {run.steps.map((s, i) => <li key={`${run.id}-${i}`}>{s}</li>)}
                  </ol>
                  {run.proposal_id ? (
                    <a className={au.proposalLink} href={`/overview?proposal=${encodeURIComponent(run.proposal_id)}`}>
                      {t('auto.gotoProposal')} →
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
