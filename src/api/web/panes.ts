import { type Locale } from '../../core/owner/i18n/locale.js';
import { t } from './say.js';
import { esc, deeper } from './layout.js';
import { buyersHref, type InboxList, type ConversationSummary, type ConversationDetail } from './inbox.js';
import type { CustomerPanel } from '../../db/customerPanel.js';
import type { Person } from '../../core/conversation/people.js';
import { icon } from './icons.js';
import { renderConversationTools } from './copilotPanel.js';
import { renderInboxViews, renderInboxRows, inboxReturnHref } from './splitInbox.js';

/**
 * THE THREE PANES (the design pass, 2026-09-29; the plan's §2 and §3): on a
 * wide screen a conversation sits between the list it came from and the
 * customer it is with. The list is Buyers' own (the same tab, the same order,
 * the same groups); the customer panel is `src/db/customerPanel.ts`.
 *
 * From 1100 px the list stands beside the conversation; from 1440 px the
 * customer panel too. Between them the panel folds away, and a door in the
 * conversation's header opens it over the page. Below 1100 px the list and
 * the conversation are separate pages, as they always were: the panes are
 * drawn and the stylesheet leaves them out, so nothing depends on a script.
 */

/**
 * The list beside the conversation: the Inbox's own rows (phase 4 — face,
 * name, spent, last contact), in its "waiting now" order and groups, the
 * switch to "matters most", and the search. The open customer is marked as the
 * current page — by the customer, so a customer with two conversations is lit
 * whichever of them is open.
 */
/** How many of the list's rows a 900 px window shows under the pane's heading and switch. */
export const PANE_ROWS_IN_VIEW = 6;

export function renderListPane(
  data: InboxList, locale: Locale, now: Date, currentId: string, people: readonly Person[] = [],
  /**
   * Phase 9 (V1-257) — the open conversation, as a row. Shown first, under its
   * own heading, when the list beside it does not hold its customer: Carlos's
   * conversation was open beside a "Needs you" list that did not hold him, and
   * nothing said where the owner was.
   */
  current: ConversationSummary | null = null,
): string {
  const currentClient = current?.clientId;
  const isCurrent = (c: ConversationSummary): boolean => c.conversationId === currentId
    || (currentClient !== undefined && c.clientId === currentClient);
  const at = data.conversations.findIndex(isCurrent);
  const pinCurrent = current && (at < 0 || at >= PANE_ROWS_IN_VIEW);
  const shown = pinCurrent ? { ...data, conversations: data.conversations.filter((c) => !isCurrent(c)) } : data;
  const here = pinCurrent
    ? `<section class="lp-current"><h3 class="lp-group">${esc(t(locale, 'pane.current'))}</h3>${renderInboxRows({ ...data, conversations: [current] }, locale, now, people, { selectedId: currentId })}</section>` : '';
  const empty = data.conversations.length ? '' : `<p class="muted lp-empty">${esc(data.query ? t(locale, 'buyers.search.none', { q: data.query }) : t(locale, data.filter === 'pending' ? 'buyers.empty.calm' : data.filter === 'mine' ? 'inbox.empty.mine' : data.filter === 'deletion' ? 'inbox.empty.deletion' : data.filter === 'blocked' ? 'refused.none' : 'inbox.empty.none'))}</p>`;
  // The order, as one quiet mark: its title says the order in force, and it goes to the other one.
  const lens = data.lens === 'value' ? 'value' : 'waiting';
  const other = lens === 'value' ? 'waiting' : 'value';
  const lensSwitch = `<a class="lp-order" href="${esc(buyersHref({ filter: data.filter, lens: other, q: data.query ?? '', label: data.label?.id, stage: data.stage }))}" title="${esc(t(locale, `buyers.lens.${lens}`))} → ${esc(t(locale, `buyers.lens.${other}`))}">${icon('sort', 'mi')}<span class="sr">${esc(t(locale, 'buyers.lens.label'))}: ${esc(t(locale, `buyers.lens.${other}`))}</span></a>`;
  const more = data.page?.next ? deeper(esc(buyersHref({ filter: data.filter, lens: data.lens, q: data.query ?? '', label: data.label?.id, stage: data.stage, after: data.page.next })), t(locale, 'buyers.page.next')) : '';
  return `<aside class="listpane il-compact-list" aria-label="${esc(t(locale, 'nav.inbox'))}">
      ${/* The owner, 2026-12-11 ("ours … can be way better … theirs … is clean"): one line for the name and the search,
          one for which customers and in what order. The search opens from its mark; it stays open while it holds words. */ ''}<div class="lp-top">
      <h2 class="lp-h"><a href="${esc(inboxReturnHref(data))}">${esc(t(locale, 'nav.inbox'))}</a></h2>
      <details class="lp-find"${data.query ? ' open' : ''}><summary class="lp-find-mark" title="${esc(t(locale, 'buyers.search.label'))}">${icon('search', 'mi')}<span class="sr">${esc(t(locale, 'buyers.search.label'))}</span></summary>
      <form class="search" method="get" action="/app/inbox" role="search">
        <input type="hidden" name="filter" value="all" />
        <span class="field-search"><input type="search" name="q" value="${esc(data.query ?? '')}" placeholder="${esc(t(locale, 'buyers.search.placeholder'))}" aria-label="${esc(t(locale, 'buyers.search.label'))}" /></span>
        <button class="btn find-quiet" type="submit">${esc(t(locale, 'verb.search'))}</button>
      </form></details>
      </div>
      <div class="lp-bar">${renderInboxViews(data, locale, { compact: true })}${lensSwitch}</div>
      ${here}${empty}${renderInboxRows(shown, locale, now, people, { selectedId: data.conversations.find(isCurrent)?.conversationId ?? currentId })}${more}
    </aside>`;
}

