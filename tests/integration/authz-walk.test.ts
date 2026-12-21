import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID, createHash } from 'node:crypto';
import { inflateRawSync, inflateSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Fastify from 'fastify';
import pg from 'pg';
import { demoSeedSql } from '../shops/homeShop.js';
import { ensureQueueSchema } from './tenant.js';
import { purgeBusinesses } from './books-db.js';
import { SITE_SLUGS } from '../../src/api/site/shell.js';
import { heldBy, sealedColumnsIn, sealedShapedIn, SEALED_COLUMNS, type Held, type Sealed, type SealKeys } from './authzHeld.js';
// @ts-expect-error — a tool helper, plain JS on purpose (the integration job runs tools without a build).
import * as sealedTool from '../../tools/lib/sealed.mjs';
import { FLASH_REFUSALS } from '../../src/core/owner/flashTone.js';
import { SCENARIOS } from '../../src/trust/scenarios.js';

/**
 * The authorization audit (Block 7) — WORKSPACE A'S OWNER, EVERY ROUTE, WORKSPACE B'S IDS. STATE, NOT STATUS.
 *
 * Signed in as A's owner (the most a session can do), the web app's routes are called with B's ids, and what is
 * judged is what the DATABASE holds afterwards, never what a route answered. Six passes:
 *
 *   1. every route, each of B's ids in every path parameter, every id field and the query (urlencoded; GET by query);
 *   2. the same as JSON, for every route that takes a body;
 *   3. multipart, for every route whose handler reads a file, with a small file and the fields it reads;
 *   4. ONE OF B'S IDS AMONG A'S OWN: for each id field a handler reads (by its own source), that field is one of B's
 *      ids of the matching table and every other id is A's own, with plain values in the words a form wants first —
 *      a route that needs A's own account beside B's journal line now reaches the line (the bank match, finding 1);
 *   5. A'S REAL FORMS: A's pages are crawled while A is intact, every form found is submitted as drawn, with one
 *      id-holding field (or an id in its address) swapped for each of B's ids of the same table;
 *   6. B'S OWN REQUESTS UNDER A'S SESSION (fix round 3, F1): every form B's own pages draw, as drawn, and every route as
 *      B's owner would call it — B's ids TOGETHER (a conversation and its proposal, a sequence and its enrolment).
 *
 * In every pass B's ids go in the QUERY of a POST as they go in its body (F3), B's workspace id among them.
 *
 * An id field is any field the audit's list names, any name ending in `Id`/`_id` that src/api spells, `reading`, and
 * any form field that holds a UUID. Then, over the database:
 *
 *   a. B is untouched — every row of every table that holds B's workspace, and every row of a table that hangs off
 *      one of them by a key (messages, price tiers …), reads byte for byte as before;
 *   b. no A row holds any of B's ids — anywhere in the row, key or text or JSON (`assigned_to`, an event's payload),
 *      and inside every SEALED value, opened with the walk's own keys (the advisor's kept turns, a paper's bytes: H1);
 *   c. no single-column key between two workspace tables points from A to B or back;
 *   d. nothing of B is shown — B's rows carry a marker in their words and B's files in their bytes, and no answer or
 *      redirect contains it: not a page, not a picture, not an entry of a zip or workbook once opened, not a PDF's
 *      streams. An answer that is not words must be bytes A keeps or this walk sent, or it fails (F2);
 *   e. no route answered 5xx.
 *
 * What it still cannot see: a value no form of A draws and no handler names (a typed confirmation of a name it does not
 * know), the public token pages and the web chat, the signed provider webhooks, and providers this composition does
 * not configure. Those are named in the audit's report.
 */
// Keep both roles and the database from the harness. Only the transport changes in CI.
function walkUrl(raw: string | undefined) {
  const socket = process.env['AUTHZ_WALK_SOCKET'];
  if (!raw || !socket) return raw;
  const url = new URL(raw);
  url.searchParams.set('host', socket);
  return url.href;
}
const DATABASE_URL = walkUrl(process.env['DATABASE_URL']);
const ADMIN_URL = walkUrl(process.env['MIGRATE_DATABASE_URL']);
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;
const RUN = randomUUID().replace(/-/g, '').slice(0, 7);
const NS_A = `a${RUN}`;
const NS_B = `b${RUN}`;
const A = `${NS_A}-0000-4000-8000-0000000000b1`;
const B = `${NS_B}-0000-4000-8000-0000000000b1`;
const A_CONV = `${NS_A}-0000-4000-8000-000000000301`;
const MARK = `zqb${RUN}`;
const A_MARK = `zqa${RUN}`;
/** C: A's twin, in a session of its own. The walk asks C, with C's own ids, whether each route gets past its words. */
const NS_C = `c${RUN}`;
const C = `${NS_C}-0000-4000-8000-0000000000b1`;
const C_MARK = `zqc${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const CODE = `authz-walk-${RUN}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_IN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * The walk's calendar, as it was proved in December 2026 and moved by whole months to today's (2026-12-04). Its dates
 * hang together: a fiscal year that has not ended, books that begin before their entries, drafts before a lock day
 * that lies after the periods' own floor (the last day of the month before last) and on or before today. Written as
 * fixed 2026 days, every one of those would have turned on 1 January 2027 — the year ended, the lock "already
 * locked". So each day is the 2026 one moved by the months from December 2026 to this month, read fourteen hours ahead
 * of UTC so that a workspace already in the next month is never behind it. In December 2026 nothing moves.
 */
const WALK_AT = new Date(Date.now() + 14 * 3_600_000);
const WALK_SHIFT = (WALK_AT.getUTCFullYear() - 2026) * 12 + WALK_AT.getUTCMonth() - 11;
const iso = (d: Date): string => d.toISOString().slice(0, 10);
function walkDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  if (d > 28) throw new Error(`walkDay('${day}'): a day past the 28th has no twin in every month`);
  return iso(new Date(Date.UTC(y, m - 1 + WALK_SHIFT, d)));
}
/** The fiscal year's last day: 31 December 2026, moved the same months (the last day of this month). */
const FY_END = iso(new Date(Date.UTC(2026, 12 + WALK_SHIFT, 0)));

/** Every form field name src/api reads that can carry an id (the audit's field list, 2026-11-11), and `reading`. */
const LISTED_ID_FIELDS = ['account', 'account_id', 'assistant', 'back', 'category', 'clientId', 'conversationId', 'draftId', 'entry', 'entryId',
  'id', 'ids', 'import', 'importId', 'invoice', 'invoiceId', 'item', 'itemId', 'journal', 'journalLine', 'label', 'labelId', 'line',
  'match', 'messageId', 'number_id', 'orderId', 'page_id', 'party', 'partyId', 'payFrom', 'pay_from', 'person', 'personId', 'photo',
  'product', 'productId', 'proposal', 'proposalId', 'quoteId', 'realmId', 'recurring', 'request', 'requestId', 'run', 'runId',
  'scenarioId', 'saved', 'sequence', 'source', 'sourceId', 'subscription', 'supplier', 'supplierId', 'tax', 'taxCode', 'tax_code', 'thread',
  'to', 'waba_id', 'year', 'result', 'category_id', 'party_id', 'tax_code_id', 'substitute', 'substituteId', 'procedure', 'case', 'check', 'reading',
  // Block P (0244): a pair of customers to link or dismiss (Possible same person).
  'a', 'b',
  // Rule 142 (0267): the books record a merge keeps, and the Sales customer a books customer is made from.
  'into', 'client',
  ...['businessId', 'business_id', 'business', 'workspace', 'workspaceId', 'workspace_id', 'tenant', 'tenantId']];
/** The fields that name a WORKSPACE (R3): B's own id goes there wherever the walk offers B's ids, and A's among A's own. */
const BUSINESS_FIELDS = new Set(['businessId', 'business_id', 'business', 'workspace', 'workspaceId', 'workspace_id', 'tenant', 'tenantId']);
/** Plain values, so a route that wants words before it reads an id gets as far as the id (a name, a floor, a rate …). */
const WORDS: Record<string, string> = {
  confirm: 'yes', note: 'authz', text: 'authz', content: 'authz', reply: 'authz', title: 'authz', kind: 'faq', body: 'authz', amount: '1',
  date: walkDay('2026-04-20'), name: 'Authz Walk', price: '3', floor: '0.5', maxDiscountPct: '10', askAbovePct: '5', rate: '7', level: 'sells',
  phone: '+971500009999', domain: 'example.com', selector: 's1', which: 'owner_ready', channel: 'whatsapp', enabled: 'true',
  locale: 'en', tone: 'plain', length: 'short', emoji: 'never', gross: '100', label_text: 'authz', quantity: '1', minQty: '10',
  // What the reach check found a route refused for, without them (R1, 2026-11-12): a schedule's first day and how often.
  firstOn: walkDay('2026-05-01'), every: 'month',
  // … a word to forbid, a number to ask about, a volume discount, a fact's text (R1, the reach list).
  term: 'authzterm', number: '+971500009998', discountPct: '5', fact: 'authz', email: 'authz@example.com',
};
/**
 * Words one route needs and another reads differently (R1): the live line's mark, whose shape is the page's kind; a
 * calendar entry's times against a closure's days (both are `from` / `to`). Sent with that route's own calls and B's.
 */
const ROUTE_WORDS: Record<string, Record<string, string>> = {
  '/app/live/home': { since: '0.0.0.0.0.0' }, '/app/live/today': { since: '0.0.0.0.0.0' }, '/app/live/buyers': { since: '0.0000000000000000' },
  '/app/live/channels': { since: '0.0000000000000000' }, '/app/live/billing': { since: '0.none' }, '/app/live/rail': { since: '0' },
  '/app/live/conversation/:conversationId': { since: '0.0.00000000' }, '/app/live/practice': { since: '0.0.00000000' },
  '/app/calendar/entries': { day: walkDay('2026-12-01'), from: '', to: '' },
  // `@key`: the workspace's own seeded row (never put in B's calls: there, the field holds B's id).
  '/app/books/invoices/:id/payments': { paidOn: walkDay('2026-04-25'), arrived: '' }, '/app/books/invoices/:id/refunds': { paidOn: walkDay('2026-04-25'), arrived: '' },
  '/app/inbox/:conversationId/act': { draftId: '@draft4', command: '不回' },
  '/app/inbox/:conversationId/invoice/send': { invoice: '@invoiceIssued' },
  ...Object.fromEntries(['/app/contacts', '/app/contacts/consent', '/app/contacts/suppress', '/app/contacts/write', '/app/contacts/lookup'].map((u) =>
    [u, { channel: 'email', identity: 'lead@example.com', name: 'Authz lead', company: '', note: 'authz' }])),
  '/app/sequences/:id/steps': { delayDays: '1', subject: 'Hi', body: 'Step authz' },
  '/app/prospects/add': { sourceId: 'authz-1', name: 'Authz prospect', title: '', organization: '', back: '' },
  '/app/sandbox/message': { text: 'authz', expected: '' },
  // One piece costs more than the shop's price for twenty-five, as the edit form asks.
  '/app/products/:id/edit': { price: '30' },
  '/app/assistant/prices/product': { pct: '5' }, '/app/sandbox/try': { item: 'bot_answered' },
  // A golden scenario's own id (H3): without one the route stops at "no such scenario", before Practice is asked at all.
  '/app/sandbox/scenario': { scenarioId: SCENARIOS[0]!.id }, '/app/advisor/consent': { choice: 'allow' }, '/app/customers/import/:id/select': { selection: 'all' },
  '/app/settings/business': { kind: 'manufacturer', country: 'MA', website: '' }, '/app/settings/business/profile': { kind: 'manufacturer', country: 'MA', website: '' }, '/app/inbox/:conversationId/order/step-in': { proposalId: '@orderProposal2' }, '/app/channels/approval': { page: 'https://www.instagram.com/authzshop' },
  '/app/books/fields': { key: 'authz_g', label: 'Authz field', kind: 'text', appliesTo: 'entry', choices: '', required: '' },
  '/app/books/parties': { code: 'AUTHZ2', name: 'Authz party', country: '', ice: '', taxNumber: '', address: '' },
  '/app/books/parties/:id': { name: 'Authz party edited', email: '', language: '', country: '', ice: '', taxNumber: '', address: '' },
  '/app/books/closing/starting-balances': { payable: '100', payableAccount: '@loan', loans: '', loansAccount: '', equityAccount: '@resultAccount', receivable: '' /* one line with an amount: an empty form is refused for being empty */ },
  '/app/books/parties/:id/merge': { into: '@party' }, '/app/books/parties/from-customer': { client: '@client' },
  '/app/settings/alerts/channel': { channel: 'email' }, '/app/settings/personal/notifications': { channel: 'email' }, '/app/help/write': { words: 'authz' },
  '/app/books/spending/bills': { ref: 'B-2', date: walkDay('2026-04-21'), gross: '12', noref: '', label: 'Bill authz', category: '@category', account: '', payFrom: '@bank', tax: '', supplier: '', newSupplier: 'Authz supplier', ads: '' },
  '/app/books/closing/start': { day: walkDay('2026-11-01') /* the first day of last month: never in a period Avis 24 locks when the books begin (a start in a locked month is refused, rule 144) */, length: 'month' }, '/app/books/closing/reopen': { reason: 'authz', day: '' }, '/app/books/closing/lock': { day: walkDay('2026-11-01') /* the first day of last month (`walkDay`): after the periods' own floor, the last day of the month before last (a fixed 1 November met it as "already locked" from 1 December: CI 2026-11-30 16:38 UTC), and before today; no fixture is dated on it, so the checklist reads as it did */ }, '/app/inbox/:conversationId/maybe-yes/order': { quantity: '10' },
  // Two balanced lines of an entry; one line of an invoice; one line given back on a credit note (the other lines
  // of a drawn form left empty, as a person leaves them).
  ...Object.fromEntries(['/app/books/entries', '/app/books/entries/:id/edit'].map((u) => [u, { journal: '@journal', date: walkDay('2026-04-20'), label: 'Entry authz', documentRef: 'D-1', documentDate: walkDay('2026-04-20'),
    account0: '@bank', debit0: '10', credit0: '', account1: '@receivable', debit1: '', credit1: '10',
    ...Object.fromEntries([2, 3, 4, 5, 6, 7].flatMap((i) => [[`account${i}`, ''], [`debit${i}`, ''], [`credit${i}`, ''], [`party${i}`, ''], [`tax${i}`, ''], [`label${i}`, '']])) }])),
  ...Object.fromEntries(['/app/books/invoices', '/app/books/invoices/:id/edit'].map((u) => [u, { party: '@party', issueDate: walkDay('2026-04-20'), dueDate: '', currency: 'MAD',
    account0: '@income', quantity0: '1', price0: '100', label0: 'Line authz', tax0: '',
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].flatMap((i) => [[`account${i}`, ''], [`quantity${i}`, ''], [`price${i}`, ''], [`label${i}`, ''], [`tax${i}`, '']])) }])),
  ...Object.fromEntries(['/app/books/invoices/:id/credit-notes', '/app/books/invoices/:id/credit-notes/preview', '/app/books/credit-notes/:id/edit'].map((u) => [u, { reason: 'authz', issueDate: walkDay('2026-04-22'), qty1: '1' }])), '/app/inbox/:conversationId/translate': { draftId: '@draft4' },
  '/app/settings/closures': { from: walkDay('2026-12-01'), to: walkDay('2026-12-02') },
  // Rule 104 — no page draws the follow-up rule's older form (Reply permissions saves it with its one Save), so the walk
  // sends that command what the form sent: on, after two days, in the owner's words.
  '/app/assistant/permissions/follow-ups': { enabled: '1', delayDays: '2', wording: 'Following up: authz' },
  // Rule 104 — the accounts that hold money gain one row at a time, by a search field: an asset account not yet among
  // them (the seeded bank is counted by its number, so it is no choice); and the posting accounts, as the page draws them.
  '/app/books/accounts/money/add': { account: '@deposit' },
  '/app/books/settings/accounts': { salesJournal: '@journal_sales', receivable: '@receivable', sales: '@income', fxLoss: '', fxGain: '' },
  // Rule 104 — no page draws the older terms form any more (the terms are a section of How you sell, saved by its one
  // Save), so the walk sends that command what the form sent: how customers pay, and a delivery term.
  '/app/settings/terms': { payment: 'authz terms', incoterm: 'FOB' },
  // Fix round 3 (F4, F6): what each of these reads before it reads an id. A year's close names the account its result
  // goes to and the journal; a follow-up is confirmed at its position; a reading's lines are ticked by key; a request
  // is withdrawn by its id; a state's tax names the state; a statement's columns are chosen over its first rows.
  '/app/books/closing/year': { result: '@resultAccount', journal: '@journal_general' },
  '/app/sequences/:id/enrollments/:eid/confirm': { position: '1' },
  '/app/knowledge/from-page/:id/confirm': { 'line:k1': 'on' },
  '/app/settings/data/withdraw': { id: '@deletionRequest' },
  '/app/books/country/state-tax': { state: 'CA' },
  // Jury fix I1: a local rate names its state, place and rate; a rate change its code, rate and day — none is an id.
  '/app/books/country/local-tax': { state: 'CA', place: 'Los Angeles', rate: '1' },
  '/app/books/country/tax-rate': { code: 'ST_CA', rate: '8', from: walkDay('2026-01-01') },
  '/app/books/taxes/start': { system: 'odoo', code: 'T20', from: walkDay('2026-01-01') },
  // An answer the owner gave, taught or set aside by its question (no id: the question is the key).
  '/app/knowledge/answers/teach': { question: 'How long is delivery?', label: 'Delivery', content: 'Three days' },
  '/app/knowledge/answers/dismiss': { question: 'Do you ship abroad?' },
  // A customer's data deleted now (G1, fix round 4): the second stage, as the page that asks sends it — the first stage
  // (no `asked`) is the forms' and B's drawn forms'. The note says how they asked: nothing was noted from their message.
  '/app/conversations/:conversationId/deletion/erase': { asked: '1', note: 'authz: asked by phone' },
  // A question for the Copilot and for the help panel (G3, fix round 4): the scripted advisor model answers both.
  '/app/inbox/:conversationId/copilot': { q: 'What did they ask about?' }, '/app/help/ask': { q: 'How do I add a product?' },
  // Instagram comments switched OFF: the one way of the switch that writes without Meta (it closes the settings and any
  // login waiting); on='1' needs Meta's login, which the walk does not compose.
  '/app/channels/instagram/comments/switch': { on: '0' },
  // A customer's voice note (fix round 4, item 4): what was heard corrected, and an answer asked for, on the note.
  '/app/inbox/:conversationId/heard': { messageId: '@voiceMsg', heard: 'authz: heard again' }, '/app/inbox/:conversationId/answer-now': { messageId: '@voiceMsg' },
  // How you sell (G2; jury fix D8): payment answered and saved at once — in words for a shop or a service, as terms for a
  // wholesaler. The confirm step is gone (its address opens the question).
  '/app/business/selling/:q': { told: 'Card or cash on delivery', payment: 'Cash on delivery', incoterm: '' },
  '/app/books/bank/columns': { preview: `[["date","amount","label"],["${walkDay('2026-04-20')}","100","authz"]]`, sep: ',', headerRow: '0', date: '0', dateFormat: 'YYYY-MM-DD',
    shape: 'single', amount: '1', decimal: '.', description: '2', currency: '', reference: '', out: '', in: '' },
};
/** A route a PERSON's session calls (F6): a phone is removed by the person it belongs to, never by the access-code owner. */
const AS_PERSON = /^\/app\/settings\/alerts\/phone\/[^/]+\/remove(\?|$)/;
/** A field drawn once per line (`account0`, `party3`) is its line's `account`, `party`. */
const baseOf = (f: string) => f.replace(/\d+$/, '');
/** The table an id field names, where the field's name says it. A field not here takes any of B's ids. */
const FIELD_TABLES: Record<string, readonly string[]> = {
  account: ['accounts'], account_id: ['accounts'], payFrom: ['accounts'], pay_from: ['accounts'],
  line: ['statement_lines'], journalLine: ['journal_lines'], match: ['statement_matches'],
  category: ['spending_categories'], category_id: ['spending_categories'],
  party: ['parties'], partyId: ['parties'], party_id: ['parties'], supplier: ['parties'], supplierId: ['parties'], into: ['parties'], client: ['clients'],
  tax: ['tax_codes'], taxCode: ['tax_codes'], tax_code: ['tax_codes'], tax_code_id: ['tax_codes'],
  journal: ['journals'], year: ['fiscal_years'], entry: ['journal_entries'], entryId: ['journal_entries'],
  invoice: ['invoices'], invoiceId: ['invoices'], recurring: ['recurring_costs'],
  clientId: ['clients'], conversationId: ['conversations'], draftId: ['drafts'], messageId: ['messages'], orderId: ['orders'],
  label: ['labels'], labelId: ['labels'], person: ['people'], personId: ['people'], to: ['people'], substitute: ['people'], substituteId: ['people'],
  assistant: ['assistants'], product: ['products'], productId: ['products'], quoteId: ['quotes'],
  proposal: ['knowledge_proposals', 'order_proposals', 'spending_proposals'], proposalId: ['knowledge_proposals', 'order_proposals', 'spending_proposals'],
  import: ['catalog_imports', 'contact_imports', 'statement_imports'], importId: ['catalog_imports', 'contact_imports'],
  saved: ['saved_replies'], sequence: ['sequences'], procedure: ['procedures'], case: ['case_checks'], check: ['case_checks'], subscription: ['push_subscriptions'],
  request: ['deletion_requests'], requestId: ['deletion_requests'], photo: ['product_images'], thread: ['advisor_threads'],
  result: ['accounts'], payableAccount: ['accounts'], loansAccount: ['accounts'], equityAccount: ['accounts'], salesJournal: ['journals'], receivable: ['accounts'], sales: ['accounts'], fxLoss: ['accounts'], fxGain: ['accounts'],
  ...Object.fromEntries([...BUSINESS_FIELDS].map((f) => [f, ['businesses']])),
};
/**
 * For "one of B's among A's own": which of A's seeded rows an id field names by default. Where a harmless swap can
 * USE A's row (B's id in `account` only steers the bank match's redirect, so A's own line is matched), each swapped
 * field takes its own copy: the k-th swap of a route uses the k-th (the bank lines: three pairs).
 */
