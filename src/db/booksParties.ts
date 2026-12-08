import { sql } from 'kysely';
import type { Tx } from './client.js';

/**
 * Jury fix I2 (0267, rule 142) — THE BOOKS' CUSTOMERS AND SUPPLIERS, as one list the owner can read, change, archive
 * and merge; and a books customer that IS the Sales customer (`parties.client_id`).
 *
 * One customer record: a confirmed order's invoice is made out to the order's own customer, found by its link or made
 * from the Customers record the first time (`partyForClient`); a customer added by hand can start from a Customers
 * record too ("Use a customer from Nomi"). The party keeps its OWN copy of the name, address and identifiers — an
 * invoice is a statutory document, so what it was issued to never changes after (0187), and an erasure of the Sales
 * customer detaches the link and leaves the books whole (tools/erase-buyer.mjs).
 *
 * The code: kept (an accountant's file keys on it), never asked. A customer gets the next "C-0001", a supplier the
 * next "S-0001", unless the owner types one.
 */

export type PartyKind = 'customer' | 'supplier';
export type PartyListRow = {
  readonly id: string; readonly code: string; readonly name: string; readonly kind: string; readonly email: string | null;
  readonly country: string | null; readonly active: boolean; readonly mergedInto: string | null; readonly linked: boolean;
  readonly documents: number;
};

