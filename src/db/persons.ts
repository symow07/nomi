import { sql, type RawBuilder } from 'kysely';
import type { Db, Tx } from './client.js';

/**
 * Block P (0244) — THE SAME PERSON, LINKED.
 *
 * A person is a group of customer rows (`clients.person_id` names the group's main row). Nothing moves when rows are
 * linked: every conversation, order, label and note stays on the row it was written on, and each channel keeps its
 * own thread. The writes are the database's functions (`person_link`, `person_unlink`, `person_set_main`,
 * `person_dismiss`), each taking the workspace from the transaction and naming who did it; the app role reads the
 * history (`person_events`) and the suggestions (`person_suggestions`) and writes neither.
 *
 * Proof, in the owner's words (2026-11-29): an exact phone or e-mail links automatically, with Undo (the sweep,
 * `persons_auto_link_due`); everything else is a suggestion a person decides.
 */

/** The sweep's own summary: rows looked at, links made, rows a refusal skipped. */
export type SweepResult = { readonly rows: number; readonly linked: number; readonly failed: number };

/** One run of the automatic links, across workspaces (security definer in the database, like `faces_due`). */
export async function autoLinkDue(db: Db, max: number): Promise<SweepResult> {
  const r = (await sql<{ r: SweepResult }>`select persons_auto_link_due(${max}) as r`.execute(db)).rows[0]?.r;
  return { rows: Number(r?.rows ?? 0), linked: Number(r?.linked ?? 0), failed: Number(r?.failed ?? 0) };
}

/** Why two rows are one person, or may be. */
export type LinkProof = 'same_phone' | 'same_email' | 'code' | 'person';
export type SuggestionReason = 'same_name' | 'shared_phone' | 'shared_email' | 'typed_phone' | 'typed_email' | 'code' | 'person';

/** One customer record of a person: its channel accounts, as the card lists them. */
export type PersonRecord = {
  readonly clientId: string;
  readonly name: string | null;
  readonly isMain: boolean;
  readonly channels: readonly string[];
  readonly createdAt: Date;
};

/** The person a customer belongs to: every record, the main one first, then oldest first. */
export async function personRecords(tx: Tx, clientId: string): Promise<readonly PersonRecord[]> {
  const rows = (await sql<{ id: string; name: string | null; is_main: boolean; channels: string[] | null; created_at: Date }>`
    select c.id::text as id, c.display_name as name, c.id = c.person_id as is_main,
           array(select distinct cc.channel from client_channels cc where cc.client_id = c.id order by cc.channel) as channels,
           c.created_at
      from clients c
     where c.person_id = (select person_id from clients where id = ${clientId}::uuid)
     order by c.id = c.person_id desc, c.created_at, c.id`.execute(tx)).rows;
  return rows.map((r) => ({ clientId: r.id, name: r.name, isMain: r.is_main, channels: r.channels ?? [], createdAt: r.created_at }));
}

/** One line of a person's history, newest first. `by` null: the automatic links, on the proof given. */
export type PersonEvent = {
  readonly kind: 'linked' | 'unlinked' | 'main' | 'dismissed';
  readonly proof: LinkProof | null;
  readonly by: string | null;
  readonly at: Date;
  readonly clientA: string;
  readonly clientB: string | null;
};

/** What happened to the person a customer belongs to, and to the records that left it: the card's history. */
export async function personHistory(tx: Tx, clientId: string, limit = 20): Promise<readonly PersonEvent[]> {
  const rows = (await sql<{ kind: PersonEvent['kind']; proof: LinkProof | null; by_who: string | null; at: Date; client_a: string; client_b: string | null }>`
    with mine as (select id from clients where person_id = (select person_id from clients where id = ${clientId}::uuid))
    select e.kind, e.proof, e.by_who, e.at, e.client_a::text as client_a, e.client_b::text as client_b
      from person_events e
     where e.client_a in (select id from mine) or e.client_b in (select id from mine)
     order by e.at desc, e.id desc
     limit ${Math.max(1, Math.min(limit, 100))}`.execute(tx)).rows;
  return rows.map((r) => ({ kind: r.kind, proof: r.proof, by: r.by_who, at: r.at, clientA: r.client_a, clientB: r.client_b }));
}

/** An open "possible same person": the pair, why, and when it was found. */
export type Suggestion = {
  readonly id: string;
  readonly a: string;
  readonly b: string;
  readonly reason: SuggestionReason;
  readonly createdAt: Date;
};

