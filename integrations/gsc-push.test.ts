import { describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chunkDocs, codeRatio, flushSpool, harvestCodexRollout, lastTurnMessages, spoolSave, worthSaving } from './gsc-push.mjs';

describe('D-165 offline spool — never lose a session to an API outage', () => {
  it('saves a batch and keeps it when the push cannot succeed', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-spool-'));
    try {
      spoolSave(dir, { group: { client: 'x', project: 'p', session_id: 's' }, docs: [{ title: 't', content_text: 'c' }] });
      expect(readdirSync(dir).filter((n) => n.endsWith('.json'))).toHaveLength(1);
      // invalid client → the API (if any) rejects → the spool file must survive
      const flushed = await flushSpool(dir);
      expect(flushed).toBe(0);
      expect(readdirSync(dir).filter((n) => n.endsWith('.json'))).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});


describe('D-163 chunkDocs — split oversized pushes', () => {
  it('caps by count and by bytes', () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ title: `t${i}`, content_text: 'x' }));
    const byCount = chunkDocs(many, 50, 60_000);
    expect(byCount.length).toBe(3);
    expect(byCount.every((b: unknown[]) => b.length <= 50)).toBe(true);

    const big = [{ content_text: 'z'.repeat(40_000) }, { content_text: 'y'.repeat(40_000) }];
    const byBytes = chunkDocs(big, 50, 60_000);
    expect(byBytes.length).toBe(2); // 40k + 40k > 60k
  });
});


describe('AGENT_MEMORY_HOOK_PLAN batch A — worth-saving filter', () => {
  it('keeps corrections, decisions and key outputs', () => {
    expect(worthSaving('这个项目不用 npm，改用 pnpm 管理依赖。')).toBe(true);
    expect(worthSaving('we will use pnpm instead of npm for this repo')).toBe(true);
    expect(worthSaving('方案定为：webhook 用 event_id 幂等落库')).toBe(true);
    expect(worthSaving('修好了 server/router.ts 里超时未清理的问题')).toBe(true);
    expect(worthSaving('src/views/pages.tsx 加了新的 billing 分区')).toBe(true);
  });

  it('rejects greetings, short lines and pure code dumps', () => {
    expect(worthSaving('你好，请问今天天气怎么样？这个真的不错呢。')).toBe(false);
    expect(worthSaving('好的')).toBe(false);
    const code = '```js\nconst a = 1;\nconst b = 2;\nconsole.log(a + b);\nfunction sum(x) { return x + 1; }\n```';
    expect(codeRatio(code)).toBeGreaterThan(0.8);
    expect(worthSaving(code)).toBe(false);
  });

  it('extracts only messages and keeps the last user turn onward', () => {
    const rollout = [
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ text: '早上先做登录页' }] } }),
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ text: '登录页做完了。' }] } }),
      'not-json-line',
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ text: '下午改用 webhook 幂等方案，这个决定记下来' }] } }),
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ text: '已改成 event_id 幂等。' }] } }),
    ].join('\n');
    const msgs = harvestCodexRollout(rollout);
    expect(msgs).toHaveLength(4);
    const turn = lastTurnMessages(msgs);
    expect(turn).toHaveLength(2);
    expect(turn[0].body).toContain('webhook 幂等');
  });

  it('incremental + filter = only the corrected preference is pushed', () => {
    const msgs = harvestCodexRollout([
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ text: '早上先做登录页' }] } }),
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ text: '登录页做完了。' }] } }),
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ text: '我们项目不用 npm，改用 pnpm' }] } }),
      JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ text: '好的，已用 pnpm 安装依赖。' }] } }),
    ].join('\n'));
    const kept = lastTurnMessages(msgs).filter((m) => worthSaving(m.body));
    expect(kept.map((m) => m.body.join?.() ?? m.body).join(' ')).toContain('pnpm');
    expect(kept.some((m) => m.body.includes('登录页'))).toBe(false);
  });
});
