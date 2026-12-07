/* GSC official site — field engine + interaction.
   Zero dependencies. Deterministic. Fragmented → Structured → Connected → Field. */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function seeded(seed) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── field ─────────────────────────────────────────────── */

  const GRAYS = ['#C6C4BC', '#B0AEA6', '#94928B'];
  const ACCENTS = ['#536FE8', '#8A79CE', '#67BFC4', '#D58A56'];

  class Field {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts || {};
      this.w = 1;
      this.h = 1;
      this.t = this.opts.startT ?? 0;
      this.particles = [];
      this.links = [];
      this.arcs = [];
      this.cards = [];
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.build();
      this.draw(0);
    }

    build() {
      const { w, h } = this;
      const mode = this.opts.mode || 'hero';
      const rnd = seeded(this.opts.seed || 20261205);
      const count = w < 700 ? 300 : w < 1200 ? (mode === 'hero' ? 620 : 480) : (mode === 'hero' ? 980 : 640);

      const gw = w * (mode === 'pivot' ? 0.78 : 0.56);
      const gh = h * (mode === 'pivot' ? 0.72 : 0.6);
      const cols = Math.max(6, Math.round(Math.sqrt((count * gw) / gh)));
      const rows = Math.max(4, Math.ceil(count / cols));
      const cellW = gw / cols;
      const cellH = gh / rows;
      const left = w / 2 - gw / 2 + (mode === 'hero' ? w * 0.07 : 0);
      const top = h / 2 - gh / 2;

      const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
      const GREYS = ['#9C9A92', '#B7B4AB', '#CFCCC3'];
      const ACCENT = ['#536FE8', '#8A79CE', '#67BFC4', '#D58A56'];

      this.cx = w / 2;
      this.cy = h / 2;
      this.particles = [];
      for (let i = 0; i < count; i += 1) {
        const col = i % cols;
        const row = (i / cols) | 0;
        let fx;
        let fy;
        if (mode === 'hero') {
          if (w < 700) {
            fx = (0.45 + rnd() * 0.55) * w;
            fy = (0.42 + rnd() * 0.55) * h;
          } else if (rnd() < 0.86) {
            fx = (0.72 + gauss() * 0.19) * w;
            fy = (0.36 + gauss() * 0.26) * h;
          } else {
            fx = (0.26 + rnd() * 0.72) * w;
            fy = (0.05 + rnd() * 0.9) * h;
          }
          fx = Math.min(w * 1.02, Math.max(w * 0.28, fx));
          fy = Math.min(h * 0.98, Math.max(0, fy));
        } else {
          fx = (0.03 + rnd() * 0.94) * w;
          fy = (0.04 + rnd() * 0.92) * h;
        }
        const z = rnd();
        const accent = rnd() < 0.055;
        const ring = i % 4;
        this.particles.push({
          fx,
          fy,
          gx: left + (col + 0.5) * cellW,
          gy: top + (row + 0.5) * cellH,
          ang: i * 2.399963,
          ring,
          rbase: (0.16 + ring * 0.085) * Math.min(w, h) * (0.9 + rnd() * 0.14),
          z,
          size: 1.05 + z * 2.1,
          alpha: 0.38 + z * 0.5,
          color: accent ? ACCENT[(rnd() * 4) | 0] : GREYS[(rnd() * 3) | 0],
          delay: (col / cols) * 0.22 + (row / rows) * 0.16,
          phase: rnd() * Math.PI * 2,
          speed: 0.5 + rnd(),
          col,
          row,
        });
      }

      this.links = [];
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        if (p.col < cols - 1 && i + 1 < this.particles.length) {
          this.links.push([i, i + 1, Math.max(p.delay, this.particles[i + 1].delay)]);
        }
        if (p.row < rows - 1 && i + cols < this.particles.length) {
          this.links.push([i, i + cols, Math.max(p.delay, this.particles[i + cols].delay)]);
        }
      }

      this.arcs = [];
      for (let k = 0; k < 8; k += 1) {
        const a = (rnd() * count) | 0;
        const pa = this.particles[a];
        const dc = 2 + ((rnd() * 5) | 0);
        const dr = ((rnd() * 5) | 0) - 2;
        const b = (pa.row + dr) * cols + (pa.col + dc);
        if (b < 0 || b >= count) continue;
        const pb = this.particles[b];
        const dist = Math.hypot(pb.gx - pa.gx, pb.gy - pa.gy);
        this.arcs.push([a, b, dist * 0.34]);
      }

      this.cards = [];
      const cardCount = w < 700 ? 0 : 7;
      for (let i = 0; i < cardCount; i += 1) {
        this.cards.push({
          x: (w < 700 ? 0.5 + rnd() * 0.42 : 0.42 + rnd() * 0.54) * w,
          y: (w < 700 ? 0.56 + rnd() * 0.34 : 0.1 + rnd() * 0.8) * h,
          w: 42 + rnd() * 46,
          h: 26 + rnd() * 22,
          rot: (rnd() - 0.5) * 0.24,
          phase: rnd() * 6.28,
        });
      }

      this.cols = cols;
      this.rows = rows;
      this.gw = gw;
      this.gh = gh;
      this.pivotMode = mode === 'pivot';
    }

    draw(time) {
      const { ctx, w, h } = this;
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      const t = this.t;
      const drift = reduce ? 0 : 1;
      const pGrid = smooth(clamp((t - 0.06) / 0.44));
      const pRing = smooth(clamp((t - 0.72) / 0.28));
      const pArc = smooth(clamp((t - 0.46) / 0.2)) * (1 - smooth(clamp((t - 0.76) / 0.12)));
      const tick = time * 0.00011;

      const local = (p) => clamp((pGrid - p.delay * 0.5) / 0.55);
      const edgeAt = (gx, gy) => {
        if (!this.pivotMode) return 1;
        const nx = Math.abs(gx - this.cx) / (this.gw / 2);
        const ny = Math.abs(gy - this.cy) / (this.gh / 2);
        return 1 - 0.9 * smooth(clamp((Math.max(nx, ny) - 0.72) / 0.28));
      };
      const place = (p) => {
        const l = local(p);
        const ease = l * l * (3 - 2 * l);
        const calm = 1 - l * 0.85;
        const dx = Math.sin(tick * p.speed + p.phase) * 6 * calm * drift;
        const dy = Math.cos(tick * p.speed * 0.8 + p.phase) * 5 * calm * drift;
        let x = lerp(p.fx + dx, p.gx, ease);
        let y = lerp(p.fy + dy, p.gy, ease);
        if (pRing > 0) {
          const spin = p.ang + tick * (p.ring % 2 ? 1.4 : -1.4) * drift;
          const rx = this.cx + Math.cos(spin) * p.rbase * 1.3;
          const ry = this.cy + Math.sin(spin) * p.rbase * 0.94;
          x = lerp(x, rx, pRing);
          y = lerp(y, ry, pRing);
        }
        return [x, y, l];
      };

      // fragment cards: pieces of paper, gone once structure forms
      if (this.cards.length) {
        const ca = (1 - pGrid) * (this.opts.mode === 'hero' ? 0.85 : 0.5);
        if (ca > 0.01) {
          for (const c of this.cards) {
            const float = Math.sin(tick * 0.6 + c.phase) * 3 * drift;
            ctx.save();
            ctx.translate(c.x, c.y + float);
            ctx.rotate(c.rot);
            ctx.globalAlpha = ca;
            ctx.strokeStyle = '#B4B0A7';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
            ctx.globalAlpha = ca * 0.55;
            ctx.beginPath();
            ctx.moveTo(-c.w / 2 + 7, -3);
            ctx.lineTo(c.w / 2 - 7, -3);
            ctx.moveTo(-c.w / 2 + 7, 5);
            ctx.lineTo(c.w / 2 - 12, 5);
            ctx.stroke();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
      }

      // the field: three rings, drawn last-ish
      if (t > 0.62) {
        const a = smooth(clamp((t - 0.62) / 0.24));
        ctx.strokeStyle = '#C9C4DC';
        ctx.lineWidth = 0.7;
        for (let ring = 0; ring <= 3; ring += 1) {
          const rr = (0.16 + ring * 0.085) * Math.min(w, h);
          ctx.globalAlpha = a * (ring === 0 ? 0.14 : 0.36);
          ctx.beginPath();
          ctx.ellipse(this.cx, this.cy, rr * 1.3, rr * 0.94, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      const cache = new Array(this.particles.length);

      // lattice: only edges whose both ends have settled
      if (t > 0.16) {
        ctx.strokeStyle = '#4e4e48';
        ctx.lineWidth = 0.7;
        for (const [ia, ib, delay] of this.links) {
          const l = clamp((pGrid - delay * 0.5) / 0.55);
          if (l < 0.6) continue;
          if (!cache[ia]) cache[ia] = place(this.particles[ia]);
          if (!cache[ib]) cache[ib] = place(this.particles[ib]);
          const pa = this.particles[ia];
          const pb = this.particles[ib];
          const edge = edgeAt((pa.gx + pb.gx) / 2, (pa.gy + pb.gy) / 2);
          ctx.globalAlpha = ((l - 0.6) / 0.4) * (1 - pRing) * 0.26 * edge;
          ctx.beginPath();
          ctx.moveTo(cache[ia][0], cache[ia][1]);
          ctx.lineTo(cache[ib][0], cache[ib][1]);
          ctx.stroke();
        }
      }

      // association: a handful of long arcs
      if (pArc > 0.02) {
        ctx.strokeStyle = '#8A79CE';
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = pArc * 0.34;
        ctx.beginPath();
        for (const [ia, ib, bow] of this.arcs) {
          if (!cache[ia]) cache[ia] = place(this.particles[ia]);
          if (!cache[ib]) cache[ib] = place(this.particles[ib]);
          const [x1, y1] = cache[ia];
          const [x2, y2] = cache[ib];
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(mx - (y2 - y1) * 0.12, my - bow, x2, y2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // particles
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        const [x, y, l] = cache[i] || place(p);
        const size = p.size * (1 - pRing * 0.18);
        const edge = edgeAt(p.gx, p.gy);
        ctx.globalAlpha = p.alpha * (0.5 + 0.5 * Math.min(1, l * 1.6)) * (1 - pRing * 0.06) * edge;
        ctx.fillStyle = p.color;
        if (size < 1.2) {
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        } else {
          ctx.beginPath();
          ctx.arc(x, y, size / 2 + 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // core marker
      if (t > 0.8) {
        const a = smooth(clamp((t - 0.8) / 0.2));
        const { cx, cy } = this;
        ctx.strokeStyle = '#edebe4';
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = a * 0.85;
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 14, cy);
        ctx.moveTo(cx + 14, cy); ctx.lineTo(cx + 26, cy);
        ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 14);
        ctx.moveTo(cx, cy + 14); ctx.lineTo(cx, cy + 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#edebe4';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }
  }

  /* ── mesh (infrastructure) ─────────────────────────────── */

  function drawMesh(canvas, progress = 1) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const bez = (p0, p1, p2, t) => ({
      x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
      y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
    });

    const sheets = [
      {
        p0: { x: -w * 0.05, y: h * 0.86 },
        p1: { x: w * 0.42, y: h * 0.02 },
        p2: { x: w * 1.04, y: h * 0.34 },
        width: h * 0.58,
        alpha: 1,
        rows: 24,
        cols: 34,
      },
      {
        p0: { x: -w * 0.04, y: h * 0.2 },
        p1: { x: w * 0.56, y: h * 0.98 },
        p2: { x: w * 1.02, y: h * 0.66 },
        width: h * 0.34,
        alpha: 0.68,
        rows: 16,
        cols: 24,
      },
    ];

    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#8A79CE');
    grad.addColorStop(0.45, '#536FE8');
    grad.addColorStop(0.78, '#67BFC4');
    grad.addColorStop(1, '#536FE8');

    const total = sheets.reduce((sum, s) => sum + s.rows + s.cols, 0);
    let drawn = 0;
    const budget = Math.ceil(total * clamp(progress));

    for (const s of sheets) {
      const at = (t) => bez(s.p0, s.p1, s.p2, t);
      const across = (t) => ({
        x: Math.sin(t * Math.PI * 0.9) * w * 0.04,
        y: s.width * (0.22 + 0.78 * Math.sin(Math.PI * t)),
      });
      const point = (u, t) => {
        const a = at(t);
        const d = across(t);
        const bulge = Math.sin(Math.PI * u) * Math.sin(Math.PI * t) * h * 0.07;
        return {
          x: a.x + d.x * u + Math.sin(Math.PI * t) * w * 0.02 * u,
          y: a.y + d.y * u - bulge,
        };
      };

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = s.alpha;

      // ribs: across the sheet
      for (let r = 0; r <= s.rows; r += 1) {
        drawn += 1;
        if (drawn > budget) break;
        const t = r / s.rows;
        ctx.beginPath();
        for (let c = 0; c <= s.cols * 2; c += 1) {
          const u = c / (s.cols * 2);
          const p = point(u, t);
          if (c === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      // rails: along the sheet
      for (let c = 0; c <= s.cols; c += 1) {
        drawn += 1;
        if (drawn > budget) break;
        const u = c / s.cols;
        ctx.beginPath();
        for (let r = 0; r <= s.rows * 2; r += 1) {
          const t = r / (s.rows * 2);
          const p = point(u, t);
          if (r === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ── shards (problem) ──────────────────────────────────── */

  function buildShards(root) {
    const layers = Array.from(root.querySelectorAll('.shard-layer'));
    const rnd = seeded(20261203);
    layers.forEach((layer, depth) => {
      const n = [22, 20, 16][depth] || 16;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < n; i += 1) {
        const s = document.createElement('span');
        const size = (depth === 2 ? 90 : depth === 1 ? 56 : 34) * (0.5 + rnd() * 1.5);
        s.style.setProperty('--x', `${(rnd() * 108 - 4).toFixed(2)}%`);
        s.style.setProperty('--y', `${(rnd() * 108 - 4).toFixed(2)}%`);
        s.style.setProperty('--w', `${size.toFixed(1)}px`);
        s.style.setProperty('--h', `${(size * (0.55 + rnd() * 0.7)).toFixed(1)}px`);
        s.style.setProperty('--r', `${((rnd() - 0.5) * 90).toFixed(1)}deg`);
        s.style.setProperty('--a', (0.022 + rnd() * (depth === 2 ? 0.07 : 0.038)).toFixed(3));
        frag.appendChild(s);
      }
      layer.appendChild(frag);
    });
    return layers;
  }

  /* ── DOM wiring ────────────────────────────────────────── */

  const hero = document.getElementById('hero');

  // headline reveal only after the serif face is in: a font swap mid-animation
  // clips CJK glyphs inside the line mask
  const display = document.querySelector('.display');
  if (display) {
    const started = performance.now();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (performance.now() - started < 500) display.classList.add('is-ready');
      });
    } else {
      display.classList.add('is-ready');
    }
  }

  const heroCanvas = document.getElementById('field');
  const pivotCanvas = document.getElementById('pivot-field');
  const pivotSection = document.getElementById('pivot');
  const pivotStepsEl = document.getElementById('pivot-steps');
  const pivotSteps = Array.from(document.querySelectorAll('#pivot-steps li'));
  const stageState = document.querySelector('[data-stage="state"]');
  const stageT = document.querySelector('[data-stage="t"]');
  const legend = Array.from(document.querySelectorAll('.stage-legend span'));
  const telNodes = document.querySelector('[data-tel="nodes"]');
  const telDensity = document.querySelector('[data-tel="density"]');
  const telState = document.querySelector('[data-tel="state"]');
  const progressBar = document.getElementById('progress-bar');
  const nav = document.getElementById('nav');

  const heroField = heroCanvas ? new Field(heroCanvas, { mode: 'hero', seed: 20261204, startT: 0.12 }) : null;
  const pivotField = pivotCanvas ? new Field(pivotCanvas, { mode: 'pivot', seed: 771903, startT: 0 }) : null;

  if (telNodes && heroField) telNodes.textContent = heroField.particles.length.toLocaleString('en-US');

  const shardLayers = document.querySelector('.shards') ? buildShards(document.querySelector('.shards')) : [];

  const mesh = document.getElementById('mesh');
  let meshProgress = reduce ? 1 : 0;
  let meshStarted = false;

  // tabs
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panes = new Map(tabs.map((tab) => [tab.dataset.tab, document.getElementById(tab.getAttribute('aria-controls'))]));
  function selectTab(id, focus = false) {
    tabs.forEach((tab) => {
      const on = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    panes.forEach((pane, key) => {
      if (!pane) return;
      pane.hidden = key !== id;
      if (key !== id) return;
      pane.classList.remove('is-entering');
      // restart the dissolve even when the same pane is reselected
      void pane.offsetWidth;
      pane.classList.add('is-entering');
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      let next = null;
      if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
      if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = last;
      if (next === null) return;
      event.preventDefault();
      selectTab(tabs[next].dataset.tab, true);
    });
  });

  // screens: open the real thing at full size
  const shots = Array.from(document.querySelectorAll('.shot'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxClose = document.getElementById('lightbox-close');
  let lightboxFrom = null;

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove('is-locked');
    if (lightboxImg) lightboxImg.removeAttribute('src');
    if (lightboxFrom) { lightboxFrom.focus(); lightboxFrom = null; }
  }
  function openLightbox(button) {
    if (!lightbox || !lightboxImg) return;
    const src = button.dataset.src;
    if (!src) return;
    lightboxFrom = button;
    lightboxImg.src = src;
    lightboxImg.alt = button.querySelector('img')?.alt || '';
    lightbox.hidden = false;
    document.body.classList.add('is-locked');
    lightboxClose?.focus();
  }
  shots.forEach((b) => b.addEventListener('click', () => openLightbox(b)));
  lightboxClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });

  // relay
  const relayData = [
    { reads: '6 篇论文 · 4 条上下文', writes: 'findings / f1 · 12 条来源引用', lands: '提案 · 人确认后生效' },
    { reads: 'findings ×3 · decisions ×2', writes: '技术路线 v1 · 7 个待解问题', lands: '提案 · 人确认后生效' },
    { reads: '架构决策 ×5 · 接口契约', writes: '实现记录 · 变更说明', lands: '提案 · 人确认后生效' },
    { reads: '全部成员 · 全部来源', writes: '版本 · 归属 · 授权范围', lands: '不覆盖原文 · 变更留痕' },
  ];
  const relayItems = Array.from(document.querySelectorAll('#relay-steps li'));
  const relayReads = document.getElementById('relay-reads');
  const relayWrites = document.getElementById('relay-writes');
  const relayLands = document.getElementById('relay-lands');
  relayItems.forEach((item, index) => {
    item.querySelector('button').addEventListener('click', () => {
      relayItems.forEach((other, i) => {
        const on = i === index;
        other.classList.toggle('is-active', on);
        other.querySelector('button').setAttribute('aria-expanded', String(on));
      });
      const data = relayData[index];
      const detail = document.getElementById('relay-detail');
      if (detail) detail.classList.add('is-swap');
      window.setTimeout(() => {
        if (relayReads) relayReads.textContent = data.reads;
        if (relayWrites) relayWrites.textContent = data.writes;
        if (relayLands) relayLands.textContent = data.lands;
        if (detail) detail.classList.remove('is-swap');
      }, 130);
    });
  });

  // atlas
  const atlasNodes = Array.from(document.querySelectorAll('.atlas-node'));
  const atlasName = document.getElementById('atlas-readout-name');
  const atlasStatus = document.getElementById('atlas-readout-status');
  const atlasQ = document.getElementById('atlas-readout-q');
  const atlasTime = document.getElementById('atlas-readout-time');
  const atlasNote = document.getElementById('atlas-readout-note');
  function selectAtlas(node) {
    atlasNodes.forEach((other) => other.setAttribute('aria-pressed', String(other === node)));
    const d = node.dataset;
    if (atlasName) atlasName.textContent = d.name;
    if (atlasStatus) atlasStatus.textContent = d.status;
    if (atlasQ) atlasQ.textContent = `${d.questions} 个问题`;
    if (atlasTime) atlasTime.textContent = `更新于 ${d.updated}`;
    if (atlasNote) atlasNote.textContent = d.note;
  }
  atlasNodes.forEach((node, index) => {
    node.setAttribute('aria-pressed', String(index === 0));
    node.addEventListener('click', () => selectAtlas(node));
    node.addEventListener('focus', () => selectAtlas(node));
  });

  // integration map
  const intData = {
    mcp: {
      kind: 'MCP / stdio',
      title: '一条命令，写进宿主配置',
      desc: '重启之后 11 个工具就能用：搜索、取条目、读画像、看变更。写入只产生提案，等你确认。',
      cmd: 'npx gsc init --host=codex',
    },
    cli: {
      kind: 'CLI / gsc',
      title: '把一个目录接到一个集群',
      desc: '记住这个目录属于哪个项目；下次开工，宿主自己把上下文带上，不用你复述。',
      cmd: 'gsc link clu_xxxx',
    },
    http: {
      kind: 'HTTP / v1',
      title: '任何语言都能接',
      desc: 'GET 读条目、集群、画像；写入永远是一个待确认的提案，令牌决定能碰什么。',
      cmd: 'GET /api/v1/items',
    },
    hosts: {
      kind: '宿主插件 / 4 hosts',
      title: '会话结束就交回去',
      desc: 'WorkBuddy、Codex、opencode、Claude Code 的薄壳已经写好：收尾时推送，开工时先读。',
      cmd: 'gsc sync-context',
    },
  };
  const intNodes = Array.from(document.querySelectorAll('.int-node'));
  const intPaths = Array.from(document.querySelectorAll('.int-links path'));
  const intKind = document.getElementById('int-kind');
  const intTitle = document.getElementById('int-title');
  const intDesc = document.getElementById('int-desc');
  const intCmd = document.getElementById('int-cmd');
  const intPanel = document.querySelector('.integration-panel');
  function selectInt(key, focus = false) {
    const data = intData[key];
    if (!data) return;
    intNodes.forEach((node) => {
      const on = node.dataset.int === key;
      node.classList.toggle('is-on', on);
      node.setAttribute('aria-pressed', String(on));
      if (on && focus) node.focus();
    });
    intPaths.forEach((path) => path.classList.toggle('is-on', path.dataset.for === key));
    if (intPanel) intPanel.classList.add('is-swapping');
    window.setTimeout(() => {
      if (intKind) intKind.textContent = data.kind;
      if (intTitle) intTitle.textContent = data.title;
      if (intDesc) intDesc.textContent = data.desc;
      if (intCmd) intCmd.textContent = data.cmd;
      if (intPanel) intPanel.classList.remove('is-swapping');
    }, 110);
  }
  intNodes.forEach((node) => {
    node.addEventListener('click', () => selectInt(node.dataset.int));
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectInt(node.dataset.int, true);
      }
    });
  });

  // sheet depth: the layer below recedes as the next one covers it
  const depthSheets = Array.from(document.querySelectorAll('.sheet'))
    .filter((el) => el.id !== 'pivot' && el.id !== 'relay-card');
  const measureSheets = () => {
    for (const el of depthSheets) {
      let y = 0;
      let node = el;
      while (node) { y += node.offsetTop; node = node.offsetParent; }
      el.__top = y;
      el.__h = el.offsetHeight;
    }
  };
  measureSheets();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureSheets);

  // reveal
  const revealTargets = [
    ...document.querySelectorAll('.preview-head, .panel'),
    ...document.querySelectorAll('.chapter-title, .chapter-copy, .idea-figure, .infra-copy, .mesh-wrap, .exp-head, .agent-graph'),
    ...document.querySelectorAll('.stack-head, .stack-card, .quickstart'),
    ...document.querySelectorAll('.relay-head, .cluster-head, .relay-close'),
    ...document.querySelectorAll('.atlas-head, .atlas-map, .atlas-readout'),
    ...document.querySelectorAll('.closing-inner'),
  ];
  revealTargets.forEach((el) => {
    el.classList.add('pre');
    const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
    const index = Math.max(0, siblings.indexOf(el));
    el.style.setProperty('--rd', `${Math.min(index, 4) * 40}ms`);
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('in'));
  }

  // nav current
  const sectionEls = Array.from(document.querySelectorAll('[data-section]'));
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
  const layerLinks = Array.from(document.querySelectorAll('.layers a'));
  const linkFor = (id) => navLinks.find((a) => a.getAttribute('href') === `#${id}`);

  if ('IntersectionObserver' in window) {
    // nested sections resolve to the nearest navigable parent
    const map = { hero: null, lead: null, pivot: null, preview: null, screens: null, problem: '#problem', idea: '#problem', infrastructure: '#infrastructure', experience: '#experience', stack: '#experience', relay: '#relay', 'relay-card': '#relay', atlas: '#atlas', closing: null };
    const railMap = { hero: '#hero', lead: '#lead', pivot: '#pivot', preview: '#preview', screens: '#screens', problem: '#problem', idea: '#idea', infrastructure: '#infrastructure', experience: '#experience', stack: '#stack', relay: '#relay', 'relay-card': '#relay', atlas: '#atlas', closing: '#closing' };
    const parentSpy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const railHref = railMap[entry.target.id];
        layerLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === railHref));
        const mapped = map[entry.target.id] || '';
        const target = linkFor(mapped.slice(1));
        if (!target) {
          navLinks.forEach((a) => a.classList.remove('is-current'));
          return;
        }
        navLinks.forEach((a) => a.classList.toggle('is-current', a === target));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sectionEls.forEach((el) => parentSpy.observe(el));

    // invert the nav over deliberate dark environments
    const darkSpy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        nav.classList.toggle('is-dark', entry.target.dataset.dark === 'true');
      });
    }, { rootMargin: '0px 0px -90% 0px' });
    sectionEls.forEach((el) => darkSpy.observe(el));
  }

  // mesh reveal
  if (mesh) {
    const drawNow = () => drawMesh(mesh, meshProgress);
    drawNow();
    if (!reduce) {
      const start = () => {
        if (meshStarted) return;
        meshStarted = true;
        const t0 = performance.now();
        const step = (now) => {
          meshProgress = clamp((now - t0) / 1500);
          drawNow();
          if (meshProgress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((entry) => { if (entry.isIntersecting) { start(); io.disconnect(); } });
        }, { threshold: 0.2 });
        io.observe(mesh);
      } else {
        start();
      }
    }
    window.addEventListener('resize', () => drawMesh(mesh, meshProgress));
  }

  /* ── scroll loop ───────────────────────────────────────── */

  let lastStage = -1;
  let lastHeroState = '';
  let targetHeroT = 0.12;
  let targetPivotT = 0;
  let heroOpacity = 1;
  let lastTickText = 0;

  const STAGE_NAMES = ['fragmented', 'structured', 'connected', 'field'];

  function measure() {
    const scrollY = window.scrollY || window.pageYOffset;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight;
    const pct = clamp(scrollY / Math.max(1, docH - vh));

    if (progressBar) progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
    if (nav) nav.classList.toggle('is-scrolled', scrollY > 24);

    if (hero && heroCanvas) {
      const hr = hero.getBoundingClientRect();
      const hp = clamp(scrollY / Math.max(1, hr.height * 0.85));
      targetHeroT = 0.1 + hp * 0.3;
      heroOpacity = clamp(1 - (scrollY / Math.max(1, hr.height * 0.7)) * 1.1);
      heroCanvas.style.opacity = heroOpacity.toFixed(3);
    }

    if (pivotSection && pivotStepsEl) {
      const sr = pivotStepsEl.getBoundingClientRect();
      const raw = clamp((vh * 0.55 - sr.top) / Math.max(1, sr.height - vh * 0.2));
      targetPivotT = smooth(raw);
    }

    if (shardLayers.length) {
      const problem = document.getElementById('problem');
      if (problem) {
        const pr = problem.getBoundingClientRect();
        const p = clamp((vh - pr.top) / (vh + pr.height));
        shardLayers.forEach((layer, i) => {
          layer.style.transform = `translate3d(0, ${((p - 0.5) * [46, 74, 108][i]).toFixed(1)}px, 0)`;
        });
      }
    }
  }

  function paint(now) {
    // dynamic layering
    if (!reduce && depthSheets.length) {
      const vh = window.innerHeight;
      const sy = window.scrollY || window.pageYOffset;
      for (const el of depthSheets) {
        if (el.__top == null) continue;
        const top = el.__top - sy;
        const cover = clamp((-top - el.__h * 0.18) / (el.__h * 0.6));
        const enter = clamp((top - vh * 0.12) / (vh * 0.88));
        const shift = cover * 36 + enter * 26;
        el.style.transform = `translateY(${shift.toFixed(1)}px)`;
        // on a black ground the depth cue is the sheet sinking into the dark,
        // not a shadow: fade it out as the next sheet covers it
        el.style.setProperty('--dim', (cover * 0.72).toFixed(3));
      }
    }

    if (heroField) {
      heroField.t = reduce ? targetHeroT : heroField.t + (targetHeroT - heroField.t) * 0.08;
      if (heroOpacity > 0.01) heroField.draw(now);
      if (telDensity) telDensity.textContent = (Math.pow(heroField.t, 2) * 0.46).toFixed(2);
      const state = heroField.t < 0.28 ? 'fragmented' : heroField.t < 0.44 ? 'organizing' : 'structured';
      if (state !== lastHeroState && telState) { telState.textContent = state; lastHeroState = state; }
    }

    if (pivotField) {
      pivotField.t = reduce ? targetPivotT : pivotField.t + (targetPivotT - pivotField.t) * 0.07;
      pivotField.draw(now);

      const stage = pivotField.t < 0.3 ? 0 : pivotField.t < 0.58 ? 1 : pivotField.t < 0.8 ? 2 : 3;
      if (stage !== lastStage) {
        lastStage = stage;
        const name = STAGE_NAMES[stage];
        if (stageState) stageState.textContent = name;
        legend.forEach((el, i) => el.classList.toggle('is-on', i === stage));
        pivotSteps.forEach((el, i) => el.classList.toggle('is-active', i === stage));
      }
      if (stageT && now - lastTickText > 120) {
        lastTickText = now;
        stageT.textContent = `t ${pivotField.t.toFixed(2)}`;
      }
    }
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      measure();
      if (reduce) paint(performance.now());
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    heroField?.resize();
    pivotField?.resize();
    measure();
    if (reduce) paint(performance.now());
  });
  if (pivotCanvas && 'ResizeObserver' in window) {
    const ro = new ResizeObserver(() => { pivotField?.resize(); measure(); });
    ro.observe(pivotCanvas);
  }

  measure();
  if (reduce) {
    paint(performance.now());
  } else {
    const loop = (now) => { paint(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
})();