/** The open suggestions of the workspace, newest first; only pairs that are still two persons. */
export async function openSuggestions(tx: Tx, limit = 50): Promise<readonly Suggestion[]> {
  const rows = (await sql<{ id: string; a: string; b: string; reason: SuggestionReason; created_at: Date }>`
    select s.id::text as id, s.client_a::text as a, s.client_b::text as b, s.reason, s.created_at
      from person_suggestions s
      join clients ca on ca.id = s.client_a
      join clients cb on cb.id = s.client_b
     where s.state = 'open' and ca.person_id <> cb.person_id
     order by s.created_at desc, s.id
     limit ${Math.max(1, Math.min(limit, 200))}`.execute(tx)).rows;
  return rows.map((r) => ({ id: r.id, a: r.a, b: r.b, reason: r.reason, createdAt: r.created_at }));
}

/** How many open suggestions wait: Today's one line. */
export async function openSuggestionCount(tx: Tx): Promise<number> {
  const r = (await sql<{ n: number }>`
    select count(*)::int as n from person_suggestions s
      join clients ca on ca.id = s.client_a join clients cb on cb.id = s.client_b
     where s.state = 'open' and ca.person_id <> cb.person_id`.execute(tx)).rows[0];
  return r?.n ?? 0;
}

/** Link two customers into one person. Returns the person's main row. */
export async function linkPersons(tx: Tx, a: string, b: string, by: string): Promise<string> {
  return (await sql<{ m: string }>`select person_link(${a}::uuid, ${b}::uuid, ${by})::text as m`.execute(tx)).rows[0]!.m;
}

/** Take one record out of its person; the pair is never linked automatically again. */
export async function unlinkPerson(tx: Tx, clientId: string, by: string): Promise<void> {
  await sql`select person_unlink(${clientId}::uuid, ${by})`.execute(tx);
}

/** Which record leads the person. */
export async function setPersonMain(tx: Tx, clientId: string, by: string): Promise<void> {
  await sql`select person_set_main(${clientId}::uuid, ${by})`.execute(tx);
}

/** "Not the same person": the suggestion closes for good. */
export async function dismissPair(tx: Tx, a: string, b: string, by: string): Promise<void> {
  await sql`select person_dismiss(${a}::uuid, ${b}::uuid, ${by})`.execute(tx);
}

/**
 * Every customer row of the person this row belongs to, as a subquery: what the customer's card, panel and value read
 * instead of the one row, so a person linked across channels is read whole. An unlinked row is its own person, so
 * for it this is exactly the row itself.
 */
export const personRowsOf = (clientId: string): RawBuilder<unknown> =>
  sql`(select pr.id from clients pr where pr.person_id = (select ps.person_id from clients ps where ps.id = ${clientId}::uuid))`;

/**
 * P3 — the link code: a person on the team makes one on the customer's page and gives it to the customer, who sends it
 * from their other account. One per customer at a time, seven days. Nothing is sent by making it.
 */
export async function makeLinkCode(tx: Tx, clientId: string, by: string): Promise<string> {
  return (await sql<{ code: string }>`select person_code_make(${clientId}::uuid, ${by}) as code`.execute(tx)).rows[0]!.code;
}

/** The customer's code still waiting to be sent, if any. */
export async function linkCodeOf(tx: Tx, clientId: string): Promise<{ readonly code: string; readonly expiresAt: Date } | null> {
  const r = (await sql<{ code: string; expires_at: Date }>`
    select code, expires_at from person_link_codes where client_id = ${clientId}::uuid and expires_at > now()`.execute(tx)).rows[0];
  return r ? { code: r.code, expiresAt: r.expires_at } : null;
}

/** What a code looks like inside a message: read before asking the database, so most messages ask nothing. */
export const MAY_CARRY_CODE = /(^|[^a-z0-9])p-[a-z0-9]{8}($|[^a-z0-9])/i;

/**
 * A message arrived in this conversation: if it carries a code this workspace made for another customer, the two are
 * one person (Verified). Never fails the message: the database's function swallows its own refusals.
 */
export async function useLinkCode(tx: Tx, conversationId: string, text: string): Promise<string | null> {
  if (!MAY_CARRY_CODE.test(text)) return null;
  return (await sql<{ other: string | null }>`
    select person_code_use((select client_id from conversations where id = ${conversationId}::uuid), ${text})::text as other`
    .execute(tx)).rows[0]?.other ?? null;
}


/** What the customer's page and the suggestions page show of one customer record. */
export type PersonSide = {
  readonly clientId: string;
  readonly name: string | null;
  readonly channels: readonly string[];
  readonly lastContactAt: Date | null;
  readonly orders: number;
};

/** The facts of some customer records, by id: name, channels, last contact, orders. Row security keeps them the workspace's. */
export async function sidesOf(tx: Tx, ids: readonly string[]): Promise<ReadonlyMap<string, PersonSide>> {
  if (!ids.length) return new Map();
  const rows = (await sql<{ id: string; name: string | null; channels: string[] | null; last_at: Date | null; orders: number }>`
    select c.id::text as id, c.display_name as name,
           array(select distinct cc.channel from client_channels cc where cc.client_id = c.id order by cc.channel) as channels,
           (select max(m.sent_at) from messages m join conversations v on v.id = m.conversation_id where v.client_id = c.id) as last_at,
           (select count(*)::int from orders o where o.client_id = c.id) as orders
      from clients c where c.id = any(${[...new Set(ids)]}::uuid[])`.execute(tx)).rows;
  return new Map(rows.map((r) => [r.id, { clientId: r.id, name: r.name, channels: r.channels ?? [], lastContactAt: r.last_at, orders: r.orders }]));
}

