import { describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';

/** MA-4 真机内核：真子进程 stdio JSON-RPC + 本地 HTTP 桩（不 mock fetch——走真 socket）。 */
describe('MA-4：MCP stdio 真机端到端', () => {
  it('spawn server → initialize → tools/list(11) → tools/call 真 HTTP 往返', async () => {
    const hits: string[] = [];
    const stub: Server = createServer((req, res) => {
      hits.push(req.url ?? '');
      res.setHeader('content-type', 'application/json');
      if ((req.url ?? '').startsWith('/api/v1/items')) {
        res.end(JSON.stringify({ ok: true, items: [{ id: 'i1', title: '真机条目', type: 'raw.document' }] }));
      } else if ((req.url ?? '').startsWith('/api/v1/profile')) {
        res.end(JSON.stringify({ ok: true, profile: [] }));
      } else {
        res.end(JSON.stringify({ ok: false, kind: 'not_found', message: 'no route', retryable: false }));
      }
    });
    stub.listen(0, '127.0.0.1');
    await once(stub, 'listening');
    const port = (stub.address() as { port: number }).port;

    const child = spawn(process.execPath, ['server/mcp/index.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, GSC_API_URL: `http://127.0.0.1:${port}`, GSC_API_TOKEN: 'e2e' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const lines: string[] = [];
    let buf = '';
    child.stdout.on('data', (d: Buffer) => {
      buf += d.toString();
      let idx = buf.indexOf('\n');
      while (idx >= 0) { lines.push(buf.slice(0, idx)); buf = buf.slice(idx + 1); idx = buf.indexOf('\n'); }
    });
    const send = (msg: unknown) => child.stdin.write(JSON.stringify(msg) + '\n');
    const waitFor = async (n: number, timeoutMs = 8000) => {
      const t0 = Date.now();
      while (lines.length < n && Date.now() - t0 < timeoutMs) await new Promise((r) => setTimeout(r, 40));
      return lines.slice(0, n).map((l) => JSON.parse(l));
    };

    try {
      send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
      send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
      send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'gsc_list_chunks', arguments: {} } });
      const msgs = await waitFor(3);
      const init = msgs.find((m) => m.id === 1);
      const list = msgs.find((m) => m.id === 2) as { result: { tools: { name: string }[] } };
      const callMsg = msgs.find((m) => m.id === 3) as { result: { content: { text: string }[] } };
      expect(init?.result?.serverInfo?.name).toBe('gsc-mcp');
      expect(list.result.tools).toHaveLength(11);
      expect(JSON.parse(callMsg.result.content[0].text).items[0].title).toBe('真机条目');
      expect(hits.some((h) => h.startsWith('/api/v1/items'))).toBe(true); // v1 别名经真 socket
    } finally {
      child.kill();
      stub.close();
    }
  }, 20000);
});
