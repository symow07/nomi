import { sql } from 'kysely';
import type { Db } from './client.js';

/**
 * Homepage V9 (0253) — a trial request from the site, while sign-up is by invitation. The app reaches the table only
 * through `keep_site_request`; a request older than 180 days is dropped as the next is kept, and once a day
 * (`site_requests_forget`, the sign-up expiry job).
 */
export type SiteRequest = {
  readonly email: string;
  readonly business: string;
  readonly sells: string | null;
  readonly channels: string | null;
};

/** The operator's e-mail about this request left (0253's `told_at`; `tools/site-requests.mjs` shows the untold first). */
export async function markSiteRequestTold(db: Db, id: string): Promise<void> {
  await sql`select site_request_told(${id}::uuid)`.execute(db);
}

/** Keeps one request; its id. */
export async function keepSiteRequest(db: Db, r: SiteRequest): Promise<string> {
  const row = (await sql<{ id: string }>`select keep_site_request(${r.email}, ${r.business}, ${r.sells}, ${r.channels}) as id`.execute(db)).rows[0];
  if (!row?.id) throw new Error('keep_site_request returned nothing');
  return row.id;
}
