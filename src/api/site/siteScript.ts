/**
 * THE SITE'S ONE SCRIPT (the owner, 2026-12-04: the micro motions back). Served as `/assets/site.<hash>.js`, named by
 * its content like the app's own (`layout.ts`), deferred, and never needed: every page is complete without it.
 *
 * What it does, and nothing else:
 *  1. Marks the page `js`, so the parts that settle in as they are scrolled to start lowered (`.rv`) and the
 *     switchboard's wires start undrawn. Each gets `seen` once on the screen.
 *  2. Plays each screen of Nomi (`screens.ts`), and anything else marked `data-loop`, as a loop from the marks on its
 *     parts, and pauses it off the screen.
 *  3. Moves a tab set marked `data-auto` on to its next tab every few seconds, until the reader picks one.
 *  4. Opens the Product menu on hover where there is a mouse, and closes it on Escape or a click elsewhere.
 * Under reduced motion it shows everything as it stands and plays nothing.
 *
 * No address is read, nothing is fetched, nothing is stored.
 */
export const SITE_SCRIPT = `(function () {
  var d = document, h = d.documentElement;
  h.classList.add('js');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var watch = 'IntersectionObserver' in window;

  var seen = function (el) { el.classList.add('seen'); };
  var settle = watch && !still ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { seen(e.target); settle.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -60px 0px' }) : null;
  d.querySelectorAll('.rv').forEach(function (el) { if (settle) settle.observe(el); else seen(el); });

  var nums = function (s) { return String(s || '').trim().split(/\\s+/).map(Number).filter(function (n) { return n === n; }); };
  var clamp = function (x) { return Math.max(0, Math.min(1, x)); };
  var EDGE = 0.985;

  function frames(app) {
    var L = Number(app.getAttribute('data-loop')) || 16, ms = L * 1000, list = [];
    var at = function (s) { return Math.min(clamp(s / L), EDGE - 0.02); };
    var add = function (el, k) { list.push(el.animate(k, { duration: ms, iterations: Infinity })); };
    app.querySelectorAll('[data-in]').forEach(function (el) {
      var t = at(Number(el.getAttribute('data-in'))), u = Math.min(t + 0.02, EDGE - 0.01);
      add(el, [{ opacity: 0, transform: 'translateY(6px)', offset: 0 }, { opacity: 0, transform: 'translateY(6px)', offset: t },
        { opacity: 1, transform: 'none', offset: u }, { opacity: 1, transform: 'none', offset: EDGE }, { opacity: 0, transform: 'none', offset: 1 }]);
    });
    app.querySelectorAll('[data-out]').forEach(function (el) {
      var t = at(Number(el.getAttribute('data-out'))), u = Math.min(t + 0.015, EDGE - 0.01);
      if (!el.hasAttribute('data-shut')) {
        add(el, [{ opacity: 1, offset: 0 }, { opacity: 1, offset: t }, { opacity: 0, offset: u }, { opacity: 0, offset: EDGE }, { opacity: 1, offset: 1 }]);
        return;
      }
      // A part that leaves and gives its room back (a button once pressed).
      var cs = getComputedStyle(el), hi = el.scrollHeight + 'px', mt = cs.marginTop, w = Math.min(u + 0.02, EDGE - 0.005);
      el.style.overflow = 'hidden';
      add(el, [{ opacity: 1, maxHeight: hi, marginTop: mt, offset: 0 }, { opacity: 1, maxHeight: hi, marginTop: mt, offset: t },
        { opacity: 0, maxHeight: hi, marginTop: mt, offset: u }, { opacity: 0, maxHeight: '0px', marginTop: '0px', offset: w },
        { opacity: 0, maxHeight: '0px', marginTop: '0px', offset: EDGE }, { opacity: 1, maxHeight: hi, marginTop: mt, offset: 1 }]);
    });
    app.querySelectorAll('[data-grow]').forEach(function (el) {
      var t = at(Number(el.getAttribute('data-grow'))), u = Math.min(t + 0.03, EDGE - 0.01), full = el.scrollHeight + 'px';
      add(el, [{ maxHeight: '0px', opacity: 0, offset: 0 }, { maxHeight: '0px', opacity: 0, offset: t },
        { maxHeight: full, opacity: 1, offset: u }, { maxHeight: full, opacity: 1, offset: EDGE }, { maxHeight: '0px', opacity: 0, offset: 1 }]);
    });
    app.querySelectorAll('[data-tap]').forEach(function (el) {
      var t = at(Number(el.getAttribute('data-tap'))), u = Math.min(t + 0.012, EDGE - 0.02), v = Math.min(t + 0.045, EDGE - 0.01);
      add(el, [{ opacity: 0, transform: 'scale(.6)', offset: 0 }, { opacity: 0, transform: 'scale(.6)', offset: t },
        { opacity: 0.9, transform: 'scale(1)', offset: u }, { opacity: 0, transform: 'scale(1.8)', offset: v }, { opacity: 0, transform: 'scale(1.8)', offset: 1 }]);
    });
    app.querySelectorAll('[data-on]').forEach(function (el) {
      var p = nums(el.getAttribute('data-on')), k = [{ opacity: 0, offset: 0 }];
      for (var i = 0; i + 1 < p.length; i += 2) {
        var a = clamp(p[i] / L), b = clamp(p[i + 1] / L);
        if (a > 0) k.push({ opacity: 0, offset: a }); else k[0].opacity = 1;
        k.push({ opacity: 1, offset: Math.min(a + 0.01, b) });
        if (b < 1) { k.push({ opacity: 1, offset: b }); k.push({ opacity: 0, offset: Math.min(b + 0.01, 1) }); }
      }
      if (k[k.length - 1].offset < 1) k.push({ opacity: k[k.length - 1].opacity, offset: 1 });
      add(el, k);
    });
    return list;
  }

  if (!still && 'animate' in h) {
    d.querySelectorAll('[data-loop]').forEach(function (app) {
      var list = null;
      var run = function () { if (!list) { app.classList.add('playing'); list = frames(app); } else list.forEach(function (a) { a.play(); }); };
      var stop = function () { if (list) list.forEach(function (a) { a.pause(); }); };
      if (!watch) { run(); return; }
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) run(); else stop(); }); }, { threshold: 0.25 }).observe(app);
    });
  }

  d.querySelectorAll('[data-auto]').forEach(function (set) {
    var radios = set.querySelectorAll('input[type=radio]');
    if (radios.length < 2 || still) return;
    var every = Number(set.getAttribute('data-auto')) || 8, timer = null, held = false, shown = !watch;
    var next = function () {
      var i = 0; radios.forEach(function (r, j) { if (r.checked) i = j; });
      radios[i + 1 < radios.length ? i + 1 : 0].checked = true;
      set.classList.remove('run'); void set.offsetWidth; set.classList.add('run');
    };
    var go = function () { if (held || timer || !shown) return; set.classList.add('run'); timer = setInterval(next, every * 1000); };
    var halt = function () { if (timer) clearInterval(timer); timer = null; set.classList.remove('run'); };
    var hold = function () { held = true; halt(); };
    set.addEventListener('pointerdown', hold); set.addEventListener('keydown', hold);
    if (watch) new IntersectionObserver(function (es) { es.forEach(function (e) { shown = e.isIntersecting; if (shown) go(); else halt(); }); }, { threshold: 0.3 }).observe(set);
    else go();
  });

  var menus = d.querySelectorAll('details.pm');
  var mouse = window.matchMedia && matchMedia('(hover: hover)').matches;
  menus.forEach(function (m) {
    if (mouse) {
      var t = null;
      m.addEventListener('mouseenter', function () { clearTimeout(t); m.open = true; });
      m.addEventListener('mouseleave', function () { t = setTimeout(function () { m.open = false; }, 140); });
    }
  });
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    d.querySelectorAll('details.pm[open], details.mm[open]').forEach(function (m) { m.open = false; var s = m.querySelector('summary'); if (s) s.focus(); });
  });
  d.addEventListener('click', function (e) {
    d.querySelectorAll('details.pm[open]').forEach(function (m) { if (!m.contains(e.target)) m.open = false; });
  });
})();
`;
