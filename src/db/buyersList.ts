import { CHANNEL_REGISTRY } from '../core/channel/registry.js';
import { sql, type RawBuilder } from 'kysely';
import type { Tx } from './client.js';
import { WAITING_HUMAN_AGENT, OWNER_AGENT } from '../core/conversation/ownership.js';
import { SPEND_STATUSES } from './customerValue.js';
import { PRICE_GIVEN } from './quotesGiven.js';
import { STAGE_OF_CONVERSATION, type Stage } from './customerStage.js';
import { isPositive, moneyFromRow, type Money } from '../core/types/money.js';
import { IS_SNOOZED, IS_DONE, IS_SET_ASIDE } from './conversationShelf.js';
import { IS_NOT_CUSTOMER } from './notCustomers.js';
import { SOLVED_AFTER_DAYS } from '../core/report/support.js';

/**
 * A — Buyers and Customers are ONE list (the owner's decision 5, 2026-09-28;
 * `docs/architecture/IA-PROPOSAL.md` §A). Two pages listed the same people: Buyers ordered
 * them by who needs the owner and stopped at fifty; Customers searched them
 * and stopped at a hundred. This is the one read both became — every
 * conversation of the workspace, in the order the Buyers page groups them,
 * searchable, and paged so that nobody is left behind a cap.
 *
 * THE ORDER IS THE GROUPS. The page groups rows under "asked for their data to
 * be deleted", "needs you", "you are handling" and "{name} is handling", in
 * that order. `LIST_RANK` below ranks by exactly those groups, with the same
 * predicates the page groups by, so a page is always a run of whole groups
 * and a buyer who needs the owner can never sit behind one who does not.
 * A9's `limit 50` ranked a conversation handed to a NAMED person with the
 * assistant's own; with paging that would have put "you are handling" on
 * page three. Within a group: waiting for a person before a reply waiting for
 * review; a buyer who wrote last (nothing has answered them) before the rest;
 * then the newest first.
 *
 * PAGING IS BY KEYSET, never by offset — the transcript's rule (`transcript.ts`),
 * for the transcript's reason: an offset shifts under every message that
 * arrives while the owner reads, and shows one buyer twice or loses one at the
 * boundary. The key is (rank, newest message, id), the id breaking ties, so
 * two conversations stamped with the same instant sort the same way on every
 * request. The cursor carries the key itself, not just an id: the row it names
 * may have moved or left the tab since, and the next page must still start
 * exactly where the last one stopped.
 *
 * COUNTS ARE OF EVERYTHING (A9). The tab counts never read the page; the
 * page's own position — "51–100 of 312" — is counted over every row the tab
 * and the search hold, in the same statement that reads the page.
 *
 * THE WARMTH RUN, PHASE 4 (2026-10-03) — ONE CUSTOMER, ONE ROW. The owner:
 * "The customer list and the inbox are one page. One customer, one
 * conversation, one row." A customer who wrote on two channels has two
 * conversations and is still one row. The row stands for the customer and
 * opens ONE conversation: the one that needs the owner most (the best rank
 * below), else their newest. Its place in the list is that rank and the
 * customer's last contact on any of their conversations. Counts are of
 * customers too, so the rail's number, the tabs and "51–100 of 312" count the
 * same people the rows show.
 *
 * TWO LENSES ON THE SAME LIST (`BuyersLens`): "waiting now", the order above
 * (who needs the owner first, then the newest contact), and "matters most",
 * by what each customer has spent (`customerValue.ts`'s SPENT, in SQL below),
 * then — phase 9 of the warmth run (w4-customers-04) — those with nothing
 * spent by the price they were last given (`QUOTED`, `PRICE_GIVEN`), the
 * biggest first, then by newest contact. Without the second tier the lens
 * was one row and then "Waiting now" without its groups. Each lens pages by
 * its own keyset, its cursor carrying its own key.
 */

/** How many rows a page shows. The old window's size: the page reads the same, it only stops dropping people. */
export const BUYERS_PAGE = 50;

export type BuyersFilter = 'personal' | 'drafts' | 'expired' | 'pending' | 'all' | 'blocked' | 'mine' | 'deletion' | 'quiet' | 'assistant' | 'team' | 'snoozed' | 'done' | 'notcustomers' | 'unassigned' | 'customer';

/** The two orders of the one list (phase 4): who is waiting now, and who matters most by what they spent. */
export type BuyersLens = 'waiting' | 'value';

/** The lens an address asks for: `lens=value`, or the default. Anything else is the default. */
export const lensOf = (raw: unknown): BuyersLens => (raw === 'value' ? 'value' : 'waiting');

/**
 * 0076 — a deletion request noted from this conversation, still waiting for
 * the owner's decision. It needs the owner whoever holds the conversation —
 * handing it back to the assistant does not answer it.
 */
