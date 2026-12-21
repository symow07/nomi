import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { booksMay, type Viewer } from '../../core/conversation/people.js';
import type { Party, PartyKind, PartyListRow } from '../../db/booksParties.js';
import { countrySelect, languageSelect } from './customerAdd.js';
import { filterBar } from './filterBar.js';
import { stateBlock, stateNext } from './stateBlock.js';
import { esc, back } from './layout.js';
import { t } from './say.js';
import * as show from './values.js';
import { SAVE_KEY } from './settingsPage.js';

/**
 * Jury fix I2 (BOOKS-6, BOOKS-M4, IA-26; rule 142) — THE BOOKS' CUSTOMERS AND SUPPLIERS: one list each, a page per
 * record to change it, archive it or merge it into another, and a new customer started from a Sales customer.
 *
 * Jury fix I4 (BOOKS-16, DESIGN-3) — the form asks for the identifiers the BOOKS' country uses (Morocco the ICE, the
 * UK the VAT number and company number, the US the tax ID and whether the customer is tax-exempt) and keeps every
 * other country's behind "Customer abroad", with the customer's country.
 */
type Who = Viewer & { readonly kind?: 'team' | 'lead' | 'accountant' };
const mayPost = (v: Who) => booksMay({ id: v.id ?? '', name: '', ...v }, 'post');
const kindPath = (k: PartyKind): string => (k === 'customer' ? '/app/books/customers' : '/app/books/suppliers');
const k = (locale: Locale, key: string, vars?: Record<string, string>) => esc(t(locale, `booksParty.${key}` as MessageKey, vars));

export function renderPartyList(locale: Locale, viewer: Who, kind: PartyKind, rows: readonly PartyListRow[], o: { q: string; archived: boolean }): string {
  const base = kindPath(kind);
  const tab = (to: PartyKind) => `<a class="tab${kind === to ? ' on' : ''}"${kind === to ? ' aria-current="page"' : ''} href="${kindPath(to)}">${k(locale, to === 'customer' ? 'customers' : 'suppliers')}</a>`;
  const tabs = `<div class="tabs">${tab('customer')}${tab('supplier')}</div>`;
  const add = mayPost(viewer) && kind === 'customer' ? `<p><a class="btn send" data-list-add href="/app/books/customers/new">${k(locale, 'add')}</a></p>` : '';
  const filters = filterBar({ locale, action: base, cls: 'bp-filters', name: t(locale, 'booksParty.search'),
    search: { label: t(locale, 'booksParty.search'), control: `<input type="search" name="q" value="${esc(o.q)}">` },
    fields: [{ label: t(locale, 'booksParty.show'), control: `<select name="archived"><option value="">${k(locale, 'inUse')}</option><option value="1"${o.archived ? ' selected' : ''}>${k(locale, 'archived')}</option></select>` }],
    submit: t(locale, 'verb.apply'), clear: o.q || o.archived ? { href: base, label: t(locale, 'booksDocs.clear') } : null, active: o.archived ? 1 : 0 });
  const empty = rows.length === 0
    ? (o.q || o.archived ? stateBlock('nomatch', { heading: t(locale, 'booksParty.noneFound'), body: '', nextHtml: stateNext(base, t(locale, 'booksDocs.clear')) })
      : stateBlock('empty', { heading: t(locale, kind === 'customer' ? 'booksParty.noCustomers' : 'booksParty.noSuppliers'),
        body: t(locale, kind === 'customer' ? 'booksParty.noCustomersWhy' : 'booksParty.noSuppliersWhy'),
        nextHtml: kind === 'customer' && mayPost(viewer) ? stateNext('/app/books/customers/new', t(locale, 'booksParty.add')) : '' }))
    : `<ul class="rows bp-list">${rows.map((r) => `<li class="row"><a href="${base}/${esc(r.id)}"><bdi>${esc(r.name)}</bdi></a>
      <span class="muted"><bdi>${esc(r.email ?? r.code)}</bdi>${r.linked ? ` · ${k(locale, 'linked')}` : ''}</span>
      <span class="muted">${esc(t(locale, r.documents === 1 ? 'booksParty.documentsOne' : 'booksParty.documentsMany', { n: show.count(locale, r.documents) }))}</span></li>`).join('')}</ul>`;
  return `<section class="books-parties"><h1 class="page">${k(locale, 'title')}</h1><p class="lede">${k(locale, 'lede')}</p>${tabs}${add}${filters}${empty}</section>`;
}

export type PartyFormValues = Readonly<Record<string, string>>;

