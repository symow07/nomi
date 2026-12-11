import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { logoForPdf, logoType } from '../net/pdfImage.js';

/**
 * 0274 — THE BUSINESS'S LOGO ON ITS INVOICES (the owner, 2026-12-11). One picture per workspace, kept beside the
 * books' other settings. What it is comes from its own bytes; a file the invoice PDF cannot draw is refused here, so
 * the page and the PDF never show different things.
 */
export const LOGO_MAX_BYTES = 1_048_576;

export type LogoOutcome = 'saved' | 'not_a_logo' | 'too_large' | 'empty';

export async function saveInvoiceLogo(tx: Tx, businessId: BusinessId, bytes: Uint8Array): Promise<LogoOutcome> {
  if (bytes.length === 0) return 'empty';
  if (bytes.length > LOGO_MAX_BYTES) return 'too_large';
  const type = logoType(bytes);
  if (!type || !logoForPdf(type, bytes)) return 'not_a_logo';
  await sql`insert into books_settings (business_id, logo_type, logo_bytes, logo_at) values (${businessId}::uuid, ${type}, ${Buffer.from(bytes)}, now())
    on conflict (business_id) do update set logo_type = excluded.logo_type, logo_bytes = excluded.logo_bytes, logo_at = excluded.logo_at, updated_at = now()`.execute(tx);
  return 'saved';
}

/** Takes the logo off the invoices. The bytes are not kept anywhere else: the backups hold what was there. */
export async function removeInvoiceLogo(tx: Tx, businessId: BusinessId): Promise<boolean> {
  const r = await sql`update books_settings set logo_type = null, logo_bytes = null, logo_at = null, updated_at = now()
    where business_id = ${businessId}::uuid and logo_bytes is not null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0;
}

/** The logo to serve, or null. */
export async function invoiceLogoOf(tx: Tx, businessId: BusinessId | string): Promise<{ readonly type: string; readonly bytes: Buffer; readonly at: string } | null> {
  const r = (await sql<{ type: string | null; bytes: Buffer | null; at: Date | null }>`select logo_type as type, logo_bytes as bytes, logo_at as at
    from books_settings where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return r?.type && r.bytes && r.at ? { type: r.type, bytes: r.bytes, at: String(r.at.getTime()) } : null;
}

/** When the logo last changed, as the page's address for it carries it ("1765450000000"), or null: no logo. */
export async function invoiceLogoStamp(tx: Tx, businessId: BusinessId | string): Promise<string | null> {
  const r = (await sql<{ at: Date | null }>`select logo_at as at from books_settings where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return r?.at ? String(r.at.getTime()) : null;
}
