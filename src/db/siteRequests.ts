import { sql } from 'kysely';
import type { Db } from './client.js';

/**
 * Homepage V9 (0253) — a trial request from the site, while sign-up is by invitation. The app reaches the table only
 * through `keep_site_request`; a request older than 180 days is dropped as the next is kept.
 */
export type SiteRequest = {
  readonly email: string;
  readonly business: string;
  readonly sells: string | null;
  readonly channels: string | null;
};

/** Keeps one request; its id. */
export async function keepSiteRequest(db: Db, r: SiteRequest): Promise<string> {
  const row = (await sql<{ id: string }>`select keep_site_request(${r.email}, ${r.business}, ${r.sells}, ${r.channels}) as id`.execute(db)).rows[0];
  if (!row?.id) throw new Error('keep_site_request returned nothing');
  return row.id;
}
