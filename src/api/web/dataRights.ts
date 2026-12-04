import { sql } from 'kysely';
import { booksHoldingTx, type BooksHolding } from '../../db/booksExport.js';
import { papersHoldingTx, type PapersHolding } from '../../db/papersCopy.js';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, tn } from './say.js';

import { EXPORT_SUBJECTS, EXPORT_MAX_ROWS, exportFileName, type ExportSubject } from './dataExport.js';
import { back, deeper, esc } from './layout.js';
import { icon } from './icons.js';
import { flashBanner, type Flash } from './flash.js';
import { fieldRow, rowsCard, cardActs } from './rows.js';
import { pageHead, setSection, setNotice, dangerZone, dangerRow } from './settingsPage.js';
import { fold } from './patterns.js';
import { historyWorkspaceRows, historyDangerRows } from './advisorHistory.js';
import type { Viewer } from '../../core/conversation/people.js';
import { waitingAsks, type WaitingAsk } from '../../db/deletionAsks.js';
import { faceVersions } from '../../db/faces.js';
import { face, faceLink } from './faces.js';
import * as show from './values.js';

/**
 * CC-12 + CC-02 — one page for the two things a business may ask of a product
 * that holds its data: give it back, and get rid of it.
 *
 * THEY BELONG TOGETHER. Every data-protection regime that grants the second
 * grants the first, and an owner reaching for deletion almost always wants a
 * copy first. Splitting them across two pages would put the irreversible one
 * somewhere the reversible one is not.
 *
 * WHAT DELETION IS HERE (0126, the owner's direction of 2026-10-04): the
 * owner's act, at once and for good. A customer's data goes when they ask —
 * the owner deletes it here or on the customer's page — and the whole
 * workspace goes when the owner closes it here, by typing its name. Both are
 * the database's own erasure (`erase_customer`, `close_workspace`): the app
 * role still holds no DELETE on any product table (G20), and the functions
 * carry out exactly the contract the operator's tools carry out. What stays,
 * and why, is said before anything is pressed and again after.
 *
 * Before 0126 both were requests a person carried out by hand within 30 days;
 * a request still open from then can be deleted now, or taken back.
 */

export type DeletionRequest = {
  readonly id: string;
  readonly scope: 'workspace' | 'buyer';
  readonly subjectNote: string | null;
  readonly askedBy: string;
  readonly askedAt: Date;
  readonly state: 'open' | 'withdrawn' | 'done' | 'refused';
  readonly closedAt: Date | null;
  readonly closedNote: string | null;
};

/**
 * CC-02a — a buyer's request, as the owner's pages show it: whom it is about
 * (their name while the business still has one for them) and where their file
 * is, if it is still there.
 */
export type BuyerDeletionRequest = DeletionRequest & {
  readonly buyer: string | null;
  readonly conversationId: string | null;
  /** The warmth pass — whom it is about, for their face; null once they are erased. */
  readonly clientId?: string | null;
  readonly photo?: string | null;
};

export type DataRightsView = {
  /** Every request for the WHOLE workspace this business has made, newest first. */
  readonly requests: readonly DeletionRequest[];
  /** CC-02a — buyers' requests: every open one first, then the recent rest. */
  readonly buyers?: readonly BuyerDeletionRequest[];
  /** 0076 — requests noted from a buyer's message, waiting for the owner to decide. */
  readonly asks?: readonly WaitingAsk[];
  /** The warmth pass — the kept photos' versions of the customers listed, by client id. */
  readonly photos?: ReadonlyMap<string, string>;
  /** The name she must type to confirm — her own business's. */
  readonly businessName: string;
  /** Phase 9 (V1-496) — the address the legal pages name (`LEGAL_CONTACT_EMAIL`), for "write to us". Absent: no such sentence. */
  readonly contact?: string | null;
  /**
   * 0126 — whether this workspace can be closed here. Not the installation's
   * own workspace (the one the access code opens), never a practice copy.
   * Absent: closable.
   */
  readonly closable?: boolean;
  /** A2.4 (0172) — the workspace's books: kept at closure until the legal date, downloaded first. Absent: none. */
  readonly books?: BooksHolding | null;
  /** E1 (0205) — the papers kept, and whether the owner's own copy holds them all; null when there are none. */
  readonly papers?: PapersHolding | null;
  /**
   * Rule 104 — the workspace's Copilot history policy, a section of this page (it was a page of its own): whether
   * the workspace allows history, and the team whose history the owner may delete unread. Absent: not drawn.
   */
  readonly history?: { readonly workspaceOn: boolean; readonly team: readonly { readonly id: string; readonly name: string }[] } | null;
  /** Jury fix S4 — the outreach list's own file is offered only where the outreach area is on (one customers file). */
  readonly outreach?: boolean;
};

