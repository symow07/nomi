import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { disagree } from '../core/owner/siteClash.js';

/**
 * Rule 175 (0280) — the business's own site, as its knowledge sees it: the pages read from it, their state, and where
 * a line read from it disagrees with what the owner taught (`core/owner/siteClash.ts`). What the owner taught wins.
 *
 * "Read from the site" = a knowledge line written by approving a reading of a web address (`from_proposal`, whose
 * source is an http(s) address). "Taught" = an active line the owner wrote or confirmed herself (`from_proposal` null,
 * not a seed). Documents and pasted text are neither: they were the owner's own, given by hand.
 */

/** The host of a reading's source address, in SQL. */
const HOST = sql`lower(substring(p.source from '^https?://([^/:?#]+)'))`;

export type SitePageState = {
  readonly id: string; readonly source: string; readonly decided: boolean; readonly written: number | null;
  readonly at: Date;
  /** A newer reading of the page waits for the owner's ticks (the weekly look found it changed, or she asked). */
  readonly rereadWaiting: string | null;
};

/** The site's pages that were read, newest first: one row per address (its current reading). */
export async function sitePages(tx: Tx, businessId: BusinessId, hosts: readonly string[]): Promise<readonly SitePageState[]> {
  if (hosts.length === 0) return [];
  const rows = (await sql<{ id: string; source: string; decided: boolean; written: number | null; at: Date; reread: string | null }>`
    select p.id::text as id, p.source, p.decided_at is not null as decided, p.written, coalesce(p.decided_at, p.created_at) as at,
           (select r.id::text from knowledge_proposals r where r.business_id = p.business_id and r.reread_of = p.id
               and r.decided_at is null and r.replaced_by is null limit 1) as reread
      from knowledge_proposals p
     where p.business_id = ${businessId}::uuid and p.replaced_by is null and p.source ~ '^https?://'
       and ${HOST} = any(${sql.val([...hosts])}::text[])
       and not (p.reread_of is not null and p.decided_at is null)
     order by coalesce(p.decided_at, p.created_at) desc limit 30`.execute(tx)).rows;
  return rows.map((r) => ({ id: r.id, source: r.source, decided: r.decided, written: r.written, at: new Date(r.at), rereadWaiting: r.reread }));
}

export async function siteLookedAt(tx: Tx, businessId: BusinessId): Promise<Date | null> {
  const r = (await sql<{ at: Date | null }>`select site_looked_at as at from web_chat_look where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return r?.at ? new Date(r.at) : null;
}

export async function markSiteLooked(tx: Tx, businessId: BusinessId): Promise<void> {
  await sql`update web_chat_look set site_looked_at = now() where business_id = ${businessId}::uuid`.execute(tx);
}

export type Fact = { readonly id: string; readonly label: string; readonly content: string };

/** What the owner taught, business-wide and active (at most 400, newest first). */
export async function taughtFacts(tx: Tx, businessId: BusinessId): Promise<readonly Fact[]> {
  return (await sql<Fact>`
    select id::text as id, label, content from product_knowledge
     where business_id = ${businessId}::uuid and status = 'active' and from_proposal is null and source <> 'system_seed'
     order by created_at desc limit 400`.execute(tx)).rows;
}

/** Of these knowledge lines, the ones read from a web page. */
export async function readFromSite(tx: Tx, businessId: BusinessId, ids: readonly string[]): Promise<ReadonlySet<string>> {
  if (ids.length === 0) return new Set();
  return new Set((await sql<{ id: string }>`
    select k.id::text as id from product_knowledge k join knowledge_proposals p on p.id = k.from_proposal and p.business_id = k.business_id
     where k.business_id = ${businessId}::uuid and k.id = any(${sql.val([...ids])}::uuid[]) and p.source ~ '^https?://'`.execute(tx)).rows.map((r) => r.id));
}

export type Clash = { readonly site: Fact & { readonly source: string }; readonly taught: Fact };

/** Every active line read from the site that disagrees with something the owner taught. */
export async function siteClashes(tx: Tx, businessId: BusinessId): Promise<readonly Clash[]> {
  const site = (await sql<Fact & { source: string }>`
    select k.id::text as id, k.label, k.content, p.source from product_knowledge k
      join knowledge_proposals p on p.id = k.from_proposal and p.business_id = k.business_id
     where k.business_id = ${businessId}::uuid and k.status = 'active' and p.source ~ '^https?://'
     order by k.created_at desc limit 400`.execute(tx)).rows;
  if (site.length === 0) return [];
  const taught = await taughtFacts(tx, businessId);
  return site.flatMap((s) => {
    const t = taught.find((x) => disagree(s.content, x.content));
    return t ? [{ site: s, taught: t }] : [];
  });
}

/**
 * The owner chose between two lines that disagree: the other one is archived (never deleted). `keep` = 'taught'
 * archives the line read from the site; 'site' archives the taught one. Only a pair that still disagrees is touched.
 */
export async function settleClash(tx: Tx, businessId: BusinessId, siteId: string, taughtId: string, keep: 'taught' | 'site', actor: string): Promise<boolean> {
  const pair = (await siteClashes(tx, businessId)).find((c) => c.site.id === siteId && c.taught.id === taughtId);
  if (!pair) return false;
  const gone = keep === 'taught' ? siteId : taughtId;
  await sql`update product_knowledge set status = 'archived', updated_at = now()
             where business_id = ${businessId}::uuid and id = ${gone}::uuid and status = 'active'`.execute(tx);
  await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
            values (${businessId}::uuid, null, 'knowledge_clash_settled', ${actor.slice(0, 120)}, ${JSON.stringify({ kept: keep, archived: gone })}::jsonb)`.execute(tx);
  return true;
}
