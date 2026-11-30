/**
 * THE COPILOT BOX'S EDGE LIGHT (the owner, 2026-11-30: "it keeps highlighting and turning around like it's alive …
 * and when you stop, it stops smoothly at the exact place it is at"). A file of its own, asked for by the one script
 * only on a page that draws the box (layout.ts, COMPOSER_LIGHT_JS; `data-light-src` on the box's light).
 *
 * The whole edge glows; three soft patches of stronger light drift round it at their own paces (one against the
 * other two) while the box is used, quicken for a moment with each key, ease to a stop where they are when the box
 * is left, and start again from there (the owner, the same day: "a flow that's surrounding the entire box … free").
 * For a reader who
 * asked for less motion nothing moves, and the box keeps its plain edge. It reads nothing but the page and sends
 * nothing.
 */
export const COMPOSER_LIGHT_SCRIPT = String.raw`
(function () {
  var doc = document;
  function still() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function orbit(box, from) {
    if (box.nomiOrbit !== undefined) return box.nomiOrbit;
    box.nomiOrbit = null;
    var parts = box.querySelectorAll('.cp-orbit i');
    if (!parts.length || !parts[0].animate || still()) return null;
    var w = box.offsetWidth, h = box.offsetHeight;
    if (!w || !h) { box.nomiOrbit = undefined; return null; }
    var lap = Math.max(9000, 2 * (w + h) / 0.09);
    /* the edge starts at the top's left end and goes clockwise: the foot's middle is past the top and one side */
    var foot = (w + h + w / 2) / (2 * (w + h));
    /* three patches, in the line and again in the glow under it: where each starts, how fast, which way */
    var PATCH = [[0, 1, 1], [0.36, 0.62, -1], [0.71, 1.4, 1]];
    var anims = [], pace = [];
    for (var k = 0; k < parts.length; k++) {
      var p = PATCH[k % PATCH.length], ways = p[2] > 0 ? ['0%', '100%'] : ['100%', '0%'];
      var a = parts[k].animate([{ offsetDistance: ways[0] }, { offsetDistance: ways[1] }], { duration: lap, iterations: Infinity });
      /* it runs at no speed while it waits: the speed alone starts and stops it */
      a.playbackRate = 0;
      a.currentTime = (((from == null ? foot : from) + p[0]) % 1) * lap;
      anims.push(a); pace.push(p[1]);
    }
    box.setAttribute('data-orbit', '');
    var o = { rate: 0, want: 0, raf: 0 };
    o.step = function () {
      o.raf = 0;
      o.rate += (o.want - o.rate) * 0.05;
      if (o.want === 0 && o.rate < 0.01) o.rate = 0;
      anims.forEach(function (x, i) { x.playbackRate = o.rate * pace[i]; });
      if (!o.rate) return;
      o.raf = requestAnimationFrame(o.step);
    };
    o.go = function () { if (!o.raf) o.raf = requestAnimationFrame(o.step); };
    /* a box that changes size draws its edge again, the light kept where it is */
    o.redraw = function () {
      if (box.offsetWidth === w && box.offsetHeight === h) return;
      var at = (anims[0].currentTime % lap) / lap, want = o.want;
      if (o.raf) cancelAnimationFrame(o.raf);
      anims.forEach(function (x) { x.cancel(); });
      box.nomiOrbit = undefined;
      var n = orbit(box, at);
      if (n && want) { n.want = want; n.rate = o.rate; n.go(); }
    };
    box.nomiOrbit = o;
    return o;
  }
  function orbits() {
    doc.querySelectorAll('.cp-composer').forEach(function (b) { orbit(b); });
    function boxOf(e) { var t = e.target; return t && t.closest ? t.closest('.cp-composer') : null; }
    doc.addEventListener('focusin', function (e) { var b = boxOf(e), o = b && orbit(b); if (o) { o.want = 1; o.go(); } });
    doc.addEventListener('focusout', function (e) {
      var b = boxOf(e), o = b && orbit(b);
      if (o && !(e.relatedTarget && b.contains(e.relatedTarget))) { o.want = 0; o.go(); }
    });
    doc.addEventListener('input', function (e) { var b = boxOf(e), o = b && orbit(b); if (o && o.want) { o.rate = Math.min(o.rate + 0.5, 2.6); o.go(); } });
    window.addEventListener('resize', function () {
      doc.querySelectorAll('.cp-composer[data-orbit]').forEach(function (b) { if (b.nomiOrbit) b.nomiOrbit.redraw(); });
    });
  }
  orbits();
  /* asked for by the very click that entered a box drawn after the page: that box is in use already */
  var now = doc.activeElement && doc.activeElement.closest ? doc.activeElement.closest('.cp-composer') : null, lit = now && orbit(now);
  if (lit) { lit.want = 1; lit.go(); }
  /* a box the page draws a moment after it loads (the side panel) is lit once it is there */
  setTimeout(function () { doc.querySelectorAll('.cp-composer').forEach(function (b) { orbit(b); }); }, 1500);
})();
`;
