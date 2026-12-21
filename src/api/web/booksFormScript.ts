// Progressive enhancement. Invoice and customer forms keep their ordinary POST destinations.
export const BOOKS_FORM_SCRIPT = `
const invoice = document.getElementById('invoice-form');
if (invoice) {
  const editor = invoice.closest('.book-doc-editor');
  // Keep draft values in this tab only. Reload just the new accounting options after setup.
  const setup = editor.querySelector('[data-setup]');
  if (setup && editor.dataset.invoiceWorkspace) {
    const link = setup.querySelector('a');
    const note = setup.querySelector('[data-setup-note]');
    const check = setup.querySelector('[data-reload]');
    const problem = setup.querySelector('[role=alert]');
    link.target = '_blank';
    link.rel = 'noopener';
    note.textContent = note.dataset.enhanced;
    check.hidden = false;
    let started = false;
    link.addEventListener('click', () => { started = true; });
    async function refresh() {
      if (check.disabled || !setup.isConnected) return;
      check.disabled = true;
      problem.hidden = true;
      try {
        const res = await fetch(location.href, { cache:'no-store', redirect:'error' });
        if (!res.ok) throw Error();
        const next = new DOMParser().parseFromString(await res.text(),'text/html').querySelector('.book-doc-editor');
        if (!next || next.dataset.invoiceWorkspace !== editor.dataset.invoiceWorkspace || next.querySelector('[data-setup]')) throw Error();
        const refreshed = next.querySelector('#invoice-form');
        for (const select of invoice.querySelectorAll('select[name^=account],select[name^=tax]')) {
          const updated = refreshed.elements.namedItem(select.name);
          if (!updated) continue;
          const previous = select.value;
          select.replaceChildren(...updated.options);
          if (previous && Array.from(select.options).some(o => o.value === previous)) select.value = previous;
          if (select.name.startsWith('account') && select.value && !previous) select.closest('details').open = false;
        }
        setup.remove();
        window.removeEventListener('focus', resume);
        invoice.elements.namedItem('account0').dispatchEvent(new Event('change',{bubbles:true}));
      } catch { problem.hidden = false; }
      finally { check.disabled = false; }
    }
    function resume() { if (started) refresh(); }
    check.addEventListener('click', refresh);
    window.addEventListener('focus', resume);
  }
  const party = invoice.elements.namedItem('party');
  const details = editor.querySelector('#customer');
  const picker = editor.querySelector('[data-picker]');
  const sales = editor.querySelector('[data-sales]');
  const results = sales.querySelector('[data-results]');
  const error = editor.querySelector('[data-party-error]');
  const fallback = error.textContent;
  const manual = details.querySelector('form');
  let busy = false;
  let pending;
  const cancel = sales.querySelector('[data-cancel]');
  function closePicker() {
    sales.hidden = true;
    details.hidden = false;
    error.hidden = true;
    picker.focus();
  }
  cancel.onclick = () => {
    pending?.abort();
    pending = null;
    closePicker();
  };
  async function search(url) {
    if (busy) return;
    pending?.abort();
    const request = pending = new AbortController();
    error.hidden = true;
    try {
      const response = await fetch(url, {redirect:'error', signal:request.signal});
      const fragment = new DOMParser().parseFromString(await response.text(),'text/html').querySelector('.bp-from-sales');
      if (request.signal.aborted) return;
      if (!response.ok || !fragment) throw Error();
      results.replaceChildren(fragment);
      sales.hidden = false;
      details.hidden = true;
      fragment.querySelector('input[type=search]').focus();
    } catch {
      if (request.signal.aborted) return;
      error.textContent = fallback;
      error.hidden = false;
    } finally { if (pending === request) pending = null; }
  }
  picker.addEventListener('click', event => {
    event.preventDefault();
    search(picker.href);
  });
  editor.addEventListener('submit', async event => {
    if (event.target !== manual && !sales.contains(event.target)) return;
    event.preventDefault();
    const form = event.target;
    const body = new URLSearchParams(new FormData(form));
    if (busy) return;
    if (form.method === 'get') return search(form.action + '?' + body);
    pending?.abort();
    busy = cancel.disabled = true;
    error.hidden = true;
    try {
      const response = await fetch(form.action, {method:'POST', headers:{Accept:'application/json'}, body, redirect:'error'});
      const row = await response.json();
      if (!response.ok || !row.id) {
        error.textContent = row.error || fallback;
        error.hidden = false;
        if (form === manual) manual.querySelectorAll('details').forEach(d => d.open = true);
        return;
      }
      party.add(new Option(row.code + ' · ' + row.name, row.id));
      party.value = row.id;
      party.closest('label').hidden = false;
      invoice.querySelector('.bd-save button').disabled = false;
      if (form === manual) manual.reset();
      closePicker();
      details.open = false;
      party.focus();
      party.dispatchEvent(new Event('change',{bubbles:true}));
    } catch {
      error.textContent = fallback;
      error.hidden = false;
    } finally { busy = cancel.disabled = false; }
  });

  function suggest(select) {
    const option = select.selectedOptions[0];
    const i = select.name.slice(7);
    const currency = invoice.elements.namedItem('currency').value;
    const mismatch = option.dataset.currency !== currency;
    const price = option.dataset.price;
    function fill(key, value) {
      const field = invoice.elements.namedItem(key + i);
      if (!field.value.trim() || field.dataset.suggested === field.value) {
        field.value = value;
        field.dataset.suggested = field.value;
      }
      return field.value;
    }
    fill('label', select.value ? option.textContent.slice(0,200) : '');
    fill('quantity', select.value ? '1' : '');
    const shown = fill('price', !mismatch && price ? price : '');
    select.parentNode.querySelector('[data-price-note]').textContent =
      !select.value || shown ? '' : !price ? editor.dataset.missing : mismatch ? editor.dataset.mismatch : '';
  }
  invoice.addEventListener('input', event => {
    delete event.target.dataset.suggested;
    if (event.target.name.startsWith('price') && event.target.value.trim()) {
      const note = event.target.closest('.bd-edit-line')?.querySelector('[data-price-note]');
      if (note) note.textContent = '';
    }
  });
  invoice.addEventListener('change', event => {
    if (event.target.matches('.bd-line-product select')) suggest(event.target);
    if (event.target.name === 'currency') invoice.querySelectorAll('.bd-line-product select').forEach(suggest);
  });
}
const upload = document.querySelector('.bs-drop-form');
const camera = document.querySelector('.bs-camera');
if (upload && camera) {
  const save = upload.querySelector('button');
  save.textContent = save.getAttribute('aria-label');
  const preview = document.createElement('output');
  preview.dir = 'auto';
  camera.querySelector('button').remove();
  camera.after(preview, save);
  save.setAttribute('form', upload.id);
  for (const form of [upload,camera]) {
    form.addEventListener('change', event => {
      const file = event.target.files[0];
      if (!file) return;
      (form === upload ? camera : upload).reset();
      preview.textContent = file.name;
      save.setAttribute('form', form.id);
    });
  }
}
`;
