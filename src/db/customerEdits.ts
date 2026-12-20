import { canonicalCountry } from '../core/owner/business.js';
import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { lockNewCustomers } from './channels.js';
import { contactMatches } from './contactImports.js';
import { readPhone, CONTACT_NAME_MAX, CONTACT_NOTES_MAX } from '../core/onboard/contactImport.js';

/**
 * Jury fix G4 (IA-27, DESK-37) — one customer typed in by the owner, and a customer's own details changed on their page.
 *
 * ADDING is the contact import's one row (src/db/contactImports.ts): under the lock ensureConversation takes, a number
 * already on record is matched, never made twice; a WhatsApp number gets its WhatsApp address so their first message
 * lands on this customer; nothing else is written (no consent, conversation or message). Unlike the import, a phone is
 * not required: a customer may be known by an e-mail alone. The language goes to `stated_language`, never
 * `preferred_language` (the send path's; t1r's ruling, 2026-11-08).
 *
 * CHANGING writes the person's own facts (name, e-mail, phone, country, the owner's note). A changed phone or e-mail is
 * a contact detail: it does not move a channel's address, and the same-person check (0244) reads it as it reads any.
 */

export type CustomerDetails = {
  readonly name: string; readonly phone: string; readonly email: string;
  readonly country: string; readonly language: string; readonly notes: string;
};
export type DetailsError = 'name' | 'phone' | 'email' | 'country' | 'contact';
type Clean = { name: string | null; phone: string | null; email: string | null; country: string | null; language: string | null; notes: string | null };

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>".]{2,63}$/;

export function readCustomerDetails(d: CustomerDetails, needContact: boolean): { ok: true; v: Clean } | { ok: false; error: DetailsError } {
  const name = d.name.replace(/\s+/g, ' ').trim();
  if (name.length > CONTACT_NAME_MAX) return { ok: false, error: 'name' };
  let phone: string | null = null;
  if (d.phone.trim()) {
    const p = readPhone(d.phone);
    if (!p.ok) return { ok: false, error: 'phone' };
    phone = p.phone;
  }
  const email = d.email.trim().toLowerCase() || null;
  if (email && !EMAIL.test(email)) return { ok: false, error: 'email' };
  const country = canonicalCountry(d.country.trim().toUpperCase()) || null;
  if (country && !/^[A-Z]{2}$/.test(country)) return { ok: false, error: 'country' };
  const language = d.language.trim().toLowerCase() || null;
  if (needContact && !phone && !email && !name) return { ok: false, error: 'contact' };
  if (needContact && !phone && !email) return { ok: false, error: 'contact' };
  return { ok: true, v: { name: name || null, phone, email, country, language: language && /^[a-z]{2}$/.test(language) ? language : null,
    notes: d.notes.trim().slice(0, CONTACT_NOTES_MAX) || null } };
}

export type AddCustomerOutcome = { ok: true; id: string } | { ok: false; exists: string } | { ok: false; error: DetailsError };

export async function addCustomer(tx: Tx, businessId: BusinessId, d: CustomerDetails, actor: string): Promise<AddCustomerOutcome> {
  const read = readCustomerDetails(d, true);
  if (!read.ok) return read;
  const v = read.v;
  await lockNewCustomers(tx, businessId);
  if (v.phone) {
    const hit = (await contactMatches(tx, businessId, [v.phone])).get(v.phone)?.[0];
    if (hit) return { ok: false, exists: hit.id };
  }
  if (v.email) {
    const hit = (await sql<{ id: string }>`select id::text from clients where business_id = ${businessId}::uuid and lower(email) = ${v.email} limit 1`.execute(tx)).rows[0];
    if (hit) return { ok: false, exists: hit.id };
  }
  const id = (await sql<{ id: string }>`
    insert into clients (business_id, display_name, phone, email, country, stated_language, notes)
    values (${businessId}::uuid, ${v.name}, ${v.phone}, ${v.email}, ${v.country}, ${v.language}, ${v.notes})
    returning id::text`.execute(tx)).rows[0]!.id;
  if (v.phone) {
    await sql`insert into client_channels (business_id, client_id, channel, channel_user_id)
              values (${businessId}::uuid, ${id}::uuid, 'whatsapp', ${v.phone})`.execute(tx);
  }
  await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${businessId}::uuid, null, 'customers_imported', ${actor}, ${JSON.stringify({ source: 'typed', added: 1 })}::jsonb)`.execute(tx);
  return { ok: true, id };
}

/** The customer's own details, as their page's form shows them. Null when the customer is not this workspace's. */
export async function readDetails(tx: Tx, businessId: BusinessId, clientId: string): Promise<CustomerDetails | null> {
  const r = (await sql<{ name: string | null; phone: string | null; email: string | null; country: string | null; language: string | null; notes: string | null }>`
    select display_name as name, phone, email, country, coalesce(stated_language, preferred_language) as language, notes
      from clients where business_id = ${businessId}::uuid and id = ${clientId}::uuid`.execute(tx)).rows[0];
  return r ? { name: r.name ?? '', phone: r.phone ?? '', email: r.email ?? '', country: (r.country ?? '').toUpperCase(),
    language: r.language ?? '', notes: r.notes ?? '' } : null;
}

export async function saveDetails(tx: Tx, businessId: BusinessId, clientId: string, d: CustomerDetails): Promise<{ ok: true } | { ok: false; error: DetailsError | 'gone' }> {
  const read = readCustomerDetails(d, false);
  if (!read.ok) return read;
  const v = read.v;
  const r = await sql`
    update clients set display_name = coalesce(${v.name}, display_name), phone = ${v.phone}, email = ${v.email},
                       country = ${v.country}, stated_language = ${v.language}, notes = ${v.notes}
     where business_id = ${businessId}::uuid and id = ${clientId}::uuid`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1 ? { ok: true } : { ok: false, error: 'gone' };
}

/** A cell as a spreadsheet must never run it: a leading = + - @ (or a tab) is read as text. */
export const csvCell = (v: string): string => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