type RequestRow = {
  id: string; scope: 'workspace' | 'buyer'; subject_note: string | null; asked_by: string;
  asked_at: Date; state: DeletionRequest['state']; closed_at: Date | null; closed_note: string | null;
};
const requestOf = (x: RequestRow): DeletionRequest => ({
  id: x.id, scope: x.scope, subjectNote: x.subject_note, askedBy: x.asked_by,
  askedAt: x.asked_at, state: x.state, closedAt: x.closed_at, closedNote: x.closed_note,
});

export async function loadDataRights(db: Db, businessIdRaw: string): Promise<DataRightsView> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { requests: [], buyers: [], asks: [], businessName: '' };
  return withTenantTx(db, bid.value, async (tx) => {
    const name = (await sql<{ name: string }>`
      select name from businesses where id = ${bid.value}`.execute(tx)).rows[0]?.name ?? '';
    const r = await sql<RequestRow>`
      select id::text as id, scope, subject_note, asked_by, asked_at, state, closed_at, closed_note
        from deletion_requests where business_id = ${bid.value} and scope = 'workspace'
       order by asked_at desc limit 20`.execute(tx);
    // An open request is never pushed off the list by closed ones: those are
    // the ones with a date still to keep.
    const b = await sql<RequestRow & { buyer: string | null; conversation_id: string | null; client_id: string | null }>`
      select r.id::text as id, r.scope, r.subject_note, r.asked_by, r.asked_at, r.state,
             r.closed_at, r.closed_note, c.display_name as buyer, c.id::text as client_id,
             (select v.id::text from conversations v where v.client_id = r.client_id
               order by v.updated_at desc limit 1) as conversation_id
        from deletion_requests r
        left join clients c on c.id = r.client_id
       where r.business_id = ${bid.value} and r.scope = 'buyer'
       order by (r.state = 'open') desc, r.asked_at desc
       limit 100`.execute(tx);
    const asks = await waitingAsks(tx, bid.value);
    const books = await booksHoldingTx(tx, bid.value);
    const papers = await papersHoldingTx(tx, bid.value);
    // The warmth pass — every customer named on this page is drawn with their face.
    const photos = await faceVersions(tx, [...b.rows.map((x) => x.client_id), ...asks.map((a) => a.clientId)].filter((x): x is string => !!x));
    return {
      businessName: name,
      requests: r.rows.map(requestOf),
      buyers: b.rows.map((x) => ({ ...requestOf(x), buyer: x.buyer, conversationId: x.conversation_id, clientId: x.client_id, photo: x.client_id ? photos.get(x.client_id) ?? null : null })),
      asks,
      photos,
      books: books.hasBooks ? books : null,
      papers: papers.papers > 0 ? papers : null,
    };
  });
}

/** CC-02a — the request this buyer's page shows: their latest, in any state. */
export type BuyerDeletionState = {
  readonly state: DeletionRequest['state'];
  readonly askedAt: Date;
  readonly closedAt: Date | null;
  readonly closedNote: string | null;
};

/** Inside the caller's tenant transaction, so the policy scopes it as it scopes the page. */
export async function buyerDeletionOf(tx: Tx, conversationId: string): Promise<BuyerDeletionState | null> {
  const r = (await sql<{ state: DeletionRequest['state']; asked_at: Date; closed_at: Date | null; closed_note: string | null }>`
    select r.state, r.asked_at, r.closed_at, r.closed_note
      from deletion_requests r
     where r.scope = 'buyer'
       and r.client_id = (select client_id from conversations where id = ${conversationId}::uuid)
     order by (r.state = 'open') desc, r.asked_at desc
     limit 1`.execute(tx)).rows[0];
  return r ? { state: r.state, askedAt: r.asked_at, closedAt: r.closed_at, closedNote: r.closed_note } : null;
}

