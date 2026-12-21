import { copilotMark } from '../../core/owner/brand.js';
import { emojiMark } from './emojiMark.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { heldByName, type Person } from '../../core/conversation/people.js';
import { STAGES, type Stage } from '../../db/customerStage.js';
import { esc, deeper, conversationUrl, LIVE_SLOT } from './layout.js';
import { t, assistantName, businessName, outreachShown } from './say.js';
import { GO, icon, solarSvg } from './icons.js';
import { brandSvg } from './brandLogos.js';
import type { InboxChannel } from '../../db/buyersList.js';
import { face, faceLink } from './faces.js';
import { asksSomething, buyersHref, channelName, isNew, markHit, needsWhy, preview, productName, rowState, sinceDate, waitingGroups, type ConversationSummary, type InboxFilter, type InboxList } from './inbox.js';
import { whole } from './splitToday.js';
import { workspaceZone } from './zone.js';
import { listPager, listDate } from './listPager.js';
import * as show from './values.js';
import type { AttentionItem } from '../../db/inboxAttention.js';
import type { BuyersLens } from '../../db/buyersList.js';
import { safeInboxReturn } from './inboxNavigation.js';
import { afterDisclosure } from '../../core/conversation/disclosure.js';
import { sendingMarkHere } from './sendingStatus.js';

/** Jury fix D18 — the follow-up rule's own page (D6; `FOLLOW_UPS_PAGE` in employee.ts). */
const FOLLOW_UPS_HREF = '/app/assistant/permissions/follow-ups';

/**
 * The approved Inbox: scoped views, search and filters over one flat list, with a native view chooser on a phone.
 * Existing readers and counts remain the source of truth; selecting a row is presentation only. Each row carries:
 * photo or initial, name, product photo, stage, value, days quiet. The rows that need the owner carry the dot, say why,
 * and lead the list; their name is bold until opened.
 *
 * NOTHING HERE DECIDES. The list and its order are `readBuyersPage`'s, the same as the plain page; a row is a door to the
 * conversation, whose own routes and cards hold every safety. What the plain page offers stays: the search, the labels,
 * "Matters most", paging, a customer's card from their face, "Did not send" and "Deletion requests" while they hold
 * someone (rule 18), and the doors at its foot.
 */

/** The five views, in the owner's order. */
const VIEWS: readonly InboxFilter[] = ['quiet', 'assistant', 'team', 'all'];
const VIEW_WORD: Readonly<Record<string, MessageKey>> = {
  personal: 'discover.action', drafts: 'queue.drafts', expired: 'discover.wait', mine: 'inbox.filter.mine', blocked: 'inbox.filter.blocked', deletion: 'inbox.filter.deletion', pending: 'inbox.filter.pending', quiet: 'inbox.view.quiet', assistant: 'inbox.view.assistant', team: 'inbox.view.team', all: 'inbox.view.all', snoozed: 'inbox.view.snoozed', done: 'inbox.view.done', customer: 'inbox.view.customer', notcustomers: 'inbox.view.notCustomers', unassigned: 'inbox.view.unassigned',
};

type View = { readonly originView?: InboxFilter | undefined; readonly filter: InboxFilter; readonly stage: Stage | null; readonly lens: BuyersLens; readonly q: string; readonly label: string | null; readonly channel: InboxChannel | null };

/**
 * Jury fix C3 (DESK-13, DESIGN-14) — the channel a conversation is on, as its own mark: the channel's logo where it
 * has one (the switchboard's drawings), the app's own letter and chat icons for e-mail and the web chat. Hidden from a
 * screen reader: the word beside it says the channel.
 */
export function channelMark(channel: string, className = 'si-ch'): string {
  if (channel === 'whatsapp' || channel === 'instagram' || channel === 'messenger' || channel === 'telegram' || channel === 'tiktok') {
    return brandSvg(className, channel, 16, `-${channel}`);
  }
  // Rule 201 — the shop's chat on TikTok Shop wears TikTok's own mark; the word beside it says which.
  if (channel === 'tiktok_shop') return brandSvg(className, 'tiktok', 16, '-tiktok_shop');
  if (channel === 'email') return icon('email', className);
  if (channel === 'web_chat') return icon('ch-chat', className);
  return '';
}

