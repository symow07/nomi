import { inflateRawSync } from 'node:zlib';
import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { StoreFetchError, type StoreFetcher } from '../../net/publicFetch.js';
import type { PageFactsReader, PageTranscriber } from '../../llm/ports.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import { esc, back } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import { pageAddress, startPageFacts, type PageFactsRefusal, type RereadCharge } from './pageFacts.js';
import { allowanceOf, allowanceUsed } from '../../db/allowance.js';

/**
 * Jury fix D11 (AGENT-12, AGENT-M1) — MORE WAYS IN FOR WHAT THE ASSISTANT KNOWS.
 *
 *   · THE WHOLE SITE. She gives her shop's address; its home page is fetched (free: no model is asked) and the pages
 *     it links to on the same site are listed, the shipping, delivery, returns and refund pages first and ticked.
 *     She chooses; each chosen page is then read exactly as one page always was (`startPageFacts`): a paid reading
 *     inside the day's allowance, whose lines wait for her ticks. A page read before shows its reading, with "Read the
 *     page again" there (0220). Coming back to the site later lists it afresh: that is reading the site again.
 *   · A DOCUMENT. A PDF, a Word document (.docx), a spreadsheet (.xlsx, .csv) or a text file becomes text, and that
 *     text is read as pasted text is, under the document's name. Word and spreadsheet files are opened here (free);
 *     a PDF is transcribed by the page reader first, one more paid call, and only where the provider reads PDFs.
 *
 * Nothing is learned until she ticks lines, as before. What a reading uses of the allowance is said before she reads.
 */

/** At most this many pages are listed for one site, and read with one press. */
export const SITE_PAGES_AT_MOST = 12;
export const SITE_READ_AT_ONCE = 5;

/** The pages a customer's questions are answered on: these are ticked for her. */
const SUGGESTED = /ship|deliver|livraison|envio|envío|entrega|return|retour|devoluc|refund|rembours|reembols|exchange|echange|échange|cambio/i;
/** Worth reading, after those. */
const USEFUL = /faq|question|help|aide|ayuda|about|a-propos|sobre|care|entretien|cuidado|size|taille|talla|guide|payment|paiement|pago|contact|polic|terms|conditions|warranty|garantie|garant/i;
/** Never a page of answers: carts, accounts, searches, files. */
const SKIP = /\/(cart|account|login|logout|register|checkout|search|wishlist|compare)(\/|$)|\.(jpe?g|png|gif|webp|svg|pdf|zip|css|js|xml|json|mp4|mp3)$/i;

export type SiteLink = { readonly url: string; readonly label: string; readonly suggested: boolean };

/** The pages a home page links to on its own site, best first; the home page itself leads. Pure. */
export function siteLinks(html: string, home: string, max = SITE_PAGES_AT_MOST): readonly SiteLink[] {
  const base = new URL(home);
  const host = base.hostname.replace(/^www\./, '');
  const seen = new Map<string, { label: string; score: number }>();
  const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u: URL;
    try { u = new URL(m[1]!.trim(), base); } catch { continue; }
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.hostname.replace(/^www\./, '') !== host) continue;
    u.hash = ''; u.search = '';
    const path = u.pathname.replace(/\/+$/, '') || '/';
    if (path === '/' || SKIP.test(path)) continue;
    const url = `${u.protocol}//${u.host}${path}`;
    const label = strip(m[2] ?? '').slice(0, 80) || decodeURIComponent(path.split('/').pop() ?? path).replace(/[-_]+/g, ' ');
    const words = `${path} ${label}`;
    const score = SUGGESTED.test(words) ? 3 : USEFUL.test(words) ? 2 : /\/(pages|policies|help|info)\//i.test(path) ? 1 : 0;
    const had = seen.get(url);
    if (!had || had.score < score) seen.set(url, { label: had?.label || label, score });
  }
  const ranked = [...seen].filter(([, v]) => v.score > 0)
    .sort((a, b) => b[1].score - a[1].score || a[0].length - b[0].length || a[0].localeCompare(b[0]));
  const homeUrl = `${base.protocol}//${base.host}/`;
  return [{ url: homeUrl, label: base.host, suggested: false },
    ...ranked.slice(0, max - 1).map(([url, v]) => ({ url, label: v.label, suggested: v.score === 3 }))];
}

