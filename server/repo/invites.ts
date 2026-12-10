/**
 * E7 — local invite codes. No new identity system and no new table: a signed
 * token (HMAC over clusterId/role/expiry, key in the existing encrypted secret
 * store) is redeemed into the SAME shareCluster grant an owner would make
 * manually. CHORD login can later replace the redeem step without changing
 * the token format.
 */
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Database } from '../persistence/client.ts';
import { readSecret, writeSecret } from '../storage/secrets.ts';
import { createUser, getUser, shareCluster } from './users.ts';

const SECRET_ID = 'invite_hmac';

function secret(secretDir: string): string {
  const existing = readSecret(secretDir, SECRET_ID);
  if (existing) return existing;
  const generated = randomUUID() + randomUUID();
  writeSecret(secretDir, SECRET_ID, generated);
  return generated;
}

type Payload = { clusterId: string; role: 'view' | 'edit' | 'manage'; exp: number; nonce: string };

function sign(payload: Payload, key: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function createInviteCode(
  secretDir: string,
  input: { clusterId: string; role?: 'view' | 'edit' | 'manage'; ttlHours?: number },
): { code: string; expiresAt: string; role: Payload['role'] } {
  const payload: Payload = {
    clusterId: input.clusterId,
    role: input.role ?? 'view',
    exp: Date.now() + Math.min(Math.max(input.ttlHours ?? 72, 1), 720) * 3_600_000,
    nonce: randomUUID().slice(0, 8),
  };
  return { code: sign(payload, secret(secretDir)), expiresAt: new Date(payload.exp).toISOString(), role: payload.role };
}

export type InviteRedeemResult =
  | { ok: true; userId: string; role: Payload['role']; expiresAt: string }
  | { ok: false; reason: 'expired' | 'invalid' | 'grant_failed' };

export async function redeemInviteCode(
  db: Database,
  secretDir: string,
  code: string,
  target: string | { userId?: string; name?: string },
): Promise<InviteRedeemResult> {
  const [body, mac] = code.split('.');
  if (!body || !mac) return { ok: false, reason: 'invalid' };
  const expected = createHmac('sha256', secret(secretDir)).update(body).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'invalid' };
  let payload: Payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Payload; }
  catch { return { ok: false, reason: 'invalid' }; }
  if (!payload.exp || payload.exp < Date.now()) return { ok: false, reason: 'expired' };

  /* 优先用**已登录身份**：原实现忽略登录、每次兑换都新建 user，
     结果「兑换成功了但我在项目里看不到」。传字符串时保留老行为（无登录态）。 */
  const t = typeof target === 'string' ? { name: target } : target;
  let user = t.userId ? await getUser(db, t.userId) : undefined;
  if (!user) {
    user = await createUser(db, (t.name ?? '').trim().slice(0, 80) || `Invited ${payload.nonce}`);
  }
  const grant = await shareCluster(db, payload.clusterId, user.id, payload.role);
  if (!grant.ok) return { ok: false, reason: 'grant_failed' };
  return { ok: true, userId: user.id, role: payload.role, expiresAt: new Date(payload.exp).toISOString() };
}
