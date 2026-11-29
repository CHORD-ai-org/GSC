/**
 * PAYMENT_SYSTEM_PLAN batch D acceptance: capture the billing console and probe
 * that the v4 price points and entitlement state render correctly.
 * Usage: node scripts/shot-billing.mjs <baseUrl>
 */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5174';
const OUT = path.resolve('ui-prototype/shots');
mkdirSync(OUT, { recursive: true });

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const PROFILE = path.resolve('.chrome-shot/profile-billing');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url) {
  for (let i = 0; i < 40; i += 1) {
    try { const r = await fetch(url); if (r.ok) return r.json(); } catch { /* starting */ }
    await sleep(250);
  }
  throw new Error(`timeout waiting for ${url}`);
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); // Node 22 global
  let seq = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    seq += 1; pending.set(seq, { resolve, reject });
    ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return { ws, send, ready: new Promise((r) => ws.addEventListener('open', r)) };
}

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', '--disable-breakpad', '--disable-crash-reporter',
  '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore' });

try {
  const info = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const { ws, send, ready } = connect(info.webSocketDebuggerUrl);
  await ready;
  const consoleErrs = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.exceptionThrown') consoleErrs.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url: `${BASE}/` }, sessionId);
  await sleep(2500);
  await send('Runtime.evaluate', {
    expression: `localStorage.setItem('gsc.onboarding.done','1'); localStorage.setItem('gsc.account.done','1'); localStorage.setItem('gsc.session','usr_local'); localStorage.setItem('gsc.ui.prefs.v1', JSON.stringify({ theme: 'light' }));`,
  }, sessionId);
  await send('Page.navigate', { url: `${BASE}/settings?section=billing` }, sessionId);
  await sleep(3500);

  const probeResult = await send('Runtime.evaluate', {
    expression: `(() => {
      const text = document.body.innerText;
      const prices = ['$9.90', '$39.90', '$29.90'].map((p) => [p, text.includes(p)]);
      const nav = [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '账单');
      const subscribe = [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('订阅')).length;
      return JSON.stringify({ nav, prices, subscribe, bodyLen: document.body.innerHTML.length,
        url: location.href, errs: (window.__errs || []).slice(0, 3),
        snippet: text.slice(0, 400) });
    })()`,
    returnByValue: true,
  }, sessionId);
  const value = probeResult.result?.value ?? '{}';
  process.stdout.write(`[console-errs] ${JSON.stringify(consoleErrs.slice(0, 5))}\n`);
  // verify the yearly toggle actually changes prices (10-month pricing)
  const toggleProbe = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('按年付费'));
      if (!btn) return 'toggle-not-found';
      btn.click();
      return 'clicked';
    })()`,
    returnByValue: true,
  }, sessionId);
  await sleep(500);
  const yearlyProbe = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ yearly: document.body.innerText.includes('$99'),
      maxYearly: document.body.innerText.includes('$399'), businessYearly: document.body.innerText.includes('$299') })`,
    returnByValue: true,
  }, sessionId);
  process.stdout.write('[yearly-toggle] ' + toggleProbe.result?.value + ' ' + yearlyProbe.result?.value + '\n');
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'billing.png'), Buffer.from(shot.data, 'base64'));
  writeFileSync(path.join(OUT, 'billing.probe.json'), value);
  process.stdout.write(`[shot-billing] ${value}\nwrote ui-prototype/shots/billing.png\n`);
} finally {
  chrome.kill();
}