export type AskOutcome = 'asked' | 'already_open' | 'name_wrong' | 'failed';

/**
 * She asks for the whole workspace to go.
 *
 * THE NAME IS TYPED, not a checkbox. This is the one action in the product
 * that a person cannot undo for her, and a confirmation she can give by
 * reflex is not a confirmation. Compared case-insensitively and with the edges
 * trimmed: the test is whether she knows which workspace she is in, not
 * whether she can match whitespace.
 *
 * Pressing it twice is ONE request — a partial unique index in 0064 says so,
 * and the second press is told, not silently duplicated for an operator to
 * reconcile.
 */
export async function askWorkspaceDeletion(
  db: Db, businessIdRaw: string, typedName: string, actor: string, note: string | null = null,
): Promise<AskOutcome> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return 'failed';
  return withTenantTx(db, bid.value, async (tx) => {
    const name = (await sql<{ name: string }>`
      select name from businesses where id = ${bid.value}`.execute(tx)).rows[0]?.name ?? null;
    if (name === null) return 'failed';
    if (typedName.trim().toLocaleLowerCase() !== name.trim().toLocaleLowerCase()) return 'name_wrong';
    const open = (await sql<{ n: number }>`
      select count(*)::int as n from deletion_requests
       where business_id = ${bid.value} and scope = 'workspace' and state = 'open'`.execute(tx)).rows[0]?.n ?? 0;
    if (open > 0) return 'already_open';
    await sql`
      insert into deletion_requests (business_id, scope, asked_by, subject_note)
      values (${bid.value}, 'workspace', ${actor}, ${note})`.execute(tx);
    await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
              values (${bid.value}, null, 'deletion_requested', ${actor},
                      ${JSON.stringify({ scope: 'workspace' })}::jsonb)`.execute(tx);
    return 'asked';
  });
}

/**
 * …and takes it back, while it is still hers to take back. A request an
 * operator has already carried out cannot be withdrawn, and the update says so
 * by matching on `state = 'open'` rather than by reading and then writing.
 */
export async function withdrawDeletion(
  db: Db, businessIdRaw: string, requestId: string, actor: string,
): Promise<'withdrawn' | 'not_open' | 'failed'> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return 'failed';
  return withTenantTx(db, bid.value, async (tx) => {
    const r = await sql<{ id: string }>`
      update deletion_requests
         set state = 'withdrawn', closed_at = now(), closed_by = ${actor}
       where id = ${requestId}::uuid and business_id = ${bid.value} and state = 'open'
      returning id::text as id`.execute(tx);
    if (r.rows.length === 0) return 'not_open';
    await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
              values (${bid.value}, null, 'deletion_withdrawn', ${actor},
                      ${JSON.stringify({ request: requestId })}::jsonb)`.execute(tx);
    return 'withdrawn';
  });
}

/**
 * CC-02a — the owner's note on a buyer's request: how and when the buyer
 * asked ("on WhatsApp, 27 September"). REQUIRED, because it is the only record
 * of the asking itself — the buyer's message may be the very thing that is
 * deleted — and BOUNDED, because it is a note, not a transcript. Runs of space
 * collapse to one; nothing is cut silently: too long is refused and said.
 */
export const BUYER_NOTE_MAX = 300;
export function buyerDeletionNote(raw: string):
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly reason: 'missing' | 'long' } {
  const value = raw.replace(/\s+/g, ' ').trim();
  if (value === '') return { ok: false, reason: 'missing' };
  if (value.length > BUYER_NOTE_MAX) return { ok: false, reason: 'long' };
  return { ok: true, value };
}

export type BuyerAskOutcome =
  | {
      readonly outcome: 'asked'; readonly requestId: string; readonly askedAt: Date;
      /** 0076 — it was the request noted from their message, now recorded. */
      readonly fromChat: boolean;
    }
  /** Nothing was noted from chat, and the owner gave no note of how they asked. */
  | { readonly outcome: 'already_open' | 'not_found' | 'failed' | 'note_missing' };