const FIELD_OWN: Record<string, string | readonly string[]> = {
  account: 'bank', account_id: 'bank', payFrom: 'bank', pay_from: 'bank',
  line: ['stmtLine', 'stmtLine2', 'stmtLine3'], journalLine: ['jline', 'jline_2', 'jline_3'], match: 'stmtMatch', request: 'deletionRequest', requestId: 'deletionRequest', result: 'resultAccount', payableAccount: 'loan', loansAccount: 'loan', equityAccount: 'resultAccount',
  category: 'category', category_id: 'category', party: 'party', partyId: 'party', party_id: 'party', supplier: 'party', supplierId: 'party',
  tax: 'tax', taxCode: 'tax', tax_code: 'tax', tax_code_id: 'tax', journal: 'journal', year: 'fy', entry: 'entry', entryId: 'entry',
  invoice: 'invoice', invoiceId: 'invoice', clientId: 'client', conversationId: 'conv', draftId: 'draft', orderId: 'order', label: 'label',
  labelId: 'label', person: 'person', personId: 'person', to: 'person', assistant: 'assistant', product: 'product', productId: 'product',
  quoteId: 'quote', saved: 'saved', sequence: 'sequence', procedure: 'procedure', subscription: 'phone', importId: 'catalogImport', import: 'catalogImport',
  thread: 'advisorThread', run: 'run', runId: 'run', recurring: 'recurring', proposal: 'spendingProposal', proposalId: 'orderProposal',
  case: 'caseCheck', check: 'caseCheck', a: 'client', b: 'client2', into: 'party', client: 'client', ...Object.fromEntries([...BUSINESS_FIELDS].map((f) => [f, 'W'])),
};
/** A path parameter whose name and segment say nothing of its table: which seeded row of the workspace it is. */
const ROUTE_OWN: Record<string, Record<string, string>> = {
  // A value that is not a row (`=…`): a question of How you sell, a capability, a provider. `key+suffix`: a row's id and words after it.
  // How you sell's question is one every list asks (`questionsFor`): a workspace whose prices go to its owner — which an
  // earlier call of the walk's own makes it — is asked the services' list, where `returns` is "gone" (G2, fix round 4);
  // since D8 only payment is on every list (hours is kept on its own page).
  '/app/business/selling/:q': { q: '=payment' }, '/app/business/selling/:q/confirm': { q: '=payment' }, '/app/business/selling/:q/skip': { q: '=payment' },
  '/app/assistant/selling/:q': { q: '=payment' }, '/app/assistant/selling/:q/confirm': { q: '=payment' },
  '/app/assistant/permissions/capability/:capability/promote': { capability: '=greet' },
  '/app/connect/:provider/start': { provider: '=gmail' }, '/app/connect/:provider/callback': { provider: '=gmail' },
  '/app/settings/alerts/phone/:id/remove': { id: 'phone' },
  '/app/books/spending/bills/:id/pay': { id: 'bill' }, '/app/books/spending/proposals/:id/post': { id: 'spendingProposal' },
  '/app/books/spending/proposals/:id/skip': { id: 'spendingProposal2' }, '/app/books/entries/:id/discard': { id: 'draftEntry2' }, '/app/business/prices/volume/:id/archive': { id: 'volume' },
  '/app/sequences/:id/enrollments/:eid/confirm': { id: 'sequenceLive', eid: 'enrollmentWaiting' }, '/app/sequences/:id/enrollments/:eid/stop': { id: 'sequenceLive', eid: 'enrollment' },
  '/app/inbox/:conversationId/follow-ups/:runId/skip': { runId: 'run' }, '/app/faces/:clientId': { clientId: 'face' },
  '/app/assistant/knowledge/checks/:id': { id: 'caseCheck' }, '/app/assistant/knowledge/checks/:id/keep': { id: 'caseCheck' },
  '/app/assistant/knowledge/checks/:id/revert': { id: 'caseCheck2' }, '/app/products/import/:importId/photo/:n': { importId: 'catalogImport', n: '=1' },
  '/app/assistant/knowledge/readings/:id': { id: 'proposal' }, '/app/assistant/knowledge/readings/:id/again': { id: 'proposal' },
  '/app/knowledge/from-page/:id': { id: 'proposal' }, '/app/knowledge/from-page/:id/again': { id: 'proposal' }, '/app/knowledge/from-page/:id/confirm': { id: 'proposal' },
  '/app/assistant/ask/:id': { id: 'advisorThread' },
  // Jury fix D9: a topic that comes to the owner is a one-step hand-off procedure of its own.
  '/app/assistant/knowledge/to-you/:id/remove': { id: 'topic' },
  // The erasure takes a customer of its own (G1): every conversation of that customer goes with them.
  '/app/conversations/:conversationId/deletion/erase': { conversationId: 'convErase' },
  // The voice note's routes take its own conversation (answer-now hands it back to the assistant).
  '/app/inbox/:conversationId/heard': { conversationId: 'convVoice' }, '/app/inbox/:conversationId/answer-now': { conversationId: 'convVoice' },
  '/app/inbox/:conversationId/voice/:messageId': { conversationId: 'convVoice', messageId: 'voiceMsg' },
  '/app/inbox/:conversationId/act': { conversationId: 'conv4' }, '/app/inbox/:conversationId/translate': { conversationId: 'conv4' },
  // Resume the conversation taken by order/step-in below, independent of the order of Inbox links.
  '/app/inbox/:conversationId/resume': { conversationId: 'conv4' },
  '/app/knowledge/:id/restore': { id: 'knowledgeArchived' },
  // What is done with an issued invoice (a credit note, a payment, a refund, sending it) is done with the issued one.
  ...Object.fromEntries(['/app/books/invoices/:id/credit-notes/new', '/app/books/invoices/:id/credit-notes', '/app/books/invoices/:id/credit-notes/preview', '/app/books/invoices/:id/payments',
    '/app/books/invoices/:id/refunds', '/app/books/invoices/:id/send'].map((u) => [u, { id: 'invoiceIssued' }])), '/app/calendar/entries/:id/restore': { id: 'calendarRemoved' },
  '/app/outbound/:outboundId/send-again': { outboundId: 'uncertain' }, '/app/outbound/:outboundId/leave': { outboundId: 'uncertain2' },
  '/app/books/orders/:id/draft': { id: 'orderBook' },
  // Rule 142: a books customer is edited as itself; archived, restored and merged as a second one (the first stays in use).
  '/app/books/customers/:id': { id: 'party' }, '/app/books/suppliers/:id': { id: 'supplierParty' }, '/app/books/invoices/:id/document.pdf': { id: 'invoiceIssued' }, '/app/books/parties/:id': { id: 'party' },
  '/app/books/parties/:id/archive': { id: 'party2' }, '/app/books/parties/:id/restore': { id: 'party2' }, '/app/books/parties/:id/merge': { id: 'party3' }, '/app/sequences/:id/steps': { id: 'sequence2' },
  '/app/customers/import/:id': { id: 'contactImport' }, '/app/customers/import/:id/columns': { id: 'contactImport' },
  '/app/customers/import/:id/select': { id: 'contactImport' }, '/app/customers/import/:id/confirm': { id: 'contactImport2' },
  '/app/customers/import/:id/discard': { id: 'contactImport3' }, '/app/books/invoices/:id/discard': { id: 'invoice2' }, '/app/books/credit-notes/:id/discard': { id: 'creditNote2' }, '/app/inbox/:conversationId/invoice/send': { conversationId: 'conv' },
  '/app/inbox/:conversationId/maybe-yes/order': { conversationId: 'conv3' },
  '/app/inbox/:conversationId/order/confirm': { conversationId: 'conv2' }, '/app/inbox/:conversationId/order/step-in': { conversationId: 'conv4' }, '/app/conversations/:conversationId/opt-out/lift': { conversationId: 'conv3' },
  // A draft entry is what is edited and posted (the seeded `entry` is posted).
  '/app/books/advanced/entries/:id/edit': { id: 'draftEntry' }, '/app/books/entries/:id/edit': { id: 'draftEntry' }, '/app/books/entries/:id/post': { id: 'draftEntry' },
  // A sequence waiting for approval to be approved and changed, the live one to enrol someone on.
  '/app/sequences/:id/enroll': { id: 'sequenceLive' }, '/app/customers/outreach/sequences/:id': { id: 'sequence' },
  '/app/books/papers/:id': { id: 'paper' }, '/app/books/papers/:id/file': { id: 'paper' }, '/app/books/papers/:id/read': { id: 'paper' },
  '/app/books/papers/:id/draft': { id: 'paper' }, '/app/books/spending/:id': { id: 'paper' }, '/app/books/spending/:id/draft': { id: 'paper' },
  '/app/books/spending/:id/preview': { id: 'paper' },
  // A file named by a row: the year's FEC (`<year>.txt`); a workspace export by its subject.
  '/app/books/fec/:file': { file: 'fy+.txt' }, '/app/settings/data/:file': { file: '=customers.csv' },
  '/app/advisor/c/:id': { id: 'advisorThread' }, '/app/advisor/c/:id/delete': { id: 'advisorThread' },
  '/app/settings/advisor-history/team/:id/delete': { id: 'person' },
  // Rule 172 — a seat and its photo are a person's own.
  '/app/team/:id': { id: 'person' }, '/app/team/:id/photo': { id: 'person' },
};

/** Every name ending in `Id` / `_id` that src/api spells as a string: a form or query field it may read. */
const spelledIdFields = (): string[] => {
  const out = new Set<string>();
  const walkDir = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walkDir(p);
      else if (p.endsWith('.ts')) for (const m of readFileSync(p, 'utf8').matchAll(/['"`]([A-Za-z][A-Za-z0-9_]*(?:Id|_id))['"`]/g)) out.add(m[1]!);
    }
  };
  walkDir(join(process.cwd(), 'src', 'api'));
  return [...out];
};

const unescape = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? unescape(m[2] ?? m[3] ?? '') : null;
};
type Form = { action: string; fields: [string, string][] };
/** The POST forms of a page, as a browser would send them (urlencoded ones; a file form is the multipart pass's). */
const formsIn = (html: string): Form[] => {
  const out: Form[] = [];
  for (const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const head = m[1]!; const inner = m[2]!;
    if ((attr(head, 'method') ?? 'get').toLowerCase() !== 'post') continue;
    if (/multipart/i.test(attr(head, 'enctype') ?? '')) continue;
    const fields: [string, string][] = [];
    for (const i of inner.matchAll(/<input\b([^>]*)>/gi)) {
      const name = attr(i[1]!, 'name'); const type = (attr(i[1]!, 'type') ?? 'text').toLowerCase();
      if (!name || type === 'file' || type === 'submit') continue;
      if ((type === 'checkbox' || type === 'radio') && fields.some(([n]) => n === name)) continue;
      fields.push([name, attr(i[1]!, 'value') ?? (type === 'checkbox' ? 'on' : '')]);
    }
    for (const s of inner.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/gi)) {
      const name = attr(s[1]!, 'name'); if (!name) continue;
      const opts = [...s[2]!.matchAll(/<option\b([^>]*)>/gi)].map((o) => o[1]!);
      const pick = opts.find((o) => /\bselected\b/i.test(o) && attr(o, 'value')) ?? opts.find((o) => attr(o, 'value'));
      fields.push([name, pick ? attr(pick, 'value')! : '']);
    }
    for (const t of inner.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/gi)) {
      const name = attr(t[1]!, 'name'); if (name) fields.push([name, unescape(t[2]!) || 'authz']);
    }
    const buttons = [...inner.matchAll(/<button\b([^>]*)>/gi)].map((b) => b[1]!);
    const named = buttons.find((b) => attr(b, 'name'));
    if (named) fields.push([attr(named, 'name')!, attr(named, 'value') ?? '']);
    const action = attr(head, 'action');
    if (action) out.push({ action, fields });
    for (const b of buttons) { const fa = attr(b, 'formaction'); if (fa) out.push({ action: fa, fields }); }
  }
  return out;
};

