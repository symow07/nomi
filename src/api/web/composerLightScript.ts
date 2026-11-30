/**
 * THE COPILOT BOX'S EDGE LIGHT (the owner, 2026-11-30: "it keeps highlighting and turning around like it's alive …
 * and when you stop, it stops smoothly at the exact place it is at"). A file of its own, asked for by the one script
 * only on a page that draws the box (layout.ts, COMPOSER_LIGHT_JS; `data-light-src` on the box's light).
 *
 * The light travels round the box's edge at one even pace while the box is used, quickens for a moment with each
 * key, eases to a stop where it is when the box is left, and starts again from there. Before anything it rests at
 * the foot. The line is drawn on the edge itself (one closed path, so no corner or seam breaks it). For a reader who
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
    var halo = box.querySelector('.cp-orbit i'), trail = box.querySelectorAll('.cp-trail rect');
    if (!halo || !trail.length || !halo.animate || still()) return null;
    var w = box.offsetWidth, h = box.offsetHeight, edge = 0;
    try { edge = trail[0].getTotalLength(); } catch (e) { edge = 0; }
    if (!w || !h || !edge) { box.nomiOrbit = undefined; return null; }
    var lap = Math.max(5000, edge / 0.17);
    /* the edge starts at the top's left end and goes clockwise: the foot's middle is past the top and one side */
    var foot = (w + h + w / 2) / (2 * (w + h));
    var anims = [halo.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], { duration: lap, iterations: Infinity })];
    /* each layer is one dash as long as its share of the tail, and a gap that closes the lap exactly, so it repeats
       seamlessly round the closed edge; every layer's dash ends at the head */
    for (var k = 0; k < trail.length; k++) {
      var len = Math.min(Number(trail[k].getAttribute('data-trail')) || 60, edge / 3);
      trail[k].setAttribute('stroke-dasharray', len + ' ' + (edge - len));
      anims.push(trail[k].animate([{ strokeDashoffset: String(len) }, { strokeDashoffset: String(len - edge) }], { duration: lap, iterations: Infinity }));
    }
    /* it runs at no speed while it waits: the speed alone starts and stops it */
    anims.forEach(function (x) { x.playbackRate = 0; x.currentTime = (from == null ? foot : from) * lap; });
    box.setAttribute('data-orbit', '');
    var o = { rate: 0, want: 0, raf: 0 };
    o.step = function () {
      o.raf = 0;
      o.rate += (o.want - o.rate) * 0.05;
      if (o.want === 0 && o.rate < 0.01) o.rate = 0;
      anims.forEach(function (x) { x.playbackRate = o.rate; });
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
    doc.querySelectorAll('.cp-composer').forEach(orbit);
    function boxOf(e) { var t = e.target; return t && t.closest ? t.closest('.cp-composer') : null; }
    doc.addEventListener('focusin', function (e) { var b = boxOf(e), o = b && orbit(b); if (o) { o.want = 1; o.go(); } });
    doc.addEventListener('focusout', function (e) {
      var b = boxOf(e), o = b && orbit(b);
      if (o && !(e.relatedTarget && b.contains(e.relatedTarget))) { o.want = 0; o.go(); }
    });
    doc.addEventListener('input', function (e) { var b = boxOf(e), o = b && orbit(b); if (o && o.want) { o.rate = Math.min(o.rate + 0.8, 3); o.go(); } });
    window.addEventListener('resize', function () {
      doc.querySelectorAll('.cp-composer[data-orbit]').forEach(function (b) { if (b.nomiOrbit) b.nomiOrbit.redraw(); });
    });
  }
  orbits();
})();
`;