/**
 * The request behind a customer's deletion, inside the caller's tenant
 * transaction: their open one if there is one; else the one noted from their
 * message, recorded now and dated from when they asked; else a new one with
 * the owner's note of how and when they asked. 0126 — the owner's "Delete
 * this customer's data now" (`eraseCustomerNow`) calls this and then the
 * erasure, in ONE transaction: a refused erasure leaves nothing recorded.
 */
export async function recordBuyerRequest(
  tx: Tx, businessId: BusinessId, conversationId: string, note: string | null, actor: string,
  options: { readonly reuseOpen?: boolean } = {},
): Promise<BuyerAskOutcome> {
  const client = (await sql<{ client_id: string }>`
    select client_id::text as client_id from conversations
     where id = ${conversationId}::uuid and client_id is not null limit 1`.execute(tx)).rows[0]?.client_id ?? null;
  if (client === null) return { outcome: 'not_found' };
  const open = (await sql<{ id: string; asked_at: Date }>`
    select id::text as id, asked_at from deletion_requests
     where client_id = ${client}::uuid and scope = 'buyer' and state = 'open'
     limit 1`.execute(tx)).rows[0] ?? null;
  if (open !== null) {
    return options.reuseOpen
      ? { outcome: 'asked', requestId: open.id, askedAt: open.asked_at, fromChat: false }
      : { outcome: 'already_open' };
  }
  const noted = (await sql<{ id: string; asked_at: Date }>`
    select id::text as id, asked_at from deletion_asks
     where client_id = ${client}::uuid and state = 'waiting'
     for update`.execute(tx)).rows[0] ?? null;
  if (noted === null && note === null) return { outcome: 'note_missing' };
  const row = (await sql<{ id: string; asked_at: Date }>`
    insert into deletion_requests (business_id, scope, client_id, asked_by, subject_note, asked_at)
    values (${businessId}, 'buyer', ${client}::uuid, ${actor}, ${note},
            coalesce(${noted?.asked_at ?? null}::timestamptz, now()))
    returning id::text as id, asked_at`.execute(tx)).rows[0]!;
  if (noted !== null) {
    await sql`update deletion_asks
                 set state = 'recorded', request_id = ${row.id}::uuid, decided_at = now(), decided_by = ${actor}
               where id = ${noted.id}::uuid and state = 'waiting'`.execute(tx);
  }
  // The trail says a request was made and which one — never the note, and
  // never whom it is about: both are the buyer's, and the row holds them.
  await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
            values (${businessId}, null, 'deletion_requested', ${actor},
                    ${JSON.stringify({ scope: 'buyer', request: row.id, ...(noted ? { noted: noted.id } : {}) })}::jsonb)`.execute(tx);
  return { outcome: 'asked', requestId: row.id, askedAt: row.asked_at, fromChat: noted !== null };
}

/** ── The page ─────────────────────────────────────────────────────────────── */

const STATE_KEY: Readonly<Record<DeletionRequest['state'], MessageKey>> = {
  open: 'data.deletion.state.open',
  withdrawn: 'data.deletion.state.withdrawn',
  done: 'data.deletion.state.done',
  refused: 'data.deletion.state.refused',
};

export function renderDataRights(
  v: DataRightsView, locale: Locale, flash: Flash | null, viewer: Viewer, _backLabel = '',
): string {
  const open = v.requests.find((r) => r.scope === 'workspace' && r.state === 'open') ?? null;

  // Nine links in one run is a wall on a phone. Two headings, because the two
  // halves answer different questions — what happened, and what you set up —
  // and the second half is the one an owner leaving would not think to ask for.
  // Phase 9 (V1-492, V1-497) — each file a row of a card with its own
  // "Download", the settings pages' pattern: a run of chevrons read as a
  // breadcrumb trail. Each half its own section, with the space sections have.
  // The warmth run, phase 9 (w4-settings-a-18) — Download saves a file: its own mark, not a door's chevron;
  // the cards span the column like every other card on the page.
  const links = (subjects: readonly ExportSubject[]) => `<ul class="scard dl-files">${subjects.map((s) => `<li class="row">
      <span>${esc(t(locale, `data.export.subject.${s}` as MessageKey))}</span>
      <a class="dl-get" href="/app/settings/data/${exportFileName(s)}.csv" download>${icon('download')}<span>${esc(t(locale, 'data.export.download'))}</span></a>
    </li>`).join('')}</ul>`;
  // Two sentences side by side: Chinese runs them on after 。, the others leave a space (w4-settings-a-17).
  const both = (a: string, b: string): string => (locale === 'zh' ? `${a}${b}` : `${a} ${b}`);
  const CONFIG: readonly ExportSubject[] = ['price-rules', 'selling-terms', 'teaching'];
  const record = EXPORT_SUBJECTS.filter((s) => !CONFIG.includes(s));

  // 0130 — the advisor's history: the owner's own conversations only (D4; never anyone else's, D2), and the
  // page with the switches and the team.
  // Jury fix S4 (2026-12-04) — Copilot history in one place, explained in one sentence; deleting a team member's
  // history is folded here, beside the switch it belongs to (the danger zone holds only closing the workspace).
  const teamHistory = v.history && viewer.isOwner && v.history.team.length > 0
    ? fold(t(locale, 'data.history.team'), `<div class="set-danger">${historyDangerRows(locale, v.history.team).map(dangerRow).join('')}</div>`) : '';
  const advisor = setSection({ id: 'advisor-history', title: t(locale, 'advisor.history.title'), help: t(locale, 'data.history.one'), rows: [
    ...(v.history && viewer.isOwner ? historyWorkspaceRows(locale, v.history.workspaceOn).slice(0, 1) : []),
    teamHistory,
    `<ul class="scard dl-files"><li class="row">
      <span>${esc(t(locale, 'advisor.history.mine'))}</span>
      <a class="dl-get" href="/app/settings/advisor-history/history.csv" download>${icon('download')}<span>${esc(t(locale, 'data.export.download'))}</span></a>
    </li></ul>
    <div class="doors">${deeper('/app/settings/advisor-history', t(locale, 'advisor.history.manage'))}</div>`,
  ] });
  // Jury fix S4 (2026-12-04) — "Download everything" first: one archive of every file. Each file alone is folded
  // under it; the outreach list's file only where that area is on, so a seller sees ONE customers file.
  const shown = (list: readonly ExportSubject[]) => list.filter((x) => x !== 'contacts' || v.outreach === true);
  const files = setSection({ id: 'copy', title: t(locale, 'data.export.title'), help: t(locale, 'data.everything.lede'), rows: [
    `<ul class="scard dl-files"><li class="row"><span>${esc(t(locale, 'data.everything'))}</span>
      <a class="dl-get" href="/app/settings/data/everything.zip" download>${icon('download')}<span>${esc(t(locale, 'data.export.download'))}</span></a></li></ul>`,
    fold(t(locale, 'data.oneByOne'), `${links(shown(record))}${links(CONFIG)}
    ${/* Phase 9 (V1-500, V1-496) — the limit as a figure is written, and who "us" is, where an address is known. */ ''}<p class="muted">${esc(v.contact
      ? both(t(locale, 'data.export.limit', { n: show.count(locale, EXPORT_MAX_ROWS) }), t(locale, 'data.export.limitWrite', { email: v.contact }))
      : t(locale, 'data.export.limit', { n: show.count(locale, EXPORT_MAX_ROWS) }))}</p>`),
  ] });

  // G9a's rule, applied here: a page that refuses on submit is worse than a
  // page that says whose decision it is. Staff see the history; they are not
  // shown a form that will turn them away.
  //
  // 0126 — CLOSING ERASES, AT ONCE. The owner types the workspace's name and
  // the database erases everything in it (`close_workspace`), signs everyone
  // out and keeps an ids-only line that it happened. An older open request
  // (the operator's to carry out, before closing was a button) can still be
  // taken back.
  const pending = open && viewer.isOwner
    // CC-20 — a standing state, said the way the buyer's page says one (a pill
    // and a sentence): it was drawn as a refusal notice, announced as a passing status.
    ? `<p><span class="pill warn">${esc(t(locale, 'data.deletion.state.open'))}</span>${esc(t(locale, 'data.deletion.pending', {
        date: show.date(locale, open.askedAt),
      }))}</p>
      <form method="post" action="/app/settings/data/withdraw" class="set-act">
        <input type="hidden" name="id" value="${esc(open.id)}" />
        <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)"
          data-confirm="${esc(t(locale, 'data.deletion.withdrawConfirm'))}">${esc(t(locale, 'data.deletion.withdraw'))}</button>
      </form>`
    : '';
  // The installation's own workspace is never erased from inside it: its owner
  // asks the Nomi team, who carry it out with the same steps (erase-workspace).
  // Rule 104 — closing is the LAST row of the page's danger zone: what it does in one line, the whole consequence
  // under it (always on the page: it was behind a fold), the name to type, and the button, which asks first. The
  // same routes, fields and confirmations as before. The installation's own workspace is never erased from inside
  // it: its owner asks the Nomi team, who carry it out with the same steps (erase-workspace).
  const consequence = both(t(locale, 'data.deletion.lead'), t(locale, 'data.deletion.now'));
  const typeName = `<label class="fld" for="dr-name"><span class="caption">${esc(t(locale, 'data.deletion.typeName', { name: show.isolate(locale, v.businessName) }))}</span>
      <input id="dr-name" name="name" required autocomplete="off" spellcheck="false" maxlength="200" /></label>`;
  const closeForm = !viewer.isOwner ? `<p class="muted">${esc(t(locale, 'data.deletion.ownerOnly'))}</p>`
    : v.closable === false
      ? (open ? '' : `<form method="post" action="/app/settings/data/delete" class="set-act">${typeName}
          <label class="fld" for="dr-note"><span class="caption">${esc(t(locale, 'data.deletion.why'))}</span>
            <input id="dr-note" name="note" maxlength="500" autocomplete="off" /></label>
          <button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, 'data.deletion.askConfirm'))}">${esc(t(locale, 'data.deletion.ask'))}</button></form>`)
      : `<form method="post" action="/app/settings/data/close" class="set-act"><input type="hidden" name="asked" value="0" />${typeName}
          ${/* CC-29 — the product's one way of asking first: on the button, the words in data-confirm. */ ''}<button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, 'data.deletion.confirm'))}">${esc(t(locale, 'data.deletion.close'))}</button></form>`;
  const closeRow = `<div class="set-danger-row" id="close"><div class="fr-l"><span class="fr-name">${esc(t(locale, 'data.deletion.title'))}</span>
      <span class="fr-desc">${esc(t(locale, 'data.close.short'))}</span><span class="fr-desc">${esc(consequence)}</span>
      ${viewer.isOwner && v.closable === false ? `<span class="fr-desc">${esc(t(locale, 'data.deletion.protected'))}</span>` : ''}</div>
      <div class="dr-close">${pending}${closeForm}</div></div>`;

  const workspace = v.requests.filter((r) => r.scope === 'workspace');
  const history = workspace.length === 0 ? '' : `<section class="block">
    <h2>${esc(t(locale, 'data.deletion.history'))}</h2>
    <ul class="list">${workspace.map((r) => `<li class="row">
      <span class="person">${esc(t(locale, 'data.deletion.scope.workspace'))}</span>
      <span class="muted">${esc(show.date(locale, r.askedAt))}</span>
      <span class="pill ${r.state === 'open' ? 'warn' : 'ok'}">${esc(t(locale, STATE_KEY[r.state]))}</span>
      ${r.closedNote ? `<div class="muted"><bdi>${esc(r.closedNote)}</bdi></div>` : ''}
    </li>`).join('')}</ul>
  </section>`;

  const books = booksSection(v.books ?? null, locale, viewer);
  const papers = papersSection(v.papers ?? null, locale, viewer);
  return `${pageHead(t(locale, 'settingsArea.data'), t(locale, 'ws.data.lede'))}
    ${flashBanner(flash)}
    ${files}
    ${advisor}
    ${buyerRequests(v.buyers ?? [], locale, viewer, v.asks ?? [], both, v.photos)}
    ${books}
    ${papers}
    ${history}
    ${deeper('/privacy', t(locale, 'legal.privacyLink'))}
    ${dangerZone(locale, [closeRow])}
    `;
}


