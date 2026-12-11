import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import {
  CONTACT_CHANNELS, SUPPRESSION_REASONS, mayContact, normalizeIdentity,
  type ContactChannel, type IdentityError, type SuppressionReason,
} from '../../core/outreach/consent.js';
import {
  addContact, archiveContact, contactability, listContacts, recordConsent, suppress,
  type ContactRow,
} from '../../db/contacts.js';
import { withCallingCode } from '../../core/channel/callingCodes.js';
import { gateOutreach } from '../../core/outreach/gate.js';
import { CHANNEL_REGISTRY, type OutreachChannel, type Requirement } from '../../core/channel/registry.js';
import { outreachEnabled } from '../../db/outreach.js';
import { sendingDomain } from '../../db/sendingDomain.js';
import { satisfiedRequirements } from './channels.js';
import type { TemplateState } from '../../core/channel/window.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName } from './say.js';
import { channelMark } from './splitInbox.js';

import { back, deeper, esc, signalMark, todoMark } from './layout.js';
import { filterBar } from './filterBar.js';
import { face, faceLink } from './faces.js';
import { faceVersions } from '../../db/faces.js';
import { flashBanner, type Flash } from './flash.js';
import { fieldRow, rowsCard, cardActs } from './rows.js';
import { companyLineHtml } from './prospects.js';
import { companyDomainOf } from '../../core/outreach/companyDomain.js';
import type { Enrichment } from '../../db/prospects.js';
import * as show from './values.js';
import { BACK, GO, icon } from './icons.js';

/**
 * M38 — the page that answers "may I write to this person", for a human.
 *
 * ── WHY THE ACTIONS ARE KEYED ON THE ADDRESS, NOT ON A ROW ────────────────
 *
 * Half of this list has no row. A buyer who wrote to her lives in `clients`,
 * his consent is derived from his own message, and copying him into `contacts`
 * to give the page something to post to would create a second answer to "did he
 * write to us" that goes stale. So every form here carries `channel` and
 * `identity` — which is also exactly what a suppression is keyed on, so an
 * unsubscribe lands on the same key whether it arrives from this page, from a
 * bounce, or from a footer link a year from now.
 *
 * ── NOT OWNER-ONLY, AND THE REASON ────────────────────────────────────────
 *
 * Attesting is not on `OWNER_ONLY`. The value of an attestation is the NAME on
 * it, and the name is recorded whoever does it; the person who took the card at
 * the fair is the person who knows. Suppressing is not on it either, in the
 * safe direction: more hands able to stop a send is never the risk.
 */

export type ContactsView = {
  readonly contacts: readonly ContactRow[];
  /** M42 — her per-channel decision, so the list can say what would happen. */
  readonly outreach: ReadonlyMap<OutreachChannel, boolean>;
  readonly satisfied: ReadonlySet<Requirement>;
  /**
   * C5 — what a company lookup said, by company domain. For the PEOPLE reading
   * this page; nothing on the conversation path can reach it.
   */
  readonly companies?: ReadonlyMap<string, Enrichment>;
  /** C5 — a readable key is on file, so a lookup can be offered. */
  readonly canLookUp?: boolean;
  /** Phase 9 (V1-544) — the search, as typed, and the page of the list. */
  readonly query?: string;
  readonly page?: number;
  /** The warmth run (-14) — the photo's version of each customer who has one kept (`faceVersions`). */
  readonly photos?: ReadonlyMap<string, string>;
  /** Rule 168 — the group the list is filtered to. */
  readonly show?: ContactsShow;
};

export type ContactsFlash =
  | 'added' | 'attested' | 'suppressed' | 'archived' | 'failed' | IdentityError;

const asChannel = (v: unknown): ContactChannel | null =>
  CONTACT_CHANNELS.find((c) => c === v) ?? null;
const asReason = (v: unknown): SuppressionReason | null =>
  SUPPRESSION_REASONS.find((r) => r === v) ?? null;

