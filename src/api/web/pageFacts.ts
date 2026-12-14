import { assistantReturnHref } from './assistantNavigation.js';
import { markSmall } from '../../core/owner/brand.js';
import { createHash, randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { allowanceOf, allowanceUsed } from '../../db/allowance.js';
import { pageText, containFacts, readingShareAtMost, type PageFact } from '../../core/owner/pageFacts.js';
import { StoreFetchError, type StoreFetcher } from '../../net/publicFetch.js';
import type { PageFactsReader } from '../../llm/ports.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import { esc, back, deeper } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import * as show from './values.js';
import { clashWith } from '../../core/owner/siteClash.js';
import { taughtFacts } from '../../db/siteReading.js';

/**
 * EXT — A PAGE OF HER SITE, LEARNED LINE BY LINE.
 *
 * She gives the address of her shipping, returns, payment or care page (or
 * pastes its text). The page is fetched as any public page is (no private
 * address, ten seconds, five megabytes), read as text, and the model proposes
 * facts with the sentence each came from; a quote the page does not hold is
 * dropped (`containFacts`). The proposal is kept; NOTHING is written until she
 * ticks lines — none is ticked for her — and only those become her knowledge
 * (business-level, her own words confirmed), on the audit trail.
 */
export type PageFactsRefusal = 'not_an_address' | 'not_public' | 'unreachable' | 'too_large' | 'not_a_page'
  | 'nothing_read' | 'allowance_used' | 'reader_failed' | 'not_configured' | 'under_way';

export type Proposal = {
  readonly id: string; readonly source: string; readonly lines: readonly (PageFact & { readonly key: string })[];
  readonly createdAt: Date; readonly decidedAt: Date | null; readonly written: number | null;
  /** 0220 — the newer reading that took this one's place, if any. */
  readonly replacedBy: string | null;
  /** 0220 — the approved reading this one would replace once approved, and when that one was approved. */
  readonly rereadOf: { readonly id: string; readonly decidedAt: Date | null } | null;
};

type Deps = {
  readonly fetcher: StoreFetcher;
  readonly reader?: PageFactsReader | undefined;
  readonly spent?: ((u: { llmCalls: number; inputTokens: number; outputTokens: number }) => Promise<void>) | undefined;
};
type Lines = readonly (PageFact & { readonly key: string })[];

/** The page at an address, as text; why not, when it cannot be had. Costs nothing: no model is asked. */
async function fetchPage(fetcher: StoreFetcher, url: string): Promise<{ readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: PageFactsRefusal }> {
  try {
    const page = await fetcher.get(url);
    if (page.status < 200 || page.status >= 300 || !/html|text\/plain/i.test(page.contentType)) return { ok: false, reason: 'not_a_page' };
    return { ok: true, text: pageText(page.body) };
  } catch (e) {
    const why = e instanceof StoreFetchError ? e.reason : 'unreachable';
    return { ok: false, reason: why === 'not_public' ? 'not_public' : why === 'too_large' ? 'too_large' : 'unreachable' };
  }
}

/** Rule 175 (0280) — a page's text known again by 16 hex of its SHA-256: how the weekly look sees it changed. */
export const pagePrint = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** Rule 175 — the page at an address, fetched (free) for its fingerprint only; null when it cannot be had. */
export async function lookAtPage(fetcher: StoreFetcher, url: string): Promise<string | null> {
  const page = await fetchPage(fetcher, url);
  return page.ok ? pagePrint(page.text) : null;
}

/** The one paid step: within the day's allowance, the model reads the text; its spend is recorded whatever it found. */
async function readFacts(db: Db, bid: BusinessId, deps: Deps, text: string): Promise<{ readonly ok: true; readonly lines: Lines } | { readonly ok: false; readonly reason: PageFactsRefusal }> {
  if (!deps.reader) return { ok: false, reason: 'not_configured' };
  if (text.length < 20) return { ok: false, reason: 'nothing_read' };
  const allowance = await withTenantTx(db, bid, (tx) => allowanceOf(tx));
  if (allowanceUsed(allowance)) return { ok: false, reason: 'allowance_used' };
  let read: Awaited<ReturnType<PageFactsReader['read']>>;
  try {
    read = await deps.reader.read({ text });
  } catch {
    return { ok: false, reason: 'reader_failed' };
  }
  await deps.spent?.({ llmCalls: 1, inputTokens: read.usage.inputTokens, outputTokens: read.usage.outputTokens });
  const facts = containFacts(read.facts, text);
  if (facts.length === 0) return { ok: false, reason: 'nothing_read' };
  return { ok: true, lines: facts.map((f, i) => ({ key: `f${i + 1}`, ...f })) };
}

/** "myshop.com/pages/shipping" → a public https address; null when it is not one. */
export function pageAddress(raw: string): string | null {
  const v = raw.trim();
  if (!v || v.length > 500) return null;
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`); } catch { return null; }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname)) return null;
  return url.toString();
}

export async function startPageFacts(
  db: Db, businessIdRaw: string, actor: string, deps: Deps,
  input: {
    readonly address: string; readonly text: string;
    /** Jury fix D11 — the text came from a document she uploaded: its name is the reading's source, never its bytes. */
    readonly fileName?: string;
  },
): Promise<{ readonly ok: true; readonly id: string; readonly again?: 'waiting' | 'approved' } | { readonly ok: false; readonly reason: PageFactsRefusal }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, reason: 'unreachable' };
  if (!deps.reader) return { ok: false, reason: 'not_configured' };
  // B19 — the same page sent again while its reading still waits for her ticks is that reading, not a second one:
  // nothing fetched, no model asked, nothing charged. 0220 — and an address whose newest reading she approved opens
  // that reading too: reading it again is its own step, with what it uses of the day's allowance shown first.
  const kept = async (source: string) => withTenantTx(db, bid.value, async (tx) => {
    const r = (await sql<{ id: string; decided: boolean }>`
      select id::text as id, decided_at is not null as decided from knowledge_proposals
       where business_id = ${bid.value} and source = ${source} and replaced_by is null
         and (decided_at is null or not ${isPasted(source)})
       order by created_at desc limit 1`.execute(tx)).rows[0];
    return r ? { id: r.id, again: r.decided ? 'approved' as const : 'waiting' as const } : null;
  });
  let text: string; let source: string; let print: string | null = null;
  if (input.text.trim()) {
    text = pageText(input.text);
    // B19 — text pasted is known again by its fingerprint (never kept itself): `pasted:` and 16 hex of its SHA-256.
    // D11 — a document's text the same way, with its name: `file:<16 hex>:<name>`.
    const print = createHash('sha256').update(text).digest('hex').slice(0, 16);
    const named = input.fileName?.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
    source = named ? `${FILE}:${print}:${named}` : `${PASTED}:${print}`;
    const again = await kept(source);
    if (again) return { ok: true, ...again };
  } else {
    const url = pageAddress(input.address);
    if (!url) return { ok: false, reason: 'not_an_address' };
    const again = await kept(url.slice(0, 500));
    if (again) return { ok: true, ...again };
    const page = await fetchPage(deps.fetcher, url);
    if (!page.ok) return page;
    text = page.text;
    source = url;
    print = pagePrint(text);
  }
  const read = await readFacts(db, bid.value, deps, text);
  if (!read.ok) return read;
  const id = await withTenantTx(db, bid.value, async (tx) => (await sql<{ id: string }>`
    insert into knowledge_proposals (business_id, source, lines, created_by, page_print)
    values (${bid.value}, ${source.slice(0, 500)}, ${JSON.stringify(read.lines)}::jsonb, ${actor.slice(0, 120)}, ${print})
    returning id::text as id`.execute(tx)).rows[0]!.id);
  return { ok: true, id };
}

/**
 * 0220 — WHAT READING IT AGAIN USES, said before she confirms: at most this share of today's allowance (the ceiling
 * of one reading, `readingShareAtMost`), and how much is used so far; or that the workspace has no daily limit; or
 * that today's allowance is used, and then there is nothing to confirm.
 */
export type RereadCharge = { readonly kind: 'share'; readonly atMost: number; readonly used: number }
  | { readonly kind: 'no_limit' } | { readonly kind: 'used' };
export async function rereadCharge(db: Db, businessIdRaw: string): Promise<RereadCharge> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { kind: 'used' };
  const a = await withTenantTx(db, bid.value, (tx) => allowanceOf(tx));
  if (allowanceUsed(a)) return { kind: 'used' };
  if (!a.budget) return { kind: 'no_limit' };
  return { kind: 'share', atMost: readingShareAtMost(a.budget), used: Math.min(100, a.pctUsed ?? 0) };
}

/** Claimed longer ago than this, a reading in progress is taken as dead (a fetch is 10 s; a reading two tries of 90). */
const CLAIM_STALE = '5 minutes';

/**
 * 0220 — READ THE PAGE AGAIN: one new, paid reading of the same address, only from the confirm step.
 *   · the old reading still waits → the new one replaces it, in the transaction that writes the new one;
 *   · the old reading was approved → its knowledge stays live; the new one waits (`reread_of`), and only approving
 *     it replaces those lines (`confirmPageFacts`). A re-read of it already waiting is opened instead (no charge).
 * Two clicks pay once: the old reading is CLAIMED before anything is fetched, and a claim younger than five minutes
 * refuses (`under_way`). Whatever happens, the claim is let go; a page that cannot be fetched costs nothing, and a
 * reading that finds nothing has used its allowance (the confirm step says so) and leaves the old reading as it was.
 */
export async function rereadPageFacts(db: Db, businessIdRaw: string, oldId: string, actor: string, deps: Deps,
): Promise<{ readonly ok: true; readonly id: string; readonly again?: 'waiting' } | { readonly ok: false; readonly reason: PageFactsRefusal | 'gone' }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !UUID.test(oldId)) return { ok: false, reason: 'gone' };
  if (!deps.reader) return { ok: false, reason: 'not_configured' };
  const claim = await withTenantTx(db, bid.value, async (tx) => {
    const o = (await sql<{ source: string; decided: boolean; replaced: boolean; reread_of: string | null; claimed: boolean }>`
      select source, decided_at is not null as decided, replaced_by is not null as replaced, reread_of::text as reread_of,
             coalesce(reread_started_at > now() - ${CLAIM_STALE}::interval, false) as claimed
        from knowledge_proposals where business_id = ${bid.value} and id = ${oldId}::uuid for update`.execute(tx)).rows[0];
    if (!o || o.replaced || isPasted(o.source)) return { kind: 'gone' } as const;
    if (o.decided) {
      const open = (await sql<{ id: string }>`
        select id::text as id from knowledge_proposals
         where business_id = ${bid.value} and reread_of = ${oldId}::uuid and decided_at is null and replaced_by is null`.execute(tx)).rows[0];
      if (open) return { kind: 'open', id: open.id } as const;
    }
    if (o.claimed) return { kind: 'under_way' } as const;
    await sql`update knowledge_proposals set reread_started_at = now() where business_id = ${bid.value} and id = ${oldId}::uuid`.execute(tx);
    // An approved reading is replaced only on approval; a waiting one now — passing on what IT would replace.
    return { kind: 'claimed', source: o.source, rereadOf: o.decided ? oldId : o.reread_of, replaces: o.decided ? null : oldId } as const;
  });
  if (claim.kind === 'gone') return { ok: false, reason: 'gone' };
  if (claim.kind === 'open') return { ok: true, id: claim.id, again: 'waiting' };
  if (claim.kind === 'under_way') return { ok: false, reason: 'under_way' };
  const letGo = () => withTenantTx(db, bid.value, async (tx) => {
    await sql`update knowledge_proposals set reread_started_at = null where business_id = ${bid.value} and id = ${oldId}::uuid`.execute(tx);
  });
  try {
    const url = pageAddress(claim.source);
    if (!url) { await letGo(); return { ok: false, reason: 'not_an_address' }; }
    const page = await fetchPage(deps.fetcher, url);
    if (!page.ok) { await letGo(); return page; }
    const read = await readFacts(db, bid.value, deps, page.text);
    if (!read.ok) { await letGo(); return read; }
    const id = randomUUID();
    await withTenantTx(db, bid.value, async (tx) => {
      // The old reading leaves first (its key to the new one is checked at commit), so the one-waiting index holds.
      if (claim.replaces) {
        await sql`update knowledge_proposals set replaced_by = ${id}::uuid, reread_started_at = null
                   where business_id = ${bid.value} and id = ${claim.replaces}::uuid and replaced_by is null`.execute(tx);
      }
      await sql`insert into knowledge_proposals (id, business_id, source, lines, created_by, reread_of, page_print)
                values (${id}::uuid, ${bid.value}, ${claim.source}, ${JSON.stringify(read.lines)}::jsonb, ${actor.slice(0, 120)},
                        ${claim.rereadOf}::uuid, ${pagePrint(page.text)})`.execute(tx);
      await sql`update knowledge_proposals set reread_started_at = null where business_id = ${bid.value} and id = ${oldId}::uuid`.execute(tx);
    });
    return { ok: true, id };
  } catch (e) {
    await letGo();
    throw e;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Text pasted rather than an address: `pasted` before B19, `pasted:<fingerprint>` since. */
const PASTED = 'pasted';
/** Jury fix D11 — a document she uploaded. Like pasted text, it cannot be fetched again: it is read again by uploading. */
const FILE = 'file';
const fileName = (source: string): string | null => (source.startsWith(`${FILE}:`) ? source.split(':').slice(2).join(':') || null : null);
export const isPasted = (source: string): boolean => source === PASTED || source.startsWith(`${PASTED}:`) || source.startsWith(`${FILE}:`);
/** What a proposal's source is called on a page: the address's host, the document's name, or "text you pasted". */
export const sourceLabel = (locale: Locale, source: string, whole = false): string => {
  const file = fileName(source);
  if (file) return file;
  if (isPasted(source)) return t(locale, 'pageFacts.pasted');
  if (whole) return source;
  try { return new URL(source).hostname; } catch { return source; }
};

/** B19 — the readings still waiting for her ticks, newest first: found again on the knowledge page after leaving. */
export type OpenProposal = { readonly id: string; readonly source: string; readonly lines: number; readonly createdAt: Date };
export async function loadProposal(db: Db, businessIdRaw: string, id: string): Promise<Proposal | null> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !UUID.test(id)) return null;
  const r = await withTenantTx(db, bid.value, async (tx) => (await sql<{ id: string; source: string; lines: unknown; created_at: Date; decided_at: Date | null; written: number | null;
    replaced_by: string | null; reread_of: string | null; reread_of_decided_at: Date | null }>`
    select p.id::text as id, p.source, p.lines, p.created_at, p.decided_at, p.written, p.replaced_by::text as replaced_by,
           p.reread_of::text as reread_of, o.decided_at as reread_of_decided_at
      from knowledge_proposals p left join knowledge_proposals o on o.id = p.reread_of and o.business_id = p.business_id
     where p.business_id = ${bid.value} and p.id = ${id}::uuid`.execute(tx)).rows[0]);
  if (!r) return null;
  const lines = (Array.isArray(r.lines) ? r.lines : []).flatMap((x: unknown) => {
    const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
    return typeof o['key'] === 'string' && typeof o['fact'] === 'string' && typeof o['quote'] === 'string'
      ? [{ key: o['key'], fact: o['fact'], quote: o['quote'] }] : [];
  });
  return { id: r.id, source: r.source, lines, createdAt: r.created_at, decidedAt: r.decided_at, written: r.written,
    replacedBy: r.replaced_by, rereadOf: r.reread_of ? { id: r.reread_of, decidedAt: r.reread_of_decided_at } : null };
}

/** Only the ticked lines become knowledge; none ticked writes nothing. Once decided, a proposal is closed. */
export async function confirmPageFacts(
  db: Db, businessIdRaw: string, id: string, actor: string, ticked: readonly string[], label: string,
): Promise<{ readonly kind: 'written'; readonly n: number; readonly replaced: number; readonly held: number } | { readonly kind: 'none_ticked' } | { readonly kind: 'gone' }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !UUID.test(id)) return { kind: 'gone' };
  return withTenantTx(db, bid.value, async (tx) => {
    const p = (await sql<{ source: string; lines: unknown; decided_at: Date | null; replaced_by: string | null; reread_of: string | null }>`
      select source, lines, decided_at, replaced_by::text as replaced_by, reread_of::text as reread_of
        from knowledge_proposals where business_id = ${bid.value} and id = ${id}::uuid for update`.execute(tx)).rows[0];
    if (!p || p.decided_at || p.replaced_by) return { kind: 'gone' } as const;
    const want = new Set(ticked);
    const lines = (Array.isArray(p.lines) ? p.lines : []) as { key?: unknown; fact?: unknown }[];
    const chosen = lines.filter((l) => typeof l.key === 'string' && want.has(l.key) && typeof l.fact === 'string');
    if (chosen.length === 0) return { kind: 'none_ticked' } as const;
    // Rule 175 — a line read from a web page that disagrees with what she taught is held back, ticked or not: what she
    // taught wins. The review page showed it beside the taught line, its tick box off.
    const taught = /^https?:\/\//.test(p.source) ? await taughtFacts(tx, bid.value) : [];
    const kept = chosen.filter((l) => clashWith(String(l.fact), taught) === null);
    const held = chosen.length - kept.length;
    if (kept.length === 0) return { kind: 'written', n: 0, replaced: 0, held } as const;
    for (const l of kept) {
      await sql`insert into product_knowledge (business_id, product_id, kind, label, content, source, from_proposal)
                values (${bid.value}, null, 'faq', ${label.slice(0, 200)}, ${String(l.fact)}, 'owner_confirmed', ${id}::uuid)`.execute(tx);
    }
    // 0220 — a reading of a page she had approved replaces that reading's lines only now, as she approves it: they are
    // archived (never deleted), and the old reading is marked replaced. Lines she wrote herself are not the reading's.
    let replaced = 0;
    if (p.reread_of) {
      replaced = (await sql<{ id: string }>`
        update product_knowledge set status = 'archived', updated_at = now()
         where business_id = ${bid.value} and from_proposal = ${p.reread_of}::uuid and status = 'active'
        returning id::text as id`.execute(tx)).rows.length;
      await sql`update knowledge_proposals set replaced_by = ${id}::uuid
                 where business_id = ${bid.value} and id = ${p.reread_of}::uuid and replaced_by is null`.execute(tx);
    }
    await sql`update knowledge_proposals set decided_at = now(), written = ${kept.length} where business_id = ${bid.value} and id = ${id}::uuid`.execute(tx);
    await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
              values (${bid.value}, null, 'knowledge_imported', ${actor}, ${JSON.stringify({ proposal: id, written: kept.length, of: lines.length, ...(held > 0 ? { held } : {}), ...(p.reread_of ? { replaces: p.reread_of, archived: replaced } : {}) })}::jsonb)`.execute(tx);
    return { kind: 'written', n: kept.length, replaced, held } as const;
  });
}