export type SitePage = SiteLink & { readonly reading: { readonly id: string; readonly decided: boolean } | null };
export type SiteView = { readonly address: string; readonly pages: readonly SitePage[]; readonly charge: RereadCharge };

/** The site's pages, with what was read of each before. Fetches the home page only; no model is asked. */
export async function discoverSite(
  db: Db, businessIdRaw: string, fetcher: StoreFetcher, raw: string, charge: RereadCharge,
): Promise<{ readonly ok: true; readonly view: SiteView } | { readonly ok: false; readonly reason: PageFactsRefusal }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, reason: 'unreachable' };
  const url = pageAddress(raw);
  if (!url) return { ok: false, reason: 'not_an_address' };
  let html: string;
  try {
    const page = await fetcher.get(url);
    if (page.status < 200 || page.status >= 300 || !/html/i.test(page.contentType)) return { ok: false, reason: 'not_a_page' };
    html = page.body;
  } catch (e) {
    const why = e instanceof StoreFetchError ? e.reason : 'unreachable';
    return { ok: false, reason: why === 'not_public' ? 'not_public' : why === 'too_large' ? 'too_large' : 'unreachable' };
  }
  const links = siteLinks(html, url);
  const readings = await withTenantTx(db, bid.value, (tx) => sql<{ source: string; id: string; decided: boolean }>`
    select distinct on (source) source, id::text as id, decided_at is not null as decided from knowledge_proposals
     where business_id = ${bid.value} and replaced_by is null and source = any(${links.map((l) => l.url)}::text[])
     order by source, created_at desc`.execute(tx)).then((r) => new Map(r.rows.map((x) => [x.source, { id: x.id, decided: x.decided }])));
  return { ok: true, view: { address: url, charge, pages: links.map((l) => ({ ...l, reading: readings.get(l.url) ?? null })) } };
}

type ReadDeps = Parameters<typeof startPageFacts>[3];

/** Read the pages she ticked, a few at a time, each as one page always was. Stops when the allowance is used. */
export async function readSitePages(
  db: Db, businessIdRaw: string, actor: string, deps: ReadDeps, urls: readonly string[],
): Promise<{ readonly read: number; readonly already: number; readonly failed: number; readonly stopped: PageFactsRefusal | null }> {
  let read = 0; let already = 0; let failed = 0; let stopped: PageFactsRefusal | null = null;
  const queue = [...new Set(urls.map((u) => pageAddress(u)).filter((u): u is string => u !== null))].slice(0, SITE_READ_AT_ONCE);
  // One at a time: each reading checks the day's allowance after the one before it is on the ledger, so a press of
  // five can never spend past the day's cap (two readings side by side would both pass on the same, older count).
  const worker = async (): Promise<void> => {
    for (let url = queue.shift(); url && stopped === null; url = queue.shift()) {
      const out = await startPageFacts(db, businessIdRaw, actor, deps, { address: url, text: '' });
      if (out.ok) { if (out.again) already++; else read++; }
      else if (out.reason === 'allowance_used' || out.reason === 'not_configured') stopped = out.reason;
      else failed++;
    }
  };
  await worker();
  return { read, already, failed, stopped };
}