export async function loadContacts(
  db: Db, businessIdRaw: string, templateState: TemplateState = 'none',
): Promise<ContactsView> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { contacts: [], outreach: new Map(), satisfied: satisfiedRequirements(templateState, null, new Date()) };
  return withTenantTx(db, bid.value, async (tx) => {
    const contacts = await listContacts(tx, bid.value);
    return {
      contacts,
      photos: await faceVersions(tx, contacts.flatMap((c) => (c.clientId ? [c.clientId] : []))),
      outreach: await outreachEnabled(tx, bid.value),
      // G14 — with the DOMAIN, so this page and the connections page answer
      // "may she write to someone who never wrote first?" the same way. Without
      // it, a verified domain read as unverified here and the requirement she
      // had already met stayed on her list.
      satisfied: satisfiedRequirements(templateState, await sendingDomain(tx, bid.value), new Date()),
    };
  });
}

export async function addContactFrom(db: Db, businessIdRaw: string, form: {
  channel?: unknown; identity?: unknown; name?: unknown; company?: unknown; by: string;
}): Promise<ContactsFlash> {
  const bid = parseBusinessId(businessIdRaw);
  const channel = asChannel(form.channel);
  if (!bid.ok || !channel) return 'failed';

  const identity = normalizeIdentity(channel, typeof form.identity === 'string' ? form.identity : null);
  if (!identity.ok) return identity.error;

  const text = (v: unknown): string | null => {
    const s = typeof v === 'string' ? v.trim() : '';
    return s === '' ? null : s.slice(0, 120);
  };
  await withTenantTx(db, bid.value, (tx) => addContact(tx, bid.value, {
    channel, identity: identity.value,
    displayName: text(form.name), company: text(form.company), createdBy: form.by,
  }));
  return 'added';
}

/**
 * SHE SAYS SO, AND HER NAME GOES ON IT.
 *
 * Refused outright when the identity is already suppressed. Not because the
 * gate would catch it later — it would — but because a page that accepts an
 * attestation it knows is void teaches her that the record means something it
 * does not.
 */
export async function attestConsent(db: Db, businessIdRaw: string, form: {
  channel?: unknown; identity?: unknown; note?: unknown; by: string;
}): Promise<ContactsFlash> {
  const bid = parseBusinessId(businessIdRaw);
  const channel = asChannel(form.channel);
  if (!bid.ok || !channel) return 'failed';
  const identity = normalizeIdentity(channel, typeof form.identity === 'string' ? form.identity : null);
  if (!identity.ok) return identity.error;

  return withTenantTx(db, bid.value, async (tx) => {
    const state = await contactability(tx, bid.value, channel, identity.value);
    if (state.suppression) return 'failed';
    await recordConsent(tx, bid.value, {
      channel, identity: identity.value, evidence: 'owner_attestation',
      note: typeof form.note === 'string' && form.note.trim() ? form.note.trim().slice(0, 200) : null,
      recordedBy: form.by,
    });
    return 'attested';
  });
}

/** NEVER AGAIN. There is no undo, and none is offered. */
export async function suppressIdentity(db: Db, businessIdRaw: string, form: {
  channel?: unknown; identity?: unknown; reason?: unknown; detail?: unknown;
}): Promise<ContactsFlash> {
  const bid = parseBusinessId(businessIdRaw);
  const channel = asChannel(form.channel);
  if (!bid.ok || !channel) return 'failed';
  const identity = normalizeIdentity(channel, typeof form.identity === 'string' ? form.identity : null);
  if (!identity.ok) return identity.error;
  // The page offers one reason, because the one a person can click is the one
  // where a person asked. Bounces and complaints arrive from the channel.
  const reason = asReason(form.reason) ?? 'unsubscribed';

  await withTenantTx(db, bid.value, (tx) => suppress(tx, bid.value, {
    channel, identity: identity.value, reason,
    detail: typeof form.detail === 'string' && form.detail.trim() ? form.detail.trim().slice(0, 200) : null,
  }));
  return 'suppressed';
}

export async function archiveContactById(
  db: Db, businessIdRaw: string, id: string,
): Promise<ContactsFlash> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return 'failed';
  await withTenantTx(db, bid.value, (tx) => archiveContact(tx, bid.value, id));
  return 'archived';
}

/**
 * M42 — would a first message to this person go, if she wrote one now?
 *
 * One call for the list row and for the page that composes the message, so the
 * button she pressed and the page it opened cannot disagree about him.
 *
 * `ceilingReached: false` is not a placeholder: this answers for a list she is
 * reading, and the day's count belongs to the moment a message is actually
 * queued — `writeFirst` asks `outreachFacts`, which counts, and the worker asks
 * again when it sends.
 */
