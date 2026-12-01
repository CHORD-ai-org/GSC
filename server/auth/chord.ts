/**
 * G11 P2 — CHORD as authorization server. GSC is a RESOURCE SERVER only:
 * verify the bearer JWT against CHORD JWKS, enforce gsc.read / gsc.propose
 * scopes, map chord_subject -> local users.id, cache verification briefly.
 * No login page, no client registration, no token minting lives here.
 */
import { createHash, createPublicKey, createVerify, timingSafeEqual } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { chordIdentities } from '../persistence/schema.ts';
import { createUser, getUser } from '../repo/users.ts';

export type ChordClaims = { subject: string; scopes: string[]; email?: string };
export type ChordVerifierInput = {
  issuer: string;
  jwksUrl: string;
  audience: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  ttlMs?: number;
};

const base64url = (s: string) => Buffer.from(s, 'base64url').toString('utf8');

function constantEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

type Jwk = { kty: string; kid?: string; n: string; e: string; alg?: string };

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
        if (header.alg !== 'RS256') return null;
        const keys = await loadJwks();
        const jwk = header.kid ? keys.find((k) => k.kid === header.kid) : keys.find((k) => !k.kid || k.alg === 'RS256');
        if (!jwk || jwk.kty !== 'RSA' || !jwk.n || !jwk.e) return null;
        const key = createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e }, format: 'jwk' });
        const verifier = createVerify('RSA-SHA256');
        verifier.update(`${parts[0]}.${parts[1]}`);
        if (!verifier.verify(key, Buffer.from(parts[2], 'base64url'))) return null;
        const claims = JSON.parse(base64url(parts[1])) as {
          iss?: string; aud?: string | string[]; sub?: string; exp?: number;
          scope?: string; email?: string;
        };
        if (claims.iss !== input.issuer) return null;
        const aud = Array.isArray(claims.aud) ? claims.aud : claims.aud ? [claims.aud] : [];
        if (!aud.includes(input.audience)) return null;
        if (!claims.exp || claims.exp * 1000 <= now()) return null;
        if (!claims.sub) return null;
        const scopes = (claims.scope ?? '').split(/\s+/).filter(Boolean);
        const result: ChordClaims = { subject: claims.sub, scopes, ...(claims.email ? { email: claims.email } : {}) };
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
  const required = needed === 'read' ? 'gsc.read' : 'gsc.propose';
  return claims.scopes.includes(required) && claims.scopes.every((s) => ALLOWED_SCOPES.has(s));
}

/** Map one CHORD subject to a local user. Reuses an existing user when the
    subject was seen before; otherwise creates a dedicated local identity. */
export async function resolveChordUser(db: Database, claims: ChordClaims): Promise<string> {
  const existing = await db.select().from(chordIdentities).where(eq(chordIdentities.subject, claims.subject)).then((r) => r[0]);
  if (existing && (await getUser(db, existing.user_id))) return existing.user_id;
  const now = new Date();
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
