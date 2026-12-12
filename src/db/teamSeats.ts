import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { OWNER_AGENT, WAITING_HUMAN_AGENT } from '../core/conversation/ownership.js';
import { sniffImage } from '../core/media/sniff.js';
import { firstReplies, median, reportFrame, type ReportPeriod } from './reports.js';
import { IS_SET_ASIDE } from './conversationShelf.js';

/**
 * TEAM SEATS (rule 172, migration 0277; the owner, 2026-12-12: "the owner of the business … can see all of his team
 * members and their contributions … every team member gets a seat").
 *
 * Nothing here records anything new except Done's actor (conversationShelf.ts): every figure is read from what the
 * product already writes with the person who did it — a reply they sent (`owner_reply`), a draft of Nomi's they sent
 * as it was or changed (`draft_resolved`), a take-over, a hand-over, a hand-back, an invoice sent, a note, a close.
 * The owner's own acts may carry the old 'owner' word instead of their person id: both are theirs. The owner's own
 * test conversations never count, as in Reports.
 */

/** The figures the Team page has a column for, one person over one period. */
export type SeatFigures = {
  /** Customers they did something for in the period: replied, sent a draft, took over, handed, closed. */
  readonly customers: number;
  /** Replies that went out from them: typed, or Nomi's draft sent as it was or changed. */
  readonly replies: number;
  /** Nomi's drafts they changed before sending. */
  readonly changed: number;
  /** The median wait of a customer whose first reply in the period was theirs. Null: none. */
  readonly firstReplySeconds: number | null;
  /** Conversations they marked done. */
  readonly closed: number;
};

/** What a person holds right now: open conversations assigned to them, and of those the ones waiting for a reply. */
export type SeatHolding = { readonly holding: number; readonly waiting: number };

export type TeamPeriod = Extract<ReportPeriod, 'today' | 'week' | 'month'>;
export const teamPeriodOf = (raw: unknown): TeamPeriod => (raw === 'today' || raw === 'month' ? raw : 'week');

export type SeatPerson = {
  readonly id: string; readonly name: string; readonly isOwner: boolean; readonly kind: 'team' | 'lead' | 'accountant';
  readonly title: string | null; readonly languages: string | null; readonly photoAt: Date | null;
  readonly lastSeenAt: Date | null; readonly awayUntil: Date | null; readonly addedAt: Date;
};

/** Everyone on the team now (no one archived), owner first, then in the order they joined. */
export async function seatPeople(tx: Tx, B: BusinessId): Promise<readonly SeatPerson[]> {
  return (await sql<SeatPerson>`
    select id::text as id, name, is_owner as "isOwner", kind, title, languages, photo_at as "photoAt",
           last_seen_at as "lastSeenAt", away_until as "awayUntil", created_at as "addedAt"
      from people where business_id = ${B}::uuid and archived_at is null
     order by is_owner desc, created_at, id`.execute(tx)).rows;
}

/** Rule 172 — how many people work the sales side now: the rail draws Team at two or more. */
export async function salesTeamSize(tx: Tx, B: BusinessId): Promise<number> {
  return (await sql<{ n: number }>`select count(*)::int as n from people
     where business_id = ${B}::uuid and archived_at is null and kind <> 'accountant'`.execute(tx)).rows[0]?.n ?? 1;
}


/** Every actor word that is this person: their id, and for the owner the older 'owner'. */
const actorsOf = (p: Pick<SeatPerson, 'id' | 'isOwner'>): string[] => (p.isOwner ? [p.id, OWNER_AGENT] : [p.id]);

/** The events a person's act is written as, with who did it in `payload.actor`. */
const ACT_TYPES = ['owner_reply', 'draft_resolved', 'takeover', 'handed_to', 'resume_ai', 'marked_done', 'invoice_sent'] as const;

type ActRow = { actor: string; type: string; status: string | null; conv: string; at: Date };

async function actsBetween(tx: Tx, B: BusinessId, from: Date, to: Date): Promise<readonly ActRow[]> {
  return (await sql<ActRow>`
    select e.payload->>'actor' as actor, e.type, e.payload->>'status' as status, e.conversation_id::text as conv, e.created_at as at
      from conversation_events e join conversations c on c.id = e.conversation_id
     where e.business_id = ${B}::uuid and e.created_at >= ${from} and e.created_at < ${to}
       and e.type = any(${[...ACT_TYPES]}::text[]) and e.payload ? 'actor' and not c.owner_testing`.execute(tx)).rows;
}