export function renderSitePages(locale: Locale, v: SiteView, flash: Flash | null): string {
  const charge = v.charge.kind === 'share'
    ? t(locale, 'd11.site.charge', { at: v.charge.atMost, used: v.charge.used, n: SITE_READ_AT_ONCE })
    : v.charge.kind === 'no_limit' ? t(locale, 'd11.site.noLimit', { n: SITE_READ_AT_ONCE }) : t(locale, 'd11.site.used');
  const rows = v.pages.map((p, i) => {
    const before = p.reading
      ? `<a class="caption" href="/app/assistant/knowledge/readings/${esc(p.reading.id)}">${esc(t(locale, p.reading.decided ? 'd11.site.learned' : 'd11.site.waiting'))}</a>` : '';
    return `<li class="row site-page"><label class="pcheck"><input type="checkbox" name="page:${i}" value="${esc(p.url)}"${p.suggested && !p.reading ? ' checked' : ''}${v.charge.kind === 'used' ? ' disabled' : ''} />
      <span><bdi>${esc(p.label)}</bdi> <span class="caption muted" dir="ltr">${esc(new URL(p.url).pathname)}</span></span></label>${before}</li>`;
  }).join('');
  return `<div class="site-reading">${back('/app/assistant/knowledge?view=readings', t(locale, 'nav.knowledge'))}
    <h1 class="page">${esc(t(locale, 'd11.site.title'))}</h1>
    ${flashBanner(flash)}
    <p>${esc(t(locale, 'd11.site.from', { site: new URL(v.address).host }))}</p>
    <p class="fdesc">${esc(t(locale, 'd11.site.intro'))}</p>
    <form method="post" action="/app/knowledge/from-site/read" class="pform">
      <input type="hidden" name="address" value="${esc(v.address)}" />
      <ul class="rows">${rows}</ul>
      <p class="fdesc">${esc(charge)} ${esc(t(locale, 'pageFacts.reread.nothingCounts'))}</p>
      <div class="acts"><button class="btn send" type="submit"${v.charge.kind === 'used' ? ' disabled' : ''}>${esc(t(locale, 'd11.site.read'))}</button></div>
    </form>
    <p class="fdesc">${esc(t(locale, 'd11.site.again'))}</p>
  </div>`;
}

/** The two new ways in, under the page form on the knowledge page. */
export function renderIntakeForms(locale: Locale, o: { readonly pdf: boolean; readonly fileError?: DocumentRefusal | PageFactsRefusal | null; readonly siteError?: PageFactsRefusal | null; readonly site?: string }): string {
  const siteBad = o.siteError ? ' aria-invalid="true" aria-describedby="site-err" autofocus' : '';
  const fileBad = o.fileError ? ' aria-invalid="true" aria-describedby="file-err" autofocus' : '';
  const accept = `${o.pdf ? '.pdf,application/pdf,' : ''}.docx,.xlsx,.csv,.txt`;
  return `<div class="block" id="from-site">
    <h2>${esc(t(locale, 'd11.site.formTitle'))}</h2>
    <p class="fdesc">${esc(t(locale, 'd11.site.formIntro'))}</p>
    <form method="get" action="/app/assistant/knowledge/site" class="pform">
      <label class="pq" for="site-address"><span>${esc(t(locale, 'd11.site.address'))}</span></label>
      <input id="site-address" type="text" name="address" inputmode="url" autocapitalize="none" spellcheck="false" dir="ltr" maxlength="500" placeholder="myshop.com"${o.site ? ` value="${esc(o.site)}"` : ''}${siteBad} />
      ${o.siteError ? `<p class="perr" role="alert" id="site-err">${esc(t(locale, `pageFacts.refused.${o.siteError}` as MessageKey))}</p>` : ''}
      <button class="btn" type="submit">${esc(t(locale, 'd11.site.find'))}</button>
    </form>
  </div>
  <div class="block" id="from-file">
    <h2>${esc(t(locale, 'd11.file.title'))}</h2>
    <p class="fdesc">${esc(t(locale, o.pdf ? 'd11.file.intro' : 'd11.file.introNoPdf'))}</p>
    <form method="post" action="/app/knowledge/from-file" enctype="multipart/form-data" class="pform">
      <label class="pq" for="kfile"><span>${esc(t(locale, 'd11.file.choose'))}</span></label>
      <input id="kfile" type="file" name="file" accept="${accept}" required${fileBad} />
      ${o.fileError ? `<p class="perr" role="alert" id="file-err">${esc(t(locale, fileRefusalKey(o.fileError)))}</p>` : ''}
      <button class="btn" type="submit">${esc(t(locale, 'd11.file.read'))}</button>
    </form>
  </div>`;
}

