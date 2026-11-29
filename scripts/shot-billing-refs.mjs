/* Reference capture: real billing/pricing UIs from leading products. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9431;
const OUT = path.resolve('ui-prototype/shots/billing-refs');
const PROFILE = path.resolve('.chrome-shot/profile-billing-refs');
mkdirSync(OUT, { recursive: true }); mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    try { const r = await fetch(url); if (r.ok) return r.json(); } catch {}
    await sleep(250);
  }
  throw new Error(`timeout ${url}`);
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); let seq = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    seq += 1; pending.set(seq, { resolve, reject });
    ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return { ws, send, ready: new Promise((r) => ws.addEventListener('open', r)) };
}

const REFS = [
  ['stripe-pricing', 'https://stripe.com/pricing'],
  ['openai-pricing', 'https://openai.com/api/pricing/'],
  ['vercel-pricing', 'https://vercel.com/pricing'],
  ['linear-pricing', 'https://linear.app/pricing'],
];

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', '--disable-breakpad', '--disable-crash-reporter',
  '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore' });

try {
  const info = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const { send, ready } = connect(info.webSocketDebuggerUrl);
  await ready;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);

  for (const [name, url] of REFS) {
    try {
      await send('Page.navigate', { url }, sessionId);
      await sleep(5000);
      const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
      writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(shot.data, 'base64'));
      const probe = await send('Runtime.evaluate', {
        expression: `JSON.stringify({ title: document.title, h1: document.querySelector('h1')?.innerText?.slice(0,80) ?? '', len: document.body.innerHTML.length, url: location.href })`,
        returnByValue: true,
      }, sessionId);
      process.stdout.write(`${name}: ${probe.result?.value}\n`);
    } catch (e) {
      process.stdout.write(`${name}: FAILED ${e.message}\n`);
    }
  }
} finally {
  chrome.kill();
}
