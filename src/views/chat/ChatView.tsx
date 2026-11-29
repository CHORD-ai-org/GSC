import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../../services/api.ts';
import { useT } from '../../lib/i18n.tsx';
import { TaskCard } from './TaskCard.tsx';
import { FlowPanel } from './FlowPanel.tsx';
import { MentionPicker } from '../../components/MentionPicker.tsx';
import { saveRecentMention, type Mention } from '../../lib/mentions.ts';
import mentionStyles from '../../components/mention.module.css';
import styles from './chat.module.css';

type Msg = api.ChatMessageDTO;

const FLOW_NOTICE = '为了让开发原型页面容纳下更多内容，这里不显示详细内容，在真实对话中这个生成的UI应该弹出来并占据页面右侧的大部分';

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="7" cy="7" r="4.2" />
      <path d="M10.2 10.2L13.5 13.5" />
    </svg>
  );
}

function PanelIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <path d="M10 2.5V13.5" />
    </svg>
  );
}

/* AT-3：@提案引用块——对话内就地裁决（✓/✗ 直落 resolve API）。 */
function ProposalRefCard({ proposalId, title, onResolved }: { proposalId: string; title: string; onResolved: () => void }) {
  const [state, setState] = useState<'idle' | 'busy' | 'accepted' | 'rejected'>('idle');
  async function resolve(status: 'accepted' | 'rejected') {
    setState('busy');
    try {
      await api.resolveProposal(proposalId, status);
      setState(status);
      onResolved();
    } catch {
      setState('idle');
    }
  }
  return (
    <div className={styles.proposalRef}>
      <div className={styles.proposalRefHead}>Agent 建议 · <b>{title}</b></div>
      {state === 'accepted' || state === 'rejected' ? (
        <span className={styles.proposalRefDone}>{state === 'accepted' ? '✓ 已采纳' : '✗ 已弃用'}</span>
      ) : (
        <div className={styles.proposalRefActions}>
          <button type="button" className={styles.proposalAccept} disabled={state === 'busy'} onClick={() => void resolve('accepted')}>✓ 用这个</button>
          <button type="button" className={styles.proposalReject} disabled={state === 'busy'} onClick={() => void resolve('rejected')}>✗ 不用</button>
        </div>
      )}
    </div>
  );
}

function MessageBlocks({ blocks, onOpenFlow, onOpenItem, onResolved }: { blocks: api.ChatBlockDTO[]; onOpenFlow: (flowId: string) => void; onOpenItem: (id: string) => void; onResolved: () => void }) {
  return (
    <>
      {blocks.map((b) => {
        if (b.kind === 'note') return <div key={b.id} className={styles.note}>{b.content}</div>;
        if (b.kind === 'operation') return <TaskCard key={b.id} taskId={b.ref_id ?? ''} />;
        if (b.kind === 'proposal_ref' && b.ref_id) return <ProposalRefCard key={b.id} proposalId={b.ref_id} title={b.content} onResolved={onResolved} />;
        if (b.kind === 'reference') return (
          <button key={b.id} type="button" className={styles.refChip} style={{ cursor: 'pointer' }} title={b.ref_id ?? ''} onClick={() => b.ref_id && onOpenItem(b.ref_id)}>
            条目 · {b.content.slice(0, 40)}
          </button>
        );
        if (b.kind === 'flow') return (
          <button key={b.id} type="button" className={styles.flowNotice} onClick={() => onOpenFlow(b.ref_id ?? '')}>
            {FLOW_NOTICE}
          </button>
        );
        return <div key={b.id} style={{ fontSize: 13, lineHeight: 1.6, margin: '4px 0' }}>{b.content}</div>;
      })}
    </>
  );
}

/**
 * GSC 对话工作面（UI_PARITY_FIX_PLAN R1/R3/R5）：顶栏 + 浅蓝大泡消息流 + 灰说明块 +
 * 胶囊 composer（附件/模型条只读形态）。
 */