/**
 * A2.4 (the owner, 2026-10-22) — what is kept, until when, why, and the copy. Shown only to a workspace with posted
 * books: a page never states what is not there. Closing is refused (0172) until a copy covers the last posting, and
 * this is where the owner reads why — before pressing the button, not after.
 */
function booksSection(b: BooksHolding | null, locale: Locale, viewer: Viewer): string {
  if (!b || !b.hasBooks || !viewer.isOwner) return '';
  const lead = b.keepUntil && b.law ? t(locale, 'data.books.lead', { date: show.dateYear(locale, b.keepUntil), law: b.law }) : '';
  const copy = b.lastCopyAt
    ? `<p class="muted">${esc(t(locale, 'data.books.lastCopy', { date: show.dateYear(locale, b.lastCopyAt) }))}</p>` : '';
  const old = b.lastCopyAt && !b.copyCoversAll ? `<p><span class="pill warn">${esc(t(locale, 'data.books.copyOld'))}</span></p>` : '';
  return `<section class="block" id="books">
      <h2>${esc(t(locale, 'data.books.title'))}</h2>
      <p class="lede">${esc(lead)}</p>
      ${old}${copy}
      <ul class="scard dl-files"><li class="row">
        <span>${esc(t(locale, 'data.books.title'))}</span>
        <a class="dl-get" href="/app/settings/data/books.csv" download>${icon('download')}<span>${esc(t(locale, 'data.books.download'))}</span></a>
      </li></ul>
    </section>`;
}