export function reachOf(v: ContactsView, c: ContactRow): ReturnType<typeof gateOutreach> {
  return gateOutreach({
    channel: c.channel, availableHere: CHANNEL_REGISTRY[c.channel].availableHere,
    enabled: v.outreach.get(c.channel) === true,
    satisfied: v.satisfied, consent: c.consent, suppression: c.suppression,
    ceilingReached: false,
  });
}

/** Her own eyes on her own list: the phone in full, not masked — its country code set apart (phase 9, V1-551). */
const shown = (c: { readonly channel: ContactChannel; readonly identity: string }): string =>
  c.channel === 'whatsapp' ? withCallingCode(c.identity) : c.identity;

/** Phase 9 (V1-544) — one page of the list. */
export const CONTACTS_PAGE = 25;

/**
 * PHASE 9 (V1-543, V1-545, V1-555) — EACH PERSON IS FILED UNDER THE ANSWER.
 *
 * The page asks "may a first message go to this person?". Every row used to
 * answer it three times — a green pill for how they came to be here, the
 * channel and the source, and the gate's refusal — and the answer was the
 * refusal, under a heading that promised the opposite. Now the list is grouped
 * by the gate's own answer (`reachOf`), and the reason is said ONCE, at the
 * head of its group; a row says only who someone is and how they came.
 *
 * Writing first from here is by e-mail only (`writeFirst` takes no other
 * channel), so anyone reached on another channel is filed as such, whatever
 * the gate says about the channel.
 */
type Group = 'can' | 'no_consent' | 'outreach_not_enabled' | 'channel_cannot_initiate' | 'outreach_ceiling' | 'reply_only' | 'stopped';
const GROUP_ORDER: readonly Group[] = ['can', 'no_consent', 'outreach_not_enabled', 'channel_cannot_initiate', 'outreach_ceiling', 'reply_only', 'stopped'];

function groupOf(v: ContactsView, c: ContactRow): Group {
  if (c.suppression) return 'stopped';
  if (c.channel !== 'email') return 'reply_only';
  const reach = reachOf(v, c);
  if (reach.ok) return 'can';
  return reach.error === 'suppressed' ? 'stopped' : reach.error;
}

/** The search: a name, a company or a job title as written, a number by its digits, an address as typed. */
function matches(c: ContactRow, q: string): boolean {
  const fold = (x: string | null | undefined) => (x ?? '').normalize('NFKC').toLocaleLowerCase();
  const want = fold(q.trim());
  if (!want) return true;
  const digits = want.replace(/\D/g, '');
  return [c.displayName, c.company, c.title, c.identity].some((x) => fold(x).includes(want))
    || (digits.length >= 3 && c.identity.replace(/\D/g, '').includes(digits));
}

/**
 * Rule 168 (the owner, 2026-12-11: "I didn't understand anything when I checked it. It's just there") — FOLLOW-UPS,
 * redrawn as ONE question asked of every person: can the assistant write to them first? The four doors of the area
 * stand at the top as a strip with their counts (ready to write, they write first, gone quiet, follow-up e-mails); a
 * segmented filter picks a group; the list is one flat table whose third column answers the question, Yes or No and
 * the reason in four words, and whose last column holds the one act that answer allows. No fold explains the page.
 */
export type ContactsShow = 'all' | 'can' | 'no_consent' | 'reply_only' | 'stopped';
export const contactsShowOf = (raw: unknown): ContactsShow =>
  raw === 'can' || raw === 'no_consent' || raw === 'reply_only' || raw === 'stopped' ? raw : 'all';

