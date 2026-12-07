/* GSC — official site behaviour.
   Zero dependencies. Only what the page actually needs:
   reveal on entry, nav state, the hero window tilt, one proposal verdict, one lightbox. */

(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── reveal ─────────────────────────────────────────────── */

  const targets = Array.from(document.querySelectorAll(
    '.section-head, .card-row > li, .timeline-list > li, .panel, .kpis, .win-row > li, .passport'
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
  const heroWindow = document.getElementById('hero-window');
  const narrow = window.matchMedia('(max-width: 860px)');
  const links = Array.from(document.querySelectorAll('.nav-links a'));
  const sections = Array.from(document.querySelectorAll('[id]')).filter((el) =>
    links.some((a) => a.getAttribute('href') === `#${el.id}`)
  );

  const paintNav = () => {
    const y = window.scrollY || window.pageYOffset;
    nav?.classList.toggle('is-scrolled', y > 12);
    if (!heroWindow || reduce || narrow.matches) return;
    const heroBottom = heroWindow.getBoundingClientRect().bottom;
    const t = Math.max(0, Math.min(1, (window.innerHeight - heroBottom) / (window.innerHeight * 0.7)));
    const ry = -14 + t * 6;
    const rx = 4 - t * 1.5;
    heroWindow.style.transform = `perspective(1900px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotate(1.4deg)`;
  };

  /* ── hero window: the tilt relaxes as it leaves ─────────── */

  /* ── section spy ───────────────────────────────────────── */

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
    if (narrow.matches && heroWindow) heroWindow.style.transform = '';
    paintNav();
  });

  if (narrow.matches && heroWindow) heroWindow.style.transform = '';
  paintNav();

  /* ── the one real decision on the page ─────────────────── */

  const verdict = document.getElementById('verdict');
  const verdictResult = document.getElementById('verdict-result');
  const verdictCopy = {
    open: '等你拍板',
    yes: '已写进事实库 · 刚刚',
    no: '已退回，并记下理由',
  };

  verdict?.querySelectorAll('[data-verdict]').forEach((button) => {
    button.addEventListener('click', () => {
      const answer = button.dataset.verdict;
      const state = answer === 'yes' ? 'yes' : 'no';
      verdict.dataset.state = state;
      if (verdictResult) verdictResult.textContent = verdictCopy[state];
    });
  });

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