export type Party = {
  readonly id: string; readonly code: string; readonly kind: string; readonly name: string; readonly email: string | null;
  readonly country: string | null; readonly language: string | null; readonly address: string | null;
  readonly ice: string | null; readonly taxNumber: string | null; readonly registry: string | null; readonly siret: string | null;
  readonly registro: string | null; readonly taxExempt: boolean; readonly active: boolean; readonly mergedInto: string | null;
  readonly clientId: string | null; readonly clientName: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The list: customers or suppliers, active first then archived, by name; `q` matches name, code or e-mail. */
export async function partiesList(tx: Tx, businessId: string, kind: PartyKind, q = '', archived = false): Promise<PartyListRow[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return (await sql<PartyListRow>`
    select p.id::text as id, p.code, p.name, p.kind, p.email, p.country, p.is_active as active, p.merged_into::text as "mergedInto",
           p.client_id is not null as linked,
           ((select count(*) from invoices i where i.party_id = p.id and i.state <> 'discarded')
            + (select count(*) from spending_bills s where s.party_id = p.id))::int as documents
      from parties p
     where p.business_id = ${businessId}::uuid
       and (case when ${kind} = 'customer' then p.kind = 'customer' else p.kind in ('supplier', 'other') end)
       and p.is_active = ${!archived}
       and (${q} = '' or p.name ilike ${like} or p.code ilike ${like} or coalesce(p.email, '') ilike ${like})
     order by lower(p.name), p.code limit 500`.execute(tx)).rows;
}

export async function loadParty(tx: Tx, businessId: string, id: string): Promise<Party | null> {
  if (!UUID.test(id)) return null;
  return (await sql<Party>`
    select p.id::text as id, p.code, p.kind, p.name, p.email, p.country, p.language, p.address, p.ice, p.tax_number as "taxNumber",
           p.registry_number as registry, p.siret, p.registro_mercantil as registro, p.tax_exempt as "taxExempt", p.is_active as active,
           p.merged_into::text as "mergedInto", p.client_id::text as "clientId", c.display_name as "clientName"
      from parties p left join clients c on c.id = p.client_id
     where p.business_id = ${businessId}::uuid and p.id = ${id}::uuid`.execute(tx)).rows[0] ?? null;
}

/** The next free code of a kind: C-0001, C-0002… (S- for a supplier); past a code the owner typed in that shape. */
export async function nextPartyCode(tx: Tx, businessId: string, kind: PartyKind): Promise<string> {
  const prefix = kind === 'customer' ? 'C' : 'S';
  const n = (await sql<{ n: number }>`select coalesce(max(substring(code from 3)::int), 0)::int + 1 as n from parties
    where business_id = ${businessId}::uuid and code ~ ${`^${prefix}-[0-9]{1,9}$`}`.execute(tx)).rows[0]!.n;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

export type PartyEdit = {
  readonly name: string; readonly email: string | null; readonly country: string | null; readonly language: string | null;
  readonly address: string | null; readonly ice: string | null; readonly taxNumber: string | null; readonly registry: string | null;
  readonly siret: string | null; readonly registro: string | null; readonly taxExempt: boolean;
};

/** The owner's change. Issued invoices keep what they were issued to (0187); drafts read the party as it now is. */
export async function saveParty(tx: Tx, businessId: string, id: string, e: PartyEdit): Promise<boolean> {
  try {
    await sql`savepoint save_party`.execute(tx);
    const r = await sql`update parties set name = ${e.name}, email = ${e.email}, country = ${e.country}, language = ${e.language}, address = ${e.address},
        ice = ${e.ice}, tax_number = ${e.taxNumber}, registry_number = ${e.registry}, siret = ${e.siret}, registro_mercantil = ${e.registro},
        tax_exempt = ${e.taxExempt}
      where business_id = ${businessId}::uuid and id = ${id}::uuid and merged_into is null`.execute(tx);
    await sql`release savepoint save_party`.execute(tx);
    return Number(r.numAffectedRows ?? 0) === 1;
  } catch {
    await sql`rollback to savepoint save_party`.execute(tx);
    return false;
  }
}

/** Archived: off every picker, kept with everything it is on. Restored: back. A merged record stays archived. */
export async function setPartyActive(tx: Tx, businessId: string, id: string, active: boolean): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const r = await sql`update parties set is_active = ${active} where business_id = ${businessId}::uuid and id = ${id}::uuid and merged_into is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1;
}

export type MergeOutcome = 'merged' | 'same' | 'not_found' | 'kind';

/**
 * Two records of one customer (or supplier), made one: `from` is archived and points at `into`; its DRAFT invoices
 * and its recurring costs move to `into`, and so does its Customers link where `into` has none. What was issued or
 * posted names `from` as it did — the books never rewrite a posted line — and the reports count it under `into`.
 */
export async function mergeParties(tx: Tx, businessId: string, from: string, into: string): Promise<MergeOutcome> {
  if (!UUID.test(from) || !UUID.test(into)) return 'not_found';
  if (from === into) return 'same';
  const rows = (await sql<{ id: string; kind: string; client_id: string | null }>`select id::text as id, kind, client_id::text as client_id from parties
    where business_id = ${businessId}::uuid and id in (${from}::uuid, ${into}::uuid) and merged_into is null for update`.execute(tx)).rows;
  const a = rows.find((r) => r.id === from); const b = rows.find((r) => r.id === into);
  if (!a || !b) return 'not_found';
  const family = (k: string) => (k === 'customer' ? 'customer' : 'supplier');
  if (family(a.kind) !== family(b.kind)) return 'kind';
  await sql`update invoices set party_id = ${into}::uuid where business_id = ${businessId}::uuid and party_id = ${from}::uuid and state = 'draft'`.execute(tx);
  await sql`update recurring_costs set party_id = ${into}::uuid where business_id = ${businessId}::uuid and party_id = ${from}::uuid`.execute(tx);
  const link = b.client_id === null ? a.client_id : null;
  await sql`update parties set client_id = null, is_active = false, merged_into = ${into}::uuid where business_id = ${businessId}::uuid and id = ${from}::uuid`.execute(tx);
  if (link) await sql`update parties set client_id = ${link}::uuid where business_id = ${businessId}::uuid and id = ${into}::uuid`.execute(tx);
  // Anything merged into `from` before now points at `into` too, so no chain is ever followed.
  await sql`update parties set merged_into = ${into}::uuid where business_id = ${businessId}::uuid and merged_into = ${from}::uuid`.execute(tx);
  return 'merged';
}

/** Sales customers the owner can start a books customer from: by name, e-mail or phone, not yet in the books. */
export async function salesCustomersFor(tx: Tx, businessId: string, q: string): Promise<{ id: string; name: string; email: string | null; country: string | null }[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return (await sql<{ id: string; name: string; email: string | null; country: string | null }>`
    select c.id::text as id, c.display_name as name, c.email, c.country from clients c
     where c.business_id = ${businessId}::uuid and c.display_name is not null and c.not_customer_kind is null
       and not exists (select 1 from parties p where p.business_id = c.business_id and p.client_id = c.id)
       and (${q} = '' or c.display_name ilike ${like} or coalesce(c.email, '') ilike ${like} or coalesce(c.phone, '') ilike ${like})
     order by c.last_seen_at desc nulls last, c.created_at desc limit 50`.execute(tx)).rows;
}

/**
 * The books customer a Sales customer is: the one linked to them, else one made from their record now (name, e-mail,
 * country and language copied; the code the next free one). Null where the Sales customer has no name to put on an
 * invoice, or is not this workspace's.
 */
export async function partyForClient(tx: Tx, businessId: string, clientId: string): Promise<string | null> {
  if (!UUID.test(clientId)) return null;
  const linked = (await sql<{ id: string; active: boolean }>`select id::text as id, is_active as active from parties
    where business_id = ${businessId}::uuid and client_id = ${clientId}::uuid`.execute(tx)).rows[0];
  if (linked) return linked.active ? linked.id : null;
  const c = (await sql<{ name: string | null; email: string | null; country: string | null; language: string | null }>`
    select display_name as name, email, country, preferred_language as language from clients
     where business_id = ${businessId}::uuid and id = ${clientId}::uuid`.execute(tx)).rows[0];
  const name = c?.name?.replace(/\s+/g, ' ').trim().slice(0, 200) ?? '';
  if (!c || !name) return null;
  const country = c.country && /^[A-Z]{2}$/.test(c.country.toUpperCase()) ? c.country.toUpperCase() : null;
  const email = c.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email) && c.email.length <= 254 ? c.email : null;
  const language = c.language && /^[a-z]{2}/.test(c.language.toLowerCase()) ? c.language.toLowerCase().slice(0, 2) : null;
  // Two confirmations at once: the per-client unique index keeps one; the other reads it.
  await sql`savepoint party_for_client`.execute(tx);
  try {
    const id = (await sql<{ id: string }>`insert into parties (business_id, code, name, kind, client_id, email, country, language)
      values (${businessId}::uuid, ${await nextPartyCode(tx, businessId, 'customer')}, ${name}, 'customer', ${clientId}::uuid, ${email}, ${country}, ${language})
      returning id::text as id`.execute(tx)).rows[0]!.id;
    await sql`release savepoint party_for_client`.execute(tx);
    return id;
  } catch {
    await sql`rollback to savepoint party_for_client`.execute(tx);
    return (await sql<{ id: string }>`select id::text as id from parties where business_id = ${businessId}::uuid and client_id = ${clientId}::uuid and is_active`
      .execute(tx)).rows[0]?.id ?? null;
  }
}