/** The identifiers the books' country asks for, by name in the form; the rest go behind "Customer abroad". */
const OWN_FIELDS: Readonly<Record<string, readonly string[]>> = {
  MA: ['ice', 'taxNumber'],
  GB: ['taxNumber', 'registry'],
  US: ['taxNumber'],
};
const ALL_FIELDS = ['ice', 'taxNumber', 'registry', 'siret', 'registro'] as const;
function idField(locale: Locale, name: string, country: string | null, v: (n: string) => string): string {
  const label = name === 'taxNumber' ? t(locale, country === 'GB' ? 'booksParty.vatNumber' : country === 'US' ? 'booksParty.taxId' : country === 'MA' ? 'booksParty.if' : 'booksParty.taxNumber')
    : name === 'ice' ? t(locale, 'books.party.ice') : name === 'registry' ? t(locale, country === 'GB' ? 'booksParty.companyNumber' : 'books.party.registry')
    : name === 'siret' ? t(locale, 'books.party.siret') : t(locale, 'books.party.registro');
  return `<label class="pq"><span>${esc(label)}</span><input name="${name}" value="${v(name)}" maxlength="${name === 'registro' ? 200 : 40}" dir="ltr" /></label>`;
}

/**
 * The fields of a customer (or supplier), new or changed. `books` is the books' country: its identifiers are asked by
 * name; the customer's own country and every other identifier are under "Customer abroad", open when any holds a value.
 */
export function partyFields(locale: Locale, books: string | null, kind: PartyKind, values: PartyFormValues, compact = false): string {
  const v = (n: string) => esc(values[n] ?? '');
  const own = OWN_FIELDS[books ?? ''] ?? ['taxNumber', 'registry'];
  const abroad = ALL_FIELDS.filter((f) => !own.includes(f));
  const country = values['country'] ?? '';
  const abroadOpen = (country !== '' && country !== books) || abroad.some((f) => (values[f] ?? '') !== '');
  return `<label class="pq"><span>${esc(t(locale, 'books.party.name'))}</span><input name="name" required maxlength="200" value="${v('name')}" /></label>
    ${compact ? `<details class="bd-optional"><summary>${esc(t(locale, 'booksInvoiceForm.optional'))}</summary>` : ''}
    <label class="pq"><span>${k(locale, 'email')}</span><input name="email" type="email" dir="ltr" maxlength="254" value="${v('email')}" /></label>
    <p class="caption muted">${k(locale, kind === 'customer' ? 'emailWhy' : 'emailWhySupplier')}</p>
    <label class="pq"><span>${esc(t(locale, 'books.party.address'))}</span><textarea name="address" maxlength="400" rows="3">${v('address')}</textarea></label>
    ${own.map((f) => idField(locale, f, books, v)).join('')}
    ${books === 'US' && kind === 'customer' ? `<label class="pq"><span><input type="checkbox" name="taxExempt" value="1"${values['taxExempt'] === '1' ? ' checked' : ''} /> ${esc(t(locale, 'booksTax.exempt'))}</span></label><p class="caption muted">${esc(t(locale, 'booksTax.exemptWhy'))}</p>` : ''}
    ${kind === 'customer' ? `<label class="pq"><span>${k(locale, 'language')}</span>${languageSelect(locale, values['language'] ?? '')}</label><p class="caption muted">${k(locale, 'languageWhy')}</p>` : ''}
    <details class="bd-optional bp-abroad"${abroadOpen ? ' open' : ''}><summary>${k(locale, 'abroad')}</summary>
      <label class="pq"><span>${k(locale, 'country')}</span>${countrySelect(locale, country)}</label>
      ${abroad.map((f) => idField(locale, f, null, v)).join('')}
      <p class="caption muted">${esc(t(locale, 'books.party.registryHelp'))}</p>
      <label class="pq"><span><input type="checkbox" name="registryConfirmed" value="1" /> ${esc(t(locale, 'books.party.registryConfirm'))}</span></label>
    </details>${compact ? '</details>' : ''}`;
}

/** A Sales customer offered as the start of a books customer. */
export type SalesCustomerChoice = { readonly id: string; readonly name: string; readonly email: string | null; readonly country: string | null };

export function renderNewParty(locale: Locale, books: string | null, values: PartyFormValues, problems: readonly string[], fromSales: { q: string; rows: readonly SalesCustomerChoice[] }, extraFields = ''): string {
  const pick = `<section class="bp-from-sales" aria-labelledby="bp-from-h"><h2 id="bp-from-h">${k(locale, 'fromSales')}</h2><p class="caption muted">${k(locale, 'fromSalesWhy')}</p>
    <form method="get" action="/app/books/customers/new" class="pform"><label class="pq"><span>${k(locale, 'search')}</span><input type="search" name="q" value="${esc(fromSales.q)}" /></label><button class="btn" type="submit">${k(locale, 'find')}</button></form>
    ${fromSales.rows.length === 0 ? `<p class="muted">${k(locale, fromSales.q ? 'noSales' : 'noSalesYet')}</p>` : `<ul class="rows">${fromSales.rows.map((c) => `<li class="row"><span><bdi>${esc(c.name)}</bdi>${c.email ? ` <span class="muted"><bdi>${esc(c.email)}</bdi></span>` : ''}</span>
      <form method="post" action="/app/books/parties/from-customer" class="pform"><input type="hidden" name="client" value="${esc(c.id)}" /><button class="btn" type="submit">${k(locale, 'use')}</button></form></li>`).join('')}</ul>`}</section>`;
  return `<section class="books-party-edit">${back('/app/books/customers', t(locale, 'booksParty.customers'))}<h1 class="page">${k(locale, 'add')}</h1>
    ${problems.map((p) => `<p class="perr" role="alert">${esc(p)}</p>`).join('')}
    ${pick}
    <section aria-labelledby="bp-type-h"><h2 id="bp-type-h">${k(locale, 'typeIn')}</h2>
    <form method="post" action="/app/books/parties" class="pform"><input type="hidden" name="return" value="customers" />
      ${partyFields(locale, books, 'customer', values)}${extraFields}
      <button class="btn send" type="submit">${esc(t(locale, 'verb.add'))}</button></form></section></section>`;
}

