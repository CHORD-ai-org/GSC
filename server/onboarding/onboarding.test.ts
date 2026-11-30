import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { listItems } from '../repo/items.ts';
import { createSource } from '../repo/sources.ts';
import { getAdapter } from '../intel/adapters/index.ts';
import { processCaptureTask } from '../intel/pipeline.ts';

/* 这条用例会走 SSRF 校验，而校验要解析域名。测试不该依赖机器能否解析 example.com
   （离网/受限网络下必红），这里把 DNS 固定成一个公网地址——校验的语义仍然被验证。 */
vi.mock('node:dns/promises', () => ({
  lookup: async () => [{ address: '93.184.216.34', family: 4 }],
}));

let handle: DatabaseHandle;
let config: import('../config.ts').Config;

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  const { readConfig } = await import('../config.ts');
  config = readConfig({ GSC_LLM_API_KEY: '' }); // no key: capture must still import (LLM degrades)
});

describe('ONBOARDING_PIPELINE_PLAN — capture is the onboarding-grade path', () => {
  it('web capture imports items and degrades gracefully without an LLM key', async () => {
    const outcome = await processCaptureTask(
      handle.db,
      config,
      { id: 'tsk_test', kind: 'web', url: 'https://example.com/fixture', source_id: null },
      async () => new Response(
        '<html><head><title>Onboarding fixture</title></head><body><p>这是一篇用于 onboarding 验收的测试文章，介绍一个虚构项目的背景与计划安排。</p></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
      'usr_local',
    );
    expect(outcome.imported).toBeGreaterThan(0);
    expect(outcome.item_ids.length).toBeGreaterThan(0);
    const items = await listItems(handle.db);
    const imported = (await import('../repo/items.ts')).getItem;
    const row = await imported(handle.db, outcome.item_ids[0]);
    expect(row).toBeDefined();
    expect(row?.fields.content_text).toContain('onboarding 验收');
    void items;
    // proposals may be 0 without an LLM key — the degradation must not throw.
  });

  it('source secret never leaks through the source row', async () => {
    const source = await createSource(handle.db, {
      kind: 'github', label: 'octocat/Hello-World', frequency: 'daily', token: 'gh_super_secret',
    } as Parameters<typeof createSource>[1], 'usr_local');
    expect(JSON.stringify(source)).not.toContain('gh_super_secret');
  });
});
