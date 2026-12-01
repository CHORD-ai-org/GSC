import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createCluster } from './clusters.ts';
import { createUser, listShares } from './users.ts';
import { createInviteCode, redeemInviteCode } from './invites.ts';

describe('E7 — local invite codes', () => {
  it('mints a signed code and redeems it into the same share grant', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-invite-'));
    const handle: DatabaseHandle = createDatabase();
    await handle.exec(migrationSql());
    const owner = await createUser(handle.db, 'Owner');
    const cluster = await createCluster(handle.db, { title: 'Invite fixture', description: '' } as Parameters<typeof createCluster>[1], owner.id);
    const invite = createInviteCode(dir, { clusterId: cluster.id, role: 'edit', ttlHours: 24 });
    expect(invite.code).toContain('.');
    const redeemed = await redeemInviteCode(handle.db, dir, invite.code, 'Guest One');
    expect(redeemed.ok).toBe(true);
    if (redeemed.ok) {
      const shares = await listShares(handle.db, cluster.id);
      expect(shares.some((s) => s.user_id === redeemed.userId && s.role === 'edit')).toBe(true);
    }
  });

  it('rejects tampered and malformed codes', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-invite-'));
    const handle = createDatabase();
    await handle.exec(migrationSql());
    const owner = await createUser(handle.db, 'Owner 2');
    const cluster = await createCluster(handle.db, { title: 'Invite fixture 2', description: '' } as Parameters<typeof createCluster>[1], owner.id);
    const code = createInviteCode(dir, { clusterId: cluster.id }).code;
    expect((await redeemInviteCode(handle.db, dir, `${code.slice(0, -2)}xx`, 'Bad')).ok).toBe(false);
    /* 联合类型必须先收窄 ok 才能取 reason；直接 .reason 会让 `npm run check` 红。 */
    const garbage = await redeemInviteCode(handle.db, dir, 'garbage', 'Bad');
    expect(garbage.ok).toBe(false);
    if (!garbage.ok) expect(garbage.reason).toBe('invalid');
    const empty = await redeemInviteCode(handle.db, dir, '', 'Bad');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.reason).toBe('invalid');
  });
});