/**
 * The form, on the knowledge page: an address, or the page's text pasted.
 * Phase 6 — a page that came to nothing says why UNDER THE FIELD, on the
 * knowledge page itself, with what was typed still in it; it was a page of its
 * own ("Nothing was read") that lost the address.
 */
export type PageFactsKept = { readonly address: string; readonly text: string; readonly reason: PageFactsRefusal };
export function renderPageFactsForm(locale: Locale, kept: PageFactsKept | null = null, open: readonly OpenProposal[] = []): string {
  const bad = kept ? ' aria-invalid="true" aria-describedby="pf-err" autofocus' : '';
  // B19 — a reading left before it was ticked is found here again, each a door back to its lines.
  const waiting = open.length === 0 ? '' : `<h3 class="sub3" id="pf-waiting">${esc(t(locale, 'pageFacts.waiting.title'))}</h3>
    <ul class="rows">${open.map((p) => `<li class="row"><a class="deeper" href="/app/assistant/knowledge/readings/${esc(p.id)}"><bdi>${esc(sourceLabel(locale, p.source))}</bdi></a>
      <span class="caption muted">${esc(t(locale, 'pageFacts.waiting.row', { n: show.count(locale, p.lines), date: show.date(locale, p.createdAt) }))}</span></li>`).join('')}</ul>`;
  return `<div class="block" id="from-page">
    <h2>${esc(t(locale, 'pageFacts.title'))}</h2>
    ${waiting}
    ${/* Phase 9 (V1-365) — the section's description at the lede's size, its field as wide as the teach form's. */ ''}
    <p class="fdesc">${esc(t(locale, 'pageFacts.intro'))}</p>
    <form method="post" action="/app/knowledge/from-page" class="pform">
      <label class="pq" for="pf-address"><span>${esc(t(locale, 'pageFacts.address'))}</span></label>
      <input id="pf-address" type="text" name="address" inputmode="url" autocapitalize="none" spellcheck="false" dir="ltr" maxlength="500" placeholder="myshop.com/pages/shipping"${
        kept ? ` value="${esc(kept.address)}"` : ''}${kept && !kept.text ? bad : ''} />
      ${kept ? `<p class="perr" role="alert" id="pf-err">${esc(t(locale, `pageFacts.refused.${kept.reason}` as MessageKey))}</p>` : ''}
      <details${kept?.text ? ' open' : ''}><summary>${esc(t(locale, 'pageFacts.pasteInstead'))}</summary>
        <textarea name="text" rows="6" dir="auto" maxlength="60000" aria-label="${esc(t(locale, 'pageFacts.pasteInstead'))}"${kept?.text ? bad : ''}>${esc(kept?.text ?? '')}</textarea></details>
      <button class="btn" type="submit">${esc(t(locale, 'pageFacts.read'))}</button>
    </form>
  </div>`;
}

