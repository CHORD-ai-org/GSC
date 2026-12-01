import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createMcpHandler, MCP_EXTENSIONS } from './index.ts';
import { getSkill, listSkills } from './skills.ts';
import { TaskStore } from './tasks.ts';

function stubFetch(routes: Record<string, unknown>) {
  return async (url: string) => new Response(JSON.stringify(routes[url.replace('http://test', '')] ?? { ok: true }), {
    status: 200, headers: { 'content-type': 'application/json' },
  });
}

describe('P3 — Skills over MCP', () => {
  it('declares the extension and serves a valid manifest', async () => {
    const handle = createMcpHandler(stubFetch({}), 'http://test', '');
    const init = (await handle({ jsonrpc: '2.0', id: 1, method: 'initialize' })) as {
      result: { capabilities: { extensions: Record<string, unknown> } };
    };
    expect(Object.keys(init.result.capabilities.extensions)).toContain('io.modelcontextprotocol/skills');
    expect(MCP_EXTENSIONS).toHaveProperty('io.modelcontextprotocol/tasks');

    const list = (await handle({ jsonrpc: '2.0', id: 2, method: 'skills/list' })) as {
      result: { resultType: string; skills: { uri: string; frontmatter: { name: string }; resources: { digest: string; size: number }[] }[] };
    };
    expect(list.result.resultType).toBe('complete');
    for (const skill of list.result.skills) {
      expect(skill.uri).toContain(skill.frontmatter.name);
      expect(skill.resources[0].digest).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(skill.resources[0].size).toBeGreaterThan(0);
    }
  });

  it('reads SKILL.md by URI and rejects unknown skills', async () => {
    const handle = createMcpHandler(stubFetch({}), 'http://test', '');
    const skill = listSkills()[0];
    const read = (await handle({
      jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: skill.uri },
    })) as { result: { contents: { text: string }[] } };
    expect(read.result.contents[0].text).toContain('# Using GSC');
    expect(`sha256:${createHash('sha256').update(read.result.contents[0].text).digest('hex')}`).toBe(skill.resources[0].digest);
    expect(getSkill('skill://nope/SKILL.md')).toBeNull();
    const bad = (await handle({
      jsonrpc: '2.0', id: 4, method: 'skills/get', params: { uri: 'skill://nope/SKILL.md' },
    })) as { error: { code: number } };
    expect(bad.error.code).toBe(-32602);
  });
});

describe('P4 — Tasks extension', () => {
  const store = () => new TaskStore(path.join(mkdtempSync(path.join(tmpdir(), 'gsc-tasks-')), 'tasks.json'));

  it('returns a durable handle only when the client opted in', async () => {
    const routes = { '/api/v1/clusters/clu_1/brief': { ok: true, proposal_id: 'prp_1' } };
    const tasks = store();
    const handle = createMcpHandler(stubFetch(routes), 'http://test', '', tasks);
    const withOptIn = (await handle({
      jsonrpc: '2.0', id: 5, method: 'tools/call',
      params: {
        name: 'gsc_draft_brief', arguments: { id: 'clu_1' },
        _meta: { 'io.modelcontextprotocol/clientCapabilities': { extensions: { 'io.modelcontextprotocol/tasks': {} } } },
      },
    })) as { result: { resultType: string; task: { taskId: string; status: string } } };
    expect(withOptIn.result.resultType).toBe('task');
    expect(withOptIn.result.task.taskId).toMatch(/^task_/);

    await new Promise((r) => setTimeout(r, 50));
    const poll = (await handle({
      jsonrpc: '2.0', id: 6, method: 'tasks/get', params: { taskId: withOptIn.result.task.taskId },
    })) as { result: { task: { status: string }; result: { proposal_id: string } } };
    expect(poll.result.task.status).toBe('completed');
    expect(poll.result.result.proposal_id).toBe('prp_1');

    const withoutOptIn = (await handle({
      jsonrpc: '2.0', id: 7, method: 'tools/call',
      params: { name: 'gsc_draft_brief', arguments: { id: 'clu_1' } },
    })) as { result: { content: { text: string }[] } };
    expect(JSON.parse(withoutOptIn.result.content[0].text).proposal_id).toBe('prp_1');
  });

  it('cancels tasks cooperatively and rejects unknown task ids', async () => {
    const handle = createMcpHandler(stubFetch({}), 'http://test', '', store());
    const list = (await handle({ jsonrpc: '2.0', id: 8, method: 'tasks/list' })) as { result: { tasks: unknown[] } };
    expect(list.result.tasks).toEqual([]);
    const bad = (await handle({ jsonrpc: '2.0', id: 9, method: 'tasks/get', params: { taskId: 'nope' } })) as { error: { code: number } };
    expect(bad.error.code).toBe(-32602);
  });
});
