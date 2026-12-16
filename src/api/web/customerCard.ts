import type { Locale } from '../../core/owner/i18n/locale.js';
import type { CustomerValue } from '../../db/customerValue.js';
import { t } from './say.js';
import { countryName } from '../../core/owner/i18n/messages.js';
import { esc, conversationUrl } from './layout.js';
import { face } from './faces.js';
import { GO } from './icons.js';
import { channelName } from './inbox.js';
import * as show from './values.js';
import type { CustomerPreview } from '../../db/customerPreview.js';
import { channelMark } from './splitInbox.js';
import { languageName, preview as cut } from './inbox.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { copilotMark } from '../../core/owner/brand.js';

/** The amount's omissions are facts, never a converted cross-currency total. */
export function customerValueNote(value: CustomerValue, locale: Locale): string {
  const notes = [value.omittedCurrencyOrders ? t(locale,'customers.otherCurrencies',{n:show.count(locale,value.omittedCurrencyOrders)}) : '',
    value.unknownAmountOrders ? t(locale,'customers.unknownAmounts',{n:show.count(locale,value.unknownAmountOrders)}) : ''].filter(Boolean);
  return notes.length ? `<p class="ca-value-note">${notes.map(esc).join(' ')}</p>` : '';
}

/**
 * The conversation a card was opened from: the page that asked for it, when
 * that is one of this site's conversation pages (`/app/inbox/:id`, its own
 * host). The sheet's fetch and a plain link both send it; a browser that sends
 * none gets the card as it always was. It only decides which door is drawn.
 */
export function cardOpenedFrom(referer: string | undefined, host: string | undefined): string | null {
  if (!referer || !host) return null;
  try {
    const u = new URL(referer);
    if (u.host !== new URL(`${u.protocol}//${host}`).host) return null; // a default port is dropped on both sides
    const m = /^\/app\/inbox\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(u.pathname);
    return m ? m[1]!.toLowerCase() : null;
  } catch { return null; }
}

/**
 * Rule 148 (2026-12-09) — THE CUSTOMER PREVIEW, design A (the owner's pick): the card a face opens over any page.
 *
 *   - the head: their face with the channel they write on as a small mark, the name, then country · language;
 *   - their last words, in a quiet box, with when they wrote and — only when someone waits on a reply — how long;
 *   - three figures between hairlines: orders, spent, owed (owed only where the workspace keeps Books);
 *   - "Needs you" and their labels as one row of chips, a "+ Label" chip that opens their page at the labels;
 *   - one row of actions: the conversation (the black pill, the one primary), the full record, Copilot.
 *
 * Its own page (`/app/customers/:id/card`), fetched by the sheet; without script the face goes to the full record.
 * Opened from the very conversation it would open, the black pill is not drawn and the full record leads.
 */
