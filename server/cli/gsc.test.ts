import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { renderContextPack, renderHostConfig, readBinding, writeBinding, writeContextPack, isSafeTokenRef } from './gsc.ts';

describe('AGENT_INTEGRATION_RESEARCH P1 — gsc CLI core', () => {
  it('writes a project binding without secrets', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-cli-'));
    writeBinding(dir, {
      project_dir: dir, api_url: 'http://127.0.0.1:8788', cluster_id: 'clu_1',
      cluster_title: 'Demo', host: 'cursor', linked_at: '2026-12-01T00:00:00Z',
    });
    const raw = readFileSync(path.join(dir, '.gsc/project.json'), 'utf8');
    expect(raw).not.toContain('sk-');
    expect(readBinding(dir)?.cluster_id).toBe('clu_1');
  });

  it('generates host configs with env token refs only', () => {
    for (const host of ['cursor', 'claude', 'codex'] as const) {
      const cfg = renderHostConfig(host, 'http://127.0.0.1:8788/');
      expect(cfg).not.toBeNull();
      expect(cfg!.content).toContain('GSC_API_TOKEN');
      expect(cfg!.content.replace(/\\\\/g, '/')).toContain('server/mcp/index.ts');
      expect(cfg!.content).not.toContain('/api/v1/mcp');
      expect(isSafeTokenRef(cfg!.content)).toBe(true);
      expect(cfg!.content).not.toContain('sk-');
    }
  });

  it('renders a compact context pack with pointers and boundaries', () => {
    writeContextPack(mkdtempSync(path.join(tmpdir(), 'gsc-cli-')), {
      cluster_id: 'clu_1', title: 'Demo', description: 'd',
      four_asks: { info: 'A project about X' },
      boundary: { coverage: { strong: ['A'], thin: [], absent: ['B'] } },
      as_of: '2026-12-01', ref: 'v1/abc',
      top_items: [{ id: 'raw_1', title: 'Notes', source: 'web' }],
    });
    const text = renderContextPack({
      cluster_id: 'clu_1', title: 'Demo', description: 'd',
      four_asks: { info: 'A project about X' },
      boundary: { coverage: { strong: ['A'], thin: [], absent: ['B'] } },
      as_of: '2026-12-01', ref: 'v1/abc',
      top_items: [{ id: 'raw_1', title: 'Notes', source: 'web' }],
    });
    expect(text).toContain('gsc_propose');
    expect(text).toContain('Notes (raw_1 · web)');
    expect(text).toContain('明确答不了：B');
    expect(text.length).toBeLessThan(6000); // ~1500 tokens rough ceiling
  });
});
