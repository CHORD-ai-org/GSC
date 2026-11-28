/* SITE_VISUAL_DIRECTION acceptance: CDP shots at 1440/768/390 + reduced-motion. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9426;
const BASE = process.argv[2] || 'http://127.0.0.1:8099';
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
  async function shot(name, width, height, scrollTo, reduce) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }, sessionId);
    await send('Emulation.setEmulatedMedia', { features: reduce ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] }, sessionId);
    await send('Page.navigate', { url: BASE }, sessionId);
    await sleep(2400);
    if (scrollTo) {
      await send('Runtime.evaluate', { expression: `document.querySelector('${scrollTo}').scrollIntoView({block:'start'});`, awaitPromise: true }, sessionId);
      await sleep(1800);
    }
    const probe = await send('Runtime.evaluate', { expression: `
      (() => ({
        title: document.title,
        geist: document.fonts.check('500 16px Geist'),
        canvas: (() => { const c = document.getElementById('field'); return c ? c.width + 'x' + c.height : 'none'; })(),
        productImg: (() => { const i = document.querySelector('.product-frame img'); return i ? i.naturalWidth + 'x' + i.naturalHeight : 'none'; })(),
        errs: (window.__errs || []).slice(0, 4),
        y: Math.round(window.scrollY)
      }))()
    `, returnByValue: true }, sessionId);
    results[name] = probe.result?.value;
    const png = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(png.data, 'base64'));
    process.stdout.write(`[shot-site] ${name}: ${JSON.stringify(probe.result?.value)}\n`);
  }
  await shot('desktop-hero', 1440, 900, 0, false);
  await shot('desktop-ease', 1440, 900, '#start', false);
  await shot('desktop-quickstart', 1440, 900, '.quickstart', false);
  await shot('desktop-states', 1440, 900, '.steps article:nth-child(2)', false);
  await shot('desktop-proof', 1440, 900, '#proof', false);
  await shot('desktop-proof-agents', 1440, 900, '.proof-agents', false);
  await shot('desktop-product', 1440, 900, '#product', false);
  await shot('tablet-hero', 768, 1024, 0, false);
  await shot('mobile-hero', 390, 844, 0, false);
  await shot('reduced-motion', 1440, 900, 0, true);
  writeFileSync(path.join(OUT, 'site.probe.json'), JSON.stringify(results, null, 2));
  await send('Target.closeTarget', { targetId }); ws.close();
} finally { chrome.kill(); }