export const DELETION_WAITING = sql<boolean>`exists (select 1 from deletion_asks a
  where a.conversation_id = c.id and a.state = 'waiting')`;

/**
 * 0080 — a customer said yes to an order, and it waits for the owner's tap.
 * Nothing was confirmed or sent until the owner decides; it leads the list.
 */
export const ORDER_WAITING = sql<boolean>`exists (select 1 from order_proposals op
  where op.conversation_id = c.id and op.state = 'pending')`;

/**
 * A9 — "needs a person", in SQL, so no window can hide one: a pending draft,
 * an `assigned_to` that is not null (the waiting sentinel, or a named person
 * a conversation was handed to under G12), or a deletion request waiting.
 * The same rule the page's groups apply; the "Needs you" tab and its count
 * select with it.
 */
/**
 * Jury fix C1 (2026-12-01, DESK-1) — a customer nobody answered: the conversation's newest message is theirs, it is
 * open, the assistant holds it (nobody here does) and it is not set aside. It needs a person from the first minute,
 * question mark or not: until this, such a customer sat under "With your assistant" and, three days on, under "Gone
 * quiet", while "Needs you" did not count them. A reply, a draft, a hand-over or Done takes them out. The owner's
 * own test conversations never count (as everywhere else).
 */
export const UNANSWERED = sql<boolean>`(c.assigned_to is null and c.is_active and not c.owner_testing and not ${IS_SET_ASIDE}
  and coalesce((select m.direction = 'inbound' from messages m where m.conversation_id = c.id
                 order by m.sent_at desc, m.id desc limit 1), false))`;

// Jury fix C7 (0248) — a sender set aside as spam, blocked or not a customer needs nobody; only a deletion request
// still waiting reaches the owner whoever wrote it (rule 18).
export const NEEDS_OWNER = sql<boolean>`((not ${IS_NOT_CUSTOMER} and (c.assigned_to is not null
  or exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending')
  or ${UNANSWERED} or ${ORDER_WAITING})) or ${DELETION_WAITING})`;

/**
 * Phase 9 (V1-163) — the same, as one reader sees it: a conversation a
 * COLLEAGUE holds is theirs, not this reader's "Needs you" (it sits under
 * "Your team is handling" on All). Waiting for a person, or held by the reader,
 * still counts; with no reader known, everyone's — as before.
 */
export const needsOwnerFor = (viewerId?: string): RawBuilder<boolean> => viewerId === undefined ? NEEDS_OWNER
  : sql<boolean>`((not ${IS_NOT_CUSTOMER} and ((c.assigned_to is not null and (c.assigned_to = ${WAITING_HUMAN_AGENT} or ${heldBy(viewerId)}))
  or (c.assigned_to is null and exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending'))
  or ${UNANSWERED} or ${ORDER_WAITING})) or ${DELETION_WAITING})`;

/**
 * M22 — holding a message that never reached the buyer, in the last week.
 */
export const IS_BLOCKED = sql<boolean>`exists (
  select 1 from outbound_messages o
   where o.conversation_id = c.id and o.status = 'canceled'
     and o.cancel_reason is not null
     and o.created_at > now() - make_interval(days => 7))`;

/**
 * The reader holds it: by their own id, or — for the owner — by the sentinel
 * a take-over writes when nobody is named (`OWNER_AGENT`, echo.ts and
 * takeover.ts). The conversation page reads it the same way (`holderLabel`).
 * The owner is read from `people`, so the id alone is enough here.
 */
const heldBy = (viewerId: string): RawBuilder<boolean> => sql<boolean>`(c.assigned_to = ${viewerId}
  or (c.assigned_to = ${OWNER_AGENT} and (${viewerId} = ${OWNER_AGENT}
      or exists (select 1 from people p where p.id::text = ${viewerId} and p.is_owner))))`;

/** Held by someone here, as opposed to waiting for anyone. */
const HELD_BY_A_PERSON = sql<boolean>`(c.assigned_to is not null and c.assigned_to <> ${WAITING_HUMAN_AGENT})`;

/**
 * Rule 181 — a case waiting for the customer: open, not set aside, nobody waited on (no hand-over waiting, no reply
 * waiting for review), our word is the newest, and less than `SOLVED_AFTER_DAYS` old (past that the case is solved).
 */
export const WAITING_CUSTOMER = sql<boolean>`(c.is_active and not c.owner_testing and not ${IS_SET_ASIDE}
  and c.assigned_to is distinct from ${WAITING_HUMAN_AGENT}
  and not exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending')
  and coalesce((select m.direction = 'outbound' and m.sent_at > now() - make_interval(days => ${SOLVED_AFTER_DAYS})
                  from messages m where m.conversation_id = c.id order by m.sent_at desc, m.id desc limit 1), false))`;

