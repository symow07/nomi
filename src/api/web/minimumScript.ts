export const MINIMUM_SCRIPT = `
  // Preview only. The server validates the money text and computes the binding rate.
  document.querySelectorAll('input[data-list-price]').forEach(function (input) {
    var out = input.form.querySelector('[data-preview-rate]');
    if (!out || typeof BigInt !== 'function') return;
    function units(raw, typed = false) {
      var m = /^(\\d+)(?:[.,](\\d{1,4}))?$/.exec(raw.trim());
      if (!m || (typed && m[2] && m[2].length === 3 && /^[1-9]\\d{0,2}$/.test(m[1]))) return null;
      return BigInt(m[1] + (m[2] || '').padEnd(4, '0'));
    }
    function preview() {
      var list = units(input.dataset.listPrice), value = units(input.value, true);
      if (!list || !value || value > list) { out.textContent = '—'; return; }
      var pct = value === units(input.dataset.current) ? Number(input.dataset.rate)
        : Number(((list - value) * BigInt(10000) + list / BigInt(2)) / list) / 100;
      out.textContent = new Intl.NumberFormat(document.documentElement.lang || undefined, {style:'percent',maximumFractionDigits:2}).format(pct / 100);
    }
    input.addEventListener('input', preview);
  });

`;
