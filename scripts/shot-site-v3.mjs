import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9551;
const BASE = process.argv[2] || 'http://127.0.0.1:8099';
const EN = BASE + '/en/';
const OUT = 'site/shots';
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(u, t = 80) {
  for (let i = 0; i < t; i++) {
    try { const r = await fetch(u); if (r.ok) return r.json(); } catch {}
    await sleep(200);
  }
  throw new Error('timeout');
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let seq = 0;
  const p = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && p.has(m.id)) {
      const { resolve, reject } = p.get(m.id);
      p.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    seq++;
    p.set(seq, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return { ws, send, ready: new Promise((r) => ws.addEventListener('open', r)) };
}

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, '--user-data-dir=D:/github projects/GSC/.chrome-shot/profile-v3', '--window-size=1440,900', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  const info = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const { ws, send, ready } = connect(info.webSocketDebuggerUrl);
  await ready;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: "window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));",
  }, sessionId);

  const shot = async (name, w, h, scrollTo = null, opts = {}) => {
    const base = opts.en ? EN : BASE;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }, sessionId);
    if (opts.reduce) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
    else await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, sessionId);
    await send('Page.navigate', { url: base.replace(/\/$/, '') + '/?v=' + Date.now() }, sessionId);
    await sleep(2600);
    if (scrollTo) {
      await send('Runtime.evaluate', { expression: scrollTo, returnByValue: true }, sessionId);
      await sleep(2400);
    }
    const probe = await send('Runtime.evaluate', {
      expression: `(() => {
        const c = document.querySelector('.canvas');
        const r = c ? c.getBoundingClientRect() : null;
        return JSON.stringify({
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          canvas: r ? [Math.round(r.width), Math.round(r.left)] : null,
          errs: window.__errs || [],
          fonts: [document.fonts.check('600 40px Inter'), document.fonts.check('400 16px "Noto Sans SC"')],
          imgs: [...document.querySelectorAll('img')].filter(i => i.naturalWidth === 0).map(i=>i.getAttribute('src')),
        });
      })()`,
      returnByValue: true,
    }, sessionId);
    const png = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(png.data, 'base64'));
    console.log(name.padEnd(26), probe.result.value);
  };

  const go = (sel, extra = 0) => `(() => { const el = document.querySelector('${sel}'); if (!el) return; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + ${extra}, behavior: 'instant' }); })()`;

  await shot('v3-desktop-hero', 1440, 900, go('#top', 0));
  await shot('v3-desktop-problem', 1440, 900, go('#problem', -40));
  await shot('v3-desktop-what', 1440, 900, go('#what', -40));
  await shot('v3-desktop-infra', 1440, 900, go('#infra', -40));
  await shot('v3-desktop-value', 1440, 900, go('#value', -40));
  await shot('v3-desktop-how', 1440, 900, go('#how', -60));
  await shot('v3-desktop-where', 1440, 900, go('#where', -40));
  await shot('v3-desktop-who', 1440, 900, go('#who', -40));
  await shot('v3-desktop-close', 1440, 900, go('#close', -40));
  await shot('v3-tablet-hero', 834, 1050, go('#top', 0));
  await shot('v3-mobile-hero', 390, 844, go('#top', 0));
  await shot('v3-mobile-infra', 390, 844, go('#infra', -20));
  await shot('v3-mobile-value', 390, 844, go('#value', -20));
  await shot('v3-mobile-what', 390, 844, go('#what', -30));
  await shot('v3-mobile-where', 390, 844, go('#where', -30));
  await shot('v3-reduced', 1440, 900, go('#top', 0), { reduce: true });
  await shot('v3-en-hero', 1440, 900, go('#top', 0), { en: true });
  await shot('v3-en-what', 1440, 900, go('#what', -40), { en: true });
  await shot('v3-en-infra', 1440, 900, go('#infra', -40), { en: true });
  await shot('v3-en-value', 1440, 900, go('#value', -40), { en: true });
  await shot('v3-en-how', 1440, 900, go('#how', -60), { en: true });
  await shot('v3-en-who', 1440, 900, go('#who', -40), { en: true });
  await shot('v3-en-close', 1440, 900, go('#close', -40), { en: true });
  await shot('v3-en-mobile', 390, 844, go('#top', 0), { en: true });

  ws.close();
} finally {
  chrome.kill();
}
