import { describe, expect, it } from 'vitest';
import { readConfig } from '../config.ts';
import { authorizeUrl, GOOGLE_SCOPES, googleConfigured, refreshAccessToken } from '../integrations/google-oauth.ts';
import { downloadFile, DriveError, listFiles } from './google-drive.ts';

const cfg = (over: Record<string, string> = {}) =>
  readConfig({ PGLITE_DIR: './.data/x', GSC_GOOGLE_CLIENT_ID: 'cid', GSC_GOOGLE_CLIENT_SECRET: 'sec', ...over });

describe('google oauth (PLAN-11 M1)', () => {
  it('reports unconfigured when client id/secret are missing', () => {
    expect(googleConfigured(readConfig({ PGLITE_DIR: './.data/x' }))).toBe(false);
    expect(googleConfigured(cfg())).toBe(true);
  });

  it('asks only for read-only drive access, with PKCE and offline refresh', () => {
    const url = new URL(authorizeUrl(cfg(), 'http://127.0.0.1:8793/api/auth/google/callback', 'verifier-1', 'state-1'));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('state')).toBe('state-1');
    expect(url.searchParams.get('scope')).toBe(GOOGLE_SCOPES);
    /* 写权限绝不要 */
    expect(GOOGLE_SCOPES).toContain('drive.readonly');
    expect(GOOGLE_SCOPES).not.toMatch(/auth\/drive(\.file)?(\s|$)/);
  });

  it('refreshes with the stored refresh token', async () => {
    const fake: typeof fetch = async (input, init) => {
      const body = String(init?.body ?? '');
      expect(body).toContain('grant_type=refresh_token');
      expect(body).toContain('client_secret=sec');
      return new Response(JSON.stringify({ access_token: 'new-at', expires_in: 3600 }), { status: 200 });
    };
    const t = await refreshAccessToken(cfg(), 'rt-1', fake);
    expect(t.access_token).toBe('new-at');
  });
});

describe('google drive client (PLAN-11 M1)', () => {
  it('lists non-folder, non-trashed files with a bounded field set', async () => {
    let seen = '';
    const fake: typeof fetch = async (input) => {
      seen = String(input);
      return new Response(JSON.stringify({
        files: [
          { id: 'f1', name: 'gsc-logo.png', mimeType: 'image/png', size: '3452', modifiedTime: '2026-12-04T10:00:00Z' },
          { id: 'f2', name: '断行', mimeType: 'application/pdf' },
          { name: 'no-id' },
        ],
        nextPageToken: 'tok2',
      }), { status: 200 });
    };
    const out = await listFiles(cfg(), 'at', { q: 'name contains "logo"' }, fake);
    expect(out.files).toHaveLength(2);
    expect(out.files[0]).toMatchObject({ id: 'f1', name: 'gsc-logo.png', size: 3452 });
    expect(out.nextPageToken).toBe('tok2');
    /* 查询必须自带过滤，否则会把回收站和文件夹也拉进来（URLSearchParams 把空格编成 +） */
    const decoded = decodeURIComponent(seen.replace(/\+/g, ' '));
    expect(decoded).toContain('trashed = false');
    expect(decoded).toContain('application/vnd.google-apps.folder');
    expect(decoded).toContain('files(id,name,mimeType');
    /* M2 需要 md5Checksum 判断是否变化，不加就得为了比对而下载整份文件 */
    expect(decoded).toContain('md5Checksum');
  });

  it('downloads binary content with alt=media', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    let seen = '';
    const fake: typeof fetch = async (input) => {
      seen = String(input);
      return new Response(png, { status: 200 });
    };
    const got = await downloadFile(cfg(), 'at', { id: 'f1', name: 'a.png', mimeType: 'image/png' }, fake);
    expect(seen).toContain('alt=media');
    expect(got.bytes.equals(png)).toBe(true);
    expect(got.name).toBe('a.png');
  });

  it('exports Google-native docs as text instead of failing', async () => {
    let seen = '';
    const fake: typeof fetch = async (input) => {
      seen = String(input);
      return new Response('文档正文', { status: 200 });
    };
    const got = await downloadFile(
      cfg(), 'at',
      { id: 'doc1', name: '会议记录', mimeType: 'application/vnd.google-apps.document' },
      fake,
    );
    expect(seen).toContain('/export?mimeType=text%2Fplain');
    expect(got.mime).toBe('text/plain');
    expect(got.name).toBe('会议记录.txt');
  });

  it('refuses Google types it cannot export', async () => {
    const fake: typeof fetch = async () => new Response('', { status: 200 });
    await expect(
      downloadFile(cfg(), 'at', { id: 'x', name: 'form', mimeType: 'application/vnd.google-apps.form' }, fake),
    ).rejects.toBeInstanceOf(DriveError);
  });
});