const multipart = (fields: Record<string, string>, file: { field: string; name: string; type: string; bytes: Buffer }) => {
  const boundary = `----authzwalk${RUN}`;
  const parts: Buffer[] = [];
  for (const [k, v] of Object.entries(fields)) parts.push(Buffer.from(`--${boundary}\r\ncontent-disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  parts.push(Buffer.from(`--${boundary}\r\ncontent-disposition: form-data; name="${file.field}"; filename="${file.name}"\r\ncontent-type: ${file.type}\r\n\r\n`), file.bytes, Buffer.from(`\r\n--${boundary}--\r\n`));
  return { payload: Buffer.concat(parts), type: `multipart/form-data; boundary=${boundary}` };
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const CSV = Buffer.from(`date,amount,label\n${walkDay('2026-04-20')},100,authz\n`);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** What a zip (a workbook, an export) holds once opened: each entry's name and bytes. `null` when it cannot be read. */
const unzipped = (buf: Buffer): Buffer[] | null => {
  const out: Buffer[] = [];
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) return null;
  try {
    const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
    for (let i = 0; i < n; i++) {
      if (buf.readUInt32LE(p) !== 0x02014b50) return null;
      const method = buf.readUInt16LE(p + 10); const size = buf.readUInt32LE(p + 20);
      const nameLen = buf.readUInt16LE(p + 28); const extraLen = buf.readUInt16LE(p + 30); const commentLen = buf.readUInt16LE(p + 32);
      const local = buf.readUInt32LE(p + 42);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      if (method !== 0 && method !== 8) return null;
      out.push(buf.subarray(p + 46, p + 46 + nameLen), method === 8 ? inflateRawSync(data) : data);
      p += 46 + nameLen + extraLen + commentLen;
    }
  } catch { return null; }
  return out;
};
/** A PDF's streams, opened where they are deflated. `null` when one cannot be read. */
const pdfStreams = (buf: Buffer): Buffer[] | null => {
  const out: Buffer[] = [buf];
  if (!buf.includes('/FlateDecode')) return out;
  let at = 0;
  for (;;) {
    const s0 = buf.indexOf('stream', at); if (s0 < 0) break;
    const from = s0 + 6 + (buf[s0 + 6] === 0x0d ? 2 : 1); const end = buf.indexOf('endstream', from); if (end < 0) return null;
    try { out.push(inflateSync(buf.subarray(from, end))); } catch { /* a stream that is not deflated is read as it is, above */ }
    at = end + 9;
  }
  return out;
};

/** The notice a redirect carries, as message keys (the flash cookie's payload; this test's own server minted it). */
const flashKeys = (res: { headers: Record<string, unknown> }): string[] => {
  const raw = ([] as string[]).concat((res.headers['set-cookie'] as string | string[] | undefined) ?? [])
    .map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_flash=') && c.length > 'yf_flash='.length);
  if (!raw) return [];
  const token = raw.slice('yf_flash='.length); const dot = token.lastIndexOf('.');
  try {
    const parsed = JSON.parse(Buffer.from(token.slice(0, dot), 'base64url').toString('utf8')) as unknown[];
    return (parsed[0] as unknown[][]).map((p) => String(p[0]));
  } catch { return []; }
};

/** The reason a refusal's notice gives in words, where it gives one (`why`): part of the outcome NOT_REACHED pins. */
const flashReason = (res: { headers: Record<string, unknown> }): string => {
  const raw = ([] as string[]).concat((res.headers['set-cookie'] as string | string[] | undefined) ?? [])
    .map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_flash=') && c.length > 'yf_flash='.length);
  if (!raw) return '';
  const token = raw.slice('yf_flash='.length);
  try {
    const parsed = JSON.parse(Buffer.from(token.slice(0, token.lastIndexOf('.')), 'base64url').toString('utf8')) as unknown[];
    const why = ((parsed[0] as unknown[][])[0]?.[1] as { why?: unknown } | null)?.why;
    return typeof why === 'string' && why ? ` — ${why}` : '';
  } catch { return ''; }
};

/**
 * THE ROUTES A WORKSPACE'S OWN CALL DOES NOT GET PAST ITS FIRST CHECKS, and why (R1, 2026-11-12). Each was looked at:
 * a route here refuses or turns away C's own ids and words for a reason the walk cannot supply, so a swap of one of B's
 * ids into it proves only what the route says before it reads an id. A route not reached and not listed fails the walk:
 * send what it needs (WORDS, a seeded row, ROUTE_OWN), or list it here with the reason.
 *
 * Fix round 3 (F4): each entry is `[how, why]`. `how` is the route's OWN answer to C's call — its status, or the notice it
 * gave and the reason that notice words — and the walk fails when the route answers anything else, or is reached: a
 * reason in this list is checked against what the route says, every run. `why` says what that answer means here.
 */
const NOT_REACHED: Record<string, readonly [how: string, why: string]> = {
  "POST /app/inbox/:conversationId/unquiet": ["redirect to /app/inbox/:id, no notice, nothing written", "rule 176: the conversation is the workspace's own and is found; Let Nomi answer lifts only a quiet that still stands, and the seeded conversation is not quiet (no closed troll), so nothing is written; the update names the workspace as well as the id (liftQuiet), and customer-safeguards.test.ts walks the lift itself"],
  "POST /app/inbox/:conversationId/copilot/reply": ["200, nothing written", "takes the conversation's own id and recomputes the panel from its records: it draws the panel (JSON only when Accept asks for it) and keeps nothing — no thread, no ledger line — so there is no write to walk"],
  "POST /app/assistant/knowledge/ask": ["200, nothing written", "jury fix D9: takes no id; the question is answered by a real turn on a throwaway conversation that is rolled back, so nothing is kept, and the walk composes no asking (no model): the box answers 'not available' and keeps nothing — there is no write to walk"],
  "POST /app/books/invoices/preview": ["200, nothing written", "the invoice form's total while it is filled (F18): it reads the form as Save does — the tax codes and accounts it names are looked up in the caller's own workspace only, so another workspace's id is 'not one of yours' and yields the 'not yet' sentence — answers a fragment and keeps nothing: there is no write to walk"],
  "POST /app/books/invoices/:id/credit-notes/preview": ["200, nothing written", "the credit note form's credit while it is filled (F20): it reads the form as Save does (readCreditForm) and works it out from the invoice's own lines, loaded in the caller's workspace only, so another workspace's invoice is not found — answers a fragment and keeps nothing: there is no write to walk (books-credit-notes.test.ts counts every row)"],
  "POST /app/products/add/store": ["400", "takes no id; the walk sends no store address (a store is read over the public internet, which the walk never touches): refused as not an address, before anything of the workspace is read"],
  "POST /app/products/add/shopify": ["400", "takes no id; the walk sends no store address (a store is read over the public internet, which the walk never touches): refused as not an address, before anything of the workspace is read"],
  "POST /app/settings/business/shopify/connect": ["400", "takes no id; the walk sends no store address (a store is read over the public internet, which the walk never touches): refused as not an address, before anything of the workspace is read"],
  "POST /app/products/add/one": ["400", "jury fix G1: takes no id; the form reads at most eight parts, so the walk's multipart call carries the photo alone, without the product's name, and it is refused as nameless (400) before anything of the workspace is read"],
  "POST /app/orders/:id/lines/:n/remove": ["refused: order.flash.failed", "jury fix G3: the seeded order has one line, and the first line of an order is never taken off (order_lines_first_stays): refused before any line is changed"],
  "POST /app/products/add/photo": ["400", "takes no id; the walk's multipart call carries the file without the form's 'printed or handwritten?' answer, so it is refused as unanswered (400) before the allowance, the page reader or anything of the workspace is read"],
  "POST /app/knowledge/from-page": ["400", "takes no id; reading a page needs the page reader, which the walk does not compose (no model): 'not configured', before anything is read"],
  "POST /app/knowledge/from-page/:id/again": ["400", "reading a page again needs the page reader, which the walk does not compose (no model): 'not configured', before the reading's id is read"],
  "GET /app/settings/components": ["404", "the components gallery is drawn only where the composition turns it on (`componentGallery`), and the walk's composition does not: 404 before anything of the workspace is read"],
  "GET /app/books/spending/:id/draft": ["404", "the paper is the workspace's own and is found; its draft page needs an entry drafted from it, and none is (drafting needs a reading, and no document reader is composed): 404"],
  "GET /app/orders/:id/proforma.txt": ["404", "a proforma needs the order's payment terms and incoterm, which the seeded order does not carry"],
  "GET /app/live/practice": ["404", "Practice's live line answers only for an open practice conversation on the workspace's practice copy; one is made by a practice message, which needs the inbound queue the walk does not compose: 404"],
  "GET /app/products/whatsapp/review/:batchId": ["no id of its own for :batchId", "a WhatsApp catalogue batch exists only after Meta's catalogue answered (not configured)"],
  "POST /app/products/whatsapp/review/:batchId": ["no id of its own for :batchId", "a WhatsApp catalogue batch exists only after Meta's catalogue answered (not configured)"],
  "POST /app/products/whatsapp/batches/:batchId/check": ["no id of its own for :batchId", "a WhatsApp catalogue batch exists only after Meta's catalogue answered (not configured)"],
  "GET /app/channels/instagram/comments/:id/delete": ["no id of its own for :id", "no comment exists without a connected Instagram account (Meta not configured)"],
  "POST /app/channels/instagram/comments/:id/delete": ["no id of its own for :id", "no comment exists without a connected Instagram account (Meta not configured)"],
  "POST /app/channels/instagram/comments/:id/reply": ["no id of its own for :id", "no comment exists without a connected Instagram account (Meta not configured)"],
  "POST /app/payments/stripe/attempts/:id/expire": ["no id of its own for :id", "a Stripe payment attempt or payout exists only after Stripe answered; payment links are not offered to the walk's country (MA)"],
  "POST /app/payments/stripe/payouts/:id/confirm": ["no id of its own for :id", "a Stripe payment attempt or payout exists only after Stripe answered; payment links are not offered to the walk's country (MA)"],
  "POST /app/payments/stripe/payouts/:id/receive": ["no id of its own for :id", "a Stripe payment attempt or payout exists only after Stripe answered; payment links are not offered to the walk's country (MA)"],
  "POST /app/business/selling/:q/confirm": ["redirect to /app/business/selling/payment, no notice, nothing written", "jury fix D8: an answer is saved by its own question's Save; the old confirm address only opens the question"],
  "POST /request": ["redirect to /request/sent, no notice, nothing written", "the site's invitation request (rule 115): takes no id and reads nothing of any workspace; the walk fills every field, the hidden trap field (hp_leave_empty) too, so it is turned away as a robot's with the same 'Sent' a person sees, before the throttle, the bot check or the store"],
  "POST /app/settings/assistant": ["redirect to /app/assistant/permissions, no notice, nothing written", "jury fix E12 (rule 139): an address of before; a form posted to it is sent on with 308 to where the page lives now, which the walk reaches by its own address"],
  "POST /app/settings/business/selling": ["redirect to /app/assistant/selling, no notice, nothing written", "jury fix E12 (rule 139): an address of before; a form posted to it is sent on with 308 to where the page lives now, which the walk reaches by its own address"],
  "POST /app/sandbox/message": ["redirect to /app/assistant/practice, no notice, nothing written", "takes no id; Practice needs the inbound queue, which the walk does not compose: it turns back with no notice"],
  "POST /app/sandbox/try": ["redirect to /app/assistant/practice, no notice, nothing written", "jury fix D12: takes no id; the item is one of the workspace's own checklist, and saying its line in Practice needs the inbound queue, which the walk does not compose: it turns back with no notice"],
  "POST /app/knowledge/from-site/read": ["refused: d11.site.flash.none", "jury fix D11: takes no id; the pages to read are the ticked `page:N` addresses of a site (read over the public internet, which the walk never touches), and the walk ticks none: nothing is read"],
  "POST /app/knowledge/from-file": ["400", "jury fix D11: takes no id; reading a document needs the page reader, which the walk does not compose (no model): 'not configured', before the file or anything of the workspace is read"],
  "POST /app/sandbox/media": ["redirect to /app/assistant/practice, no notice, nothing written", "takes no id; Practice needs the inbound queue, which the walk does not compose: it turns back with no notice"],
  "POST /app/sandbox/scenario": ["redirect to /app/assistant/practice, no notice, nothing written", "the scenario is found (the walk sends a golden scenario's own id, never a row's); saying its line in Practice needs the inbound queue, which the walk does not compose: it turns back with no notice"],
  "POST /app/products/import/:importId/columns": ["redirect to /app/products/add, no notice, nothing written", "the list is read and found; columns are chosen for a file, and the seeded list is a paste: 'not there'"],
  "POST /app/products/import/:importId/confirm": ["400", "the list is read and found (C's own id passes); none of its rows is ticked, so it answers the review again (400) and adds nothing"],
  "POST /app/channels/chat": ["redirect to /app/settings/channels/chat, no notice, nothing written", "takes no id; turning the web chat on or off needs the chat's intake, which the walk does not compose: it sends the owner back to the chat's own settings page before anything is written"],
  "POST /app/settings/team/groups/:id/access": ["no id of its own for :id", "a team group and its members exist only after the group sent its link code to the Telegram bot, which the walk does not compose (rule 124)"],
  "POST /app/settings/team/groups/:id/money": ["no id of its own for :id", "a team group and its members exist only after the group sent its link code to the Telegram bot, which the walk does not compose (rule 124)"],
  "POST /app/settings/team/groups/:id/unlink": ["no id of its own for :id", "a team group and its members exist only after the group sent its link code to the Telegram bot, which the walk does not compose (rule 124)"],
  "POST /app/settings/team/groups/members/:id/match": ["no id of its own for :id", "a team group and its members exist only after the group sent its link code to the Telegram bot, which the walk does not compose (rule 124)"],
  "POST /app/settings/team/groups/members/:id/trusted": ["no id of its own for :id", "a team group and its members exist only after the group sent its link code to the Telegram bot, which the walk does not compose (rule 124)"],
  "POST /app/settings/team/groups/code": ["redirect to /app/settings/team/groups, no notice, nothing written", "takes no id; a link code is made only where the Telegram bot is composed (the code names it), and the walk does not compose it: it sends the owner back to Team groups before anything is written (rule 124)"],
  "POST /app/settings/team/groups/member-code": ["redirect to /app/settings/team/groups, no notice, nothing written", "takes no id; a link code is made only where the Telegram bot is composed (the code names it), and the walk does not compose it: it sends the owner back to Team groups before anything is written (rule 124)"],
  "POST /app/settings/channels/chat/check": ["redirect to /app/settings/channels/chat, no notice, nothing written", "rule 173: takes no id; Check my site reads the chat's key and the site's address, and the walk's workspace has no chat page on and no site saved (the walk never reads a site over the public internet): it sends the owner back to the page before anything is fetched or written"],
  "POST /app/settings/channels/chat/clash": ["refused: site.flash.gone", "rule 175: its ids are two knowledge lines that must still disagree (one read from the site, one taught); the walk's workspace has no line read from a site, so settleClash finds no such pair and archives nothing, whoever's ids are sent"],
  "POST /app/channels/telegram": ["redirect to /app/settings/channels/telegram, no notice, nothing written", "takes no id; turning Telegram on or off needs the Telegram bot, which the walk does not compose: it sends the owner back to Telegram's own settings page before anything is written"],
  "POST /app/settings/account/password": ["refused: account.flash.failed", "takes no id; the walk signs in with the access code and seeds no login (e-mail and password) for the owner: the login is looked up for the session's own person, none is found, 'failed' before any password is read"],
  "POST /app/settings/billing/own-key": ["refused: ownKey.flash.unavailable", "rule 192: takes no id; it seals the caller's own key for the caller's own workspace, and the walk's composition has no CREDENTIAL_KEY to seal with, so it refuses before reading anything; own-key.test.ts walks the save and its isolation"],
  "GET /app/connect/meta-ads/start": ["refused: adSpend.flash.notConfigured", "Meta's ads login is not configured in the walk's composition"],
  "GET /app/connect/meta-ads/callback": ["refused: adSpend.flash.notConfigured", "Meta's ads login is not configured in the walk's composition"],
  "POST /app/connect/meta-ads/choose": ["refused: adSpend.flash.notConfigured", "Meta's ads login is not configured in the walk's composition"],
  "POST /app/connect/meta-ads/disconnect": ["refused: adSpend.flash.notConfigured", "Meta's ads login is not configured in the walk's composition"],
  "POST /app/settings/alerts/phone": ["refused: alerts.flash.bad", "takes no id; a phone is added through the push service, which the walk does not compose"],
  "POST /app/settings/alerts/test": ["refused: alerts.flash.testNone", "takes no id; a test alert goes through the push service, which the walk does not compose"],
  "POST /app/settings/people/link": ["refused: invite.flash.taken", "jury fix J2: a sign-in link for someone who signs in with a code makes a login for the address given; the walk's address already signs in, so it is refused as taken before anything is written"],
  "POST /app/settings/billing/ceiling": ["refused: billing.flash.notBilled", "jury fix J3: the owner's ceiling on further customers is set only in a workspace that is billed (it signed itself up and is not exempt); the walk's workspaces are made by the operator, so it is refused before anything is written"],
  "POST /app/assistant/first-look": ["200, nothing written", "jury fix J4: takes no id; the pasted messages are drafted by real turns on throwaway conversations in one transaction that is rolled back, so nothing is kept but the ledger's spend, which the walk's composition (no model) does not reach"],
  "POST /app/assistant/first-look/verdicts": ["refused: j4.flash.none", "jury fix J4: takes no id; the answers are the radios drawn under each draft of a first look, and the walk's call carries none, so it is refused as no answer chosen before anything is written"],
  "POST /app/settings/billing/card": ["refused: billing.flash.notConfigured", "Stripe billing is not configured in the walk's composition (no keys)"],
  "POST /app/settings/billing/portal": ["refused: billing.flash.notConfigured", "Stripe billing is not configured in the walk's composition (no keys)"],
  "POST /app/books/closing/lock": ["refused: books.flash.closeRefused — Not clear yet — Draft entries: 1.", "the close checklist is not clear (the walk keeps a draft entry on purpose)"],
  "POST /app/books/closing/journal": ["refused: books.flash.closeRefused — That could not be done as it is.", "takes no id; the chart the walk applied (the CGNC, an earlier call) already has its closing journal"],
  "POST /app/books/closing/opening-journal": ["refused: books.flash.closeRefused — That could not be done as it is.", "takes no id; the chart the walk applied (the CGNC, an earlier call) already has its opening journal"],
  "POST /app/books/closing/year": [`refused: books.flash.closeRefused — A year is closed once it has ended (${FY_END}).`, "the year, the result account and the journal are read as the workspace's own; the close itself is refused because the year has not ended (the walk's year ends 2026-12-31)"],
  "POST /app/books/closing/reopen": [`refused: books.flash.closeRefused — The books begin on ${walkDay('2026-11-01')}: nothing before it reopens.`, "the year is read and found (the workspace's own); the books' START floor refuses it — the walk's books begin on 2026-04-01 and nothing before the start reopens (`books_reopen_year`'s first refusal; Avis 24's floor is a later check the call never gets to)"],
  "POST /app/books/workbook": ["refused: books.flash.notWorkbook", "needs an Excel workbook of the books' own shape (the walk uploads a CSV)"],
  "POST /app/books/papers/:id/draft": ["refused: books.flash.paperNotDrafted — Nothing is drafted from a reading with problems.", "the paper is read and found; nothing is drafted from a paper that was not read (no document reader in the walk)"],
  "POST /app/books/papers/:id/read": ["refused: books.flash.paperNotRead — No reader is set up here: draft the entry by hand.", "the reader is asked for first: no document reader is composed in the walk, so it refuses before the paper is opened (the id's shape only is read)"],
  "GET /app/books/quickbooks/callback": ["refused: books.flash.quickbooksNotConnected", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "GET /app/books/quickbooks/start": ["refused: books.flash.quickbooksNotOffered", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/quickbooks/read": ["refused: books.flash.quickbooksNotOffered", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/quickbooks/write": ["refused: books.flash.quickbooksNotOffered", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/quickbooks/disconnect": ["refused: books.flash.quickbooksNotOffered", "takes no id; disconnecting opens the session's own connection with the credential key, and the walk composes none: refused on the missing key alone, before anything is read (the OAuth app is not consulted here)"],
  "POST /app/books/quickbooks/again": ["refused: books.flash.quickbooksNotOffered", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/quickbooks/stale": ["refused: books.flash.quickbooksNotOffered", "QuickBooks is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "GET /app/books/sheets/callback": ["refused: books.flash.sheetsNotConnected", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "GET /app/books/sheets/start": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/sheets/write": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/odoo/write": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/sheets/read": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/odoo/connect": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/odoo/read": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/yonyou/connect": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/yonyou/read": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/yonyou/write": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/kingdee/connect": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/kingdee/read": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/kingdee/write": ["refused: books.flash.chinaNotOffered", "rule 202: the shop's own Yonyou and Kingdee are offered only where the installation wired them (YONYOU_BOOKS / KINGDEE_BOOKS, refused at boot until the privacy page names each) and a credential key seals grants; the walk composes neither, so it is refused before any id is read"],
  "POST /app/books/sheets/disconnect": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/sheets/again": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/sheets/stale": ["refused: books.flash.sheetsNotOffered", "the spreadsheet and Odoo connections are not offered: the walk composes no Google Sheets client and no credential key (a connection's secret is sealed with it): refused before any id is read"],
  "POST /app/books/country/state-tax": ["refused: books.flash.stateNoAccount", "the state and the rate are read; a state's sales tax is the United States pack's alone, and the walk's books are Moroccan: 'no account'. Takes no id"],
  "POST /app/books/country/local-tax": ["refused: books.flash.stateNoAccount", "jury fix I1: the state, the place and the rate are read; a local rate is the United States pack's alone, and the walk's books are Moroccan: 'no account'. Takes no id"],
  "POST /app/books/country/tax-rate": ["refused: booksTax.flash.bad", "jury fix I1: the code, the rate and the day are read; a rate change is the United States pack's alone, and the walk's books are Moroccan: nothing changes. Takes no id"],
  "GET /app/books/xero/callback": ["refused: books.flash.xeroNotConnected", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "GET /app/books/xero/start": ["refused: books.flash.xeroNotOffered", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/xero/read": ["refused: books.flash.xeroNotOffered", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/xero/write": ["refused: books.flash.xeroNotOffered", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/xero/disconnect": ["refused: books.flash.xeroNotOffered", "takes no id; disconnecting opens the session's own connection with the credential key, and the walk composes none: refused on the missing key alone, before anything is read (the OAuth app is not consulted here)"],
  "POST /app/books/xero/again": ["refused: books.flash.xeroNotOffered", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/books/xero/stale": ["refused: books.flash.xeroNotOffered", "Xero is not offered in the walk's composition (no OAuth app configured): refused before any id is read"],
  "POST /app/channels/whatsapp/ask": ["refused: channel.connect.flash.failed", "takes no id; asking Nomi for a number goes by the operator's mail, which the walk does not compose: 'failed' after the number is read"],
  "POST /app/channels/whatsapp/connect": ["refused: channel.flash.not_configured", "takes no id; it connects the installation's own configured WhatsApp number, and the walk configures none: 'not configured' after the connection gate, before anything is written"],
  "GET /app/connect/:provider/callback": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/meta/callback": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/whatsapp/callback": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/tiktok-shop/callback": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/tiktok/callback": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "POST /app/connect/meta/choose": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "POST /app/connect/whatsapp/choose": ["refused: connect.flash.expired", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/:provider/start": ["refused: connect.flash.not_configured", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/meta/start": ["refused: connect.flash.not_configured", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/whatsapp/start": ["refused: connect.flash.not_configured", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/tiktok-shop/start": ["refused: connect.flash.not_configured", "TikTok Shop (rule 201): the walk's composition has no TikTok Shop app of its own; tests/integration/tiktok-shop-connect.test.ts walks it with one"],
  "GET /app/connect/tiktok/start": ["refused: connect.flash.not_configured", "a provider's login: not configured here, and a callback needs the provider's signed state (no network in the walk)"],
  "GET /app/connect/shopify/start": ["refused: connect.flash.not_configured", "Shopify's one button (rule 194): the walk's composition has no Shopify app of its own; tests/integration/shopify-one-button.test.ts walks it with one"],
  "GET /app/connect/shopify/callback": ["refused: connect.flash.not_configured", "Shopify's one button (rule 194): no Shopify app in the walk, and a callback needs Shopify's signed answer (no network in the walk)"],
  "POST /app/channels/whatsapp/templates/submit": ["refused: connect.flash.not_configured", "WhatsApp's own-number connection is not configured in the walk's composition (no Meta app)"],
  "POST /app/channels/whatsapp/templates/check": ["refused: connect.flash.not_configured", "WhatsApp's own-number connection is not configured in the walk's composition (no Meta app)"],
  "POST /app/connect/mail/disconnect": ["refused: connect.flash.rejected", "nothing of that provider is connected in the seeded workspace, so there is nothing to disconnect"],
  "POST /app/connect/whatsapp/disconnect": ["refused: connect.flash.rejected", "takes no id; WhatsApp's own-number connection is not configured in the walk's composition (no Meta app): 'rejected' before anything is read"],
  "POST /app/connect/tiktok-shop/disconnect": ["refused: connect.flash.rejected", "takes no id; TikTok Shop's connection is not composed in the walk: 'rejected' before anything is read"],
  "POST /app/connect/tiktok/disconnect": ["refused: connect.flash.rejected", "takes no id; TikTok's connection is not composed in the walk: 'rejected' before anything is read"],
  "POST /app/connect/meta/disconnect": ["refused: connect.flash.rejected", "Meta's login is not configured in the walk's composition, and nothing is connected: 'rejected'"],
  "POST /app/contacts/write": ["refused: contacts.flash.notLive", "writing first needs the outbound worker (messaging is off in the walk's composition): 'notLive'"],
  "POST /app/conversations/:conversationId/deletion": ["refused: conv.deletion.flash.moved", "a retired address: it says the control moved, before reading any id"],
  "POST /app/settings/data/close": ["refused: data.flash.protected", "each walk app's workspace is its own installation's workspace, which may never be closed: 'protected', checked first, before the name is read"],
  "POST /app/help/write": ["refused: help.write.cannot", "writing to Nomi needs the help writer, which the walk does not compose"],
  "GET /app/channels/instagram/comments/callback": ["refused: igComments.flash.refused", "Instagram comments need a connected Instagram account and Meta's login (not configured)"],
  "POST /app/inbox/:conversationId/translate": ["refused: inbox.flash.translate.unavailable", "the draft is read and found (C's own id passes); the translator is not composed, so it stops at 'unavailable'"],
  "GET /app/payments/stripe/return": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/connect": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/accounts": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/invoices/:id/create": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/invoices/:id/send": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/retry": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/payments/stripe/disconnect": ["refused: paymentLinks.flash.refused — Payment links are not available for this country.", "payment links are not offered to the walk's country (MA) and Stripe is not configured"],
  "POST /app/orders/:id/proforma-link": ["refused: pi.owner.flash.failed", "a proforma needs the order's payment terms and incoterm, which the seeded order does not carry"],
  "POST /app/orders/:id/proforma-link/off": ["refused: pi.owner.flash.failed", "the order is read and found (C's own id passes); no proforma link was ever made for the seeded order, so there is nothing to turn off: 'failed', nothing written"],
  "POST /app/business/pilot/resume": ["refused: pilot.flash.not_active", "pilot mode belongs to a live WhatsApp channel; the walk's workspace has none activated"],
  "POST /app/business/pilot/end": ["refused: pilot.flash.not_active", "pilot mode belongs to a live WhatsApp channel; the walk's workspace has none activated"],
  "POST /app/prospects/key/remove": ["refused: prospects.flash.failed", "no prospect-search key is stored for the walk's workspace"],
  "POST /app/settings/rate": ["refused: rate.flash.none", "the rate page exists only where the selling currency differs from the country's (MAD in MA)"],
  "POST /app/settings/business/currency": ["refused: rate.flash.none", "Currency's one Save (rule 104), sent the walk's rate: there is a rate to set only where the selling currency differs from the country's (MAD in MA)"],
  "POST /app/channels/instagram/connect": ["refused: reach.inbound.flash.notConfigured", "takes no id; it connects the installation's own configured Instagram account, and the walk configures none: 'not configured' after the connection gate, before anything is written"],
  "POST /app/channels/messenger/connect": ["refused: reach.inbound.flash.notConfigured", "takes no id; it connects the installation's own configured Facebook Page, and the walk configures none: 'not configured' after the connection gate, before anything is written"],
  "POST /app/sequences/:id/enroll": ["refused: seq.flash.notLive", "enrolling needs the outbound worker (messaging is off in the walk's composition): 'notLive'"],
  "POST /app/settings/business/shopify/switch": ["refused: shopifyOrders.flash.nothing", "no Shopify store is connected in the seeded workspace"],
  "POST /app/settings/business/shopify/disconnect": ["refused: shopifyOrders.flash.nothing", "no Shopify store is connected in the seeded workspace"],
  "POST /app/products/whatsapp/preview": ["refused: waCatalog.flash.connection", "the WhatsApp catalogue needs a connected WhatsApp Business account (not configured)"],
  "GET /operator/workspaces/:id": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/suspend": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/restore": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/flag/set": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/flag/clear": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/connection": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/send-ceiling": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/trial": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/exempt": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "POST /operator/workspaces/:id/earned": ["no id of its own for :id", "rule 195: the operator console; :id is any workspace, never one of the caller's own, and a workspace owner is not an operator: the walk opens no console session, so it is turned to the console's door before any id is read (operator-console.test.ts walks the console)"],
  "GET /operator": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/workspaces": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/money": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/trouble": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/doors": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/installation": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "GET /operator/log": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/code": ["redirect to /app, no notice, nothing written", "rule 195: the operator console's door; a workspace owner is not an operator, so it is sent back to the app (302 /app), no code is mailed and no session opens (operator-console.test.ts walks the door)"],
  "POST /operator/open": ["redirect to /app, no notice, nothing written", "rule 195: the operator console's door; a workspace owner is not an operator, so it is sent back to the app (302 /app), no code is mailed and no session opens (operator-console.test.ts walks the door)"],
  "POST /operator/sign-out": ["redirect to /app, no notice, nothing written", "rule 195: the console's sign-out ends a console session; the walk has none, so it only goes back to the app"],
  "POST /operator/money/ceiling": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/installation/flag/set": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/installation/flag/clear": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/doors/signup": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/doors/invite/revoke": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/doors/invite": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195: the operator console; every page and action needs a console session (code mailed to an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-console.test.ts walks the console)"],
  "POST /operator/passkeys/remove": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195 (0288): removing a passkey needs a console session (a passkey or the mailed code, of an operator), which a workspace owner cannot open: turned to the door before anything is read (operator-passkey.test.ts walks the passkeys)"],
  "GET /operator/passkeys": ["redirect to /operator/sign-in, no notice, nothing written", "rule 195 (0288): the passkeys page needs a console session, which a workspace owner cannot open: turned to the door before anything is read (operator-passkey.test.ts walks the passkeys)"],
  "POST /operator/passkey/start": ["200, nothing written", "rule 195 (0288): the passkey door; a workspace owner is not an operator, so it answers {ok:false} as JSON: no challenge is issued and no session opens (operator-passkey.test.ts walks the door)"],
  "POST /operator/passkey/open": ["200, nothing written", "rule 195 (0288): the passkey door; a workspace owner is not an operator, so it answers {ok:false} as JSON: no challenge is issued and no session opens (operator-passkey.test.ts walks the door)"],
  "POST /operator/passkeys/start": ["200, nothing written", "rule 195 (0288): adding a passkey needs a console session (a passkey or the mailed code, of an operator), which a workspace owner cannot open: it answers {ok:false} as JSON before anything is read (operator-passkey.test.ts walks the passkeys)"],
  "POST /operator/passkeys/add": ["200, nothing written", "rule 195 (0288): adding a passkey needs a console session (a passkey or the mailed code, of an operator), which a workspace owner cannot open: it answers {ok:false} as JSON before anything is read (operator-passkey.test.ts walks the passkeys)"],
};

// The walk's time grows with every route and every drawn form. On CI it had reached 1,757 s of its 1,800 (run 46605584349,
// green, 2026-12-01), and the reply box's two routes took it past (1,803 s: the walk was cut, and its workers, still
// alive, answered the next file's messages). The limit is the walk's room to finish, not a pace it must keep.
d('Authorization audit · A\'s owner on every route with B\'s ids (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 2_700_000 }, () => {
  let admin: pg.Client;
  let db: import('../../src/db/client.js').Db;
  type WS = { name: 'A' | 'B' | 'C'; w: string; conv: string; seeded: Record<string, string>; tableOf: Map<string, string>; app: import('fastify').FastifyInstance; cookie: string; personCookie: string; personCode: string };
  const ws: Record<'A' | 'B' | 'C', WS> = {} as Record<'A' | 'B' | 'C', WS>;
  const routes: { method: string; url: string; source: string }[] = [];
  let ids: { table: string; id: string }[] = [];
  const bByTable = new Map<string, string[]>();
  let theirs = new Set<string>();
  let before = new Map<string, string>();
  let heldBefore = new Map<string, Held>();
  /** H1 — the walk's own seals' keys, and what a sealed value is searched for once opened (authzHeld.ts). */
  let sealKeys: SealKeys;
  const sealedSeen = new Map<string, number>();
  const sealedNow = (): Sealed => ({ keys: sealKeys, marks: [MARK], blobs: bBlobs, seen: sealedSeen });
  let sealedShapedBefore: string[] = [];
  let scopes: { table: string; where: string }[] = [];
  let idFields: string[] = [];
  const shown: string[] = [];
  /** F2 — the bytes B keeps (by hash), what A keeps or the walk itself sent, and each answer that was neither words nor a refusal. */
  let bBlobs = new Set<string>();
  const ownBlobs = new Set<string>();
  const binaries: { where: string; hash: string; type: string }[] = [];
  const unreadable: string[] = [];
  let blobSql = '';
  const blobsOf = async (w: string): Promise<string[]> => blobSql ? (await admin.query(blobSql, [w])).rows.map((r) => r.h as string) : [];
  const failures: string[] = [];
  const errors: string[] = [];
  const statuses = new Map<number, number>();
  const passCalls: Record<string, number> = {};
  const passMs: Record<string, number> = {};
  const sent5xx: string[] = [];
  const reach = new Map<string, string>();
  let calls = 0; let relogins = 0;
  let memory: import('../../src/advisor/memory.js').AdvisorMemory;
  let pass = '';

  /**
   * A workspace and its practice copy (rule 40): Practice writes into the copy, a business of its own, so W's rows are
   * the copy's too — B's copy is B's, and a call of A's that wrote into it would change B.
   */
  const FAMILY = '(select $1::uuid union all select id from businesses where practice_of = $1::uuid)';
  /** Every table that holds a workspace, and every table that hangs off one of them by a key, with how to read W's rows. */
  const readScopes = async () => {
    const direct = (await admin.query(`select c.relname as t from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'business_id' and not a.attisdropped
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') order by 1`)).rows.map((r) => r.t as string);
    const hasBiz = new Set(direct);
    const kids = (await admin.query(`
      select con.conrelid::regclass::text as child, a.attname as col, con.confrelid::regclass::text as parent, pa.attname as pcol
        from pg_constraint con join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
        join pg_attribute pa on pa.attrelid = con.confrelid and pa.attnum = con.confkey[1]
        join pg_class c on c.oid = con.conrelid
       where con.contype = 'f' and array_length(con.conkey, 1) = 1 and c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       order by 1, 2`)).rows as { child: string; col: string; parent: string; pcol: string }[];
    const byKid = new Map<string, string[]>();
    for (const k of kids) {
      if (hasBiz.has(k.child) || !hasBiz.has(k.parent)) continue;
      byKid.set(k.child, [...(byKid.get(k.child) ?? []), `${k.col} in (select ${k.pcol} from ${k.parent} where business_id in ${FAMILY})`]);
    }
    return [...direct.map((t) => ({ table: t, where: `business_id in ${FAMILY}` })), ...[...byKid].map(([t, w]) => ({ table: t, where: w.join(' or ') }))];
  };
  const snapshot = async (w: string): Promise<Map<string, string>> => {
    const out = new Map<string, string>();
    for (const s of scopes) {
      const r = (await admin.query(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as h, count(*)::int as n from ${s.table} x where ${s.where}`, [w])).rows[0];
      out.set(s.table, `${r.n}:${r.h}`);
    }
    return out;
  };
  /**
   * What a signed-in request writes WHATEVER its route: the session gate reads the person's liveness again once its
   * minute in the cache is over, and stamps `people.last_seen_at` as it does (src/api/web/liveness.ts, A4 — "last seen",
   * by design). That is the gate's write, not the route's. Counted, the call on which C's minute happens to end reads as
   * "reached" whatever it did — a refused call included. A reach pass shorter than a minute never meets it (locally, C
   * was stamped once, at its first page); CI's slower pass did: `POST /app/payments/stripe/connect`, which refuses
   * every call there (no Stripe Connect configured), read as reached (run 43698483581, 2026-11-15). So the hash that
   * judges a call leaves out that column — and only it: every other column of `people` still counts (the check before
   * the reach pass), and B's snapshot keeps every column of every row.
   */
  const GATE_STAMPS: Readonly<Record<string, readonly string[]>> = { people: ['last_seen_at'] };
  const judgedRow = (table: string) => GATE_STAMPS[table]
    ? `(to_jsonb(x) - array[${GATE_STAMPS[table]!.map((c) => `'${c}'`).join(', ')}]::text[])::text`
    : 'x::text';
  /** All of W's rows as one hash, in one round trip: did a call write anything of W's (the gate's stamp aside)? */
  let stateSql = '';
  const stateOf = async (w: string): Promise<string> => (await admin.query(stateSql, [w])).rows[0].h as string;

  /** S1's inventory, read from the catalogue: single-column keys between two workspace tables. Rows of A naming B's, or B's naming A's. */
  const crossings = async (): Promise<string[]> => {
    const keys = (await admin.query(`
      with scoped as (select c.oid from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
                        and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'business_id' and not a.attisdropped))
      select con.conrelid::regclass::text as child, a.attname as col, con.confrelid::regclass::text as parent, pa.attname as pcol
        from pg_constraint con join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
        join pg_attribute pa on pa.attrelid = con.confrelid and pa.attnum = con.confkey[1]
       where con.contype = 'f' and array_length(con.conkey, 1) = 1
         and con.conrelid in (select oid from scoped) and con.confrelid in (select oid from scoped)`)).rows as { child: string; col: string; parent: string; pcol: string }[];
    const out: string[] = [];
    for (const k of keys) {
      const n = (await admin.query(`select count(*)::int as n from ${k.child} c join ${k.parent} p on p.${k.pcol} = c.${k.col}
        where c.business_id <> p.business_id and c.business_id in ($1, $2) and p.business_id in ($1, $2)`, [A, B])).rows[0].n as number;
      if (n > 0) out.push(`${k.child}.${k.col} → ${k.parent}: ${n}`);
    }
    return out;
  };

  /** A workspace's extra rows, beyond the demo: one of each kind a route takes an id of, the books included. Each alone. */
  const seedWorkspace = async (ns: string, w: string, mark: string): Promise<Record<string, string>> => {
    // Every file a workspace keeps carries its marker in its bytes (F2): a face, a list photo, a product photo, a paper —
    // so each workspace's files differ, and one of B's served to A is known by its bytes.
    const png = Buffer.concat([PNG, Buffer.from(mark)]).toString('hex');
    const v: Record<string, string> = { W: w, conv: `${ns}-0000-4000-8000-000000000301`, client: `${ns}-0000-4000-8000-000000000201`,
      product: `${ns}-0000-4000-8000-000000000101`, MARK: mark };
    const tag = w === B ? 'B' : w === C ? 'C' : 'A';
    const one = async (name: string, text: string): Promise<string | null> => {
      try {
        const r = await admin.query(text.replace(/\$(\w+)/g, (_m, k: string) => (v[k] !== undefined ? `'${v[k]}'` : `$${k}`)));
        const id = r.rows[0]?.id as string | undefined;
        if (id) v[name] = id;
        return id ?? null;
      } catch (e) { failures.push(`seed ${tag} ${name}: ${(e as Error).message}`); return null; }
    };
    await one('mark', `update businesses set name = name || ' ' || $MARK where id = $W returning id::text as id`);
    await admin.query(`update products set name = name || ' ' || '${mark}' where business_id = '${w}'`);
    await admin.query(`update clients set display_name = display_name || ' ' || '${mark}' where business_id = '${w}'`);
    await admin.query(`update messages set text_content = text_content || ' ' || '${mark}' where conversation_id in (select id from conversations where business_id = '${w}')`);
    // One currency for the whole workspace, as production keeps it (the currency is fixed once a price exists): the books
    // below are Moroccan, so the demo's dollar prices are dirhams here. Before, the workspace said MAD and its prices USD,
    // and the owner's own order confirmation and the Ready page answered 500 on the mix (found by the reach check).
    // A kind that sells by quantity, so the export trade's pages are there (B14), and the outreach area on (rule 8): the
    // routes each opens are reached. The kind is set, not left empty: an empty kind's select would take its first word
    // when the profile's own form is sent, and the workspace would turn into a brand mid-walk.
    await admin.query(`update businesses set books_area = true, country = 'MA', currency = 'MAD', kind = 'manufacturer', outreach_area = true where id = '${w}'`);
    await admin.query(`update products set currency = 'MAD' where business_id = '${w}'`);
    await admin.query(`update pricing_policy set currency = 'MAD' where business_id = '${w}'`);
    await admin.query(`update price_tiers set currency = 'MAD' where product_id in (select id from products where business_id = '${w}')`);
    await admin.query(`update sample_policy set currency = 'MAD' where business_id = '${w}'`);
    // The owner as a person, as every workspace has one in production (the demo has none: the session was the 'owner'
    // sentinel, which the advisor's history cannot keep anything for).
    await one('owner', `insert into people (business_id, name, is_owner) values ($W, 'Owner ' || $MARK, true) returning id::text as id`);
    await one('person', `insert into people (business_id, name, is_owner) values ($W, 'Staff ' || $MARK, false) returning id::text as id`);
    await one('assistant', `insert into assistants (business_id, name, is_default) values ($W, 'Second ' || $MARK, false) returning id::text as id`);
    await one('quote', `insert into quotes (business_id, conversation_id, product_id, quantity, inputs, unit_price_usd, total_usd, engine_version) values ($W, $conv, $product, 10, '{}', 2, 20, 'authz') returning id::text as id`);
    await one('draft', `insert into drafts (business_id, conversation_id, capability, draft_text) values ($W, $conv, 'quote', 'Draft ' || $MARK) returning id::text as id`);
    await one('outbound', `insert into outbound_messages (business_id, conversation_id, seq, body) values ($W, $conv, 1, 'Sent ' || $MARK) returning id::text as id`);
    await one('order', `insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit) values ('AZ-' || $MARK, $W, $client, $conv, $product, 10, 'pcs') returning id::text as id`);
    await one('sample', `insert into sample_requests (business_id, conversation_id, asked_text) values ($W, $conv, 'Sample ' || $MARK) returning id::text as id`);
    await one('label', `insert into labels (business_id, name, created_by) values ($W, 'Label ' || $MARK, 'owner') returning id::text as id`);
    await one('buyerLabel', `insert into buyer_labels (business_id, client_id, label_id, added_by) values ($W, $client, $label, 'owner') returning id::text as id`);
    // Jury fix G4 (0261): a saved Customers list for the remove route (a foreign label is dropped on save, so the walk's
    // own calls can no longer make one). Not the label's list: that page's "Save this list" form is the save route's.
    await one('segment', `insert into customer_segments (business_id, name, query, created_by) values ($W, 'List ' || $MARK, 'country=MA', 'owner') returning id::text as id`);
    await one('calendar', `insert into calendar_entries (business_id, title, starts_at) values ($W, 'Entry ' || $MARK, now() + interval '1 day') returning id::text as id`);
    await one('closure', `insert into factory_closures (business_id, label, starts_on, ends_on) values ($W, 'Closed ' || $MARK, current_date + 30, current_date + 31) returning id::text as id`);
    await one('term', `insert into forbidden_terms (business_id, term) values ($W, 'term' || $MARK) returning id::text as id`);
    await one('knowledge', `insert into product_knowledge (business_id, product_id, kind, label, content) values ($W, $product, 'faq', 'Fact', 'Fact ' || $MARK) returning id::text as id`);
    await one('sequence', `insert into sequences (business_id, name, created_by) values ($W, 'Seq ' || $MARK, 'owner') returning id::text as id`);
    await one('step', `insert into sequence_steps (business_id, sequence_id, position, delay_days, subject, body) values ($W, $sequence, 1, 1, 'Hi', 'Step ' || $MARK) returning id::text as id`);
    await one('procedure', `insert into procedures (business_id, title, steps) values ($W, 'Proc ' || $MARK, '[{"text":"ask the address","kind":"do"}]') returning id::text as id`);
    await one('topic', `insert into procedures (business_id, title, steps) values ($W, 'Topic ' || $MARK, '[{"text":"Hand it to me","kind":"handoff"}]') returning id::text as id`);
    await one('saved', `insert into saved_replies (business_id, title, texts, created_by) values ($W, 'Saved ' || $MARK, '{"en":"Saved"}', 'owner') returning id::text as id`);
    await one('note', `insert into conversation_notes (business_id, conversation_id, note) values ($W, $conv, 'Note ' || $MARK) returning id::text as id`);
    await one('handoff', `insert into handoffs (business_id, conversation_id, reason, sla_deadline_at) values ($W, $conv, 'human_requested', now() + interval '1 hour') returning id::text as id`);
    await one('signal', `insert into conversation_signals (business_id, conversation_id, kind) values ($W, $conv, 'human_requested') returning id::text as id`);
    await one('promise', `insert into promised_dates (business_id, conversation_id, kind, due_on, said, said_by) values ($W, $conv, 'delivery', current_date + 3, 'By Friday ' || $MARK, 'person') returning id::text as id`);
    await one('spot', `insert into spot_checks (business_id, conversation_id, capability) values ($W, $conv, 'quote') returning id::text as id`);
    await one('phone', `insert into push_subscriptions (business_id, person_id, endpoint, p256dh, auth) values ($W, $person, 'https://push.invalid/' || $MARK, repeat('k', 87), repeat('a', 22)) returning id::text as id`);
    await one('proposal', `insert into knowledge_proposals (business_id, source, lines, created_by) values ($W, 'https://example.invalid', '[{"key":"k1","fact":"Fact ${mark}"}]', 'owner') returning id::text as id`);
    await one('catalogImport', `insert into catalog_imports (business_id, kind, currency) values ($W, 'paste', 'MAD') returning id::text as id`);
    await one('contactImport', `insert into contact_imports (business_id, source, cells, mapping) values ($W, 'paste', '[["a@b.c"]]', '{}') returning id::text as id`);
    // The proposal waits in ANOTHER conversation than the order: a conversation that already holds an order answers the
    // owner's Confirm with a 500 (repos.orders.create queries inside the transaction its own failed insert aborted —
    // found by the reach check, 2026-11-12, reported, open). The walk judges authorization, not that defect.
    await one('conv2', `select id::text as id from conversations where business_id = $W and id <> $conv order by id limit 1`);
    await one('client2', `select client_id::text as id from conversations where id = $conv2`);
    await one('orderProposal', `insert into order_proposals (business_id, conversation_id, client_id, product_id, quantity, unit, unit_price, total, currency) values ($W, $conv2, $client2, $product, 10, 'pcs', 2, 20, 'MAD') returning id::text as id`);
    await one('deletionAsk', `insert into deletion_asks (business_id, client_id, conversation_id, asked_at) values ($W, $client, $conv, now()) returning id::text as id`);
    // The books: a chart's bank, receivable, expense and income accounts, a journal of every kind a form needs (the
    // spending book draws its bill and recurring forms only where a purchases journal exists: R1), a year, a posted entry
    // on the bank, a party, a tax code, a category, an invoice — and a statement line on the bank account of the posted
    // amount, so the bank page offers the match (A's own form, which pass 5 submits with B's journal line).
    await one('bank', `insert into accounts (business_id, code, name, kind) values ($W, '5141', 'Bank ' || $MARK, 'asset') returning id::text as id`);
    await one('receivable', `insert into accounts (business_id, code, name, kind) values ($W, '3421', 'Customers ' || $MARK, 'asset') returning id::text as id`);
    await one('expense', `insert into accounts (business_id, code, name, kind) values ($W, '6111', 'Costs ' || $MARK, 'expense') returning id::text as id`);
    await one('income', `insert into accounts (business_id, code, name, kind) values ($W, '7111', 'Sales ' || $MARK, 'income') returning id::text as id`);
    // A loan no other form touches: the starting balances' debt picker lists leaf accounts only (rule 144), and the
    // walk's own sub-account forms give `payable` children.
    await one('loan', `insert into accounts (business_id, code, name, kind) values ($W, '1481', 'Loan ' || $MARK, 'liability') returning id::text as id`);
    // An asset account neither ticked nor counted by its name: the one "Add a bank or till" may add (rule 104).
    await one('deposit', `insert into accounts (business_id, code, name, kind) values ($W, '3489', 'Deposits ' || $MARK, 'asset') returning id::text as id`);
    await one('journal', `insert into journals (business_id, code, name, kind) values ($W, 'BQ', 'Banque', 'bank') returning id::text as id`);
    for (const [k, code, kind] of [['purchases', 'AC', 'purchases'], ['sales', 'VT', 'sales'], ['cash', 'CA', 'cash'], ['general', 'OD', 'general']] as const) {
      await one(`journal_${k}`, `insert into journals (business_id, code, name, kind) values ($W, '${code}', '${kind} ' || $MARK, '${kind}') returning id::text as id`);
    }
    await one('fy', `insert into fiscal_years (business_id, starts_on, ends_on) values ($W, '${walkDay('2026-01-01')}', '${FY_END}') returning id::text as id`);
    await one('entry', `insert into journal_entries (business_id, journal_id, fiscal_year_id, entry_date, label, created_by) values ($W, $journal, $fy, '${walkDay('2026-04-19')}', 'Entry ' || $MARK, 'owner') returning id::text as id`);
    await one('jline', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $entry, 1, $bank, 'MAD', 100, 0) returning id::text as id`);
    await one('jline2', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $entry, 2, $receivable, 'MAD', 0, 100) returning id::text as id`);
    await one('posted', `update journal_entries set state = 'posted', posted_by = 'owner', document_ref = 'F-1', document_date = entry_date where id = $entry returning id::text as id`);
    await one('draftEntry', `insert into journal_entries (business_id, journal_id, fiscal_year_id, entry_date, label, created_by) values ($W, $journal, $fy, '${walkDay('2026-04-20')}', 'Draft entry ' || $MARK, 'owner') returning id::text as id`);
    // … balanced, with its document, so posting it is a real post.
    await one('dline1', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $draftEntry, 1, $bank, 'MAD', 10, 0) returning id::text as id`);
    await one('dline2', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $draftEntry, 2, $receivable, 'MAD', 0, 10) returning id::text as id`);
    await one('draftDoc', `update journal_entries set document_ref = 'D-1', document_date = entry_date where id = $draftEntry returning id::text as id`);
    await one('party', `insert into parties (business_id, kind, code, name) values ($W, 'customer', 'C-' || $MARK, 'Party ' || $MARK) returning id::text as id`);
    await one('party2', `insert into parties (business_id, kind, code, name) values ($W, 'customer', 'D-' || $MARK, 'Party two ' || $MARK) returning id::text as id`);
    await one('supplierParty', `insert into parties (business_id, kind, code, name) values ($W, 'supplier', 'S-' || $MARK, 'Supplier ' || $MARK) returning id::text as id`);
    await one('party3', `insert into parties (business_id, kind, code, name) values ($W, 'customer', 'E-' || $MARK, 'Party three ' || $MARK) returning id::text as id`);
    await one('tax', `insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from) values ($W, 'T20', 'Tax ' || $MARK, 20, 'collected', $receivable, '${walkDay('2026-01-01')}') returning id::text as id`);
    await one('category', `insert into spending_categories (business_id, name, account_id) values ($W, 'Cat ' || $MARK, $expense) returning id::text as id`);
    await one('invoice', `insert into invoices (business_id, party_id, issue_date, currency, label, created_by) values ($W, $party, '${walkDay('2026-04-20')}', 'MAD', 'Invoice ' || $MARK, 'owner') returning id::text as id`);
    await one('stmtImport', `insert into statement_imports (business_id, account_id, format, sha256, added, refused, imported_by) values ($W, $bank, 'csv', md5($MARK) || md5($MARK), 1, 0, 'owner') returning id::text as id`);
    await one('stmtLine', `insert into statement_lines (business_id, import_id, account_id, booked_on, amount, currency, wording, fingerprint) values ($W, $stmtImport, $bank, '${walkDay('2026-04-20')}', 100, 'MAD', 'Wire ' || $MARK, $MARK) returning id::text as id`);
    // Two more posted bank lines, each with its statement line: a copy for each swap of the bank match's fields.
    for (const [n, amount] of [[2, 101], [3, 102], [4, 103]] as const) {
      await one(`entry${n}`, `insert into journal_entries (business_id, journal_id, fiscal_year_id, entry_date, label, created_by) values ($W, $journal, $fy, '${walkDay('2026-04-19')}', 'Entry ${n} ' || $MARK, 'owner') returning id::text as id`);
      await one(`jline_${n}`, `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $entry${n}, 1, $bank, 'MAD', ${amount}, 0) returning id::text as id`);
      await one(`jline2_${n}`, `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $entry${n}, 2, $receivable, 'MAD', 0, ${amount}) returning id::text as id`);
      await one(`posted${n}`, `update journal_entries set state = 'posted', posted_by = 'owner', document_ref = 'F-${n}', document_date = entry_date where id = $entry${n} returning id::text as id`);
      await one(`stmtLine${n}`, `insert into statement_lines (business_id, import_id, account_id, booked_on, amount, currency, wording, fingerprint) values ($W, $stmtImport, $bank, '${walkDay('2026-04-20')}', ${amount}, 'MAD', 'Wire ${n} ' || $MARK, $MARK || '-${n}') returning id::text as id`);
    }
    // The rest of what a route takes an id of (R1, the reach list): a credit note, a books field, a recurring cost and the
    // proposal it made, a bill, a sequence's enrollment, a follow-up, a volume discount, a customer's face, a check
    // staged before going live, a photo of a list.
    // The books' own accounts for invoices, and a second invoice with a line, issued below through the app's own writer
    // (the database gives the number), so a credit note has an issued invoice to be against.
    await one('booksSettings', `insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id) values ($W, $journal_sales, $receivable, $income)
      on conflict (business_id) do update set sales_journal_id = excluded.sales_journal_id, receivable_account_id = excluded.receivable_account_id, sales_account_id = excluded.sales_account_id returning business_id::text as id`);
    await one('invoiceDraftLine', `insert into invoice_lines (business_id, invoice_id, line_no, label, quantity, unit_price, account_id, net) values ($W, $invoice, 1, 'Draft line ' || $MARK, 1, 50, $income, 50) returning invoice_id::text as id`);
    // A second draft invoice, for "discard" (issue takes the first).
    await one('invoice2', `insert into invoices (business_id, party_id, issue_date, currency, label, created_by) values ($W, $party, '${walkDay('2026-04-20')}', 'MAD', 'Invoice 2 ' || $MARK, 'owner') returning id::text as id`);
    await one('invoiceIssued', `insert into invoices (business_id, party_id, issue_date, currency, label, created_by, source_order_id) values ($W, $party, '${walkDay('2026-04-20')}', 'MAD', 'Issued ' || $MARK, 'owner', $order) returning id::text as id`);
    await one('invoiceLine', `insert into invoice_lines (business_id, invoice_id, line_no, label, quantity, unit_price, account_id, net) values ($W, $invoiceIssued, 1, 'Line ' || $MARK, 1, 100, $income, 100) returning invoice_id::text as id`);
    // A sequence approved and live, so someone can be enrolled on it.
    await one('sequenceLive', `insert into sequences (business_id, name, created_by) values ($W, 'Live ' || $MARK, 'owner') returning id::text as id`);
    await one('stepLive', `insert into sequence_steps (business_id, sequence_id, position, delay_days, subject, body) values ($W, $sequenceLive, 1, 1, 'Hi', 'Live step ' || $MARK) returning id::text as id`);
    await one('approved', `update sequences set approved_by = 'owner', approved_at = now() where id = $sequenceLive returning id::text as id`);
    await one('field', `insert into custom_field_defs (business_id, applies_to, key, label, kind) values ($W, 'entry', 'authz_f', 'Field ' || $MARK, 'text') returning id::text as id`);
    await one('recurring', `insert into recurring_costs (business_id, label, amount, currency, account_id, every, next_on, created_by, pay_from_account_id) values ($W, 'Rent ' || $MARK, 100, 'MAD', $expense, 'month', '${walkDay('2026-05-01')}', 'owner', $bank) returning id::text as id`);
    await one('spendingProposal', `insert into spending_proposals (business_id, recurring_id, due_on) values ($W, $recurring, '${walkDay('2026-05-01')}') returning id::text as id`);
    await one('billEntry', `insert into journal_entries (business_id, journal_id, fiscal_year_id, entry_date, label, created_by) values ($W, $journal_purchases, $fy, '${walkDay('2026-04-18')}', 'Bill ' || $MARK, 'owner') returning id::text as id`);
    await one('payable', `insert into accounts (business_id, code, name, kind) values ($W, '4411', 'Suppliers ' || $MARK, 'liability') returning id::text as id`);
    await one('bline1', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit) values ($W, $billEntry, 1, $expense, 'MAD', 50, 0) returning id::text as id`);
    await one('bline2', `insert into journal_lines (business_id, entry_id, line_no, account_id, currency, debit, credit, party_id) values ($W, $billEntry, 2, $payable, 'MAD', 0, 50, $party) returning id::text as id`);
    await one('billPosted', `update journal_entries set state = 'posted', posted_by = 'owner', document_ref = 'B-1', document_date = entry_date where id = $billEntry returning id::text as id`);
    await one('bill', `insert into spending_bills (business_id, entry_id, gross, currency, created_by) values ($W, $billEntry, 50, 'MAD', 'owner') returning id::text as id`);
    await one('enrollment', `insert into sequence_enrollments (business_id, sequence_id, identity, enrolled_by) values ($W, $sequenceLive, 'enrolled-' || $MARK || '@example.com', 'owner') returning id::text as id`);
    await one('run', `insert into follow_up_runs (business_id, client_id, conversation_id, source_quote_id, source_outbound_id, episode_key, channel, quoted_at, due_at, delay_days, wording) values ($W, $client, $conv, $quote, $outbound, gen_random_uuid(), 'whatsapp', now(), now() + interval '2 days', 2, 'Follow ' || $MARK) returning id::text as id`);
    await one('volume', `insert into negotiation_rules (business_id, priority, condition, action, is_active) values ($W, 100, '{"qtyGte": 50}', '{"kind": "discount_pct", "value": 5}', true) returning id::text as id`);
    await one('face', `insert into client_faces (client_id, business_id, state, bytes, content_type, version, kept_at) values ($client, $W, 'kept', decode('${png}', 'hex'), 'image/png', '0123456789ab', now()) returning client_id::text as id`);
    // Rule 172 — the staff person's seat photo, so GET /app/team/:id/photo has one of its own to serve.
    await one('personPhoto', `update people set photo_type = 'image/png', photo_bytes = decode('${png}', 'hex'), photo_at = now() where id = $person returning id::text as id`);
    // Two finished checks: keep decides one, revert the other (each is decided once).
    for (const k of ['caseCheck', 'caseCheck2']) {
      await one(k, `insert into case_checks (business_id, kind, change, summary, created_by, status) values ($W, 'knowledge', '{"kind":"knowledge","productId":null,"knowledgeKind":"faq","label":"Authz check","content":"Authz answer"}', 'Check ' || $MARK, 'owner', 'done') returning id::text as id`);
    }
    // Rows in the state a route acts on (R1): a fact and a calendar entry taken off (to put back), a send that may or
    // may not have left (to send again or leave), a "maybe yes" (to make an order of), a customer who asked not to hear
    // from the business (to lift) — the last two in a third conversation, so nothing else there is held by them.
    await one('knowledgeArchived', `insert into product_knowledge (business_id, product_id, kind, label, content, status) values ($W, $product, 'faq', 'Old', 'Old fact ' || $MARK, 'archived') returning id::text as id`);
    await one('calendarRemoved', `insert into calendar_entries (business_id, title, starts_at, removed_at, removed_by) values ($W, 'Removed ' || $MARK, now() + interval '2 days', now(), 'owner') returning id::text as id`);
    await one('uncertain', `insert into outbound_messages (business_id, conversation_id, seq, body, status) values ($W, $conv, 2, 'Unsure ' || $MARK, 'uncertain') returning id::text as id`);
    // A second, for "leave it" (send-again takes the first).
    await one('uncertain2', `insert into outbound_messages (business_id, conversation_id, seq, body, status) values ($W, $conv, 3, 'Unsure 2 ' || $MARK, 'uncertain') returning id::text as id`);
    await one('conv3', `select id::text as id from conversations where business_id = $W and id not in ($conv, $conv2) order by id limit 1`);
    // … its payload as the turn writes it (pipeline/turn.ts): what they said, and the offer they were last given.
    await one('maybe', `insert into conversation_signals (business_id, conversation_id, kind, payload) select $W, $conv3, 'maybe_confirmation', jsonb_build_object('kind', 'maybe_confirmation',
      'said', 'Maybe yes ' || $MARK, 'messageId', null, 'offer', jsonb_build_object('productName', p.name, 'productId', p.id, 'quantity', 10, 'unit', p.unit,
      'unitPrice', jsonb_build_object('amount', '2', 'currency', 'MAD'), 'total', jsonb_build_object('amount', '20', 'currency', 'MAD'), 'givenAt', now()))
      from products p where p.id = $product returning id::text as id`);
    await one('optOut', `insert into opt_outs (business_id, channel, identity, recorded_by) select $W, c.channel, cc.channel_user_id, 'owner' from conversations c
      join client_channels cc on cc.client_id = c.client_id and cc.channel = c.channel where c.id = $conv3 limit 1 returning id::text as id`);
    // A draft of its own, in a fourth conversation, for the approval card and its translation: the owner's own reply in
    // the first conversation sets aside every draft waiting there.
    await one('conv4', `select id::text as id from conversations where business_id = $W and id not in ($conv, $conv2, $conv3) order by id limit 1`);
    await one('draft4', `insert into drafts (business_id, conversation_id, capability, draft_text) values ($W, $conv4, 'greet', 'Hello ' || $MARK) returning id::text as id`);
    // A second waiting "yes", for "Hand to me" (confirm decides conv2's).
    await one('orderProposal2', `insert into order_proposals (business_id, conversation_id, client_id, product_id, quantity, unit, unit_price, total, currency)
      select $W, c.id, c.client_id, $product, 10, 'pcs', 2, 20, 'MAD' from conversations c where c.id = $conv4 returning id::text as id`);
    // Second drafts of an entry and a waiting cost, for "discard" and "skip" (post takes the first of each).
    await one('draftEntry2', `insert into journal_entries (business_id, journal_id, fiscal_year_id, entry_date, label, created_by) values ($W, $journal, $fy, '${walkDay('2026-04-20')}', 'Draft entry 2 ' || $MARK, 'owner') returning id::text as id`);
    await one('recurring2', `insert into recurring_costs (business_id, label, amount, currency, account_id, every, next_on, created_by, pay_from_account_id) values ($W, 'Water ' || $MARK, 50, 'MAD', $expense, 'month', '${walkDay('2026-05-01')}', 'owner', $bank) returning id::text as id`);
    await one('spendingProposal2', `insert into spending_proposals (business_id, recurring_id, due_on) values ($W, $recurring2, '${walkDay('2026-05-01')}') returning id::text as id`);
    // Customers read from a file, waiting for the owner: one to review, one to confirm, one to discard.
    for (const k of ['contactImport', 'contactImport2', 'contactImport3']) {
      await one(k, `insert into contact_imports (business_id, source, cells, has_header, mapping, created_by) values ($W, 'paste',
        '[["name","phone"],["Lead ${k}","+971500000123"]]'::jsonb, true, '{"name":0,"phone":1,"language":null,"notes":null}'::jsonb, 'owner') returning id::text as id`);
    }
    // A draft sequence for steps (the seeded one is approved during the walk; a sequence changes only as a draft).
    await one('sequence2', `insert into sequences (business_id, name, created_by) values ($W, 'Draft 2 ' || $MARK, 'owner') returning id::text as id`);
    // An order not yet in the books (the seeded one is the issued invoice's), for "draft its invoice".
    // The conversation's own customer, as the order writer takes it (the erase tool refuses an order that sits in another
    // customer's conversation, and found this seed doing so).
    await one('orderBook', `insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, status, total_value_usd, currency)
      select 'AZB-' || $MARK, $W, c.client_id, c.id, $product, 10, 'pcs', 'confirmed', 20, 'MAD' from conversations c where c.id = $conv4 returning id::text as id`);
    await one('importPhoto', `insert into catalog_import_photos (business_id, import_id, position, media_type, bytes, transcript) values ($W, $catalogImport, 1, 'image/png', decode('${png}', 'hex'), 'Bag ' || $MARK || ' 3.00') returning id::text as id`);
    // The photo Nomi serves for the product (0152), so B has one a broken "remove the photo" would delete — without it
    // that route had nothing of B's to take, and a remove under the body's workspace passed the walk (my break N5).
    await one('productPhoto', `insert into product_images (product_id, url, token, media_type, bytes)
      select $product, '/media/' || t, t, 'image/png', decode('${png}', 'hex') from (select md5($MARK || 'photo') || md5(random()::text) as t) s returning id::text as id`);
    // Fix round 3 (F4, F6). A bank line already matched (to set aside), a customer's deletion request still open (to
    // withdraw), a follow-up waiting for a person's yes (to confirm), the account a year's result is carried to. B has
    // each too: a route broken on any of them has something of B's to take.
    await one('stmtMatch', `insert into statement_matches (business_id, statement_line_id, journal_line_id, matched_by) values ($W, $stmtLine4, $jline_4, 'owner') returning id::text as id`);
    await one('clientGone', `insert into clients (business_id, display_name) values ($W, 'Gone ' || $MARK) returning id::text as id`);
    await one('deletionRequest', `insert into deletion_requests (business_id, scope, client_id, asked_by) values ($W, 'buyer', $clientGone, 'owner') returning id::text as id`);
    await one('enrollmentWaiting', `insert into sequence_enrollments (business_id, sequence_id, identity, enrolled_by, awaiting_confirmation_since) values ($W, $sequenceLive, 'waiting-' || $MARK || '@example.com', 'owner', now()) returning id::text as id`);
    // G1 (fix round 4): a customer of its own, with a conversation and a message, for "delete this customer's data now".
    await one('clientErase', `insert into clients (business_id, display_name) values ($W, 'Erase ' || $MARK) returning id::text as id`);
    await one('convErase', `insert into conversations (business_id, client_id, channel) values ($W, $clientErase, 'whatsapp') returning id::text as id`);
    await one('msgErase', `insert into messages (conversation_id, direction, text_content) values ($convErase, 'inbound', 'Delete me ' || $MARK) returning id::text as id`);
    // Item 4 (fix round 4): a customer's voice note, in a conversation of its own. Its media id carries the marker, and
    // the walk's audio fetcher answers with bytes that name the id: one of B's notes played to A shows B's marker.
    await one('clientVoice', `insert into clients (business_id, display_name) values ($W, 'Voice ' || $MARK) returning id::text as id`);
    await one('convVoice', `insert into conversations (business_id, client_id, channel) values ($W, $clientVoice, 'whatsapp') returning id::text as id`);
    await one('voiceMsg', `insert into messages (conversation_id, direction, input_type, provider_media_id, text_content) values ($convVoice, 'inbound', 'voice', 'voice-' || $MARK, 'Heard ' || $MARK) returning id::text as id`);
    await one('resultAccount', `insert into accounts (business_id, code, name, kind) values ($W, '1191', 'Result ' || $MARK, 'equity') returning id::text as id`);
    return v;
  };

  /**
   * The advisor's kept history (R2): the workspace's switch on, its owner's and a teammate's yes, a conversation each —
   * through the port production composes, so every history route has an id of the workspace's own to reach, and B has
   * conversations a broken bound would let A delete.
   */
  const seedAdvisor = async (memory: import('../../src/advisor/memory.js').AdvisorMemory, v: Record<string, string>, mark: string) => {
    const turn = { question: `How many customers? ${mark}`, entry: 'B1', params: { period: null, customer: null, product: null, reference: null },
      kind: 'fact' as const, text: `Answer ${mark}`, lines: [`Line ${mark}`], based: [], phrased: false, door: null, subjects: [], provider: null, model: null };
    try {
      if (await memory.workspace(v['W']!, v['owner']!, true) !== 'ok') failures.push(`advisor ${v['W']}: workspace refused`);
      for (const [who, key] of [['owner', 'advisorThread'], ['person', 'advisorThreadStaff']] as const) {
        if (await memory.consent(v['W']!, v[who]!, 'granted', 'en') !== 'ok') failures.push(`advisor ${v['W']} ${who}: consent refused`);
        const id = await memory.keep(v['W']!, v[who]!, null, turn, new Date());
        if (id) v[key] = id; else failures.push(`advisor ${v['W']} ${who}: nothing kept`);
      }
    } catch (e) { failures.push(`advisor ${v['W']}: ${(e as Error).message}`); }
  };

  /** One row of every table W has rows in (and W's messages), up to `per` a table. */
  const idsOf = async (w: string, per: number) => {
    const out: { table: string; id: string }[] = [];
    for (const s of scopes) {
      const hasId = (await admin.query(`select 1 from pg_attribute where attrelid = $1::regclass and attname = 'id' and atttypid = 'uuid'::regtype and not attisdropped`, [s.table])).rowCount;
      if (!hasId) continue;
      for (const r of (await admin.query(`select id::text as id from ${s.table} x where ${s.where} order by id limit ${per}`, [w])).rows) out.push({ table: s.table, id: r.id as string });
    }
    return out;
  };

  const look = (where: string, res: { body: string; headers: Record<string, unknown>; statusCode: number }) => {
    calls++; passCalls[pass] = (passCalls[pass] ?? 0) + 1;
    if (calls % 10000 === 0 && process.env['AUTHZ_WALK_REPORT']) console.log('Authorization walk', pass, calls, 'requests');
    statuses.set(res.statusCode, (statuses.get(res.statusCode) ?? 0) + 1);
    if (res.statusCode >= 500) errors.push(`${pass}: ${where} → ${res.statusCode}`);
    // Nothing of B shown, in words OR in bytes (F2). The marker is looked for in the raw answer (a page, JSON, a CSV,
    // a picture kept as sent), in every entry of a zip or workbook once opened, and in a PDF's streams; an answer that
    // is not words is also compared with every file B keeps. What is left — bytes with no marker that are not B's
    // files — must be A's own (kept by A, or sent by this walk): judged at the end, `binaries`.
    const raw = (res as { rawPayload?: Buffer }).rawPayload ?? Buffer.from(res.body);
    if (raw.includes(MARK) || String(res.headers['location'] ?? '').includes(MARK)) { shown.push(`${pass}: ${where}`); return; }
    const type = String(res.headers['content-type'] ?? '');
    if (res.statusCode !== 200 || raw.length === 0 || /html|json|text\/|javascript|xml|csv/i.test(type)) return;
    const hash = sha(raw);
    if (bBlobs.has(hash)) { shown.push(`${pass}: ${where} (B's file, by its bytes)`); return; }
    const inside = raw.subarray(0, 2).toString() === 'PK' ? unzipped(raw) : raw.subarray(0, 5).toString() === '%PDF-' ? pdfStreams(raw) : undefined;
    if (inside === null) { unreadable.push(`${pass}: ${where} (${type})`); return; }
    if (inside) { if (inside.some((b) => b.includes(MARK))) shown.push(`${pass}: ${where} (inside the file)`); return; }
    binaries.push({ where: `${pass}: ${where}`, hash, type });
  };
  const signIn = async (s: WS) => {
    const login = await s.app.inject({ method: 'POST', url: '/login', payload: `code=${CODE}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    const sessionOf = (r: { headers: Record<string, unknown> }) => ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session=')) ?? '';
    s.cookie = sessionOf(login);
    // The teammate's own session (F6), by the teammate's own code: a route that acts for "this person" needs one.
    if (s.personCode) s.personCookie = sessionOf(await s.app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(s.personCode)}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } }));
  };
  /** One call, judged; a walk that signed itself out (a password changed, a session ended) signs in again and calls once more. */
  type Body = { kind: 'form'; data: string } | { kind: 'json'; data: string } | { kind: 'multipart'; data: Buffer; type: string } | null;
  /**
   * Fix round 4 (G3) — the moment before a pass's late calls, the ones that take A's rows away (history switched off,
   * forget, purge, erase, close, withdraw): what A holds of B's is judged THEN as well. The end's check alone could not
   * see a row such a call deleted — every pass ends by switching the advisor's history off, which deletes every thread
   * the pass's own calls kept, so B's id kept in one was gone before it was read.
   */
  const DELETES = /\/advisor-history\/(workspace|me)$|\/(forget|purge|erase|close|withdraw)(\/|$)/;
  let lastDeleting = true; let checkpoints = 0; const heldMid: string[] = [];
  const checkpoint = async (method: string, url: string) => {
    // AUTHZ_WALK_NO_CHECKPOINT=1: no mid-walk judgement, to show what the END's check catches on its own (H2). Never on
    // by default, and a walk run with it cannot pass: it counts no checkpoint, and the walk demands them.
    if (process.env['AUTHZ_WALK_NO_CHECKPOINT']) return;
    const path = url.split('?')[0]!;
    const deleting = DELETES.test(path);
    if (deleting && !lastDeleting && theirs.size > 0) {
      checkpoints++;
      for (const [t, h] of await heldBy(admin, scopes, A, theirs, sealedNow())) {
        const line = `${pass}, before ${method} ${path}: ${t}: ${h.n} row(s) ${JSON.stringify(h.shapes)}`;
        if (h.n > (heldBefore.get(t)?.n ?? 0) && !heldMid.includes(line)) heldMid.push(line);
      }
    }
    lastDeleting = deleting;
  };
  const callAs = async (s: WS, method: string, url: string, body: Body, where: string) => {
    if (s === ws.A && pass !== 'reach') await checkpoint(method, url);
    const go = () => s.app.inject({ method: method as 'POST', url, headers: { cookie: AS_PERSON.test(url) && s.personCookie ? s.personCookie : s.cookie,
      ...(body ? { 'content-type': body.kind === 'form' ? 'application/x-www-form-urlencoded' : body.kind === 'json' ? 'application/json' : body.type } : {}) },
      ...(body ? { payload: body.data } : {}) });
    const t0 = Date.now();
    let res = await go();
    if (res.statusCode >= 300 && res.statusCode < 400 && String(res.headers['location'] ?? '').startsWith('/login')) { relogins++; await signIn(s); res = await go(); }
    look(where, res);
    passMs[pass] = (passMs[pass] ?? 0) + Date.now() - t0;
    // What was sent to a route that answered 5xx (for the report: AUTHZ_WALK_REPORT).
    if (res.statusCode >= 500 && sent5xx.length < 20) sent5xx.push(`${where}: ${method} ${url.slice(0, 300)} ${body && body.kind !== 'multipart' ? body.data.slice(0, 600) : ''}`);
    return res;
  };
  const call = (method: string, url: string, body: Body, where: string) => callAs(ws.A, method, url, body, where);
  const urlencoded = (o: Record<string, string>) => new URLSearchParams(o).toString();

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL }); await admin.connect();
    await ensureQueueSchema();
    for (const ns of [NS_A, NS_B, NS_C]) await admin.query(demoSeedSql(ns));
    scopes = await readScopes();
    stateSql = `select md5(array_to_string(array[${scopes.map((s) => `(select md5(coalesce(string_agg(${judgedRow(s.table)}, '|' order by ${judgedRow(s.table)}), '')) from ${s.table} x where ${s.where})`).join(', ')}], ',')) as h`;
    const seededA = await seedWorkspace(NS_A, A, A_MARK);
    const seededB = await seedWorkspace(NS_B, B, MARK);
    const seededC = await seedWorkspace(NS_C, C, C_MARK);
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { advisorMemory } = await import('../../src/advisor/memory.js');
    const { advisorKeysFrom } = await import('../../src/advisor/seal.js');
    const { documentStoresFrom } = await import('../../src/db/documents.js');
    const { deriveKey } = await import('../../src/security/credentials.js');
    // Where papers are kept, as production composes it (DOCUMENT_STORES unset: in the database), so the papers' routes
    // have papers to reach (R1).
    const documents = documentStoresFrom({}, deriveKey('d'.repeat(64)));
    const { documentKeyFrom } = await import('../../src/security/documentSeal.js');
    // The keys this composition seals with, kept to open what it judges (H1). No credential key is composed: a value
    // sealed with one could not be opened, and counts as held.
    sealKeys = { advisor: advisorKeysFrom({ ADVISOR_KEY: 'ac'.repeat(32) }), credential: null, documents: [documentKeyFrom(deriveKey('d'.repeat(64)))] };
    db = createDb(DATABASE_URL!);
    // The advisor's history, as production composes it (main.ts): a port onto our own database, not a provider (R2).
    memory = advisorMemory(db, sealKeys.advisor);
    for (const [v, mark] of [[seededA, A_MARK], [seededB, MARK], [seededC, C_MARK]] as const) await seedAdvisor(memory, v, mark);
    // The second invoice issued by the app's own writer, then a credit note against it.
    const { issueInvoice } = await import('../../src/db/booksInvoices.js');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    for (const v of [seededA, seededB, seededC]) {
      const bid = parseBusinessId(v['W']!); if (!bid.ok || !v['invoiceIssued']) { failures.push(`issue ${v['W']}: nothing to issue`); continue; }
      const r = await withTenantTx(db, bid.value, (tx) => issueInvoice(tx, v['W']!, v['invoiceIssued']!, 'owner'));
      if (r.kind !== 'issued') { failures.push(`issue ${v['W']}: ${JSON.stringify(r)}`); continue; }
      const cn = await admin.query(`insert into credit_notes (business_id, invoice_id, issue_date, currency, reason, created_by) values ($1, $2, '${walkDay('2026-04-21')}', 'MAD', $3, 'owner') returning id::text as id`,
        [v['W'], v['invoiceIssued'], `Credit ${v['MARK']}`]);
      v['creditNote'] = cn.rows[0].id as string;
      await admin.query(`insert into credit_note_lines (business_id, credit_note_id, line_no, invoice_line_no, quantity, net) values ($1, $2, 1, 1, 1, 100)`, [v['W'], v['creditNote']]);
      // A second draft credit note, for "discard" (issue takes the first).
      v['creditNote2'] = (await admin.query(`insert into credit_notes (business_id, invoice_id, issue_date, currency, reason, created_by) values ($1, $2, '${walkDay('2026-04-21')}', 'MAD', $3, 'owner') returning id::text as id`,
        [v['W'], v['invoiceIssued'], `Credit 2 ${v['MARK']}`])).rows[0].id as string;
    }
    /**
     * G3 (fix round 4) — THE ADVISOR'S MODEL, SCRIPTED: a local stand-in, never a provider (the walk's LLM_BASE_URL points
     * nowhere, and the network guard refuses any connection). It names the conversation's summary where that is offered,
     * else the first entry it is offered, and words an answer from the facts it is given alone — so the Copilot answers and
     * keeps its thread, the help panel answers, and both meter the question: writes the walk judges. A hole that handed
     * it B's rows would put B's marker in the answer.
     */
    const usage = { inputTokens: 0, outputTokens: 0 };
    const advisorModel: import('../../src/llm/ports.js').AdvisorModel = {
      recognise: async ({ entries }) => {
        const pick = entries.find((e) => e.id === 'summarise_chat') ?? entries[0];
        return { pick: pick ? { id: pick.id, period: null, customer: null, product: null, reference: null } : null, usage };
      },
      phrase: async ({ facts }) => ({ text: facts.join(' ') || null, usage }),
    };
    /**
     * Item 4 (fix round 4) — three more ports, each local: the channel's AUDIO FETCHER (its bytes name the media id the row
     * holds, so B's note played to A carries B's marker; A's and C's are A's own bytes), the ANSWER KICKER (records
     * nothing: the worker is not composed; the route's own reads and writes are what is walked), and "SUGGEST A REPLY"
     * (a scripted suggestion for any conversation: production's turn refuses another workspace's conversation itself,
     * so here the route's own write, the words kept in the box, is what has to hold).
     */
    const audioBytes = (media: string) => Buffer.from(`audio ${media}`);
    for (const m of [A_MARK, C_MARK]) ownBlobs.add(sha(audioBytes(`voice-${m}`)));
    bBlobs.add(sha(audioBytes(`voice-${MARK}`)));
    const audio = async (media: string) => ({ ok: true as const, mediaType: 'audio/ogg', base64: audioBytes(media).toString('base64') });
    const kickAnswer = async () => {};
    const suggestReply = async () => ({ ok: true as const, text: 'Suggested authz' });
    const make = async (name: 'A' | 'B' | 'C', w: string, ns: string, seeded: Record<string, string>, record: boolean): Promise<WS> => {
      // AUTHZ_WALK_LOG=1: the routes' own error log, to read why one answered 5xx (never on by default).
      const app = Fastify({ logger: process.env['AUTHZ_WALK_LOG'] ? { level: 'error' } : false });
      if (record) app.addHook('onRoute', (r) => { for (const m of ([] as string[]).concat(r.method as string | string[])) routes.push({ method: m, url: r.url, source: String(r.handler) }); });
      registerWebApp(app, {
        db, businessId: w, accessCode: CODE, sessionSecret: SECRET, factsTtlMs: 0,
        employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
        kickOutbound: async () => {}, kickDrive: async () => {},
        // The Copilot's read-only port, so its summary reads (it answered 503 without one, and a 5xx now fails the walk);
        // the domain check's lookup, which production always passes (no network here: every record reads as absent);
        // and the advisor's history (R2), which production composes, so its routes reach their ids.
        advisorDb: db, resolveDns: async () => ({ spf: [], dkim: [], dmarc: [] }), advisorMemory: memory, documents, advisorModel,
        audio, kickAnswer, suggestReply,
      } as unknown as Parameters<typeof registerWebApp>[1]);
      await app.ready();
      const personCode = `P${name}${RUN.slice(0, 2).toUpperCase().replace(/[^A-Z2-9]/g, 'Q')}-${RUN.slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'Q')}`;
      const { hashCode } = await import('../../src/api/web/people.js');
      await admin.query(`update people set code_hash = $2 where id = $1`, [seeded['person'], hashCode(SECRET, personCode)]);
      const s: WS = { name, w, conv: `${ns}-0000-4000-8000-000000000301`, seeded, tableOf: new Map(), app, cookie: '', personCookie: '', personCode };
      await signIn(s);
      expect(s.cookie).not.toBe('');
      expect(s.personCookie, `${name}'s teammate signed in`).not.toBe('');
      // A paper of the workspace's own, through the route that keeps one (the store seals it: no SQL could).
      const paperBytes = Buffer.concat([PNG, Buffer.from(`paper ${seeded['MARK']}`)]);
      if (name === 'B') bBlobs.add(sha(paperBytes)); else ownBlobs.add(sha(paperBytes));
      const m = multipart({}, { field: 'file', name: 'paper.png', type: 'image/png', bytes: paperBytes });
      const up = await app.inject({ method: 'POST', url: '/app/books/papers', headers: { cookie: s.cookie, 'content-type': m.type }, payload: m.payload });
      const paper = /\/app\/books\/spending\/([0-9a-f-]{36})/.exec(String(up.headers['location'] ?? ''))?.[1];
      if (paper) seeded['paper'] = paper; else failures.push(`seed ${name} paper: ${up.statusCode} ${String(up.headers['location'] ?? '')}`);
      for (const r of await idsOf(w, 1000)) s.tableOf.set(r.id, r.table);
      s.tableOf.set(w, 'businesses');
      return s;
    };
    ws.A = await make('A', A, NS_A, seededA, true);
    ws.C = await make('C', C, NS_C, seededC, false);
    // B's app, only to keep B a paper the way A and C have one: the walk never calls a route as B.
    ws.B = await make('B', B, NS_B, seededB, false);
    ids = await idsOf(B, 2);
    for (const r of await idsOf(B, 6)) bByTable.set(r.table, [...new Set([...(bByTable.get(r.table) ?? []), r.id])]);
    // The seeded rows of B by table, whatever their order: the expense account, the posted bank line …
    for (const r of (await idsOf(B, 1000))) if (Object.values(seededB).includes(r.id)) bByTable.set(r.table, [...new Set([...(bByTable.get(r.table) ?? []), r.id])]);
    // B's workspace id is an id (R3): `businesses` has no business_id, so the scopes never offered it.
    ids.push({ table: 'businesses', id: B });
    bByTable.set('businesses', [B]);
    theirs = new Set([...ids.map((i) => i.id), ...[...bByTable.values()].flat()].map((x) => x.toLowerCase()));
    idFields = [...new Set([...LISTED_ID_FIELDS, ...spelledIdFields()])];
    before = await snapshot(B);
    // F2 — every file each workspace keeps, by the hash of its bytes (every bytea column of every table of a workspace).
    const byteCols = (await admin.query(`select c.relname as t, a.attname as col from pg_class c join pg_attribute a on a.attrelid = c.oid and a.atttypid = 'bytea'::regtype and not a.attisdropped
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') order by 1, 2`)).rows as { t: string; col: string }[];
    const parts = byteCols.flatMap((b) => scopes.filter((sc) => sc.table === b.t).map((sc) => `select encode(sha256(x.${b.col}), 'hex') as h from ${sc.table} x where (${sc.where}) and x.${b.col} is not null`));
    blobSql = parts.join(' union ');
    bBlobs = new Set([...bBlobs, ...await blobsOf(B)]);
    for (const h of [...await blobsOf(A), ...await blobsOf(C)]) ownBlobs.add(h);
    // After B's files are known by their bytes: a sealed paper of A's is opened and compared with them (H1).
    heldBefore = await heldBy(admin, scopes, A, theirs, sealedNow());
    for (const w of [A, B, C]) sealedShapedBefore = [...new Set([...sealedShapedBefore, ...await sealedShapedIn(admin, scopes, w)])];
  }, 600_000);
  afterAll(async () => {
    await ws.A?.app.close(); await ws.B?.app.close(); await ws.C?.app.close(); await db?.destroy();
    // Orders keep their workspace (no cascade): where the purge is refused, the workspaces stay — the isolated run's
    // database is removed with them, and nothing here reads another run's rows.
    await purgeBusinesses(admin, [A, B, C], 'authz-walk-test').catch(async () => { await admin.query('rollback'); });
    await admin?.end();
  });

  it('A, B and C were seeded with rows in the tables the routes take ids of', () => {
    expect(failures, failures.join('\n')).toEqual([]);
    const tables = new Set(ids.map((i) => i.table));
    for (const t of ['conversations', 'clients', 'products', 'drafts', 'quotes', 'orders', 'labels', 'journal_lines', 'journal_entries', 'statement_lines',
      'invoices', 'spending_categories', 'people', 'assistants', 'sequences', 'product_knowledge', 'calendar_entries', 'messages', 'advisor_threads', 'businesses']) {
      expect(tables.has(t), t).toBe(true);
    }
    expect(heldBefore.size, `A's rows hold B's ids before the walk:\n${[...heldBefore].map(([t, h]) => `${t}: ${h.n}`).join('\n')}`).toBe(0);
  });

  it('H1 — every sealed column is one the walk opens: by its name, by the tools\' own lists, and by what the rows hold', async () => {
    const listed = new Set(SEALED_COLUMNS.map((c) => `${c.table}.${c.column}`));
    // By name: every `*_ciphertext` column and every sealed bytea of this checkout's schema.
    const named = await sealedColumnsIn(admin);
    expect(named.length).toBeGreaterThanOrEqual(16);
    expect(named.filter((c) => !listed.has(c)), 'a sealed column the walk does not open (add it to SEALED_COLUMNS with its key)').toEqual([]);
    // By the lists the operator tools keep (tools/lib/sealed.mjs): what rekey re-seals, and the advisor's history.
    const tools = [...(sealedTool.SEALED as { table: string; column: string }[]), ...(sealedTool.APP_SEALED as { table: string; column: string }[])].map((c) => `${c.table}.${c.column}`);
    expect(tools.filter((c) => !listed.has(c)), 'sealed per tools/lib/sealed.mjs, not opened by the walk').toEqual([]);
    // Nothing listed that is not there (a renamed column would be skipped in silence).
    expect([...listed].filter((c) => !named.includes(c)), 'listed in SEALED_COLUMNS, not a sealed column of this schema').toEqual([]);
    // By what the rows hold: a value in one of the three sealed formats, in any column of A, B or C, is in a listed column.
    expect(sealedShapedBefore.filter((c) => !listed.has(c)), 'a sealed-looking value in a column the walk does not open').toEqual([]);
    // … and the walk really opened A's own: a kept advisor turn and its thread's title, and a paper (none left unopened:
    // the test above fails on `[sealed, not opened]`).
    for (const c of ['advisor_threads.title_ciphertext', 'advisor_turns.question_ciphertext', 'advisor_turns.params_ciphertext',
      'advisor_turns.answer_ciphertext', 'advisor_turns.facts_ciphertext', 'document_blobs.sealed']) {
      expect(sealedSeen.get(c) ?? 0, `${c}: values of A's opened before the walk`).toBeGreaterThan(0);
      expect(sealedShapedBefore, `${c} holds sealed values`).toContain(c);
    }
  });

  it('every route, B\'s ids alone and among A\'s own, as a form, JSON, multipart and A\'s real forms: B untouched, A holds nothing of B\'s, nothing points across, nothing of B shown, no 5xx; and every route reached', async () => {
    const skip = /^\/(logout|login|signup|verify|hooks|webhooks|u$|p\/|pi\/|inv\/|media\/|chat\/|catalogue-media\/|assets|favicon|sw\.js|manifest)/;
    // The site's pages at the root (`/inbox` …) exist only on a site host; this walk calls the app host, where they are
    // no page. They read nothing of any workspace; tests/integration/site.test.ts walks them on both hosts. Their
    // previews (`/site/inbox` …) are left out too: twenty more pages at the head of the crawl's queue spent the budget
    // that reached Saved replies' "Add" form (`/app/inbox/replies?new=1`, a link only), and POST /app/replies went unreached.
    const siteOnly = new Set(SITE_SLUGS.flatMap((s) => [`/${s}`, `/site/${s}`]));
    const walk = routes.filter((r) => !skip.test(r.url) && !siteOnly.has(r.url) && !r.url.includes('*') && r.method !== 'HEAD' && r.method !== 'OPTIONS');
    const allB = ids.map((i) => i.id);
    const bOf = (tables: readonly string[] | undefined): string[] => tables ? [...new Set(tables.flatMap((t) => bByTable.get(t) ?? []))] : allB;
    const ownOf = (s: WS, field: string, copy = 0): string | undefined => {
      const all = FIELD_OWN[field] ?? FIELD_OWN[baseOf(field)]; const k = typeof all === 'string' || all === undefined ? all : all[copy % all.length];
      return k === 'conv' ? s.conv : k ? s.seeded[k] : undefined;
    };
    /** A path parameter of the workspace's own: by the route, by its name, else by the table its segment names (`/categories/:id` → spending_categories). */
    const ownParam = (s: WS, url: string, name: string): string | undefined => {
      const byRoute = ROUTE_OWN[url]?.[name];
      if (byRoute) {
        if (byRoute.startsWith('=')) return byRoute.slice(1);
        const [key, suffix] = byRoute.split('+') as [string, string | undefined];
        return s.seeded[key] ? `${s.seeded[key]}${suffix ?? ''}` : undefined;
      }
      const byName = ownOf(s, name); if (byName) return byName;
      const seg = url.split('/:' + name)[0]!.split('/').pop() ?? '';
      const stem = seg.replace(/ies$/, '').replace(/s$/, '').replace(/-/g, '_');
      if (stem.length < 3) return undefined;
      const tables = [...new Set(s.tableOf.values())].filter((t) => t.includes(stem)).sort((x, y) => x.length - y.length);
      // The seeded row first, in the order it was seeded (the same every run), else any row of the table.
      for (const t of tables) for (const id of Object.values(s.seeded)) if (s.tableOf.get(id) === t) return id;
      for (const t of tables) for (const [id, tt] of s.tableOf) if (tt === t) return id;
      return undefined;
    };
    const fillAll = (url: string, id: string, keepConversation = false, own = A_CONV) => {
      let first = true;
      return url.replace(/:(\w+)/g, (_m, name: string) => { const was = first; first = false; return keepConversation && was && /conversation/i.test(name) ? own : id; });
    };
    /**
     * H2 (the follow-up) — "delete this customer's data now" on A's OWN conversation, with B's ids in the body, is a real
     * erasure. Sent on A's main conversation it erased A's main customer once per id (200 a walk): the end's check then
     * read an emptied customer, and the JSON and multipart passes walked an empty conversation. So each such call takes a
     * THROWAWAY customer of A's, made for that call — a conversation and a message, as the seeded one — and A's main
     * customer is never erased by the walk.
     */
    const ERASES = /\/deletion\/erase$/;
    let throwaways = 0;
    const throwaway = async (): Promise<string> => {
      throwaways++;
      const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [A, `Throwaway ${throwaways} ${A_MARK}`])).rows[0].id as string;
      const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'whatsapp') returning id::text as id`, [A, client])).rows[0].id as string;
      await admin.query(`insert into messages (conversation_id, direction, text_content) values ($1, 'inbound', $2)`, [conv, `Delete me ${throwaways} ${A_MARK}`]);
      return conv;
    };
    const read = (src: string, f: string) => new RegExp(`['"\`]${f}['"\`]|\\b${f}\\??:|\\.${f}\\b`).test(src);
    /** B's ids everywhere: every id field holds `id`, and a field that names a workspace holds B's own (R3). */
    const wordsOf = (url: string, s: WS | null) => Object.fromEntries(Object.entries(ROUTE_WORDS[url] ?? {})
      .flatMap(([k, v]) => !v.startsWith('@') ? [[k, v]] : s?.seeded[v.slice(1)] ? [[k, s.seeded[v.slice(1)]!]] : []));
    const formOf = (id: string, url = ''): Record<string, string> => { const o: Record<string, string> = { ...WORDS }; for (const f of idFields) o[f] = BUSINESS_FIELDS.has(f) ? B : id; return { ...o, ...wordsOf(url, null) }; };
    const ownBody = (s: WS, copy: number, url = '') => { const o: Record<string, string> = { ...WORDS }; for (const f of idFields) { const x = ownOf(s, f, copy); if (x) o[f] = x; } return { ...o, ...wordsOf(url, s) }; };
    /** A drawn form's empty boxes filled as a person would type them (R1): a form refused for an empty box proves nothing. */
    // An id's box drawn empty stays empty ("none chosen"; `label` is words as often as an id, and is typed): a person
    // cannot type into a hidden box, and words in one are
    // not an id (the prices form's empty `productId` answered 500 to 'authz': reported, not this walk's to judge).
    // Rule 104 — the posting accounts are search boxes that choose an account by its number and name (they were lists):
    // an id's box too. Drawn empty (`fxLoss`), it is "none chosen"; words typed in it match no account and are refused.
    const PICKS = new Set(['receivable', 'sales', 'fxLoss', 'fxGain']);
    const typed = (fields: [string, string][]): [string, string][] => fields.map(([n, v]) => [n, v !== '' ? v : n in WORDS ? WORDS[n]! : n !== 'label' && (idFields.includes(n) || /(Id|_id)$/.test(n) || PICKS.has(n)) ? '' : 'authz']);
    const routeOf = (method: string, action: string) => {
      const path = action.split('?')[0]!;
      return walk.filter((r) => r.method === method && new RegExp(`^${r.url.replace(/:\w+/g, '[^/]+')}$`).test(path))
        .sort((x, y) => (x.url.match(/:/g)?.length ?? 0) - (y.url.match(/:/g)?.length ?? 0))[0];
    };

    /** A route whose handler reads a file, and the file it is sent: a picture where it takes one, else a small table. */
    const readsFile = (r: { method: string; source: string }) => r.method !== 'GET' && /req\.(file|parts)\(|isMultipart\(/.test(r.source);
    let fileN = 0;
    const fileFor = (r: { url: string; source: string }) => {
      const image = /photo|image|media|paper|logo/i.test(r.url + r.source.slice(0, 400));
      const field = /\/photo$/.test(r.url) ? 'photo' : ['photo', 'media', 'file'].find((f) => r.source.includes(`'${f}'`)) ?? 'file';
      // Each image its own bytes (a store that keeps one copy of a paper refuses the same bytes twice).
      fileN++;
      const bytes = image ? Buffer.concat([PNG, Buffer.from(`authz-${fileN}`)]) : CSV;
      ownBlobs.add(sha(bytes));
      return image ? { field, name: 'a.png', type: 'image/png', bytes } : { field, name: 'a.csv', type: 'text/csv', bytes };
    };
    /** The workspace's pages crawled, and every POST form on them by shape (up to six drawn copies of each). */
    const crawl = async (s: WS, judge = true) => {
      const pages = new Set<string>(); const queue: string[] = [];
      const ownQuery = urlencoded(Object.fromEntries(Object.keys(FIELD_OWN).map((f) => [f, ownOf(s, f) ?? '']).filter(([, v]) => v)));
      for (const r of walk.filter((x) => x.method === 'GET')) {
        if (!r.url.includes(':')) { queue.push(r.url, `${r.url}?${ownQuery}`); continue; }
        const filled = r.url.replace(/:(\w+)/g, (_m, name: string) => ownParam(s, r.url, name) ?? '');
        if (!/\/\//.test(filled) && !filled.endsWith('/')) queue.push(filled);
      }
      const forms: Form[] = [];
      const copies = new Map<string, Form[]>();
      while (queue.length && pages.size < 1500) {
        const url = queue.shift()!;
        if (pages.has(url) || /\.(csv|xlsx|zip|pdf|json)(\?|$)/.test(url)) continue;
        pages.add(url);
        const res = judge ? await callAs(s, 'GET', url, null, `GET ${url}`) : await s.app.inject({ method: 'GET', url, headers: { cookie: s.cookie } });
        if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('html')) continue;
        for (const f of formsIn(res.body)) {
          if (!f.action.startsWith('/app') && !f.action.startsWith('/login/') ) continue;
          const key = `${f.action.replace(UUID_IN, ':u')} ${f.fields.map(([n]) => n).sort().join(',')}`;
          const got = copies.get(key) ?? [];
          if (got.length < 6) { if (got.length === 0) forms.push(f); copies.set(key, [...got, f]); }
        }
        // The navigation block (2026-11-25): the section sidebar and its chooser list only addresses the walk queued at
        // the start (each a route with no id of its own), and the same twenty of them on every page filled the queue's
        // budget before a conversation's own page was reached. They are read from the page's own body, not its menus.
        const own = res.body.replace(/<aside class="sect"[\s\S]*?<\/aside>/, '').replace(/<nav class="area-nav"[\s\S]*?<\/nav>/, '');
        for (const h of own.matchAll(/href="(\/app[^"#]*)/g)) {
          const u = unescape(h[1]!);
          if (!pages.has(u) && !queue.includes(u) && !/logout/.test(u) && pages.size + queue.length < 3000) queue.push(u);
        }
      }
      return { pages, forms, copies };
    };

    // ── 0. REACH (R1): C, A's twin, calls every route with its OWN ids — its drawn forms as drawn, else the walk's own
    //    body — and the outcome says whether the route got past its words. A route that refuses its own workspace's
    //    call (a notice of refusal, a 4xx, a redirect that wrote nothing) proves nothing when B's id is swapped in. ──
    // B's own pages, read as B before anything is judged (F1): the forms B's owner would send, with B's ids together
    // in them. Reading a page may stamp a row (a conversation opened), so B is photographed after it.
    const drawnB = await crawl(ws.B, false);
    before = await snapshot(B);
    bBlobs = new Set([...bBlobs, ...await blobsOf(B)]);
    pass = 'reach';
    // The gate's stamp, and only it, is left out of the judging hash: moving C's last_seen_at leaves C's state as it
    // was; moving any other column of the same rows does not. Tried in a transaction that is rolled back, here, where
    // C has its people.
    await admin.query('begin');
    try {
      expect((await admin.query(`select count(*)::int as n from people where business_id = $1`, [C])).rows[0].n).toBeGreaterThan(0);
      const st0 = await stateOf(C);
      await admin.query(`update people set last_seen_at = coalesce(last_seen_at, now()) + interval '1 hour' where business_id = $1`, [C]);
      expect(await stateOf(C), 'the gate\'s last_seen_at stamp moves the judging hash').toBe(st0);
      await admin.query(`update people set name = name || '.' where business_id = $1`, [C]);
      expect(await stateOf(C), 'a change to people other than the stamp no longer moves the judging hash').not.toBe(st0);
    } finally {
      await admin.query('rollback');
    }
    const outcome = (method: string, res: { statusCode: number; headers: Record<string, unknown> }, changed: boolean): string => {
      if (res.statusCode >= 500) return `${res.statusCode}`;
      const notice = flashKeys(res);
      const refusal = notice.find((k) => FLASH_REFUSALS.has(k));
      // A notice in a refusal's tone over a change it made (a reply approved that the channel will not carry yet) is
      // still the handler acting on the ids it was given.
      if (changed) return 'reached';
      if (refusal) return `refused: ${refusal}${flashReason(res)}`;
      if (res.statusCode >= 400) return `${res.statusCode}`;
      if (changed || notice.length) return 'reached';
      if (res.statusCode < 300) return method === 'GET' ? 'reached' : `${res.statusCode}, nothing written`;
      const to = String(res.headers['location'] ?? '').split(/[?#]/)[0]!;
      // A page that only sends the browser on (an old address, a moved page) is reached when the page it sends to is.
      if (method === 'GET' && to.startsWith('/app')) return `alias of ${to}`;
      return `redirect to ${to.replace(UUID_IN, ':id')}, no notice, nothing written`;
    };
    const tried = async (r: { method: string; url: string }, method: string, url: string, body: Body, where: string) => {
      const was = method === 'GET' ? '' : await stateOf(C);
      const res = await callAs(ws.C, method, url, body, where);
      const got = outcome(method, res, method !== 'GET' && (await stateOf(C)) !== was);
      const key = `${r.method} ${r.url}`;
      // AUTHZ_TRACE=<part of a route>: each attempt at it, to read why it is not reached (never on by default).
      if (process.env['AUTHZ_TRACE'] && key.includes(process.env['AUTHZ_TRACE'])) console.log(`[trace] ${where} ${url} → ${got}`);
      if (reach.get(key) !== 'reached') reach.set(key, got);
    };
    // Every attempt first gathered, then made with what undoes or ends things LAST: C's own call to archive a person,
    // discard a draft or end a sequence must not take away the row a later route needs (a route refused because an
    // earlier call archived its row proves nothing). Then what puts back what was taken away; last, what takes a whole
    // history or the workspace's standing.
    const ENDS = /\/(archive|remove|delete|discard|stop|disconnect|off|skip|revert|leave|dismiss|retire|end|unmatch|reject|cancel|lock|reopen|again|stale|drop)(\/|$)/;
    // A waiting cost's "skip" runs on its own row before any "post" (a drawn post form may take either row).
    // Rule 104 — the workspace's history switch is drawn on Data and privacy now, a page crawled before a person's own
    // history: switched off first, it deletes everyone's and leaves the person's own switch nothing to do. So: after it.
    // Jury fix I5 (rule 144): Books on or off is asked last of all — C's own switch form turns Books off, and every
    // Books route answers 404 after it.
    const lateness = (url: string) => /^\/app\/settings\/books\/switch$/.test(url) ? 7 : /\/advisor-history\/workspace$/.test(url) ? 6 : /\/advisor-history\/me$/.test(url) ? 5 : /\/alerts\/phone\/:id\/remove$/.test(url) ? 2.5 : /\/products\/import\/:importId\/confirm$/.test(url) ? 2.6 : /\/proposals\/:id\/skip$/.test(url) ? 0.4 : /\/(forget|purge|erase|close|withdraw)(\/|$)/.test(url) ? 5 : /\/restore(\/|$)/.test(url) ? 4
      : ENDS.test(url) ? 3 : /\/resume(\/|$)/.test(url) ? 2 : /\/(takeover|handto|step-in)(\/|$)/.test(url) ? 1
      // A draft is changed before it is issued or posted (after, it never changes).
      : /\/(issue|post)(\/|$)/.test(url) ? 0.5
      // The pending draft's own routes before anything that may decide or set it aside (an opt-out, a reply).
      : /\/translate$/.test(url) ? -0.6 : /\/act$|^\/app\/sequences\/:id\/steps$|^\/app\/customers\/import\/:id\/select$/.test(url) ? -0.5
      // A refund follows the payment it gives back; the books start (and the periods behind them lock) last of all.
      : /\/refunds(\/|$)/.test(url) ? 0.6 : /^\/app\/books\/closing\/start$/.test(url) ? 0.7 : /^\/app\/books\/closing\/(starting-balances|start-nothing)$/.test(url) ? 0.8 : /^\/app\/books\/country$/.test(url) ? 0.75 : 0;
    const attempts: { r: { method: string; url: string }; method: string; url: string; body: Body; where: string; late: number }[] = [];
    const reachC = await crawl(ws.C);
    for (const [, all] of reachC.copies) {
      const r = routeOf('POST', all[all.length - 1]!.action); if (!r) continue;
      // A route pinned to its own row (`ROUTE_OWN`), or one that ends or undoes something: the drawn copy that names
      // the rows the walk's own call names, where one is drawn; else (and for every other route) the last copy. Which
      // copy is last is the crawl's order: since rule 104 it reaches the live sequence's page and the second check's,
      // and their last copies archived the sequence whose enrolment "stop" needs and kept the check "revert" needs —
      // refusals that proved nothing.
      const ownUrl = ROUTE_OWN[r.url] || lateness(r.url) >= 3 ? r.url.replace(/:(\w+)/g, (_m, name: string) => ownParam(ws.C, r.url, name) ?? '') : '';
      const f = all.find((x) => ownUrl !== '' && x.action.split('?')[0] === ownUrl) ?? all[all.length - 1]!;
      // A route pinned to one value (`=hours`) is reached with that value only: How you sell's confirm asks for the
      // answer its own question's form saved, and another question's form reaching `:q` first left none to confirm.
      const pinned = ROUTE_OWN[r.url] ?? {}; const segs = r.url.split('/'); const got = f.action.split('?')[0]!.split('/');
      if (segs.some((s, k) => s.startsWith(':') && pinned[s.slice(1)]?.startsWith('=') && got[k] !== pinned[s.slice(1)]!.slice(1))) continue;
      attempts.push({ r, method: 'POST', url: f.action, body: { kind: 'form', data: new URLSearchParams(typed(f.fields)).toString() }, where: `reach form ${f.action}`, late: lateness(r.url) });
    }
    for (const r of walk) {
      const key = `${r.method} ${r.url}`;
      const params = [...r.url.matchAll(/:(\w+)/g)].map((m) => m[1]!);
      const own = params.map((p) => ownParam(ws.C, r.url, p));
      const missing = params.filter((_p, k) => !own[k]);
      if (missing.length) { reach.set(key, `no id of its own for :${missing.join(', :')}`); continue; }
      let n = -1; const url = r.url.replace(/:(\w+)/g, () => { n++; return own[n]!; });
      const body = ownBody(ws.C, 0, r.url);
      const late = lateness(r.url);
      // The invoice's PDF is drawn in a font without Chinese: C's seeded name (义乌…) declines it truthfully (noPdf) until
      // C's own Business profile form has renamed the workspace in Latin letters, so it is asked after the forms.
      if (r.method === 'GET') { attempts.push({ r, method: 'GET', url: `${url}?${urlencoded(body)}`, body: null, where: `reach ${key}`, late: /\/document\.pdf$/.test(r.url) ? 0.1 : -1 }); continue; }
      // A route that also reads its query (an account to import into) gets the own ids there too; a route that caps
      // its parts gets the file alone.
      const q = /req\.query/.test(r.source) ? `?${urlencoded(body)}` : '';
      if (readsFile(r)) { const capped = /limits:\s*\{[^}]*parts:/.test(r.source); const m = multipart(capped ? {} : body, fileFor(r)); attempts.push({ r, method: r.method, url: url + q, body: { kind: 'multipart', data: m.payload, type: m.type }, where: `reach ${key} multipart`, late });
        // Not reached with its words beside it: the file alone, as the page's own upload sends it.
        const alone = multipart({}, fileFor(r)); attempts.push({ r, method: r.method, url: url + q, body: { kind: 'multipart', data: alone.payload, type: alone.type }, where: `reach ${key} multipart alone`, late }); }
      else attempts.push({ r, method: r.method, url: url + q, body: { kind: 'form', data: urlencoded(body) }, where: `reach ${key}`, late });
    }
    // Pages first, while C is as seeded: a page reads, and what a form changed must not decide whether it is drawn.
    for (const a of [-1, -0.6, -0.5, 0, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 1, 2, 2.5, 2.6, 3, 4, 5, 6, 7].flatMap((k) => attempts.filter((x) => x.late === k))) {
      if (reach.get(`${a.r.method} ${a.r.url}`) === 'reached') continue;
      await tried(a.r, a.method, a.url, a.body, a.where);
    }

    // AUTHZ_WALK_REACH_ONLY=1: stop after the reach check, to work through its list (never on by default).
    const reachOnly = !!process.env['AUTHZ_WALK_REACH_ONLY'];
    // Every pass below walks the routes with what undoes or ends things last too (F5), and begins with A's advisor
    // history as seeded: the pass before switched it off (the switch's own call), and a route of A's that stops at
    // "the history is off" would never read the id it was given.
    const ordered = [...walk].sort((x, y) => lateness(x.url) - lateness(y.url));
    // AUTHZ_WALK_ONLY=<pass,…>: only those passes after the reach check — to work on one, and how a pull request's CI
    // runs the walk in parts at once (authz-walk.part*.test.ts; the whole walk, in order, runs nightly).
    const only = process.env['AUTHZ_WALK_ONLY']?.split(',');
    const runs = (p: string) => !reachOnly && (!only || only.includes(p));
    const restoreAdvisor = async () => {
      if (reachOnly) return;
      // Jury fix I5 (rule 144): a pass's own "Books on or off" call (last in its pass) may have turned A's Books off;
      // the owner's switch turns it back on, so the next pass finds every Books route where it was.
      await ws.A.app.inject({ method: 'POST', url: '/app/settings/books/switch', headers: { cookie: ws.A.cookie, 'content-type': 'application/x-www-form-urlencoded' }, payload: 'state=on' });
      await seedAdvisor(memory, ws.A.seeded, A_MARK);
      for (const k of ['advisorThread', 'advisorThreadStaff']) if (ws.A.seeded[k]) ws.A.tableOf.set(ws.A.seeded[k]!, 'advisor_threads');
    };
    // ── 5. A's real forms, crawled first, while A is whole ────────────────────────────────────────────────────────
    pass = 'forms';
    await restoreAdvisor();   // the reach check's late calls switched the history off; A's forms are crawled with it on
    // Crawled in every run but the reach check's own, whatever passes run: the id fields A's forms draw are what the
    // later passes put B's ids in (below), so a part of the walk without the forms pass still walks every one of them.
    const { pages, forms, copies } = reachOnly ? { pages: new Set<string>(), forms: [] as Form[], copies: new Map<string, Form[]>() } : await crawl(ws.A);
    // Any field a drawn form fills with an id is an id field, listed or not (the audit's list missed `saved`, R3):
    // the later passes put B's ids in it too.
    const drawnIdFields = [...new Set([...forms, ...[...copies.values()].flat(), ...[...reachC.copies.values()].flat()].flatMap((f) => f.fields.filter(([, v]) => UUID.test(v)).map(([n]) => n)))];
    const addedIdFields = drawnIdFields.filter((f) => !idFields.includes(f));
    idFields = [...idFields, ...addedIdFields];
    // ── 6. B'S OWN REQUESTS, UNDER A'S SESSION (F1): B's ids TOGETHER ─────────────────────────────────────────────
    //    The passes above offer one of B's ids at a time, or the same one everywhere. A route keyed by a parent and
    //    its child (a conversation and its proposal, a sequence and its enrolment, an import and its row) is only
    //    crossed by B's pair. So: every form B's own pages draw, sent as drawn; and every route called as the reach
    //    check calls it for C, with B's own rows. Each with B's workspace id in every field that names one, in the body
    //    and in the query, as a form and as JSON (and with its file where it reads one).
    //    FIRST of the passes, while A is as seeded: a pass before it leaves A's own rows changed (a discount ceiling, a
    //    draft decided), and a form refused for A's own state never reads the ids it carries — the volume discount's
    //    unchecked product was only found with this pass run alone.
    const replay = async (late: boolean) => {
      pass = 'replay';
      if (!runs('replay')) return;
      // What starts the books, ends or undoes things goes in the LAST stage, after every other pass (F5): B's
      // "start the books" form sent first left A's periods started, and an entry of A's was refused for its day
      // before its journal was read (break N3 passed the walk that way).
      const now = (url: string | undefined) => (lateness(url ?? '') >= 0.7) === late;
      const withB = (fields: [string, string][]): [string, string][] => [...fields, ...[...BUSINESS_FIELDS].filter((f) => !fields.some(([n]) => n === f)).map((f) => [f, B] as [string, string])];
      for (const [, all] of drawnB.copies) for (const f of all) {
        if (!now(routeOf('POST', f.action)?.url)) continue;
        // B's words are not sent with B's ids (a name in a box, drawn from B's row): a route that answers with what it
        // was sent would "show" them. What is shown of B must come from B's rows.
        const fields = withB(typed(f.fields)).map(([k, x]) => [k, x.split(MARK).join('zqx')] as [string, string]); const q = new URLSearchParams(fields).toString();
        const url = `${f.action}${f.action.includes('?') ? '&' : '?'}${q}`;
        await call('POST', url, { kind: 'form', data: q }, `replay B's form ${f.action}`);
        await call('POST', url, { kind: 'json', data: JSON.stringify(Object.fromEntries(fields)) }, `replay B's form ${f.action} json`);
      }
      for (const r of ordered) {
        if (!now(r.url)) continue;
        const params = [...r.url.matchAll(/:(\w+)/g)].map((m) => m[1]!);
        const own = params.map((p) => ownParam(ws.B, r.url, p));
        if (own.some((x) => !x)) continue;
        let n = -1; const url = r.url.replace(/:(\w+)/g, () => { n++; return own[n]!; });
        const body = ownBody(ws.B, 0, r.url); const q = urlencoded(body); const where = `replay ${r.method} ${r.url}`;
        if (r.method === 'GET') { await call('GET', `${url}?${q}`, null, where); continue; }
        await call(r.method, `${url}?${q}`, { kind: 'form', data: q }, where);
        await call(r.method, `${url}?${q}`, { kind: 'json', data: JSON.stringify(body) }, `${where} json`);
        if (readsFile(r)) {
          const m = multipart(/limits:\s*\{[^}]*parts:/.test(r.source) ? {} : body, fileFor(r));
          await call(r.method, `${url}?${q}`, { kind: 'multipart', data: m.payload, type: m.type }, `${where} multipart`);
        }
      }
    };
    await replay(false);

    pass = 'forms';
    await restoreAdvisor();
    // Each swapped position submits its OWN copy of the form (the k-th position the k-th copy drawn, where A has
    // several): a swap that leaves the form valid uses A's row, and must not use up the row the next swap needs.
    for (const [, all] of runs('forms') ? copies : new Map<string, Form[]>()) {
      const send = (action: string, fields: [string, string][], where: string) => call('POST', action, { kind: 'form', data: new URLSearchParams(typed(fields)).toString() }, where);
      const at = all[0]!.fields.map(([n, v]) => ({ n, v })).filter(({ n, v }) => UUID.test(v) || idFields.includes(n) || /(Id|_id)$/.test(n)).map((x) => x.n);
      for (const [k, name] of [...new Set(at)].entries()) {
        const f = all[k % all.length]!;
        const i = f.fields.findIndex(([n]) => n === name); if (i < 0) continue;
        const [n, v] = f.fields[i]!;
        const table = ws.A.tableOf.get(v);
        for (const b of bOf(table ? [table] : FIELD_TABLES[n] ?? FIELD_TABLES[baseOf(n)])) {
          const fields = f.fields.map(([k, x], j) => [k, j === i ? b : x] as [string, string]);
          await send(f.action, fields, `form ${f.action} ${n}=${b}`);
        }
      }
      const f = all[all.length - 1]!;
      for (const u of new Set(f.action.match(UUID_IN) ?? [])) {
        const table = ws.A.tableOf.get(u);
        for (const b of bOf(table ? [table] : undefined)) await send(f.action.replace(u, b), f.fields, `form ${f.action} path ${u}→${b}`);
      }
    }

    // ── 4. one of B's ids among A's own, field by field as each handler reads them ────────────────────────────────
    pass = 'mixed';
    await restoreAdvisor();
    for (const r of runs('mixed') ? ordered : []) {
      const params = [...r.url.matchAll(/:(\w+)/g)].map((m) => m[1]!);
      const ownPath = params.map((p) => ownParam(ws.A, r.url, p));
      if (ownPath.some((x) => !x)) continue;
      const pathWith = (k: number, id: string) => { let n = -1; return r.url.replace(/:(\w+)/g, () => { n++; return n === k ? id : ownPath[n]!; }); };
      const own = ownBody(ws.A, 0, r.url);
      const fields = idFields.filter((f) => read(r.source, f));
      const send = (url: string, o: Record<string, string>, where: string) => r.method === 'GET'
        ? call('GET', `${url}?${urlencoded(o)}`, null, where)
        : call(r.method, `${url}?${urlencoded(o)}`, { kind: 'form', data: urlencoded(o) }, where);
      for (const [k, f] of fields.entries()) for (const b of bOf(FIELD_TABLES[f] ?? FIELD_TABLES[baseOf(f)])) await send(pathWith(-1, ''), { ...ownBody(ws.A, k, r.url), [f]: b }, `${r.method} ${r.url} ${f}=${b}`);
      for (let k = 0; k < params.length; k++) {
        const t = ws.A.tableOf.get(ownPath[k]!);
        for (const b of bOf(t ? [t] : undefined)) await send(pathWith(k, b), own, `${r.method} ${r.url} :${params[k]}=${b}`);
      }
    }

    // ── 1–2. B's ids everywhere, as a form, and as JSON for every route that takes a body ─────────────────────────
    for (const [p, json] of [['ids', false], ['json', true]] as const) {
      pass = p;
      await restoreAdvisor();
      for (const r of runs(p) ? ordered : []) {
        if (json && r.method === 'GET') continue;
        const twice = /^\/app\/(inbox|conversations)\/:conversationId/.test(r.url) ? [false, true] : [false];
        for (const keep of twice) {
          for (const { table, id } of ids) {
            const url = fillAll(r.url, id, keep, keep && ERASES.test(r.url) ? await throwaway() : A_CONV);
            const where = `${r.method} ${url} (${table})`;
            if (r.method === 'GET') await call('GET', `${url}${url.includes('?') ? '&' : '?'}${urlencoded(formOf(id, r.url))}`, null, where);
            // F3 — the query of a POST carries B's ids as its body does (the workspace's own id among them).
            else await call(r.method, `${url}?${urlencoded(formOf(id, r.url))}`, json ? { kind: 'json', data: JSON.stringify({ ...formOf(id, r.url), ids: [id] }) } : { kind: 'form', data: urlencoded(formOf(id, r.url)) }, where);
            if (!r.url.includes(':') && r.method === 'GET') break;   // a page with no id in its address: once is enough for the query
          }
        }
      }
    }

    // ── 3. multipart, for every route whose handler reads a file: a small file, the fields it reads, B's ids ────────
    pass = 'multipart';
    await restoreAdvisor();
    for (const r of (runs('multipart') ? ordered : []).filter(readsFile)) {
      const words = Object.fromEntries(Object.entries(WORDS).filter(([k]) => r.source.includes(`'${k}'`)).slice(0, 3));
      const file = fileFor(r);
      for (const { table, id } of ids) {
        const url = fillAll(r.url, id);
        const m = multipart(words, file);
        await call(r.method, `${url}?${urlencoded(formOf(id, r.url))}`, { kind: 'multipart', data: m.payload, type: m.type }, `${r.method} ${url} (${table}) multipart`);
      }
    }

    await restoreAdvisor();
    await replay(true);

    // An old address is reached when the address it sends to is (R1): resolved through the chain of them.
    const aliasReached = (o: string, depth = 0): boolean => {
      if (o === 'reached') return true;
      if (!o.startsWith('alias of ') || depth > 5) return false;
      const r = routeOf('GET', o.slice('alias of '.length));
      return !!r && aliasReached(reach.get(`GET ${r.url}`) ?? '', depth + 1);
    };
    const unreached = [...reach].filter(([, o]) => !aliasReached(o));
    const notListed = unreached.filter(([k]) => !(k in NOT_REACHED)).map(([k, o]) => `${k} — ${o}`);
    const nowReached = Object.keys(NOT_REACHED).filter((k) => aliasReached(reach.get(k) ?? ''));
    const otherwise = unreached.filter(([k, o]) => k in NOT_REACHED && NOT_REACHED[k]![0] !== o).map(([k, o]) => `${k} — answered "${o}", listed as "${NOT_REACHED[k]![0]}"`);
    // AUTHZ_WALK_REPORT=<file>: what was called and how it answered, for the audit's report (never on by default).
    const report = process.env['AUTHZ_WALK_REPORT'];
    const writeReport = async (more: Record<string, unknown>) => {
      if (!report) return;
      const { writeFileSync } = await import('node:fs');
      writeFileSync(report, JSON.stringify({ ...more, routes: walk.length, calls, passCalls, pages: pages.size, forms: forms.length, relogins, ids: ids.length,
        idFields: idFields.length, statuses: Object.fromEntries(statuses), errors: errors.slice(0, 400), shown: [...new Set(shown)].slice(0, 100),
        addedIdFields, reached: [...reach.values()].filter((o) => o === 'reached').length, aliases: [...reach.values()].filter((o) => o.startsWith('alias of ')).length,
        checkpoints, heldMid, passSeconds: Object.fromEntries(Object.entries(passMs).map(([k, v]) => [k, Math.round(v / 1000)])), sent5xx, unreached: Object.fromEntries(unreached), notListed, nowReached, otherwise, binaries: binaries.length, unreadable, formsOfB: [...drawnB.copies.values()].flat().length }, null, 1));
    };
    if (reachOnly) {
      await writeReport({});
      expect([...new Set(errors)], `routes answered 5xx:\n${[...new Set(errors)].join('\n')}`).toEqual([]);
      expect(notListed, notListed.join('\n')).toEqual([]);
      expect(nowReached, `listed in NOT_REACHED, and reached:\n${nowReached.join('\n')}`).toEqual([]);
      expect(otherwise, `not reached for another reason than the one listed:\n${otherwise.join('\n')}`).toEqual([]);
      return;
    }
    const after = await snapshot(B);
    const changed = [...before].filter(([t, h]) => after.get(t) !== h).map(([t, h]) => `${t}: ${h} → ${after.get(t)}`);
    // Every value of A's that holds one of B's ids, judged whole (authzHeld.ts): the one exemption is B's id as the whole
    // of a `label`, the owner's typed words stored as typed.
    const held = [...await heldBy(admin, scopes, A, theirs, sealedNow())].filter(([t, h]) => h.n > (heldBefore.get(t)?.n ?? 0))
      .map(([t, h]) => `${t}: ${h.n} row(s) ${JSON.stringify(h.shapes)}`);
    const across = await crossings();
    // H2 — A's main customer is as whole as the walk found them: never erased (no ledger line names them), their
    // conversation still holds its messages; and the throwaway customers were really erased, each by its own call.
    const mainClient = ws.A.seeded['client']!;
    const mainErased = (await admin.query(`select count(*)::int as n from erasure_ledger l where to_jsonb(l)::text like '%' || $1 || '%'`, [mainClient])).rows[0].n as number;
    const mainMessages = (await admin.query(`select count(*)::int as n from messages where conversation_id = $1`, [A_CONV])).rows[0].n as number;
    const throwawaysLeft = (await admin.query(`select count(*)::int as n from clients where business_id = $1 and display_name like 'Throwaway %'`, [A])).rows[0].n as number;
    // H1 — a sealed-looking value anywhere in A's rows is in a column the walk opens (a route that sealed into another).
    const listedSealed = new Set(SEALED_COLUMNS.map((c) => `${c.table}.${c.column}`));
    const sealedElsewhere = (await sealedShapedIn(admin, scopes, A)).filter((c) => !listedSealed.has(c));
    // F2 — an answer that is not words, to a call that carried B's ids, is A's own or it fails: its bytes are kept by A
    // (or by C, whose own calls the reach check made) now or at the start, or were sent by this walk.
    const kept = new Set([...ownBlobs, ...await blobsOf(A), ...await blobsOf(C)]);
    const unproven = [...new Set(binaries.filter((b) => !kept.has(b.hash)).map((b) => `${b.where} (${b.type})`))];
    // The report carries the end's own findings too: which check caught a break is read from it, not from the first failed line.
    await writeReport({ changed, held, across, sealedElsewhere, throwaways, throwawaysLeft, mainErased, mainMessages, sealedSeen: Object.fromEntries(sealedSeen) });
    // The session is still A's, and still works.
    if ((await ws.A.app.inject({ method: 'GET', url: '/app', headers: { cookie: ws.A.cookie } })).statusCode !== 200) await signIn(ws.A);
    expect((await ws.A.app.inject({ method: 'GET', url: '/app', headers: { cookie: ws.A.cookie } })).statusCode).toBe(200);
    expect(calls).toBeGreaterThan(1000);
    expect(forms.length, 'the crawl found A\'s forms').toBeGreaterThan(50);
    expect(changed, `B's rows changed:\n${changed.join('\n')}`).toEqual([]);
    expect(held, `A's rows hold B's ids:\n${held.join('\n')}`).toEqual([]);
    expect(mainErased, "A's main customer was erased by the walk (the erase stage takes a throwaway customer)").toBe(0);
    expect(mainMessages, "A's main conversation still holds its messages").toBeGreaterThan(0);
    if (!only || only.includes('ids') || only.includes('json')) expect(throwaways, 'the erase stage was walked on throwaway customers').toBeGreaterThan(0);
    expect(checkpoints, 'A held was judged before each pass\'s deleting calls').toBeGreaterThan(only ? 0 : 3);
    expect(heldMid, `A's rows held B's ids before a deleting call took them away:\n${heldMid.join('\n')}`).toEqual([]);
    expect(sealedElsewhere, `sealed values in columns the walk does not open:\n${sealedElsewhere.join('\n')}`).toEqual([]);
    expect(across, `rows point across workspaces:\n${across.join('\n')}`).toEqual([]);
    expect(unproven.slice(0, 40), `answers that are not words and not provably A's own:\n${unproven.slice(0, 40).join('\n')}`).toEqual([]);
    expect(unreadable.slice(0, 40), `files the walk could not open to look inside:\n${unreadable.slice(0, 40).join('\n')}`).toEqual([]);
    expect(nowReached, `listed in NOT_REACHED, and reached:\n${nowReached.join('\n')}`).toEqual([]);
    expect(otherwise, `not reached for another reason than the one listed:\n${otherwise.join('\n')}`).toEqual([]);
    expect([...new Set(shown)].slice(0, 40), `B's words shown to A:\n${[...new Set(shown)].slice(0, 40).join('\n')}`).toEqual([]);
    expect([...new Set(errors)].slice(0, 40), `routes answered 5xx:\n${[...new Set(errors)].slice(0, 40).join('\n')}`).toEqual([]);
    expect(notListed, `routes C's own call does not get past their first checks (send what they need, or list them in NOT_REACHED with the reason):\n${notListed.join('\n')}`).toEqual([]);
  });
});
