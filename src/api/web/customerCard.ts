import type { Locale } from '../../core/owner/i18n/locale.js';
import type { CustomerValue } from '../../db/customerValue.js';
import type { CustomerCard } from '../../db/customerCard.js';
import type { StageFacts } from '../../db/customerStage.js';
import { t } from './say.js';
import { countryName, orderStatusName } from '../../core/owner/i18n/messages.js';
import { esc, conversationUrl, deeper } from './layout.js';
import { face } from './faces.js';
import { GO } from './icons.js';
import { channelName, productName } from './inbox.js';
import * as show from './values.js';
import { unitFor } from './products.js';
import type { CustomerPreview } from '../../db/customerPreview.js';
import { channelMark } from './splitInbox.js';
import { languageName, preview as cut } from './inbox.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { copilotMark } from '../../core/owner/brand.js';

/**
 * THE WARMTH RUN (2026-10-03), phase 3 — THE PROFILE CARD.
 *
 * One rounded card: the large photo, the name, where they write and when they
 * last did, what they have bought (or asked about), what they have spent and
 * how many orders, and — when they are one of the people waiting on the owner
 * — the waiting signal. One action at the foot: the conversation.
 *
 * It is a PAGE (`/app/customers/:clientId`), so every face is a plain link
 * that works with scripting off; with it, the page's script lifts this card
 * (`[data-card-body]`) into a sheet that springs up over the page — a bottom
 * sheet on a phone — and the page underneath never moves.
 *
 * Phase 9 of the warmth run:
 *   - the waiting flag says what the conversation's strip and the Inbox say,
 *     in their word ("Needs you", `inbox.filter.pending`): one state, one name
 *     (w4-conversation-12 — the card said "Waiting for you" beside "Needs you");
 *   - opened from the very conversation its door leads to (`openedFrom`), the
 *     card has no door: "Open the conversation" led back to the page already
 *     open, and in the sheet it did nothing at all (a link that differs from
 *     the page only by its #latest). The sheet's × closes it; as a page, the
 *     route's back link returns there;
 *   - the door is the graphite primary action (w4-customers-26), its words
 *     inside its own padding.
 */