export function renderContacts(v: ContactsView, locale: Locale, flash: Flash | null): string {
  const q = (v.query ?? '').trim().slice(0, 80);
  const want = v.show ?? 'all';
  const name = assistantName(locale);
  const all = v.contacts.map((c) => ({ c, g: groupOf(v, c) }));
  const searched = all.filter((x) => matches(x.c, q));
  const found = searched.filter((x) => want === 'all' || x.g === want)
    .sort((a, b) => GROUP_ORDER.indexOf(a.g) - GROUP_ORDER.indexOf(b.g));
  const pages = Math.max(1, Math.ceil(found.length / CONTACTS_PAGE));
  const page = Math.min(Math.max(1, Math.floor(v.page ?? 1)), pages);
  const shownNow = found.slice((page - 1) * CONTACTS_PAGE, page * CONTACTS_PAGE);
  const countOf = (g: Group) => all.filter((x) => x.g === g).length;

  const row = (c: ContactRow, g: Group): string => {
    const decision = mayContact({ consent: c.consent, suppression: c.suppression });
    const hidden = `<input type="hidden" name="channel" value="${esc(c.channel)}" />
      <input type="hidden" name="identity" value="${esc(c.identity)}" />`;
    const stopped = g === 'stopped';
    const domain = c.channel === 'email' ? companyDomainOf(c.identity) : null;
    const known = domain ? v.companies?.get(domain) : undefined;
    const line = companyLineHtml(locale, known);
    const company = line ? `<span class="fu-co">${line}</span>`
      : domain && v.canLookUp && !stopped
        ? `<form method="post" action="/app/contacts/lookup" class="inline fu-co">
            <input type="hidden" name="identity" value="${esc(c.identity)}" />
            <button class="fu-link" type="submit">${esc(t(locale, 'contacts.lookup.button'))}</button></form>`
        : '';
    const extra = [c.title, c.company].filter((x): x is string => !!x).map((x) => `<bdi>${esc(x)}</bdi>`).join(' · ');
    const who = c.displayName ?? shown(c);
    const faceHtml = c.clientId
      ? faceLink({ clientId: c.clientId, name: who, photo: v.photos?.get(c.clientId) ?? null }, { size: 'm', label: t(locale, 'buyers.row.card', { who }), className: 'ct-face' })
      : face({ clientId: `${c.channel}:${c.identity}`, name: who }, 'm', 'ct-face');
    // The answer: Yes with its evidence, No with its reason, or stopped since a date.
    // The answer's reason: stopped since a date; else what is on file (evidence, or that nothing is), then what holds them back.
    // Where they came from when nothing is on file ("Found in a search"), then that nothing is.
    const onFile = decision.ok ? t(locale, `contacts.evidence.${decision.value.evidence}` as MessageKey)
      : decision.error.kind === 'suppressed' ? ''
      : [t(locale, `contacts.source.${c.source}` as MessageKey), t(locale, 'contacts.consent.none')].join(' · ');
    const reason = stopped ? (!decision.ok && decision.error.kind === 'suppressed'
        ? `${t(locale, `contacts.reason.${decision.error.reason}` as MessageKey)} · ${t(locale, 'contacts.suppressed.since', { date: show.date(locale, decision.error.at) })}` : '')
      : g === 'reply_only' ? [decision.ok ? onFile : '', t(locale, 'fu.why.reply_only')].filter(Boolean).join(' · ')
      : g === 'can' || g === 'no_consent' ? onFile
      : [onFile, t(locale, `fu.why.${g}` as MessageKey)].filter(Boolean).join(' · ');
    const answer = `<span class="fu-ans ${g === 'can' ? 'is-yes' : stopped ? 'is-stop' : g === 'no_consent' ? 'is-ask' : 'is-no'}">${g === 'can' ? signalMark('ok') : stopped ? signalMark('failed') : todoMark()}<b>${
      esc(t(locale, stopped ? 'fu.stopped' : g === 'can' ? 'fu.yes' : 'fu.no'))}</b>${reason ? `<span>${esc(reason)}</span>` : ''}</span>`;
    const act = stopped ? ''
      : g === 'can' ? `<a class="fu-btn is-go" href="/app/customers/outreach/write?channel=${encodeURIComponent(c.channel)}&amp;identity=${encodeURIComponent(c.identity)}">${esc(t(locale, 'fu.write'))}</a>`
      : !decision.ok ? `<form method="post" action="/app/contacts/consent" class="inline ct-consent">${hidden}
          <button class="fu-btn" type="submit" title="${esc(t(locale, 'contacts.attest.hint'))}">${esc(t(locale, 'contacts.attest.button'))}</button></form>` : '';
    const more = stopped ? '' : `<details class="ct-more fu-more"><summary>${esc(t(locale, 'contacts.more'))}${icon('pick', 'fu-ic')}</summary><div class="fu-menu">
      <form method="get" action="/app/customers/outreach/suppress" class="inline">${hidden}
        <button type="submit">${esc(t(locale, 'contacts.suppress.button'))}</button></form>
      ${c.id ? `<form method="post" action="/app/contacts/${esc(c.id)}/archive" class="inline">
        <button type="submit" onclick="return confirm(this.dataset.confirm)"
          data-confirm="${esc(t(locale, 'contacts.archive.confirm', { who }))}">${esc(t(locale, 'contacts.archive'))}</button></form>` : ''}</div></details>`;
    return `<li class="ct fu-row ${c.archivedAt ? 'gone' : ''} ${stopped ? 'stopped' : ''}">
      <div class="fu-person">${faceHtml}<div class="fu-id">${c.displayName ? `<bdi class="fu-name">${esc(c.displayName)}</bdi>` : ''}
        <span class="fu-addr"><bdi>${esc(shown(c))}</bdi>${extra ? ` · ${extra}` : ''}</span>${company}</div></div>
      <div class="fu-ch">${channelMark(c.channel, 'fu-chm')}<span>${esc(t(locale, `contacts.channel.${c.channel}` as MessageKey))}</span></div>
      <div class="fu-answer">${answer}</div>
      <div class="fu-acts">${act}${more}</div>
    </li>`;
  };

  const href = (o: { show?: ContactsShow; page?: number }) => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    const sh = o.show ?? want;
    if (sh !== 'all') qs.set('show', sh);
    if (o.page && o.page > 1) qs.set('page', String(o.page));
    return `/app/customers/outreach${qs.size ? `?${esc(qs.toString())}` : ''}`;
  };
  const position = t(locale, 'buyers.page.position', {
    from: show.count(locale, (page - 1) * CONTACTS_PAGE + 1),
    to: show.count(locale, (page - 1) * CONTACTS_PAGE + shownNow.length),
    total: show.count(locale, found.length),
  });
  const pager = pages > 1 ? `<nav class="pager" aria-label="${esc(t(locale, 'buyers.page.nav'))}">
      ${page > 1 ? back(href({ page: page - 1 }), t(locale, 'buyers.page.prev')) : ''}
      <span class="caption muted">${esc(position)}</span>
      ${page < pages ? deeper(href({ page: page + 1 }), t(locale, 'buyers.page.next')) : ''}
    </nav>` : '';

  // The four doors, with their counts: two groups of this list, then Gone quiet and the follow-up e-mails.
  const lane = (hrefTo: string, label: string, hint: string, n: number | null, tone: string, current = false) =>
    `<a class="fu-lane ${tone}" href="${hrefTo}"${current ? ' aria-current="true"' : ''}><span class="fu-lane-h">${esc(label)}${GO}</span>${
      n === null ? '' : `<span class="fu-lane-n">${esc(show.count(locale, n))}</span>`}<span class="fu-lane-p">${esc(hint)}</span></a>`;
  const lanes = `<nav class="fu-lanes" aria-label="${esc(t(locale, 'customers.followups'))}">
    ${lane(href({ show: 'can', page: 1 }), t(locale, 'fu.can'), t(locale, 'fu.can.hint'), countOf('can'), 'is-yes', want === 'can')}
    ${lane(href({ show: 'reply_only', page: 1 }), t(locale, 'fu.wait'), t(locale, 'fu.wait.hint'), countOf('reply_only'), 'is-no', want === 'reply_only')}
    ${lane('/app/inbox?filter=quiet', t(locale, 'fu.quiet'), t(locale, 'fu.quiet.hint'), null, 'is-quiet')}
    ${lane('/app/customers/outreach/sequences', t(locale, 'fu.plans'), t(locale, 'fu.plans.hint'), null, 'is-plan')}
  </nav>`;
  const tabs: readonly [ContactsShow, string][] = [['all', 'fu.all'], ['can', 'fu.can'], ['no_consent', 'fu.ask'], ['reply_only', 'fu.wait'], ['stopped', 'fu.stopped']];
  const tabsHtml = `<nav class="fu-tabs" aria-label="${esc(t(locale, 'contacts.search.label'))}">${tabs.map(([k, label]) => {
    const n = k === 'all' ? all.length : countOf(k);
    return k !== 'all' && k !== want && n === 0 ? '' : `<a href="${href({ show: k, page: 1 })}"${k === want ? ' aria-current="page"' : ''}>${esc(t(locale, label as MessageKey))}<span>${esc(show.count(locale, n))}</span></a>`;
  }).join('')}</nav>`;
  const search = v.contacts.length === 0 ? '' : filterBar({ locale, action: '/app/customers/outreach', cls: 'search fu-search', name: t(locale, 'contacts.search.label'),
      hidden: want === 'all' ? '' : `<input type="hidden" name="show" value="${esc(want)}">`,
      search: { label: t(locale, 'contacts.search.label'), control: `<input type="search" name="q" value="${esc(q)}" placeholder="${esc(t(locale, 'contacts.search.placeholder'))}" />` },
      submit: t(locale, 'verb.search'), clear: q ? { href: '/app/customers/outreach', label: t(locale, 'buyers.search.clear') } : null });
  const head = `<div class="fu-thead" aria-hidden="true"><span>${esc(t(locale, 'fu.col.person'))}</span><span>${esc(t(locale, 'fu.col.channel'))}</span><span>${
    esc(t(locale, 'fu.col.first', { name }))}</span><span></span></div>`;
  // What holds a whole channel back (not switched on, cannot write first, today's limit) is said once, above the rows.
  const held = (['outreach_not_enabled', 'channel_cannot_initiate', 'outreach_ceiling'] as const).filter((g) => all.some((x) => x.g === g));
  const notes = held.map((g) => `<p class="muted fu-note">${esc(t(locale, `contacts.why.${g}` as MessageKey))}</p>`).join('');
  const list = v.contacts.length === 0
    ? `<div class="empty">${esc(t(locale, 'contacts.empty'))}</div>`
    : found.length === 0
      ? `<div class="empty" role="status">${esc(q ? t(locale, 'buyers.search.none', { q }) : t(locale, 'fu.none'))}</div>`
      : `${notes}<div class="fu-table">${head}<ul class="cts fu-rows">${shownNow.map((x) => row(x.c, x.g)).join('')}</ul></div>${pager}`;

  // Phase 9 (V1-544) — adding someone opens above the list, not 71 rows down.
  const add = `<details class="act-fold fu-add" id="add"><summary class="btn">${esc(t(locale, 'contacts.add.title'))}</summary>
      <form method="post" action="/app/contacts" class="sform">
        ${rowsCard(null, [
          fieldRow({ label: t(locale, 'contacts.add.channel'), forId: 'ct-channel',
            control: `<select id="ct-channel" name="channel">${CONTACT_CHANNELS.map((ch) =>
              `<option value="${ch}">${esc(t(locale, `contacts.channel.${ch}` as MessageKey))}</option>`).join('')}</select>` }),
          fieldRow({ label: t(locale, 'contacts.add.identity'), forId: 'ct-identity',
            control: `<input id="ct-identity" name="identity" required maxlength="120" />` }),
          fieldRow({ label: t(locale, 'contacts.add.name'), forId: 'ct-name', control: `<input id="ct-name" name="name" maxlength="120" />` }),
          fieldRow({ label: t(locale, 'contacts.add.company'), forId: 'ct-company', control: `<input id="ct-company" name="company" maxlength="120" />` }),
          cardActs(`<button class="btn send" type="submit">${esc(t(locale, 'verb.add'))}</button>`),
        ])}
      </form>
    </details>`;

  // Follow-ups belongs to Customers; the shared area wrapper provides the secondary menu.
  return `<div class="customer-tools tool-contacts fu-page">
    ${back('/app/customers', t(locale, 'customers.back'))}
    <header class="fu-head"><div><h1 class="page">${esc(t(locale, 'customers.followups'))}</h1><p class="lede">${esc(t(locale, 'fu.lede', { name }))}</p></div>
      <div class="fu-head-acts"><a class="fu-btn" href="/app/customers/outreach/find">${esc(t(locale, 'prospects.title'))}</a>${add}</div></header>
    ${flashBanner(flash)}
    ${lanes}
    <section class="block fu-list">
      <div class="contacts-toolbar fu-toolbar">${tabsHtml}${search}</div>
      ${list}
    </section></div>`;
}

