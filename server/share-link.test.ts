import { beforeAll, describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { eq } from 'drizzle-orm';
import { readConfig } from './config.ts';
import { createApiRouter } from './router.ts';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { shareLinks, users } from './persistence/schema.ts';
import { createCluster } from './repo/clusters.ts';
import { createItem } from './repo/items.ts';
import { addClusterMember } from './repo/clusters.ts';

let handle: DatabaseHandle;
let router: ReturnType<typeof createApiRouter>;
const OWNER = 'usr_share_owner';

function fakeReq(method: string, url: string, body?: unknown): IncomingMessage {
  const req = Readable.from(body ? [JSON.stringify(body)] : []) as IncomingMessage;
  Object.assign(req, { method, url, headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  return req;
}
function fakeRes() {
  const res = { statusCode: 200, body: '', headers: {} as Record<string, string>,
    setHeader(this: { headers: Record<string, string> }, k: string, v: string) { this.headers[k.toLowerCase()] = String(v); },
    end(this: { body: string }, c?: string) { this.body = c ?? ''; },
  } as unknown as ServerResponse & { body: string; headers: Record<string, string> };
  return res;
}
async function call(method: string, url: string, body?: unknown) {
  const res = fakeRes();
  await router(fakeReq(method, url, body), res, () => {});
  return res;
}

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: OWNER, name: 'Owner', created_at: new Date() });
  router = createApiRouter(readConfig({ PGLITE_DIR: './.data/share-link-test/db' }), handle.db);
});

describe('AI link — project-level, 30 days, revocable', () => {
  it('creates a link once, serves markdown with safety headers, then revokes', async () => {
    const cluster = await createCluster(handle.db, { title: 'AI Link 项目', description: '对外可读的定义' } as Parameters<typeof createCluster>[1], OWNER);
    const item = await createItem(handle.db, {
      type: 'raw.document', title: '访谈记录', domain: 'knowledge', origin: 'user',
      fields: { content_text: '这是正文，页面不应包含全文。' },
    });
    await addClusterMember(handle.db, cluster.id, item.id);

    const created = await call('POST', `/api/clusters/${cluster.id}/ai-links`, {});
    expect(created.statusCode).toBe(201);
    const body = JSON.parse(created.body);
    expect(body.url_path.startsWith('/p/gsl_')).toBe(true);
    expect(body.token).toMatch(/^gsl_/);

    const page = await call('GET', body.url_path);
    expect(page.statusCode).toBe(200);
    expect(page.headers['content-type']).toContain('text/markdown');
    expect(page.headers['x-robots-tag']).toContain('noindex');
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers['referrer-policy']).toBe('no-referrer');
    expect(page.body).toContain('AI Link 项目');
    expect(page.body).toContain('访谈记录');
    expect(page.body).not.toContain('这是正文，页面不应包含全文。');
    expect(page.body).toContain('明确答不了');

    const list = await call('GET', `/api/clusters/${cluster.id}/ai-links`);
    const linkId = JSON.parse(list.body).links[0].id;
    const revoked = await call('DELETE', `/api/clusters/${cluster.id}/ai-links/${linkId}`);
    expect(revoked.statusCode).toBe(200);
    const after = await call('GET', body.url_path);
    expect(after.statusCode).toBe(404);
  });

  it('rejects unknown tokens and expired links with the same 404', async () => {
    expect((await call('GET', '/p/gsl_not_real')).statusCode).toBe(404);
    const cluster = await createCluster(handle.db, { title: 'Expired', description: '' } as Parameters<typeof createCluster>[1], OWNER);
    const created = await call('POST', `/api/clusters/${cluster.id}/ai-links`, {});
    const { token } = JSON.parse(created.body);
    await handle.db.update(shareLinks)
      .set({ expires_at: new Date(Date.now() - 1000) })
      .where(eq(shareLinks.token_hash, (await import('node:crypto')).createHash('sha256').update(token).digest('hex')));
    expect((await call('GET', `/p/${token}`)).statusCode).toBe(404);
  });
});