/** One line of the history, with the names it needs. `byName` null with `by` set: someone no longer on the team. */
export type PersonEventLine = PersonEvent & { readonly nameA: string | null; readonly nameB: string | null; readonly byName: string | null };

/** A suggestion about one of this person's records: the other customer, and why. */
export type PersonHint = { readonly mine: string; readonly other: PersonSide; readonly reason: SuggestionReason };

/** The "Same person" section of a customer's page. */
export type PersonView = {
  readonly records: readonly (PersonRecord & { readonly lastContactAt: Date | null })[];
  readonly history: readonly PersonEventLine[];
  readonly hints: readonly PersonHint[];
  readonly code: { readonly code: string; readonly expiresAt: Date } | null;
  /** "Link another customer": the search, and what it found (never this person's own records). */
  readonly q: string;
  readonly matches: readonly PersonSide[];
};

const likeOf = (q: string): string => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export async function personView(tx: Tx, clientId: string, q = ''): Promise<PersonView> {
  const records = await personRecords(tx, clientId);
  const mine = records.map((r) => r.clientId);
  const events = await personHistory(tx, clientId, 20);
  const hintRows = (await sql<{ mine: string; other: string; reason: SuggestionReason }>`
    select case when s.client_a = any(${mine}::uuid[]) then s.client_a else s.client_b end::text as mine,
           case when s.client_a = any(${mine}::uuid[]) then s.client_b else s.client_a end::text as other, s.reason
      from person_suggestions s
      join clients ca on ca.id = s.client_a join clients cb on cb.id = s.client_b
     where s.state = 'open' and ca.person_id <> cb.person_id
       and (s.client_a = any(${mine}::uuid[]) or s.client_b = any(${mine}::uuid[]))
     order by s.created_at desc limit 10`.execute(tx)).rows;
  const query = q.trim().slice(0, 80);
  const found = query.length < 2 ? [] : (await sql<{ id: string }>`
    select c.id::text as id from clients c
     where c.person_id <> (select person_id from clients where id = ${clientId}::uuid)
       and (c.display_name ilike ${likeOf(query)} or c.email ilike ${likeOf(query)} or c.phone ilike ${likeOf(query)}
            or exists (select 1 from client_channels cc where cc.client_id = c.id and cc.channel_user_id ilike ${likeOf(query)}))
     order by c.display_name nulls last, c.created_at desc limit 8`.execute(tx)).rows.map((r) => r.id);
  const named = [...new Set([...mine, ...hintRows.map((h) => h.other), ...found,
    ...events.flatMap((e) => [e.clientA, ...(e.clientB ? [e.clientB] : [])])])];
  const sides = await sidesOf(tx, named);
  const people = new Map((await sql<{ id: string; name: string }>`
    select id::text as id, name from people where id::text = any(${events.flatMap((e) => (e.by ? [e.by] : []))}::text[])`.execute(tx)).rows
    .map((p) => [p.id, p.name]));
  return {
    records: records.map((r) => ({ ...r, lastContactAt: sides.get(r.clientId)?.lastContactAt ?? null })),
    history: events.map((e) => ({ ...e, nameA: sides.get(e.clientA)?.name ?? null, nameB: e.clientB ? sides.get(e.clientB)?.name ?? null : null,
      byName: e.by ? people.get(e.by) ?? null : null })),
    hints: hintRows.flatMap((h) => { const other = sides.get(h.other); return other ? [{ mine: h.mine, other, reason: h.reason }] : []; }),
    code: await linkCodeOf(tx, clientId),
    q: query,
    matches: found.flatMap((id) => { const s = sides.get(id); return s ? [s] : []; }),
  };
}

/** The "Possible same person" page: each open pair, both sides. */
export type SuggestedPair = { readonly a: PersonSide; readonly b: PersonSide; readonly reason: SuggestionReason; readonly createdAt: Date };

export async function suggestedPairs(tx: Tx, limit = 50): Promise<readonly SuggestedPair[]> {
  const open = await openSuggestions(tx, limit);
  const sides = await sidesOf(tx, open.flatMap((s) => [s.a, s.b]));
  return open.flatMap((s) => {
    const a = sides.get(s.a); const b = sides.get(s.b);
    return a && b ? [{ a, b, reason: s.reason, createdAt: s.createdAt }] : [];
  });
}
