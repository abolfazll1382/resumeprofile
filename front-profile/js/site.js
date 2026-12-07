/* ==========================================================================
   Charred résumé: the script on the page.

   Everything in here is an extra. If this file fails to load, or JavaScript is switched off,
   the page still reads and scrolls normally.

   - The settings you may want to change are in the first block below.
   - How far the wall, the name and the pictures drift while you scroll is set in
     css/styles.css (section 2, "SCROLL MOTION").
   - The smooth mouse-wheel glide comes from Lenis (js/vendor/lenis.min.js, MIT licence).
   ========================================================================== */
import {
  clamp,
  computeBandLifecycle,
  computeHeroExit,
  computeIgniteProgress,
} from './scroll-fx.js';
import { classifyLink } from './link-loader.js';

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


  /* 3. Footer year ---------------------------------------------------------------- */

  function footerYear() {
    $$('[data-year]').forEach(el => {
      try {
        el.textContent = new Intl.DateTimeFormat(isFa ? 'fa-IR-u-ca-persian' : 'en-GB', { year: 'numeric' }).format(new Date());
      } catch (e) { /* keep the year written in the HTML */ }
    });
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
    let lenis = null, ro = null;

    const bandSelectors = '.section__note, .work__body, .role__when, .role__body, .skills__group, .about__more, .facts > div';
    const mediaSelectors = '.work__media';
    const clearHeroProps = () => {
      if (!heroInner) return;
      ['--hsx', '--hny', '--hns', '--hnb', '--hno', '--hpy', '--hpc', '--hps', '--hpb', '--hpo', '--hcy', '--hcb', '--hco'].forEach(p => {
        heroInner.style.removeProperty(p);
      });
    };

    const stop = () => {
      root.classList.remove('motion');
      if (lenis) { lenis.destroy(); lenis = null; }
      if (ro) ro.disconnect();
      if (wall) wall.style.removeProperty('--wy');
      clearHeroProps();
      $$('.work__media img').forEach(img => img.style.removeProperty('--py'));
      $$('.ignite').forEach(p => p.style.removeProperty('--p'));
      $$('.section__title').forEach(h => {
        ['--we', '--wx', '--wg', '--wc'].forEach(p => h.style.removeProperty(p));
      });
      $$(bandSelectors).forEach(el => {
        el.classList.remove('scroll-band');
        ['--sy', '--ss', '--sr', '--sb', '--sc-top', '--sc-bot', '--sv', '--se'].forEach(p => el.style.removeProperty(p));
      });
      $$(mediaSelectors).forEach(el => {
        el.classList.remove('scroll-media');
        ['--mv', '--scroll-my', '--ms'].forEach(p => el.style.removeProperty(p));
      });
      fx = null;
    };

    try {
      const num = name => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
      const wallDrift = num('--wall-drift');
      const heroDrift = num('--hero-drift');
      const cardAmp = num('--card-parallax');

      // Break headings and the bio into words, once.
      const words = el => el.textContent.trim().split(/\s+/);
      const titles = $$('.section__title');
      titles.forEach(h => {
        if (!h.classList.contains('split')) {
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
          h.style.setProperty('--wc', list.length);
          h.classList.add('split');
        }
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

      const bands = $$(bandSelectors);
      bands.forEach(el => el.classList.add('scroll-band'));
      const medias = $$(mediaSelectors);
      medias.forEach(el => el.classList.add('scroll-media'));

      const cards = $$('.work__media img').map(img => ({ img, frame: img.parentElement }));

      fx = {
        get lenis() { return lenis; },
        frame(y, vh, limit) {
          // reads first (zero layout thrashing)
          const cardBoxes = cards.map(c => c.frame.getBoundingClientRect());
          const litBoxes = lit.map(p => p.getBoundingClientRect());
          const titleBoxes = titles.map(h => h.getBoundingClientRect());
          const bandBoxes = bands.map(el => el.getBoundingClientRect());
          const mediaBoxes = medias.map(el => el.getBoundingClientRect());
          const atBottom = y >= limit - 12;

          // The wall drifts a little as you read, and stops before its spare wood runs out.
          if (wall && wallDrift) {
            wall.style.setProperty('--wy', (-(y / limit) * Math.min(wallDrift * limit, 520)).toFixed(1) + 'px');
          }

          // Hero staggered scroll-out: name halves split horizontally, portrait wipes via shutter clip,
          // and supporting copy recedes upward with charcoal softness.
          if (heroInner) {
            const hx = computeHeroExit(y, heroH, heroDrift);
            heroInner.style.setProperty('--hsx', hx.nameSplitX.toFixed(1) + 'px');
            heroInner.style.setProperty('--hny', hx.nameLiftY.toFixed(1) + 'px');
            heroInner.style.setProperty('--hns', hx.nameScale.toFixed(4));
            heroInner.style.setProperty('--hnb', hx.nameBlur.toFixed(2) + 'px');
            heroInner.style.setProperty('--hno', hx.nameOpacity.toFixed(3));

            heroInner.style.setProperty('--hpy', hx.portraitLiftY.toFixed(1) + 'px');
            heroInner.style.setProperty('--hpc', hx.portraitClipTop.toFixed(2) + '%');
            heroInner.style.setProperty('--hps', hx.portraitScale.toFixed(4));
            heroInner.style.setProperty('--hpb', hx.portraitBlur.toFixed(2) + 'px');
            heroInner.style.setProperty('--hpo', hx.portraitOpacity.toFixed(3));

            heroInner.style.setProperty('--hcy', hx.copyLiftY.toFixed(1) + 'px');
            heroInner.style.setProperty('--hcb', hx.copyBlur.toFixed(2) + 'px');
            heroInner.style.setProperty('--hco', hx.copyOpacity.toFixed(3));
          }

          // Section headings: word curtain rises from baseline on entry and retracts upward on exit.
          titles.forEach((h, i) => {
            const r = titleBoxes[i];
            const life = computeBandLifecycle(r.top, r.height, vh, {
              enterStart: 0.96,
              enterEnd: 0.64,
              exitStart: 0.14,
              exitEnd: -0.02,
              forceEntered: atBottom && r.top < vh,
            });
            h.style.setProperty('--we', life.enter.toFixed(4));
            h.style.setProperty('--wx', life.exit.toFixed(4));
            h.style.setProperty('--wg', life.emberEdge.toFixed(3));
          });

          // Body blocks, work text, roles, skills, contact: directional clip-wipe + 3D tilt + blur settle.
          bands.forEach((el, i) => {
            const r = bandBoxes[i];
            const life = computeBandLifecycle(r.top, r.height, vh, {
              forceEntered: atBottom && r.top < vh,
            });
            el.style.setProperty('--sy', life.offsetY.toFixed(1) + 'px');
            el.style.setProperty('--ss', life.scale.toFixed(4));
            el.style.setProperty('--sr', life.tiltDeg.toFixed(2) + 'deg');
            el.style.setProperty('--sb', life.blurPx.toFixed(2) + 'px');
            el.style.setProperty('--sc-top', life.clipTop.toFixed(2) + '%');
            el.style.setProperty('--sc-bot', life.clipBottom.toFixed(2) + '%');
            el.style.setProperty('--sv', life.visibility.toFixed(3));
            el.style.setProperty('--se', life.emberEdge.toFixed(3));
          });

          // Media containers glide smoothly without blurring the architecture diagrams.
          medias.forEach((el, i) => {
            const r = mediaBoxes[i];
            const life = computeBandLifecycle(r.top, r.height, vh, {
              enterStart: 0.98,
              enterEnd: 0.72,
              exitStart: 0.20,
              exitEnd: -0.08,
              maxEnterShift: 26,
              maxExitShift: 20,
              forceEntered: atBottom && r.top < vh,
            });
            el.style.setProperty('--mv', life.visibility.toFixed(3));
            el.style.setProperty('--scroll-my', life.offsetY.toFixed(1) + 'px');
            el.style.setProperty('--ms', (0.96 + 0.04 * life.visibility).toFixed(4));
          });

          // Pictures slide slowly inside their frames.
          if (cardAmp) {
            cards.forEach((c, i) => {
              const r = cardBoxes[i];
              if (r.bottom < -80 || r.top > vh + 80) return;
              const k = clamp(((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
              c.img.style.setProperty('--py', (-k * cardAmp * r.height).toFixed(1) + 'px');
            });
          }

          // The bio lights up word by word as it climbs the screen, then dims as it leaves the top.
          lit.forEach((p, i) => {
            const r = litBoxes[i];
            const ig = computeIgniteProgress(r.top, r.height, vh);
            p.style.setProperty('--p', ig.combined.toFixed(4));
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


  /* 7b. Modern Python-inspired loading screen before redirect ------------------- */

  function pageLoader() {
    const el = $('[data-loader]');
    if (!el) return;
    const eyebrowEl = $('[data-loader-eyebrow]', el);
    const titleEl = $('[data-loader-title]', el);
    const statusEl = $('[data-loader-status]', el);
    const cancelBtn = $('[data-loader-cancel]', el);

    let inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }

    if (inIframe) {
      $$('a[href^="https://github.com"]').forEach(a => {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      });
    }

    let navTimer = 0;
    let slowTimer = 0;
    let hideTimer = 0;
    let hideAnimTimer = 0;
    let active = false;

    const clearTimers = () => {
      clearTimeout(navTimer);
      clearTimeout(slowTimer);
      clearTimeout(hideTimer);
      clearTimeout(hideAnimTimer);
      navTimer = slowTimer = hideTimer = hideAnimTimer = 0;
    };

    const hide = (abortLoad = false) => {
      clearTimers();
      if (abortLoad) {
        try { window.stop(); } catch (e) { /* ignore */ }
      }
      if (!active && el.hidden) return;
      active = false;
      el.classList.remove('is-open', 'is-slow', 'is-done');
      hideAnimTimer = setTimeout(() => {
        if (!active) el.hidden = true;
      }, 240);
    };

    const show = info => {
      clearTimers();
      active = true;
      if (eyebrowEl) eyebrowEl.textContent = info.eyebrow;
      if (titleEl) titleEl.textContent = info.title;
      if (statusEl) statusEl.textContent = info.status;
      el.dataset.mode = info.mode;
      el.classList.remove('is-slow', 'is-done');
      el.hidden = false;
      // Force layout before adding .is-open so the CSS entrance animates smoothly.
      void el.offsetWidth;
      el.classList.add('is-open');

      if (info.slowHintMs > 0) {
        slowTimer = setTimeout(() => {
          if (!active) return;
          el.classList.add('is-slow');
          if (statusEl && info.slowStatus) statusEl.textContent = info.slowStatus;
        }, info.slowHintMs);
      }

      if (info.autoHideMs > 0) {
        hideTimer = setTimeout(() => {
          if (!active) return;
          el.classList.add('is-done');
          if (statusEl && info.doneStatus) statusEl.textContent = info.doneStatus;
          setTimeout(() => hide(false), 620);
        }, info.autoHideMs);
      }
    };

    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (e.target.closest && e.target.closest('[data-loader]')) return;

      const workCard = e.target.closest && e.target.closest('.work[data-project]');
      const directAnchor = e.target.closest && e.target.closest('a[href]');
      const a = directAnchor || (workCard ? $('.work__title a[href]', workCard) : null);
      if (!a || (a.dataset && a.dataset.loaderSynthetic === '1')) return;

      const projectId = (a.dataset && a.dataset.project) || (workCard && workCard.dataset && workCard.dataset.project) || '';

      const info = classifyLink({
        href: a.getAttribute('href') || '',
        resolvedUrl: a.href,
        origin: window.location.origin,
        hasDownload: a.hasAttribute('download'),
        projectId,
        target: a.getAttribute('target') || '',
        label: a.textContent || '',
        inIframe,
        isFa,
      });
      if (!info) return;

      if (info.openInNewTab) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        show(info);
        if (directAnchor !== a) {
          a.dataset.loaderSynthetic = '1';
          a.click();
          delete a.dataset.loaderSynthetic;
        }
        return;
      }

      if (info.mode === 'download') {
        show(info);
        return;
      }

      e.preventDefault();
      show(info);
      navTimer = setTimeout(() => {
        window.location.assign(info.url);
      }, info.delayMs);
    });

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => hide(true));
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && active) hide(true);
    });
    window.addEventListener('pageshow', () => hide(false));
  }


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
  footerYear();
  pdfLinks();
  pageLoader();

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
