import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../../services/api.ts';
import styles from './chat.module.css';

const STATUS_CLASS: Record<string, string> = {
  pending: styles.stPending,
  running: styles.stRunning,
  awaiting_user: styles.stAwaiting,
  done: styles.stDone,
  failed: styles.stFailed,
};

const STATUS_LABEL: Record<string, string> = {
  pending: '待执行',
  running: '执行中',
  awaiting_user: '等你确认',
  done: '完成',
  failed: '失败',
};

/** 原型 Onboarding 三步原文（老数据 steps 不足时兜底展示）。 */
const ONBOARDING_STEPS = [
  'Information Review',
  'Structured Data Preparation',
  'User Confirmation Before Write',
];

const MAIN_KINDS = ['collect', 'synthesize', 'compose', 'confirm'] as const;

/**
 * 任务卡（UI_PARITY_FIX_PLAN R2）：语义标题 + 竖排四步 + Onboarding 绿边常展开英文三步 +
 * 卡内右栏「还有想添加的？」（+ / 麦克风 / 蓝发送钮）；PATCH 追加段落进附加步骤区。
 */
export function TaskCard({ taskId, onPatched }: { taskId: string; onPatched?: () => void }) {
  const [proj, setProj] = useState<api.TaskProjectionResponse | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [ghost, setGhost] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewStage, setReviewStage] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [diff, setDiff] = useState<api.StageDiffDTO[] | null>(null);
  const [pendingOp, setPendingOp] = useState<Record<string, unknown> | null>(null);
  const timer = useRef<number | null>(null);

  const load = useCallback(() => {
    void api.getTaskProjection(taskId).then(setProj).catch(() => undefined);
  }, [taskId]);

  useEffect(() => {
    load();
    timer.current = window.setInterval(load, 2000);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [load]);

  async function previewReview(stageId: string) {
    if (!comment.trim() || !proj) return;
    setBusy(true);
    try {
      const r = await api.previewStageDiff(taskId, stageId, comment.trim());
      setDiff(r.diff); setPendingOp(r.op);
    } catch { setDiff([]); setPendingOp(null); }
    finally { setBusy(false); }
  }

  async function applyReview() {
    if (!proj || !pendingOp) return;
    setBusy(true);
    try {
      await api.patchTaskOps(taskId, proj.task.version, [pendingOp as never]);
      setComment(''); setDiff(null); setPendingOp(null); setReviewStage(null);
      load(); onPatched?.();
    } catch { /* keep diff for retry */ }
    finally { setBusy(false); }
  }

  /** V3.3 授权闸门：用户放行后开始执行。 */
  async function authorize() {
    if (!proj || busy) return;
    setBusy(true);
    try {
      await api.authorizeTask(taskId, proj.task.version);
      load(); onPatched?.();
    } catch { load(); }
    finally { setBusy(false); }
  }

  /** V3.3 失败恢复：回滚到最近检查点，再推进续跑。 */
  async function rollbackAndRetry(stageId: string) {
    if (!proj || busy) return;
    const cp = (proj.checkpoints ?? []).find((c) => c.stage_id === stageId);
    if (!cp) return;
    setBusy(true);
    try {
      const after = await api.rollbackTask(taskId, proj.task.version, cp.id);
      await api.advanceTask(taskId, after.task.version, stageId);
      load(); onPatched?.();
    } catch { load(); }
    finally { setBusy(false); }
  }

  async function addStage() {
    const text = draft.trim();
    if (!text || !proj || busy) return;
    setBusy(true);
    setGhost(text);
    const last = proj.stages.at(-1);
    try {
      await api.patchTaskOps(taskId, proj.task.version, [
        { op: 'add_stage', after: last?.id, kind: 'compose', name: text.slice(0, 40) },
      ]);
      setDraft('');
      load();
      onPatched?.();
    } catch {
      /* 回滚 ghost */
    } finally {
      setGhost(null);
      setBusy(false);
    }
  }

  if (!proj) return <div className={styles.taskCard}>…</div>;
  const seen = new Set<string>();
  const main = proj.stages.filter((s) => {
    if (!MAIN_KINDS.includes(s.kind as typeof MAIN_KINDS[number]) || seen.has(s.kind)) return false;
    seen.add(s.kind);
    return true;
  });
  const extras = proj.stages.filter((s) => !main.includes(s));
  const onboarding = main.find((s) => s.kind === 'confirm');

  return (
    <div className={styles.taskCard}>
      <div className={styles.taskLabel}>新建任务</div>
      <div className={styles.taskTitle}>{proj.task.title}</div>
      {proj.task.requires_authorization === 1 && !proj.task.authorized_at ? (
        <div className={styles.authorizeBar}>
          <span>计划已就绪，等待你授权执行</span>
          <button type="button" className={styles.authorizeBtn} disabled={busy} onClick={() => void authorize()}>授权执行</button>
        </div>
      ) : null}
      <div className={styles.taskGrid}>
        <div className={styles.stages}>
          {main.map((s, i) => {
            const active = s.status === 'running' || s.status === 'awaiting_user';
            const isOnboard = s.kind === 'confirm';
            const opened = isOnboard || expanded === s.id;
            const steps = isOnboard && (s.steps?.length ?? 0) < 3 ? ONBOARDING_STEPS : (s.steps ?? []);
            return (
              <div key={s.id}>
                <div
                  className={`${styles.stageCard} ${active ? styles.stageActive : ''}`}
                  onClick={() => !isOnboard && setExpanded(expanded === s.id ? null : s.id)}
                >
                  <span className={styles.stageNum}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={styles.stageName}>{s.name}</span>
                  {s.reversible === 0 ? <span className={styles.stageChipLock} title="不可逆段：失败不自动重试">不可逆</span> : null}
                  <span className={`${styles.stageStatus} ${STATUS_CLASS[s.status] ?? ''}`}>
                    {s.status === 'awaiting_user' ? '● ' : ''}{STATUS_LABEL[s.status] ?? s.status}
                  </span>
                </div>
                {opened && steps.length > 0 ? (
                  <ul className={styles.stageSteps}>
                    {steps.map((step, j) => <li key={`${s.id}-${j}`}>{step}</li>)}
                  </ul>
                ) : null}
                {opened && proj.task.plan_version >= 2 ? (
                  <div className={styles.stageReview}>
                    {s.phase ? <div className={styles.reviewMeta}>阶段：{s.phase}</div> : null}
                    {s.assumption ? <div className={styles.reviewMeta}>假设：{s.assumption}</div> : null}
                    {s.acceptance ? <div className={styles.reviewMeta}>验收：{s.acceptance}</div> : null}
                    <button type="button" className={styles.subtleButton} onClick={() => {
                      setReviewStage(reviewStage === s.id ? null : s.id);
                      setDiff(null); setPendingOp(null); setComment('');
                    }}>评论此节点</button>
                    {reviewStage === s.id ? (
                      <div className={styles.reviewBox}>
                        <input
                          className={styles.cardInput}
                          placeholder="对这个节点的假设提一条意见"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') void previewReview(s.id); }}
                        />
                        <button type="button" className={styles.sendBtn} disabled={!comment.trim()} onClick={() => void previewReview(s.id)}>预览</button>
                        {diff ? (
                          <div className={styles.diffBox}>
                            {diff.flatMap((d) => d.changes.map((c, k) => (
                              <div key={`${d.stage_id}-${k}`} className={styles.diffRow}>
                                <b>{c.field}</b>：{c.before || '（空）'} → {c.after}
                              </div>
                            )))}
                            <button type="button" className={styles.subtleButton} onClick={() => void applyReview()}>应用 PATCH</button>
                          </div>
                        ) : null}
                        {s.status === 'failed' && (proj.checkpoints ?? []).some((c) => c.stage_id === s.id) ? (
                          <button type="button" className={styles.rollbackBtn} disabled={busy} onClick={() => void rollbackAndRetry(s.id)}>回滚并重试</button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
          {ghost ? (
            <div className={`${styles.stageCard} ${styles.ghost}`}>
              <span className={styles.stageNum}>{String(main.length + 1).padStart(2, '0')}</span>
              <span className={styles.stageName}>{ghost}</span>
              <span className={`${styles.stageStatus} ${styles.stPending}`}>添加中…</span>
            </div>
          ) : null}
        </div>
        <div className={styles.cardInputRow}>
          <input
            className={styles.cardInput}
            placeholder="还有想添加的？"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void addStage(); }}
          />
          <div className={styles.cardButtons}>
            <button type="button" className={styles.subtleButton} title="插入" onClick={() => document.querySelector<HTMLInputElement>(`.${styles.cardInput}`)?.focus()}>+</button>
            <button type="button" className={styles.subtleButton} title="语音" disabled>⌁</button>
            <button type="button" className={styles.sendBtn} onClick={() => void addStage()} disabled={busy || !draft.trim()}>↑</button>
          </div>
        </div>
      </div>
      {extras.length > 0 ? (
        <div className={styles.extraSteps}>附加步骤：{extras.map((s) => s.name).join(' · ')}</div>
      ) : null}
      {onboarding?.status === 'awaiting_user' ? (
        <div className={styles.note} style={{ marginTop: 10 }}>启动关键信息的Onboarding的交互流</div>
      ) : null}
    </div>
  );
}
