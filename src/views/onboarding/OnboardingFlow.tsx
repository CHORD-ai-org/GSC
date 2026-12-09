import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './onboarding.module.css';
import { listProposals, resolveProposal, rejectProposalsBulk } from '../../services/api.ts';
import { PROFILE_DEFINITION_ID } from '../../lib/tags.ts';
import type { ProposalDTO } from '../../lib/proposals.ts';

type Step = 1 | 2 | 3 | 4;

/** D-160：画像维度 → 中文标签（校准一问里显示）。 */
const DIM_LABEL: Record<string, string> = {
  work: '工作方式', preference: '偏好', boundary: '边界', motivation: '动机', domain: '领域',
};

/** 从提案 rationale 里取出画像元信息（维度 / 置信度 / 为什么问 / 证据引文）。 */
function profileMeta(p: ProposalDTO): { dimension: string; confidence: string; why: string; quotes: string[] } {
  try {
    const j = JSON.parse(p.rationale || '{}') as {
      profile?: { dimension?: string; confidence?: string; why?: string; evidence?: { quote?: string }; evidences?: { quote?: string }[] };
      why?: string;
    };
    const pr = j.profile ?? {};
    const quotes = (pr.evidences ?? []).map((e) => e.quote ?? '').filter(Boolean);
    if (quotes.length === 0 && pr.evidence?.quote) quotes.push(pr.evidence.quote);
    return { dimension: pr.dimension ?? '', confidence: pr.confidence ?? '', why: pr.why || j.why || '', quotes };
  } catch {
    return { dimension: '', confidence: '', why: '', quotes: [] };
  }
}


const SOURCE_LOGOS = [
  { id: 'x', label: 'X', live: true },
  { id: 'github', label: 'GitHub', live: true },
  { id: 'bookmarks', label: '书签' },
  { id: 'ideas', label: '灵感' },
  { id: 'omega', label: '知识库' },
];

const MAX_ONBOARDING_CAPTURES = 10;

const NOTE_STEPS = [
  { at: 0, text: '正在构建你的初始用户画像', spin: true },
  { at: 1400, text: '已完成', done: true },
  { at: 2200, text: '容我向你介绍你的新伙伴——', spin: false },
];

/**
 * G8 初始用户画像三屏（原型还原）：源连接 → Meta User Profile 合成+Tau 命名 → 引导。
 * 独立壳层（无侧栏）；语音（Fish Audio）/ X OAuth 为 U4 后置，本页形态先到位。
 */
