/**
 * PLAN-11 M1 · Google OAuth 2.0（PKCE）。照 `xoauth.ts` 的结构，换成 Google 端点。
 *
 * 未配置 client id/secret 时 `googleConfigured()` 为 false，路由如实返回「未配置」，
 * 不假装能连（与 X 的做法一致）。
 *
 * scope 只要 `drive.readonly`：GSC 不写用户云盘（PLAN-11 D2）。
 */
import { createHash, randomBytes } from 'node:crypto';
import type { Config } from '../config.ts';

export const GOOGLE_PROVIDER = 'google';

const AUTHORIZE_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

/** 只读 + 身份。故意不含 drive.file / drive（写或全量）。 */
export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'openid',
  'email',
].join(' ');

export function googleConfigured(config: Config): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret);
}

export function newVerifier(): string {
  return randomBytes(48).toString('base64url');
}

export function authorizeUrl(config: Config, redirectUri: string, verifier: string, state: string): string {
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: config.googleClientId,
    redirect_uri: redirectUri,
    state,
    scope: GOOGLE_SCOPES,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    /* 离线访问才能拿到 refresh_token；否则 access_token 一小时就废，用户每小时重连一次。 */
    access_type: 'offline',
    prompt: 'consent',
  });
  return `${AUTHORIZE_ENDPOINT}?${q.toString()}`;
}

export type GoogleTokenPair = {
  access_token: string;
  refresh_token?: string;
  scope?: string;
  expires_in?: number;
};

export async function exchangeCode(
  config: Config,
  code: string,
  verifier: string,
  redirectUri: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleTokenPair> {
  const res = await fetchImpl(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      code_verifier: verifier,
    }),
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Google token HTTP ${res.status}: ${msg.slice(0, 160)}`);
  }
  const d = (await res.json()) as GoogleTokenPair;
  if (!d.access_token) throw new Error('Google token 响应缺少 access_token');
  return d;
}

/** access_token 只有一小时；过期用它换新的（refresh_token 不会变）。 */
export async function refreshAccessToken(
  config: Config,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleTokenPair> {
  const res = await fetchImpl(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
    }),
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Google refresh HTTP ${res.status}: ${msg.slice(0, 160)}`);
  }
  const d = (await res.json()) as GoogleTokenPair;
  if (!d.access_token) throw new Error('Google refresh 响应缺少 access_token');
  return d;
}