/**
 * The proposal: each line with the sentence it came from; none ticked. 0220 — a reading of an address offers "Read
 * the page again" (a door to the confirm step) wherever a reader exists; one a newer reading replaced says so and
 * leads to it; one that would replace an approved reading says so above its lines.
 */
export function renderProposal(p: Proposal, locale: Locale, flash: Flash | null, canReread = false, returnHref='',
  /** Rule 175 — the lines that disagree with what she taught (their key → the taught line): shown, never tickable. */
  held: ReadonlyMap<string, string> = new Map()): string {
  const from=assistantReturnHref(returnHref,'/app/assistant/knowledge?view=readings');
  const reading=(id:string,again=false)=>'/app/assistant/knowledge/readings/'+encodeURIComponent(id)+(again?'/again':'')+'?from='+encodeURIComponent(from);
  // UI Block 6 (F31) — each line is the page's sentence and what would be learned from it, side by side in two neutral
  // columns named once above them; the tick sits beside what it approves. On a phone the two are one linked section,
  // each part saying its own name. No wash: the assistant's seal marks what it read.
  const heads=`<div class="reading-heads" aria-hidden="true"><span>${esc(t(locale,'pageFacts.colSource'))}</span><span>${esc(t(locale,'pageFacts.colFact'))}</span></div>`;
  const lines=(editable:boolean)=>`${heads}<ul class="rows reading-lines">${p.lines.map(l=>`<li class="reading-line"><blockquote><span class="caption muted rl-name">${esc(t(locale,'assistantKnowledge.sourceSentence'))}</span><p dir="auto">${esc(l.quote)}</p></blockquote>${editable&&held.has(l.key)?`<div class="reading-fact held"><span class="caption muted rl-name">${esc(t(locale,'pageFacts.colFact'))}</span><span dir="auto">${markSmall(16,null)}${esc(l.fact)}</span><p class="caption" id="held-${esc(l.key)}">${esc(t(locale,'site.held',{taught:held.get(l.key)??''}))}</p></div>`:editable?`<label class="pcheck"><input type="checkbox" name="line:${esc(l.key)}"><span class="rl-fact"><span class="caption muted rl-name">${esc(t(locale,'pageFacts.colFact'))}</span><span dir="auto">${markSmall(16,null)}${esc(l.fact)}</span></span></label>`:`<div class="reading-fact"><span class="caption muted rl-name">${esc(t(locale,'pageFacts.colFact'))}</span><span dir="auto">${markSmall(16,null)}${esc(l.fact)}</span></div>`}</li>`).join('')}</ul>`;
  const head=`<div class="reading-review">${back(from,t(locale,'nav.knowledge'))}<h1 class="page">${esc(t(locale,'pageFacts.reviewTitle'))}</h1>${flashBanner(flash)}<p>${esc(t(locale,'pageFacts.from',{source:sourceLabel(locale,p.source,true)}))}</p><p class="caption muted">${esc(show.dateYear(locale,p.createdAt))}</p>`;
  const original=`<details><summary>${esc(t(locale,'assistantKnowledge.proposed'))}</summary>${lines(false)}</details>`;
  if(p.replacedBy)return `${head}<p id="replaced">${esc(t(locale,'pageFacts.replaced'))}</p><p>${deeper(reading(p.replacedBy),t(locale,'pageFacts.replaced.open'))}</p>${original}</div>`;
  const again=canReread&&!isPasted(p.source)?`<p id="reread">${deeper(reading(p.id,true),t(locale,'pageFacts.reread.door'))}</p>`:'';
  if(p.decidedAt)return `${head}<p>${esc(t(locale,'pageFacts.decided',{n:show.count(locale,p.written??0),date:show.date(locale,p.decidedAt)}))}</p>${original}${again}</div>`;
  return `${head}${p.rereadOf?.decidedAt?`<p id="replaces">${esc(t(locale,'pageFacts.replacesOn',{date:show.date(locale,p.rereadOf.decidedAt)}))}</p>`:''}<p>${esc(t(locale,'pageFacts.tickIntro'))}</p><form method="post" action="/app/knowledge/from-page/${esc(p.id)}/confirm" class="pform"><input type="hidden" name="from" value="${esc(from)}">${lines(true)}<button class="btn" type="submit">${esc(t(locale,'pageFacts.confirm'))}</button></form>${again}</div>`;
}