const SENT = new Set(['approved', 'edited']);

/** A person's replies step by step over the period (the Reports chart's steps): typed, and Nomi's drafts they sent. */
export type SeatSeries = { readonly typed: readonly number[]; readonly drafts: readonly number[] };

export type TeamFigures = {
  readonly byPerson: ReadonlyMap<string, SeatFigures>;
  readonly nomi: SeatFigures;
  /** The same span of the period before ("by this time" while the period runs), to say better or worse. */
  readonly before: { readonly byPerson: ReadonlyMap<string, SeatFigures>; readonly nomi: SeatFigures };
  readonly unit: 'hour' | 'day';
  readonly steps: readonly Date[];
  readonly series: ReadonlyMap<string, SeatSeries>;
  readonly nomiSeries: readonly number[];
};

const isSent = (a: Pick<ActRow, 'type' | 'status'>): boolean => a.type === 'owner_reply' || (a.type === 'draft_resolved' && SENT.has(a.status ?? ''));

/** Which step an instant falls in: the last step that starts at or before it. */
const stepOf = (steps: readonly Date[], at: Date): number => {
  let k = -1;
  for (let i = 0; i < steps.length; i++) if (steps[i]!.getTime() <= at.getTime()) k = i;
  return k;
};

/** Each person's figures for the period, by person id; Nomi's own, the assistant's sends alone; the span before; and each one's replies step by step. */
export async function seatFigures(
  tx: Tx, B: BusinessId, people: readonly SeatPerson[], period: TeamPeriod, now: Date = new Date(),
): Promise<TeamFigures> {
  const frame = await reportFrame(tx, B, period, now);
  const owner = people.find((p) => p.isOwner);
  const personOfActor = (actor: string | null): string | null =>
    actor === null ? null : actor === OWNER_AGENT ? owner?.id ?? null : people.some((p) => p.id === actor) ? actor : null;

  const between = async (from: Date, to: Date) => {
    const acts = await actsBetween(tx, B, from, to);
    const firsts = await firstReplies(tx, B, frame.zone, from, to);
    const byPerson = new Map<string, SeatFigures>();
    for (const p of people) {
      const mine = acts.filter((a) => personOfActor(a.actor) === p.id);
      const waits = firsts.filter((f) => f.who !== null && f.secs !== null && personOfActor(f.who) === p.id).map((f) => f.secs!);
      byPerson.set(p.id, {
        customers: new Set(mine.filter((a) => a.type !== 'draft_resolved' || SENT.has(a.status ?? '')).map((a) => a.conv)).size,
        replies: mine.filter(isSent).length,
        changed: mine.filter((a) => a.type === 'draft_resolved' && a.status === 'edited').length,
        firstReplySeconds: median(waits),
        closed: mine.filter((a) => a.type === 'marked_done').length,
      });
    }
    // Nomi: what it sent on its own (auto_sent), to how many customers, and how soon it answered first.
    const sends = (await sql<{ conv: string; at: Date }>`
      select e.conversation_id::text as conv, e.created_at as at
        from conversation_events e join conversations c on c.id = e.conversation_id
       where e.business_id = ${B}::uuid and e.type = 'auto_sent' and e.created_at >= ${from} and e.created_at < ${to}
         and not c.owner_testing`.execute(tx)).rows;
    const nomiWaits = firsts.filter((f) => f.who === 'assistant' && f.secs !== null).map((f) => f.secs!);
    const nomi: SeatFigures = {
      customers: new Set(sends.map((x) => x.conv)).size, replies: sends.length, changed: 0, firstReplySeconds: median(nomiWaits), closed: 0,
    };
    return { acts, sends, byPerson, nomi };
  };
  const nowSpan = await between(frame.from, frame.to);
  const beforeSpan = await between(frame.before.from, frame.before.to);

  const steps = frame.steps;
  const series = new Map<string, SeatSeries>();
  for (const p of people) {
    const typed = steps.map(() => 0), drafts = steps.map(() => 0);
    for (const a of nowSpan.acts) {
      if (personOfActor(a.actor) !== p.id || !isSent(a)) continue;
      const k = stepOf(steps, a.at); if (k < 0) continue;
      if (a.type === 'owner_reply') typed[k]!++; else drafts[k]!++;
    }
    series.set(p.id, { typed, drafts });
  }
  const nomiSeries = steps.map(() => 0);
  for (const x of nowSpan.sends) { const k = stepOf(steps, x.at); if (k >= 0) nomiSeries[k]!++; }
  return {
    byPerson: nowSpan.byPerson, nomi: nowSpan.nomi, before: { byPerson: beforeSpan.byPerson, nomi: beforeSpan.nomi },
    unit: frame.unit, steps, series, nomiSeries,
  };
}