export function OnboardingFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>(() => {
    const s = Number(new URLSearchParams(window.location.search).get('step'));
    return s === 2 || s === 3 || s === 4 ? (s as Step) : 1;
  });
  const [, setUserName] = useState('');
  const [connected, setConnected] = useState<Set<string>>(new Set());
  const [url, setUrl] = useState('');
  const [collected, setCollected] = useState<{ id: string; title: string }[]>([]);
  const [proposalTotal, setProposalTotal] = useState(0);
  const [showGh, setShowGh] = useState(false);
  const [ghRepo, setGhRepo] = useState('');
  const [ghToken, setGhToken] = useState('');
  const [ghBusy, setGhBusy] = useState(false);
  const [ghCount, setGhCount] = useState<number | null>(null);
  const [notes, setNotes] = useState<number>(-1); // 屏 2 依次展示到第几条
  const [companion, setCompanion] = useState('Tau');
  const [nameDraft, setNameDraft] = useState('');
  const [initDone, setInitDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // D-160 校准（P2.8）：待裁决画像提案的逐条/批量两态
  const [calList, setCalList] = useState<ProposalDTO[]>([]);
  const [calMode, setCalMode] = useState<'single' | 'batch'>('single');
  const [calBusy, setCalBusy] = useState(false);
  const [calLoaded, setCalLoaded] = useState(false);
  const [xState, setXState] = useState<{ configured: boolean; connected: boolean }>({ configured: false, connected: false });
  const [, setTtsState] = useState<{ configured: boolean }>({ configured: false });
  const [speaking, setSpeaking] = useState(false);
  const [err, setErr] = useState('');
  const collectedRef = useRef<{ id: string; title: string }[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    void fetch('/api/users')
      .then((r) => r.json())
      .then((d) => { if (d.users?.[0]?.name) setUserName(d.users[0].name); })
      .catch(() => undefined);
    void fetch('/api/profile/companion')
      .then((r) => r.json())
      .then((d) => { if (d.companion) { setCompanion(d.companion); setNameDraft(d.companion === 'Tau' ? '' : d.companion); } })
      .catch(() => undefined);
    void fetch('/api/auth/x/status').then((r) => r.json()).then((d) => { if (d.ok) setXState({ configured: d.configured, connected: d.connected }); }).catch(() => undefined);
    void fetch('/api/tts/status').then((r) => r.json()).then((d) => { if (d.ok) setTtsState({ configured: d.configured }); }).catch(() => undefined);
    if (step === 2) runInit(); // 深链续跑（刷新/直接进入屏 2）
    if (step === 3) void loadCalibration(); // 深链直达校准
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); };
  }, []);

  useEffect(() => { collectedRef.current = collected; }, [collected]);

  /** 拉取待裁决的画像提案（kind=meta_tag + tag_user_profile）。 */
  const loadCalibration = useCallback(async () => {
    try {
      const r = await listProposals('pending');
      setCalList(r.proposals.filter((p) => p.kind === 'meta_tag' && p.related_definition_id === PROFILE_DEFINITION_ID));
    } catch {
      setCalList([]);
    } finally {
      setCalLoaded(true);
    }
  }, []);

  const runInit = useCallback(() => {
    setStep(2);
    setNotes(0);
    timers.current.forEach((t) => window.clearTimeout(t));
    const ids = collectedRef.current.map((c) => c.id);
    void fetch('/api/profile/init', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ids.length ? { source_item_ids: ids } : {}) })
      .then(() => { setInitDone(true); void loadCalibration(); })
      .catch(() => { setInitDone(true); void loadCalibration(); });
    NOTE_STEPS.forEach((n, i) => {
      if (i === 0) return;
      timers.current.push(window.setTimeout(() => setNotes(i), n.at));
    });
  }, [loadCalibration]);

  /** 裁决一条画像提案（留痕在服务端）；采纳/拒绝后从队列移除。 */
  async function resolveCal(p: ProposalDTO, status: 'accepted' | 'rejected') {
    setCalBusy(true);
    try {
      await resolveProposal(p.id, status);
      setCalList((l) => l.filter((x) => x.id !== p.id));
    } catch {
      /* 失败保留在队列继续 */
    } finally {
      setCalBusy(false);
    }
  }

  /** 跳过：不出裁决，移到队尾，稍后再问。 */
  function skipCal() {
    setCalList((l) => (l.length <= 1 ? l : [...l.slice(1), l[0]]));
  }

  /** 批量拒绝全部剩余画像提案（接受保持逐条，D-042/E2 语义）。 */
  async function rejectAllCal() {
    if (calList.length === 0) return;
    setCalBusy(true);
    try {
      await rejectProposalsBulk({ ids: calList.map((p) => p.id) });
      setCalList([]);
    } catch {
      /* ignore */
    } finally {
      setCalBusy(false);
    }
  }

  async function submitUrl() {
    const u = url.trim();
    if (!u) return;
    if (collectedRef.current.length >= MAX_ONBOARDING_CAPTURES) { setErr(`首次最多采集 ${MAX_ONBOARDING_CAPTURES} 条`); return; }
    if (!/^https?:\/\//i.test(u)) { setErr('请输入 http(s) 网址'); return; }
    setBusy(true);
    setErr('');
    try {
      // ONBOARDING_PIPELINE_PLAN A: capture 全链（fetch → import → intel → 语义提案），
      // 与产品内 capture 同一条质量标准；不再走轻量路径建裸条目。
      const r = await fetch('/api/capture', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: u }) });
      const d = await r.json();
      if (d.ok) {
        const ids: string[] = d.item_ids ?? [];
        setCollected((c) => [...c, ...ids.map((id) => ({ id, title: u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60) }))]);
        setProposalTotal((n) => n + (d.proposals ?? 0));
        setUrl('');
      } else {
        setErr(d.message || '采集失败');
      }
    } catch {
      setErr('采集失败：API 不可达');
    } finally {
      setBusy(false);
    }
  }

  async function connectGithub() {
    const repo = ghRepo.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { setErr('仓库格式应为 owner/repo'); return; }
    setGhBusy(true); setErr('');
    try {
      const sr = await fetch('/api/sources', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'github', label: repo, token: ghToken.trim() || undefined, frequency: 'daily' }),
      });
      const sd = await sr.json();
      if (!sd.ok) { setErr(sd.message || 'GitHub 连接失败'); return; }
      const tr = await fetch(`/api/sources/${sd.source.id}/sync`, { method: 'POST' });
      const td = await tr.json();
      if (td.ok && td.result) {
        setGhCount(td.result.imported ?? 0);
        setConnected((c) => new Set(c).add('github'));
        setShowGh(false);
      } else {
        setErr(td.message || 'GitHub 同步失败');
      }
    } catch {
      setErr('GitHub 连接失败：API 不可达');
    } finally {
      setGhBusy(false);
    }
  }

  function saveCompanion(next: Step) {
    const name = nameDraft.trim() || 'Tau';
    setCompanion(name);
    void fetch('/api/profile/companion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) }).catch(() => undefined);
    setStep(next);
  }

  if (step === 1) {
    return (
      <div className={styles.screen}>
        <div className={styles.logoRow}><img src="/brand/gsc-logo.png" alt="GSC" style={{ width: 44, height: 28, objectFit: 'contain' }} /></div>
        <div className={styles.center}>
          <h1 className={styles.hello}>Ceaser,<br />我们从哪里开始认识你？</h1>
          <div className={styles.logoGrid}>
            {SOURCE_LOGOS.map((s) => {
              const isX = s.id === 'x';
              const live = Boolean(isX || s.id === 'github');
              const isOn = isX ? xState.connected : connected.has(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`${styles.sourceBtn} ${live ? '' : styles.sourceOff}`}
                  title={isX
                    ? (xState.configured ? '授权连接 X' : 'X 接入未配置（需要 OAuth 凭证）')
                    : live ? '连接 GitHub 仓库' : `${s.label} — 即将支持`}
                  onClick={() => {
                    if (isX && xState.configured && !xState.connected) { window.location.href = '/api/auth/x/start'; return; }
                    if (s.id === 'github') { setShowGh(!showGh); return; }
                    // 非 live 源不响应点击（诚实占位，不装绿勾）
                  }}
                >
                  {s.id === 'x' ? (
                    <svg className={styles.sourceGlyph} width="26" height="26" viewBox="0 0 24 24" fill="#171717" aria-hidden="true">
                      <path d="M17.5 3h3.1l-6.8 7.8L21.9 21h-6.3l-4.9-6.4L5.1 21H2l7.3-8.4L2.4 3h6.4l4.4 5.9L17.5 3zm-1.1 16.2h1.7L7.6 4.7H5.8l10.6 14.5z" />
                    </svg>
                  ) : (
                    <span className={styles.sourceGlyph}>{s.label.slice(0, 1)}</span>
                  )}
                  {isOn ? <span className={styles.greenCheck} aria-label="已连接">✓</span> : null}
                  {!live ? <span className={styles.soonTag}>即将支持</span> : null}
                </button>
              );
            })}
          </div>
          {showGh ? (
            <div className={styles.ghForm}>
              <input className={styles.composerInput} placeholder="owner/repo" value={ghRepo} onChange={(e) => setGhRepo(e.target.value)} />
              <input className={styles.composerInput} placeholder="Personal Access Token（公开仓库可不填）" type="password" value={ghToken} onChange={(e) => setGhToken(e.target.value)} />
              <button type="button" className={styles.greyPill} disabled={ghBusy} onClick={() => void connectGithub()}>
                {ghBusy ? '同步中…' : '连接并同步'}
              </button>
            </div>
          ) : null}
          {ghCount !== null ? <div className={styles.collected}><span className={styles.collectedLabel}>GitHub 已同步 {ghCount} 条 issues</span></div> : null}
          {collected.length > 0 ? (
            <div className={styles.collected}>
              <span className={styles.collectedLabel}>已收入 {collected.length}</span>
              {collected.map((c) => <span key={c.id} className={styles.collectedChip} title={c.title}>{c.title.slice(0, 30)}</span>)}
            </div>
          ) : null}
          <div className={styles.composer}>
            <input
              className={styles.composerInput}
              placeholder="输入任何网址，或是你的秘密基地 coordinates"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void submitUrl(); }}
            />
            <div className={styles.composerMeta}>
              <span className={styles.plusBtn}>+</span>
              <span className={styles.thinkPill}>思考一下</span>
              <span style={{ flex: 1 }} />
              <span className={styles.mic}>🎙</span>
              <button type="button" className={styles.voiceBtn} aria-label="提交" disabled={busy} onClick={() => void submitUrl()}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M3 9h1.5M7 5.5v7M10.5 3.5v11M14 6.5v5" />
                </svg>
              </button>
            </div>
          </div>
          {err ? <div className={styles.errLine}>{err}</div> : null}
          <button type="button" className={styles.primaryBtn} disabled={busy} onClick={runInit}>开始构建画像</button>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className={styles.screen}>
        <div className={styles.logoRow}><img src="/brand/gsc-logo.png" alt="GSC" style={{ width: 44, height: 28, objectFit: 'contain' }} /></div>
        <div className={styles.center}>
          <div className={styles.notes}>
            {NOTE_STEPS.slice(0, notes + 1).map((n, i) => (
              <div key={i} className={`${styles.notePill} ${n.done ? styles.noteDone : ''}`}>
                {n.spin ? <span className={styles.spinDots}>⁂</span> : null}
                {n.done ? <span className={styles.doneCheck}>✓</span> : null}
                {n.text}
              </div>
            ))}
          </div>
          {notes >= 2 && proposalTotal > 0 ? (
            <div className={styles.notePill}><span className={styles.doneCheck}>✓</span>已为 {collected.length} 篇内容生成 {proposalTotal} 条理解提案</div>
          ) : null}
          {notes >= 2 ? (
            <div className={styles.introBlock}>
              <img src="/brand/tau.jpg" alt="Tau" style={{ width: 170, height: 170, objectFit: 'contain' }} />
              <div className={styles.introText}>
                <span className={styles.tauName}>{companion}</span>
                <span className={styles.tauAsk}>或者你想叫他____</span>
                <input
                  className={styles.nameInput}
                  placeholder={companion}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                />
              </div>
            </div>
          ) : null}
          {notes >= 2 ? (
            <button type="button" className={styles.greyPill} onClick={() => saveCompanion(3)}>继续画像的初始化：校准 →</button>
          ) : null}
        </div>
      </div>
    );
  }

  // D-160 屏 3 · 校准（P2.8）：一次一问（问题+为什么问+证据预览+跳过）/ 批量两态；裁决留痕在服务端。
  if (step === 3) {
    const cur = calList[0];
    const meta = cur ? profileMeta(cur) : null;
    const remaining = calList.length;
    const confLabel = (c: string) => (c === 'high' ? '高置信' : c === 'low' ? '低置信' : '中等置信');
    return (
      <div className={styles.screen}>
        <div className={styles.logoRow}><img src="/brand/gsc-logo.png" alt="GSC" style={{ width: 44, height: 28, objectFit: 'contain' }} /></div>
        <div className={styles.center}>
          <div className={styles.calHead}>
            <span className={styles.calTitle}>校准你的初始画像</span>
            <span className={styles.calSub}>
              {!calLoaded ? '正在读取…' : remaining > 0 ? `还有 ${remaining} 条待你裁决` : '已完成 ✓'}
            </span>
          </div>

          <div className={styles.calModes}>
            <button type="button" className={`${styles.calModeBtn} ${calMode === 'single' ? styles.calModeOn : ''}`} onClick={() => setCalMode('single')}>逐条</button>
            <button type="button" className={`${styles.calModeBtn} ${calMode === 'batch' ? styles.calModeOn : ''}`} onClick={() => setCalMode('batch')}>全部</button>
          </div>

          {remaining === 0 ? (
            <div className={styles.calEmpty}>画像已校准完成，{companion} 会记住你确认过的每一条。</div>
          ) : calMode === 'single' && cur && meta ? (
            <div className={styles.calCard}>
              <div className={styles.calDim}>
                {DIM_LABEL[meta.dimension] || meta.dimension || '画像'} · {confLabel(meta.confidence)}
              </div>
              <div className={styles.calStatement}>{cur.proposed_value}</div>
              {meta.why ? <div className={styles.calWhy}><b>为什么问你</b>{meta.why}</div> : null}
              {meta.quotes.length ? (
                <div className={styles.calEvidence}>
                  <b>证据 · 原文</b>
                  {meta.quotes.map((q, i) => <blockquote key={i} className={styles.calQuote}>{q}</blockquote>)}
                </div>
              ) : null}
              <div className={styles.calActions}>
                <button type="button" className={styles.primaryBtn} disabled={calBusy} onClick={() => void resolveCal(cur, 'accepted')}>采纳</button>
                <button type="button" className={styles.greyPill} disabled={calBusy} onClick={() => void resolveCal(cur, 'rejected')}>拒绝</button>
                <button type="button" className={styles.calSkip} disabled={calBusy} onClick={skipCal}>跳过</button>
              </div>
            </div>
          ) : (
            <div className={styles.calBatch}>
              {calList.map((p) => {
                const m = profileMeta(p);
                return (
                  <div key={p.id} className={styles.calRow}>
                    <span className={styles.calRowDim}>{DIM_LABEL[m.dimension] || m.dimension}</span>
                    <span className={styles.calRowBody}>
                      <b>{p.proposed_value}</b>
                      {m.quotes[0] ? <em className={styles.calRowQuote}>“{m.quotes[0]}”</em> : null}
                    </span>
                    <button type="button" className={styles.calRowBtn} disabled={calBusy} onClick={() => void resolveCal(p, 'accepted')}>采纳</button>
                    <button type="button" className={styles.calRowBtn} disabled={calBusy} onClick={() => void resolveCal(p, 'rejected')}>拒绝</button>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.calFooter}>
            {calMode === 'batch' && remaining > 0 ? (
              <button type="button" className={styles.calSkip} disabled={calBusy} onClick={() => void rejectAllCal()}>全部拒绝</button>
            ) : null}
            <button type="button" className={styles.greyPill} onClick={() => setStep(4)}>
              {remaining > 0 ? '稍后再说，进入 GSC' : '继续'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 屏 4 · 引导
  return (
    <div className={styles.screen}>
      <div className={styles.logoRow}><img src="/brand/gsc-logo.png" alt="GSC" style={{ width: 44, height: 28, objectFit: 'contain' }} /></div>
      <div className={styles.center}>
        <div className={styles.step3Block}>
          <img src="/brand/tau.jpg" alt="Tau" style={{ width: 64, height: 64, objectFit: 'contain' }} />
          <p className={styles.step3Line}>无论您走到哪里，连接上GSC，<br />就会瞬间感到宾至如归</p>
        </div>
        <img src="/brand/gamma.jpg" alt="Gamma" style={{ position: 'absolute', right: '10%', bottom: '18%', width: 84, height: 84, objectFit: 'contain' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div className={styles.step3Hint} style={{ textAlign: 'left' }}>
            <div>画像已就绪 —— 你确认过的每一条都带着证据</div>
            <div>scroll down 查看你的工作区</div>
          </div>
          <button
            type="button"
            className={styles.greyPill}
            disabled={speaking}
            onClick={() => {
              setSpeaking(true);
              void fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: '无论您走到哪里，连接上GSC，就会瞬间感到宾至如归。' }) })
                .then(async (r) => {
                  if (!r.ok) { const d = await r.json().catch(() => ({})); setErr(d.message || '语音不可用'); return; }
                  const blob = await r.blob();
                  new Audio(URL.createObjectURL(blob)).play();
                })
                .catch(() => setErr('语音不可用：API 不可达'))
                .finally(() => setSpeaking(false));
            }}
          >
            {speaking ? 'Tau 说话中…' : '🔊 让 Tau 开口'}
          </button>
          <button type="button" className={styles.primaryBtn} onClick={onDone}>进入 GSC</button>
        </div>
      </div>
      <div className={styles.initState}>{initDone ? '画像初始化已完成' : '画像初始化进行中…'}</div>
    </div>
  );
}