/** One customer or supplier: its details to change, where it is linked, archive or restore, and merge into another. */
export function renderParty(locale: Locale, viewer: Who, books: string | null, p: Party, values: PartyFormValues, problems: readonly string[],
  others: readonly { id: string; name: string; code: string }[], extraFields = ''): string {
  const kind: PartyKind = p.kind === 'customer' ? 'customer' : 'supplier';
  const owner = mayPost(viewer);
  const facts = `<dl class="bd-sum-facts"><div><dt>${k(locale, 'code')}</dt><dd><bdi>${esc(p.code)}</bdi></dd></div>
    ${p.clientId ? `<div><dt>${k(locale, 'salesRecord')}</dt><dd><a href="/app/customers/${esc(p.clientId)}"><bdi>${esc(p.clientName ?? p.name)}</bdi></a></dd></div>` : ''}
    ${!p.active ? `<div><dt>${k(locale, 'state')}</dt><dd><span class="pill muted">${k(locale, p.mergedInto ? 'mergedState' : 'archivedState')}</span></dd></div>` : ''}</dl>`;
  if (p.mergedInto) {
    return `<section class="books-party-edit">${back(kindPath(kind), t(locale, kind === 'customer' ? 'booksParty.customers' : 'booksParty.suppliers'))}<h1 class="page"><bdi>${esc(p.name)}</bdi></h1>${facts}
      <p>${k(locale, 'mergedInto')} <a href="${kindPath(kind)}/${esc(p.mergedInto)}">${k(locale, 'openMerged')}</a></p></section>`;
  }
  const edit = owner ? `<form method="post" action="/app/books/parties/${esc(p.id)}" class="pform">${partyFields(locale, books, kind, values)}${extraFields}
      <button class="btn send" type="submit">${esc(t(locale, SAVE_KEY))}</button></form>
      <p class="caption muted">${k(locale, 'issuedKeep')}</p>` : `<p class="muted">${esc(t(locale, 'books.home.accountant'))}</p>`;
  const archive = owner ? `<form method="post" action="/app/books/parties/${esc(p.id)}/${p.active ? 'archive' : 'restore'}" class="pform">
      <button class="btn ghost" type="submit"${p.active ? ` onclick="return confirm(this.dataset.confirm)" data-confirm="${k(locale, 'archiveAsk')}"` : ''}>${k(locale, p.active ? 'archive' : 'restore')}</button></form>` : '';
  const merge = owner && p.active && others.length > 0 ? `<details class="bd-optional bp-merge"><summary>${k(locale, 'merge')}</summary><p class="caption muted">${k(locale, 'mergeWhy')}</p>
      <form method="post" action="/app/books/parties/${esc(p.id)}/merge" class="pform"><label class="pq"><span>${k(locale, 'mergeInto')}</span><select name="into" required><option value=""></option>${
        others.map((o) => `<option value="${esc(o.id)}">${esc(o.name)} · ${esc(o.code)}</option>`).join('')}</select></label>
      <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${k(locale, 'mergeAsk')}">${k(locale, 'merge')}</button></form></details>` : '';
  return `<section class="books-party-edit">${back(kindPath(kind), t(locale, kind === 'customer' ? 'booksParty.customers' : 'booksParty.suppliers'))}<h1 class="page"><bdi>${esc(p.name)}</bdi></h1>${facts}
    ${problems.map((x) => `<p class="perr" role="alert">${esc(x)}</p>`).join('')}
    ${edit}
    ${owner ? `<section class="bd-actions"><h2>${k(locale, 'more')}</h2>${archive}${merge}</section>` : ''}
    ${kind === 'customer' ? `<p><a class="deeper" href="/app/books/invoices?q=${encodeURIComponent(p.name)}">${k(locale, 'invoices')}</a></p>` : ''}</section>`;
}

/** A party's values as the form names them. */
export const partyValues = (p: Party): Record<string, string> => ({
  name: p.name, email: p.email ?? '', country: p.country ?? '', language: p.language ?? '', address: p.address ?? '', ice: p.ice ?? '',
  taxNumber: p.taxNumber ?? '', registry: p.registry ?? '', siret: p.siret ?? '', registro: p.registro ?? '', taxExempt: p.taxExempt ? '1' : '',
});
