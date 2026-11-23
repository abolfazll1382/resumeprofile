/* ==========================================================================
   Charred résumé: the script on the page.

   Everything in here is an extra. If this file fails to load, or JavaScript is switched off,
   the page still reads and scrolls normally.

   - The settings you may want to change are in the first block below.
   - How far the wall, the name and the pictures drift while you scroll is set in
     css/styles.css (section 2, "SCROLL MOTION").
   - The smooth mouse-wheel glide comes from Lenis (js/vendor/lenis.min.js, MIT licence).
   ========================================================================== */
(() => {
  'use strict';

  /* ---- Settings ------------------------------------------------------------------ */
  const SMOOTH_WHEEL = true;   // true: the mouse wheel glides.  false: normal browser scrolling.
  const GLIDE        = 1.15;   // seconds one wheel turn takes to settle. Bigger = floatier.
  const WHEEL_SPEED  = 1;      // 1 = normal distance per wheel notch. 1.4 = further per notch.
  const LINK_GLIDE   = 1.5;    // seconds a menu click takes to travel to its section.
  /* ---------------------------------------------------------------------------------- */

  const root = document.documentElement;
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const isFa = (root.lang || '').toLowerCase().indexOf('fa') === 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const wall = $('.wall');
  const nav = $('.nav');
  const bar = $('.progress');
  const hero = $('.hero');
  const heroInner = $('.hero > .container');
  const sections = $$('main > section[id]');
  const spyLinks = $$('.nav__links a[href^="#"]').map(a => ({
    a,
    ids: [a.getAttribute('href').slice(1)].concat((a.dataset.also || '').split(/\s+/).filter(Boolean)),
  }));


  /* 1. The wall fades up once its image has loaded ------------------------------- */

  function wallReady() {
    let done = false;
    const show = () => { if (!done) { done = true; root.classList.add('wall-ready'); } };
    try {
      const bg = wall ? getComputedStyle(wall, '::before').backgroundImage : '';
      const m = /url\((["']?)(.*?)\1\)/.exec(bg);
      if (m) {
        const img = new Image();
        img.onload = img.onerror = show;
        img.src = m[2];
        if (img.complete) show();
      } else {
        show();
      }
    } catch (e) { show(); }
    setTimeout(show, 2500);        // never leave the page dark if the image is slow
  }


  /* 2. The lamp: a pool of light that follows the mouse -------------------------- */

  function lamp() {
    if (!wall || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let x = 72, y = 24, tx = x, ty = y, raf = 0;
    const paint = () => {
      wall.style.setProperty('--lx', x.toFixed(2) + '%');
      wall.style.setProperty('--ly', y.toFixed(2) + '%');
    };
    const step = () => {
      x += (tx - x) * 0.14;
      y += (ty - y) * 0.14;
      paint();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX / window.innerWidth * 100;
      ty = e.clientY / window.innerHeight * 100;
      if (reduceMotion.matches) { x = tx; y = ty; paint(); return; }
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
  }

  /* The same light on the project pictures. */
  function cardLight() {
    $$('.work__media').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      }, { passive: true });
    });
  }


  /* 3. Copy-email button ---------------------------------------------------------- */

  function copyButton() {
    const btn = $('[data-copy]');
    if (!btn) return;
    const status = $('[data-copy-status]');
    const shown = $('.contact__mail a');
    const label = btn.textContent;
    let timer = 0;

    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy || '';
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* try the older way */ }
      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch (e) { /* fall through */ }
      }
      if (ok) {
        const done = btn.dataset.done || 'Copied';
        btn.textContent = done;
        if (status) status.textContent = done;
        clearTimeout(timer);
        timer = setTimeout(() => { btn.textContent = label; }, 2200);
      } else {
        // Last resort: select the visible address so the visitor can press Ctrl/Cmd + C.
        if (shown) {
          const range = document.createRange();
          range.selectNodeContents(shown);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
        if (status) status.textContent = btn.dataset.fail || 'Copy failed. Select the address and copy it.';
      }
    });
  }


  /* 4. Local time in the facts list, and the year in the footer ------------------- */

  function clockAndYear() {
    $$('[data-year]').forEach(el => {
      try {
        el.textContent = new Intl.DateTimeFormat(isFa ? 'fa-IR-u-ca-persian' : 'en-GB', { year: 'numeric' }).format(new Date());
      } catch (e) { /* keep the year written in the HTML */ }
    });
    const clocks = $$('[data-clock]');
    if (!clocks.length) return;
    const paint = () => clocks.forEach(el => {
      try {
        const t = new Intl.DateTimeFormat(isFa ? 'fa-IR' : 'en-GB',
          { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: el.dataset.clock }).format(new Date());
        const out = $('time', el);
        if (out) out.textContent = t;
        el.hidden = false;
      } catch (e) { el.hidden = true; }
    });
    paint();
    setInterval(paint, 30000);
  }


  /* 5. Résumé download -----------------------------------------------------------
     On an ordinary website the download links just work. Inside the Claude viewer, where pages
     may not start downloads themselves, the file is handed to the viewer's own "save" prompt. */

  function pdfLinks() {
    let saver = null;
    try {
      if (window.claude && typeof window.claude.use === 'function') {
        window.claude.use('downloads').then(ns => { saver = ns; }, () => {});
      }
    } catch (e) { /* ordinary website: nothing to do */ }

    document.addEventListener('click', async e => {
      const a = e.target.closest && e.target.closest('a[data-pdf]');
      if (!a || !saver || e.defaultPrevented) return;
      e.preventDefault();
      try {
        const res = await fetch(a.href);
        if (!res.ok) throw new Error('not found');
        await saver.save({ filename: a.getAttribute('download') || 'resume.pdf', data: await res.blob() });
      } catch (err) {
        if (err && err.code === 'declined') return;
        window.open(a.href, '_blank', 'noopener');
      }
    });
  }


  /* 6. Every scroll: progress line, menu highlight, and (when switched on) the effects ---- */

  let fx = null;          // the scroll effects, while they are switched on
  let heroH = 0;
  let frame = 0;
  let lastNow = null;
  let lastP = -1;

  const measure = () => { heroH = hero ? hero.offsetHeight : 0; };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  function tick() {
    frame = 0;
    const y = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight;
    const limit = Math.max(1, root.scrollHeight - vh);

    // reads first
    const line = vh * 0.4;
    let now = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) now = s.id;

    // then writes
    root.classList.toggle('is-scrolled', y > 40);
    const p = clamp(y / limit, 0, 1);
    if (bar && Math.abs(p - lastP) > 0.0005) { bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; lastP = p; }
    if (now !== lastNow) {
      lastNow = now;
      spyLinks.forEach(l => {
        if (now && l.ids.indexOf(now) !== -1) l.a.setAttribute('aria-current', 'true');
        else l.a.removeAttribute('aria-current');
      });
    }
    if (fx) fx.frame(y, vh, limit);
  }


  /* 7. The scroll effects ---------------------------------------------------------
     smooth wheel (Lenis), the wall drifting, the name lifting away, pictures sliding in their
     frames, headings and blocks appearing as they arrive, and the bio lighting up word by word.
     Skipped completely when the visitor asked their system for reduced motion. */

  function startMotion() {
    if (fx || !('IntersectionObserver' in window)) return;
    let lenis = null, io = null, ro = null;
    const split = [];

    const stop = () => {
      root.classList.remove('motion');
      if (lenis) { lenis.destroy(); lenis = null; }
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      if (wall) wall.style.removeProperty('--wy');
      if (heroInner) { heroInner.style.transform = ''; heroInner.style.opacity = ''; }
      $$('.work__media img').forEach(img => img.style.removeProperty('--py'));
      $$('.ignite').forEach(p => p.style.removeProperty('--p'));
      fx = null;
    };

    try {
      const num = name => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
      const wallDrift = num('--wall-drift');
      const heroDrift = num('--hero-drift');
      const cardAmp = num('--card-parallax');

      // Break headings and the bio into words, once.
      const words = el => el.textContent.trim().split(/\s+/);
      $$('.section__title').forEach(h => {
        if (h.classList.contains('split')) return;
        const list = words(h);
        h.textContent = '';
        list.forEach((w, i) => {
          const outer = document.createElement('span');
          const inner = document.createElement('span');
          outer.className = 'w';
          inner.className = 'w__i';
          inner.style.setProperty('--wi', i);
          inner.textContent = w;
          outer.appendChild(inner);
          if (i) h.appendChild(document.createTextNode(' '));
          h.appendChild(outer);
        });
        h.classList.add('split');
      });
      const lit = $$('.ignite');
      lit.forEach(p => {
        if (p.dataset.split) return;
        const list = words(p);
        p.textContent = '';
        list.forEach((w, i) => {
          const s = document.createElement('span');
          s.className = 'iw';
          s.style.setProperty('--i', i);
          s.textContent = w;
          if (i) p.appendChild(document.createTextNode(' '));
          p.appendChild(s);
        });
        p.style.setProperty('--n', list.length);
        p.dataset.split = '1';
      });

      // Blocks that fade up when they arrive.
      const blocks = $$('.section__note, .work, .role, .skills__group, .about__more, .facts > div, .contact__mail, .contact__actions, .contact__links');
      blocks.forEach(el => el.classList.add('reveal'));
      const arriving = blocks.concat($$('.section__title'));
      io = new IntersectionObserver(entries => {
        let n = 0;
        entries.forEach(en => {
          if (!en.isIntersecting) return;
          en.target.style.setProperty('--d', n++);
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      arriving.forEach(el => io.observe(el));

      const cards = $$('.work__media img').map(img => ({ img, frame: img.parentElement }));
      let heroGone = false;

      fx = {
        get lenis() { return lenis; },
        frame(y, vh, limit) {
          // reads
          const cardBoxes = cards.map(c => c.frame.getBoundingClientRect());
          const litBoxes = lit.map(p => p.getBoundingClientRect());

          // The wall drifts a little as you read, and stops before its spare wood runs out.
          if (wall && wallDrift) {
            wall.style.setProperty('--wy', (-(y / limit) * Math.min(wallDrift * limit, 520)).toFixed(1) + 'px');
          }
          // The name lifts away faster than the page and fades.
          if (heroInner) {
            if (y < heroH * 1.2) {
              const t = clamp(y / (heroH * 0.75), 0, 1);
              heroInner.style.transform = 'translate3d(0,' + (-y * heroDrift).toFixed(1) + 'px,0)';
              heroInner.style.opacity = (1 - t).toFixed(3);
              heroGone = false;
            } else if (!heroGone) {
              heroInner.style.opacity = '0';
              heroGone = true;
            }
          }
          // Pictures slide slowly inside their frames.
          if (cardAmp) {
            cards.forEach((c, i) => {
              const r = cardBoxes[i];
              if (r.bottom < -80 || r.top > vh + 80) return;
              const k = clamp(((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
              c.img.style.setProperty('--py', (-k * cardAmp * r.height).toFixed(1) + 'px');
            });
          }
          // The bio lights up word by word as it climbs the screen.
          lit.forEach((p, i) => {
            const r = litBoxes[i];
            p.style.setProperty('--p', clamp((vh * 0.88 - r.top) / (vh * 0.43 + r.height), 0, 1).toFixed(4));
          });
        },
        stop,
      };

      // The smooth wheel.
      if (SMOOTH_WHEEL && typeof window.Lenis === 'function') {
        lenis = new window.Lenis({
          duration: GLIDE,
          wheelMultiplier: WHEEL_SPEED,
          smoothWheel: true,
          syncTouch: false,      // touch screens keep their own, familiar scrolling
          autoRaf: true,
        });
      }

      if ('ResizeObserver' in window) {
        ro = new ResizeObserver(() => { measure(); wake(); });
        ro.observe(document.body);
      }
      root.classList.add('motion');
      measure();
      wake();
    } catch (err) {
      stop();                   // anything unexpected: fall back to the plain page
    }
  }

  function stopMotion() { if (fx) fx.stop(); }


  /* 8. Menu and in-page links glide to their section ------------------------------ */

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!fx || !fx.lenis) return;                           // otherwise the browser does it
    let id = '';
    try { id = decodeURIComponent(a.getAttribute('href').slice(1)); } catch (err) { return; }
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    const navH = nav ? nav.offsetHeight : 64;
    if (id === 'top') {
      fx.lenis.scrollTo(0, { duration: LINK_GLIDE });
      return;
    }
    // Work out the destination ourselves, as a plain number: the page's own
    // "scroll-padding" (used by the no-JS fallback) would otherwise be counted twice,
    // and offsetTop ignores the small slide-in transforms of text that has not appeared yet.
    const title = target.matches('section') ? $('.section__title', target) : null;
    const ref = title || target;
    let y = 0;
    for (let n = ref; n; n = n.offsetParent) y += n.offsetTop;
    fx.lenis.scrollTo(Math.max(0, y - navH - (title ? 40 : 24)), { duration: LINK_GLIDE });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });


  /* Start ------------------------------------------------------------------------ */

  wallReady();
  lamp();
  cardLight();
  copyButton();
  clockAndYear();
  pdfLinks();

  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', () => { measure(); wake(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); wake(); });
  measure();
  wake();

  if (!reduceMotion.matches) startMotion();
  const onPref = () => (reduceMotion.matches ? stopMotion() : startMotion());
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onPref);
  else if (reduceMotion.addListener) reduceMotion.addListener(onPref);
})();
