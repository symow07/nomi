import { sql, type RawBuilder } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * Jury fix G4 part 2 and G5 (0261) — a business's own facts about its customers ("Skin type", "Size") and the
 * Customers lists it saved by name. A field or a list taken off is marked removed (the app deletes nothing, G20);
 * naming a removed field again brings it back with its values.
 */

export const FIELD_NAME_MAX = 60;
export const FIELD_VALUE_MAX = 500;
/** Fields a workspace keeps at most: a profile, not a spreadsheet. */
export const FIELDS_MAX = 30;
export const SEGMENTS_MAX = 30;

export type CustomerField = { readonly id: string; readonly name: string };
export type FieldValue = { readonly fieldId: string; readonly name: string; readonly value: string };

const cleanName = (s: string): string => s.replace(/\s+/g, ' ').trim();

export async function listFields(tx: Tx, businessId: BusinessId): Promise<readonly CustomerField[]> {
  return (await sql<CustomerField>`select id::text as id, name from customer_fields
    where business_id = ${businessId}::uuid and removed_at is null order by position, created_at, id`.execute(tx)).rows;
}

export type AddFieldOutcome = { ok: true; id: string; restored: boolean } | { ok: false; reason: 'name' | 'exists' | 'limit' };

/** A field named once: the same name (case set aside) is the one already there, or the removed one brought back. */
export async function addField(tx: Tx, businessId: BusinessId, raw: string, actor: string): Promise<AddFieldOutcome> {
  const name = cleanName(raw);
  if (!name || [...name].length > FIELD_NAME_MAX) return { ok: false, reason: 'name' };
  await sql`select pg_advisory_xact_lock(hashtext('customer_fields:' || ${businessId}))`.execute(tx);
  const live = await listFields(tx, businessId);
  if (live.some((f) => f.name.toLowerCase() === name.toLowerCase())) return { ok: false, reason: 'exists' };
  if (live.length >= FIELDS_MAX) return { ok: false, reason: 'limit' };
  const position = live.length;
  const back = (await sql<{ id: string }>`update customer_fields set removed_at = null, removed_by = null, name = ${name}, position = ${position}
    where id = (select id from customer_fields where business_id = ${businessId}::uuid and removed_at is not null
                  and lower(btrim(name)) = lower(${name}) order by removed_at desc limit 1)
    returning id::text as id`.execute(tx)).rows[0];
  if (back) return { ok: true, id: back.id, restored: true };
  const id = (await sql<{ id: string }>`insert into customer_fields (business_id, name, position, created_by)
    values (${businessId}::uuid, ${name}, ${position}, ${actor}) returning id::text as id`.execute(tx)).rows[0]!.id;
  return { ok: true, id, restored: false };
}