/**
 * E1 (0205) — the papers kept, and the owner's copy of them: every paper in one archive with its index. Shown only to
 * the owner of a workspace holding papers. Closing is refused until the owner's own copy holds every one, and this is
 * where they read why, before pressing the button. Where files are kept as history (E3), it says in plain words that
 * a file is kept whole until its newest entry's date, so its older entries outlast their own (the owner, 2026-10-23).
 */
function papersSection(p: PapersHolding | null, locale: Locale, viewer: Viewer): string {
  if (!p || p.papers === 0 || !viewer.isOwner) return '';
  const copy = p.lastCopyAt ? `<p class="muted">${esc(t(locale, 'data.papers.lastCopy', { date: show.dateYear(locale, p.lastCopyAt) }))}</p>` : '';
  const state = p.copyCoversAll ? `<p><span class="pill ok">${esc(t(locale, 'data.papers.copyAll'))}</span></p>`
    : `<p><span class="pill warn">${esc(t(locale, p.lastCopyAt ? 'data.papers.copyOld' : 'data.papers.noCopy'))}</span></p>`;
  return `<section class="block" id="papers">
      <h2>${esc(t(locale, 'data.papers.title'))}</h2>
      <p class="lede">${esc(tn(locale, 'data.papers.lead', p.papers))}</p>
      ${p.history > 0 ? `<p>${esc(t(locale, 'data.papers.history'))}</p>` : ''}
      ${state}${copy}
      <ul class="scard dl-files"><li class="row">
        <span>${esc(t(locale, 'data.papers.title'))}</span>
        <a class="dl-get" href="/app/settings/data/papers.zip" download>${icon('download')}<span>${esc(t(locale, 'data.papers.download'))}</span></a>
      </li></ul>
    </section>`;
}

