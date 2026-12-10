/**
 * 登录遮罩（Supabase Auth）。
 *
 * 触发：① 配了 Supabase 且本地无 session；② 任何请求 401；③ 退出登录。
 * 未配置 Supabase 时直接透传——本地开发行为不变。
 */
import { useEffect, useState, type ReactNode } from 'react';
import { supabaseAuth } from '../lib/supabaseAuth.ts';
import styles from './login.module.css';

export function LoginGate({ children }: { children: ReactNode }) {
  const [needed, setNeeded] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const sb = supabaseAuth();
    if (!sb) {
      setChecking(false);
      return;
    }
    void sb.auth.getSession().then(({ data }) => {
      setNeeded(!data.session);
      setChecking(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      if (session) setNeeded(false);
    });
    const onRequired = () => setNeeded(true);
    window.addEventListener('gsc-auth-required', onRequired);
    return () => {
      window.removeEventListener('gsc-auth-required', onRequired);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabaseAuth();
    if (!sb) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signup') {
        const { data, error: err } = await sb.auth.signUp({ email, password });
        if (err) throw err;
        /* 开了邮箱确认时不会给 session——如实提示，不假装登录成功 */
        if (!data.session) {
          setNotice('注册成功，请到邮箱点确认链接后再登录。');
          setMode('signin');
        } else {
          location.reload();
        }
      } else {
        const { error: err } = await sb.auth.signInWithPassword({ email, password });
        if (err) throw err;
        /* 整页刷新：所有界面从头拉一遍，避免残留旧身份的数据 */
        location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setBusy(false);
    }
  }

  if (checking) return null;
  if (!supabaseAuth() || !needed) return <>{children}</>;

  return (
    <div className={styles.wrap}>
      <form className={styles.card} onSubmit={submit}>
        <h1 className={styles.title}>{mode === 'signup' ? '创建账号' : '登录 GSC'}</h1>
        <p className={styles.sub}>
          {mode === 'signup'
            ? '用邮箱注册，之后手机和桌面浏览器都能登录同一份信息。'
            : '登录后你的条目、项目与 Agent 接入都在这一份里。'}
        </p>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-email">邮箱</label>
          <input id="auth-email" className={styles.input} type="email" autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-password">密码</label>
          <input id="auth-password" className={styles.input} type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
        </div>

        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? '处理中…' : mode === 'signup' ? '注册' : '登录'}
        </button>

        {error ? <div className={styles.error}>{error}</div> : null}
        {notice ? <div className={styles.hint}>{notice}</div> : null}

        <div className={styles.hint}>
          {mode === 'signup' ? (
            <>已有账号？
              <button className={styles.linkButton} type="button" onClick={() => { setMode('signin'); setError(''); }}>改为登录</button>
            </>
          ) : (
            <>还没有账号？
              <button className={styles.linkButton} type="button" onClick={() => { setMode('signup'); setError(''); }}>创建一个</button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
