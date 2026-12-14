import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { DEFAULT_LOOK, PLATFORMS, type Corner, type Platform, type WebChatLook } from '../core/channel/webChatLook.js';

/**
 * Rule 173 (0278) — how the chat looks on the business's own site, and where it may appear. One row per workspace,
 * written by the owner on Settings › Channels › Your website; read by the chat page and the button it draws.
 * A workspace with no row has the default look: black, the catalogue's first line, right corner, hello after 20 s.
 */
export async function loadLook(tx: Tx, businessId: BusinessId): Promise<WebChatLook> {
  const r = (await sql<{
    tone: string | null; greeting: string | null; questions: string[]; corner: string; hello_after: number | null;
    site_url: string | null; site_hosts: string[]; platform: string | null; checked_at: Date | null; check_found: boolean | null; helpdesk: string | null;
  }>`select tone, greeting, questions, corner, hello_after, site_url, site_hosts, platform, checked_at, check_found, helpdesk
       from web_chat_look where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  if (!r) return DEFAULT_LOOK;
  return {
    tone: r.tone, greeting: r.greeting, questions: r.questions ?? [], corner: (r.corner === 'left' ? 'left' : 'right') as Corner,
    helloAfter: r.hello_after, siteUrl: r.site_url, siteHosts: r.site_hosts ?? [],
    platform: PLATFORMS.includes(r.platform as Platform) ? r.platform as Platform : null,
    checkedAt: r.checked_at ? new Date(r.checked_at) : null, checkFound: r.check_found, helpdesk: r.helpdesk,
  };
}

type Written = Omit<WebChatLook, 'platform' | 'checkedAt' | 'checkFound'>;

/** The owner's form, saved. A new site address forgets the last check (it was of another site). */
export async function saveLook(tx: Tx, businessId: BusinessId, look: Written): Promise<void> {
  await sql`insert into web_chat_look (business_id, tone, greeting, questions, corner, hello_after, site_url, site_hosts, helpdesk)
    values (${businessId}::uuid, ${look.tone}, ${look.greeting}, ${sql.val(look.questions)}::text[], ${look.corner},
            ${look.helloAfter}, ${look.siteUrl}, ${sql.val(look.siteHosts)}::text[], ${look.helpdesk})
    on conflict (business_id) do update set
      tone = excluded.tone, greeting = excluded.greeting, questions = excluded.questions, corner = excluded.corner,
      hello_after = excluded.hello_after, site_hosts = excluded.site_hosts, helpdesk = excluded.helpdesk,
      platform = case when web_chat_look.site_url is distinct from excluded.site_url then null else web_chat_look.platform end,
      checked_at = case when web_chat_look.site_url is distinct from excluded.site_url then null else web_chat_look.checked_at end,
      check_found = case when web_chat_look.site_url is distinct from excluded.site_url then null else web_chat_look.check_found end,
      -- Rule 175 — a new site is looked at by the next daily run, not a week after the old one was.
      site_looked_at = case when web_chat_look.site_url is distinct from excluded.site_url then null else web_chat_look.site_looked_at end,
      site_url = excluded.site_url, updated_at = now()`.execute(tx);
}

/** What "Check my site" found: what the site is built with, and whether the line is on its home page. */
export async function saveCheck(tx: Tx, businessId: BusinessId, platform: Platform, found: boolean): Promise<void> {
  await sql`insert into web_chat_look (business_id, platform, checked_at, check_found)
    values (${businessId}::uuid, ${platform}, now(), ${found})
    on conflict (business_id) do update set platform = excluded.platform, checked_at = excluded.checked_at,
      check_found = excluded.check_found, updated_at = now()`.execute(tx);
}

/** The business's logo for the chat's head: the one it gave its invoices (0275), if any. */
export async function chatLogo(tx: Tx, businessId: BusinessId): Promise<{ readonly type: string; readonly bytes: Buffer; readonly at: Date } | null> {
  const r = (await sql<{ type: string | null; bytes: Buffer | null; at: Date | null }>`
    select logo_type as type, logo_bytes as bytes, logo_at as at from books_settings where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return r?.type && r.bytes && r.at ? { type: r.type, bytes: r.bytes, at: new Date(r.at) } : null;
}
