/* GSC context field — deterministic particles, scroll-driven
   Fragmented → Organized → Shared. No dependencies. */
(() => {
  const canvas = document.getElementById('field');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ACCENTS = ['#378ADD', '#7F77DD', '#1D9E75', '#BA7517'];
  const GRAYS = ['#C9C7C0', '#B4B2A9', '#9B9A93'];
  let w = 0;
  let h = 0;
  let particles = [];
  let mx = 0;
  let my = 0;
  let px = 0;
  let py = 0;
  let target = 0;
  let current = 0;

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

  function makeParticles() {
    const rnd = seeded(20261128);
    const count = w < 700 ? 420 : w < 1200 ? 700 : 1100;
    particles = Array.from({ length: count }, (_, i) => {
      const depth = i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
      const cluster = i % 3;
      const hx = w < 700 ? 0.05 + rnd() * 0.92 : 0.44 + rnd() * 0.64;
      const hy = w < 700 ? 0.52 + rnd() * 0.48 : 0.03 + rnd() * 0.94;
      const near = Math.max(0, 1 - Math.hypot(hx - 0.72, hy - 0.5) / 0.55);
      const sector = Math.floor(((Math.atan2(hy - 0.5, hx - 0.72) + Math.PI) / (Math.PI * 2)) * 4) % 4;
      const accent = rnd() < 0.08 + near * 0.5;
      return {
        depth,
        color: accent ? ACCENTS[sector] : GRAYS[depth],
        size: depth === 2 ? 2.1 + rnd() * 1.1 : depth === 1 ? 1.2 + rnd() * 0.8 : 0.6 + rnd() * 0.6,
        alpha: depth === 2 ? 0.95 : depth === 1 ? 0.72 : 0.45,
        hx,
        hy,
        cx: [0.62, 0.78, 0.92][cluster] + (rnd() - 0.5) * 0.16,
        cy: [0.32, 0.58, 0.74][cluster] + (rnd() - 0.5) * 0.18,
        angle: rnd() * Math.PI * 2,
        rr: 0.07 + rnd() * 0.24,
        phase: rnd() * Math.PI * 2,
        speed: 0.12 + rnd() * 0.26,
      };
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeParticles();
    if (reduce) draw(1, 0, 0, 0, 1);
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function draw(t, time, parallaxX, parallaxY, fade) {
    ctx.clearRect(0, 0, w, h);
    if (fade <= 0.01) return;
    const cx = 0.72 * w;
    const cy = 0.5 * h;
    const organize = smooth(Math.min(1, t * 2));
    const share = smooth(Math.max(0, Math.min(1, (t - 0.5) * 2)));

    if (t > 0.25) {
      ctx.strokeStyle = '#D3D1C7';
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = fade * Math.min(0.6, (t - 0.25) * 1.3);
      ctx.beginPath();
      for (let i = 0; i < particles.length; i += 11) {
        const p = particles[i];
        const x = lerp(p.hx * w, p.cx * w, organize);
        const y = lerp(p.hy * h, p.cy * h, organize);
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + cx) / 2 + 10, (y + cy) / 2 - 10, cx, cy);
      }
      ctx.stroke();
    }

    if (share > 0.05) {
      ctx.strokeStyle = '#E2E0D9';
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = fade * share * 0.8;
      ctx.beginPath();
      ctx.arc(cx, cy, 0.1 * w, -0.4, Math.PI * 1.35);
      ctx.arc(cx, cy, 0.18 * w, Math.PI * 0.15, Math.PI * 1.05);
      ctx.stroke();
    }

    for (const p of particles) {
      const driftX = Math.sin(time * 0.00022 * p.speed + p.phase) * 7 * (p.depth + 1);
      const driftY = Math.cos(time * 0.00017 * p.speed + p.phase) * 7 * (p.depth + 1);
      const fx = p.hx * w + driftX + parallaxX * (p.depth + 1) * 18;
      const fy = p.hy * h + driftY + parallaxY * (p.depth + 1) * 18;
      const ox = lerp(fx, p.cx * w + driftX * 0.4, organize);
      const oy = lerp(fy, p.cy * h + driftY * 0.4, organize);
      const x = lerp(ox, cx + Math.cos(p.angle) * p.rr * w + driftX * 0.15, share);
      const y = lerp(oy, cy + Math.sin(p.angle) * p.rr * h + driftY * 0.15, share);
      ctx.globalAlpha = fade * p.alpha * (1 - share * 0.12);
      ctx.fillStyle = p.color;
      if (p.size < 1) {
        ctx.fillRect(x, y, p.size * 1.4, p.size * 1.4);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (share > 0.3) {
      ctx.globalAlpha = fade * share;
      ctx.strokeStyle = '#1B1B1A';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#1B1B1A';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function updateTarget() {
    const section = document.querySelector('.states');
    if (!section) return;
    const rect = section.getBoundingClientRect();
    const passed = window.innerHeight - rect.top;
    target = Math.max(0, Math.min(1, passed / (rect.height + window.innerHeight)));
  }

  function loop(time) {
    updateTarget();
    current += (target - current) * 0.055;
    px += (mx - px) * 0.04;
    py += (my - py) * 0.04;
    let fade = w < 700 ? 0.72 : 1;
    const states = document.querySelector('.states');
    const proof = document.querySelector('.proof');
    const product = document.querySelector('.product');
    if (states && states.getBoundingClientRect().bottom < 0) fade = Math.min(fade, 0.3);
    if (proof) {
      const top = proof.getBoundingClientRect().top;
      if (top < h) fade = Math.min(fade, 0.28);
    }
    if (product) {
      const top = product.getBoundingClientRect().top;
      if (top < h) fade = Math.min(fade, Math.max(0.08, top / h));
    }
    draw(current, time, px, py, fade);
    requestAnimationFrame(loop);
  }

  window.addEventListener('pointermove', (event) => {
    mx = event.clientX / w - 0.5;
    my = event.clientY / h - 0.5;
  }, { passive: true });
  for (const button of document.querySelectorAll('[data-copy], [data-copy-target]')) {
    button.addEventListener('click', () => {
      const target = button.getAttribute('data-copy-target');
      const source = target ? document.querySelector(target) : null;
      const text = source ? (source.textContent || '') : (button.getAttribute('data-copy') || '');
      const copied = () => {
        const original = button.textContent;
        button.textContent = 'Copied';
        setTimeout(() => { button.textContent = original; }, 1400);
      };
      // fallback: clipboard API needs a secure context + permission; file:// and
      // locked-down browsers silently reject it. execCommand still works there.
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (ok) copied();
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(copied).catch(fallback);
      } else {
        fallback();
      }
    });
  }

  window.addEventListener('resize', resize);
  resize();
  /* staggered reveal — meaning: sections arrive, they don't pop */
  const targets = document.querySelectorAll('.ease-row, .proof-item, .product-frame');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    for (const el of targets) io.observe(el);
  } else {
    for (const el of targets) el.classList.add('in');
  }
  if (!reduce) requestAnimationFrame(loop);
})();
