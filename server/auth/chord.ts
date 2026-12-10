/**
 * G11 P2 — CHORD as authorization server. GSC is a RESOURCE SERVER only:
 * verify the bearer JWT against CHORD JWKS, enforce gsc.read / gsc.propose
 * scopes, map chord_subject -> local users.id, cache verification briefly.
 * No login page, no client registration, no token minting lives here.
 */
import { createHash, createPublicKey, createVerify, timingSafeEqual, verify as cryptoVerify } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { chordIdentities } from '../persistence/schema.ts';
import { createUser, getUser } from '../repo/users.ts';

export type ChordClaims = { subject: string; scopes: string[]; email?: string; role?: string };
export type ChordVerifierInput = {
  issuer: string;
  jwksUrl: string;
  audience: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  ttlMs?: number;
};

const DEFAULT_USER_ID = 'usr_local';

const base64url = (s: string) => Buffer.from(s, 'base64url').toString('utf8');

function constantEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

type Jwk =
  | { kty: 'RSA'; kid?: string; n: string; e: string; alg?: string }
  | { kty: 'EC'; kid?: string; crv: string; x: string; y: string; alg?: string };

export function createChordVerifier(input: ChordVerifierInput) {
  if (!input.issuer || !input.jwksUrl) return null;
  const fetchImpl = input.fetchImpl ?? fetch;
  const now = input.now ?? (() => Date.now());
  const ttl = input.ttlMs ?? 60_000;
  const cache = new Map<string, { claims: ChordClaims; until: number }>();
  let jwks: { keys: Jwk[] } | null = null;
  let jwksUntil = 0;

  async function loadJwks(): Promise<Jwk[]> {
    if (jwks && now() < jwksUntil) return jwks.keys;
    const res = await fetchImpl(input.jwksUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`chord_jwks_${res.status}`);
    const body = await res.json() as { keys: Jwk[] };
    if (!Array.isArray(body.keys)) throw new Error('chord_jwks_invalid');
    jwks = body;
    jwksUntil = now() + 5 * 60_000;
    return body.keys;
  }

  return {
    /** Verify JWT signature + claims. Returns null for any invalid token. */
    async verify(token: string): Promise<ChordClaims | null> {
      const cached = cache.get(token);
      if (cached && now() < cached.until) return cached.claims;
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      try {
        const header = JSON.parse(base64url(parts[0])) as { alg?: string; kid?: string; typ?: string };
        const keys = await loadJwks();
        const signed = `${parts[0]}.${parts[1]}`;
        const sig = Buffer.from(parts[2], 'base64url');
        const pickJwk = (kty: 'RSA' | 'EC') =>
          header.kid
            ? keys.find((k) => k.kid === header.kid && k.kty === kty)
            : keys.find((k) => k.kty === kty);

        /* RS256（CHORD/旧 Supabase）与 ES256（Supabase 新项目默认 P-256）。
           JWT 的 ECDSA 签名是裸 r||s，必须 dsaEncoding:'ieee-p1363'，否则 Node 按 DER 解析必失败。 */
        let signatureOk = false;
        if (header.alg === 'RS256') {
          const jwk = pickJwk('RSA');
          if (jwk && jwk.kty === 'RSA') {
            const key = createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e }, format: 'jwk' });
            const verifier = createVerify('RSA-SHA256');
            verifier.update(signed);
            signatureOk = verifier.verify(key, sig);
          }
        } else if (header.alg === 'ES256') {
          const jwk = pickJwk('EC');
          if (jwk && jwk.kty === 'EC') {
            const key = createPublicKey({ key: { kty: 'EC', crv: jwk.crv, x: jwk.x, y: jwk.y }, format: 'jwk' });
            signatureOk = cryptoVerify('sha256', Buffer.from(signed), { key, dsaEncoding: 'ieee-p1363' }, sig);
          }
        }
        if (!signatureOk) return null;
        const claims = JSON.parse(base64url(parts[1])) as {
          iss?: string; aud?: string | string[]; sub?: string; exp?: number;
          scope?: string; email?: string; role?: string;
        };
        if (claims.iss !== input.issuer) return null;
        const aud = Array.isArray(claims.aud) ? claims.aud : claims.aud ? [claims.aud] : [];
        if (!aud.includes(input.audience)) return null;
        if (!claims.exp || claims.exp * 1000 <= now()) return null;
        if (!claims.sub) return null;
        const scopes = (claims.scope ?? '').split(/\s+/).filter(Boolean);
        const result: ChordClaims = {
          subject: claims.sub,
          scopes,
          ...(claims.email ? { email: claims.email } : {}),
          ...(claims.role ? { role: claims.role } : {}),
        };
        cache.set(token, { claims: result, until: now() + ttl });
        return result;
      } catch {
        return null;
      }
    },
  };
}

const ALLOWED_SCOPES = new Set(['gsc.read', 'gsc.propose']);

export function hasScope(claims: ChordClaims, needed: 'read' | 'propose'): boolean {
  /* 两种授权模型：CHORD 用 gsc.read/gsc.propose 细粒度 scope；
     Supabase Auth 的登录 token 没有自定义 scope，只有 role:"authenticated"，
     对已登录用户放行 read/propose（写入仍是提案，不直接改事实库）。 */
  if (claims.role === 'authenticated') return true;
  const required = needed === 'read' ? 'gsc.read' : 'gsc.propose';
  return claims.scopes.includes(required) && claims.scopes.every((s) => ALLOWED_SCOPES.has(s));
}

/**
 * 外部 subject → 本地 user。三种情况：
 *  1. 见过 → 复用映射；
 *  2. **首次接入**（映射表空）且 `usr_local` 存在 → 认领给它（单机时代的数据都挂在它名下）；
 *  3. 其余 → 新建（第二个人起各自独立）。
 */
export async function resolveChordUser(db: Database, claims: ChordClaims): Promise<string> {
  const existing = await db.select().from(chordIdentities).where(eq(chordIdentities.subject, claims.subject)).then((r) => r[0]);
  if (existing && (await getUser(db, existing.user_id))) return existing.user_id;
  const now = new Date();

  if (!existing) {
    const links = await db.select({ subject: chordIdentities.subject }).from(chordIdentities).limit(1);
    if (links.length === 0 && (await getUser(db, DEFAULT_USER_ID))) {
      await db.insert(chordIdentities).values({
        subject: claims.subject, user_id: DEFAULT_USER_ID, created_at: now, updated_at: now,
      }).onConflictDoUpdate({ target: chordIdentities.subject, set: { updated_at: now } });
      return DEFAULT_USER_ID;
    }
  }

  const name = claims.email || `CHORD ${claims.subject.slice(0, 12)}`;
  const user = await createUser(db, name.slice(0, 80));
  await db.insert(chordIdentities).values({
    subject: claims.subject, user_id: user.id, created_at: now, updated_at: now,
  }).onConflictDoUpdate({
    target: chordIdentities.subject,
    set: { user_id: user.id, updated_at: now },
  });
  return user.id;
}

/** Digest helper for cache keys in tests/diagnostics (never a secret). */
export function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 12);
}

export { constantEqual };