// Use the inbound clock on this conversation only. A linked channel cannot extend it.
export const WINDOW_EXPIRED = sql<boolean>`(case c.channel::text
  ${sql.join(Object.entries(CHANNEL_REGISTRY).flatMap(([channel, capability]) =>
    capability.replyWindowHours === null ? [] : [sql`when ${channel} then not exists (
      select 1 from messages m where m.conversation_id = c.id and m.direction = 'inbound'
        and m.sent_at > now() - make_interval(hours => ${capability.replyWindowHours}))`]), sql` `)}
  else false end)`;

const REVIEWABLE = sql<boolean>`(c.assigned_to is null and not ${IS_NOT_CUSTOMER}
  and not ${ORDER_WAITING} and not ${DELETION_WAITING}
  and exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending')
  and not ${WINDOW_EXPIRED})`;

/** Which rows a tab holds, decided BEFORE any page is cut. 'mine' with no viewer is nobody's. */
export const eligibleFor = (filter: BuyersFilter, viewerId?: string): RawBuilder<boolean> =>
  // Jury fix C7 (0248) — a sender set aside is in their own view ("Not customers") and in no other, except where a
  // deletion request of theirs still waits ("Needs you", rule 18).
  filter === 'personal' ? sql<boolean>`(${needsOwnerFor(viewerId)} and not ${REVIEWABLE} and (not ${WINDOW_EXPIRED} or ${ORDER_WAITING} or ${DELETION_WAITING}))`
    : filter === 'drafts' ? REVIEWABLE
    : filter === 'expired' ? sql<boolean>`(${needsOwnerFor(viewerId)} and ${WINDOW_EXPIRED} and not ${ORDER_WAITING} and not ${DELETION_WAITING})`
    : filter === 'notcustomers' ? IS_NOT_CUSTOMER
    : filter === 'pending' ? needsOwnerFor(viewerId)
    : sql<boolean>`(not ${IS_NOT_CUSTOMER} and ${eligibleBeside(filter, viewerId)})`;
const eligibleBeside = (filter: BuyersFilter, viewerId?: string): RawBuilder<boolean> =>
  filter === 'pending' ? needsOwnerFor(viewerId)
    : filter === 'blocked' ? IS_BLOCKED
    : filter === 'mine' ? (viewerId ? sql<boolean>`(${heldBy(viewerId)} and not ${IS_SET_ASIDE})` : sql<boolean>`false`)
    // Jury fix C9 (DESK-4, DESK-M2) — needs a person, and no person here holds it: waiting for anyone.
    : filter === 'unassigned' ? sql<boolean>`(${NEEDS_OWNER} and (c.assigned_to is null or c.assigned_to = ${WAITING_HUMAN_AGENT}))`
    : filter === 'deletion' ? DELETION_WAITING
    // 0245 — set aside: out of every view but its own and the ones that say the owner is needed.
    : filter === 'snoozed' ? IS_SNOOZED
    : filter === 'done' ? IS_DONE
    : filter === 'customer' ? WAITING_CUSTOMER
    // The Inbox's views (2026-11-05). A person here holds it: the reader's own too, and the owner's.
    : filter === 'team' ? sql<boolean>`(${HELD_BY_A_PERSON} and not ${IS_SET_ASIDE})`
    // The assistant's, and open: a conversation that closed is nobody's now.
    : filter === 'assistant' ? sql<boolean>`(c.assigned_to is null and c.is_active and not ${needsOwnerFor(viewerId)} and not ${IS_SET_ASIDE})`
    // ('quiet' is every row: who has gone quiet is `readAttention`'s verdict, read in JS, and `among` names them.)
    : sql<boolean>`(not ${IS_SET_ASIDE})`;

/**
 * The group, and the place in it. Read with `lm` = the conversation's newest
 * message. 0 an order waiting for the owner's tap (0080) · 1 asked for
 * deletion · 2 needs a person: waiting for one, a reply waiting for review, or
 * a customer nobody answered (jury fix C1/C2: one group, so the longest wait
 * leads it whatever the reason) · 3–4 a person here holds it (the customer
 * wrote last, then the rest) · 5 the assistant's. Ranks 0–2 are ordered by how
 * long the customer has waited, the longest first (`WAITING_RANKS`); the rest by
 * their newest contact. `renderInboxList` groups by the same predicates.
 */
const LIST_RANK = sql<number>`(case
  when ${ORDER_WAITING} then 0
  when ${DELETION_WAITING} then 1
  when c.assigned_to = ${WAITING_HUMAN_AGENT} then 2
  when exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending') then 2
  when c.assigned_to is not null then (case when lm.direction = 'inbound' then 3 else 4 end)
  when lm.direction = 'inbound' and c.is_active and not ${IS_SET_ASIDE} then 2
  else 5 end)`;

/** Jury fix C2 — the ranks ordered by the wait, the longest first. */
const WAITING_RANKS = 2;

/**
 * Jury fix C2 (DESK-11) — since when the customer has waited in this conversation: their first message after our
 * last one (none of ours: their first). Null when the newest word is ours. Microseconds since 1970.
 */
