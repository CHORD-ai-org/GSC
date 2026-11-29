/* Verify the site's "Copy prompt for agent" button via CDP. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9435;
const OUT = path.resolve('site/shots');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitJson(url) {
  for (let i = 0; i < 40; i += 1) { try { const r = await fetch(url); if (r.ok) return r.json(); } catch {} await sleep(250); }
  throw new Error('timeout');
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); let seq = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { seq += 1; pending.set(seq, { resolve, reject }); ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { ws, send, ready: new Promise((r) => ws.addEventListener('open', r)) };
}
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.resolve('.chrome-shot/profile-site-prompt')}`, '--window-size=1440,900', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  const info = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const { send, ready } = connect(info.webSocketDebuggerUrl);
  await ready;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
  await send('Browser.grantPermissions', { origin: 'http://127.0.0.1:8099', permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await send('Page.navigate', { url: 'http://127.0.0.1:8099/' }, sessionId);
  await sleep(2500);
  // scroll to the prompt section
  await send('Runtime.evaluate', { expression: `document.querySelector('.agent-prompt')?.scrollIntoView({block:'center'})`, returnByValue: true }, sessionId);
  await sleep(500);
  const before = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Copy prompt for agent'));
      const code = document.querySelector('#agent-prompt-text')?.textContent ?? '';
      if (btn) btn.click();
      return JSON.stringify({ buttonFound: Boolean(btn), promptChars: code.length,
        hasSteps: code.includes('gsc-connect.mjs') && code.includes('gsc_propose'),
        buttonLabelAfterClick: btn?.textContent });
    })()`, returnByValue: true,
  }, sessionId);
  await sleep(400);
  const clip = await send('Runtime.evaluate', {
    expression: `navigator.clipboard.readText().then((t) => JSON.stringify({ chars: t.length, starts: t.slice(0, 60), hasWire: t.includes('gsc-connect.mjs') })).catch((e) => String(e))`,
    awaitPromise: true, returnByValue: true,
  }, sessionId);
  const style = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ ws: getComputedStyle(document.querySelector('.agent-prompt pre')).whiteSpace, cache: location.href })`,
    returnByValue: true,
  }, sessionId);
  process.stdout.write(`[style] ${style.result?.value}\n`);
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'site-agent-prompt.png'), Buffer.from(shot.data, 'base64'));
  process.stdout.write(`[site-prompt] before=${before.result?.value} clipboard=${clip.result?.value}\n`);
} finally { chrome.kill(); }
