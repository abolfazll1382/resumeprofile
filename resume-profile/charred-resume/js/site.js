/* Charred resume, starter template.
   Small, dependency-free helpers. The page still works if this file fails to load. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');


  /* 1. Wall: fade the wood up once its image has loaded.
        The image address comes from the CSS, so there is only one place to change it. */
  var wall = document.querySelector('.wall');
  if (wall) {
    var lit = false;
    var light = function () {
      if (lit) return;
      lit = true;
      root.classList.add('wall-ready');
    };
    var m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(wall).backgroundImage);
    if (m) {
      var img = new Image();
      img.onload = light;
      img.onerror = light;
      img.src = m[1];
    } else {
      light();
    }
    setTimeout(light, 2500); // never leave the page dark if the image is slow
  }


  /* 2. Lamp: a soft pool of light that follows the pointer over the wall. */
  var tx = window.innerWidth * 0.72, ty = window.innerHeight * 0.24; // target
  var x = tx, y = ty;                                                // where the light is now
  var frame = 0;

  function paintLamp() {
    root.style.setProperty('--lx', x.toFixed(1) + 'px');
    root.style.setProperty('--ly', y.toFixed(1) + 'px');
  }
  function glide() {
    frame = 0;
    var k = reduceMotion.matches ? 1 : 0.14; // ease toward the pointer
    x += (tx - x) * k;
    y += (ty - y) * k;
    paintLamp();
    if (Math.abs(tx - x) > 0.4 || Math.abs(ty - y) > 0.4) frame = requestAnimationFrame(glide);
  }
  function aim(px, py) {
    tx = px;
    ty = py;
    if (!frame) frame = requestAnimationFrame(glide);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'touch') aim(e.clientX, e.clientY);
  }, { passive: true });
  function touch(e) {
    var t = e.touches[0];
    if (t) aim(t.clientX, t.clientY);
  }
  window.addEventListener('touchstart', touch, { passive: true });
  window.addEventListener('touchmove', touch, { passive: true });


  /* 3. Project images: tell each card where the pointer is, so the lamp can follow it. */
  document.querySelectorAll('.work').forEach(function (card) {
    var media = card.querySelector('.work__media');
    if (!media) return;
    var pending = 0, last;
    card.addEventListener('pointermove', function (e) {
      last = e;
      if (pending) return;
      pending = requestAnimationFrame(function () {
        pending = 0;
        var r = media.getBoundingClientRect();
        media.style.setProperty('--mx', (last.clientX - r.left).toFixed(1) + 'px');
        media.style.setProperty('--my', (last.clientY - r.top).toFixed(1) + 'px');
      });
    }, { passive: true });
  });


  /* 4. Navigation: mark the section that is in the middle of the screen. */
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav__links a'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var clear = function () { links.forEach(function (a) { a.removeAttribute('aria-current'); }); };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        clear();
        var link = byId[en.target.id];
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) io.observe(s);
    });
    var hero = document.querySelector('.hero');
    if (hero) io.observe(hero);
  }


  /* 5. Copy email: <button data-copy="you@example.com"> */
  var status = document.querySelector('[data-copy-status]');
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      var done = function (ok) {
        btn.textContent = ok ? 'Copied' : 'Copy failed';
        if (status) status.textContent = ok ? 'Email address copied' : 'Could not copy the email address';
        setTimeout(function () { btn.textContent = label; }, 2200);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        return;
      }
      var ta = document.createElement('textarea'); // older browsers and plain file:// pages
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    });
  });


  /* 6. Local time: <span data-clock="Europe/Lisbon" hidden> Local time <time></time></span> */
  document.querySelectorAll('[data-clock]').forEach(function (el) {
    var out = el.querySelector('time');
    if (!out) return;
    try {
      var fmt = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit', timeZone: el.getAttribute('data-clock') });
      var draw = function () { out.textContent = fmt.format(new Date()); };
      draw();
      el.hidden = false;
      setInterval(draw, 30000);
    } catch (err) { /* unknown time zone: leave the clock hidden */ }
  });


  /* 7. Footer year */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