export const WAITING_SINCE = sql<Date | null>`(select min(m.sent_at)
   from messages m where m.conversation_id = c.id and m.direction = 'inbound'
    and m.sent_at > coalesce((select max(o.sent_at) from messages o where o.conversation_id = c.id and o.direction = 'outbound'), '-infinity'::timestamptz))`;
const WAITING_SINCE_US = sql<string | null>`(extract(epoch from ${WAITING_SINCE}) * 1000000)::bigint`;

/**
 * WHAT A SEARCH READS, and nothing else:
 *
 *  - the buyer's name, as the owner sees it (`clients.display_name`) — the
 *    thing she remembers them by, and the one the brief requires;
 *  - their address on their channel — the phone number, the e-mail, the
 *    handle (`clients.phone`, `clients.email`, `client_channels`) — because
 *    a number is often all an owner has ("who is +971 50…?"). Typed with
 *    spaces, dashes or a plus, a number is matched on its digits alone;
 *  - the product the conversation is about, in either language — Customers'
 *    search promised "a buyer or product", and a buyer is often remembered by
 *    what they asked for.
 *
 * NOT the messages. Every word ever written is a different question (and
 * one only a full-text index answers well, which is a migration); a row
 * matched by a sentence buried in last month's messages would show a preview
 * without the word, and read as a wrong answer. No index is added: the match
 * runs inside the tenant's own rows, as the Customers search did.
 */
const likeEscape = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function matching(q: string): RawBuilder<boolean> {
  if (q === '') return sql<boolean>`true`;
  const pattern = `%${likeEscape(q)}%`;
  const digits = q.replace(/[\s()+\-./]/g, '');
  const byDigits = /^[0-9]{4,}$/.test(digits)
    ? sql`
       or regexp_replace(coalesce(cl.phone, ''), '[^0-9]', '', 'g') like ${`%${digits}%`}
       or exists (select 1 from client_channels cd where cd.client_id = c.client_id
                   and regexp_replace(cd.channel_user_id, '[^0-9]', '', 'g') like ${`%${digits}%`})`
    : sql``;
  return sql<boolean>`(cl.display_name ilike ${pattern}
       or cl.phone ilike ${pattern} or cl.email ilike ${pattern}
       or exists (select 1 from client_channels cc where cc.client_id = c.client_id
                   and cc.channel_user_id ilike ${pattern})
       or p.name ilike ${pattern} or p.name_zh ilike ${pattern}
       -- S2 (0196) — a label the buyer carries, by its name.
       or exists (select 1 from buyer_labels bl join labels lb on lb.id = bl.label_id
                   where bl.client_id = c.client_id and bl.removed_at is null and lb.archived_at is null and lb.name ilike ${pattern})${byDigits})`;
}

/** S2 (0196) — only the buyers carrying this label now (a label archived narrows to nobody). */
const carrying = (label: string | null | undefined): RawBuilder<boolean> => (label
  ? sql<boolean>`exists (select 1 from buyer_labels bl join labels lb on lb.id = bl.label_id
      where bl.client_id = c.client_id and bl.label_id = ${label}::uuid and bl.removed_at is null and lb.archived_at is null)`
  : sql<boolean>`true`);

/** Only conversations at this stage (the Inbox's filter). */
const atStage = (stage: Stage | null | undefined): RawBuilder<boolean> => (stage
  ? sql<boolean>`${STAGE_OF_CONVERSATION} = ${stage}` : sql<boolean>`true`);

/**
 * Jury fix C3 (DESK-13) — the channels a conversation can be on, as stored, and the Inbox's channel filter. A word
 * that is not one of them is no filter.
 */
export const INBOX_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'email', 'web_chat', 'telegram', 'tiktok', 'tiktok_shop'] as const;
export type InboxChannel = (typeof INBOX_CHANNELS)[number];
export const channelOf = (raw: unknown): InboxChannel | null =>
  typeof raw === 'string' && (INBOX_CHANNELS as readonly string[]).includes(raw) ? raw as InboxChannel : null;
const onChannel = (channel: InboxChannel | null | undefined): RawBuilder<boolean> => (channel
  ? sql<boolean>`c.channel = ${channel}` : sql<boolean>`true`);

/** The channels this workspace's conversations are on, in the list's fixed order. */
export async function channelsInUse(tx: Tx): Promise<readonly InboxChannel[]> {
  const on = new Set((await sql<{ channel: string }>`select distinct channel from conversations`.execute(tx)).rows.map((r) => r.channel));
  return INBOX_CHANNELS.filter((c) => on.has(c));
}

/** Only these customers: the views whose verdict is read in JS. */
const amongClients = (ids: readonly string[] | undefined): RawBuilder<boolean> => (ids
  ? sql<boolean>`c.client_id = any(${[...ids]}::uuid[])` : sql<boolean>`true`);

