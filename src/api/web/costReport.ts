import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { formatList } from '../../core/owner/i18n/format.js';
import { type CostReport } from '../../core/owner/costReport.js';
import { t } from './say.js';
import { esc, back, deeper } from './layout.js';
import { pageHead } from './settingsPage.js';
import { CHANNELS_HOME } from './channels.js';
import * as show from './values.js';

/**
 * Jury fix B11 (0262) — "What customers cost": the operator's page. Every workspace's paid calls of one UTC month,
 * by kind of call and engine, and what they come to for each customer answered. Reached only by the owner of the
 * installation's own workspace, from the technical details on Channels.
 */
export const COSTS_PAGE = '/app/settings/channels/costs';

const shiftMonth = (ym: string, by: number): string => {
  const [y, m] = ym.split('-').map((x) => Number.parseInt(x, 10)) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/** The door, inside the technical details. */
export const costsDoor = (locale: Locale): string =>
  `<p>${deeper(COSTS_PAGE, t(locale, 'b11.door'))}</p>`;

export function renderCostsPage(locale: Locale, monthStart: string, r: CostReport, now: Date, own: string): string {
  const ym = monthStart.slice(0, 7);
  const money = (m: Parameters<typeof show.exactMoney>[1] | null) => m ? show.exactMoney(locale, m, 4) : esc(t(locale, 'b11.noPrice'));
  const th = (k: MessageKey) => `<th scope="col">${esc(t(locale, k))}</th>`;
  const td = (k: MessageKey, body: string) => `<td><span class="tm-k" aria-hidden="true">${esc(t(locale, k))}</span>${body}</td>`;
  const nav = `<p class="cr-months">${deeper(`${COSTS_PAGE}?month=${shiftMonth(ym, -1)}`, t(locale, 'b11.month.prev'))}${
    ym < now.toISOString().slice(0, 7) ? ` ${deeper(`${COSTS_PAGE}?month=${shiftMonth(ym, 1)}`, t(locale, 'b11.month.next'))}` : ''}</p>`;
  const head = `<div class="dhead">${back(`${CHANNELS_HOME}?open=technical#technical`, t(locale, 'settingsArea.channels'))}</div>
    ${pageHead(t(locale, 'b11.title'), t(locale, 'b11.lede'))}
    <h2 class="cr-month">${show.month(locale, monthStart)}</h2>${nav}`;
  if (r.lines.length === 0 && r.workspaces.length === 0) return `${head}<p class="muted">${esc(t(locale, 'b11.empty'))}</p>`;

  const total = `<p class="cr-total">${esc(r.perCustomer
    ? t(locale, 'b11.total', { cost: '\u0000c', n: '\u0000n', per: '\u0000p' })
    : t(locale, 'b11.total.none', { cost: '\u0000c' }))
    .replace('\u0000c', show.exactMoney(locale, r.cost, 4)).replace('\u0000n', show.count(locale, r.customersAnswered))
    .replace('\u0000p', r.perCustomer ? show.exactMoney(locale, r.perCustomer, 4) : '')}</p>`;

  const lines = r.lines.length === 0 ? '' : `<section class="set-sec"><h2>${esc(t(locale, 'b11.byKind'))}</h2>
    <table class="team-table cr-table"><thead><tr>${th('b11.col.kind')}${th('b11.col.engine')}${th('b11.col.calls')}${th('b11.col.read')}${th('b11.col.written')}${th('b11.col.cost')}${th('b11.col.perCustomer')}</tr></thead>
    <tbody>${r.lines.map((l) => `<tr class="tm"><th scope="row">${esc(t(locale, `b11.kind.${l.kind}` as MessageKey))}</th>
      ${td('b11.col.engine', `<bdi dir="ltr">${esc(l.model)}</bdi>`)}${td('b11.col.calls', show.count(locale, l.calls))}
      ${td('b11.col.read', show.count(locale, l.inputTokens))}${td('b11.col.written', show.count(locale, l.outputTokens))}
      ${td('b11.col.cost', money(l.cost))}${td('b11.col.perCustomer', l.perCustomer ? money(l.perCustomer) : '')}</tr>`).join('')}</tbody></table></section>`;

  const spaces = r.workspaces.length === 0 ? '' : `<section class="set-sec"><h2>${esc(t(locale, 'b11.byWorkspace'))}</h2>
    <table class="team-table cr-table"><thead><tr>${th('b11.col.workspace')}${th('b11.col.customers')}${th('b11.col.cost')}${th('b11.col.perCustomer')}${th('b11.col.notSplit')}</tr></thead>
    <tbody>${r.workspaces.map((w, i) => `<tr class="tm"><th scope="row">${w.businessId === own ? `<bdi>${esc(w.name)}</bdi>` : esc(t(locale, 'b11.otherWorkspace', { n: show.count(locale, i + 1) }))}${w.practice ? ` <span class="muted">· ${esc(t(locale, 'b11.practice'))}</span>` : ''}</th>
      ${td('b11.col.customers', show.count(locale, w.customersAnswered))}${td('b11.col.cost', money(w.cost))}
      ${td('b11.col.perCustomer', w.perCustomer ? money(w.perCustomer) : '')}${td('b11.col.notSplit', w.notSplit > 0 ? show.count(locale, w.notSplit) : '')}</tr>`).join('')}</tbody></table></section>`;

  const notes = [
    r.notSplit > 0 ? t(locale, 'b11.notSplit', { n: '\u0000' }).split('\u0000').map(esc).join(show.count(locale, r.notSplit)) : '',
    r.unpriced > 0 ? t(locale, 'b11.unpriced', { n: '\u0000' }).split('\u0000').map(esc).join(show.count(locale, r.unpriced)) : '',
    r.pricesAsOf.length > 0 ? esc(t(locale, 'b11.asOf', { list: formatList(locale, r.pricesAsOf.map((p) => t(locale, 'b11.asOfItem', { engine: p.model, when: p.asOf }))) })) : '',
  ].filter((x) => x !== '').map((x) => `<p class="muted">${x}</p>`).join('');
  return `${head}${total}${lines}${spaces}${notes}`;
}
