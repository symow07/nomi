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
  if (!nav || !w.matchMedia || !w.matchMedia('(max-width: 720px)').matches) return;
  var pill = d.createElement('span');
  pill.className = 'tab-pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.appendChild(pill);
  var base = null;
  var here = nav.querySelector('a.navlink.active, .nav-more > summary.active');
  function place(el, still) {
    if (!el || !el.offsetWidth) { pill.removeAttribute('data-on'); return; }
    if (still) pill.setAttribute('data-still', ''); else pill.removeAttribute('data-still');
    if (!base) { pill.style.transform = 'none'; base = pill.getBoundingClientRect(); }
    var r = el.getBoundingClientRect();
    pill.style.inlineSize = r.width + 'px';
    pill.style.blockSize = r.height + 'px';
    var x = w.getComputedStyle(nav).direction === 'rtl' ? r.right - base.right : r.left - base.left;
    pill.style.transform = 'translate(' + x + 'px, ' + (r.top - base.top) + 'px)';
    pill.setAttribute('data-on', '');
  }
  place(here, true);
  nav.setAttribute('data-pill', '');
  w.addEventListener('resize', function () { base = null; place(here, true); });
  w.addEventListener('pageshow', function (e) { if (e.persisted) { here = nav.querySelector('a.navlink.active, .nav-more > summary.active'); base = null; place(here, true); } });
  nav.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a.navlink, .nav-more > summary') : null;
    if (!t || !nav.contains(t)) return;
    pill.setAttribute('data-press', '');
    if (t.tagName === 'A' && t !== here) { here = t; place(t, false); }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { nav.addEventListener(k, function () { pill.removeAttribute('data-press'); }); });
})();
`;