/** A search as it may be used: one line, trimmed, and not a page long. */
export const searchOf = (raw: unknown): string =>
  typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, 80) : '';

/**
 * Where one customer sits in the order. "Waiting now": their rank (the best
 * of their conversations'), their last contact in microseconds since 1970
 * (null: no message yet — those sort last in their rank), and the customer's
 * id. "Matters most": what they have spent (a decimal as Postgres writes it;
 * nothing spent is 0), the price they were last given when they spent
 * nothing (0 otherwise), the same last contact, and the id.
 */
export type ListKey =
  | { readonly lens: 'waiting'; readonly rank: number; readonly at: string | null; readonly id: string }
  | { readonly lens: 'value'; readonly spent: string; readonly quoted: string; readonly at: string | null; readonly id: string };

/**
 * `<rank>_<µs or n>_<id>` for "waiting now"; `v<spent>_q<given>_<µs or n>_<id>`
 * for "matters most" — digits, a point, hex, hyphens, underscores and three letters,
 * nothing a URL percent-encodes, so no `%` reaches the page (the transcript
 * cursor's rule). Microseconds, not milliseconds: the bound is the stored
 * stamp to the microsecond, or two messages inside one millisecond could put
 * the boundary between them twice. The spend is written exactly as stored
 * (two decimals), so the next page starts at exactly that amount.
 */
export const encodeListKey = (k: ListKey): string =>
  k.lens === 'waiting' ? `${k.rank}_${k.at ?? 'n'}_${k.id}` : `v${k.spent}_q${k.quoted}_${k.at ?? 'n'}_${k.id}`;

const AT = '(n|0|-?[1-9][0-9]{0,17})';
const ID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
// The ranks LIST_RANK can give: 0–5, plus 6 for a pending conversation that cannot take a reply (jury fix C2; 0–7 before, still read so an old cursor is a place, not an error).
const WAITING_KEY = new RegExp(`^([0-7])_${AT}_${ID}$`);
// An amount as Postgres writes a numeric: no exponent, no grouping, a point.
const AMOUNT = '(-?(?:0|[1-9][0-9]{0,19})(?:\\.[0-9]{1,6})?)';
// Phase 9 — what they spent, then the price they were last given (0 for a customer who spent, or was given none).
const VALUE_KEY = new RegExp(`^v${AMOUNT}_q${AMOUNT}_${AT}_${ID}$`);

/**
 * Exactly the shape `encodeListKey` writes for THIS lens, or null — and null
 * reads as the first page. A cursor from the other lens is not this lens's
 * place: it is the first page too.
 */
export function parseListKey(lens: BuyersLens, raw: unknown): ListKey | null {
  if (typeof raw !== 'string') return null;
  if (lens === 'waiting') {
    const m = WAITING_KEY.exec(raw);
    return m ? { lens, rank: Number(m[1]), at: m[2] === 'n' ? null : m[2]!, id: m[3]! } : null;
  }
  const m = VALUE_KEY.exec(raw);
  return m ? { lens, spent: m[1]!, quoted: m[2]!, at: m[3] === 'n' ? null : m[3]!, id: m[4]! } : null;
}

/** Within one rank (or one amount): `at desc nulls last, id desc`, after `k`. */
const laterIn = (k: ListKey): RawBuilder<boolean> => k.at === null
  ? sql<boolean>`(at_us is null and id < ${k.id}::uuid)`
  : sql<boolean>`(at_us < ${k.at}::bigint or at_us is null or (at_us = ${k.at}::bigint and id < ${k.id}::uuid))`;
/** …and before `k`. */
const earlierIn = (k: ListKey): RawBuilder<boolean> => k.at === null
  ? sql<boolean>`(at_us is not null or id > ${k.id}::uuid)`
  : sql<boolean>`(at_us > ${k.at}::bigint or (at_us = ${k.at}::bigint and id > ${k.id}::uuid))`;

/** Rows AFTER `k` in the lens's order: `rank` up, or `spent` down; then the newest contact. */
const afterKey = (k: ListKey): RawBuilder<boolean> => k.lens === 'waiting'
  ? sql<boolean>`(rank > ${k.rank} or (rank = ${k.rank} and ${laterIn(k)}))`
  : sql<boolean>`(spent < ${k.spent}::numeric or (spent = ${k.spent}::numeric and (quoted < ${k.quoted}::numeric
      or (quoted = ${k.quoted}::numeric and ${laterIn(k)}))))`;

/** Rows BEFORE `k` in the same order. */
const beforeKey = (k: ListKey): RawBuilder<boolean> => k.lens === 'waiting'
  ? sql<boolean>`(rank < ${k.rank} or (rank = ${k.rank} and ${earlierIn(k)}))`
  : sql<boolean>`(spent > ${k.spent}::numeric or (spent = ${k.spent}::numeric and (quoted > ${k.quoted}::numeric
      or (quoted = ${k.quoted}::numeric and ${earlierIn(k)}))))`;

