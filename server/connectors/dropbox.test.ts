import { describe, expect, it } from 'vitest';
import { readConfig } from '../config.ts';
import { dropboxConfigured, dropboxConnector, DROPBOX_SCOPES } from './dropbox.ts';
import { connectorFor, CONNECTOR_IDS } from './index.ts';

const cfg = (over: Record<string, string> = {}) =>
  readConfig({ PGLITE_DIR: './.data/x', GSC_DROPBOX_APP_KEY: 'key', GSC_DROPBOX_APP_SECRET: 'sec', ...over });

describe('connector registry (PLAN-11 M3)', () => {
  it('resolves both providers and rejects unknown ones', () => {
    expect(connectorFor('google')?.id).toBe('google');
    expect(connectorFor('dropbox')?.id).toBe('dropbox');
    expect(connectorFor('onedrive')).toBeNull();
    expect(CONNECTOR_IDS).toEqual(['google', 'dropbox']);
  });
});

describe('dropbox connector', () => {
  it('reports unconfigured without app key/secret', () => {
    expect(dropboxConfigured(readConfig({ PGLITE_DIR: './.data/x' }))).toBe(false);
    expect(dropboxConfigured(cfg())).toBe(true);
  });

  it('asks for offline access (refresh token) with read-only scopes and PKCE', () => {
    const url = new URL(dropboxConnector.authorizeUrl(cfg(), 'http://127.0.0.1:8793/api/auth/dropbox/callback', 'v1', 's1'));
    expect(url.searchParams.get('token_access_type')).toBe('offline');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe(DROPBOX_SCOPES);
    expect(DROPBOX_SCOPES).not.toMatch(/write|delete/i);
  });

  it('parses folder entries and leaves mime empty (registry falls back to extension)', async () => {
    const fake: typeof fetch = async () => new Response(JSON.stringify({
      entries: [
        { '.tag': 'file', id: 'id:1', name: 'logo.png', path_display: '/docs/logo.png', rev: 'r1', size: 3452 },
        { '.tag': 'folder', id: 'id:2', name: 'docs', path_display: '/docs' },
        { '.tag': 'deleted', id: 'id:3', name: 'old.png' },
      ],
      cursor: 'cur-1',
      has_more: true,
    }), { status: 200 });

    const out = await dropboxConnector.list(cfg(), 'at', { folder: '/docs' }, fake);
    expect(out.files).toHaveLength(1);
    expect(out.files[0]).toMatchObject({ id: 'id:1', name: 'logo.png', mime: '', version: 'r1', path: '/docs/logo.png' });
    expect(out.nextPageToken).toBe('cur-1');
  });

  it('downloads by path through the Dropbox-API-Arg header', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    let seenArg = '';
    const fake: typeof fetch = async (_input, init) => {
      seenArg = String((init?.headers as Record<string, string>)['Dropbox-API-Arg'] ?? '');
      return new Response(png, { status: 200 });
    };
    const got = await dropboxConnector.download(cfg(), 'at', {
      id: 'id:1', name: 'logo.png', mime: '', version: 'r1', path: '/docs/logo.png',
    }, fake);
    expect(JSON.parse(seenArg)).toEqual({ path: '/docs/logo.png' });
    expect(got.bytes.equals(png)).toBe(true);
    expect(got.name).toBe('logo.png');
  });

  it('maps deleted entries to removals and carries the cursor forward', async () => {
    const fake: typeof fetch = async () => new Response(JSON.stringify({
      entries: [
        { '.tag': 'deleted', id: 'id:9', name: 'gone.png', path_display: '/docs/gone.png' },
        { '.tag': 'file', id: 'id:10', name: 'new.md', path_display: '/docs/new.md', rev: 'r2' },
      ],
      cursor: 'cur-2',
    }), { status: 200 });

    const out = await dropboxConnector.listChanges(cfg(), 'at', 'cur-1', fake);
    expect(out.changes).toHaveLength(2);
    expect(out.changes[0]).toMatchObject({ fileId: 'id:9', removed: true });
    expect(out.changes[1].file?.name).toBe('new.md');
    expect(out.nextCursor).toBe('cur-2');
  });
});