export async function removeField(tx: Tx, businessId: BusinessId, id: string, actor: string): Promise<boolean> {
  const r = await sql`update customer_fields set removed_at = now(), removed_by = ${actor}
    where id = ${id}::uuid and business_id = ${businessId}::uuid and removed_at is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1;
}

/** A customer's values for the live fields, in the fields' order; a field with no value is left out. */
export async function readFieldValues(tx: Tx, businessId: BusinessId, clientId: string): Promise<readonly FieldValue[]> {
  return (await sql<FieldValue>`select f.id::text as "fieldId", f.name, v.value
    from customer_fields f join customer_field_values v on v.field_id = f.id and v.client_id = ${clientId}::uuid
    where f.business_id = ${businessId}::uuid and f.removed_at is null and v.value is not null
    order by f.position, f.created_at, f.id`.execute(tx)).rows;
}

/**
 * The customer's values as typed: a field of this workspace only (any other id is ignored), cut at nothing — a value
 * over FIELD_VALUE_MAX refuses the save. An emptied value is kept as null (the app deletes nothing).
 */
export async function saveFieldValues(tx: Tx, businessId: BusinessId, clientId: string, values: Readonly<Record<string, string>>):
  Promise<{ ok: true } | { ok: false; field: string }> {
  const live = new Set((await listFields(tx, businessId)).map((f) => f.id));
  for (const [fieldId, raw] of Object.entries(values)) {
    if (!live.has(fieldId)) continue;
    const value = raw.trim();
    if ([...value].length > FIELD_VALUE_MAX) return { ok: false, field: fieldId };
    await sql`insert into customer_field_values (business_id, client_id, field_id, value)
      values (${businessId}::uuid, ${clientId}::uuid, ${fieldId}::uuid, ${value || null})
      on conflict (client_id, field_id) do update set value = excluded.value, updated_at = now()
      where customer_field_values.value is distinct from excluded.value`.execute(tx);
  }
  return { ok: true };
}

// ── saved lists ──────────────────────────────────────────────────────────────────────────────────────────────────

export type CustomerSegment = { readonly id: string; readonly name: string; readonly query: string };
/** The list's own address keys a saved list keeps; anything else in the address is dropped. */
export const SEGMENT_KEYS = ['q', 'label', 'channel', 'country', 'language', 'ordered', 'seen', 'sort'] as const;

export function segmentQuery(raw: Readonly<Record<string, unknown>>): string {
  const p = new URLSearchParams();
  for (const k of SEGMENT_KEYS) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim() && v.length <= 200) p.set(k, v.trim());
  }
  return p.toString();
}

export async function listSegments(tx: Tx, businessId: BusinessId): Promise<readonly CustomerSegment[]> {
  return (await sql<CustomerSegment>`select id::text as id, name, query from customer_segments
    where business_id = ${businessId}::uuid and removed_at is null order by created_at, id`.execute(tx)).rows;
}

/** A saved list keeps a label only when it is one of this business's own labels: an id from anywhere else is dropped,
 *  so no row of this business ever holds another's id (the authz walk's "A holds nothing of B's"). */
async function ownLabelsOnly(tx: Tx, businessId: BusinessId, query: string): Promise<string> {
  const p = new URLSearchParams(query);
  const label = p.get('label');
  if (label === null) return query;
  const ok = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(label) && (await sql<{ n: number }>`select count(*)::int as n
    from labels where business_id = ${businessId}::uuid and id = ${label}::uuid`.execute(tx)).rows[0]!.n === 1;
  if (!ok) p.delete('label');
  return p.toString();
}

export async function saveSegment(tx: Tx, businessId: BusinessId, raw: string, query: string, actor: string):
  Promise<{ ok: true; id: string } | { ok: false; reason: 'name' | 'empty' | 'limit' }> {
  const name = cleanName(raw);
  if (!name || [...name].length > FIELD_NAME_MAX) return { ok: false, reason: 'name' };
  query = await ownLabelsOnly(tx, businessId, query);
  if (!query) return { ok: false, reason: 'empty' };
  if ((await listSegments(tx, businessId)).length >= SEGMENTS_MAX) return { ok: false, reason: 'limit' };
  const id = (await sql<{ id: string }>`insert into customer_segments (business_id, name, query, created_by)
    values (${businessId}::uuid, ${name}, ${query.slice(0, 1000)}, ${actor}) returning id::text as id`.execute(tx)).rows[0]!.id;
  return { ok: true, id };
}

export async function removeSegment(tx: Tx, businessId: BusinessId, id: string, actor: string): Promise<boolean> {
  const r = await sql`update customer_segments set removed_at = now(), removed_by = ${actor}
    where id = ${id}::uuid and business_id = ${businessId}::uuid and removed_at is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1;
}

/** Imported handles are searchable contact details, never a provider recipient. */
export const instagramField = (clientId: RawBuilder<unknown>) => sql<string | null>`(
  select v.value from customer_field_values v
  join customer_fields f on f.id = v.field_id and f.business_id = v.business_id
  where v.client_id = ${clientId} and f.removed_at is null and lower(f.name) = 'instagram'
  limit 1
)`;