/** The lens's order, as `row_number` reads it. */
const ORDER: Readonly<Record<BuyersLens, RawBuilder<unknown>>> = {
  waiting: sql`rank, at_us desc nulls last, id desc`,
  value: sql`spent desc, quoted desc, at_us desc nulls last, id desc`,
};

export type BuyersPage = {
  /** The page's customers, in list order, each with the one conversation its row opens. */
  readonly rows: readonly { readonly clientId: string; readonly conversationId: string }[];
  /** The same rows' conversations, in list order. */
  readonly ids: readonly string[];
  /** Every conversation this tab and this search hold — not the page. */
  readonly total: number;
  /** The page's first and last places in that whole list, from 1; both 0 when there is nothing. */
  readonly from: number;
  readonly to: number;
  /** The cursor for the page after this one; null when this page ends the list. */
  readonly next: string | null;
  /**
   * The page before this one: null when this IS the first page; `cursor` null
   * when the page before is the first, so its door is the list's own address.
   */
  readonly prev: { readonly cursor: string | null } | null;
};

/**
 * What a customer has spent, in SQL: `customerValue.ts`'s SPENT exactly — the
 * orders of theirs that stand (the same SPEND_STATUSES), summed in the
 * currency of their newest one — so the "matters most" order and the number
 * on the row can never disagree. Nothing spent is 0 here (the row shows
 * nothing), so those customers sort after everyone who has spent, by newest.
 */
const SPENT = sql<string>`coalesce((select sum(o.total_value_usd) from orders o
   where o.client_id in (select pr.id from clients pr where pr.person_id = ch.client_id) and o.status = any(${[...SPEND_STATUSES]}::text[])
     and o.currency = (select o2.currency from orders o2
                        where o2.client_id in (select pr.id from clients pr where pr.person_id = ch.client_id) and o2.status = any(${[...SPEND_STATUSES]}::text[])
                        order by coalesce(o2.confirmed_at, o2.created_at) desc limit 1)), 0)`;

/**
 * Phase 9 (w4-customers-04) — the price a customer who has spent nothing was
 * last GIVEN (`PRICE_GIVEN`: not held back, and a line left after it), its
 * total as stored; 0 for a customer who has spent (they are ordered by that)
 * or was given none. "Matters most" orders those with nothing spent by it,
 * and the row shows it (`quotesGiven`).
 */
const QUOTED = sql<string>`coalesce((select q.total_usd from quotes q join conversations cq on cq.id = q.conversation_id
   where cq.client_id in (select pr.id from clients pr where pr.person_id = ch.client_id) and ${PRICE_GIVEN}
   order by q.created_at desc limit 1), 0)`;

/** The price each of these customers was last given (`QUOTED`'s reading), in its own currency. */
export async function lastQuoteGiven(tx: Tx, clientIds: readonly string[]): Promise<ReadonlyMap<string, Money>> {
  if (clientIds.length === 0) return new Map();
  const rows = (await sql<{ client_id: string; total: string; currency: string }>`
    select distinct on (c.client_id) c.client_id::text as client_id, q.total_usd::text as total, q.currency
      from quotes q join conversations c on c.id = q.conversation_id
     where c.client_id = any(${[...clientIds]}::uuid[]) and ${PRICE_GIVEN}
     order by c.client_id, q.created_at desc`.execute(tx)).rows;
  return new Map(rows.flatMap((r) => {
    const m = moneyFromRow(r.total, r.currency);
    return m && isPositive(m) ? [[r.client_id, m] as const] : [];
  }));
}

/**
 * One page of the list. `after` / `before` are whatever the request carried:
 * a malformed cursor is the first page, and so is a cursor past the end of a
 * list that shrank — never an error, and never an empty page while there is
 * someone to show.
 */