export function renderCustomerPreview(p: CustomerPreview, locale: Locale, now: Date, openedFrom: string | null = null): string {
  const c = p.selection.card;
  const name = c.name ?? t(locale, 'common.buyer');
  const record = `/app/customers/${encodeURIComponent(c.clientId)}`;
  const channel = c.channels[0] ?? null;
  // Its own gradient key: lifted into a page whose rows already draw the same logo, a shared id would point at theirs.
  const mark = !channel ? '' : ['whatsapp', 'instagram', 'messenger', 'telegram', 'tiktok', 'tiktok_shop'].includes(channel)
    ? brandSvg('pv-ch', (channel === 'tiktok_shop' ? 'tiktok' : channel) as BrandLogo, 16, `-pv-${channel}`) : channelMark(channel, 'pv-ch');
  const sub = [countryName(locale, c.country ?? null) ?? '', p.language ? languageName(locale, p.language) : '',
    c.channels.length > 1 || !mark ? c.channels.map((ch) => channelName(locale, ch)).join(' · ') : channelName(locale, channel!)]
    .filter(Boolean).map((s) => `<span>${esc(s)}</span>`).join('');
  const said = p.lastSaid
    ? `<figure class="pv-said"><blockquote dir="auto">${p.lastSaid.text ? esc(cut(p.lastSaid.text)) : `<span class="muted">${esc(t(locale, 'preview.noText'))}</span>`}</blockquote>
      <figcaption><span>${esc(show.when(locale, p.lastSaid.at, now))}</span>${p.waitingSince ? `<b class="pv-wait">${esc(t(locale, 'inbox.row.waitingFor', { time: show.waited(locale, p.waitingSince, now) }))}</b>` : ''}</figcaption></figure>`
    : `<p class="pv-said pv-none">${esc(t(locale, 'pcard.neverWrote'))}</p>`;
  const owed = p.owed === null ? '' : p.owed.length === 0
    ? `<div><dt>${esc(t(locale, 'preview.owed'))}</dt><dd>—</dd></div>`
    : `<div><dt>${esc(t(locale, 'preview.owed'))}</dt><dd class="pv-owed">${p.owed.map((o) => esc(show.money(locale, o.money))).join('<br>')}<small>${
      p.owed.length === 1 && p.owed[0]!.one ? `<a href="/app/books/invoices/${esc(p.owed[0]!.one.id)}">${esc(show.isolate(locale, p.owed[0]!.one.key))}</a>`
        : esc(t(locale, 'preview.invoices', { n: show.count(locale, p.owed.reduce((n, o) => n + o.invoices, 0)) }))}</small></dd></div>`;
  const figures = `<dl class="pv-figs${p.owed === null ? ' two' : ''}"><div><dt>${esc(t(locale, 'pcard.orders'))}</dt><dd>${esc(show.count(locale, c.value.orders))}</dd></div>
    <div><dt>${esc(t(locale, 'pcard.spent'))}</dt><dd>${c.value.spent ? esc(show.money(locale, c.value.spent)) : '—'}</dd></div>${owed}</dl>`;
  const chips = [c.waiting ? `<span class="pv-chip pc-wait">${esc(t(locale, 'inbox.filter.pending'))}</span>` : '',
    c.value.regular ? `<span class="pv-chip">${esc(t(locale, 'pcard.regular'))}</span>` : '',
    ...p.labels.map((l) => `<span class="pv-chip"><bdi>${esc(l.name)}</bdi></span>`),
    `<a class="pv-chip pv-add" href="${record}#labels" aria-label="${esc(t(locale, 'preview.addLabel'))}">+ ${esc(t(locale, 'preview.label'))}</a>`].join('');
  const conversation = c.conversationId ?? p.selection.conversationId;
  const door = conversation && conversation !== openedFrom
    ? `<a class="pv-go pc-open" href="${conversationUrl(conversation)}">${esc(t(locale, 'pcard.open'))}${GO}</a>` : '';
  const copilot = `<a class="pv-ask" href="/app/assistant/ask/panel?from=${encodeURIComponent(record)}" data-card title="${esc(t(locale, 'preview.copilot'))}" aria-label="${esc(t(locale, 'preview.copilot'))}">${copilotMark(20, 'pv-ic cm')}</a>`;
  return `<article class="pview" data-card-body aria-labelledby="pc-name">
    <div class="pv-head"><span class="pv-face">${face({ clientId: c.clientId, name: c.name, photo: c.photo }, 'l')}${mark ? `<span class="pv-mark">${mark}</span>` : ''}</span>
      <div class="pv-who"><h1 class="pv-name" id="pc-name"><bdi>${esc(name)}</bdi></h1>${sub ? `<p class="pv-sub">${sub}</p>` : ''}</div></div>
    ${said}
    ${figures}
    <div class="pv-chips">${chips}</div>
    <div class="pv-acts${door ? '' : ' no-door'}">${door}<a class="pv-full" href="${record}">${esc(t(locale, 'preview.full'))}</a>${copilot}</div>
  </article>`;
}
