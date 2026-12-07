/* SITE_REBUILD_PLAN acceptance: CDP shots at 1440 / 768 / 390 + reduced-motion.
   Usage: node scripts/shot-site.mjs [base] */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9426;
const BASE = (process.argv[2] || 'http://127.0.0.1:8099') + '/?v=' + Date.now();
const OUT = path.resolve(process.cwd(), 'site/shots');
const PROFILE = path.resolve(process.cwd(), '.chrome-shot/profile-site');
mkdirSync(OUT, { recursive: true }); mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i += 1) { try { const r = await fetch(url); if (r.ok) return r.json(); } catch {} await sleep(200); }
  throw new Error(`timeout ${url}`);
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); let seq = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { seq += 1; pending.set(seq, { resolve, reject }); ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { ws, send, ready: new Promise((r) => ws.addEventListener('open', r)) };
}
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1440,900', '--disable-breakpad', '--disable-crash-reporter', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
try {
  const info = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const { ws, send, ready } = connect(info.webSocketDebuggerUrl); await ready;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs=[];window.addEventListener('error',(e)=>window.__errs.push(String(e.message||e.error)));" }, sessionId);
  const results = {};
  async function shot(name, width, height, expr, reduce, settle = 2200) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }, sessionId);
    await send('Emulation.setEmulatedMedia', { features: reduce ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] }, sessionId);
    await send('Page.navigate', { url: BASE }, sessionId);
    await sleep(2400);
    if (expr) {
      await send('Runtime.evaluate', { expression: expr, awaitPromise: true }, sessionId);
      await sleep(settle);
    }
    const probe = await send('Runtime.evaluate', { expression: `
      (() => {
        const c = document.getElementById('field');
        const p = document.getElementById('pivot-field');
        const m = document.getElementById('mesh');
        return {
          title: document.title,
          inter: document.fonts.check('500 16px Inter'),
          noto: document.fonts.check('400 16px "Noto Sans SC"'),
          heroCanvas: c ? c.width + 'x' + c.height + '@' + getComputedStyle(c).opacity : 'none',
          pivotCanvas: p ? p.width + 'x' + p.height : 'none',
          meshCanvas: m ? m.width + 'x' + m.height : 'none',
          tabs: document.querySelectorAll('[role="tab"]').length,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          activeTab: (document.querySelector('[role="tab"][aria-selected="true"]') || {}).textContent,
          activeStep: (document.querySelector('.pivot-steps li.is-active h3') || {}).textContent,
          errs: (window.__errs || []).slice(0, 4),
          y: Math.round(window.scrollY)
        };
      })()
    `, returnByValue: true }, sessionId);
    results[name] = probe.result?.value;
    const png = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(png.data, 'base64'));
    process.stdout.write(`[shot-site] ${name}: ${JSON.stringify(probe.result?.value)}\n`);
  }
  const go = (sel, extra = 0) => `(()=>{const el=document.querySelector('${sel}');if(!el)return 'missing';const y=el.getBoundingClientRect().top+window.scrollY+${extra};window.scrollTo({top:y,behavior:'instant'});return y;})()`;
  await shot('v2-desktop-hero', 1440, 900, null, false);
  await shot('v2-desktop-lead', 1440, 900, go('#lead'), false);
  await shot('v2-desktop-pivot-a', 1440, 900, go('#pivot', 160), false);
  await shot('v2-desktop-pivot-b', 1440, 900, go('#pivot', 980), false);
  await shot('v2-desktop-preview', 1440, 900, go('#preview'), false);
  await shot('v2-desktop-screens', 1440, 900, go('#screens'), false);
  await shot('v2-desktop-problem', 1440, 900, go('#problem'), false);
  await shot('v2-desktop-idea', 1440, 900, go('#idea'), false);
  await shot('v2-desktop-infra', 1440, 900, go('#infrastructure'), false);
  await shot('v2-desktop-exp', 1440, 900, go('#experience'), false);
  await shot('v2-desktop-stack', 1440, 900, go('#stack'), false);
  await shot('v2-desktop-relay', 1440, 900, go('#relay'), false);
  await shot('v2-desktop-relay-card', 1440, 900, go('#relay-card'), false);
  await shot('v2-desktop-atlas', 1440, 900, go('#atlas'), false);
  await shot('v2-desktop-closing', 1440, 900, go('#closing'), false);
  await shot('v2-tablet-hero', 834, 1050, null, false);
  await shot('v2-mobile-hero', 390, 844, null, false);
  await shot('v2-mobile-stack', 390, 844, go('#stack'), false);
  await shot('v2-mobile-lead', 390, 844, go('#lead'), false);
  await shot('v2-mobile-pivot', 390, 844, go('#pivot', 380), false);
  await shot('v2-mobile-preview', 390, 844, go('#preview'), false);
  await shot('v2-mobile-relay', 390, 844, go('#relay'), false);
  await shot('v2-mobile-atlas', 390, 844, go('#atlas'), false);
  await shot('v2-mobile-screens', 390, 844, go('#screens'), false);
  await shot('v2-tablet-pivot', 834, 1050, go('.pivot-stage'), false);
  await shot('v2-tablet-relay', 834, 1050, go('#relay'), false);
  await shot('v2-reduced-motion', 1440, 900, null, true);
  writeFileSync(path.join(OUT, 'site-v2.probe.json'), JSON.stringify(results, null, 2));
  await send('Target.closeTarget', { targetId }); ws.close();
} finally { chrome.kill(); }