export async function readBuyersPage(tx: Tx, o: {
  readonly filter: BuyersFilter; readonly viewerId?: string; readonly q: string;
  readonly lens?: BuyersLens;
  readonly after?: unknown; readonly before?: unknown; readonly size?: number;
  /** S2 — a label's id: only the buyers carrying it. */
  readonly label?: string | null;
  /** The Inbox's stage filter: only conversations at this stage. */
  readonly stage?: Stage | null;
  /** Only these customers (Gone quiet: `readAttention`'s verdict). */
  readonly among?: readonly string[];
  /** Jury fix C3 — only conversations on this channel. */
  readonly channel?: InboxChannel | null;
}): Promise<BuyersPage> {
  const size = o.size ?? BUYERS_PAGE;
  const lens = o.lens ?? 'waiting';
  const after = parseListKey(lens, o.after);
  const before = after ? null : parseListKey(lens, o.before);
  const read = async (bound: RawBuilder<boolean>, backward: boolean) => (await sql<{
    id: string; conversation_id: string; rank: number; spent: string; quoted: string; at_us: string | null; pos: number; total: number;
  }>`
    with conv as (
      -- Every conversation the tab and the search hold, with its rank.
      select c.id, cl.person_id as client_id, ${o.filter === 'pending' ? sql`case when ${WINDOW_EXPIRED} and not ${ORDER_WAITING} and not ${DELETION_WAITING} then 6 else ${LIST_RANK} end` : LIST_RANK} as rank,
             (extract(epoch from lm.sent_at) * 1000000)::bigint as at_us,
             coalesce(${WAITING_SINCE_US}, (extract(epoch from lm.sent_at) * 1000000)::bigint) as wait_us
        from conversations c
        left join clients cl on cl.id = c.client_id
        left join conversation_state cs on cs.conversation_id = c.id
        left join products p on p.id = cs.identified_product_id
        left join lateral (select m.direction, m.sent_at from messages m
                            where m.conversation_id = c.id
                            order by m.sent_at desc, m.id desc limit 1) lm on true
       where ${eligibleFor(o.filter, o.viewerId)} and ${matching(o.q)} and ${carrying(o.label)} and ${atStage(o.stage)} and ${amongClients(o.among)} and ${onChannel(o.channel)}
    ), ch as (
      -- One customer, one row: the conversation that needs the owner most, else their newest. Block P (0244): one
      -- PERSON, one row — every row linked into a person is read as theirs, keyed by the person's main row.
      select distinct on (client_id) client_id, id as conversation_id, rank, wait_us
        from conv
       order by client_id, rank, at_us desc nulls last, id desc
    ), listed as (
      -- The customer's last contact is their newest message on ANY conversation. Jury fix C2: in "waiting now", a row
      -- that needs a person is placed by how long they have waited instead, negated so the order's "desc" puts the
      -- longest wait first and the cursor keeps one shape.
      select ch.client_id as id, ch.conversation_id, ch.rank, ${SPENT} as spent, ${lens === 'value' ? QUOTED : sql`0`} as given,
             (case when ${lens === 'waiting' ? sql`true` : sql`false`} and ch.rank <= ${WAITING_RANKS} and ch.wait_us is not null then -ch.wait_us
              else (select (extract(epoch from max(m.sent_at)) * 1000000)::bigint
                from messages m join conversations c2 on c2.id = m.conversation_id
               where c2.client_id in (select pr.id from clients pr where pr.person_id = ch.client_id)) end) as at_us
        from ch
    ), placed as (
      select id, conversation_id, rank, spent, quoted, at_us,
             (row_number() over (order by ${ORDER[lens]}))::int as pos,
             (count(*) over ())::int as total
        from (
          -- Only a customer who has spent nothing is ordered by the price they were given.
          select id, conversation_id, rank, spent, at_us, (case when spent > 0 then 0 else given end)::numeric as quoted from listed
        ) l0
    )
    select id::text as id, conversation_id::text as conversation_id, rank, spent::text as spent, quoted::text as quoted,
           at_us::text as at_us, pos, total from placed
     where ${bound}
     order by pos ${backward ? sql`desc` : sql`asc`}
     limit ${size}
  `.execute(tx)).rows;

  let rows = after ? await read(afterKey(after), false)
    : before ? (await read(beforeKey(before), true)).reverse()
    : await read(sql<boolean>`true`, false);
  // A stale cursor — the list shrank under it — is the first page, not an empty one.
  if (rows.length === 0 && (after || before)) rows = await read(sql<boolean>`true`, false);

  const first = rows[0];
  const last = rows.at(-1);
  if (!first || !last) return { rows: [], ids: [], total: 0, from: 0, to: 0, next: null, prev: null };
  const key = (r: typeof first): string => encodeListKey(lens === 'waiting'
    ? { lens, rank: r.rank, at: r.at_us, id: r.id }
    : { lens, spent: r.spent, quoted: r.quoted, at: r.at_us, id: r.id });
  return {
    rows: rows.map((r) => ({ clientId: r.id, conversationId: r.conversation_id })),
    ids: rows.map((r) => r.conversation_id),
    total: first.total,
    from: first.pos,
    to: last.pos,
    next: last.pos < last.total ? key(last) : null,
    prev: first.pos <= 1 ? null : { cursor: first.pos - size <= 1 ? null : key(first) },
  };
}

/**
 * A9 — the counts are of EVERYTHING, one pass over the workspace: the four tab
 * counts (with the same fragments the tabs select with, so a count and its
 * tab can never disagree), and how many channels the workspace's
 * conversations are on — one channel named on every row tells the owner
 * nothing (A5's rule for the assistant's name).
 *
 * Phase 4 — of CUSTOMERS, as the rows are: a customer waiting on two
 * channels is one person waiting, one row, one in the count.
 */
