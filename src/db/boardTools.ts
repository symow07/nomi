import { sql } from 'kysely';
import type { Tx } from './client.js';

/**
 * The switchboard (Settings › Channels, 2026-12-01) — where each selling and bookkeeping tool stands for one
 * workspace, read in one go and read only: a store connected, a product showing in WhatsApp's catalogue, a payments
 * account bound, and each books system's own state. Nothing here opens a grant or decides anything.
 */
export type BoardToolFacts = {
  readonly shopify: boolean;
  readonly catalogue: boolean;
  readonly stripe: boolean;
  /** `books_connections.state` by system: connected, connect_again, stopped, disconnected. */
  readonly books: Readonly<Record<string, string>>;
  readonly country: string | null;
  readonly practice: boolean;
};

export async function boardToolFacts(tx: Tx, businessId: string, stripeLive: boolean | null): Promise<BoardToolFacts> {
  const one = (await sql<{ shopify: boolean; catalogue: boolean; stripe: boolean; country: string | null; practice: boolean }>`
    select exists(select 1 from shopify_connections where business_id = ${businessId}::uuid and archived_at is null) as shopify,
           exists(select 1 from wa_catalogue_items where business_id = ${businessId}::uuid and state = 'synced') as catalogue,
           ${stripeLive === null ? sql`false` : sql`exists(select 1 from stripe_connections where business_id = ${businessId}::uuid and live = ${stripeLive} and active)`} as stripe,
           b.country, b.practice_of is not null as practice
      from businesses b where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  const books = (await sql<{ system: string; state: string }>`
    select system, state from books_connections where business_id = ${businessId}::uuid`.execute(tx)).rows;
  return {
    shopify: one?.shopify ?? false, catalogue: one?.catalogue ?? false, stripe: one?.stripe ?? false,
    books: Object.fromEntries(books.map((r) => [r.system, r.state])), country: one?.country ?? null, practice: one?.practice ?? false,
  };
}
