import { sql } from 'kysely';
import { withTenantTx, type Db } from '../db/client.js';
import { withoutShowcases } from '../db/showcase.js';
import type { BusinessId } from '../core/types/ids.js';
import type { StoreFetcher } from '../net/publicFetch.js';
import type { PageFactsReader } from '../llm/ports.js';
import { loadLook } from '../db/webChatLook.js';
import { markSiteLooked } from '../db/siteReading.js';
import { lookAtPage, rereadPageFacts } from '../api/web/pageFacts.js';

/**
 * Rule 175 (0280) — THE SITE, LOOKED AT EVERY WEEK. Each workspace `site_reading_workspaces()` names (a site address
 * set on Your website, not looked at for seven days) has every page of that site it approved a reading of fetched
 * again — free, no model asked — and its text's fingerprint compared with the one kept when it was read:
 *
 *   · same              nothing happens;
 *   · different         the page is read again (`rereadPageFacts`: one paid reading, inside the day's allowance), and
 *                       the new reading WAITS for the owner's ticks; what the old one taught stays live until then;
 *   · never kept        (read before 0280) the fingerprint is written down; nothing is read;
 *   · cannot be fetched nothing happens; next week tries again.
 *
 * The allowance used up (or no reader) stops that workspace's look; the rest wait a week. When a page was read again
 * the owner gets one e-mail (`site_changed`) with how many. No transaction is held while a page is fetched.
 */

/** At most this many pages of one site are looked at in one week. */
export const SITE_LOOK_AT_MOST = 12;

export type SiteRereadDeps = {
  readonly db: Db;
  readonly fetcher: StoreFetcher;
  readonly reader?: PageFactsReader | undefined;
  readonly spent?: (businessId: BusinessId, u: { llmCalls: number; inputTokens: number; outputTokens: number }) => Promise<void>;
  readonly alert?: (businessId: BusinessId, changed: number) => Promise<void>;
};

export type SiteLook = { readonly looked: number; readonly changed: number; readonly reread: number; readonly stopped: boolean };

const host = (url: string): string | null => { try { return new URL(url).hostname.toLowerCase(); } catch { return null; } };

export async function lookAtSite(deps: SiteRereadDeps, businessId: BusinessId): Promise<SiteLook> {
  const pages = await withTenantTx(deps.db, businessId, async (tx) => {
    const look = await loadLook(tx, businessId);
    if (!look.siteUrl) return [];
    // The site's host with and without "www." (`readSiteAddress`).
    const hosts = new Set(look.siteHosts.map((h) => h.toLowerCase()));
    // Each approved reading still in force, of a page of this site, with no newer reading already waiting.
    const rows = (await sql<{ id: string; source: string; page_print: string | null }>`
      select p.id::text as id, p.source, p.page_print from knowledge_proposals p
       where p.business_id = ${businessId}::uuid and p.decided_at is not null and p.replaced_by is null
         and p.source ~ '^https?://'
         and not exists (select 1 from knowledge_proposals r where r.business_id = p.business_id and r.reread_of = p.id
                            and r.decided_at is null and r.replaced_by is null)
       order by p.decided_at desc limit 60`.execute(tx)).rows;
    return rows.filter((r) => hosts.has(host(r.source) ?? '')).slice(0, SITE_LOOK_AT_MOST);
  });
  let looked = 0; let changed = 0; let reread = 0; let stopped = false;
  for (const p of pages) {
    const print = await lookAtPage(deps.fetcher, p.source).catch(() => null);
    if (print === null) continue;
    looked++;
    if (p.page_print === print) continue;
    if (p.page_print === null) {
      await withTenantTx(deps.db, businessId, (tx) => sql`update knowledge_proposals set page_print = ${print}
        where business_id = ${businessId}::uuid and id = ${p.id}::uuid and page_print is null`.execute(tx));
      continue;
    }
    changed++;
    if (stopped) continue;
    const out = await rereadPageFacts(deps.db, businessId, p.id, 'weekly', {
      fetcher: deps.fetcher, reader: deps.reader,
      ...(deps.spent ? { spent: (u: { llmCalls: number; inputTokens: number; outputTokens: number }) => deps.spent!(businessId, u) } : {}),
    }).catch(() => null);
    if (out?.ok) { if (!out.again) reread++; }
    else if (out && (out.reason === 'allowance_used' || out.reason === 'not_configured')) stopped = true;
  }
  await withTenantTx(deps.db, businessId, (tx) => markSiteLooked(tx, businessId));
  if (reread > 0) await deps.alert?.(businessId, reread);
  return { looked, changed, reread, stopped };
}

/** The daily job: every workspace due its weekly look. One site's failure never stops the next. */
export async function lookAtEverySite(deps: SiteRereadDeps, parse: (raw: string) => BusinessId | null): Promise<{ readonly sites: number; readonly reread: number; readonly failed: number }> {
  // Rule 204 — a showcase's website is never fetched.
  const due = await withoutShowcases(deps.db, (await sql<{ business_id: string }>`select business_id::text as business_id from site_reading_workspaces()`.execute(deps.db)).rows);
  let sites = 0; let reread = 0; let failed = 0;
  for (const d of due) {
    const b = parse(d.business_id);
    if (!b) continue;
    try { const out = await lookAtSite(deps, b); sites++; reread += out.reread; } catch { failed++; }
  }
  return { sites, reread, failed };
}
