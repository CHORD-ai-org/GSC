import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '../../services/api.ts';
import { parseUiflow, type SpecNode, type UiSpec } from '../../lib/uiflowSpec.ts';
import styles from './chat.module.css';

const ACTION_LABEL: Record<string, string> = {
  meta_tag: '打标', cluster: '归块', semantic_name: '重命名', classification: '分类',
  metadata: '元信息', association: '关联', dedupe: '去重', pending_definition: '新标签定义',
};

const nodeKey = (node: SpecNode, i: number, sub = ''): string => `${node.intent}:${i}${sub ? `:${sub}` : ''}`;

/**
 * FlowPanel（V3.2 Step 9）：右侧 Drawer 由**组件目录**渲染（table.review / choice.* /
 * form.fields / confirm.write / callout.note / chips.refs），每一步操作回流 `uiflow_events`；
 * confirm 仍走既有提案链（completeUiflow）。
 */
export function FlowPanel({
  uiflowId, onClose, onCompleted,
}: {
  uiflowId: string;
  onClose: () => void;
  onCompleted?: () => void;
}) {
  const [spec, setSpec] = useState<UiSpec | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [status, setStatus] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [multi, setMulti] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<api.UiflowCompleteResponse | null>(null);

  const load = useCallback(() => {
    void api.getUiflow(uiflowId).then((r) => {
      const parsed = parseUiflow(r.uiflow.dsl_text);
      setSpec(parsed.spec);
      setDegraded(parsed.degraded);
      setStatus(r.uiflow.status);
      const init: Record<string, string> = {};
      for (const n of parsed.spec.nodes) {
        if (n.intent === 'review') for (const row of n.props.rows) init[row.key] = row.value;
      }
      setValues((v) => ({ ...init, ...v }));
    }).catch(() => undefined);
  }, [uiflowId]);

  useEffect(() => { load(); }, [load]);

  const event = useCallback((key: string, kind: 'change' | 'select' | 'confirm' | 'cancel', value?: string) => {
    void api.postUiflowEvent(uiflowId, { node_key: key, event_kind: kind, value }).catch(() => undefined);
  }, [uiflowId]);

  const proposals = useMemo(() => {
    const node = spec?.nodes.find((n) => n.intent === 'confirm');
    return node && node.intent === 'confirm' ? node.props.proposals : [];
  }, [spec]);

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      event('flow', 'confirm');
      const r = await api.completeUiflow(uiflowId, values, choices);
      setResult(r);
      setStatus('done');
      onCompleted?.();
    } catch {
      /* 保留在面板 */
    } finally {
      setBusy(false);
    }
  }

  function close() {
    event('flow', 'cancel');
    onClose();
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.18)', zIndex: 40 }} onClick={close} />
      <div className={styles.flowPanel}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 style={{ fontSize: 15, fontWeight: 500, margin: 0 }}>{spec?.title || '关键信息确认'}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {spec ? <span className={styles.catalogBadge}>{spec.catalog_version}</span> : null}
            <button type="button" className={styles.subtleButton} onClick={close}>关闭</button>
          </div>
        </div>

        {degraded ? (
          <p className={styles.flowDegraded}>此界面由旧格式或降级生成，已按普通表单呈现（内容未丢失）。</p>
        ) : null}

        <div className={styles.flowNodes}>
          {spec?.nodes.map((node, i) => {
            if (node.intent === 'note') {
              return <p key={nodeKey(node, i)} className={styles.note}>{node.props.text}</p>;
            }
            if (node.intent === 'review') {
              return (
                <div key={nodeKey(node, i)} className={styles.flowSection}>
                  <p className={styles.flowLabel}>保留还是改？</p>
                  {node.props.rows.map((row) => (
                    <label key={row.key} className={styles.flowRow}>
                      <span className={styles.flowRowLabel}>{row.label}</span>
                      <input
                        className={styles.cardInput}
                        value={values[row.key] ?? row.value}
                        readOnly={row.editable === false}
                        onChange={(e) => setValues((v) => ({ ...v, [row.key]: e.target.value }))}
                        onBlur={(e) => event(nodeKey(node, i, row.key), 'change', e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              );
            }
            if (node.intent === 'collect') {
              return (
                <div key={nodeKey(node, i)} className={styles.flowSection}>
                  <p className={styles.flowLabel}>补充信息</p>
                  {node.props.fields.map((f) => (
                    <label key={f.name} className={styles.flowRow}>
                      <span className={styles.flowRowLabel}>{f.name}{f.required ? ' *' : ''}</span>
                      <input
                        className={styles.cardInput}
                        value={values[f.name] ?? ''}
                        placeholder={f.type ?? '填写'}
                        onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                        onBlur={(e) => event(nodeKey(node, i, f.name), 'change', e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              );
            }
            if (node.intent === 'choose') {
              const isMulti = node.component === 'choice.multi';
              const picked = isMulti ? (multi[node.props.field] ?? []) : [];
              return (
                <div key={nodeKey(node, i)} className={styles.flowSection}>
                  <p className={styles.flowLabel}>{node.props.field}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {node.props.options.map((o) => {
                      const on = isMulti ? picked.includes(o) : choices[node.props.field] === o;
                      return (
                        <button
                          key={o}
                          type="button"
                          className={styles.chip}
                          style={{ borderColor: on ? '#378ADD' : undefined, background: on ? '#E6F1FB' : undefined }}
                          onClick={() => {
                            if (isMulti) {
                              const next = picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o];
                              setMulti((m) => ({ ...m, [node.props.field]: next }));
                              setChoices((c) => ({ ...c, [node.props.field]: next.join('、') }));
                              event(nodeKey(node, i), 'select', next.join('、'));
                            } else {
                              setChoices((c) => ({ ...c, [node.props.field]: o }));
                              event(nodeKey(node, i), 'select', o);
                            }
                          }}
                        >{o}</button>
                      );
                    })}
                  </div>
                </div>
              );
            }
            if (node.intent === 'reference') {
              return (
                <div key={nodeKey(node, i)} className={styles.flowSection}>
                  <p className={styles.flowLabel}>引用条目</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {node.props.item_ids.map((id) => <span key={id} className={styles.refChip}>{id}</span>)}
                  </div>
                </div>
              );
            }
            return null; // confirm 在底部统一渲染
          })}
        </div>

        <div className={styles.flowConfirm}>
          <p className={styles.flowLabel}>写入清单</p>
          {proposals.map((p, i) => (
            <div key={i} className={styles.flowRow}>
              <span className={styles.flowRowLabel}>{ACTION_LABEL[p.name] ?? p.name}</span>
              <span style={{ fontSize: 13, flex: 1 }}>{values[p.arg] ?? choices[p.arg] ?? p.arg}</span>
            </div>
          ))}
          <p style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 10 }}>确认后创建提案，仍需你裁决才落库</p>
          {result ? (
            <p style={{ fontSize: 13, color: '#185FA5', marginTop: 12 }}>已生成提案，等待裁决</p>
          ) : (
            <button
              type="button"
              className={styles.chip}
              style={{ background: '#E6F1FB', borderColor: '#378ADD', color: '#185FA5', marginTop: 12 }}
              disabled={busy || status === 'done'}
              onClick={() => void submit()}
            >确认写入</button>
          )}
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{status}</span>
        </div>
      </div>
    </>
  );
}