/** What each person holds now: open conversations assigned to them (the owner's older word too), and how many wait. */
export async function seatHoldings(tx: Tx, B: BusinessId, people: readonly SeatPerson[]): Promise<ReadonlyMap<string, SeatHolding>> {
  const rows = (await sql<{ holder: string; holding: number; waiting: number }>`
    select c.assigned_to as holder, count(*)::int as holding,
           count(*) filter (where coalesce((select m.direction = 'inbound' from messages m where m.conversation_id = c.id
                                             order by m.sent_at desc, m.id desc limit 1), false))::int as waiting
      from conversations c
     where c.business_id = ${B}::uuid and c.assigned_to is not null and c.assigned_to <> ${WAITING_HUMAN_AGENT}
       and c.closed_at is null and not c.owner_testing and not ${IS_SET_ASIDE}
     group by c.assigned_to`.execute(tx)).rows;
  const owner = people.find((p) => p.isOwner);
  const out = new Map<string, SeatHolding>();
  for (const r of rows) {
    const id = r.holder === OWNER_AGENT ? owner?.id : r.holder;
    if (!id) continue;
    const was = out.get(id) ?? { holding: 0, waiting: 0 };
    out.set(id, { holding: was.holding + r.holding, waiting: was.waiting + r.waiting });
  }
  return out;
}

/** Customers who wait for anyone at all: handed to "a person" with nobody named. */
export async function waitingForAnyone(tx: Tx, B: BusinessId): Promise<number> {
  return (await sql<{ n: number }>`select count(*)::int as n from conversations c
     where c.business_id = ${B}::uuid and c.assigned_to = ${WAITING_HUMAN_AGENT} and c.closed_at is null
       and not c.owner_testing and not ${IS_SET_ASIDE}`.execute(tx)).rows[0]?.n ?? 0;
}

/** The oldest customer waiting for anyone (handed to "a person", nobody named): the one "Take the oldest" takes. */
export async function oldestWaitingForAnyone(tx: Tx, B: BusinessId): Promise<string | null> {
  return (await sql<{ id: string }>`select c.id::text as id from conversations c
     where c.business_id = ${B}::uuid and c.assigned_to = ${WAITING_HUMAN_AGENT} and c.closed_at is null
       and not c.owner_testing and not ${IS_SET_ASIDE}
     order by (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') asc nulls last, c.id
     limit 1`.execute(tx)).rows[0]?.id ?? null;
}

/** The customers one person holds who wait for a reply, oldest first: what "Move to …" hands on. */
export async function waitingHeldBy(tx: Tx, B: BusinessId, p: Pick<SeatPerson, 'id' | 'isOwner'>, limit = 50): Promise<readonly string[]> {
  return (await sql<{ id: string }>`select c.id::text as id from conversations c
     where c.business_id = ${B}::uuid and c.assigned_to = any(${actorsOf(p)}::text[]) and c.closed_at is null
       and not c.owner_testing and not ${IS_SET_ASIDE}
       and coalesce((select m.direction = 'inbound' from messages m where m.conversation_id = c.id
                      order by m.sent_at desc, m.id desc limit 1), false)
     order by (select max(m.sent_at) from messages m where m.conversation_id = c.id) asc nulls last, c.id
     limit ${limit}`.execute(tx)).rows.map((r) => r.id);
}