export function ChatView({
  conversationId, title, onConversationsChanged, onOpenItem,
}: {
  conversationId: string;
  title?: string;
  onConversationsChanged?: () => void;
  onOpenItem?: (id: string) => void;
}) {
  const t = useT();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  /* AT-1：@ 引用（chat composer 与主页共用选择器）。 */
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [flowId, setFlowId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('flow'));

  const load = useCallback(() => {
    void api.listMessages(conversationId)
      .then((r) => setMessages(r.messages))
      .catch(() => setMessages([]));
  }, [conversationId]);

  useEffect(() => { load(); }, [load]);

  const streamRef = useRef<HTMLDivElement>(null);
  const lastMsgRef = useRef('');
  /* 新消息落在视口外 = 用户感知「发了没反应」。只在最新消息变化时吸底；
     重拉同一列表（裁决提案后 refetch）不打扰正在读历史的用户。 */
  useEffect(() => {
    const el = streamRef.current;
    const last = messages[messages.length - 1];
    if (!el || !last || last.id === lastMsgRef.current) return;
    lastMsgRef.current = last.id;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  /* 主 composer 起的对话由 App 侧发送首条消息；落库后叫本视图刷新。 */
  useEffect(() => {
    function onRefresh(e: Event) {
      if ((e as CustomEvent<string>).detail === conversationId) load();
    }
    window.addEventListener('gsc-chat-refresh', onRefresh);
    return () => window.removeEventListener('gsc-chat-refresh', onRefresh);
  }, [conversationId, load]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    setSendError(false);
    window.dispatchEvent(new CustomEvent('gsc-chat-thinking', { detail: { chatId: conversationId, on: true } }));
    try {
      await api.sendChatMessage(conversationId, text, mentions);
      setInput('');
      setMentions([]);
      setMentionQuery(null);
      load();
      onConversationsChanged?.();
    } catch {
      /* 保留在输入框；失败必须可见，否则「没反应」无法区分是慢还是断。 */
      setSendError(true);
    } finally {
      setBusy(false);
      window.dispatchEvent(new CustomEvent('gsc-chat-thinking', { detail: { chatId: conversationId, on: false } }));
    }
  }

  function handleInput(v: string) {
    setInput(v);
    const at = v.lastIndexOf('@');
    if (at >= 0 && !/[\s@]/.test(v.slice(at + 1))) {
      setMentionQuery(v.slice(at + 1));
    } else if (mentionQuery !== null) {
      setMentionQuery(null);
    }
  }

  function pickMention(m: Mention) {
    setMentions((prev) => (prev.some((x) => x.kind === m.kind && x.id === m.id) ? prev : [...prev, m]));
    const at = input.lastIndexOf('@');
    if (at >= 0) setInput(input.slice(0, at));
    setMentionQuery(null);
    saveRecentMention(m);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 2px 12px', borderBottom: '0.5px solid var(--line)' }}>
        <span style={{ fontSize: 14, fontWeight: 500 }}>{title ?? t('nav.conversations')}</span>
        <span style={{ display: 'flex', gap: 14, color: 'var(--ink-3)' }}>
          <SearchIcon />
          <PanelIcon />
        </span>
      </div>
      <div className={styles.stream} style={{ flex: 1, overflowY: 'auto' }} ref={streamRef}>
        {messages.length === 0 ? (
          <div className={styles.empty}>{t('chat.empty')}</div>
        ) : messages.map((m) => (
          <div key={m.id} className={`${styles.row} ${m.role === 'user' ? styles.rowUser : styles.rowAgent}`}>
            <div className={`${styles.bubble} ${m.role === 'user' ? styles.bubbleUser : styles.bubbleAgent}`}>
              {m.content ? <div>{m.content}</div> : null}
              <MessageBlocks
                blocks={m.blocks}
                onOpenFlow={setFlowId}
                onOpenItem={onOpenItem ?? (() => undefined)}
                onResolved={() => { load(); onConversationsChanged?.(); }}
              />
            </div>
          </div>
        ))}
      </div>
      {flowId ? (
        <FlowPanel
          uiflowId={flowId}
          onClose={() => setFlowId(null)}
          onCompleted={() => {
            load();
            onConversationsChanged?.();
          }}
        />
      ) : null}
      <div style={{ paddingTop: 8, position: 'relative' }}>
        {mentions.length > 0 ? (
          <div className={mentionStyles.mentionRow}>
            {mentions.map((m) => (
              <button
                key={`${m.kind}:${m.id}`}
                type="button"
                className={mentionStyles.mentionChip}
                title={`移除引用：${m.title}`}
                onClick={() => setMentions((prev) => prev.filter((x) => !(x.kind === m.kind && x.id === m.id)))}
              >
                <span className={mentionStyles.mentionChipTitle}>@{m.title}</span>
                <span className={mentionStyles.mentionChipX}>✕</span>
              </button>
            ))}
          </div>
        ) : null}
        {mentionQuery !== null ? (
          <MentionPicker query={mentionQuery} onPick={pickMention} onDismiss={() => setMentionQuery(null)} />
        ) : null}
        <textarea
          className={styles.composerCapsule}
          rows={1}
          placeholder="Describe something to build, change, or fix"
          value={input}
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {sendError ? (
          <div style={{ padding: '4px 2px 0', fontSize: 11, color: '#c2410c' }}>{t('chat.sendFailed')}</div>
        ) : null}
        <div className={styles.composerMeta}>
          <span className={styles.composerMetaGroup}>
            <span>+</span>
            <span>This computer</span>
            <span>Choose folder</span>
          </span>
          <span className={styles.composerMetaGroup}>
            <span>mimo-v2.6-pro</span>
            <span>High</span>
            <span>Auto</span>
            <button type="button" className={styles.sendBtn} disabled={busy || !input.trim()} onClick={() => void send()} style={{ width: 26, height: 26 }}>↑</button>
          </span>
        </div>
      </div>
    </div>
  );
}
