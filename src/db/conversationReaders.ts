import { sql, type RawBuilder } from 'kysely';
import { withTenantTx, type Db, type Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * 0250 (jury fix C9) — WHO HAS A CONVERSATION OPEN, AND WHEN EACH PERSON LAST OPENED IT.
 *
 *   · Opening the conversation's page marks it opened for that person (their own bold row; the conversation's
 *     `owner_opened_at` (0223) is still written, for a session with no person: the owner's access code).
 *   · The page's own "anything new?" asks every twenty seconds while it is in view: each ask says the person is still
 *     there. Within `VIEWING_MS` of their last, they are viewing it now.
 *
 * A session with no person (the owner's access code) writes nothing here: there is no one to name. Never costs the
 * page: a mark missed is a row still bold, or a colleague not shown, until the next ask.
 */
export const VIEWING_MS = 60_000;

const PERSON = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const isPersonId = (id: string | null | undefined): id is string => typeof id === 'string' && PERSON.test(id);

async function touch(db: Db, bid: BusinessId, conversationId: string, personId: string, opened: boolean): Promise<void> {
  if (!isPersonId(personId) || !PERSON.test(conversationId)) return;
  try {
    // Never waits on a turn holding the conversation (as the owner's own mark, conversationOpened.ts): a row locked for
    // update is skipped (the key-share lock the new row's reference takes would wait on it), and nothing else waits long.
    await withTenantTx(db, bid, async (tx) => {
      await sql`set local lock_timeout = '1s'`.execute(tx);
      await sql`
      insert into conversation_readers (business_id, conversation_id, person_id)
      select ${bid}, c.id, p.id from conversations c join people p on p.id = ${personId}::uuid and p.business_id = c.business_id
       where c.id = ${conversationId}::uuid and c.business_id = ${bid} and p.archived_at is null
       for key share of c skip locked
      on conflict (conversation_id, person_id) do update
        set seen_at = now(), opened_at = case when ${opened} then now() else conversation_readers.opened_at end`.execute(tx);
    });
  } catch {
    // The page goes on; see above.
  }
}

/** The person opened the conversation's page. */
export const markReaderOpened = (db: Db, bid: BusinessId, conversationId: string, personId: string): Promise<void> =>
  touch(db, bid, conversationId, personId, true);

/** The person's open page asked for news: they are still there. */
export const markReaderSeen = (db: Db, bid: BusinessId, conversationId: string, personId: string): Promise<void> =>
  touch(db, bid, conversationId, personId, false);

/** The other people on the team who have this conversation open now, by name, the most recent first. */
export async function viewersOf(tx: Tx, conversationId: string, exceptPersonId: string | null): Promise<string[]> {
  return (await sql<{ name: string }>`
    select p.name from conversation_readers r join people p on p.id = r.person_id
     where r.conversation_id = ${conversationId}::uuid and p.archived_at is null
       and r.seen_at > now() - make_interval(secs => ${VIEWING_MS / 1000})
       and (${exceptPersonId}::text is null or r.person_id::text <> ${exceptPersonId}::text)
     order by r.seen_at desc`.execute(tx)).rows.map((r) => r.name);
}

/**
 * When THIS reader last opened the conversation (`c`), for the bold row: their own mark where they are a person, the
 * conversation's shared one (0223) for a session with no person.
 */
export const openedBy = (viewerId: string | undefined): RawBuilder<Date | null> => isPersonId(viewerId)
  ? sql<Date | null>`(select r.opened_at from conversation_readers r where r.conversation_id = c.id and r.person_id = ${viewerId}::uuid)`
  : sql<Date | null>`c.owner_opened_at`;