// ── Documents ────────────────────────────────────────────────────────────────

export const FILE_REFUSALS = ['not_a_document', 'nothing_read', 'too_large', 'pdf_unreadable', 'allowance_used', 'upload_failed'] as const;
export type DocumentRefusal = typeof FILE_REFUSALS[number];
const fileRefusalKey = (why: DocumentRefusal | PageFactsRefusal): MessageKey => ((FILE_REFUSALS as readonly string[]).includes(why)
  ? `d11.file.refused.${why}` : `pageFacts.refused.${why}`) as MessageKey;
export type DocumentKind = 'pdf' | 'docx' | 'xlsx' | 'text';

/** What a file is, from its own bytes first, then its name: a label alone never makes a PDF. */
export function documentKind(bytes: Buffer, name: string): DocumentKind | null {
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  const zip = bytes.subarray(0, 4).toString('latin1') === 'PK\u0003\u0004';
  if (zip && /\.docx$/i.test(name)) return 'docx';
  if (zip && /\.xlsx$/i.test(name)) return 'xlsx';
  if (!zip && /\.(csv|txt|tsv|md)$/i.test(name) && !bytes.subarray(0, 4096).includes(0)) return 'text';
  return null;
}

/** All a document's entries may hold together, opened: a zip that grows past this is not read (no zip bomb). */
const OPENED_AT_MOST = 20 * 1024 * 1024;
/** The text read from a document is cut here, as pasted text is (the form's 60,000 characters). */
const TEXT_AT_MOST = 60_000;

/** The entries of a zip (a .docx or .xlsx is one), by name, from its central directory. Only what `want` keeps. */
export function unzip(bytes: Buffer, want: (name: string) => boolean): Map<string, Buffer> | null {
  const out = new Map<string, Buffer>();
  // The end of central directory record: its signature, searched from the end (a comment may follow it).
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65_535); i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = bytes.readUInt16LE(eocd + 10);
  let at = bytes.readUInt32LE(eocd + 16);
  let opened = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || bytes.readUInt32LE(at) !== 0x02014b50) return null;
    const method = bytes.readUInt16LE(at + 10);
    const csize = bytes.readUInt32LE(at + 20);
    const size = bytes.readUInt32LE(at + 24);
    const nameLen = bytes.readUInt16LE(at + 28);
    const extra = bytes.readUInt16LE(at + 30);
    const comment = bytes.readUInt16LE(at + 32);
    const local = bytes.readUInt32LE(at + 42);
    const name = bytes.subarray(at + 46, at + 46 + nameLen).toString('utf8');
    at += 46 + nameLen + extra + comment;
    if (!want(name)) continue;
    if (local + 30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50) return null;
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const raw = bytes.subarray(start, start + csize);
    if (size > OPENED_AT_MOST - opened) return null;
    let data: Buffer;
    try {
      data = method === 0 ? Buffer.from(raw) : method === 8 ? inflateRawSync(raw, { maxOutputLength: OPENED_AT_MOST - opened }) : Buffer.alloc(0);
    } catch { return null; }
    opened += data.length;
    out.set(name, data);
  }
  return out;
}

/** A numeric character reference, read; one past Unicode's last code point is dropped (a bad file is not a crash). */
const charOf = (n: number): string => !Number.isInteger(n) || n <= 0 || n > 0x10ffff ? ''
  : n > 0xffff ? String.fromCharCode(0xd800 + ((n - 0x10000) >> 10), 0xdc00 + ((n - 0x10000) & 0x3ff)) : String.fromCharCode(n);
const xmlText = (s: string): string => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(x[0-9a-f]+|\d+);/gi, (_m, n: string) => charOf(n[0] === 'x' || n[0] === 'X' ? parseInt(n.slice(1), 16) : Number(n)))
  .replace(/&amp;/g, '&');

