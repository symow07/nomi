/**
 * Rule 191, the phone's tab bar (the owner, 2026-12-15: "you don't see the highlight moving from one to another",
 * "the app still feels laggy"). A file of its own, asked for by the one script where the shell names it (layout.ts,
 * TABS_JS), and only acting at 720 px and narrower:
 * - ONE glass highlight under the tab you are on. Pressing another tab slides it there at once, while that page loads.
 * Without it every tab still works: the tab you are on keeps its own highlight.
 */
export const TABS_SCRIPT = `(function () {
  var d = document, w = window;
  var nav = d.querySelector('body.owner-shell .layout > nav.side');
  if (!nav || !w.matchMedia) return;
  var phone = w.matchMedia('(max-width: 720px)');
  var pill = d.createElement('span');
  pill.className = 'tab-pill';
  pill.setAttribute('aria-hidden', 'true');

  var here;
  function place(el, still) {
    if (!phone.matches || !el || !el.offsetWidth) { pill.removeAttribute('data-on'); return; }
    if (still) pill.setAttribute('data-still', ''); else pill.removeAttribute('data-still');
    // Measure both edges in the same frame. The fixed bar can move between taps.
    var box = nav.getBoundingClientRect();
    var base = { left: box.left + nav.clientLeft, right: box.left + nav.clientLeft + nav.clientWidth, top: box.top + nav.clientTop };
    var r = el.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom || r.left < box.left || r.right > box.right) {
      pill.removeAttribute('data-on');
      return;
    }
    pill.style.inlineSize = r.width + 'px';
    pill.style.blockSize = r.height + 'px';
    var x = w.getComputedStyle(nav).direction === 'rtl' ? r.right - base.right : r.left - base.left;
    pill.style.transform = 'translate(' + x + 'px, ' + (r.top - base.top) + 'px)';
    pill.setAttribute('data-on', '');
  }
  function sync() {
    if (!phone.matches) {
      nav.removeAttribute('data-pill');
      pill.remove();
      return;
    }
    if (!pill.parentNode) nav.appendChild(pill);
    nav.setAttribute('data-pill', '');
    here = nav.querySelector('a.navlink.active, .nav-more > summary.active');
    place(here, true);
  }
  sync();
  w.addEventListener('resize', sync);
  w.addEventListener('pageshow', function (e) { if (e.persisted) sync(); });
  if (w.ResizeObserver) {
    var observer = new w.ResizeObserver(function () { if (phone.matches) place(here, true); });
    observer.observe(nav);
    nav.querySelectorAll('a.navlink, .nav-more > summary').forEach(function (tab) { observer.observe(tab); });
  }
  nav.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a.navlink, .nav-more > summary') : null;
    if (!phone.matches || !t || !nav.contains(t)) return;
    pill.setAttribute('data-press', '');
    if (t.tagName === 'A' && t !== here) { here = t; place(t, false); }
  });
  nav.addEventListener('pointercancel', sync);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { nav.addEventListener(k, function () { pill.removeAttribute('data-press'); }); });
})();
`;