const hrefOf = (v: View, change: Partial<View> & { readonly after?: string | null; readonly before?: string | null } = {}): string =>
  buyersHref({ ...v, ...change, explicit: true });

/** What the second line of a row says: why it needs the owner, why it was listed as quiet, who holds it, and what was searched. */
function whyOf(locale: Locale, c: ConversationSummary, o: { readonly people: readonly Person[]; readonly quiet: AttentionItem | undefined; readonly now: Date; readonly q: string }): string {
  const state = rowState(c);
  const parts: string[] = [];
  const closed = c.windowExpired && !c.orderWaiting && !c.deletionWaiting && (state === 'needs' || state === 'yours');
  if (closed && c.ownership === 'AI') {
    parts.push(esc(t(locale, 'queue.next')));
  } else if (c.waitingReply && c.lastFrom === 'buyer' && c.latestAt && c.ownership === 'AI' && !c.awaitingReview && !c.orderWaiting && !c.deletionWaiting) {
    parts.push(esc(t(locale, 'inbox.cue.wrote', { time: show.waited(locale, c.latestAt, o.now) })));
  } else if (state === 'needs') {
    parts.push(esc(c.orderWaiting !== true && c.deletionWaiting === true ? t(locale, 'buyers.badge.deletion') : needsWhy(locale, c)));
  } else if (o.quiet) {
    parts.push(esc(t(locale, `buyers.attention.${o.quiet.kind}` as MessageKey, { date: sinceDate(locale, o.quiet.since, o.now) })));
  } else if (state === 'yours' && o.people.length > 0) {
    const who = heldByName(c.heldBy, o.people, {
      ai: assistantName(locale), waiting: t(locale, 'people.held.waiting'),
      owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone'),
    });
    if (who) parts.push(esc(t(locale, 'people.holding', { who })));
  } else if (state === 'hers' && c.unanswered === true && c.live !== false && asksSomething(c.latestMessage)) {
    parts.push(esc(t(locale, 'buyers.row.noReply')));
  } else if (state === 'hers' && c.answeredBy && c.lastFrom !== 'assistant') {
    parts.push(esc(t(locale, 'buyers.group.hers', { name: c.answeredBy })));
  }
  if (closed && c.ownership !== 'AI') parts.push(esc(t(locale, 'queue.next')));
  if (c.regular === true) parts.push(esc(t(locale, 'buyers.row.regular')));
  // A search that found them by what they asked about says so: the photo alone cannot.
  const prod = productName(locale, c.product);
  if (o.q && prod && markHit(prod, o.q) !== esc(prod)) parts.push(markHit(prod, o.q));
  return parts.map((p) => `<bdi>${p}</bdi>`).join(' · ');
}

/**
 * Why a row needs the owner, as one coloured chip where the stage stood (the owner, 2026-12-14, after the site's Inbox
 * scene: "same shade, same shape", instead of every row saying "Asked"). One colour per reason: a reply that waits on the
 * brand's blush, a person asked for in lavender, an order in the quiet amber, nobody answered yet in a soft blue; the
 * rarer reasons on sand. The same order of reasons as needsWhy.
 */
export function reasonChip(locale: Locale, c: ConversationSummary): string {
  const [tone, key]: readonly [string, MessageKey] = c.orderWaiting ? ['rs-order', 'inbox.reason.order']
    : c.deletionWaiting ? ['rs-plain', 'alerts.why.deletion']
    : c.windowExpired ? ['rs-plain', 'queue.closed']
    : c.ownership === 'WAITING_HUMAN' ? ['rs-person', c.handoffReason === 'human_requested' ? 'buyers.badge.waiting' : 'inbox.reason.handed']
    : c.awaitingReview ? ['rs-draft', 'inbox.reason.draft']
    : c.waitingReply === true ? ['rs-fresh', c.lastFrom === 'buyer' ? 'inbox.cue.waiting' : 'buyers.row.noReply']
    : ['rs-plain', 'buyers.badge.yours'];
  return `<span class="sp-chip is-why ${tone}">${esc(t(locale, key))}</span>`;
}