/** One thing a person did, for their seat's Activity, newest first. */
export type SeatAct =
  | { readonly kind: 'replied'; readonly at: Date; readonly conv: string; readonly customer: string | null; readonly n: number }
  | { readonly kind: 'draft_sent'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'draft_changed'; readonly at: Date; readonly conv: string; readonly customer: string | null; readonly before: string | null; readonly after: string | null }
  | { readonly kind: 'draft_dropped'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'took_over'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'handed'; readonly at: Date; readonly conv: string; readonly customer: string | null; readonly to: string | null }
  | { readonly kind: 'handed_back'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'closed'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'invoice'; readonly at: Date; readonly conv: string; readonly customer: string | null }
  | { readonly kind: 'note'; readonly at: Date; readonly conv: string; readonly customer: string | null; readonly text: string };

export const SEAT_ACTS = 40;

/** A seat's Activity: the person's latest acts, replies to one customer on one day told once. */
export async function seatActivity(
  tx: Tx, B: BusinessId, p: Pick<SeatPerson, 'id' | 'isOwner'>, zone: string, limit = SEAT_ACTS,
): Promise<readonly SeatAct[]> {
  const actors = actorsOf(p);
  const rows = (await sql<{
    type: string; at: Date; conv: string; customer: string | null; status: string | null; to: string | null;
    before: string | null; after: string | null; n: number;
  }>`
    with acts as (
      select e.type, e.created_at as at, e.conversation_id, e.payload->>'status' as status, e.payload->>'to' as "to",
             e.payload->>'draftId' as draft, 1 as n
        from conversation_events e join conversations c on c.id = e.conversation_id
       where e.business_id = ${B}::uuid and e.type = any(${[...ACT_TYPES].filter((x) => x !== 'owner_reply')}::text[])
         and e.payload->>'actor' = any(${actors}::text[]) and not c.owner_testing
      union all
      -- Replies typed to one customer in one day are one line: "Sent 6 replies to …".
      select 'owner_reply', max(e.created_at), e.conversation_id, null, null, null, count(*)::int
        from conversation_events e join conversations c on c.id = e.conversation_id
       where e.business_id = ${B}::uuid and e.type = 'owner_reply' and e.payload->>'actor' = any(${actors}::text[])
         and not c.owner_testing
       group by e.conversation_id, (e.created_at at time zone ${zone})::date
      union all
      select 'note', n.created_at, n.conversation_id, null, null, null, 1
        from conversation_notes n join conversations c on c.id = n.conversation_id
       where n.business_id = ${B}::uuid and n.written_by = any(${actors}::text[]) and not c.owner_testing
    )
    select a.type, a.at, a.conversation_id::text as conv, cl.display_name as customer, a.status,
           (select p.name from people p where p.id::text = a."to") as "to",
           d.draft_text as before, d.sent_text as after,
           case when a.type = 'note' then (select n.note from conversation_notes n where n.conversation_id = a.conversation_id
                                              and n.created_at = a.at and n.written_by = any(${actors}::text[]) limit 1) end as note,
           a.n
      from acts a join conversations c on c.id = a.conversation_id join clients cl on cl.id = c.client_id
      left join drafts d on a.draft is not null and d.id::text = a.draft
     order by a.at desc limit ${limit}`.execute(tx)).rows as unknown as readonly {
    type: string; at: Date; conv: string; customer: string | null; status: string | null; to: string | null;
    before: string | null; after: string | null; note: string | null; n: number;
  }[];
  const out: SeatAct[] = [];
  for (const r of rows) {
    const base = { at: r.at, conv: r.conv, customer: r.customer };
    switch (r.type) {
      case 'owner_reply': out.push({ kind: 'replied', ...base, n: r.n }); break;
      case 'draft_resolved':
        out.push(r.status === 'edited' ? { kind: 'draft_changed', ...base, before: r.before, after: r.after }
          : r.status === 'approved' ? { kind: 'draft_sent', ...base } : { kind: 'draft_dropped', ...base });
        break;
      case 'takeover': out.push({ kind: 'took_over', ...base }); break;
      case 'handed_to': out.push({ kind: 'handed', ...base, to: r.to }); break;
      case 'resume_ai': out.push({ kind: 'handed_back', ...base }); break;
      case 'marked_done': out.push({ kind: 'closed', ...base }); break;
      case 'invoice_sent': out.push({ kind: 'invoice', ...base }); break;
      case 'note': out.push({ kind: 'note', ...base, text: r.note ?? '' }); break;
    }
  }
  return out;
}

