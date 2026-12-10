/**
 * Supabase Auth 客户端（浏览器端）。
 *
 * GSC 的鉴权是资源服务器模式——只验 JWT、不发 token。登录必须由 Supabase Auth 完成，
 * 前端拿到的 access_token 直接当 Bearer 用。
 *
 * 未配置 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 时返回 null：
 * 本地开发（GSC_AUTH_REQUIRED 未开）不需要登录，行为与之前一致。
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let client: SupabaseClient | null | undefined;

export function supabaseAuth(): SupabaseClient | null {
  if (client !== undefined) return client;
  client = URL && ANON_KEY
    ? createClient(URL, ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;
  return client;
}

const CACHE_KEY = 'gsc.jwt';

/* vitest 跑在 node 环境没有 localStorage，所有访问都要兜底 */
function readCache(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(CACHE_KEY);
  } catch {
    return null;
  }
}

function writeCache(token: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) localStorage.setItem(CACHE_KEY, token);
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    /* 隐私模式写入会抛，忽略 */
  }
}

/** 取当前 access_token。SDK 负责刷新；这里做一层同步缓存，避免每次请求都 await。 */
export async function currentAccessToken(): Promise<string | null> {
  const sb = supabaseAuth();
  if (!sb) return readCache();
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token ?? null;
    writeCache(token);
    return token;
  } catch {
    return readCache();
  }
}

export async function signOut(): Promise<void> {
  writeCache(null);
  await supabaseAuth()?.auth.signOut();
}