export async function readBuyerCounts(tx: Tx, viewerId?: string): Promise<{
  readonly personal: number; readonly drafts: number; readonly expired: number; readonly waiting: number; readonly blocked: number; readonly mine: number;
  readonly deletion: number; readonly channels: number;
  readonly assistant: number; readonly team: number; readonly everyone: number; readonly snoozed: number; readonly done: number;
  readonly notCustomers: number; readonly unassigned: number; readonly customer: number;
}> {
  return (await sql<{ personal: number; drafts: number; expired: number; waiting: number; blocked: number; mine: number; deletion: number; channels: number; assistant: number; team: number; everyone: number; snoozed: number; done: number; notCustomers: number; unassigned: number; customer: number }>`
    select count(distinct cp.person_id) filter (where ${needsOwnerFor(viewerId)})::int as waiting,
           count(distinct cp.person_id) filter (where ${eligibleFor('personal', viewerId)})::int as personal,
           count(distinct cp.person_id) filter (where ${eligibleFor('drafts', viewerId)})::int as drafts,
           count(distinct cp.person_id) filter (where ${eligibleFor('expired', viewerId)})::int as expired,
           count(distinct cp.person_id) filter (where ${eligibleFor('blocked')})::int as blocked,
           count(distinct cp.person_id) filter (where ${eligibleFor('mine', viewerId)})::int as mine,
           count(distinct cp.person_id) filter (where ${DELETION_WAITING})::int as deletion,
           count(distinct c.channel) filter (where not ${IS_NOT_CUSTOMER})::int as channels,
           count(distinct cp.person_id) filter (where ${eligibleFor('assistant', viewerId)})::int as assistant,
           count(distinct cp.person_id) filter (where ${eligibleFor('team', viewerId)})::int as team,
           count(distinct cp.person_id) filter (where ${eligibleFor('all')})::int as everyone,
           count(distinct cp.person_id) filter (where ${eligibleFor('snoozed')})::int as snoozed,
           count(distinct cp.person_id) filter (where ${eligibleFor('done')})::int as done,
           count(distinct cp.person_id) filter (where ${IS_NOT_CUSTOMER})::int as "notCustomers",
           count(distinct cp.person_id) filter (where ${eligibleFor('unassigned', viewerId)})::int as unassigned,
           count(distinct cp.person_id) filter (where ${eligibleFor('customer')})::int as customer
      from conversations c
      -- Block P (0244) — of PERSONS, as the rows are: one person on two linked records is one in the count.
      join clients cp on cp.id = c.client_id`.execute(tx)).rows[0]
    ?? { personal: 0, drafts: 0, expired: 0, waiting: 0, blocked: 0, mine: 0, deletion: 0, channels: 0, assistant: 0, team: 0, everyone: 0, snoozed: 0, done: 0, notCustomers: 0, unassigned: 0, customer: 0 };
}

/**
 * Jury fix C8 (DESK-27, SELLER-25) — WHO WAITS, AT A GLANCE, for Today's head: how many customers need this reader
 * (the "Needs you" tab's own count), since when the longest has waited, and the same split by channel and by the
 * person who holds them ("Unassigned" is `holder: null`). Of persons, like every count of the list.
 */
export type WaitingSummary = {
  readonly total: number;
  readonly oldest: Date | null;
  readonly byChannel: readonly { readonly channel: string; readonly n: number }[];
  readonly byHolder: readonly { readonly holder: string | null; readonly n: number }[];
};
export async function readWaitingSummary(tx: Tx, viewerId?: string): Promise<WaitingSummary> {
  const rows = (await sql<{ person: string; channel: string; holder: string | null; since: Date | null }>`
    select distinct on (cp.person_id) cp.person_id::text as person, c.channel,
           case when c.assigned_to is null or c.assigned_to = ${WAITING_HUMAN_AGENT} then null
                when c.assigned_to = ${OWNER_AGENT} then (select p.name from people p where p.is_owner and p.archived_at is null limit 1)
                else (select p.name from people p where p.id::text = c.assigned_to) end as holder,
           coalesce(${WAITING_SINCE}, c.updated_at) as since
      from conversations c join clients cp on cp.id = c.client_id
     where ${needsOwnerFor(viewerId)}
     order by cp.person_id, coalesce(${WAITING_SINCE}, c.updated_at) asc`.execute(tx)).rows;
  const count = <K>(key: (r: (typeof rows)[number]) => K): { k: K; n: number }[] => {
    const m = new Map<K, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
    return [...m.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
  };
  const times = rows.map((r) => r.since).filter((d): d is Date => d !== null).map((d) => new Date(d).getTime());
  return {
    total: rows.length,
    oldest: times.length ? new Date(Math.min(...times)) : null,
    byChannel: count((r) => r.channel).map(({ k, n }) => ({ channel: k, n })),
    byHolder: count((r) => r.holder).map(({ k, n }) => ({ holder: k, n })),
  };
}