export function renderCustomerCard(c: CustomerCard, locale: Locale, now: Date, openedFrom: string | null = null, opts: { readonly fullRecordHref?: string; readonly overview?: boolean; readonly stage?: StageFacts | null; readonly latestOrder?: { readonly id?: string; readonly reference: string; readonly status: string } | null; readonly replyWaits?: boolean } = {}): string {
  const name = c.name ?? t(locale, 'common.buyer');
  const where = c.channels.length > 0
    ? t(locale, 'pcard.on', { channels: c.channels.map((ch) => channelName(locale, ch)).join(' · ') }) : '';
  // The owner, 2026-11-30: where the customer is from lives here with where they write, not in the conversation's head.
  const from = countryName(locale, c.country ?? null);
  const wrote = c.lastWrote ? t(locale, 'pcard.lastWrote', { when: show.when(locale, c.lastWrote, now) }) : t(locale, 'pcard.neverWrote');
  const item = (p: { name: string | null; nameZh: string | null; quantity?: number | null; unit?: string | null }): string => {
    const label = productName(locale, p) ?? t(locale, 'pcard.unnamedProduct');
    const qty = p.quantity && p.unit ? ` <span class="pc-qty">${esc(show.quantityOf(locale, p.quantity, unitFor(locale, p.unit, p.quantity)))}</span>` : '';
    return `<li><bdi>${esc(label)}</bdi>${qty}</li>`;
  };
  const things = c.bought.length > 0
    ? `<h2 class="pc-h">${esc(t(locale, 'pcard.bought'))}</h2><ul class="pc-list">${c.bought.map(item).join('')}</ul>`
    : c.askedAbout.length > 0
      ? `<h2 class="pc-h">${esc(t(locale, 'pcard.askedAbout'))}</h2><ul class="pc-list">${c.askedAbout.map(item).join('')}</ul>`
      : `<p class="pc-none">${esc(t(locale, 'pcard.nothingYet'))}</p>`;
  const spent = c.value.spent ? show.money(locale, c.value.spent) : t(locale, opts.overview ? (c.value.orders ? 'customers.noAmount' : 'customers.noOrders') : 'pcard.nothingSpent');
  const latestOrder = opts.latestOrder?.id ? `<a class="record-latest-order" href="/app/orders/${esc(opts.latestOrder.id)}">${esc(t(locale, 'record.latestOrder', { reference: show.isolate(locale, opts.latestOrder.reference), state: orderStatusName(locale, opts.latestOrder.status) }))}${GO}</a>` : '';
  // The text audit (2026-11-26) — the overview says each thing once. A customer who waits has ONE line, the door itself
  // ("Needs you · Review the reply"): it was a flag, a door, a sentence and a second door. Nothing bought and nothing
  // asked about is not a sentence beside a stage that says "Asked"; with no order the count stands alone (an amount
  // of "No confirmed orders" beside "Orders 0" said it twice, over a fold explaining a value that is not there).
  const hasThings = c.bought.length > 0 || c.askedAbout.length > 0;
  const door = c.conversationId && c.conversationId !== openedFrom
    ? (c.waiting
      ? `<a class="deeper pc-open" href="${conversationUrl(c.conversationId)}"><span class="pc-wait">${esc(t(locale, 'inbox.filter.pending'))}</span> · ${esc(t(locale, opts.replyWaits ? 'conv.needCardCta' : 'pcard.open'))}${GO}</a>`
      : deeper(conversationUrl(c.conversationId), t(locale, 'pcard.open'), 'pc-open'))
    : '';
  if (opts.overview) return `<article class="pcard record-overview" data-card-body aria-labelledby="pc-name">
    <div class="pc-top">${face({ clientId: c.clientId, name: c.name, photo: c.photo }, 'xl')}
      <h1 class="pc-name" id="pc-name"><bdi>${esc(name)}</bdi></h1>
      <p class="pc-meta">${from ? `<span>${esc(from)}</span>` : ''}${where ? `<span>${esc(where)}</span>` : ''}<span>${esc(wrote)}</span></p>
      <div class="record-state">${opts.stage ? `<span>${esc(t(locale, 'record.stage'))}: <b>${esc(t(locale, `split.stage.${opts.stage.stage}`))}</b></span>` : ''}${c.waiting && !door ? `<span class="pc-wait">${esc(t(locale, 'inbox.filter.pending'))}</span>` : ''}${c.value.regular ? `<span>${esc(t(locale, 'pcard.regular'))}</span>` : ''}</div>
    </div>
    ${door}
    <div class="record-summary">${hasThings || latestOrder ? `<section class="pc-things">${hasThings ? things : ''}${latestOrder}</section>` : ''}
      <dl class="pc-facts">${c.value.orders > 0 ? `<div><dt>${esc(t(locale, 'customers.orderValue'))}</dt><dd>${esc(spent)}</dd></div>` : ''}<div><dt>${esc(t(locale, 'customers.standingOrders'))}</dt><dd>${esc(show.count(locale, c.value.orders))}</dd></div></dl>
    </div>
    ${c.value.orders > 0 ? `<p class="ca-basis">${esc(t(locale, 'record.valueBasis'))}</p>` : ''}${customerValueNote(c.value, locale)}
    ${c.value.orders > 0 ? `<details class="record-value-basis"><summary>${esc(t(locale, 'record.valueDetails'))}</summary><p class="ca-basis">${esc(t(locale, 'customers.valueBasis'))}</p></details>` : ''}
    ${opts.fullRecordHref ? `<a class="pc-full" href="${esc(opts.fullRecordHref)}">${esc(t(locale,'customers.fullRecord'))}</a>` : ''}
  </article>`;
  return `<article class="pcard" data-card-body aria-labelledby="pc-name">
    <div class="pc-top">
      ${face({ clientId: c.clientId, name: c.name, photo: c.photo }, 'xl')}
      <h1 class="pc-name" id="pc-name"><bdi>${esc(name)}</bdi></h1>
      ${c.value.regular ? `<p class="pc-regular">${esc(t(locale, 'pcard.regular'))}</p>` : ''}
      ${c.waiting ? `<p class="pc-wait">${esc(t(locale, 'inbox.filter.pending'))}</p>` : ''}
      <p class="pc-meta">${from ? `<span>${esc(from)}</span>` : ''}${where ? `<span>${esc(where)}</span>` : ''}<span>${esc(wrote)}</span></p>
    </div>
    <dl class="pc-facts">
      <div><dt>${esc(t(locale, opts.overview ? 'customers.orderValue' : 'pcard.spent'))}</dt><dd>${esc(spent)}</dd></div>
      <div><dt>${esc(t(locale, opts.overview ? 'customers.standingOrders' : 'pcard.orders'))}</dt><dd>${esc(show.count(locale, c.value.orders))}</dd></div>
    </dl>
    ${opts.overview ? `<p class="ca-basis">${esc(t(locale, 'customers.valueBasis'))}</p>${customerValueNote(c.value, locale)}` : ''}
    <section class="pc-things">${things}</section>
    ${c.conversationId && c.conversationId !== openedFrom ? deeper(conversationUrl(c.conversationId), t(locale, 'pcard.open'), 'pc-open') : ''}
    ${opts.fullRecordHref ? `<a class="pc-full" href="${esc(opts.fullRecordHref)}">${esc(t(locale,'customers.fullRecord'))}</a>` : ''}
  </article>`;
}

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
  const mark = !channel ? '' : ['whatsapp', 'instagram', 'messenger', 'telegram', 'tiktok'].includes(channel)
    ? brandSvg('pv-ch', channel as BrandLogo, 16, `-pv-${channel}`) : channelMark(channel, 'pv-ch');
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
  const copilot = `<a class="pv-ask" href="/app/assistant/ask/panel?from=${encodeURIComponent(record)}" data-card title="${esc(t(locale, 'preview.copilot'))}" aria-label="${esc(t(locale, 'preview.copilot'))}">${copilotMark(20, 'pv-ic cm', 'cm-card')}</a>`;
  return `<article class="pview" data-card-body aria-labelledby="pc-name">
    <div class="pv-head"><span class="pv-face">${face({ clientId: c.clientId, name: c.name, photo: c.photo }, 'l')}${mark ? `<span class="pv-mark">${mark}</span>` : ''}</span>
      <div class="pv-who"><h1 class="pv-name" id="pc-name"><bdi>${esc(name)}</bdi></h1>${sub ? `<p class="pv-sub">${sub}</p>` : ''}</div></div>
    ${said}
    ${figures}
    <div class="pv-chips">${chips}</div>
    <div class="pv-acts${door ? '' : ' no-door'}">${door}<a class="pv-full" href="${record}">${esc(t(locale, 'preview.full'))}</a>${copilot}</div>
  </article>`;
}
