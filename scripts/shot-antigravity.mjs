/* Reference capture: google antigravity homepage for visual comparison. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9427;
const URL = 'https://antigravity.google/';
const OUT = path.resolve(process.cwd(), 'site/shots');
const PROFILE = path.resolve(process.cwd(), '.chrome-shot/profile-ag');
mkdirSync(OUT, { recursive: true }); mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i += 1) { try { const r = await fetch(url); if (r.ok) return r.json(); } catch {} await sleep(250); }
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url: URL }, sessionId); await sleep(6000);
  const probe = await send('Runtime.evaluate', { expression: `
    (() => {
      const h1 = document.querySelector('h1');
      const cs = h1 ? getComputedStyle(h1) : null;
      return JSON.stringify({
        title: document.title,
        h1: h1?.textContent.trim().slice(0, 120),
        font: cs?.fontFamily, size: cs?.fontSize, weight: cs?.fontWeight, tracking: cs?.letterSpacing, lineHeight: cs?.lineHeight, color: cs?.color,
        bg: getComputedStyle(document.body).backgroundColor,
        sections: document.querySelectorAll('section').length,
        canvases: document.querySelectorAll('canvas').length,
        videos: document.querySelectorAll('video').length,
        fonts: [...document.fonts].slice(0, 8).map((f) => f.family)
      });
    })()
  `, returnByValue: true }, sessionId);
  writeFileSync(path.join(OUT, 'antigravity.probe.json'), String(probe.result?.value));
  let png = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'antigravity-hero.png'), Buffer.from(png.data, 'base64'));
  await send('Runtime.evaluate', { expression: 'window.scrollTo(0, 1050);' }, sessionId);
  await sleep(2500);
  png = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(path.join(OUT, 'antigravity-scrolled.png'), Buffer.from(png.data, 'base64'));
  process.stdout.write(probe.result?.value + '\nwrote antigravity-hero.png / antigravity-scrolled.png\n');
  await send('Target.closeTarget', { targetId }); ws.close();
} finally { chrome.kill(); }
