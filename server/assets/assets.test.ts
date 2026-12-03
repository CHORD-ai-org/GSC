import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extFor, maxBytesFor, profileFor, resolveMime } from './registry.ts';
import { makeStore } from '../storage/store.ts';
import { readConfig } from '../config.ts';

const cfg = (dir: string) => readConfig({ PGLITE_DIR: path.join(dir, 'db'), STORAGE_DIR: dir });

describe('asset registry (D-128)', () => {
  it('maps images to keep-always with no processors', () => {
    const p = profileFor('image/png', 'logo.png')!;
    expect(p.class).toBe('image');
    expect(p.preview).toBe('image');
    expect(p.retention).toBe('keep');
    expect(p.processors).toEqual([]);
  });

  it('maps pdf to document with a text-layer derivation', () => {
    const p = profileFor('application/pdf', '访谈.pdf')!;
    expect(p.class).toBe('document');
    expect(p.processors).toContain('text-layer');
    expect(p.retention).toBe('keep');
  });

  it('maps plain text to discard-after-derive', () => {
    const p = profileFor('text/markdown', 'notes.md')!;
    expect(p.class).toBe('text');
    expect(p.retention).toBe('derive-then-discard');
  });

  it('rejects unknown types instead of guessing', () => {
    expect(profileFor('application/x-msdownload', 'setup.exe')).toBeNull();
    expect(profileFor('', 'setup.exe')).toBeNull();
  });

  it('falls back to extension when the browser sends no mime', () => {
    expect(resolveMime('', 'a.PNG')).toBe('image/png');
    expect(profileFor('', 'a.PNG')?.class).toBe('image');
  });

  it('derives the on-disk extension from mime, never from the filename', () => {
    expect(extFor(profileFor('image/jpeg', 'x.png')!, 'image/jpeg')).toBe('jpg');
    expect(extFor(profileFor('text/markdown', 'x.md')!, 'text/markdown')).toBe('txt');
  });
});

describe('blob store (D-128)', () => {
  it('round-trips bytes exactly (the whole point of not using file.text())', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-blob-'));
    const store = makeStore(cfg(dir));
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00]);
    const ref = await store.put('raw_1.png', png, 'image/png');
    expect(ref.ref).toBe('data/files/raw_1.png');
    expect(ref.size).toBe(png.length);
    const back = await store.get(ref.ref);
    expect(back.bytes.equals(png)).toBe(true);
  });

  it('ignores path traversal in keys and refs', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-blob-'));
    const store = makeStore(cfg(dir));
    const ref = await store.put('../../evil.png', Buffer.from('x'), 'image/png');
    expect(ref.ref).toBe('data/files/evil.png');
    const back = await store.get('data/files/../../../evil.png');
    expect(back.bytes.toString()).toBe('x');
  });

  it('treats remove as idempotent (discard must be safe to retry)', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-blob-'));
    const store = makeStore(cfg(dir));
    await store.put('a.png', Buffer.from('x'), 'image/png');
    await store.remove('data/files/a.png');
    await expect(store.remove('data/files/a.png')).resolves.toBeUndefined();
    expect(await store.exists('data/files/a.png')).toBe(false);
  });

  it('honours the GSC_ASSET_MAX_MB override', () => {
    const p = profileFor('image/png', 'a.png')!;
    process.env.GSC_ASSET_MAX_MB = '1';
    expect(maxBytesFor(p, cfg('/tmp'))).toBe(1024 * 1024);
    delete process.env.GSC_ASSET_MAX_MB;
    expect(maxBytesFor(p, cfg('/tmp'))).toBeGreaterThan(1024 * 1024);
  });
});