/** A customer a person holds now, for the seat's Customers tab. */
export type SeatCustomer = {
  readonly conv: string; readonly customer: string | null; readonly channel: string;
  readonly lastAt: Date | null; readonly waiting: boolean;
};

export async function seatCustomers(tx: Tx, B: BusinessId, p: Pick<SeatPerson, 'id' | 'isOwner'>, limit = 50): Promise<readonly SeatCustomer[]> {
  return (await sql<SeatCustomer>`
    select c.id::text as conv, cl.display_name as customer, c.channel,
           (select max(m.sent_at) from messages m where m.conversation_id = c.id) as "lastAt",
           coalesce((select m.direction = 'inbound' from messages m where m.conversation_id = c.id
                      order by m.sent_at desc, m.id desc limit 1), false) as waiting
      from conversations c join clients cl on cl.id = c.client_id
     where c.business_id = ${B}::uuid and c.assigned_to = any(${actorsOf(p)}::text[])
       and c.closed_at is null and not c.owner_testing and not ${IS_SET_ASIDE}
     order by waiting desc, "lastAt" desc nulls last limit ${limit}`.execute(tx)).rows;
}

// ── the profile a person writes ───────────────────────────────────────────────────────────────────────────────────

export const TITLE_MAX = 60;
export const LANGUAGES_MAX = 120;
export const PHOTO_MAX_BYTES = 1_048_576;

export type ProfileError = 'title_too_long' | 'languages_too_long';

/** Their own title and languages; an empty field clears it. */
export async function saveSeatProfile(
  tx: Tx, B: BusinessId, personId: string, raw: { readonly title: string; readonly languages: string },
): Promise<'saved' | ProfileError | 'failed'> {
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  const title = clean(raw.title), languages = clean(raw.languages);
  if (title.length > TITLE_MAX) return 'title_too_long';
  if (languages.length > LANGUAGES_MAX) return 'languages_too_long';
  const r = await sql`update people set title = ${title || null}, languages = ${languages || null}
     where id = ${personId}::uuid and business_id = ${B}::uuid and archived_at is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0 ? 'saved' : 'failed';
}

export type PhotoOutcome = 'saved' | 'not_a_photo' | 'too_large' | 'empty' | 'failed';

/** Their photo: a JPEG or a PNG, by its own bytes, at most 1 MB. */
export async function saveSeatPhoto(tx: Tx, B: BusinessId, personId: string, bytes: Uint8Array): Promise<PhotoOutcome> {
  if (bytes.length === 0) return 'empty';
  if (bytes.length > PHOTO_MAX_BYTES) return 'too_large';
  const type = sniffImage(bytes);
  if (type !== 'image/jpeg' && type !== 'image/png') return 'not_a_photo';
  const r = await sql`update people set photo_type = ${type}, photo_bytes = ${Buffer.from(bytes)}, photo_at = now()
     where id = ${personId}::uuid and business_id = ${B}::uuid and archived_at is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0 ? 'saved' : 'failed';
}

export async function removeSeatPhoto(tx: Tx, B: BusinessId, personId: string): Promise<boolean> {
  const r = await sql`update people set photo_type = null, photo_bytes = null, photo_at = null
     where id = ${personId}::uuid and business_id = ${B}::uuid and photo_bytes is not null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0;
}

/** A person's photo to serve, or null. Someone archived has none (0277 forgets it). */
export async function seatPhotoOf(tx: Tx, B: BusinessId, personId: string): Promise<{ readonly type: string; readonly bytes: Buffer } | null> {
  const r = (await sql<{ type: string | null; bytes: Buffer | null }>`select photo_type as type, photo_bytes as bytes
    from people where id = ${personId}::uuid and business_id = ${B}::uuid and archived_at is null`.execute(tx)).rows[0];
  return r?.type && r.bytes ? { type: r.type, bytes: r.bytes } : null;
}
