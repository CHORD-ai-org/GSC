/**
 * ONBOARDING_PIPELINE_PLAN batch C acceptance: capture the onboarding screens
 * and verify real collection (capture pipeline) + honest source placeholders.
 * Usage: node scripts/shot-onboarding.mjs <baseUrl>
 */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:5174';
const OUT = path.resolve('ui-prototype/shots');
mkdirSync(OUT, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9433;
const PROFILE = path.resolve('.chrome-shot/profile-onboarding');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i += 1) { try { const r = await fetch(url); if (r.ok) return r.json(); } catch {} await sleep(250); }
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
    if (m.method === 'Runtime.exceptionThrown') consoleErrs.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url: `${BASE}/` }, sessionId);
  await sleep(2500);
  await send('Runtime.evaluate', {
    expression: `localStorage.setItem('gsc.onboarding.done','1'); localStorage.setItem('gsc.account.done','1'); localStorage.setItem('gsc.session','usr_local');`,
  }, sessionId);
  await send('Page.navigate', { url: `${BASE}/onboarding?step=1` }, sessionId);
  await sleep(3000);

  // screen 1: honest placeholders + real github form
  const s1 = await send('Runtime.evaluate', {
    expression: `(() => {
      const soon = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent === '即将支持').length;
      const ghBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('GitHub'));
      if (ghBtn) ghBtn.click();
      return JSON.stringify({ soonTags: soon, ghClicked: Boolean(ghBtn) });
    })()`,
    returnByValue: true,
  }, sessionId);
  await sleep(600);
  const ghForm = await send('Runtime.evaluate', {
    expression: `(() => {
      const inputs = [...document.querySelectorAll('input[placeholder]')].map((i) => i.placeholder);
      const form = inputs.some((p) => p.includes('owner/repo'));
      const shot = await 0;
      return JSON.stringify({ form, inputs: inputs.slice(0, 4) });
    })()`,
    returnByValue: true,
  }, sessionId);
  const shot1 = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'onboarding-screen1.png'), Buffer.from(shot1.data, 'base64'));

  // real capture through the new pipeline
  const cap = await send('Runtime.evaluate', {
    expression: `(() => {
      const input = [...document.querySelectorAll('input[placeholder]')].find((i) => i.placeholder.includes('网址'));
      if (!input) return 'no-composer';
      input.value = 'https://example.com';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 'typed';
    })()`,
    returnByValue: true,
  }, sessionId);
  await sleep(300);
  const submit = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === '提交');
      if (!btn) return 'no-submit';
      btn.click();
      return 'submitted';
    })()`,
    returnByValue: true,
  }, sessionId);
  await sleep(8000);
  const collected = await send('Runtime.evaluate', {
    expression: `(() => {
      const label = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /已收入/.test(e.textContent));
      return JSON.stringify({ collected: label?.textContent ?? null });
    })()`,
    returnByValue: true,
  }, sessionId);
  const shot2 = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'onboarding-captured.png'), Buffer.from(shot2.data, 'base64'));

  // server-side verification: proposals generated for onboarding captures
  const api = await fetch(`${BASE.replace(':5174', ':8788')}/api/proposals?status=pending`).then((r) => r.json()).catch(() => ({}));
  const pendingCount = (api.proposals ?? []).length;

  const report = {
    screen1: s1.result?.value, ghForm: ghForm.result?.value,
    typed: cap.result?.value, submit: submit.result?.value,
    collected: collected.result?.value, pendingProposals: pendingCount,
    consoleErrs: consoleErrs.slice(0, 3),
  };
  writeFileSync(path.join(OUT, 'onboarding.probe.json'), JSON.stringify(report, null, 2));
  process.stdout.write(`[shot-onboarding] ${JSON.stringify(report)}\n`);
} finally {
  chrome.kill();
}
