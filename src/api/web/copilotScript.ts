/** Progressive panel enhancement; the conversation and its forms are never replaced. */
export const COPILOT_SCRIPT = String.raw`
(function () {
  var doc = document;
  var root = doc.querySelector('[data-conversation]');
  if (!root || !window.fetch) return;
  var tools = root.querySelector('[data-conversation-tools]');
  if (!tools) return;
  var cid = root.getAttribute('data-conversation');
  var slot = tools.querySelector('[data-copilot-slot]');
  var status = tools.querySelector('[data-tool-status]');
  var recovery = tools.querySelector('[data-tool-recovery]'), retryRequest = null;
  var opener = null, viewScroll = null, readingScroll = [], loaded = false, pending = 0, useGeneration = 0, using = false;
  /* A phone scrolls the page's region: keep its place too. */
  var region = doc.querySelector('.content');
  var home = location.pathname + location.search + location.hash;
  function say(key) {
    status.textContent = key ? status.getAttribute('data-' + key) || '' : '';
    if (recovery) recovery.hidden = key !== 'failed';
  }
  function invalidateUse() {
    ++useGeneration;
    /* A newer request owns the status. */
    if (using && !slot.hasAttribute('aria-busy')) say('');
  }
  function composer() {
    return root.querySelector('textarea[data-keep="' + cid + ':edit"]') || root.querySelector('textarea[data-keep="' + cid + ':reply"]');
  }
  function draftOf(box) {
    var f = box && box.form, d = f && f.querySelector('input[name="draftId"]');
    return d ? d.value : '';
  }
  function shut(v) { try { var k = 'nomi-panel-shut', t = sessionStorage; return v == null ? t.getItem(k) : v ? t.setItem(k, '1') : t.removeItem(k); } catch (_) {} }
  function focus(el) { if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } } }
  function expose() {
    slot.querySelectorAll('[data-use-reply]').forEach(function (button) { button.hidden = false; });
  }
  function setTab(which) {
    if (root.getAttribute('data-tool-open') !== which) invalidateUse();
    root.setAttribute('data-tool-open', which);
    tools.querySelectorAll('[data-tool-content]').forEach(function (el) { el.hidden = el.getAttribute('data-tool-content') !== which; });
    tools.querySelectorAll('[data-tool-tab]').forEach(function (el) {
      if (el.getAttribute('data-tool-tab') === which) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    root.querySelectorAll('[data-open-tool]').forEach(function (el) { el.setAttribute('aria-expanded', String(el.getAttribute('data-open-tool') === which)); });
  }
  function restorePlace(restore) {
    /* Settle layout before the saved scroll. */
    if (viewScroll) root.getBoundingClientRect();
    if (viewScroll && window.scrollTo) window.scrollTo(viewScroll[0], viewScroll[1]);
    if (viewScroll && region) region.scrollTop = viewScroll[2];
    readingScroll.forEach(function (saved) { saved[0].scrollTop = saved[1]; saved[0].scrollLeft = saved[2]; });
    if (restore !== false) focus(opener || root.querySelector('[data-open-tool="ask"]'));
  }
  function close(restore) {
    if (root.hasAttribute('data-tool-open')) shut(1);
    invalidateUse();
    root.removeAttribute('data-tool-open');
    root.style.removeProperty('--conversation-acts-height');
    root.querySelectorAll('[data-open-tool]').forEach(function (el) { el.setAttribute('aria-expanded', 'false'); });
    restorePlace(restore);
  }
  function open(which, link, remember) {
    var already = root.hasAttribute('data-tool-open'), draftTop = null;
    if ((!already || !opener) && remember !== false) {
      /* Opened on arrival, it has no place to keep: closing it later must not take the reader back to the top. */
      opener = link;
      viewScroll = remember === 'quiet' ? null : [window.scrollX, window.scrollY, region ? region.scrollTop : 0];
      readingScroll = remember === 'quiet' ? [] : Array.from(root.querySelectorAll('.conv-thread, .conv-acts, .listpane')).map(function (el) { return [el, el.scrollTop, el.scrollLeft]; });
      home = location.pathname + location.search + location.hash;
      /* F13: the decision keeps its height while its width changes; the draft stays put. */
      var acts = root.querySelector('.conv-acts');
      if (acts && window.matchMedia && window.matchMedia('(min-width:1300px)').matches) {
        root.style.setProperty('--conversation-acts-height', acts.getBoundingClientRect().height + 'px');
        var box = composer();
        if (box) draftTop = box.getBoundingClientRect().top;
      }
    }
    setTab(which);
    /* Keep the draft's edge (a label may wrap). */
    if (draftTop !== null && acts && box) acts.scrollTop += box.getBoundingClientRect().top - draftTop;
    if (window.matchMedia && window.matchMedia('(max-width:1099px)').matches && window.scrollTo) { window.scrollTo(0, 0); if (region) region.scrollTop = 0; }
    if (remember !== false && remember !== 'quiet') {
      try { history[already ? 'replaceState' : 'pushState']({ nomiTool: which }, '', '#nomi-' + which); } catch (_) {}
    }
    if (remember !== false) shut(0);
    if (which === 'ask' && !loaded) loadPanel(tools.getAttribute('data-copilot-url'), null, remember === 'quiet');
    else if (remember !== 'quiet') focus(tools.querySelector(which === 'ask' ? '#copilot-title' : '[data-close-tool]'));
  }
  function loadPanel(url, body, quiet) {
    retryRequest = [url, body];
    invalidateUse();
    var turn = ++pending;
    say(body ? 'busy' : 'loading');
    slot.setAttribute('aria-busy', 'true');
    var target = new URL(url, location.href);
    target.searchParams.set('fragment', '1');
    return fetch(target.pathname + target.search, {
      method: body ? 'POST' : 'GET', credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'text/html' } : { 'Accept': 'text/html' },
      ...(body ? { body: body.toString() } : {})
    }).then(function (r) {
      if (!r.ok) throw new Error('unavailable');
      return r.text();
    }).then(function (html) {
      if (turn !== pending) return;
      var page = new DOMParser().parseFromString(html, 'text/html');
      var panel = page.querySelector('[data-copilot-panel]');
      if (!panel || panel.getAttribute('data-conversation-id') !== cid) throw new Error('unavailable');
      slot.replaceChildren(doc.importNode(panel, true));
      loaded = true; expose(); say('');
      if (!quiet && root.getAttribute('data-tool-open') === 'ask') focus(slot.querySelector('#copilot-title'));
    }).catch(function () { if (turn === pending) say('failed'); })
      .finally(function () { if (turn === pending) slot.removeAttribute('aria-busy'); });
  }
  /* Into the box NOW, after anything typed meanwhile; the person sends it with the box's own button. */
  function put(box, text) {
    box.value = box.value + (box.value && !box.value.endsWith('\n\n') ? '\n\n' : '') + text;
    box.setSelectionRange(box.value.length, box.value.length);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    close(false); try { history.replaceState(null, '', home); } catch (_) {}
    focus(box); say('used');
  }
  function bodyOf(form, submitter) {
    var data = new URLSearchParams(new FormData(form));
    if (submitter && submitter.name) data.set(submitter.name, submitter.value);
    return data;
  }
  doc.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-open-tool], [data-tool-tab], [data-close-tool], [data-retry-tool]') : null;
    if (!a || !root.contains(a) || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    root.setAttribute('data-tool-moves', '');
    if (a.hasAttribute('data-retry-tool')) {
      if (retryRequest) loadPanel(retryRequest[0], retryRequest[1]);
      return;
    }
    if (a.hasAttribute('data-close-tool')) {
      close(); try { history.replaceState(null, '', home); } catch (_) {} return;
    }
    open(a.getAttribute('data-open-tool') || a.getAttribute('data-tool-tab'), a);
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || !root.hasAttribute('data-tool-open') || doc.querySelector('dialog[open]')) return;
    /* Escape in the reply box is the reply's: only the pane, or nothing in particular, closes the pane. */
    var at = doc.activeElement;
    if (at && at.closest && at.closest('textarea, input, select, [contenteditable]') && !tools.contains(at)) return;
    e.preventDefault(); root.setAttribute('data-tool-moves', ''); close(); try { history.replaceState(null, '', home); } catch (_) {}
  });
  window.addEventListener('popstate', function (e) {
    if (e.state && e.state.nomiTool === 'ask') open('ask', null, false);
    else {
      close(false);
      /* B2-V02: restore after the browser's own #latest reset, next turn. */
      setTimeout(function () { if (!root.hasAttribute('data-tool-open')) restorePlace(); }, 0);
    }
  });
  doc.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !tools.contains(form) || e.defaultPrevented) return;
    if (form.hasAttribute('data-copilot-ask')) {
      e.preventDefault(); loadPanel(form.action, bodyOf(form, e.submitter)); return;
    }
    if (form.hasAttribute('data-copilot-insert')) {
      e.preventDefault();
      var into = composer();
      if (into) put(into, form.elements.text.value); else say('no-composer');
      return;
    }
    if (!form.hasAttribute('data-copilot-use')) return;
    e.preventDefault();
    if (using) return;
    var box = composer(), draft = draftOf(box), useTurn = useGeneration;
    if (!box) { say('no-composer'); return; }
    using = true; say('busy');
    fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, body: bodyOf(form).toString() })
      .then(function (r) { return r.json(); })
      .then(function (answer) {
        if (useTurn !== useGeneration || !form.isConnected || !tools.contains(form)) return;
        if (!answer.ok) { say(answer.reason === 'stale' ? 'stale' : 'failed'); return; }
        if (!box.isConnected || composer() !== box || draftOf(box) !== draft || (draft ? answer.draftId !== draft : answer.draftId !== null || answer.assignedTo !== box.getAttribute('data-copilot-holder')) || typeof answer.text !== 'string' || !answer.text.trim()) { say('stale'); return; }
        put(box, answer.text);
      }).catch(function () { if (useTurn === useGeneration && form.isConnected && tools.contains(form)) say('failed'); })
      .finally(function () { using = false; });
  });
  expose();
  if (location.hash === '#nomi-ask') {
    home = location.pathname + location.search + '#latest';
    opener = root.querySelector('[data-open-tool="ask"]');
    open('ask', opener, false);
  } else {
    /* Wide screen: Copilot is open from the start unless closed in this tab (2026-11-29). */
    if (!shut() && window.matchMedia && window.matchMedia('(min-width:1300px)').matches) open('ask', null, 'quiet');
  }
})();
`;