/**
 * 0220 — the confirm step of "Read the page again": what happens to this reading, what the new one uses of today's
 * allowance, and — before the button — that a reading which finds nothing still uses it. Used up: the reason, no button.
 */
export function renderReread(p: Proposal, charge: RereadCharge, locale: Locale, refused: PageFactsRefusal | null = null, returnHref=''): string {
  const cost = charge.kind === 'share' ? t(locale, 'pageFacts.reread.charge', { at: charge.atMost, used: charge.used })
    : charge.kind === 'no_limit' ? t(locale, 'pageFacts.reread.noLimit') : null;
  // UI Block 6 (F31) — one compact confirmation: the page, what happens to this reading, then the allowance note and
  // the button together in one panel; nothing said before was dropped, and nothing moved after the button.
  return `${back(`/app/assistant/knowledge/readings/${esc(p.id)}?from=${encodeURIComponent(assistantReturnHref(returnHref,'/app/assistant/knowledge?view=readings'))}`, t(locale, 'pageFacts.reviewTitle'))}
    <h1 class="page">${esc(t(locale, 'pageFacts.reread.title'))}</h1>
    <section class="reread-confirm"><p class="rr-source">${esc(t(locale, 'pageFacts.from', { source: sourceLabel(locale, p.source, true) }))}</p>
    <p>${esc(t(locale, 'pageFacts.reread.intro'))} ${esc(t(locale, p.decidedAt ? 'pageFacts.reread.keepsApproved' : 'pageFacts.reread.replacesWaiting'))}</p>
    ${refused ? `<p class="perr" role="alert" id="reread-err">${esc(t(locale, `pageFacts.refused.${refused}` as MessageKey))}</p>` : ''}
    ${cost === null ? (refused === 'allowance_used' ? '' : `<p class="perr" role="alert">${esc(t(locale, 'pageFacts.refused.allowance_used'))}</p>`)
      : `<div class="rr-cost"><p id="reread-cost">${esc(cost)}</p>
    <p id="reread-nothing">${esc(t(locale, 'pageFacts.reread.nothingCounts'))}</p>
    <form method="post" action="/app/knowledge/from-page/${esc(p.id)}/again" class="pform"><input type="hidden" name="from" value="${esc(assistantReturnHref(returnHref,'/app/assistant/knowledge?view=readings'))}">
      <button class="btn send" type="submit">${esc(t(locale, 'pageFacts.reread.button'))}</button>
    </form></div>`}</section>`;
}