/**
 * THE SECOND STEP, and the only place in this product that has one.
 *
 * Everything else an owner can do here is reversible — a state she can set
 * again, a contact she can un-archive by adding it back. Suppression is not,
 * by design and on purpose, and the first screenshot of this page showed the
 * consequence: an irreversible action sitting one stray click away on every
 * row of a list of buyers she is actively talking to.
 *
 * So the row's button opens this page and this page does the POST. No script —
 * the sentence and a second deliberate press, which is the same thing a
 * confirmation box is for and works with the page turned off.
 *
 * PHASE 9 (V1-557, V1-558, new-12) — it asks the way the product's own dialog
 * asks: the question, what it changes and what it does not (they are still
 * answered when they write — suppression binds only a first message and a
 * follow-up, `gateOutreach`), the act's own words in red, and the way back
 * beside it with the focus, so the reflex lands on going back. Going back is a
 * door, not a button: it changes nothing.
 */
export function renderSuppressConfirm(
  who: { readonly channel: ContactChannel; readonly identity: string; readonly displayName: string | null },
  locale: Locale,
): string {
  const name = who.displayName ?? shown(who);
  return `<div class="customer-tools tool-suppress"><h1 class="page">${esc(t(locale, 'contacts.suppress.title', { who: name }))}</h1>
    <p class="outreach-recipient">${esc(t(locale, `contacts.channel.${who.channel}` as MessageKey))} · <bdi>${esc(shown(who))}</bdi></p>
    <section class="block">
      <p>${esc(t(locale, 'contacts.suppress.hint'))}</p>
      <form method="post" action="/app/contacts/suppress" class="confirm">
        <input type="hidden" name="channel" value="${esc(who.channel)}" />
        <input type="hidden" name="identity" value="${esc(who.identity)}" />
        <button class="btn danger" type="submit">${esc(t(locale, 'contacts.suppress.confirm'))}</button>
        <a class="back" href="/app/customers/outreach" autofocus>${BACK}${esc(t(locale, 'contacts.suppress.cancel'))}</a>
      </form>
    </section></div>`;
}