/**
 * The last message, one faded line. The element that cuts it is the isolate, so Latin and Arabic each run their own way
 * and are cut at their own end. Words the seller's side wrote say who wrote them: they are not the customer's.
 */
function lastSaid(locale: Locale, c: ConversationSummary): string {
  if (!c.latestMessage) return '';
  const by = c.lastFrom === 'person' ? t(locale, 'conv.by.you')
    : c.lastFrom === 'assistant' ? (c.answeredBy ?? assistantName(locale)) : null;
  const speaker = by ? `<span class="si-by"><bdi>${esc(by)}</bdi>${locale === 'zh' ? '：' : ':'}</span>` : '';
  return `<span class="si-said">${speaker}<bdi class="si-last">${esc(preview(c.lastFrom === 'assistant' ? afterDisclosure(c.latestMessage) : c.latestMessage))}</bdi></span>`;
}

/**
 * Who has the conversation, as small tags under the row (the owner, 2026-12-11, after a reference he liked: "shows which
 * one of the team has answered or is responsible, whether Nomi is used, and whether there is a call"). Nomi when the
 * assistant answers; a person, with their face, when one holds it; "Unassigned" when it waits for someone; a call only
 * while one is on (calls come with a later plan, so nothing draws it yet).
 */
function rowTags(locale: Locale, c: ConversationSummary, people: readonly Person[]): string {
  const tags: string[] = [];
  if (c.onCall === true) tags.push(`<span class="si-tag is-call">${icon('call', 'mi')}${esc(t(locale, 'inbox.tag.call'))}</span>`);
  const held = c.heldBy ?? null;
  if (c.ownership === 'AI') {
    tags.push(`<span class="si-tag is-nomi">${copilotMark(16, 'cm')}<bdi>${esc(assistantName(locale))}</bdi></span>`);
  } else if (c.ownership === 'WAITING_HUMAN') {
    tags.push(`<span class="si-tag is-open">${esc(t(locale, 'inbox.view.unassigned'))}</span>`);
  } else if (held !== null) {
    const owner = people.find((p) => p.isOwner);
    const name = held === 'owner'
      ? (people.length > 1 && owner ? owner.name : t(locale, 'conv.by.you'))
      : heldByName(held, people, { ai: assistantName(locale), waiting: t(locale, 'people.held.waiting'), owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone') });
    const id = held === 'owner' ? (owner?.id ?? 'owner') : held;
    tags.push(`<span class="si-tag is-person">${face({ clientId: id, name: held === 'owner' ? (owner?.name ?? name) : name }, 'xs')}<bdi>${esc(name)}</bdi></span>`);
  }
  return tags.length ? `<div class="si-tags">${tags.join('')}</div>` : '';
}

function row(locale: Locale, c: ConversationSummary, o: { readonly people: readonly Person[]; readonly attention: readonly AttentionItem[]; readonly now: Date; readonly q: string; readonly lens: BuyersLens; readonly zone: string; readonly returnHref: string; readonly selectedId?: string; readonly channels: boolean }): string {
  const who = c.buyer ?? t(locale, 'common.buyer');
  const needs = rowState(c) === 'needs';
  const why = whyOf(locale, c, { people: o.people, quiet: o.attention.find((a) => a.clientId === c.clientId), now: o.now, q: o.q });
  // "Matters most" is ordered by what they spent, so the row says that; otherwise the stage's own figure, as on Today.
  const value = o.lens === 'value' ? (c.spent ?? c.quoted ?? null) : (c.value ?? null);
  const stage: Stage = c.stage ?? 'asked';
  const prod = productName(locale, c.product);
  const said = lastSaid(locale, c);
  // Jury fix C1 (DESK-1, 2026-12-01) — every reason stays in sight. The cleanup (2026-11-26) had clipped any reason but
  // "needs you" out of sight, and "Gone quiet" then said nothing of why a customer was listed there.
  // Jury fix C2 (DESK-11) — a row that needs a person says how long the customer has waited, where the time stands.
  const when = needs && c.waitingSince ? t(locale, 'inbox.row.waitingFor', { time: show.waited(locale, c.waitingSince, o.now) })
    : c.latestAt ? listDate(locale, c.latestAt, o.now) : '';
  const returnToRow = `${o.returnHref.split('#')[0]}#inbox-${c.conversationId}`;
  const door = `${conversationUrl(c.conversationId).split('#')[0]}?from=${encodeURIComponent(returnToRow)}#latest`;
  const theFace = c.clientId
    ? faceLink({ clientId: c.clientId, name: c.buyer, photo: c.photo ?? null }, { size: 's', label: t(locale, 'buyers.row.card', { who }), className: 'si-face' })
    : `<span class="si-face">${face({ clientId: c.conversationId, name: c.buyer }, 's')}</span>`;
  const thumb = c.thumb
    ? `<img class="sp-thumb sp-thumb-s" src="${esc(c.thumb)}" alt="${esc(prod ?? '')}" width="28" height="28" loading="lazy" decoding="async">`
    : '<span class="sp-thumb sp-thumb-s sp-thumb-none" aria-hidden="true"></span>';
  // CC-25 — a customer opens on the newest message, the reply waiting under it. The name is the row's door; its reach is the row's.
  return `<li id="inbox-${esc(c.conversationId)}"><div class="sp-row si-row${needs ? ' is-needs' : ''}${isNew(c) ? ' is-new' : ''}${o.selectedId === c.conversationId ? ' is-selected' : ''}">
    <span class="si-dot" aria-hidden="true">${needs ? '<span class="row-dot"></span>' : ''}</span>
    ${theFace}
    <div class="si-who"><a class="si-door" href="${esc(door)}"${o.selectedId === c.conversationId ? ' aria-current="page"' : ''}>${
      o.channels && c.channel ? `${channelMark(c.channel)}<span class="sr">${esc(channelName(locale, c.channel))}</span>` : ''}<bdi class="sp-rname">${markHit(who, o.q)}</bdi></a>${
      needs ? `<span class="sr">${esc(t(locale, 'buyers.group.needsYou'))}</span>` : ''}${isNew(c) ? `<span class="sr">${esc(t(locale, 'buyers.row.unopened'))}</span>` : ''}${
      why || said ? `<div class="si-line">${
        why ? `<span class="si-why">${why}</span>` : ''}${said}</div>` : ''}${rowTags(locale, c, o.people)}</div>
    ${thumb}
    ${needs || (c.windowExpired && rowState(c) === 'yours') ? reasonChip(locale, c) : `<span class="sp-chip${stage === 'order' ? ' is-order' : ''}">${esc(t(locale, `split.stage.${stage}`))}</span>`}
    <span class="sp-rval">${value ? esc(whole(show.money(locale, value))) : ''}</span>
    <span class="sp-rday${needs && c.waitingSince ? ' is-waiting' : ''}">${esc(when)}</span>
    ${GO}
  </div></li>`;
}

const viewOf = (data: InboxList): View => ({
  originView: data.originView, filter: data.filter, stage: data.stage ?? null, lens: data.lens ?? 'waiting', q: data.query ?? '', label: data.label?.id ?? null, channel: data.channel ?? null,
});
/** Prefer validated presentation context so the original cursor survives; otherwise rebuild the current view scope. */
export const inboxReturnHref = (data: InboxList): string => safeInboxReturn(data.returnHref) ?? hrefOf(viewOf(data));

const hidden = (name: string, value: string | null): string => value ? `<input type="hidden" name="${name}" value="${esc(value)}" />` : '';
const viewCount = (data: InboxList, f: InboxFilter): number | null => f === 'pending' ? data.waitingCount
  : f === 'personal' ? data.personalCount ?? 0 : f === 'drafts' ? data.draftCount ?? 0 : f === 'expired' ? data.expiredCount ?? 0
  : f === 'blocked' ? data.blockedCount : f === 'deletion' ? data.deletionCount ?? null
  : f === 'mine' ? data.mineCount ?? null : f === 'quiet' ? data.views?.quiet ?? null
  : f === 'assistant' ? data.views?.assistant ?? null : f === 'team' ? data.views?.team ?? null
  : f === 'snoozed' ? data.views?.snoozed ?? null : f === 'done' ? data.views?.done ?? null
  : f === 'notcustomers' ? data.views?.notCustomers ?? null : f === 'unassigned' ? data.views?.unassigned ?? null
  : f === 'customer' ? data.views?.customer ?? null
  : data.views?.everyone ?? null;
const viewWord = (locale: Locale, filter: InboxFilter): string => t(locale, VIEW_WORD[filter] ?? 'inbox.view.all');

/**
 * Jury fixes A5 (DESIGN-5): each view wears the icon the Inbox's section sidebar gives it, under the same "Views" heading,
 * so the column keeps its shape between the list and Saved replies.
 */
const VIEW_ICON: Readonly<Record<InboxFilter, Parameters<typeof solarSvg>[1]>> = {
  personal: 'chat-round-dots', drafts: 'chat-round-dots', expired: 'clock-circle', pending: 'bell', quiet: 'history', assistant: 'chat-round-dots', team: 'users-group-two-rounded', all: 'inbox',
  mine: 'user', unassigned: 'users-group-rounded', snoozed: 'calendar-minimalistic', done: 'check-circle', customer: 'clock-circle',
  blocked: 'forbidden-circle', deletion: 'trash-bin-minimalistic', notcustomers: 'archive',
};

/** The same scoped views on the full Inbox and above the conversation's combined views/list pane. */
export function renderInboxViews(data: InboxList, locale: Locale, options: { readonly compact?: boolean } = {}): string {
  const view = viewOf(data);
  const choices = [
    'pending' as const,
    ...(['drafts', 'personal', 'expired'] as const).filter((f) => (viewCount(data, f) ?? 0) > 0 || data.filter === f),
    ...VIEWS.filter((f) => f !== 'team' || (viewCount(data, 'team') ?? 0) > 0 || data.filter === 'team'),
    // Jury fix C9 (DESK-4, DESK-M2) — where more than one person works the Inbox: what is theirs, and who has nobody.
    ...((data.teamSize ?? 1) > 1 || data.filter === 'mine' || data.filter === 'unassigned' ? ['mine' as const, 'unassigned' as const] : []),
    ...(['customer', 'snoozed', 'done', 'blocked', 'deletion', 'notcustomers'] as const).filter((f) => (viewCount(data, f) ?? 0) > 0 || data.filter === f),
  ];
  const tabs = `<nav class="si-tabs" aria-label="${esc(t(locale, 'buyers.tabs'))}"><p class="sect-head">${esc(t(locale, 'side.views'))}</p>${choices.map((f) =>
    `<a class="si-tab${data.filter === f ? ' on' : ''}"${data.filter === f ? ' aria-current="true"' : ''} href="${esc(hrefOf(view, { filter: f }))}">${solarSvg('sect-ic', VIEW_ICON[f] ?? 'inbox', 20)}<span class="si-tabw">${esc(f === 'pending' && data.expiredCount ? t(locale,'discover.total') : viewWord(locale, f))}</span>${viewCount(data, f) === null ? '' : `<span class="si-tabn">${esc(show.count(locale, viewCount(data, f)!))}</span>`}</a>`).join('')}</nav>`;
  const short = { personal: 'discover.personal', drafts: 'discover.drafts', expired: 'discover.closed' } as const;
  const shortcuts = choices.flatMap(f => {
    if (f !== 'personal' && f !== 'drafts' && f !== 'expired') return [];
    return [`<a href="${esc(hrefOf(view, {filter:f, q:''}))}"${data.filter === f ? ' aria-current="page"' : ''}>${esc(t(locale, short[f]))} <bdi>${esc(show.count(locale, viewCount(data,f) ?? 0))}</bdi></a>`];
  }).join('');
  const chooser = `<form class="il-view-form" method="get" action="/app/inbox" data-apply>
      ${hidden('q', view.q)}${hidden('stage', view.stage)}${hidden('lens', view.lens === 'value' ? 'value' : null)}${hidden('label', view.label)}${hidden('channel', view.channel)}
      <label><span>${esc(t(locale, 'area2.inbox.views'))}</span><select name="filter">${choices.map((f) =>
        `<option value="${f}"${data.filter === f ? ' selected' : ''}>${esc(f === 'personal' || f === 'expired' || f === 'drafts' ? t(locale,short[f]) : f === 'pending' && data.expiredCount ? t(locale,'discover.allPending') : viewWord(locale, f))}${viewCount(data, f) === null ? '' : ` · ${esc(show.count(locale, viewCount(data, f)!))}`}</option>`).join('')}</select></label>
      <noscript><button class="sp-btn" type="submit">${esc(t(locale, 'verb.apply'))}</button></noscript>
    </form>`;
  return options.compact ? `<div class="il-views is-compact">${chooser}</div>` : `<div class="il-views">${tabs}${chooser}${shortcuts && !view.q ? `<div class="il-quick">${shortcuts}</div>` : ''}</div>`;
}

/**
 * The Inbox's own tools, under its views: this column IS the Inbox's section sidebar (sections.ts draws none beside the
 * list). The navigation block (2026-11-25): Instagram comments are a place to answer, so they live here, not three
 * steps into Settings; Follow-ups, Labels and Feedback have one home, under Customers.
 */
export function renderInboxTools(locale: Locale): string {
  // Jury fixes A5 (DESIGN-5): the tools are drawn as the sidebar draws them on Saved replies — a heading, an icon, a name.
  const tool = (href: string, shape: Parameters<typeof solarSvg>[1], key: MessageKey): string =>
    `<a class="si-tool" href="${href}">${solarSvg('sect-ic', shape, 20)}<span>${esc(t(locale, key))}</span></a>`;
  return `<nav class="si-doors" aria-label="${esc(t(locale, 'area2.inbox.tools'))}"><p class="sect-head">${esc(t(locale, 'side.tools'))}</p>${tool('/app/channels/instagram/comments', 'chat-square', 'igComments.title')}${tool('/app/inbox/replies', 'copy', 'savedReplies.title')}</nav>`;
}

/** Existing order/deletion priority, values and opened-state semantics, with optional visual selection only. */
export function renderInboxRows(data: InboxList, locale: Locale, now: Date, people: readonly Person[], options: { readonly selectedId?: string } = {}): string {
  const view = viewOf(data);
  // Jury fix C3 — every row says its channel once the workspace's conversations are on more than one (A5's rule: one
  // channel named on every row tells the owner nothing).
  const channels = (data.channelsOn?.length ?? data.channels ?? 0) > 1;
  const context = { people, attention: data.attention ?? [], now, q: view.q, lens: view.lens, zone: workspaceZone(), returnHref: inboxReturnHref(data), channels, ...options };
  const list = (items: readonly ConversationSummary[], head?: string): string => items.length ? `<section class="si-group">${head ? `<h2 class="sp-cap">${esc(head)}</h2>` : ''}
      <ul class="sp-rows">${items.map((c) => row(locale, c, context)).join('')}</ul></section>` : '';
  const g = waitingGroups(data.conversations);
  return view.lens === 'value' ? list(data.conversations)
    : `${list(g.orders, t(locale, 'buyers.group.order'))}${list(g.deletion, t(locale, 'buyers.group.deletion'))}${list(data.conversations.filter((c) => !g.orders.includes(c) && !g.deletion.includes(c)))}`;
}

function emptyWords(locale: Locale, data: InboxList, view: View): string {
  const all = deeper(esc(hrefOf(view, { filter: 'all', stage: null, label: null, q: '' })), t(locale, 'area2.inbox.everyone'));
  const recovery = view.q ? deeper(esc(hrefOf(view, { q: '', filter: view.originView ?? view.filter })), t(locale, 'buyers.search.clear'))
    : view.stage || view.label || view.channel ? deeper(esc(hrefOf(view, { stage: null, label: null, channel: null })), t(locale, 'area2.inbox.clearFilters')) : all;
  const key: MessageKey = view.q ? 'buyers.search.noneBody' : view.stage ? 'inbox.empty.stage' : view.channel ? 'inbox.empty.channel'
    : data.filter === 'pending' ? 'inbox.empty.allGoodBody'
    : data.filter === 'quiet' ? 'inbox.empty.quiet' : data.filter === 'assistant' ? 'inbox.empty.assistant'
    : data.filter === 'team' ? 'inbox.empty.team' : data.filter === 'mine' ? 'inbox.empty.mine'
    : data.filter === 'snoozed' ? 'inbox.empty.snoozed' : data.filter === 'done' ? 'inbox.empty.done'
    : data.filter === 'customer' ? 'inbox.empty.customer'
    : data.filter === 'notcustomers' ? 'inbox.empty.notCustomers'
    : data.filter === 'unassigned' ? 'inbox.empty.unassigned'
    : data.filter === 'deletion' ? 'inbox.empty.deletion' : data.filter === 'blocked' ? 'refused.none' : 'inbox.empty.noneBody';
  const unfiltered = !view.q && !view.stage && !view.label && !view.channel && data.filter === 'all';
  // Rule 185: the calm list and the empty Inbox say so with one emoji in place of the drawn tile.
  const calm = data.filter === 'pending' && !view.q && !view.stage;
  const em = calm ? 'empty.calm' as const : unfiltered ? 'empty.inbox' as const : null;
  return `<div class="il-empty"${em ? ` data-em="${em}"` : ''}>${calm ? `<h3>${emojiMark('empty.calm')}${esc(t(locale, 'buyers.empty.calm'))}</h3>` : unfiltered ? `<h3>${emojiMark('empty.inbox')}${esc(t(locale, 'inbox.empty.none'))}</h3>` : ''}
    <p>${esc(t(locale, key))}</p>${unfiltered ? deeper('/app/assistant/go-live', t(locale, 'inbox.empty.setup')) : recovery}</div>`;
}

export function renderSplitInbox(data: InboxList, locale: Locale, now: Date, people: readonly Person[] = []): string {
  const view = viewOf(data);
  const { q, lens } = view;
  // Search deliberately expands to everyone, preserving the selected stage, ranking and label.
  const search = `<form class="si-search" method="get" action="/app/inbox" role="search">
      <input type="hidden" name="filter" value="all" />${hidden('originView', view.originView ?? view.filter)}${hidden('stage', view.stage)}${hidden('lens', lens === 'value' ? 'value' : null)}${hidden('label', view.label)}${hidden('channel', view.channel)}
      <span class="field-search"><input type="search" name="q" value="${esc(q)}" placeholder="${esc(t(locale, 'buyers.search.placeholder'))}" aria-label="${esc(t(locale, 'buyers.search.label'))}" /></span>
      <button class="sp-btn find-quiet" type="submit">${esc(t(locale, 'verb.search'))}</button>
    </form>`;
  const fil = (on: boolean, href: string, words: string): string =>
    `<a class="si-fil${on ? ' on' : ''}"${on ? ' aria-current="true"' : ''} href="${esc(href)}">${words}</a>`;
  const stages = STAGES.filter((s) => s !== 'sample' || data.sampled === true || view.stage === 'sample');
  const stageFilter = `<nav class="si-fils" aria-label="${esc(t(locale, 'inbox.stage.label'))}">${fil(view.stage === null, hrefOf(view, { stage: null }), esc(t(locale, 'inbox.stage.all')))}${stages.map((s) => fil(view.stage === s, hrefOf(view, { stage: s }), esc(t(locale, `split.stage.${s}`)))).join('')}</nav>`;
  // Jury fix C3 — the channel filter: every channel this workspace's conversations are on, once there is more than one.
  const on = data.channelsOn ?? [];
  const channelFilter = on.length > 1 || view.channel ? `<nav class="si-fils" aria-label="${esc(t(locale, 'inbox.channel.label'))}">${fil(view.channel === null, hrefOf(view, { channel: null }), esc(t(locale, 'inbox.channel.all')))}${
    on.map((ch) => fil(view.channel === ch, hrefOf(view, { channel: ch }), `${channelMark(ch)}${esc(channelName(locale, ch))}`)).join('')}</nav>` : '';
  const order = `<nav class="si-fils si-order" aria-label="${esc(t(locale, 'buyers.lens.label'))}">${(['waiting', 'value'] as const).map((l) => fil(lens === l, hrefOf(view, { lens: l }), esc(t(locale, `buyers.lens.${l}`)))).join('')}</nav>`;
  const labels = (data.labels ?? []).filter((l) => l.buyers > 0 || l.id === view.label);
  const labelFilter = labels.length ? `<nav class="si-fils" aria-label="${esc(t(locale, 'labels.filterLabel'))}">${labels.map((l) => fil(l.id === view.label, hrefOf(view, { label: l.id === view.label ? null : l.id }), `<bdi>${esc(l.name)}</bdi><span class="si-tabn">${esc(show.count(locale, l.buyers))}</span>`)).join('')}</nav>` : '';
  const found = q ? `<p class="si-found" role="status">${esc(data.conversations.length > 0 ? t(locale, 'buyers.search.found', { q, n: show.quantity(locale, data.page?.total ?? data.conversations.length) }) : t(locale, 'buyers.search.none', { q }))}${data.conversations.length ? ` · <a class="clear" href="${esc(hrefOf(view, { q: '', filter: view.originView ?? view.filter }))}">${esc(t(locale, 'buyers.search.clear'))}</a>` : ''}</p>` : '';
  const says = lens === 'value' ? `<p class="si-found">${esc(t(locale, 'buyers.lens.valueSays'))}</p>` : '';
  // Jury fix D18 (IA-23) — Gone quiet is the one place for follow-ups: the people, and a door to the rule.
  const quietRule = data.filter === 'quiet' ? `<p class="si-found si-rule">${esc(t(locale, 'inbox.d18.quietRule', { name: assistantName(locale) }))} <a class="clear" href="${FOLLOW_UPS_HREF}">${esc(t(locale, 'perm.d6.followUps'))}</a></p>` : '';
  const page = data.page;
  // Jury fix G7 — the one pager every list draws.
  const pager = page ? listPager(locale, { cls: 'si-pager', label: t(locale, 'buyers.page.nav'), from: page.from, to: page.to, total: page.total,
    prevHref: page.prev ? hrefOf(view, { before: page.prev.cursor }) : null, nextHref: page.next ? hrefOf(view, { after: page.next }) : null }) : '';
  const chip = (name: string, change: Partial<View>) =>
    `<a class="il-chip" href="${esc(hrefOf(view, change))}" aria-label="${esc(t(locale, 'buyers.search.clear'))} · ${esc(name)}"><bdi>${esc(name)}</bdi> ×</a>`;
  const selected = [
    view.channel && chip(channelName(locale, view.channel), { channel: null }),
    view.stage && chip(t(locale, `split.stage.${view.stage}`), { stage: null }),
    lens === 'value' && chip(t(locale, 'buyers.lens.value'), { lens: 'waiting' }),
    data.label && chip(data.label.name, { label: null }),
  ].filter(Boolean);
  const newMessage = outreachShown() ? `<form class="sp-new" method="get" action="/app/customers/outreach/write"><button class="sp-btn" type="submit">${esc(t(locale, 'split.new'))}</button></form>` : '';
  const business = businessName();
  return `<div class="si il-page">
    <header class="il-header"><h1 class="page">${esc(t(locale, 'nav.inbox'))}</h1>${sendingMarkHere(locale)}${newMessage}${business ? `<p class="il-business"><bdi>${esc(business)}</bdi></p>` : ''}${LIVE_SLOT}</header>
    <div class="il-workspace">
      <aside class="il-menu">${renderInboxViews(data, locale)}<details class="il-tools-fold">
        <summary>${esc(t(locale, 'side.tools'))} · ${esc(t(locale, 'igComments.title'))} · ${esc(t(locale, 'savedReplies.title'))}</summary>
        ${renderInboxTools(locale)}</details></aside>
      <div class="il-main sp-sheet">
        <div class="si-tools">${search}
          ${selected.length ? `<div class="il-active" role="status">${selected.join('')}</div>` : ''}
          <details class="il-filter"><summary>${esc(t(locale, 'area2.inbox.filters'))} · ${esc(show.count(locale, selected.length))}</summary>
            <div class="si-filters">${channelFilter}${stageFilter}${order}</div>${labelFilter}</details>${found}${says}${quietRule}</div>
        ${pager}<div class="si-list">${data.conversations.length ? renderInboxRows(data, locale, now, people) : emptyWords(locale, data, view)}</div>${pager}
      </div>
    </div>
  </div>`;
}
