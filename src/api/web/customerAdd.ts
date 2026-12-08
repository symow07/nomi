import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { CustomerDetails, DetailsError } from '../../db/customerEdits.js';
import type { CustomerField, FieldValue } from '../../db/customerFields.js';
import { icon } from './icons.js';
import { esc, back } from './layout.js';
import { t } from './say.js';

/**
 * Jury fix G4 (IA-27, DESK-37) — one customer typed in, and a customer's own details changed on their page. The forms
 * are the product form's pattern (`pform`, a label over each field, one primary act).
 */

const INTL: Record<Locale, string> = { en: 'en', zh: 'zh-CN', ar: 'ar', es: 'es', fr: 'fr' };
/** Codes Intl names that are not countries or territories a customer lives in. */
const NOT_PLACES = new Set(['AA', 'AC', 'CP', 'DG', 'EA', 'EU', 'EZ', 'IC', 'QO', 'TA', 'UN', 'XA', 'XB', 'ZZ']);
let codes: string[] | null = null;
/** Every two-letter region code Intl can name, once per process. */
function regionCodes(): string[] {
  if (codes) return codes;
  const dn = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' });
  const out: string[] = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const c = String.fromCharCode(a, b);
    if (!NOT_PLACES.has(c) && !/^(Q[M-Z]|X[A-Z])$/.test(c) && dn.of(c) !== c) out.push(c);
  }
  return (codes = out);
}
const LANGS = ['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'sw', 'th', 'tr', 'uk', 'ur', 'vi', 'zh'];

export function countrySelect(locale: Locale, current: string): string {
  const dn = new Intl.DisplayNames([INTL[locale]], { type: 'region', fallback: 'code' });
  const order = new Intl.Collator(INTL[locale]).compare;
  const list = regionCodes().map((c) => [c, dn.of(c) ?? c] as const).sort((a, b) => order(a[1], b[1]));
  return `<select name="country"><option value="">${esc(t(locale, 'juryG.customer.noCountry'))}</option>${
    list.map(([c, n]) => `<option value="${c}"${c === current ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}
export function languageSelect(locale: Locale, current: string): string {
  const dn = new Intl.DisplayNames([INTL[locale]], { type: 'language', fallback: 'code' });
  const list = [...new Set([...LANGS, ...(current ? [current] : [])])].map((c) => [c, dn.of(c) ?? c] as const)
    .sort((a, b) => a[1].localeCompare(b[1], INTL[locale]));
  return `<select name="language"><option value="">${esc(t(locale, 'juryG.customer.noLanguage'))}</option>${
    list.map(([c, n]) => `<option value="${c}"${c === current ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}

const err = (locale: Locale, e: DetailsError | null, on: DetailsError | readonly DetailsError[]): string =>
  e && (Array.isArray(on) ? on.includes(e) : e === on)
    ? `<span class="field-error" role="alert">${esc(t(locale, `juryG.customer.error.${e}` as MessageKey))}</span>` : '';

/** The fields both forms share, filled with what was typed or stored. */
function fields(locale: Locale, d: CustomerDetails, e: DetailsError | null): string {
  const g = (k: string) => esc(t(locale, `juryG.${k}` as MessageKey));
  return `<label class="fld"><span>${g('customer.name')}</span><input name="name" maxlength="120" value="${esc(d.name)}" autocomplete="off">${err(locale, e, 'name')}</label>
    <label class="fld"><span>${g('customer.phone')}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" value="${esc(d.phone)}" autocomplete="off"><span class="muted">${g('customer.phoneHint')}</span>${err(locale, e, ['phone', 'contact'])}</label>
    <label class="fld"><span>${g('customer.email')}</span><input name="email" type="email" dir="ltr" value="${esc(d.email)}" autocomplete="off">${err(locale, e, 'email')}</label>
    <label class="fld"><span>${g('customers.country')}</span>${countrySelect(locale, d.country)}${err(locale, e, 'country')}</label>
    <label class="fld"><span>${g('customers.language')}</span>${languageSelect(locale, d.language)}</label>
    <label class="fld"><span>${g('customer.notes')}</span><textarea name="notes" rows="3" maxlength="1000">${esc(d.notes)}</textarea><span class="muted">${g('customer.notesHint')}</span></label>`;
}

export const EMPTY_DETAILS: CustomerDetails = { name: '', phone: '', email: '', country: '', language: '', notes: '' };

export function renderCustomerAdd(locale: Locale, d: CustomerDetails = EMPTY_DETAILS, e: DetailsError | null = null): string {
  return `<section class="customers-page ca-add"><div class="dhead">${back('/app/customers', t(locale, 'customers.back'))}</div>
    <h1 class="page">${esc(t(locale, 'juryG.customer.add.title'))}</h1>
    <form method="post" action="/app/customers/add" class="pform ca-form">${fields(locale, d, e)}
      <button class="btn send" type="submit">${esc(t(locale, 'juryG.customers.add'))}</button></form></section>`;
}

/** The customer's own details, changed by the owner: a page of its own, opened from their page. */
export type CustomFields = { readonly fields: readonly CustomerField[]; readonly values: Readonly<Record<string, string>>; readonly tooLong?: string | null };
export function renderCustomerDetails(locale: Locale, clientId: string, d: CustomerDetails, e: DetailsError | null = null,
  custom: CustomFields = { fields: [], values: {} }): string {
  const record = `/app/customers/${encodeURIComponent(clientId)}`;
  // Jury fix G4 part 2 (0261) — the business's own fields, each a line of text; "Your fields" names them.
  const own = custom.fields.map((f) => `<label class="fld"><span><bdi>${esc(f.name)}</bdi></span><input name="field.${esc(f.id)}" maxlength="500" value="${esc(custom.values[f.id] ?? '')}" autocomplete="off">${custom.tooLong === f.id
    ? `<span class="field-error" role="alert">${esc(t(locale, 'juryG.fields.error.long'))}</span>` : ''}</label>`).join('');
  const ownHtml = `<fieldset class="ca-own"><legend>${esc(t(locale, 'juryG.fields.title'))}</legend>${own || `<p class="muted">${esc(t(locale, 'juryG.fields.none'))}</p>`}<a class="deeper" href="/app/customers/fields">${esc(t(locale, 'juryG.fields.manage'))}</a></fieldset>`;
  return `<section class="customers-page ca-add"><div class="dhead">${back(record, t(locale, 'juryG.customer.backToRecord'))}</div>
    <h1 class="page">${esc(t(locale, 'juryG.customer.details'))}</h1>
    <form method="post" action="${esc(record)}/details" class="pform ca-form">${fields(locale, d, e)}${ownHtml}
      <button class="btn send" type="submit">${esc(t(locale, 'juryG.customer.details.save'))}</button></form></section>`;
}

/**
 * Jury fix G4 — "About them" beside the record's timeline: the person's own details, and for the owner the door to
 * change them. A detail they do not have is left out, not drawn as a dash.
 */
export function renderAbout(locale: Locale, clientId: string, d: CustomerDetails, owner: boolean, own: readonly FieldValue[] = []): string {
  const INTL_TAG = INTL[locale];
  const region = d.country ? new Intl.DisplayNames([INTL_TAG], { type: 'region', fallback: 'code' }).of(d.country) ?? d.country : '';
  const tongue = d.language ? new Intl.DisplayNames([INTL_TAG], { type: 'language', fallback: 'code' }).of(d.language) ?? d.language : '';
  const row = (key: string, value: string, ltr = false) => value
    ? `<div><dt>${esc(t(locale, `juryG.customer.${key}` as MessageKey))}</dt><dd>${ltr ? `<bdi dir="ltr">${esc(value)}</bdi>` : esc(value)}</dd></div>` : '';
  const rows = [row('about.phone', d.phone, true), row('email', d.email, true), row('about.country', region), row('about.language', tongue),
    ...own.map((v) => `<div><dt><bdi>${esc(v.name)}</bdi></dt><dd><bdi>${esc(v.value)}</bdi></dd></div>`)].join('');
  return `<section class="ca-about" id="about" aria-labelledby="ca-about-h"><h2 id="ca-about-h">${esc(t(locale, 'juryG.customer.about'))}</h2>
    ${rows ? `<dl class="ca-about-rows">${rows}</dl>` : ''}${d.notes ? `<p class="ca-note"><span class="muted">${esc(t(locale, 'juryG.customer.about.notes'))}</span> ${esc(d.notes)}</p>` : ''}
    ${owner ? `<a class="deeper" href="/app/customers/${esc(encodeURIComponent(clientId))}/details">${esc(t(locale, 'juryG.customer.edit'))}</a>` : ''}</section>`;
}

/** Jury fix G4 part 2 (0261) — the business's own fields: named here, each taken off with a question first. */
export function renderCustomerFields(locale: Locale, fields: readonly CustomerField[], error: 'name' | 'exists' | 'limit' | null = null, typed = ''): string {
  const g = (k: string, p?: Record<string, string>) => t(locale, `juryG.fields.${k}` as MessageKey, p);
  const list = fields.length ? `<ul class="ca-fields">${fields.map((f) => `<li><bdi>${esc(f.name)}</bdi><form method="post" action="/app/customers/fields/${esc(encodeURIComponent(f.id))}/remove"><button class="ca-saved-x" type="submit" aria-label="${esc(g('remove', { name: f.name }))}" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(g('removeConfirm', { name: f.name }))}">${icon('close', 'xi')}</button></form></li>`).join('')}</ul>`
    : `<p class="muted">${esc(g('none'))}</p>`;
  return `<section class="customers-page ca-add"><div class="dhead">${back('/app/customers', t(locale, 'customers.back'))}</div>
    <h1 class="page">${esc(g('title'))}</h1><p class="muted ca-form">${esc(g('intro'))}</p>${list}
    <form method="post" action="/app/customers/fields" class="pform ca-form"><label class="fld"><span>${esc(g('name'))}</span><input name="name" maxlength="60" value="${esc(typed)}" autocomplete="off" required>${error
      ? `<span class="field-error" role="alert">${esc(g(`error.${error}`))}</span>` : ''}</label>
      <button class="btn send" type="submit">${esc(g('add'))}</button></form></section>`;
}