/** A Word document's words, a paragraph a line. */
export function docxText(bytes: Buffer): string | null {
  const z = unzip(bytes, (n) => n === 'word/document.xml');
  const xml = z?.get('word/document.xml')?.toString('utf8');
  if (!xml) return null;
  return xmlText(xml
    .replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
}

/** A workbook's cells, a row a line, its cells joined by " · "; each sheet in order. */
export function xlsxText(bytes: Buffer): string | null {
  const z = unzip(bytes, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  if (!z) return null;
  const shared = [...(z.get('xl/sharedStrings.xml')?.toString('utf8') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => xmlText([...m[1]!.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')));
  const sheets = [...z.keys()].filter((k) => k.startsWith('xl/worksheets/'))
    .sort((a, b) => Number(/\d+/.exec(a)![0]) - Number(/\d+/.exec(b)![0]));
  const lines: string[] = [];
  for (const k of sheets) {
    for (const row of z.get(k)!.toString('utf8').matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [...row[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const attrs = c[1] ?? ''; const body = c[2] ?? '';
        const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
        if (/t="s"/.test(attrs)) return v === undefined ? '' : shared[Number(v)] ?? '';
        if (/t="inlineStr"/.test(attrs)) return xmlText([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(''));
        return v === undefined ? '' : xmlText(v);
      }).map((x) => x.trim()).filter(Boolean);
      if (cells.length) lines.push(cells.join(' · '));
    }
  }
  return lines.join('\n');
}

/** Free: the text of a Word, spreadsheet or text file. A PDF is the transcriber's (`readDocument`). */
export function documentText(bytes: Buffer, kind: Exclude<DocumentKind, 'pdf'>): string | null {
  const text = kind === 'docx' ? docxText(bytes) : kind === 'xlsx' ? xlsxText(bytes) : bytes.toString('utf8').replace(/^﻿/, '');
  return text === null ? null : text.slice(0, TEXT_AT_MOST);
}

/**
 * A document, read as knowledge: its text found (free for Word and spreadsheets; one paid transcription for a PDF,
 * within the allowance), then read as pasted text under the document's name. Its lines wait for her ticks.
 */
export async function readDocument(
  db: Db, businessIdRaw: string, actor: string,
  deps: ReadDeps & { readonly transcriber?: PageTranscriber | undefined; readonly pdfReadable: boolean;
    readonly transcribed?: ((u: { llmCalls: number; inputTokens: number; outputTokens: number }) => Promise<void>) | undefined },
  file: { readonly bytes: Buffer; readonly name: string },
): Promise<{ readonly ok: true; readonly id: string; readonly again?: 'waiting' | 'approved' } | { readonly ok: false; readonly reason: DocumentRefusal | PageFactsRefusal }> {
  const kind = documentKind(file.bytes, file.name);
  if (!kind) return { ok: false, reason: 'not_a_document' };
  let text: string | null;
  if (kind === 'pdf') {
    if (!deps.pdfReadable || !deps.transcriber) return { ok: false, reason: 'pdf_unreadable' };
    const bid = parseBusinessId(businessIdRaw);
    if (!bid.ok) return { ok: false, reason: 'upload_failed' };
    if (allowanceUsed(await withTenantTx(db, bid.value, (tx) => allowanceOf(tx)))) return { ok: false, reason: 'allowance_used' };
    try {
      const r = await deps.transcriber.transcribe({ imageBase64: file.bytes.toString('base64'), mediaType: 'application/pdf' });
      await deps.transcribed?.({ llmCalls: 1, inputTokens: r.usage?.inputTokens ?? 0, outputTokens: r.usage?.outputTokens ?? 0 });
      text = r.unreadable ? null : r.text.slice(0, TEXT_AT_MOST);
    } catch { return { ok: false, reason: 'reader_failed' }; }
  } else {
    text = documentText(file.bytes, kind);
  }
  if (!text || text.trim().length < 20) return { ok: false, reason: 'nothing_read' };
  return startPageFacts(db, businessIdRaw, actor, deps, { address: '', text, fileName: file.name || 'document' });
}