/** A state is a state colour: waiting, done, not done; taken back is neutral. */
const STATE_TONE: Readonly<Record<DeletionRequest['state'], string>> = {
  open: 'warn', done: 'ok', refused: 'bad', withdrawn: 'stop',
};

/**
 * CC-02a, 0126 — the customers who asked to be deleted, in one place. The
 * owner deletes from here or from the customer's own page — the same act,
 * the same route (`/app/conversations/:id/deletion/erase`), at once and for
 * good. A request noted from a customer's message leads the list until the
 * owner decides; one still open from before deleting was a button can be
 * deleted or taken back. Done, it says when, and what stayed. Nomi does not
 * write to the customer about it.
 */
function buyerRequests(
  buyers: readonly BuyerDeletionRequest[], locale: Locale, viewer: Viewer, asks: readonly WaitingAsk[] = [],
  _both: (a: string, b: string) => string = (a, b) => `${a} ${b}`, photos: ReadonlyMap<string, string> = new Map(),
): string {
  // The warmth pass — each customer named here with their face (it opens their card); one erased has
  // no card and no name left, so a quiet outline stands in their place.
  const faceOf = (clientId: string | null | undefined, name: string | null, key: string, photo?: string | null): string => clientId
    ? faceLink({ clientId, name, photo: photo ?? photos.get(clientId) ?? null }, { size: 's', label: name ?? t(locale, 'common.buyer') })
    : face({ clientId: key, name: null }, 's');
  const erase = (conversationId: string) => viewer.isOwner
    ? `<form method="post" action="/app/conversations/${encodeURIComponent(conversationId)}/deletion/erase" class="inline">
          <input type="hidden" name="asked" value="0" />
          <input type="hidden" name="from" value="data" />
          <button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, 'conv.deletion.eraseConfirm'))}">${esc(t(locale, 'conv.deletion.erase'))}</button>
        </form>`
    : '';
  const noted = asks.map((a) => `<li class="row has-face">${faceOf(a.clientId, a.buyer, a.id)}
      <div class="person"><a href="/app/conversations/${encodeURIComponent(a.conversationId)}#deletion"><b><bdi>${esc(a.buyer ?? t(locale, 'common.buyer'))}</bdi></b></a>
        <span class="muted">${esc(t(locale, 'data.buyers.waiting', { asked: show.date(locale, a.askedAt) }))}</span>
      </div>
      <span class="pill warn">${esc(t(locale, 'data.ask.state.waiting'))}</span>
      ${erase(a.conversationId)}
    </li>`).join('');
  const rows = buyers.map((r) => {
    const who = esc(r.buyer ?? t(locale, 'common.buyer'));
    const name = r.conversationId && r.state !== 'done'
      ? `<a href="/app/conversations/${encodeURIComponent(r.conversationId)}#deletion"><b><bdi>${who}</bdi></b></a>`
      : `<b><bdi>${who}</bdi></b>`;
    const asked = show.date(locale, r.askedAt);
    const when = r.state === 'open'
      ? t(locale, 'data.buyers.open', { asked })
      : r.state === 'done' && r.closedAt
        ? t(locale, 'data.buyers.done', { asked, done: show.date(locale, r.closedAt) })
        : t(locale, 'data.buyers.asked', { asked });
    const acts = r.state === 'open' && viewer.isOwner
      ? `${r.conversationId ? erase(r.conversationId) : ''}
        <form method="post" action="/app/settings/data/withdraw" class="inline">
          <input type="hidden" name="id" value="${esc(r.id)}" />
          <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, 'data.buyers.withdrawConfirm'))}">${esc(t(locale, 'data.deletion.withdraw'))}</button>
        </form>`
      : '';
    // A deleted customer has no card left to open: the outline, never a door to nothing.
    return `<li class="row has-face">${faceOf(r.state === 'done' ? null : r.clientId, r.buyer, r.id, r.photo)}
      <div class="person">${name}
        <span class="muted">${esc(when)}</span>
        ${r.subjectNote ? `<span class="muted"><bdi>${esc(r.subjectNote)}</bdi></span>` : ''}
        ${r.state === 'done' ? `<span class="muted">${esc(t(locale, 'data.buyers.kept'))}</span>` : ''}
        ${r.state === 'refused' && r.closedNote ? `<span class="muted"><bdi>${esc(r.closedNote)}</bdi></span>` : ''}
      </div>
      <span class="pill ${STATE_TONE[r.state]}">${esc(t(locale, STATE_KEY[r.state]))}</span>
      ${acts}
    </li>`;
  }).join('');
  return `<section class="block" id="buyers">
    <h2>${esc(t(locale, 'data.buyers.title'))}</h2>
    <p class="lede">${esc(t(locale, 'data.buyers.lead'))}</p>
    ${/* The warmth run, phase 9 (w4-settings-a-16) — how a request in a message is listed is a detail for whoever asks:
        folded, so the section opens with one short paragraph, not ninety words. */ ''}<details class="data-more"><summary>${esc(t(locale, 'data.buyers.fromChatTitle'))}</summary>
      <p class="muted small measure-prose">${esc(t(locale, 'data.buyers.fromChat'))}</p></details>
    ${/* Phase 9 (settings-a-new-14) — nobody yet is a state: the empty panel, not one more grey line. */ ''}${noted || rows ? `<ul class="rows">${noted}${rows}</ul>` : `<div class="empty whole">${esc(t(locale, 'data.buyers.none'))}</div>`}
  </section>`;
}
