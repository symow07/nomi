import { sql } from 'kysely';
import type { Tx } from './client.js';

/** Use customer_same_person in the workspace transaction to preview every row affected by erasure. Shared
 * normalized phone, email and channel identities can connect rows transitively. */
export type SamePersonRecord = { readonly clientId: string; readonly name: string | null; readonly channel: string | null };

export async function samePersonOf(tx: Tx, clientId: string): Promise<readonly SamePersonRecord[]> {
  return (await sql<{ id: string; name: string | null; channel: string | null }>`
    select cl.id::text as id, cl.display_name as name,
           coalesce((select cc.channel from client_channels cc where cc.client_id = cl.id order by cc.created_at, cc.id limit 1),
                    (select v.channel from conversations v where v.client_id = cl.id order by v.created_at, v.id limit 1)) as channel
      from customer_same_person(${clientId}::uuid) as s(id)
      join clients cl on cl.id = s.id
     order by cl.created_at, cl.id`.execute(tx)).rows.map((r) => ({ clientId: r.id, name: r.name, channel: r.channel }));
}
