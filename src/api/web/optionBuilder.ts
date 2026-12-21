/** The textarea remains the submitted value, editable as a preview or for bulk paste.
 * No client script is required to edit an existing product. */
export const OPTION_BUILDER = `
for (const box of document.querySelectorAll('[data-options]')) {
  const form = box.closest('form');
  const preview = form.elements.namedItem('options');
  const name = box.querySelector('input');
  const choices = box.querySelector('[data-choices]');
  const first = choices.firstElementChild;
  const list = () => Array.from(choices.querySelectorAll('input'));
  const append = () => {
    const row = first.cloneNode(true);
    row.querySelector('input').value = '';
    choices.append(row);
    return row.querySelector('input');
  };
  function clear() {
    name.setCustomValidity('');
    first.querySelector('input').setCustomValidity('');
    name.value = '';
    first.querySelector('input').value = '';
    while (choices.children.length > 1) choices.lastElementChild.remove();
    append();
  }
  function apply(force) {
    const values = list().map(input => input.value.trim()).filter(Boolean);
    if (!force && !name.value.trim() && !values.length) return true;
    const bad = !name.value.trim() ? name : !values.length ? list()[0]
      : [name, ...list()].find(input => /[,，、;；:\\uFF1A]|\\s·\\s/.test(input.value));
    if (bad) {
      bad.setCustomValidity(!name.value.trim() || !values.length ? box.dataset.required : box.dataset.options);
      bad.reportValidity();
      return false;
    }
    preview.value = [preview.value.trim(), name.value.trim() + ': ' + values.join(', ')].filter(Boolean).join('\\n');
    preview.dispatchEvent(new Event('input', { bubbles: true }));
    clear();
    return true;
  }
  const resetErrors = () => [name, ...list()].forEach(input => input.setCustomValidity(''));
  box.addEventListener('input', resetErrors);
  preview.addEventListener('input', resetErrors);
  box.querySelector('[data-more]').onclick = () => append().focus();
  box.querySelector('[data-add]').onclick = () => { if (apply(true)) preview.focus(); };
  form.addEventListener('submit', event => { if (!apply(false)) event.preventDefault(); }, true);
  form.addEventListener('reset', clear);
  append();
  box.hidden = false;
}
`;
