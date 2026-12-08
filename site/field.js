/* GSC — official site behaviour.
   Zero dependencies. Only what the page actually needs:
   reveal on entry, nav state, the hero window tilt, one proposal verdict, one lightbox. */

(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── reveal ─────────────────────────────────────────────── */

  const targets = Array.from(document.querySelectorAll(
    '.section-head, .card-row > li, .timeline-list > li, .panel, .kpis, .win-row > li, .passport, .system'
  ));

  targets.forEach((el) => {
    el.classList.add('pre');
    const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
    const index = Math.max(0, siblings.indexOf(el));
    el.style.setProperty('--rd', `${Math.min(index, 4) * 40}ms`);
  });

  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });
    targets.forEach((el) => io.observe(el));
  }

  /* ── nav ───────────────────────────────────────────────── */

  const nav = document.getElementById('nav');
  const stage = document.getElementById('stage');
  const rig = document.getElementById('stage-rig');
  const narrow = window.matchMedia('(max-width: 860px)');
  const links = Array.from(document.querySelectorAll('.nav-links a'));
  const sections = Array.from(document.querySelectorAll('[id]')).filter((el) =>
    links.some((a) => a.getAttribute('href') === `#${el.id}`)
  );

  /* ── the stage: one object in real perspective ────────────
     Three inputs, one transform: the page scroll relaxes the tilt,
     the pointer pushes it a degree or two, and both are eased. */

  const REST = { rx: 10, ry: -20, rz: -4.2 };
  const target = { ...REST };
  const cur = { ...REST };
  let pointer = { x: 0, y: 0 };
  let raf = 0;

  const still = () => !stage || reduce || narrow.matches;

  const frame = () => {
    raf = 0;
    let moving = false;
    for (const key of ['rx', 'ry', 'rz']) {
      const d = target[key] - cur[key];
      if (Math.abs(d) > 0.01) moving = true;
      cur[key] += d * 0.14;
      rig.style.setProperty(`--${key}`, `${cur[key].toFixed(3)}deg`);
    }
    if (moving) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf || still()) return;
    raf = requestAnimationFrame(frame);
  };

  stage?.addEventListener('pointermove', (event) => {
    if (still()) return;
    const r = stage.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - r.left) / r.width - 0.5) * 2,
      y: ((event.clientY - r.top) / r.height - 0.5) * 2,
    };
    target.ry = REST.ry + pointer.x * 3.4;
    target.rx = REST.rx - pointer.y * 2.4 + (target.rx - REST.rx) * 0;
    kick();
  });
  stage?.addEventListener('pointerleave', () => {
    pointer = { x: 0, y: 0 };
    paintNav();
  });

  const paintNav = () => {
    const y = window.scrollY || window.pageYOffset;
    nav?.classList.toggle('is-scrolled', y > 12);
    if (still()) return;
    const heroBottom = stage.getBoundingClientRect().bottom;
    const t = Math.max(0, Math.min(1, (window.innerHeight - heroBottom) / (window.innerHeight * 0.8)));
    target.rx = REST.rx - t * 7 - pointer.y * 2.4;
    target.ry = REST.ry + t * 8 + pointer.x * 3.4;
    target.rz = REST.rz - t * 1.2;
    kick();
  };

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const href = `#${entry.target.id}`;
        links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === href));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((el) => spy.observe(el));
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      paintNav();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    paintNav();
  });

  paintNav();

  /* ── the one real decision on the page ─────────────────── */

  const verdict = document.getElementById('verdict');
  const verdictResult = document.getElementById('verdict-result');
  const verdictCopy = (state) =>
    verdictResult?.dataset[state] || (state === 'yes' ? 'done' : state === 'no' ? 'sent back' : 'pending');

  verdict?.querySelectorAll('[data-verdict]').forEach((button) => {
    button.addEventListener('click', () => {
      const answer = button.dataset.verdict;
      const state = answer === 'yes' ? 'yes' : 'no';
      verdict.dataset.state = state;
      if (verdictResult) verdictResult.textContent = verdictCopy(state);
    });
  });


  /* ── the system diagram: four layers, one deck ─────────── */

  const layers = Array.from(document.querySelectorAll('.layer[role="tab"]'));
  if (layers.length) {
    const sheets = layers.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    const select = (tab, moveFocus) => {
      layers.forEach((item, i) => {
        const on = item === tab;
        item.setAttribute('aria-selected', String(on));
        item.tabIndex = on ? 0 : -1;
        if (sheets[i]) sheets[i].hidden = !on;
      });
      if (moveFocus) tab.focus();
    };
    layers.forEach((tab, i) => {
      tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (event) => {
        const next =
          event.key === 'ArrowDown' || event.key === 'ArrowRight' ? layers[(i + 1) % layers.length] :
          event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? layers[(i - 1 + layers.length) % layers.length] :
          event.key === 'Home' ? layers[0] :
          event.key === 'End' ? layers[layers.length - 1] : null;
        if (!next) return;
        event.preventDefault();
        select(next, true);
      });
    });
  }

  /* ── lightbox ──────────────────────────────────────────── */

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

  shots.forEach((button) => button.addEventListener('click', () => openLightbox(button)));
  lightboxClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (event) => { if (event.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeLightbox(); });
})();
