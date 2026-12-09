import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from '../config.ts';
import { createAuthz } from '../authz.ts';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem } from '../repo/items.ts';
import { addContextMember, createContext } from '../repo/contexts.ts';
import { addClusterMember, createCluster } from '../repo/clusters.ts';
import { createUser, grantScopeShare, revokeScopeShare, shareCluster } from '../repo/users.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('context access boundary (RD-04-004)', () => {
  it('is owner-or-explicit-grant; a cluster share does not leak, revocation denies instantly', async () => {
    const config = readConfig({
      PGLITE_DIR: path.join(mkdtempSync(path.join(tmpdir(), 'gsc-ctx-access-')), 'pglite'),
      GSC_AUTH_REQUIRED: '1',
    });
    const alice = await createUser(handle.db, 'Alice');
    const bob = await createUser(handle.db, 'Bob');

    const item = await createItem(handle.db, {
      type: 'raw.document', title: 'Shared doc', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'body' },
    }, undefined, alice.id);

    // Alice's Cluster, shared to Bob → Bob may read the item.
    const cluster = await createCluster(handle.db, { title: 'Cluster', description: '' }, alice.id);
    await addClusterMember(handle.db, cluster.id, item.id);
    const shared = await shareCluster(handle.db, cluster.id, bob.id, 'view');
    expect(shared.ok).toBe(true);

    // Alice's Context over the same item.
    const context = await createContext(handle.db, {
      title: 'Ctx', subject: 's', scope: 'sc', purpose: 'p',
    }, alice.id);
    await addContextMember(handle.db, context.id, item.id);

    const authzAlice = createAuthz(config, handle.db, alice.id);
    const authzBob = createAuthz(config, handle.db, bob.id);

    // Owner reads; non-owner does not, even though the Cluster share grants the item.
    expect(await authzAlice.canViewContext(context.id)).toBe(true);
    expect(await authzBob.canViewItem(item.id)).toBe(true);
    expect(await authzBob.canViewContext(context.id)).toBe(false);

    // An explicit Context grant is what opens it, and shows up in visibleContextIds().
    expect((await grantScopeShare(handle.db, 'context', context.id, bob.id, 'view')).ok).toBe(true);
    expect(await authzBob.canViewContext(context.id)).toBe(true);
    expect(Array.from((await authzBob.visibleContextIds()) ?? [])).toContain(context.id);

    // Revocation denies immediately; a second revoke is a no-op false.
    expect(await revokeScopeShare(handle.db, 'context', context.id, bob.id)).toBe(true);
    expect(await authzBob.canViewContext(context.id)).toBe(false);
    expect(await revokeScopeShare(handle.db, 'context', context.id, bob.id)).toBe(false);
  });
});
