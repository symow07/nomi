/**
 * THE TYPING BOX'S TOOLS, as the browser receives them (composer.ts draws the row; 0247).
 *
 * A file of its own, asked for by the one script on a page that names it (layout.ts, COMPOSER_JS): the emoji that
 * lands where the caret is, the chosen file's name, the recording of a voice message, the browser's own dictation in
 * Copilot's box. Every listener is on the document, so a box that arrives
 * later (Copilot's pane beside a conversation) works like one that was there from the start.
 *
 * What it tells the stylesheet, on the root: `tk-on` (the script is here), `tk-records` (this browser records),
 * `tk-listens` (this browser takes dictation). A tool whose class is missing is not drawn.
 *
 * Nothing here sends by itself: a file and a recording each leave on the reader's own press of Send, as a
 * plain form the server answers like any other.
 */
export const COMPOSER_SCRIPT = String.raw`
var d = document, root = d.documentElement;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
root.classList.add('tk-on');
/* The desk keeps the reply area's height while Copilot is open, and may have measured it before this script folded the menu. */
(function () {
  var ws = d.querySelector('.conversation-workspace'), acts = ws && ws.querySelector('.conv-acts');
  if (!acts || !ws.style.getPropertyValue('--conversation-acts-height')) return;
  ws.style.removeProperty('--conversation-acts-height');
  ws.style.setProperty('--conversation-acts-height', acts.getBoundingClientRect().height + 'px');
})();
if (SR) root.classList.add('tk-listens');
if (window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.DataTransfer) root.classList.add('tk-records');

function formOf(el) { return el.closest('form'); }
function boxOf(el) { var f = formOf(el); return f ? f.querySelector('textarea') : null; }
function typed(t) { t.dispatchEvent(new Event('input', { bubbles: true })); }
function limit(t) { return t.maxLength > 0 ? t.maxLength : Infinity; }
function say(el, words) {
  var f = formOf(el), n = f && f.querySelector('[data-tk-note]');
  if (n) { n.textContent = words || ''; n.hidden = !words; }
}
function insert(t, s) {
  if (!t || t.disabled) return;
  var a = t.selectionStart == null ? t.value.length : t.selectionStart;
  var b = t.selectionEnd == null ? a : t.selectionEnd;
  if (t.value.length - (b - a) + s.length > limit(t)) return;
  t.value = t.value.slice(0, a) + s + t.value.slice(b);
  t.selectionStart = t.selectionEnd = a + s.length;
  typed(t);
}
function shut(except) {
  d.querySelectorAll('.tk-panel.is-open').forEach(function (panel) {
    if (panel === except) return;
    panel.classList.remove('is-open');
    try { if (panel.hidePopover) panel.hidePopover(); } catch (e) {}
    var b = panel.parentElement.querySelector('[data-tk-open]');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
}
function openPanel(btn) {
  var pop = btn.parentElement, panel = pop.querySelector('.tk-panel');
  if (panel.classList.contains('is-open')) return shut(null);
  shut(null);
  panel.classList.add('is-open');
  try { if (panel.showPopover) panel.showPopover(); } catch (e) {}
  btn.setAttribute('aria-expanded', 'true');
  place(pop);
}
// The panel stands over the page (fixed), above its own mark: a scrolling column would cut it off otherwise.
function place(pop) {
  var panel = pop.querySelector('.tk-panel'), at = pop.querySelector('[data-tk-open]').getBoundingClientRect();
  if (!panel) return;
  var wide = panel.offsetWidth, room = root.clientWidth - wide - 8;
  var end = pop.classList.contains('reply-more') !== (root.dir === 'rtl');
  var left = Math.max(8, Math.min(room, end ? at.right - wide : at.left));
  panel.style.insetInlineStart = (root.dir === 'rtl' ? root.clientWidth - left - wide : left) + 'px';
  panel.style.insetBlockEnd = (window.innerHeight - at.top + 8) + 'px';
}
function clock(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function size(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

/* The voice message: one recording at a time. */
var rec = null;
var LONGEST = 5 * 60 * 1000;
function partsOf(btn) {
  var f = formOf(btn), tray = f.querySelector('[data-tk-rec]');
  return { tray: tray, state: tray.querySelector('[data-tk-state]'), time: tray.querySelector('[data-tk-time]'), audio: tray.querySelector('[data-tk-audio]'),
    stop: tray.querySelector('[data-tk-stop]'), send: tray.querySelector('[data-tk-send]') };
}
function endRecording() {
  if (!rec) return;
  clearInterval(rec.tick);
  try { if (rec.mr.state !== 'inactive') { rec.mr.onstop = null; rec.mr.stop(); } } catch (e) {}
  rec.stream.getTracks().forEach(function (t) { t.stop(); });
  if (rec.url) URL.revokeObjectURL(rec.url);
  var p = rec.parts;
  p.audio.removeAttribute('src'); p.audio.hidden = true; p.tray.hidden = true; p.tray.classList.remove('is-live');
  rec.btn.disabled = false;
  rec = null;
}
function startRecording(btn) {
  if (rec) return;
  say(btn, '');
  var type = (btn.getAttribute('data-types') || '').split('|').filter(function (t) { return t && MediaRecorder.isTypeSupported(t); })[0];
  if (!type) return say(btn, btn.getAttribute('data-cannot'));
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
    var mr = new MediaRecorder(stream, { mimeType: type }), chunks = [], p = partsOf(btn), t0 = Date.now();
    rec = { mr: mr, stream: stream, btn: btn, parts: p, blob: null, url: null, tick: 0 };
    mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = function () {
      if (!rec) return;
      clearInterval(rec.tick);
      stream.getTracks().forEach(function (t) { t.stop(); });
      rec.blob = new Blob(chunks, { type: type.split(';')[0] });
      rec.url = URL.createObjectURL(rec.blob);
      p.audio.src = rec.url; p.audio.hidden = false;
      p.state.textContent = p.state.getAttribute('data-ready');
      p.tray.classList.remove('is-live'); p.stop.hidden = true; p.send.hidden = false; p.send.focus();
    };
    p.state.textContent = p.state.getAttribute('data-recording');
    p.time.textContent = '0:00'; p.stop.hidden = false; p.send.hidden = true;
    p.tray.hidden = false; p.tray.classList.add('is-live'); btn.disabled = true;
    rec.tick = setInterval(function () {
      var gone = Date.now() - t0;
      p.time.textContent = clock(gone);
      if (gone >= LONGEST && mr.state === 'recording') mr.stop();
    }, 250);
    mr.start();
    p.stop.focus();
  }, function () { say(btn, btn.getAttribute('data-blocked')); });
}
function sendRecording() {
  var f = d.getElementById('tk-voice'), input = f && f.querySelector('input[type=file]');
  if (!rec || !rec.blob || !input) return;
  var ext = rec.blob.type.indexOf('ogg') > 0 ? 'ogg' : rec.blob.type.indexOf('webm') > 0 ? 'webm' : 'm4a';
  var dt = new DataTransfer();
  dt.items.add(new File([rec.blob], 'voice-message.' + ext, { type: rec.blob.type }));
  input.files = dt.files;
  rec.parts.send.disabled = true;
  f.submit();
}

/* Dictation in Copilot's box: the browser's own, into the box, never asked by itself. */
var heard = null;
function stopDictation() { if (heard) { try { heard.sr.stop(); } catch (e) {} } }
function dictate(btn) {
  if (heard) return stopDictation();
  var t = boxOf(btn);
  if (!t || t.disabled) return;
  say(btn, '');
  var sr = new SR(), base = t.value ? t.value.replace(/\s+$/, '') + ' ' : '', done = '';
  var label = btn.querySelector('[data-tk-said]');
  sr.lang = root.lang || 'en'; sr.interimResults = true; sr.continuous = true;
  sr.onresult = function (e) {
    var now = '';
    for (var i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) done += e.results[i][0].transcript; else now += e.results[i][0].transcript;
    }
    t.value = (base + done + now).slice(0, limit(t));
    typed(t);
  };
  // Some browsers have the interface and no service behind it: say so, or the mark seems to do nothing.
  sr.onerror = function (e) {
    if (e.error === 'not-allowed') say(btn, btn.getAttribute('data-blocked'));
    else if (e.error !== 'no-speech' && e.error !== 'aborted') say(btn, btn.getAttribute('data-unavailable'));
  };
  sr.onend = function () {
    heard = null;
    btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('is-on');
    if (label) label.textContent = btn.getAttribute('data-off');
    btn.title = btn.getAttribute('data-off');
  };
  heard = { sr: sr };
  btn.setAttribute('aria-pressed', 'true'); btn.classList.add('is-on');
  if (label) label.textContent = btn.getAttribute('data-on');
  btn.title = btn.getAttribute('data-on');
  try { sr.start(); } catch (e) { sr.onend(); }
}

/* A notice pops over the thread and leaves: after a few seconds, or at once on its X. A standing one shows once a session. */
function seen(key) { try { return sessionStorage.getItem('toast:' + key) === '1'; } catch (e) { return false; } }
function leave(n) {
  if (!n.isConnected) return;
  var key = n.getAttribute('data-toast-once');
  if (key) { try { sessionStorage.setItem('toast:' + key, '1'); } catch (e) {} }
  n.remove();
}
function toasts() {
  d.querySelectorAll('[data-toast]:not([data-toast-set])').forEach(function (n) {
    n.setAttribute('data-toast-set', '');
    var key = n.getAttribute('data-toast-once');
    if (key && seen(key)) return n.remove();
    var wait = n.querySelector('[role=alert], .refused') ? 10000 : 5000, timer = 0;
    var go = function () { timer = setTimeout(function () { leave(n); }, wait); };
    var hold = function () { clearTimeout(timer); };
    n.addEventListener('pointerenter', hold); n.addEventListener('focusin', hold);
    n.addEventListener('pointerleave', go); n.addEventListener('focusout', go);
    go();
  });
}
toasts();
// The page can be drawn again in place (liveScript): a notice that arrives then is treated the same.
if (window.MutationObserver) new MutationObserver(toasts).observe(d.body, { childList: true, subtree: true });

d.addEventListener('click', function (e) {
  var el = e.target instanceof Element ? e.target : null;
  if (!el) return;
  var x = el.closest('[data-toast-x]');
  if (x) { leave(x.closest('[data-toast]')); return; }
  var hit = function (sel) { return el.closest(sel); };
  var b;
  if ((b = hit('[data-tk-e]'))) { insert(boxOf(b), b.textContent); return; }
  if ((b = hit('[data-tk-clear]'))) { var file = d.getElementById('tk-file'); if (file) { file.value = ''; file.dispatchEvent(new Event('change', { bubbles: true })); } return; }
  if ((b = hit('[data-tk-voice]'))) { shut(null); startRecording(b); return; }
  if (hit('[data-tk-stop]')) { if (rec && rec.mr.state === 'recording') rec.mr.stop(); return; }
  if (hit('[data-tk-send]')) { sendRecording(); return; }
  if (hit('[data-tk-discard]')) { endRecording(); return; }
  if ((b = hit('[data-tk-dictate]'))) { shut(null); dictate(b); return; }
  if ((b = hit('[data-tk-open]'))) { openPanel(b); return; }
  if (!hit('.tk-panel')) shut(null);
});
// Escape puts the open rows away, and only them: heard first (capture), so the pane they stand in stays.
d.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { var open = d.querySelector('.tk-panel.is-open'); if (open) { shut(null); open.parentElement.querySelector('[data-tk-open]').focus(); e.stopImmediatePropagation(); e.preventDefault(); } return; }
}, true);
d.addEventListener('change', function (e) {
  var file = e.target;
  if (!(file instanceof Element) || file.id !== 'tk-file') return;
  var name = d.querySelector('[data-tk-name]'), f = file.files && file.files[0];
  if (name && f) name.textContent = f.name + ' · ' + size(f.size);
});
// A send, or leaving the page, ends what the microphone was doing.
d.addEventListener('submit', function () { stopDictation(); }, true);
window.addEventListener('resize', function () { shut(null); });
d.addEventListener('scroll', function (e) { if (!(e.target instanceof Element) || !e.target.closest('.tk-panel')) shut(null); }, true);
window.addEventListener('pagehide', function () { stopDictation(); endRecording(); });
`;