/**
 * Phase 9 (V1-257) — the open conversation as the list would draw it, from the
 * page's own reading of it, for when the list's first page does not hold it.
 */
export function paneRowOf(d: ConversationDetail): ConversationSummary {
  const last = d.messages.at(-1) ?? null;
  return {
    conversationId: d.conversationId, buyer: d.buyer, country: d.country, status: d.status,
    needsAction: d.pendingDraft !== null, ownership: d.ownership, heldBy: d.heldBy ?? null,
    answeredBy: d.answeredBy ?? null, awaitingReview: d.pendingDraft !== null && d.ownership === 'AI',
    handoffReason: d.handoffReasons[0] ?? null, deletionWaiting: Boolean(d.deletionAsk), orderWaiting: Boolean(d.orderProposal),
    latestMessage: last?.text ?? null, latestAt: last?.at ?? null, product: d.product, quantity: d.quantity,
    unitPrice: d.quote?.unitPrice ?? null, ...(d.channel ? { channel: d.channel } : {}),
    unanswered: last?.direction === 'inbound',
    ...(last ? { lastFrom: last.direction === 'inbound' ? 'buyer' as const : last.by === 'owner' ? 'person' as const : 'assistant' as const } : {}),
  };
}

/**
 * S2 (Phase 5, item 19) — the labels on this buyer: each taken off by its own button; a label put on by its name (the
 * ones in use offered as the box is typed in; a new name makes a new label). Owner and staff; the buyer's, erased with
 * them.
 */
export function labelsBlock(p: Pick<CustomerPanel, 'clientId' | 'labels' | 'allLabels'>, locale: Locale, conversationId: string | null,
  carry: Readonly<Record<string, string>> = {}): string {
  const client = encodeURIComponent(p.clientId);
  // Where the form comes back to: the conversation it was put on from, else the customer's own page.
  // On the customer's page, `carry` keeps where that page came from (the conversation, the list), so its way back survives the form.
  const back = conversationId ? `<input type="hidden" name="back" value="${esc(conversationId)}" />`
    : `<input type="hidden" name="record" value="${esc(p.clientId)}" />${Object.entries(carry).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}" />`).join('')}`;
  const on = (p.labels ?? []).map((l) => `<li class="label-on"><bdi>${esc(l.name)}</bdi>
      <form method="post" action="/app/buyers/${client}/labels/${encodeURIComponent(l.id)}/off" class="inline">${back}
        <button class="btn ghost small" type="submit" aria-label="${esc(t(locale, 'labels.takeOff', { name: l.name }))}">×</button></form></li>`).join('');
  const list = `labels-${client}`;
  return `<section class="pn-block" id="labels"><h3>${esc(t(locale, 'labels.title'))}</h3>
      ${on ? `<ul class="chips">${on}</ul>` : ''}
      <form method="post" action="/app/buyers/${client}/labels" class="inline label-add">${back}
        <input name="name" maxlength="40" required list="${list}" aria-label="${esc(t(locale, 'labels.add'))}" placeholder="${esc(t(locale, 'labels.placeholder'))}" dir="auto" />
        <datalist id="${list}">${(p.allLabels ?? []).map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
        <button class="btn ghost" type="submit">${esc(t(locale, 'labels.add'))}</button>
      </form></section>`;
}


/** The panes: the list, the conversation, the customer. */
export const renderPanes = (list: string, conversation: string, panel: string, tools?: { readonly conversationId: string; readonly locale: Locale }): string =>
  `<div class="panes${tools ? ' conversation-workspace' : ''}"${tools ? ` data-conversation="${esc(tools.conversationId)}"` : ''}>${list}<div class="conv">${conversation}</div>${tools ? renderConversationTools(tools.conversationId, tools.locale) : panel}</div>`;