/**
 * C4.a — THE FIRST MESSAGE, written on its own page.
 *
 * A subject and a body, because a mail is both and neither is invented for her
 * (`subject_missing` refuses a row without one). The hint above the form says
 * the three things that are true of every first message and that she should
 * know before pressing send, not after: it is in her name, it carries a way for
 * him to stop hearing from her, and it counts against her day.
 *
 * GOING BACK IS NOT THE PRIMARY BUTTON HERE, unlike the suppression page. That
 * page asks her to confirm something permanent; this one is the thing she came
 * to do, and the button that does it is the one her reflex should land on.
 *
 * The route renders this only after `gateOutreach` has said yes for this buyer,
 * so the page never offers a send it already knows will be refused.
 */
export function renderWriteFirst(
  who: { readonly channel: ContactChannel; readonly identity: string; readonly displayName: string | null },
  locale: Locale,
  opts: {
    /** What she had typed, kept when the page comes back to her. */
    readonly draft?: { readonly subject: string; readonly body: string };
    readonly flash?: Flash | null;
  } = {},
): string {
  const name = who.displayName ?? shown(who);
  const draft = opts.draft ?? { subject: '', body: '' };
  return `<div class="customer-tools tool-write"><h1 class="page">${esc(t(locale, 'contacts.write.title', { who: name }))}</h1>
    <p class="outreach-recipient">${esc(t(locale, `contacts.channel.${who.channel}` as MessageKey))} · <bdi>${esc(shown(who))}</bdi></p>
    ${flashBanner(opts.flash ?? null)}
    <section class="block">
      <form method="post" action="/app/contacts/write" class="wform">
        <input type="hidden" name="channel" value="${esc(who.channel)}" />
        <input type="hidden" name="identity" value="${esc(who.identity)}" />
        <label class="fld"><span class="muted">${esc(t(locale, 'contacts.write.subject'))}</span>
          <input name="subject" dir="auto" required maxlength="200" value="${esc(draft.subject)}" /></label>
        <label class="fld"><span class="muted">${esc(t(locale, 'contacts.write.body'))}</span>
          <textarea name="body" dir="auto" required maxlength="5000" rows="10">${esc(draft.body)}</textarea></label>
        <p class="muted write-scope">${esc(t(locale, 'contacts.write.hint'))}</p>
        <div class="wact">
          <button class="btn send" type="submit">${esc(t(locale, 'contacts.write.send'))}</button>
          ${back('/app/customers/outreach', t(locale, 'contacts.write.cancel'))}
        </div>
      </form>
    </section></div>`;
}
