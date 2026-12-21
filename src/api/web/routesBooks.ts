import * as show from './values.js';
import {renderInvoicePaymentDoor} from './stripePayments.js';
import {invoiceLinkState} from '../../db/stripePayments.js';
import { renderBooksHistory } from './booksHistory.js';
import { safeBooksReturn } from './booksNavigation.js';
import { renderBooksCashReport, renderBooksProfitReport, renderBooksSupplierReport, renderBooksSupplierEntries, renderBooksUnmatched } from './booksOverviewReports.js';
import { readBooksOverview, readOverviewInvoices, readOverviewPapers, readOverviewPaper, readOverviewHistoryPapers, readOverviewBankLines, readOverviewCashEntries, readOverviewSuppliers, readOverviewSupplierEntries, readOverviewProfitEntries } from '../../db/booksOverview.js';
import { renderSpendingBook, type BillPrefill } from './booksSpending.js';
import { renderOwnerReport, ownerReportSheet, OWNER_REPORT_KINDS, type OwnerReport, type OwnerReportKind } from './booksOwnerReports.js';
import { periodFor, pickOf, pickName, madeReport, periodBefore, moneyReport, taxReport, customersReport, unpaidReport, type PeriodPick } from '../../db/booksOwnerReports.js';
import { spendingChoices, recordBill, payBill, addCategory, archiveCategory, addRecurring, archiveRecurring, waitingProposals, unpaidBills, listRecurring, decideProposal, spendingToday, spentBetween } from '../../db/booksSpending.js';
import { dayOf, isEvery } from '../../core/books/spending.js';
import { renderBooksOverview, renderBooksReportsHome, booksDay, type ScopeAccount } from './booksOverview.js';
import { renderBooksSwitchPage, BOOKS_SWITCH_PATH } from './booksSwitch.js';
import { dayLocked, firstOpenStart, postStartingBalances, startWithNothing, startingBalancesOf } from '../../db/booksStart.js';
import { renderBooksAccountsPage, renderBooksChartPage, renderStartingBalances, renderInvoicesOutPage, renderTaxSection, accountOption, moneyCandidates, POSTING_FIELDS, type AccountsDraft } from './booksSettingsPages.js';
import { picked } from './settingsPage.js';
import { addDecimal, compareDecimal, decimal, mulDecimal, roundDecimal, signOf, type Decimal } from '../../core/types/decimal.js';
import { allowanceOf, allowanceUsed, PHOTO_READS_A_DAY } from '../../db/allowance.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx, type Tx } from '../../db/client.js';
import { savedTotalOf, renderInvoiceTotal, renderCreditTotal, creditInvoiceOf } from './booksInvoices.js';
import { invoiceLogoOf, invoiceLogoStamp, LOGO_MAX_BYTES, removeInvoiceLogo, saveInvoiceLogo } from '../../db/invoiceLogo.js';
import { invoicePdfViewOf, invoiceSendHistory, invoiceSendingOn, invoiceSettingsOf, saveInvoiceSettings, sendableInvoice } from '../../db/invoiceSending.js';
import { invoicePdf, invoicePdfFilename } from '../../core/books/invoicePdf.js';
import { randomBytes } from 'node:crypto';
import {
  mintOAuthState,
  pkcePair,
  readOAuthState,
  sameNonce,
  type OAuthFetch,
} from '../../connectors/oauth.js';
import { booksMay } from '../../core/conversation/people.js';
import { recordSpendAlone } from '../../db/usage.js';
import {
  loadBusinessProfile,
  loadCurrencyChoice,
} from './settings.js';
import { readDeployment } from './deployment.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import {
  esc,
} from './layout.js';
import { flashBanner } from './flash.js';
import { keepsMoroccanBooks } from '../../core/books/identifiers.js';
import { csvFile, csvFilename } from '../../core/owner/csv.js';
import { exportSubjectOf, downloadName, loadExport, recordExport } from './dataExport.js';
import { makeBooksFile } from '../../db/booksExport.js';
import { taxStartForm, renderBooksOff, renderBooksConnections, renderWorkbookPage, renderWorkbookRefused, renderWriteConflicts, ledgerWhy, xeroWhy, chinaWhy, CHINA_LEDGERS, CHINA_LEDGER_NAME, type ChinaLedger } from './books.js';
import { qboAuthorizeUrl, qboConnector, type QboCall } from '../../books/connectors/quickbooks.js';
import { xeroAuthorizeUrl, xeroConnector } from '../../books/connectors/xero.js';
import { booksConnector } from '../../books/connectors/registry.js';
import { createSpreadsheet, sheetsAuthorizeUrl } from '../../books/connectors/sheets.js';
import { odooKeyState } from '../../books/connectors/odoo.js';
import { publicPost } from '../../net/publicFetch.js';
import { disconnectSystem, loadConnection, saveConnection, staleGrants } from '../../db/booksConnections.js';
import { giveBackFirst, retryStaleGrants } from '../../books/staleGrants.js';
import { readBooks, readInBooks, rememberWritten, type BeforeBooks } from '../../db/booksInterchange.js';
import { writeBackChinaLedger, writeBackOdoo, writeBackQuickbooks, writeBackSheets, writeBackXero, type WriteResult } from '../../books/writeBack.js';
import { readConnectedSystem, silentSince } from '../../books/readIn.js';
import { discardEntry, draftEntry, draftEntryForm, entryChoices, listEntries, loadEntry, postEntry, redraftEntry, reverseEntry, type DraftLine, type EntryRefusal } from '../../db/booksEntries.js';
import { ENTRY_CUSTOM, ENTRY_FORM_LINES, formLines, lineCustom, renderBooksOrders, renderEntries, renderEntry, renderNewEntry } from './booksEntries.js';
import { addField, customFromForm, listFields, setFieldInUse } from '../../db/booksFields.js';
import { renderFields, customInputs } from './booksFields.js';
import { fieldsOf } from '../../db/booksInterchange.js';
import { applyCgncChart, booksAccountsOf, draftInvoiceFromOrder, invoiceTermsOf, ordersToEnter, saveBooksAccounts } from '../../db/booksOrders.js';
import { loadParty, mergeParties, nextPartyCode, partiesList, partyForClient, salesCustomersFor, saveParty, setPartyActive } from '../../db/booksParties.js';
import { partyValues, renderNewParty, renderParty, renderPartyList } from './booksParties.js';
import { defaultPeriod, fecData, packData, trialBalanceOf } from '../../db/booksReports.js';
import { fecFile, fecFileName, fecFileNameProblem, numberingProblems, FEC_FILENAME_DEFAULT } from '../../core/books/fec.js';
import { accountantPack, type PackWords } from '../../core/books/pack.js';
import { linkRecorded, lockAdRecord, recordOffer } from '../../db/adSpend.js';
import { adsAsked, placeName } from './adSpend.js';
import { parseDecimal } from '../../core/types/decimal.js';
import { formPrice } from '../../db/booksEntries.js';
import { monthDays } from '../../core/ads/spend.js';
import { REQUIRED_SCHEMA_VERSION } from '../../db/schemaVersion.js';
import { xlsxWrite } from '../../net/xlsx.js';
import { addClosingJournal, addOpeningJournal, checklistFor as closeChecklistFor, closeState, closeYear, lockTo, openYear, reopenTo, startBooks, statementGaps, type CloseRefusal } from '../../db/booksClose.js';
import { renderClose } from './booksClose.js';
import { renderFec, renderTrialBalance, type FecYearView } from './booksReports.js';
import { renderPaper, renderSpending, renderSpendingDraft, type PaperChoices } from './booksPapers.js';
import { draftFromReading, keepReading, paperOf } from '../../db/booksDocuments.js';
import { checkReading, parseReadingAnswer } from '../../core/books/reading.js';
import { discardInvoice, draftInvoice, draftInvoiceForm, issueInvoice, loadInvoice, previewInvoiceTotals, recordPayment, redraftInvoice } from '../../db/booksInvoices.js';
import { INVOICE_FORM_LINES, PARTY_CUSTOM, invoiceReturnHref, renderBank, renderStatementColumns, renderInvoice, renderInvoices, renderNewInvoice, renderCreditNote, renderNewCreditNote, renderCreditNotesList } from './booksInvoices.js';
import { creditable, creditPreview, discardCreditNote, draftCreditForm, draftCreditNote, issueCreditNote, listCreditNotes, loadCreditNote, redraftCreditNote, type CreditLineInput } from '../../db/booksCreditNotes.js';
import { bankAccounts, importStatement, keepStatementLayout, lineForBill, lineMatchCount, matchBillToLine, matchedLines, matchLine, openLines, paymentAccounts, statementLayoutFor, unmatch } from '../../db/bankStatements.js';
import { csvRows, DATE_FORMATS, guessLayout, headerKey, layoutOf, readCsvWithLayout, readStatement, statementFormatOf, type CsvLayout, type DateFormat, type StatementRead } from '../../core/books/statements.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { CURRENCIES, moneyFromRow } from '../../core/types/money.js';
import { configProblems } from '../../core/books/connector.js';
import { iceAsTyped, isIce, ICE_COUNTRY } from '../../core/books/identifiers.js';
import { checkRegistry } from '../../core/books/registry.js';
import { COUNTRY_PACKS, einAsTyped, euVatNumberOf, isBooksCountry, isEin, taxBasisChosen, taxRateOf, usccOf, usStateOf, isTaxBasis, vatNumberOf } from '../../core/books/countryPacks.js';
import { addLocalTax, addStateTax, changeSalesTaxRate, countryBooksOf, loadCountryPack, moneyAccountChoices, salesTaxesOf, saveBooksCountry, saveCountryIdentifier, saveTaxBasis, setMoneyAccounts } from '../../db/booksCountry.js';
import { renderBooksCountry, type CountryForm } from './booksCountry.js';
import { parseCookies } from './session.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { countryName, type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, booksShown, businessName } from './say.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerBooksRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    bidOf,
    booksScopeOf,
    booksSetupOf,
    booksToday,
    exportThrottle,
    facts,
    flashTo,
    kindAndCountryOf,
    localeOf,
    ownerOnly,
    page,
    personOf,
    qboReady,
    sendInvoiceFrom,
    sessionOf,
    sheetsReady,
    takeFlash,
    writeCookie,
    xeroReady,
  } = kit;
  /** Rule 202 — a shop's own Yonyou or Kingdee is offered only where this installation wired it (main.ts) and grants can be sealed. */
  const chinaReady = (system: ChinaLedger): boolean => Boolean(deps.chinaLedgers?.[system] && deps.credentialKey);

    const overviewPageOf=(req:FastifyRequest):number=>{const p=Number((req.query as {page?:unknown}).page);return Number.isSafeInteger(p)&&p>0?p:1;};
  const overviewAccounts=(tx:Tx,bid:string)=>sql<ScopeAccount>`select id::text as id,code,name,kind,is_active as active from accounts where business_id=${bid}::uuid order by code,id`.execute(tx).then(r=>r.rows);
  app.get('/app/books', async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=parseBusinessId(s.businessId);if(!bid.ok)return reply.callNotFound();const locale=localeOf(req);
    if(!booksShown())return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.off.title'),active:'none',bodyHtml:renderBooksOff(locale,businessName()??'')}));
    const scope=booksScopeOf(req);
    const data=await withTenantTx(deps.db,bid.value,async(tx)=>({overview:await readBooksOverview(tx,bid.value,scope),accounts:await overviewAccounts(tx,bid.value),recent:await listEntries(tx,bid.value),config:await booksAccountsOf(tx,bid.value),close:await closeState(tx,bid.value),orders:booksMay(personOf(s),'post')?await ordersToEnter(tx,bid.value):[]}));
    // Jury fix I6 (BOOKS-15): the confirmed orders not in the books yet, and their total where they share one currency.
    const currencies=[...new Set(data.orders.map(x=>x.currency))];
    const ordersWaiting={n:data.orders.length,currency:currencies.length===1?currencies[0]!:null,total:currencies.length===1?data.orders.reduce((sum,x)=>addDecimal(sum,decimal(x.total)),decimal('0')):null};
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.home.title'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksOverview(locale,personOf(s),data.overview,scope,data.accounts,data.recent,{year:!!data.close.start&&data.close.years.length>0,accounts:!!data.config.salesJournalId&&!!data.config.receivableAccountId&&!!data.config.salesAccountId},booksMay(personOf(s),'post')?await booksSetupOf(bid.value):null,ordersWaiting)}));
  });
  app.get('/app/settings/books/connections', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    // B18 — the books switched off: only an accountant reaches here (the guard above), and is told so plainly.
    if (!booksShown()) {
      return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.off.title'), active: 'none',
        bodyHtml: renderBooksOff(locale, businessName() ?? '') }));
    }
    // B3 — Google Sheets, where this installation has its client: the owner's door to connect, or the connection.
    const sheetsConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'sheets')) : null;
    // B5 — a connected system no read has reached for two days is said, with the day it last answered.
    // 0212 / 0213 — a grant Nomi no longer uses that its system has not confirmed given back, said under its system.
    const stale = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => staleGrants(tx, null, bid.value)) : [];
    const staleOf = (system: 'xero' | 'quickbooks' | 'sheets') => stale.filter((g) => g.system === system).map((g) => g.staleSince);
    const sheets = { offered: sheetsReady(), connection: sheetsConn, silent: sheetsConn ? silentSince(sheetsConn, new Date()) : null, stale: staleOf('sheets') };
    // B4 — the shop's own Odoo: offered wherever grants can be sealed; its key's life said on the page (item 14).
    const odooConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'odoo')) : null;
    const odoo = { offered: Boolean(deps.credentialKey), connection: odooConn, silent: odooConn ? silentSince(odooConn, new Date()) : null,
      key: odooConn && odooConn.state === 'connected' ? odooKeyState(odooConn.connectedAt.slice(0, 10), odooConn.keyExpiresOn, todayIso()) : null };
    // D8 — the shop's own Xero, where this installation has its client.
    const xeroConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'xero')) : null;
    const xero = { offered: xeroReady(), connection: xeroConn, silent: xeroConn ? silentSince(xeroConn, new Date()) : null, stale: staleOf('xero') };
    // D9 — the shop's own QuickBooks, likewise.
    const qboConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'quickbooks')) : null;
    const quickbooks = { offered: qboReady(), connection: qboConn, silent: qboConn ? silentSince(qboConn, new Date()) : null, stale: staleOf('quickbooks') };
    // Rule 202 — the shop's own Yonyou and Kingdee, where this installation switched them on.
    const chinaOf = async (system: ChinaLedger) => {
      if (!chinaReady(system)) return { offered: false, connection: null };
      const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, system));
      return { offered: true, connection: conn, silent: conn ? silentSince(conn, new Date()) : null };
    };
    const yonyou = await chinaOf('yonyou'); const kingdee = await chinaOf('kingdee');
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.connections'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksConnections(locale,personOf(s),{sheets,odoo,xero,quickbooks,yonyou,kingdee})}));
  });
  // The old GET addresses remain guarded aliases; commands and downloads keep their contracts.
  app.get('/app/books/entries',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/entries'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/new',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/entries/new'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/:id',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/advanced/entries/${encodeURIComponent((req.params as {id:string}).id)}`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/:id/edit',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/advanced/entries/${encodeURIComponent((req.params as {id:string}).id)}/edit`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/trial-balance',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/trial-balance'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/closing',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/year-end'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/fec',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/reports/fec'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/papers',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/spending'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/papers/:id',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/spending/${encodeURIComponent((req.params as {id:string}).id)}`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/fields',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/settings/books/fields'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/books.csv', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books', 'data.export.flash.tooMany');
    const file = await makeBooksFile(deps.db, s.businessId, personOf(s).id, show.csvDialectFor(localeOf(req)));
    if (!file) return reply.callNotFound();
    return reply.type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date())}"`)
      .header('cache-control', 'no-store').send(file.csv);
  });

  /**
   * B2 — THE NOMI WORKBOOK. Out: the books as the workbook (a copy, like the file above — the accountant's too). In: a
   * workbook read back as ONE change or none (src/db/booksInterchange.ts), its entries as drafts for the owner to post.
   * A file that is not the workbook says so; a workbook with problems is shown with every one, by sheet, row and
   * column, and nothing is read in — the page answers 422 rather than moving on, because nothing changed.
   */
  // Inside an open transaction, pass it: its own would hold a second connection (the connection cliff, 2026-12-11).
  const bookCurrencyOf = async (bid: BusinessId, open?: Tx): Promise<string> =>
    withTenantTx(open ?? deps.db, bid, async (tx) => (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c);
  app.get('/app/books/workbook.xlsx', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books', 'data.export.flash.tooMany');
    const excel = booksConnector('excel', { bookCurrency: await bookCurrencyOf(bid.value) });
    const books = await withTenantTx(deps.db, bid.value, (tx) => readBooks(tx, bid.value));
    return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date()).replace(/\.csv$/, '.xlsx')}"`)
      .header('cache-control', 'no-store').send(excel.fromBooks(books));
  });
  app.post('/app/books/workbook', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    let bytes: Buffer | null = null;
    let fileName = 'workbook.xlsx';
    try {
      const file = await req.file();
      bytes = file ? await file.toBuffer() : null;
      if (file?.filename) fileName = file.filename.slice(0, 200);
    } catch { bytes = null; }
    const excel = booksConnector('excel', { bookCurrency: await bookCurrencyOf(bid.value) });
    const values = { workbook: bytes ?? undefined };
    if (configProblems(excel.config, values).length > 0) return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    const opened = await excel.connect(values);
    if (opened.kind === 'refused') return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    const read = await excel.changedSince(opened.source, null);
    const refuse = (problems: Parameters<typeof renderWorkbookRefused>[1], before?: BeforeBooks) => reply.code(422).type('text/html; charset=utf-8')
      .send(page(req, { title: t(locale, 'books.workbook.refused.title'), active: 'settings',
        bodyHtml: renderWorkbookRefused(locale, problems, undefined, before ? { ...before, from: 'workbook' } : undefined) }));
    if (read.kind === 'refused') return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    if (read.problems.length > 0) return refuse(read.problems);
    // E3 (0207) — entries dated before the books' open window are history, not in the books: the workbook itself is
    // kept with the papers, marked so. Without a store for papers, they stay a problem to fix, as before.
    const out = await readInBooks(deps.db, bid.value, personOf(s).id, 'excel', read.data, read.where, deps.documents
      ? { kind: 'keep_file', store: deps.documents, name: fileName, mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: bytes! }
      : { kind: 'refuse' });
    if (out.kind === 'refused') return refuse(out.problems, out.beforeBooks);
    const counts = { added: out.added, replaced: out.replaced, unchanged: out.unchanged };
    if (out.history?.documentId) return flashTo(reply, `/app/books/spending/${out.history.documentId}`, 'books.flash.workbookReadHistory', { ...counts, history: out.history.entries });
    return flashTo(reply, '/app/books', 'books.flash.workbookRead', counts);
  });

  /**
   * B3 — THE BOOKS IN THE OWNER'S GOOGLE SHEETS. Connect (OAuth with PKCE, `drive.file` only; the callback tied to
   * the person who started it by a signed ten-minute cookie, as the mailbox's is), and on connecting a NEW
   * spreadsheet with the books in it — the only kind of file `drive.file` lets Nomi touch. Read in: the same
   * read-in as the workbook's (one change or none, entries as drafts). A grant Google no longer honours is
   * "connect again", and nothing is read: never empty books. All of it the owner's (the `post` action).
   */
  const SHEETS_COOKIE = 'yf_sheets_oauth';
  const sheetsRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/sheets/callback`;
  const sheetsDeps = () => ({ client: deps.sheetsClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch) });
  app.get('/app/books/sheets/start', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    const { verifier, challenge } = pkcePair();
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, SHEETS_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier, nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/sheets', maxAgeSec: 600 });
    return reply.redirect(sheetsAuthorizeUrl(deps.sheetsClient!, { redirectUri: sheetsRedirect(), state: nonce, challenge }));
  });
  app.get('/app/books/sheets/callback', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[SHEETS_COOKIE];
    writeCookie(reply, SHEETS_COOKIE, '', { path: '/app/books/sheets', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!sheetsReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code) {
      return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    }
    const d = sheetsDeps();
    const connected = await booksConnector('sheets', { bookCurrency: await bookCurrencyOf(bid.value), sheets: d })!.connect({ code: q.code.slice(0, 2048), verifier: state.verifier, redirectUri: sheetsRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    const books = await withTenantTx(deps.db, bid.value, async (tx) => ({
      data: await readBooks(tx, bid.value),
      name: (await sql<{ name: string | null }>`select name from businesses where id = ${bid.value}::uuid`.execute(tx)).rows[0]?.name ?? 'Nomi',
    }));
    const made = await createSpreadsheet(d, connected.source.accessToken, `${books.name} · Nomi`, books.data);
    if (made.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    const saved = await withTenantTx(deps.db, bid.value, async (tx) => {
      const out = await saveConnection(tx, deps.credentialKey!, {
        businessId: bid.value, system: 'sheets', secret: connected.grant!.secret, by: personOf(s).id,
        settings: { spreadsheetId: made.spreadsheetId, url: made.url },
      });
      // C4 — what Nomi wrote there is remembered: the owner's later edits are then told from Nomi's own.
      await rememberWritten(tx, bid.value, 'sheets', books.data);
      return out;
    });
    // 0213 — an old grant this replaced that Google had not confirmed given back: said, and tried again every hour
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsConnectedStale');
    return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsConnected');
  });
  /** B5 — one read for the button and the morning's job alike (src/books/readIn.ts). */
  const readDeps = () => ({ db: deps.db, credentialKey: deps.credentialKey!, ...(sheetsReady() ? { sheets: sheetsDeps() } : {}),
    odoo: { post: deps.odooPost ?? publicPost, today: todayIso }, ...(xeroReady() ? { xero: xeroDeps() } : {}), ...(qboReady() ? { quickbooks: qboDeps() } : {}),
    ...(chinaReady('yonyou') ? { yonyou: deps.chinaLedgers!.yonyou! } : {}), ...(chinaReady('kingdee') ? { kingdee: deps.chinaLedgers!.kingdee! } : {}) });
  const SYSTEM_NAME = { sheets: 'Google Sheets', odoo: 'Odoo', xero: 'Xero', quickbooks: 'QuickBooks', ...CHINA_LEDGER_NAME } as const;
  const answerRead = (req: FastifyRequest, reply: FastifyReply, system: 'sheets' | 'odoo' | 'xero' | 'quickbooks' | ChinaLedger, r: Awaited<ReturnType<typeof readConnectedSystem>>) => {
    const locale = localeOf(req);
    if (r.kind === 'read') {
      const counts = { added: r.added, replaced: r.replaced, unchanged: r.unchanged };
      return r.leftThere > 0
        ? flashTo(reply, '/app/books', 'books.flash.readLeftThere', { ...counts, history: r.leftThere, system: SYSTEM_NAME[system] })
        : flashTo(reply, '/app/books', 'books.flash.workbookRead', counts);
    }
    if (r.kind === 'problems') {
      return reply.code(422).type('text/html; charset=utf-8')
        .send(page(req, { title: t(locale, 'books.workbook.refused.title'), active: 'settings',
          ...((system === 'odoo' || system === 'xero') && r.undatedTaxes?.length?{booksPath:'/app/settings/books/country'}:{}),
          bodyHtml: renderWorkbookRefused(locale, r.problems, (system === 'odoo' || system === 'xero') && r.undatedTaxes ? { system, taxes: r.undatedTaxes } : undefined,
            system === 'sheets' && r.beforeBooks ? { ...r.beforeBooks, from: 'sheets' } : undefined) }));
    }
    if (system === 'yonyou' || system === 'kingdee') {
      return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.chinaNotRead', { system: SYSTEM_NAME[system], why: chinaWhy(locale, system, r.reason) });
    }
    if (system === 'xero') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotRead', { why: xeroWhy(locale, r.reason) });
    if (system === 'quickbooks') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotRead', { why: ledgerWhy(locale, 'quickbooks', r.reason) });
    if (system === 'sheets') return flashTo(reply, '/app/settings/books/connections#sheets', r.reason === 'unreachable' ? 'books.flash.notReachable' : 'books.flash.connectAgain');
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooNotRead', { why: t(locale, `books.connection.${r.reason}` as MessageKey, { system: 'Odoo' }) });
  };
  /**
   * C4 — WRITING BACK: the books to the spreadsheet, Nomi's posted entries to Odoo. A conflict is shown and waits —
   * the page lists it and nothing is written over anything (src/books/writeBack.ts).
   */
  const answerWrite = (req: FastifyRequest, reply: FastifyReply, system: 'sheets' | 'odoo' | 'xero' | 'quickbooks' | ChinaLedger, r: WriteResult) => {
    const locale = localeOf(req);
    const back = `/app/settings/books/connections#${system}`;
    if (r.kind === 'written') return flashTo(reply, back, 'books.flash.written', { n: r.count });
    if (r.kind === 'refused') {
      return flashTo(reply, back, 'books.flash.notWritten', { why: system === 'xero' || system === 'quickbooks' ? ledgerWhy(locale, system, r.reason)
        : system === 'yonyou' || system === 'kingdee' ? chinaWhy(locale, system, r.reason)
        : t(locale, `books.connection.${r.reason}` as MessageKey, { system: system === 'odoo' ? 'Odoo' : t(locale, 'books.sheets.title') }) });
    }
    return reply.code(409).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.conflict.title'), active: 'settings',
      bodyHtml: renderWriteConflicts(locale, system, r) }));
  };
  app.post('/app/books/sheets/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    return answerWrite(req, reply, 'sheets', await writeBackSheets(readDeps(), s.businessId));
  });
  app.post('/app/books/odoo/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    return answerWrite(req, reply, 'odoo', await writeBackOdoo(readDeps(), s.businessId));
  });
  app.post('/app/books/sheets/read', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    return answerRead(req, reply, 'sheets', await readConnectedSystem(readDeps(), s.businessId, 'sheets', personOf(s).id));
  });
  /**
   * B4 — THE SHOP'S OWN ODOO. Connect is item 15: the address (a public https one, never a private), the name, the key
   * and the date it ends, tried against Odoo before anything is saved, each wrong one said. Read in: Odoo's entries
   * since the last read (its write date), the rest whole, through the same read-in. Item 14: from 80 days of a key's
   * life the page asks for a new one; on its end, reading stops with that reason and Odoo is not called again. The
   * key is the owner's to delete in Odoo; disconnecting makes Nomi forget it.
   */
  const todayIso = () => new Date().toISOString().slice(0, 10);
  const odooCtx = async (bid: BusinessId) => ({ bookCurrency: await bookCurrencyOf(bid), odoo: { post: deps.odooPost ?? publicPost, today: todayIso } });
  app.post('/app/books/odoo/connect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const locale = localeOf(req);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    const f = (req.body ?? {}) as Record<string, unknown>;
    const field = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).slice(0, 500) : '');
    const odooC = booksConnector('odoo', await odooCtx(bid.value))!;
    const values = { url: field('url'), database: field('database'), key: field('key'), expires: field('expires') };
    const connected = configProblems(odooC.config, values).length > 0 ? { kind: 'refused' as const, reason: 'wrong_credentials' as const } : await odooC.connect(values);
    if (connected.kind === 'refused') {
      return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooRefused', { why: t(locale, `books.connection.${connected.reason}` as MessageKey, { system: 'Odoo' }) });
    }
    await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'odoo', secret: connected.grant!.secret, by: personOf(s).id,
      settings: { url: connected.source.origin, database: connected.source.database }, keyExpiresOn: connected.grant!.expiresAt,
    }));
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooConnected');
  });
  /**
   * Rule 202 — THE SHOP'S OWN YONYOU AND KINGDEE (docs/guides/BOOKS-CHINA-LEDGERS.md). Offered only where this
   * installation switched one on, which the boot refuses until the privacy page names it (recipients.ts). Connect: the
   * keys the shop's administrator made there, tried before anything is saved, each wrong one said. Read in: the chart,
   * customers, suppliers and vouchers, whole each time, through the same read-in. Write: Nomi's posted entries saved
   * there as vouchers, unaudited, for the shop's accountant. Disconnecting makes Nomi forget the key.
   */
  for (const system of CHINA_LEDGERS) {
    const back = `/app/settings/books/connections#${system}`;
    const name = CHINA_LEDGER_NAME[system];
    app.post(`/app/books/${system}/connect`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId);
      const locale = localeOf(req);
      if (!bid.ok || !chinaReady(system)) return flashTo(reply, back, 'books.flash.chinaNotOffered', { system: name });
      const f = (req.body ?? {}) as Record<string, unknown>;
      const field = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).slice(0, 500) : '');
      const c = booksConnector(system, { bookCurrency: await bookCurrencyOf(bid.value), ...readDeps() })!;
      const values = Object.fromEntries(c.config.fields.map((x) => [x.name, field(x.name)]));
      const connected = configProblems(c.config, values).length > 0 ? { kind: 'refused' as const, reason: 'wrong_credentials' as const } : await c.connect(values);
      if (connected.kind === 'refused') return flashTo(reply, back, 'books.flash.chinaRefused', { system: name, why: chinaWhy(locale, system, connected.reason) });
      const src = connected.source as Record<string, string>;
      const settings = system === 'yonyou'
        ? { gateway: src['gateway']!, tokenUrl: src['tokenUrl']!, book: src['book']! }
        : { base: src['base']!, acctId: src['acctId']!, user: src['user']!, book: src['book']! };
      await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
        businessId: bid.value, system, secret: connected.grant!.secret, by: personOf(s).id, settings, keyExpiresOn: null,
      }));
      return flashTo(reply, back, 'books.flash.chinaConnected', { system: name });
    });
    app.post(`/app/books/${system}/read`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      if (!chinaReady(system)) return flashTo(reply, back, 'books.flash.chinaNotOffered', { system: name });
      return answerRead(req, reply, system, await readConnectedSystem(readDeps(), s.businessId, system, personOf(s).id));
    });
    app.post(`/app/books/${system}/write`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      if (!chinaReady(system)) return flashTo(reply, back, 'books.flash.chinaNotOffered', { system: name });
      return answerWrite(req, reply, system, await writeBackChinaLedger(readDeps(), s.businessId, system));
    });
    app.post(`/app/books/${system}/disconnect`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId);
      if (!bid.ok) return flashTo(reply, back, 'books.flash.chinaNotOffered', { system: name });
      await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, system, personOf(s).id));
      return flashTo(reply, back, 'books.flash.chinaDisconnected', { system: name });
    });
  }
  app.post('/app/books/odoo/read', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    return answerRead(req, reply, 'odoo', await readConnectedSystem(readDeps(), s.businessId, 'odoo', personOf(s).id));
  });
  /**
   * C0 (0181) — the owner confirms the day a tax took effect, for a tax its system gave none (Odoo). A tax Nomi already
   * holds from that system moves to that day — unless a posted entry already relies on its present day, which the
   * database refuses (a used version never changes), and the owner is told so.
   */
  app.post('/app/books/taxes/start', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof f['code'] === 'string' ? f['code'] : '';
    const from = typeof f['from'] === 'string' ? f['from'] : '';
    const today = booksToday();
    const system = f['system'] === 'xero' ? 'xero' : f['system'] === 'odoo' ? 'odoo' : null;
    if (!bid.ok || !system || !/^[A-Z0-9_-]{1,12}$/.test(code) || !/^\d{4}-\d{2}-\d{2}$/.test(from) || from > today
        || Number.isNaN(Date.parse(`${from}T00:00:00Z`))) {
      return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.taxStartBad');
    }
    try {
      await withTenantTx(deps.db, bid.value, async (tx) => {
        await sql`insert into tax_start_dates (business_id, system, code, valid_from, confirmed_by) values (${bid.value}::uuid, ${system}, ${code}, ${from}::date, ${personOf(s).id})
          on conflict (business_id, system, code) do update set valid_from = excluded.valid_from, confirmed_by = excluded.confirmed_by, confirmed_at = now()`.execute(tx);
        await sql`update tax_codes set valid_from = ${from}::date where business_id = ${bid.value}::uuid and code = ${code}
          and valid_from = (select min(valid_from) from tax_codes where business_id = ${bid.value}::uuid and code = ${code})`.execute(tx);
      });
    } catch {
      return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.taxStartUsed');
    }
    return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.taxStartSaved', { system: system === 'xero' ? 'Xero' : 'Odoo' });
  });
  /**
   * C1 (item 3) — ENTRIES BY HAND. The list and each entry are the books' to see (the accountant too); drafting,
   * posting, discarding and reversing are the owner's. Every rule is the database's: these routes ask, and say its
   * refusal in the owner's words.
   */
  const entryRefusedWhy = (locale: Locale, r: EntryRefusal) =>
    t(locale, `books.entry.refused.${r.reason}` as MessageKey, { detail: r.detail ?? '' });
  const entryPaper=async(req:FastifyRequest,bid:BusinessId,entryId:string|null)=>{
    const raw=((req.body??{}) as Record<string,unknown>)['paper'];if(raw===undefined)return null;
    if(typeof raw!=='string'||!entryId||!/^[0-9a-f-]{36}$/i.test(raw))return false;
    return withTenantTx(deps.db,bid,async(tx)=>{const p=await paperOf(tx,bid,raw);return p&&(p.entryId===entryId||p.readings.some(r=>r.entryId===entryId))?p:false;});
  };
  const entryFrom=(req:FastifyRequest)=>{const input=(req.method==='GET'?req.query:req.body) as Record<string,unknown>|undefined;return safeBooksReturn(input?.['from']);};
  const entryContext=(req:FastifyRequest)=>{const from=entryFrom(req);return from?{returnHref:from}:{};};
  const entryDestination=(req:FastifyRequest,path:string)=>{const from=entryFrom(req);return from?path+(path.includes('?')?'&':'?')+'from='+encodeURIComponent(from):path;};
  const paperDraftHref=(req:FastifyRequest,paperId:string,entryId:string)=>entryDestination(req,`/app/books/spending/${paperId}/draft?entry=${entryId}`);
  app.get('/app/books/advanced/entries', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listEntries(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.entries.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderEntries(locale, personOf(s), rows)}` }));
  });
  app.get('/app/books/advanced/entries/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.entries.new'), active: 'settings',
      bodyHtml: renderNewEntry(locale, c, {}, [], booksToday(),null,entryContext(req)) }));
  });
  /** A new entry's draft, or (0216 (a)) a draft saved over: one form, one set of checks. */
  const saveEntry = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const editing = (req.params as { id?: string }).id ?? null;
    if (editing !== null && !/^[0-9a-f-]{36}$/i.test(editing)) return reply.callNotFound();
    const paper=await entryPaper(req,bid,editing);if(paper===false)return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (typeof v === 'string') values[k] = v.slice(0, k.startsWith('cf_') ? 600 : 300);
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    const problems: string[] = [];
    // D7 — the custom values, checked as the database checks them, each named by its field.
    const said = (w: { label: string; why: 'bad_field_value' | 'required_field' }) =>
      t(locale, w.why === 'required_field' ? 'books.fields.problem.required' : 'books.fields.problem.value', { label: w.label });
    const entryCustom = customFromForm(c.fields, 'entry', values, ENTRY_CUSTOM);
    problems.push(...entryCustom.wrong.map(said));
    const has = (rows: readonly { id: string }[], id: string | undefined) => !!id && rows.some((r) => r.id === id);
    if (!has(c.journals, values['journal'])) problems.push(t(locale, 'books.entry.problem.journal'));
    const date = values['date'] ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push(t(locale, 'books.entry.problem.date'));
    const label = (values['label'] ?? '').trim();
    if (!label) problems.push(t(locale, 'books.entry.problem.label'));
    const docDate = (values['documentDate'] ?? '').trim();
    if (docDate && !/^\d{4}-\d{2}-\d{2}$/.test(docDate)) problems.push(t(locale, 'books.entry.problem.date'));
    const lines: DraftLine[] = [];
    const figure = (raw: string | undefined, n: number): Decimal | null | 'bad' => {
      const x = (raw ?? '').trim();
      if (!x) return null;
      const r = readTypedAmount(x);
      if (r === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n })); return 'bad'; }
      if (r === null || r === '0') { problems.push(t(locale, 'books.entry.problem.amount', { n })); return 'bad'; }
      return r;
    };
    for (let i = 0; i < formLines(values, ENTRY_FORM_LINES, 'account'); i++) {
      const n = i + 1;
      const account = values[`account${i}`];
      const debit = figure(values[`debit${i}`], n); const credit = figure(values[`credit${i}`], n);
      if (!account && debit === null && credit === null) continue;
      if (!has(c.accounts, account)) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      if (debit === 'bad' || credit === 'bad') continue;
      if ((debit === null) === (credit === null)) { problems.push(t(locale, 'books.entry.problem.oneSide', { n })); continue; }
      const currency = values[`currency${i}`] ?? c.bookCurrency;
      if (!(CURRENCIES as readonly string[]).includes(currency)) { problems.push(t(locale, 'books.entry.problem.amount', { n })); continue; }
      const party = values[`party${i}`] || null; const tax = values[`tax${i}`] || null;
      if ((party && !has(c.parties, party)) || (tax && !has(c.taxCodes, tax))) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      const custom = customFromForm(c.fields, 'line', values, lineCustom(i));
      if (custom.wrong.length > 0) { problems.push(...custom.wrong.map((w) => said({ ...w, label: `${w.label} ${n}` }))); continue; }
      lines.push({ accountId: account!, partyId: party, taxCodeId: tax, currency, debit, credit,
        label: (values[`label${i}`] ?? '').trim() || null, isFx: values[`fx${i}`] === '1', custom: custom.values });
    }
    if (problems.length === 0 && lines.length < 2) problems.push(t(locale, 'books.entry.problem.twoLines'));
    const again = async(list: readonly string[]) => {
      const entry=paper&&editing?await withTenantTx(deps.db,bid,tx=>loadEntry(tx,bid,editing)):null;
      return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:t(locale,editing?'books.draft.editTitle':'books.entries.new'),active:'settings',...(paper?{booksPath:'/app/books/spending'}:{}),bodyHtml:paper&&entry?renderSpendingDraft(locale,personOf(s),paper,entry,c,values,list,booksToday(),{...entryContext(req),previewHref:`/app/books/spending/${paper.id}/preview`}):renderNewEntry(locale,c,values,list,booksToday(),editing,entryContext(req))}));
    };
    if (problems.length > 0) return again(problems);
    const input = { journalId: values['journal']!, date, label, documentRef: (values['documentRef'] ?? '').trim() || null, documentDate: docDate || null, lines,
      custom: entryCustom.values };
    const out = await withTenantTx(deps.db, bid, (tx) => (editing ? redraftEntry(tx, bid, editing, input) : draftEntry(tx, bid, personOf(s).id, input)));
    if (out.kind === 'refused') return again([entryRefusedWhy(locale, out)]);
    if(paper)return flashTo(reply,paperDraftHref(req,paper.id,editing!),'books.flash.draftSaved');
    return editing ? flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${out.id}`), 'books.flash.draftSaved') : reply.redirect(entryDestination(req,`/app/books/advanced/entries/${out.id}`), 303);
  };
  app.post('/app/books/entries', saveEntry);
  app.post('/app/books/entries/:id/edit', saveEntry);
  app.get('/app/books/advanced/entries/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ c: await entryChoices(tx, bid), v: await draftEntryForm(tx, bid, id) }));
    if (!got.v) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.draft.editTitle'), active: 'settings',
      bodyHtml: renderNewEntry(locale, got.c, got.v, [], booksToday(), id, entryContext(req)) }));
  });
  app.get('/app/books/advanced/entries/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const found = await withTenantTx(deps.db, bid, async (tx) => { const c = await entryChoices(tx, bid); return { e: await loadEntry(tx, bid, id), c: c.bookCurrency, fields: c.fields }; });
    if (!found.e) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: found.e.state === 'posted' ? found.e.key : t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderEntry(locale, personOf(s), found.e, booksToday(), found.c, found.fields, entryContext(req))}` }));
  });
  app.post('/app/books/entries/:id/post', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const paper=await entryPaper(req,bid,id);if(paper===false)return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => postEntry(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, paper?paperDraftHref(req,paper.id,id):entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: entryRefusedWhy(localeOf(req), out) });
    return flashTo(reply, paper?paperDraftHref(req,paper.id,id):entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryPosted', { key: out.key });
  });
  app.post('/app/books/entries/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const paper=await entryPaper(req,bid,id);if(paper===false)return reply.callNotFound();
    const done = await withTenantTx(deps.db, bid, (tx) => discardEntry(tx, bid, id));
    return flashTo(reply, paper?paperDraftHref(req,paper.id,id):done ? entryFrom(req)??'/app/books/advanced/entries' : entryDestination(req,`/app/books/advanced/entries/${id}`), done ? 'books.flash.entryDiscarded' : 'books.flash.entryRefused',
      done ? undefined : { why: t(localeOf(req), 'books.entry.refused.not_a_draft', { detail: '' }) });
  });
  app.post('/app/books/entries/:id/reverse', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const date = String(((req.body ?? {}) as Record<string, unknown>)['date'] ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: t(localeOf(req), 'books.entry.problem.date') });
    const out = await withTenantTx(deps.db, bid, (tx) => reverseEntry(tx, bid, id, personOf(s).id, date));
    if (out.kind === 'refused') return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: entryRefusedWhy(localeOf(req), out) });
    return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${out.id}`), 'books.flash.entryReversed', { key: out.key });
  });
  /** C1 (0183) — Nomi's confirmed orders into the books, once each; and the accounts they go to. The owner's. */
  app.get('/app/books/orders', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ orders: await ordersToEnter(tx, bid), a: await booksAccountsOf(tx, bid), c: await entryChoices(tx, bid) }));
    const set = Boolean(got.a.salesJournalId && got.a.receivableAccountId && got.a.salesAccountId);
    // Jury fix E9: a Books work page, lit under Books (it was drawn as a setting).
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.orders.title'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderBooksOrders(locale, got.orders, set, got.c)}` }));
  });
  app.post('/app/books/orders/:id/draft', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const uuid = (k: string) => (typeof f[k] === 'string' && /^[0-9a-f-]{36}$/i.test(f[k] as string) ? (f[k] as string) : null);
    const party = uuid('party');
    const out = party === null ? { kind: 'refused' as const, reason: 'no_customer' as const, detail: null }
      : await withTenantTx(deps.db, bid, (tx) => draftInvoiceFromOrder(tx, bid, id, party, uuid('taxCode'), personOf(s).id));
    if (out.kind === 'drafted') return flashTo(reply, `/app/books/invoices/${out.id}`, 'books.flash.orderDrafted');
    const why = out.reason === 'accounts_not_set' ? t(localeOf(req), 'books.orders.setFirst')
      : out.reason === 'not_an_order' ? t(localeOf(req), 'books.orders.alreadyIn')
      : out.reason === 'no_customer' ? t(localeOf(req), 'books.invoice.problem.customer')
      : out.reason === 'tax_not_found' ? t(localeOf(req), 'books.orders.taxNotFound') : entryRefusedWhy(localeOf(req), out as EntryRefusal);
    return flashTo(reply, '/app/books/orders', 'books.flash.entryRefused', { why });
  });
  // Block 2 PR 5 — the five reports in the owner's words (`src/db/booksOwnerReports.ts`), a page and a spreadsheet each.
  const ownerReportOf=async(tx:Tx,bid:BusinessId,kind:OwnerReportKind,pick:PeriodPick):Promise<OwnerReport>=>{
    const today=booksToday();const period=await periodFor(tx,bid,today,pick);
    switch(kind){
      // Jury fix I10 (rule 144) — the period before, for the comparison beside each figure
      case 'made':return {kind,data:await madeReport(tx,bid,period),before:await madeReport(tx,bid,periodBefore(period,pick))};
      case 'money':return {kind,data:await moneyReport(tx,bid,period),before:await moneyReport(tx,bid,periodBefore(period,pick))};
      case 'tax':return {kind,data:await taxReport(tx,bid,period)};
      case 'customers':return {kind,data:await customersReport(tx,bid,period),before:await customersReport(tx,bid,periodBefore(period,pick))};
      case 'unpaid':return {kind,data:await unpaidReport(tx,bid,today)};
    }
  };
  for(const kind of OWNER_REPORT_KINDS){
    app.get('/app/books/reports/'+kind,async(req,reply)=>{
      const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
      const pick=pickOf(req.query as Record<string,unknown>);
      const got=await withTenantTx(deps.db,bid,async(tx)=>({report:await ownerReportOf(tx,bid,kind,pick),currency:await bookCurrencyOf(bid,tx)}));
      return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,`ownerReport.${kind}` as MessageKey),active:'settings',bodyHtml:renderOwnerReport(locale,got.report,pick,got.currency)}));
    });
    app.get('/app/books/reports/'+kind+'.xlsx',async(req,reply)=>{
      const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
      if(!exportThrottle.allow(`export:${s.businessId}`,Date.now()))return flashTo(reply,'/app/books/reports','data.export.flash.tooMany');
      const pick=pickOf(req.query as Record<string,unknown>);
      const got=await withTenantTx(deps.db,bid,async(tx)=>({report:await ownerReportOf(tx,bid,kind,pick),currency:await bookCurrencyOf(bid,tx)}));
      const sheet=ownerReportSheet(locale,got.report,got.currency);
      return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('content-disposition',`attachment; filename="${kind}-${pickName(pick)}-${booksToday()}.xlsx"`).header('cache-control','no-store').send(xlsxWrite([sheet]));
    });
  }
  for(const kind of ['cash','profit','suppliers','suppliers/entries'] as const)app.get('/app/books/reports/'+kind,async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const scope=booksScopeOf(req),p={page:overviewPageOf(req)};const query=req.query as Record<string,unknown>;
    const state=['review','external','transfer'].find(v=>v===query['state']) as 'review'|'external'|'transfer'|undefined;
    const uuid=(key:string)=>typeof query[key]==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query[key])?query[key]:undefined;
    const party=uuid('party'),account=uuid('account');const filters={...(party?{partyId:party}:{}),...(account?{accountId:account}:{}),unassigned:query['unassigned']==='1'};
    const body=await withTenantTx(deps.db,bid,async(tx)=>{
      const overview=await readBooksOverview(tx,bid,scope);
      if(kind==='profit')return renderBooksProfitReport(locale,overview,await readOverviewProfitEntries(tx,bid,scope.today,p));
      if(kind==='suppliers/entries')return renderBooksSupplierEntries(locale,overview,scope,await readOverviewSupplierEntries(tx,bid,scope,{...p,...filters}),filters);
      const accounts=await overviewAccounts(tx,bid);
      if(kind==='cash')return renderBooksCashReport(locale,overview,scope,accounts,await readOverviewCashEntries(tx,bid,scope,{...p,...(state?{state}:{})}),state?{state}:{});
      return renderBooksSupplierReport(locale,overview,scope,accounts,await readOverviewSuppliers(tx,bid,scope,p));
    });
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.support'),active:'settings',bodyHtml:body}));
  });
  // The settings overhaul (rule 104): the checklist is a card on Books › Overview until its five steps are done, and
  // the menu lists every books setting. This address, which drew both, opens the Overview.
  app.get('/app/settings/books',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/books',302);
  });
  /**
   * ACCOUNTS (rule 104): the posting accounts are chosen by search (the chart written once on the page), the accounts
   * that hold money are a short list whose rows act at once, the chart has its own page. A refusal draws the same
   * page again with everything typed kept and the reason under its field.
   */
  const accountsPage=async(req:FastifyRequest,reply:FastifyReply,bid:BusinessId,status:number,draft:AccountsDraft|null)=>{
    const locale=localeOf(req);
    const c=await withTenantTx(deps.db,bid,async(tx)=>({choices:await entryChoices(tx,bid),accounts:await booksAccountsOf(tx,bid),money:await moneyAccountChoices(tx,bid)}));const where=await kindAndCountryOf(bid);
    return reply.code(status).type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.accounts'),active:'settings',booksPath:'/app/settings/books/accounts',
      bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksAccountsPage(locale,{accounts:c.choices.accounts,journals:c.choices.journals,chosen:c.accounts,money:c.money,cgnc:keepsMoroccanBooks(where),draft})}));
  };
  app.get('/app/settings/books/accounts',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();
    return accountsPage(req,reply,bid,200,null);
  });
  app.get('/app/settings/books/accounts/chart',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
    const c=await withTenantTx(deps.db,bid,(tx)=>entryChoices(tx,bid));
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.country.chart'),active:'settings',booksPath:'/app/settings/books/accounts',bodyHtml:renderBooksChartPage(locale,c.accounts)}));
  });
  // The settings overhaul (rule 104): tax is a section of Country and tax; this address opens it there.
  app.get('/app/settings/books/tax',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/settings/books/country#tax',302);
  });
  app.get('/app/books/reports',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const where=await kindAndCountryOf(bid);
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.reports'),active:'settings',bodyHtml:renderBooksReportsHome(locale,false,keepsMoroccanBooks(where))}));
  });
  // The settings overhaul (rule 104): "Advanced" was a page of two links. Entries and Trial balance are items of the
  // books' sidebar now ("For your accountant"), and this address opens the first of them.
  app.get('/app/books/advanced',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/books/advanced/entries',302);
  });
  app.post('/app/books/settings/accounts', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    const journal = c.journals.some((r) => r.id === str('salesJournal')) ? str('salesJournal') : null;
    // A search field sends the account's number and name (an older form, its id): `picked` reads both. Words that
    // match no account are refused under their field, and nothing is saved.
    const options = c.accounts.map(accountOption);
    const chosen = Object.fromEntries(POSTING_FIELDS.map(([name]) => [name, picked(options, str(name))] as const));
    const errors = Object.fromEntries(POSTING_FIELDS.filter(([name]) => chosen[name] === undefined).map(([name]) => [name, t(localeOf(req), 'setBooks.acc.unknown')] as const));
    if (Object.keys(errors).length > 0) {
      return accountsPage(req, reply, bid, 422, { values: { salesJournal: journal ?? '', ...Object.fromEntries(POSTING_FIELDS.map(([name]) => [name, str(name).trim()] as const)) }, errors });
    }
    const id = (name: string): string | null => chosen[name]?.value ?? null;
    await withTenantTx(deps.db, bid, (tx) => saveBooksAccounts(tx, bid, {
      salesJournalId: journal, receivableAccountId: id('receivable'), salesAccountId: id('sales'),
      fxLossAccountId: id('fxLoss'), fxGainAccountId: id('fxGain') }));
    return flashTo(reply, '/app/settings/books/accounts', 'books.flash.accountsSaved');
  });
  /**
   * 0226 — INVOICES TO CUSTOMERS: the workspace's one switch (`books_settings.invoice_sending`). The owner's alone
   * (`booksMay 'post'`): sending a document to a customer is going live with it, so staff and the accountant read the
   * page and change nothing.
   */
  /**
   * Jury fix I5 (IA-2, IA-M1; rule 144) — the owner turns Books on or off (`businesses.books_area`, 0176). Off deletes
   * nothing. Only the owner: anyone else is not shown the page (with the books off, an accountant is sent to the books'
   * own "off" page by the guard above; staff never see Books).
   */
  app.get(BOOKS_SWITCH_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!personOf(s).isOwner) return reply.callNotFound();
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksOn.nav'), active: 'settings',
      bodyHtml: flashBanner(takeFlash(req, reply)) + renderBooksSwitchPage(locale, booksShown(), (req.query as {from?:string}).from === 'invoice') }));
  });
  app.post(BOOKS_SWITCH_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!personOf(s).isOwner) return flashTo(reply, '/app', 'booksOn.flash.ownerOnly');
    const state = ((req.body ?? {}) as Record<string, unknown>)['state'];
    if (state !== 'on' && state !== 'off') return flashTo(reply, BOOKS_SWITCH_PATH, 'booksOn.flash.ownerOnly');
    await withTenantTx(deps.db, bid, (tx) => sql`update businesses set books_area = ${state === 'on'} where id = ${bid}::uuid`.execute(tx));
    // The rail, the menus and every Books page read the facts: forget them, so the next page says the new state.
    facts.evict(s.businessId);
    const destination = (req.body as {from?:string}).from === 'invoice' ? '/app/books/invoices/new' : '/app/books';
    return flashTo(reply, state === 'on' ? destination : BOOKS_SWITCH_PATH, state === 'on' ? 'booksOn.flash.on' : 'booksOn.flash.off');
  });
  app.get('/app/settings/books/invoices-out', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const [v, logo] = await withTenantTx(deps.db, bid, async (tx) => [await invoiceSettingsOf(tx, bid), await invoiceLogoStamp(tx, bid)] as const);
    const body = renderInvoicesOutPage(locale, v, booksMay(personOf(s), 'post'), undefined, logo);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'side.booksInvoices'), active: 'settings', bodyHtml: flashBanner(takeFlash(req, reply)) + body }));
  });
  app.post('/app/settings/books/invoices-out', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, '/app/settings/books/invoices-out', 'invoice.flash.ownerOnly');
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const on = str('on') === '1';
    // Jury fixes I2–I3 (0267): the terms (0 to 365 days), the payment details (600 characters), the paper, who an order's
    // invoice is for. A form from before these fields (or another client) keeps what is stored.
    const was = await withTenantTx(deps.db, bid, (tx) => invoiceSettingsOf(tx, bid));
    const days = 'termsDays' in f ? Number(str('termsDays')) : was.termsDays;
    const payment = 'paymentDetails' in f ? str('paymentDetails').replace(/\r\n/g, '\n') : was.paymentDetails ?? '';
    if (!Number.isInteger(days) || days < 0 || days > 365 || payment.length > 600) {
      const locale = localeOf(req);
      return reply.code(422).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'side.booksInvoices'), active: 'settings',
        bodyHtml: renderInvoicesOutPage(locale, { ...was, on }, true, t(locale, 'booksSend.settings.problem')) }));
    }
    const paper = 'paper' in f ? (str('paper') === 'a4' || str('paper') === 'letter' ? str('paper') as 'a4' | 'letter' : null) : was.paper;
    const orderTo = 'orderTo' in f ? (str('orderTo') === 'stand_in' ? 'stand_in' as const : 'customer' as const) : was.orderTo;
    await withTenantTx(deps.db, bid, (tx) => saveInvoiceSettings(tx, bid, { on, termsDays: days, paymentDetails: payment || null, paper, orderTo }));
    return flashTo(reply, '/app/settings/books/invoices-out', on === was.on ? 'booksSend.flash.settingsSaved' : on ? 'invoice.flash.switchedOn' : 'invoice.flash.switchedOff');
  });
  /**
   * 0275 (the owner, 2026-12-11: "the customer should be able to upload their logo… so it can be printed on the
   * invoice") — the business's logo: uploaded and removed by the owner on Settings › Books › Invoices; served, signed
   * in, to anyone who may see the books, for the invoice's page. One file, read whole; what it is comes from its bytes.
   */
  app.post('/app/settings/books/invoices-out/logo', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const back = '/app/settings/books/invoices-out#logo';
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, back, 'invoice.flash.ownerOnly');
    let bytes: Buffer | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 2, fileSize: LOGO_MAX_BYTES + 1 } })) {
        if (part.type === 'file') { const got = await part.toBuffer(); if (part.fieldname === 'file') bytes = got; }
      }
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      return flashTo(reply, back, code === 'FST_REQ_FILE_TOO_LARGE' ? 'invoiceLook.logo.flash.too_large' : 'invoiceLook.logo.flash.failed');
    }
    if (!bytes || bytes.length === 0) return flashTo(reply, back, 'invoiceLook.logo.flash.empty');
    const file = bytes;
    const out = await withTenantTx(deps.db, bid, (tx) => saveInvoiceLogo(tx, bid, new Uint8Array(file)));
    return flashTo(reply, back, `invoiceLook.logo.flash.${out}` as MessageKey);
  });
  app.post('/app/settings/books/invoices-out/logo/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const back = '/app/settings/books/invoices-out#logo';
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, back, 'invoice.flash.ownerOnly');
    // Taking off a logo that is already off leaves the invoices as asked: said the same way.
    await withTenantTx(deps.db, bid, (tx) => removeInvoiceLogo(tx, bid));
    return flashTo(reply, back, 'invoiceLook.logo.flash.removed');
  });
  app.get('/app/books/logo', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const logo = await withTenantTx(deps.db, bid, (tx) => invoiceLogoOf(tx, bid));
    // No logo (or no longer one): the place where one is chosen. Only a page that has one draws its address.
    if (!logo) return reply.redirect('/app/settings/books/invoices-out#logo');
    // The address carries when it changed (?v=…): a new logo is a new address, so this one may be kept a long time.
    return reply.type(logo.type).header('cache-control', 'private, max-age=31536000, immutable').header('x-content-type-options', 'nosniff').send(logo.bytes);
  });
  /**
   * C2 (item 5) — INVOICES AND PAYMENTS. The list and each invoice are the books' to see; drafting, issuing,
   * discarding, recording a payment and adding a customer are the owner's. The numbers and every rule are the
   * database's (0184); these routes ask, and say a refusal in the owner's words.
   */
  const invoiceChoices = (bid: BusinessId) => withTenantTx(deps.db, bid, async (tx) => {
    const c = await entryChoices(tx, bid);
    const a = await booksAccountsOf(tx, bid);
    // Jury fix I1 — a sale carries a sales code (never one for purchases), in the version in force today: a rate that
    // changed is offered once, at its new rate (0170's versions; the database still checks the invoice's own day).
    const today = booksToday();
    const taxCodes = (await sql<{ id: string; code: string; label: string; kind: string }>`select id::text as id, code, label, kind from tax_codes
      where business_id = ${bid}::uuid and kind in ('collected', 'exempt') and valid_from <= ${today}::date and (valid_to is null or valid_to > ${today}::date)
      order by code`.execute(tx)).rows;
    const country = (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null;
    // Jury fix I4 (BOOKS-M5) — the catalogue's products, each with its price where it has one, to pick a line from.
    const products = (await sql<{ id: string; name: string; price: string | null; currency: string | null }>`select id::text as id, name,
        price_usd_per_unit::text as price, currency from products where business_id = ${bid}::uuid and is_active order by lower(name) limit 500`.execute(tx)).rows;
    const terms = await invoiceTermsOf(tx, bid);
    // I2 — customers only (a supplier is not invoiced), active, newest-named first by name.
    const parties = (await sql<{ id: string; code: string; name: string; exempt: boolean }>`select id::text as id, code, name, tax_exempt as exempt from parties
      where business_id = ${bid}::uuid and is_active and kind = 'customer' order by lower(name), code`.execute(tx)).rows;
    // Jury fix I9 (BOOKS-9; rule 144) — another currency only where the owner stated a rate into the books' currency:
    // without one the posting is refused (0173), so the form never offers it.
    const rated = (await sql<{ c: string }>`select distinct from_currency as c from owner_rates where business_id = ${bid}::uuid
      and to_currency = ${c.bookCurrency} and from_currency <> ${c.bookCurrency} order by 1`.execute(tx)).rows.map((r) => r.c);
    return { workspace: bid, parties, accounts: c.accounts, taxCodes, bookCurrency: c.bookCurrency, salesAccountId: a.salesAccountId, fields: c.fields, country, products: products.map(p => ({ ...p, price: p.price === null ? null : formPrice(p.price) })), termsDays: terms.days, rated };
  });
  const invoiceRefusedWhy = (locale: Locale, r: { reason: string; detail: string | null }) =>
    r.reason === 'accounts_not_set' ? t(locale, 'books.orders.setFirst')
      : r.reason === 'bank_needed' ? t(locale, 'books.invoice.bankNeeded')
      : r.reason === 'too_much' ? t(locale, 'books.invoice.tooMuch', { owed: r.detail ?? '' })
      : r.reason === 'too_much_refund' ? t(locale, 'books.credit.tooMuchRefund', { owed: r.detail ?? '' })
      : r.reason === 'credit_more_than_left' ? t(locale, 'books.credit.moreThanLeft', { line: r.detail ?? '' })
      : r.reason === 'credit_before_invoice' ? t(locale, 'books.credit.beforeInvoice', { day: r.detail ?? '' })
      : r.reason === 'credit_refused' ? t(locale, 'books.credit.refused')
      : r.reason === 'nothing_to_credit' ? t(locale, 'books.credit.nothing')
      : r.reason === 'not_issued' ? t(locale, 'books.invoice.notIssued')
      : r.reason === 'arrived_missing' ? t(locale, 'books.invoice.arrivedMissing', { currency: r.detail ?? '' })
      : entryRefusedWhy(locale, r as EntryRefusal);
  const invoiceFrom=(req:FastifyRequest):string|undefined=>{const input=(req.method==='GET'?req.query:req.body) as Record<string,unknown>|undefined;return typeof input?.['from']==='string'?invoiceReturnHref(input['from']):undefined;};
  const invoiceContext=(req:FastifyRequest)=>{const from=invoiceFrom(req);return from?{returnHref:from}:{};};
  const invoiceDestination=(req:FastifyRequest,path:string):string=>{const from=invoiceFrom(req);if(!from)return path;const [base,hash]=path.split('#');return base+'?from='+encodeURIComponent(from)+(hash?'#'+hash:'');};
  app.get('/app/books/invoices', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const query=req.query as {q?:unknown;state?:unknown};const q=typeof query.q==='string'?query.q.trim().slice(0,200):'';
    const states=['all','draft','unpaid','overdue','paid','refund_due'] as const;
    const state=states.find(x=>x===query.state)??'all';
    const result = await withTenantTx(deps.db, bid, (tx) => readOverviewInvoices(tx,bid,booksToday(),{q,state,page:overviewPageOf(req)}));
    const href=(n:number)=>'/app/books/invoices?'+new URLSearchParams({q,state,page:String(n)});
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.invoices.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderInvoices(locale,personOf(s),result.rows,{q,state,page:{...result,next:result.next?href(result.next):null,prev:result.prev?href(result.prev):null},returnHref:href(result.page)})}` }));
  });
  app.get('/app/books/invoices/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    // I2 — "New invoice" from a customer's page names them.
    const party = String(((req.query ?? {}) as Record<string, unknown>)['party'] ?? '');
    const c = await invoiceChoices(bid);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.invoices.new'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewInvoice(locale, c, c.parties.some((p) => p.id === party) ? { party } : {}, [], booksToday(), null, invoiceContext(req))}` }));
  });
  /** A new invoice's draft, or (0216 (a)) a draft saved over. */
  /**
   * The invoice form as posted, read ONCE for both of its uses: Save (below) and the total's preview (F18). The same
   * checks in the same order, so a form the preview can total is a form Save's own checks accept, line for line.
   */
  const readInvoiceForm = async (req: FastifyRequest, bid: BusinessId, locale: Locale, preview = false) => {
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries((req.body ?? {}) as Record<string, unknown>)) if (typeof v === 'string') values[k] = v.slice(0, k === 'terms' ? 1100 : 300);
    const c = await invoiceChoices(bid);
    const problems: string[] = [];
    const has = (rows: readonly { id: string }[], id: string | undefined) => !!id && rows.some((r) => r.id === id);
    if (!has(c.parties, values['party'])) problems.push(t(locale, 'books.invoice.problem.customer'));
    /* A day that is on the calendar: the shape alone let 2026-13-45 through to the table, which refused it as an error
       page (the UI correction, Block 2's list). The day is read back from the date it names. */
    const iso = (day: string): boolean => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
      if (!m) return false;
      const at = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      return at.getUTCFullYear() === Number(m[1]) && at.getUTCMonth() === Number(m[2]) - 1 && at.getUTCDate() === Number(m[3]);
    };
    if (!iso(values['issueDate'] ?? '')) problems.push(t(locale, 'books.entry.problem.date'));
    const due = (values['dueDate'] ?? '').trim();
    if (due && (!iso(due) || due < (values['issueDate'] ?? ''))) problems.push(t(locale, 'books.invoice.problem.due'));
    const currency = values['currency'] ?? c.bookCurrency;
    if (!(CURRENCIES as readonly string[]).includes(currency)) problems.push(t(locale, 'books.entry.problem.date'));
    else if (currency !== c.bookCurrency && c.rated && !c.rated.includes(currency)) problems.push(t(locale, 'booksInvoice.noRate', { currency, books: c.bookCurrency }));
    /* A figure the table would refuse is refused HERE, by the table's own rules, with the field named — it used to reach
       the table and come back as an error page (the UI correction's fix rounds, F-5 and R-2). The table is 0184's
       invoice_lines: quantity numeric(18,4) > 0, unit_price numeric(18,4) >= 0, net numeric(18,2). A numeric(18,4)
       column keeps four decimals and fourteen digits before the point, and would ROUND a longer figure: a typed figure
       is never changed without the owner being told (t1r's ruling, 2026-11-13), so a figure with more decimals than
       the column keeps is refused, and one that fits is saved exactly as typed. `price` says which box this is: a
       price may be zero, a quantity may not. */
    const COLUMN_LIMIT = decimal('100000000000000'), NET_LIMIT = decimal('10000000000000000');
    const figure = (raw: string | undefined, n: number, price: boolean): Decimal | null => {
      const r = readTypedAmount((raw ?? '').trim());
      if (r === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n })); return null; }
      if (r === null || (!price && signOf(r) === 0)) { problems.push(t(locale, 'books.entry.problem.amount', { n })); return null; }
      if (signOf(r) < 0) { problems.push(t(locale, price ? 'books.invoice.problem.price' : 'books.invoice.problem.quantity', { n })); return null; }
      if (compareDecimal(roundDecimal(r, 4), r) !== 0) { problems.push(t(locale, price ? 'books.invoice.problem.priceDecimals' : 'books.invoice.problem.quantityDecimals', { n })); return null; }
      if (compareDecimal(r, COLUMN_LIMIT) >= 0) { problems.push(t(locale, price ? 'books.invoice.problem.priceLarge' : 'books.invoice.problem.quantityLarge', { n })); return null; }
      return r;
    };
    const lines: { label: string; quantity: Decimal; unitPrice: Decimal; accountId: string; taxCodeId: string | null; discountPercent: Decimal }[] = [];
    for (let i = 0; i < Math.max(formLines(values, INVOICE_FORM_LINES, 'label'), formLines(values, INVOICE_FORM_LINES, 'product')); i++) {
      const n = i + 1;
      // Jury fix I4 (BOOKS-M5) — a product picked for the line gives its name where none was typed, and its price
      // where none was typed and the product is priced in the invoice's currency.
      const product = c.products.find((p) => p.id === values[`product${i}`]);
      if (product && !(values[`label${i}`] ?? '').trim()) values[`label${i}`] = product.name.slice(0, 200);
      if (product && !(values[`price${i}`] ?? '').trim() && product.price !== null && (product.currency ?? c.bookCurrency) === (values['currency'] ?? c.bookCurrency)) values[`price${i}`] = formPrice(product.price);
      if (product && !(values[`quantity${i}`] ?? '').trim()) values[`quantity${i}`] = '1';
      const label = (values[`label${i}`] ?? '').trim();
      if (!label && !(values[`quantity${i}`] ?? '').trim() && !(values[`price${i}`] ?? '').trim()) continue;
      if (!label) { problems.push(t(locale, 'books.invoice.problem.lineLabel', { n })); continue; }
      // 0184: a line's label is 1 to 200 characters (the box stops at 200; a form sent another way is told so).
      if ([...label].length > 200) { problems.push(t(locale, 'books.invoice.problem.labelLong', { n })); continue; }
      const quantity = figure(values[`quantity${i}`], n, false); const unitPrice = figure(values[`price${i}`], n, true);
      const account = values[`account${i}`]; const tax = values[`tax${i}`] || null;
      if ((!has(c.accounts, account) && !(preview && !account)) || (tax && !has(c.taxCodes, tax))) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      if (quantity === null || unitPrice === null) continue;
      // The line's net is numeric(18,2): sixteen digits before the point, after its own rounding to the cent.
      if (compareDecimal(roundDecimal(mulDecimal(quantity, unitPrice), 2), NET_LIMIT) >= 0) { problems.push(t(locale, 'books.invoice.problem.lineLarge', { n })); continue; }
      // I4 — a discount in percent: from 0 to under 100, two decimals at most (0267's column).
      const rawDiscount = (values[`discount${i}`] ?? '').trim().replace(/\s*%$/, '');
      const discount = rawDiscount === '' ? decimal('0') : readTypedAmount(rawDiscount);
      if (discount === null || discount === 'ambiguous' || signOf(discount) < 0 || compareDecimal(discount, decimal('100')) >= 0 || compareDecimal(roundDecimal(discount, 2), discount) !== 0) {
        problems.push(t(locale, 'booksInvoiceForm.problem.discount', { n })); continue;
      }
      lines.push({ label, quantity, unitPrice, accountId: account ?? '', taxCodeId: tax, discountPercent: discount });
    }
    if (problems.length === 0 && lines.length === 0) problems.push(t(locale, 'books.invoice.problem.noLines'));
    // 0184: the invoice's own label is 200 characters at most.
    if ([...(values['label'] ?? '').trim()].length > 200) problems.push(t(locale, 'books.invoice.problem.noteLong'));
    // I4 — the customer's order number and the terms printed on the invoice (0267's lengths).
    const poNumber = (values['po'] ?? '').trim(); const terms = (values['terms'] ?? '').trim();
    if ([...poNumber].length > 60) problems.push(t(locale, 'booksInvoiceForm.problem.po'));
    if ([...terms].length > 1000) problems.push(t(locale, 'booksInvoiceForm.problem.terms'));
    const pricesIncludeTax = values['pricesIncludeTax'] === '1';
    return { values, c, problems, lines, due, currency, poNumber: poNumber || null, terms: terms || null, pricesIncludeTax };
  };
  const saveInvoice = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const editing = (req.params as { id?: string }).id ?? null;
    if (editing !== null && !/^[0-9a-f-]{36}$/i.test(editing)) return reply.callNotFound();
    const locale = localeOf(req);
    const { values, c, problems, lines, due, currency, poNumber, terms, pricesIncludeTax } = await readInvoiceForm(req, bid, locale);
    const again = (list: readonly string[]) => reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, editing ? 'books.draft.editTitle' : 'books.invoices.new'), active: 'settings', bodyHtml: renderNewInvoice(locale, c, values, list, booksToday(), editing, invoiceContext(req)) }));
    if (problems.length > 0) return again(problems);
    const input = { partyId: values['party']!, issueDate: values['issueDate']!, dueDate: due || null, currency, label: (values['label'] ?? '').trim() || null, lines,
      poNumber, terms, pricesIncludeTax };
    const out = await withTenantTx(deps.db, bid, (tx) => (editing ? redraftInvoice(tx, bid, editing, input) : draftInvoice(tx, bid, personOf(s).id, input)));
    if (out.kind === 'refused') return again([entryRefusedWhy(locale, out)]);
    return editing ? flashTo(reply, invoiceDestination(req,`/app/books/invoices/${out.id}`), 'books.flash.draftSaved') : reply.redirect(invoiceDestination(req,`/app/books/invoices/${out.id}`), 303);
  };
  app.post('/app/books/invoices', saveInvoice);
  /**
   * F18 — THE TOTAL WHILE THE FORM IS FILLED. Reads the form exactly as Save does and answers what Save would store for
   * its lines (`previewInvoiceTotals`: the books' own per-line figures), as a fragment the page puts beside Save.
   * It writes nothing. The same role as Save (`BOOKS_ROUTES`: post). A form Save's checks would send back is "not yet",
   * never a guessed figure; the customer, missing account and dates are Save's to check and do not hold a total back.
   */
  app.post('/app/books/invoices/preview', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = await readInvoiceForm(req, bid, locale, true);
    const lineTrouble = f.lines.length === 0 || f.problems.some((p) => p !== t(locale, 'books.invoice.problem.customer') && p !== t(locale, 'books.entry.problem.date') && p !== t(locale, 'books.invoice.problem.due'));
    const currencyOk = (CURRENCIES as readonly string[]).includes(f.currency);
    reply.header('cache-control', 'no-store').type('text/html; charset=utf-8');
    // Wrapped so the page's script takes exactly this element out of the answer and nothing else.
    const body = (inner: string) => `<div data-total-body>${inner}</div>`;
    if (lineTrouble || !currencyOk) return reply.send(body(renderInvoiceTotal(locale, null)));
    // An exempt customer's collected tax is dropped on save (exemptLines). Show the same amount here.
    const exempt = f.c.parties.some(p => p.id === f.values['party'] && p.exempt);
    const previewLines = exempt ? f.lines.map(line => f.c.taxCodes.some(code => code.id === line.taxCodeId && code.kind === 'collected')
      ? { ...line, taxCodeId: null } : line) : f.lines;
    const sums = await withTenantTx(deps.db, bid, (tx) => previewInvoiceTotals(tx, bid, previewLines, f.pricesIncludeTax));
    const note = f.lines.some(line => !line.taxCodeId) ? `<p class="caption muted">${esc(t(locale, 'booksInvoiceForm.untaxed'))}</p>` : '';
    return reply.send(body(renderInvoiceTotal(locale, { ...sums, currency: f.currency }) + note));
  });
  app.post('/app/books/invoices/:id/edit', saveInvoice);
  app.get('/app/books/invoices/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    // F18 — the draft's figures as the books last saved them, shown beside Save (read, never worked out here).
    const [v, saved] = await withTenantTx(deps.db, bid, async (tx) => [await draftInvoiceForm(tx, bid, id), await loadInvoice(tx, bid, id, booksToday())] as const);
    if (!v) return reply.callNotFound();
    const savedTotal = saved ? savedTotalOf(saved) : undefined;
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.draft.editTitle'), active: 'settings',
      bodyHtml: renderNewInvoice(locale, await invoiceChoices(bid), v, [], booksToday(), id, { ...invoiceContext(req), ...(savedTotal ? { savedTotal } : {}) }) }));
  });
  /**
   * Jury fix I4 (DESIGN-M5) — WHAT THE CUSTOMER RECEIVES: the invoice as its PDF, a draft marked as one. Read by anyone
   * who may read the books; nothing is sent. Where the PDF cannot be drawn (a script its font lacks, too many lines),
   * the page says so instead.
   */
  app.get('/app/books/invoices/:id/document.pdf', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const view = await withTenantTx(deps.db, bid, (tx) => invoicePdfViewOf(tx, bid, id, booksToday(), { draft: true }));
    if (!view) return reply.callNotFound();
    const bytes = invoicePdf(view);
    if (!bytes) return flashTo(reply, `/app/books/invoices/${id}`, 'booksSend.flash.noPdf');
    return reply.header('cache-control', 'no-store').header('content-disposition', `inline; filename="${invoicePdfFilename(view.key || 'draft')}"`)
      .type('application/pdf').send(Buffer.from(bytes));
  });
  app.get('/app/books/invoices/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const v = await loadInvoice(tx, bid, id, booksToday());
      const journals = (await sql<{ id: string; code: string; name: string }>`select id::text as id, code, name from journals
        where business_id = ${bid}::uuid and kind in ('bank', 'cash') order by code`.execute(tx)).rows;
      // 0226 — sending it: the switch, the conversation its order names, and what went before.
      const sendable = v ? await sendableInvoice(tx, bid, id) : null;
      const sending = v ? { on: await invoiceSendingOn(tx, bid), conversationId: sendable?.conversationId ?? null, channel: sendable?.channel ?? null,
        history: await invoiceSendHistory(tx, bid, id), email: sendable?.partyEmail ?? null } : null;
      const paymentLinks=Boolean(deps.stripeConnect)&&(await sql`select 1 from businesses where id=${bid}::uuid and country in ('GB','US') and practice_of is null`.execute(tx)).rows.length>0;
      const links=paymentLinks&&v&&booksMay(personOf(s),'post')?await invoiceLinkState(tx,bid,id):undefined;
      return { v, pay: { journals, accounts: await paymentAccounts(tx, bid) }, sending, paymentLinks, links };
    });
    if (!got.v) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: got.v.key ?? t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderInvoice(locale, personOf(s), got.v, got.pay, booksToday(), {...invoiceContext(req), issuer:await loadBusinessProfile(deps.db,s.businessId), logo:await withTenantTx(deps.db,bid,(tx)=>invoiceLogoStamp(tx,bid)), ...(got.sending ? { sending: got.sending } : {})})}${renderInvoicePaymentDoor(id,locale,booksMay(personOf(s),'post'),!['draft','discarded'].includes(got.v.status),got.paymentLinks,got.links)}` }));
  });
  /**
   * 0226 — SEND THE INVOICE from its page (the owner's alone): the same one path as from the conversation
   * (`sendInvoiceFrom`, below), the owner told the outcome on the invoice's page.
   */
  app.post('/app/books/invoices/:id/send', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const to = invoiceDestination(req, `/app/books/invoices/${encodeURIComponent(id)}#send`);
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, to, 'invoice.flash.ownerOnly');
    const via = String((req.body as { via?: unknown } | undefined)?.via ?? '');
    const key = await sendInvoiceFrom(bid, id, personOf(s).id, via === 'email' || via === 'chat' ? via : undefined);
    return flashTo(reply, to, key);
  });
  app.post('/app/books/invoices/:id/issue', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const out = await withTenantTx(deps.db, bid, (tx) => issueInvoice(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceRefused', { why: invoiceRefusedWhy(localeOf(req), out) });
    return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceIssued', { key: out.key });
  });
  app.post('/app/books/invoices/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const done = await withTenantTx(deps.db, bid, (tx) => discardInvoice(tx, bid, id));
    return done ? flashTo(reply, invoiceFrom(req)??'/app/books/invoices', 'books.flash.invoiceDiscarded')
      : flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceRefused', { why: t(localeOf(req), 'books.entry.refused.not_a_draft', { detail: '' }) });
  });
  /** C2 — a payment in; D1b — a refund out, to a customer owed it back after a credit note. One handler, one rule. */
  const moneyRoute = (refund: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const amount = readTypedAmount(str('amount'));
    const back = (why: string) => flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}#${refund ? 'refund' : 'pay'}`), 'books.flash.invoiceRefused', { why });
    if (amount === 'ambiguous') return back(t(locale, 'books.entry.problem.ambiguous', { n: 1 }));
    if (amount === null || amount === '0') return back(t(locale, 'books.entry.problem.amount', { n: 1 }));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str('paidOn'))) return back(t(locale, 'books.entry.problem.date'));
    // 0216 (c) — what arrived, where it was another currency (whether it was is the invoice's to say)
    const typed = str('arrived') === '' ? null : readTypedAmount(str('arrived'));
    if (typed === 'ambiguous') return back(t(locale, 'books.entry.problem.ambiguous', { n: 1 }));
    const arrived = typed === '0' ? null : typed;
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const journal = (await sql<{ n: number }>`select count(*)::int as n from journals where business_id = ${bid}::uuid and id::text = ${str('journal')} and kind in ('bank', 'cash')`.execute(tx)).rows[0]!.n;
      if (journal !== 1) return { kind: 'refused' as const, reason: 'other' as const, detail: null };
      // The form offers these and no other; the route holds it whatever the browser sent.
      if (!(await paymentAccounts(tx, bid)).some((a) => a.id === str('account'))) return { kind: 'refused' as const, reason: 'bank_needed' as const, detail: null };
      return recordPayment(tx, bid, id, personOf(s).id, { paidOn: str('paidOn'), amount, journalId: str('journal'), accountId: str('account'), refund,
        paid: str('paidIn') === '' ? null : { currency: str('paidIn'), amount: arrived } });
    });
    if (out.kind === 'refused') return back(invoiceRefusedWhy(locale, out));
    return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), refund ? 'books.flash.refundRecorded' : 'books.flash.paymentRecorded');
  };
  app.post('/app/books/invoices/:id/payments', moneyRoute(false));
  app.post('/app/books/invoices/:id/refunds', moneyRoute(true));
  /** D1b — a credit note: drafted from an issued invoice's lines, issued (numbered, posted), or discarded while a draft. */
  const creditForm = async (req: FastifyRequest, reply: FastifyReply, values: Readonly<Record<string, string>>, problems: readonly string[], code = 200,
    editing: { readonly id: string; readonly invoiceId: string } | null = null) => {
    const s = sessionOf(req)!; const bid = bidOf(s)!; const locale = localeOf(req);
    const id = editing?.invoiceId ?? (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ v: await loadInvoice(tx, bid, id, booksToday()), lines: await creditable(tx, bid, id) }));
    if (!got.v || !got.v.key) return reply.callNotFound();
    // F20 fix — no figure is drawn here: one drawn without the script could not follow an edit (the page asks the
    // preview route as it opens instead).
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.credit.new', { invoice: got.v.key }), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewCreditNote(locale, creditInvoiceOf(got.v), got.lines, values, problems, booksToday(), editing?.id ?? null, invoiceContext(req))}` }));
  };
  /**
   * F20 — A CREDIT NOTE'S FORM, READ ONCE: Save and the running total read it here, the same way. Its day, its reason,
   * and each invoice line's quantity given back (qtyN) and price lowered (redN, 0216).
   */
  function readCreditForm(body: unknown, locale: Locale): { values: Record<string, string>; problems: string[]; reason: string; issueDate: string; lines: CreditLineInput[] } {
    const f = (body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (typeof v === 'string') values[k] = v.trim();
    const problems: string[] = [];
    const reason = (values['reason'] ?? '').slice(0, 200);
    if (!reason) problems.push(t(locale, 'books.credit.problem.reason'));
    const issueDate = values['issueDate'] ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) problems.push(t(locale, 'books.entry.problem.date'));
    // each invoice line: a quantity given back (qtyN), a price lowered by an amount (redN, 0216), or both
    const byLine = new Map<number, { quantity: Decimal; reduction: Decimal | null }>();
    for (const [k, v] of Object.entries(values)) {
      const m = /^(qty|red)(\d{1,3})$/.exec(k); if (!m || v === '' || v === '0') continue;
      const q = readTypedAmount(v);
      if (q === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n: Number(m[2]) })); continue; }
      if (q === null) { problems.push(t(locale, 'books.entry.problem.amount', { n: Number(m[2]) })); continue; }
      const n = Number(m[2]); const was = byLine.get(n) ?? { quantity: '0' as Decimal, reduction: null };
      byLine.set(n, m[1] === 'qty' ? { ...was, quantity: q } : { ...was, reduction: q });
    }
    const lines = [...byLine].map(([invoiceLineNo, l]) => ({ invoiceLineNo, ...l }));
    return { values, problems, reason, issueDate, lines };
  }
  /** F20 — a line Save would send back holds the running total; the reason and the day are Save's to check and do not. */
  const creditLineTrouble = (locale: Locale, problems: readonly string[]) =>
    problems.some((p) => p !== t(locale, 'books.credit.problem.reason') && p !== t(locale, 'books.entry.problem.date'));
  app.get('/app/books/invoices/:id/credit-notes/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!bidOf(s) || !/^[0-9a-f-]{36}$/i.test((req.params as { id: string }).id)) return reply.callNotFound();
    return creditForm(req, reply, {}, []);
  });
  /** A credit note's draft against an issued invoice, or (0216 (a), `editing`) a draft saved over. */
  const saveCredit = (editingNote: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const param = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(param)) return reply.callNotFound();
    const draft = editingNote ? await withTenantTx(deps.db, bid, (tx) => draftCreditForm(tx, bid, param)) : null;
    if (editingNote && !draft) return reply.callNotFound();
    const editing = draft ? { id: param, invoiceId: draft.invoiceId } : null;
    const id = editing?.invoiceId ?? param;
    const { values, problems, reason, issueDate, lines } = readCreditForm(req.body, locale);
    if (problems.length > 0) return creditForm(req, reply, values, problems, 422, editing);
    const out = await withTenantTx(deps.db, bid, (tx) => (editing
      ? redraftCreditNote(tx, bid, editing.id, { issueDate, reason, lines })
      : draftCreditNote(tx, bid, personOf(s).id, { invoiceId: id, issueDate, reason, lines })));
    if (out.kind === 'refused') return creditForm(req, reply, values, [invoiceRefusedWhy(locale, out)], 422, editing);
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${out.id}`), editing ? 'books.flash.draftSaved' : 'books.flash.creditDrafted');
  };
  app.post('/app/books/invoices/:id/credit-notes', saveCredit(false));
  /**
   * F20 — THE CREDIT WHILE THE FORM IS FILLED. Reads the form exactly as Save does (`readCreditForm`) and answers what
   * Save would store for its lines (`creditPreview`: Save's own `creditLineFigures` over the invoice's lines as
   * `creditable` reads them) and what that does to what the customer still owes, as a fragment the page puts beside Save.
   * It writes nothing: two reads in the workspace's own transaction. The same role as Save (`BOOKS_ROUTES`: post).
   */
  app.post('/app/books/invoices/:id/credit-notes/preview', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const locale = localeOf(req);
    const f = readCreditForm(req.body, locale);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ v: await loadInvoice(tx, bid, id, booksToday()), lines: await creditable(tx, bid, id) }));
    if (!got.v || !got.v.key || got.v.status === 'draft' || got.v.status === 'discarded') return reply.callNotFound();
    reply.header('cache-control', 'no-store').type('text/html; charset=utf-8');
    return reply.send(`<div data-total-body>${renderCreditTotal(locale, creditLineTrouble(locale, f.problems) ? null : creditPreview(f.lines, got.lines), creditInvoiceOf(got.v))}</div>`);
  });
  app.post('/app/books/credit-notes/:id/edit', saveCredit(true));
  app.get('/app/books/credit-notes/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const draft = await withTenantTx(deps.db, bid, (tx) => draftCreditForm(tx, bid, id));
    if (!draft) return reply.callNotFound();
    return creditForm(req, reply, draft.values, [], 200, { id, invoiceId: draft.invoiceId });
  });
  // Jury fix E10: the credit notes have a list of their own, an entry of Books' menu.
  app.get('/app/books/credit-notes', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listCreditNotes(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.cn.list'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderCreditNotesList(locale, rows)}` }));
  });
  // Jury fix E9: the workbook's own Books page (it was a section of the connections settings).
  app.get('/app/books/workbook', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!bidOf(s)) return reply.callNotFound();
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.workbook.title'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderWorkbookPage(locale, personOf(s))}` }));
  });
  app.get('/app/books/credit-notes/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const c = await loadCreditNote(tx, bid, (req.params as { id: string }).id);
      return { c, v: c ? await loadInvoice(tx, bid, c.invoiceId, booksToday()) : null };
    });
    const c = got.c;
    if (!c) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: c.key ?? t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderCreditNote(locale, personOf(s), c, {...invoiceContext(req), issuer:await loadBusinessProfile(deps.db,s.businessId), logo:await withTenantTx(deps.db,bid,(tx)=>invoiceLogoStamp(tx,bid)), ...(got.v ? { creditInvoice: creditInvoiceOf(got.v) } : {})})}` }));
  });
  app.post('/app/books/credit-notes/:id/issue', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => issueCreditNote(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), 'books.flash.invoiceRefused', { why: invoiceRefusedWhy(localeOf(req), out) });
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), 'books.flash.creditIssued', { key: out.key });
  });
  app.post('/app/books/credit-notes/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const ok = await withTenantTx(deps.db, bid, (tx) => discardCreditNote(tx, bid, id));
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), ok ? 'books.flash.creditDiscarded' : 'books.flash.invoiceRefused', ok ? undefined : { why: t(localeOf(req), 'books.entry.refused.not_a_draft') });
  });
  /**
   * C3 (item 4) — RECONCILIATION. The page is the books' to see; reading a statement in, matching and undoing a match
   * are the owner's. A match is made only here, by a person: the rule only suggests.
   */
  const bankAccountOf = (raw: unknown, accounts: readonly { id: string }[]) => (typeof raw === 'string' && accounts.some((a) => a.id === raw) ? raw : null);
  /**
   * D2 (0189) — CLOSING THE BOOKS: the page is the books' to see (the accountant's too); locking, reopening, opening
   * and closing a year are the owner's, and the database refuses anyone else.
   */
  const closeWhy = (locale: Locale, r: CloseRefusal) => {
    if (r.reason === 'not_clear') {
      const [item, n] = (r.detail ?? ':').split(':');
      return t(locale, 'books.close.refused.not_clear', { item: t(locale, `books.close.item.${item}` as MessageKey), n: n ?? '' });
    }
    return t(locale, `books.close.refused.${r.reason}` as MessageKey, { day: r.detail ?? '' });
  };
  const closeBack = (reply: FastifyReply, out: { kind: string } | CloseRefusal, done: MessageKey, params: Record<string, string | number>, locale: Locale) =>
    out.kind === 'refused' ? flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: closeWhy(locale, out as CloseRefusal) })
      : flashTo(reply, '/app/books/year-end', done, params);
  app.get('/app/books/year-end', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const today = booksToday();
    const asked = (req.query as { month?: unknown }).month;
    const prev = new Date(`${today.slice(0, 7)}-01T12:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const month = typeof asked === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : prev.toISOString().slice(0, 7);
    const end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ state: await closeState(tx, bid), checklist: await closeChecklistFor(tx, bid, end), gaps: await statementGaps(tx, bid, end) }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.close.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderClose(locale, personOf(s), { ...got.state, month, monthEnd: end, checklist: got.checklist, today, statementGaps: got.gaps })}` }));
  });
  app.get('/app/settings/books/starting-balances', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const today = booksToday();
    const asked = (req.query as { month?: unknown }).month;
    const prev = new Date(`${today.slice(0, 7)}-01T12:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const month = typeof asked === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : prev.toISOString().slice(0, 7);
    const end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ state: await closeState(tx, bid), checklist: await closeChecklistFor(tx, bid, end), sb: await startingBalancesOf(tx, bid) }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksArea.opening'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderStartingBalances(locale, personOf(s), { ...got.state, today }, got.sb)}` }));
  });
  // Jury fix I7 (BOOKS-12, 0269; rule 144) — the starting balances posted as the opening entry, or "started with nothing".
  app.post('/app/books/closing/starting-balances', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const money: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (k.startsWith('m_') && typeof v === 'string') money[k.slice(2)] = v;
    const out = await withTenantTx(deps.db, bid, (tx) => postStartingBalances(tx, bid, personOf(s).id, { money,
      receivable: str('receivable'), payable: str('payable'), payableAccount: str('payableAccount'), loans: str('loans'), loansAccount: str('loansAccount'), equityAccount: str('equityAccount') }));
    const back = '/app/settings/books/starting-balances#balances';
    if (out.kind === 'posted') return flashTo(reply, back, 'booksStart.flash.posted', { key: out.key });
    const why = out.kind === 'bad' ? t(locale, `booksStart.why.${out.why}` as MessageKey) : t(locale, 'booksStart.why.refused', { reason: out.reason });
    return flashTo(reply, back, 'booksStart.flash.bad', { why });
  });
  app.post('/app/books/closing/start-nothing', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    await withTenantTx(deps.db, bid, (tx) => startWithNothing(tx, bid, personOf(s).id));
    return flashTo(reply, '/app/settings/books/starting-balances#balances', 'booksStart.flash.none');
  });
  const closeForm = (req: FastifyRequest) => {
    const f = (req.body ?? {}) as Record<string, unknown>;
    return (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
  };
  const isDayStr = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  app.post('/app/books/closing/lock', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('day'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    const out = await withTenantTx(deps.db, bid, (tx) => lockTo(tx, bid, str('day'), personOf(s).id));
    return closeBack(reply, out, 'books.flash.locked', { day: show.dateYear(locale, new Date(`${str('day')}T12:00:00Z`)) }, locale);
  });
  app.post('/app/books/closing/reopen', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const day = str('day') === '' ? null : str('day');
    if (day !== null && !isDayStr(day)) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    if (!/^[0-9a-f-]{36}$/i.test(str('year'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.not_open') });
    // D10 — the year's own lock, moved back; the database refuses it below the start or past Avis 24's ceiling
    const out = await withTenantTx(deps.db, bid, (tx) => reopenTo(tx, bid, str('year'), day, personOf(s).id, str('reason').slice(0, 300)));
    return closeBack(reply, out, 'books.flash.reopened', {}, locale);
  });
  /** D10 (0211) — the books begin: once, the day and the period length, the owner's (the database's rule). */
  app.post('/app/books/closing/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('day'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    const length = str('length') === 'quarter' ? 'quarter' : 'month';
    // A start day in a month that is locked the moment the books begin (Avis 24's periods, rule 144) would leave the
    // starting balances nowhere to go: a locked month is never written (the owner, 2026-12-09). Refused whole — the
    // start is rolled back — with the plain way out: the first open month.
    const LOCKED = Symbol('locked');
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const r = await startBooks(tx, bid, str('day'), length, personOf(s).id);
      if (r.kind === 'done' && await dayLocked(tx, bid, str('day'))) throw LOCKED;
      return r;
    }).catch((e: unknown) => { if (e === LOCKED) return null; throw e; });
    if (out === null) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'booksStart.startLocked') });
    return closeBack(reply, out, 'books.flash.booksStarted', { day: show.dateYear(locale, new Date(`${str('day')}T12:00:00Z`)) }, locale);
  });
  app.post('/app/books/closing/open-year', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('startsOn')) || !isDayStr(str('endsOn'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.bad_year') });
    const out = await withTenantTx(deps.db, bid, (tx) => openYear(tx, bid, str('startsOn'), str('endsOn')));
    return closeBack(reply, out, 'books.flash.yearOpened', {}, locale);
  });
  app.post('/app/books/closing/journal', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid, (tx) => addClosingJournal(tx, bid, t(locale, 'books.close.journalName')));
    return closeBack(reply, out, 'books.flash.journalAdded', {}, locale);
  });
  /** 0216 (f) — the opening entry's own journal (AN), for a chart that has none. */
  app.post('/app/books/closing/opening-journal', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid, (tx) => addOpeningJournal(tx, bid, t(locale, 'books.close.openingName')));
    return closeBack(reply, out, 'books.flash.journalAdded', {}, locale);
  });
  app.post('/app/books/closing/year', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
    if (!uuid(str('year')) || !uuid(str('result')) || !uuid(str('journal'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.other') });
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const y = (await sql<{ s: string; e: string }>`select starts_on::text as s, ends_on::text as e from fiscal_years where business_id = ${bid}::uuid and id = ${str('year')}::uuid`.execute(tx)).rows[0];
      if (!y) return { kind: 'refused' as const, reason: 'not_open' as const, detail: null };
      return closeYear(tx, bid, { yearId: str('year'), resultAccountId: str('result'), journalId: str('journal'), by: personOf(s).id,
        label: t(locale, 'books.close.entryLabel', { from: y.s, to: y.e }), ref: `CLOSE-${y.e}` });
    });
    return closeBack(reply, out, 'books.flash.yearClosed', {}, locale);
  });
  /**
   * D3 (item 2) — THE ACCOUNTANT PACK for a period: the trial balance, the journal, the general ledger and the tax
   * by code, one workbook; each sheet prints whose books, the period, when and by what, and its page numbers.
   */
  app.get('/app/books/pack.xlsx', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books/trial-balance', 'data.export.flash.tooMany');
    const locale = localeOf(req);
    const q = req.query as { from?: unknown; to?: unknown };
    const day = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    const made = new Date();
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const period = day(q.from) && day(q.to) && q.from <= q.to ? { from: q.from as string, to: q.to as string } : await defaultPeriod(tx, bid, booksToday());
      return { period, trial: await trialBalanceOf(tx, bid, period), data: await packData(tx, bid, period),
        entity: (await sql<{ n: string }>`select name as n from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.n ?? '',
        currency: (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c };
    });
    const w = (k: string) => t(locale, k as MessageKey);
    const words: PackWords = {
      sheets: { about: w('books.pack.sheet.about'), trial: w('books.trial.title'), journal: w('books.pack.sheet.journal'), ledger: w('books.pack.sheet.ledger'), tax: w('books.pack.sheet.tax') },
      about: { entity: w('books.pack.about.entity'), period: w('books.pack.about.period'), made: w('books.pack.about.made'), software: w('books.pack.about.software'),
        currency: w('books.pack.about.currency'), note: w('books.pack.about.note') },
      col: { journal: w('books.entry.journal'), journalName: w('books.pack.col.journalName'), number: w('books.entry.number'), date: w('books.entry.date'),
        document: w('books.entry.document'), documentDate: w('books.entry.documentDate'), account: w('books.entry.account'), accountName: w('books.pack.col.accountName'),
        party: w('books.entry.party'), partyName: w('books.pack.col.partyName'), label: w('books.entry.label'), debit: w('books.entry.debit'), credit: w('books.entry.credit'),
        currency: w('books.entry.currency'), foreign: w('books.pack.col.foreign'), posted: w('books.pack.col.posted'), balance: w('books.pack.col.balance'),
        openingDebit: w('books.pack.col.openingDebit'), openingCredit: w('books.pack.col.openingCredit'), periodDebit: w('books.pack.col.periodDebit'),
        periodCredit: w('books.pack.col.periodCredit'), closingDebit: w('books.pack.col.closingDebit'), closingCredit: w('books.pack.col.closingCredit'),
        code: w('books.party.code'), rate: w('books.pack.col.rate'), kind: w('books.pack.col.kind'), base: w('books.pack.col.base'), tax: w('books.pack.col.tax') },
      opening: w('books.pack.opening'), closing: w('books.pack.closing'), total: w('books.entry.total'), earlier: w('books.trial.earlier'), taxAccounts: w('books.pack.taxAccounts'),
    };
    const commit = readDeployment(process.env, made, 0).commit;
    const software = `Nomi · ${commit ? `build ${commit}` : 'local build'} · schema ${REQUIRED_SCHEMA_VERSION}`;
    const madeAt = `${made.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    const sheets = accountantPack({ entity: got.entity, from: got.period.from, to: got.period.to, madeAt, software, currency: got.currency,
      trial: got.trial, lines: got.data.lines, taxes: got.data.taxes, taxAccounts: got.data.taxAccounts }, words);
    const file = xlsxWrite(sheets.map((sh) => ({ name: sh.name.slice(0, 31), rows: sh.rows,
      print: { left: got.entity, centre: sh.title, right: `${got.period.from} – ${got.period.to}`, footLeft: `${software} · ${madeAt}` } })));
    return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="accountant-pack-${got.period.from}-${got.period.to}.xlsx"`)
      .header('cache-control', 'no-store').send(file);
  });
  /**
   * D6 (item 7; 0191) — THE BOOKS' PAPERS: kept sealed in the workspace's residency (A4), read on request where a reader
   * is configured (each read one of the day's photo reads), and drafted from — once, by the owner, never posted here.
   */
  const PAPER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
  type PaperType = (typeof PAPER_TYPES)[number];
  const looksLike = (b: Buffer, mt: PaperType) => mt === 'application/pdf' ? b.subarray(0, 5).toString('latin1') === '%PDF-'
    : mt === 'image/png' ? b.subarray(0, 4).toString('hex') === '89504e47' : mt === 'image/jpeg' ? b.subarray(0, 2).toString('hex') === 'ffd8'
    : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP';
  app.get('/app/books/spending', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const asked=(req.query as {state?:unknown}).state;
    const states=['pending','unread','problem','ready','draft','posted','set_aside'] as const;const state=states.find(x=>x===asked);
    // 0227 (Block 2 PR 3) — the owner's spending book above the papers: what waits for a tick, a bill, what is unpaid, the schedule, the categories.
    const book = asked==='history' ? '' : await withTenantTx(deps.db, bid, async (tx) => {
      const today = await spendingToday(tx, bid);
      const monthFrom = `${today.slice(0, 7)}-01`;
      const choices = await spendingChoices(tx, bid);
      // 0238 — "Record as a cost" from Results: the form filled from Meta's figure, marked estimated. The owner's only.
      const ads = booksMay(personOf(s), 'post') ? adsAsked((req.query as { ads?: unknown }).ads) : null;
      const offer = ads ? await recordOffer(tx, bid, ads.month, ads.platform) : null;
      let prefill: BillPrefill | undefined;
      if (ads && offer && offer !== 'recorded') {
        const place = placeName('en', offer.platform);
        const sameCurrency = offer.currency === choices.bookCurrency;
        const typed = readTypedAmount(offer.amount);
        const exact = sameCurrency && typed !== null && typed !== 'ambiguous' && typed === parseDecimal(offer.amount);
        const last = monthDays(offer.month)!.last;
        prefill = { ads: `${offer.month}.${offer.platform}`, label: t('en', 'adSpend.prefill.label', { platform: place, month: offer.month }),
          date: last < today ? last : today, gross: exact ? offer.amount : null,
          notes: [t(locale, 'adSpend.prefill.estimated', { platform: place, month: offer.month, amount: ((m) => (m ? show.money(locale, m) : `${offer.currency} ${offer.amount}`))(moneyFromRow(offer.amount, offer.currency)) }),
            ...(sameCurrency ? [] : [t(locale, 'adSpend.prefill.otherCurrency', { currency: offer.currency, books: choices.bookCurrency })])] };
      }
      // F23 fix — "Record it as a cost" from a bank line nothing matched: the form filled from the line's own date,
      // words and amount, paid from its account, so the bill's entry is matched to the line as it is recorded (Block 5).
      // Only money out, only a line still open, only from an account the bill can be paid from; anything else is the
      // plain form. The owner's only.
      const q = req.query as { bankLine?: unknown; account?: unknown; seen?: unknown };
      const uuidOf = (x: unknown) => (typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x) ? x : null);
      const bankLine = !ads && booksMay(personOf(s), 'post') ? uuidOf(q.bankLine) : null;
      const bankAccount = bankLine ? uuidOf(q.account) : null;
      if (bankLine && bankAccount && choices.payAccounts.some((a) => a.id === bankAccount)) {
        const [l] = await openLines(tx, bid, bankAccount, bankLine);
        if (l && signOf(l.amount) < 0) {
          const gross = String(l.amount).replace(/^-/, '');
          const sameCurrency = l.currency === choices.bookCurrency;
          // a form sent back after a refusal keeps the count it was first drawn with, so a stale form stays stale
          const seen = typeof q.seen === 'string' && /^\d{1,6}$/.test(q.seen) ? Number(q.seen) : await lineMatchCount(tx, bid, l.id);
          prefill = { bank: { line: l.id, account: bankAccount, seen }, label: (l.wording ?? '').slice(0, 200), date: l.bookedOn, gross: sameCurrency ? gross : null,
            notes: [t(locale, sameCurrency ? 'booksSpending.fromBank.note' : 'booksSpending.fromBank.noteOther', { date: booksDay(locale, l.bookedOn), amount: ((m) => (m ? show.money(locale, m) : `${l.currency} ${gross}`))(moneyFromRow(gross, l.currency)) }),
              ...(sameCurrency ? [] : [t(locale, 'booksSpending.fromBank.otherCurrency', { currency: l.currency, books: choices.bookCurrency })])] };
        }
      }
      return renderSpendingBook(locale, personOf(s), { today, monthFrom, proposals: await waitingProposals(tx, bid), unpaid: await unpaidBills(tx, bid), recurring: await listRecurring(tx, bid), spentThisMonth: await spentBetween(tx, bid, monthFrom, today), ...(prefill ? { prefill } : {}) }, choices);
    });
    // F24 (UI correction, Block 5) — the page's title first, the spending book under it, then the receipts.
    const body=asked==='history'?renderBooksHistory(locale,await withTenantTx(deps.db,bid,tx=>readOverviewHistoryPapers(tx,bid,{page:overviewPageOf(req)}))):renderSpending(locale,personOf(s),await withTenantTx(deps.db,bid,tx=>readOverviewPapers(tx,bid,{page:overviewPageOf(req),...(state?{state}:{})})),Boolean(deps.documents),{...(state?{state}:{}),returnHref:req.url,book});
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.papers.title'), active: 'settings',bodyHtml:flashBanner(takeFlash(req,reply))+(asked==='history'?book:'')+body}));
  });

  // ── 0227 · the spending book's writes (the owner's, `booksMay 'post'`) ───────────────────────────────────────────
  const spendingOwner = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) { void reply.redirect('/login'); return null; }
    const bid = bidOf(s); if (!bid) { void reply.callNotFound(); return null; }
    if (!booksMay(personOf(s), 'post')) { void flashTo(reply, '/app/books/spending', 'staff.notAllowed'); return null; }
    return { s, bid };
  };
  const spendingWhy = (locale: Locale, out: { kind: 'refused'; reason: string; detail: string | null } | EntryRefusal): string =>
    out.reason === 'choices' || out.reason === 'supplier' || out.reason === 'pay_account' || out.reason === 'ref_and_no_number' || out.reason === 'noref_typed' ? t(locale, `booksSpending.refused.${out.reason}` as MessageKey)
    : out.reason === 'tax_account' ? t(locale, 'booksSpending.refused.tax_account', { code: out.detail ?? '' })
    : entryRefusedWhy(locale, out as EntryRefusal);
  app.post('/app/books/spending/bills', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    // Block 5 — a uuid's own shape, in lower case: 36 dashes passed the old test and broke the line's lookup (a 500),
    // and an upper-case account id recorded the bill, then went to a bank page that compares ids exactly (a 404).
    const uuid = (k: string) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str(k)) ? str(k).toLowerCase() : null);
    const gross = readTypedAmount(str('gross'));
    const date = dayOf(str('date'));
    // F23 fix — the bank line a bill is recorded from, when it came from one (see the redirects below).
    const fromBank = typeof f['ads'] !== 'string' && uuid('bankLine') && uuid('bankAccount') ? { line: uuid('bankLine')!, account: uuid('bankAccount')! } : null;
    const seenIn = /^\d{1,6}$/.test(str('bankSeen')) ? Number(str('bankSeen')) : null;
    const billForm = fromBank ? `/app/books/spending?${new URLSearchParams({ bankLine: fromBank.line, account: fromBank.account, ...(seenIn === null ? {} : { seen: String(seenIn) }) })}#bill` : '/app/books/spending#bill';
    // Block 5 — the line first: a form whose line was matched (or matched and set aside) while it was open is told so
    // before any typo of its own, never sent back to a form that hides it. Checked again under the lock below.
    const before = fromBank ? await withTenantTx(deps.db, got.bid, (tx) => lineForBill(tx, got.bid, fromBank.account, fromBank.line, seenIn)) : null;
    if (before === 'matched') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}`, 'booksSpending.flash.lineMatched');
    if (before === 'changed') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}#bank-line-${fromBank!.line}`, 'booksSpending.flash.lineChanged');
    if (gross === null || gross === 'ambiguous' || signOf(gross) <= 0 || !date) return flashTo(reply, billForm, 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.amount') });
    const noNumber = str('noref') === '1';
    // 0238 — a bill from "Record as a cost": the same writer, then the link in the same transaction, so the month and
    // placement are never offered (or recorded) twice. An offer already recorded, or gone, posts nothing.
    const ads = typeof f['ads'] === 'string' && str('ads') !== '' ? adsAsked(str('ads')) : undefined;
    if (ads === null) return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recordRefused');
    // Block 5 — every "none" of the form sends an empty value, so a chosen field that is not an id was made by hand:
    // refused, never read as "none" (a garbled tax code would otherwise post the bill untaxed).
    if (['supplier', 'tax', 'category', 'account', 'payFrom'].some((k) => str(k) !== '' && uuid(k) === null))
      return flashTo(reply, ads ? `/app/books/spending?ads=${encodeURIComponent(`${ads.month}.${ads.platform}`)}#bill` : billForm, 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.choices') });
    // Block 5 — the line must be this workspace's, on that account: a line it does not hold (another workspace's, or
    // gone) makes this a plain bill, back to Spending, never a redirect to a bank page that is not there. A line that was
    // matched while the form was open is refused: its money is already in the books, and a bill would count it twice.
    let backToLine = false;
    const out = await withTenantTx(deps.db, got.bid, async (tx) => {
      const line = fromBank ? await lineForBill(tx, got.bid, fromBank.account, fromBank.line, seenIn) : null;
      if (line === 'matched') return { kind: 'line_matched' as const };
      if (line === 'changed') return { kind: 'line_changed' as const };
      backToLine = line === 'open';
      let offer: Awaited<ReturnType<typeof recordOffer>> = null;
      if (ads) {
        await lockAdRecord(tx, got.bid);
        offer = await recordOffer(tx, got.bid, ads.month, ads.platform);
        if (!offer || offer === 'recorded') return { kind: 'ads_refused' as const };
      }
      const r = await recordBill(tx, got.bid, personOf(got.s).id, { date, label: str('label'), documentRef: str('ref'), noNumber, gross, supplierId: uuid('supplier'), newSupplier: str('newSupplier') || null,
        taxCodeId: uuid('tax'), categoryId: uuid('category'), accountId: uuid('account'), payFromAccountId: uuid('payFrom') });
      if (r.kind === 'posted' && offer) await linkRecorded(tx, got.bid, offer, r.billId, personOf(got.s).id);
      // Block 5 (the owner's choice, 2026-11-21) — recorded from an open line, the bill is matched to it in the same
      // step, so the line can never be matched again to a second entry for the same money.
      if (r.kind === 'posted' && fromBank && backToLine)
        return { ...r, matched: await matchBillToLine(tx, got.bid, personOf(got.s).id, fromBank.line, fromBank.account, r.entryId) };
      return r;
    });
    if (out.kind === 'ads_refused') return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recordRefused');
    if (out.kind === 'line_matched') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}`, 'booksSpending.flash.lineMatched');
    if (out.kind === 'line_changed') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}#bank-line-${fromBank!.line}`, 'booksSpending.flash.lineChanged');
    if (out.kind === 'posted' && ads) return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recorded', { key: out.key });
    // F23 fix — a bill recorded from a bank line goes back to the bank page: matched to the line, or, when it could not
    // be (paid from another account, another amount), to the line, still open. A refused one goes back to the filled form.
    if (fromBank && backToLine && out.kind === 'posted' && 'matched' in out && out.matched)
      return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank.account })}#bank-matched`, noNumber ? 'booksSpending.flash.billMatchedNoRef' : 'booksSpending.flash.billMatched', { key: out.key, ref: out.documentRef });
    if (fromBank && backToLine) return out.kind === 'posted'
      ? flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank.account })}#bank-line-${fromBank.line}`, noNumber ? 'booksSpending.flash.billPostedNoRef' : 'booksSpending.flash.billPosted', { key: out.key, ref: out.documentRef })
      : flashTo(reply, billForm, 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
    return out.kind === 'posted' ? flashTo(reply, '/app/books/spending#unpaid', noNumber ? 'booksSpending.flash.billPostedNoRef' : 'booksSpending.flash.billPosted', { key: out.key, ref: out.documentRef })
      : flashTo(reply, ads ? `/app/books/spending?ads=${encodeURIComponent(`${ads.month}.${ads.platform}`)}#bill` : '/app/books/spending#bill', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
  });
  app.post('/app/books/spending/bills/:id/pay', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const f = (req.body ?? {}) as Record<string, string | undefined>;
    const date = dayOf(String(f['date'] ?? '')); const account = String(f['account'] ?? '');
    if (!date || !/^[0-9a-f-]{36}$/i.test(account) || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.pay_account') });
    const out = await withTenantTx(deps.db, got.bid, (tx) => payBill(tx, got.bid, personOf(got.s).id, id, account, date));
    return out.kind === 'posted' ? flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.paid', { key: out.key })
      : flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
  });
  app.post('/app/books/spending/categories', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const f = (req.body ?? {}) as Record<string, string | undefined>;
    const account = String(f['account'] ?? '');
    const r = /^[0-9a-f-]{36}$/i.test(account) ? await withTenantTx(deps.db, got.bid, (tx) => addCategory(tx, got.bid, String(f['name'] ?? ''), account)) : 'refused';
    return flashTo(reply, '/app/books/spending#categories', r === 'added' ? 'booksSpending.flash.categoryAdded' : 'booksSpending.flash.categoryRefused');
  });
  app.post('/app/books/spending/categories/:id/archive', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const id = (req.params as { id: string }).id;
    const ok = /^[0-9a-f-]{36}$/i.test(id) && await withTenantTx(deps.db, got.bid, (tx) => archiveCategory(tx, got.bid, id));
    return flashTo(reply, '/app/books/spending#categories', ok ? 'booksSpending.flash.categoryRemoved' : 'booksSpending.flash.categoryRefused');
  });
  app.post('/app/books/spending/recurring', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const uuid = (k: string) => (/^[0-9a-f-]{36}$/i.test(str(k)) ? str(k) : null);
    const amount = readTypedAmount(str('amount')); const firstOn = dayOf(str('firstOn')); const every = str('every');
    if (amount === null || amount === 'ambiguous' || signOf(amount) <= 0 || !firstOn || !isEvery(every)) return flashTo(reply, '/app/books/spending#recurring', 'booksSpending.flash.recurringRefused');
    const r = await withTenantTx(deps.db, got.bid, (tx) => addRecurring(tx, got.bid, personOf(got.s).id, { label: str('label'), amount, every, firstOn, taxCodeId: uuid('tax'), categoryId: uuid('category'),
      accountId: uuid('account'), supplierId: uuid('supplier'), newSupplier: str('newSupplier') || null, payFromAccountId: uuid('payFrom') }));
    return flashTo(reply, '/app/books/spending#recurring', r === 'added' ? 'booksSpending.flash.recurringAdded' : 'booksSpending.flash.recurringRefused');
  });
  app.post('/app/books/spending/recurring/:id/archive', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const id = (req.params as { id: string }).id;
    const ok = /^[0-9a-f-]{36}$/i.test(id) && await withTenantTx(deps.db, got.bid, (tx) => archiveRecurring(tx, got.bid, id));
    return flashTo(reply, '/app/books/spending#recurring', ok ? 'booksSpending.flash.recurringStopped' : 'booksSpending.flash.recurringRefused');
  });
  for (const decision of ['post', 'skip'] as const) {
    app.post(`/app/books/spending/proposals/:id/${decision}`, async (req, reply) => {
      const got = await spendingOwner(req, reply); if (!got) return reply;
      const locale = localeOf(req);
      const id = (req.params as { id: string }).id;
      if (!/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.proposalGone');
      const out = await withTenantTx(deps.db, got.bid, (tx) => decideProposal(tx, got.bid, personOf(got.s).id, id, decision));
      if (out.kind === 'skipped') return flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.skipped');
      if (out.kind === 'posted') return flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billPosted', { key: out.key });
      return out.reason === 'choices' && out.detail === null && decision === 'post'
        ? flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) })
        : flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.proposalGone');
    });
  }
  app.post('/app/books/papers', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!deps.documents) return flashTo(reply, '/app/books/spending', 'books.flash.paperRefused');
    let got: { bytes: Buffer; mt: string; name: string } | null = null;
    try { const f = await req.file(); if (f) got = { bytes: await f.toBuffer(), mt: f.mimetype, name: f.filename || 'paper' }; } catch { got = null; }
    const mt = got && (PAPER_TYPES as readonly string[]).includes(got.mt) ? (got.mt as PaperType) : null;
    if (!got || !mt || got.bytes.length === 0 || !looksLike(got.bytes, mt)) return flashTo(reply, '/app/books/spending', 'books.flash.paperRefused');
    const stored = await withTenantTx(deps.db, bid, (tx) => deps.documents!.put(tx, { businessId: bid, name: got!.name.slice(0, 200), mediaType: mt, bytes: got!.bytes, by: personOf(s).id }));
    return flashTo(reply, `/app/books/spending/${stored.id}`, 'books.flash.paperKept');
  });
  const paperChoices = async (tx: Tx, bid: string): Promise<PaperChoices> => {
    const c = await entryChoices(tx, bid);
    const one = async (q: ReturnType<typeof sql<{ id: string }>>) => (await q.execute(tx)).rows[0]?.id ?? null;
    return {
      journals: c.journals, accounts: c.accounts,
      parties: (await sql<{ id: string; code: string; name: string }>`select id::text as id, code, name from parties where business_id = ${bid}::uuid
        and is_active and kind in ('supplier', 'other') order by code`.execute(tx)).rows,
      taxCodes: (await sql<{ id: string; code: string; label: string; rate: string }>`select id::text as id, code, label, rate::text as rate from tax_codes where business_id = ${bid}::uuid
        and kind = 'deductible' order by code`.execute(tx)).rows,
      // Jury fix I8 (BOOKS-M14; rule 144) — what a read receipt proposes: each supplier's most-used cost account on its
      // posted entries. A proposal only: the owner still chooses, and nothing read is posted from the page.
      supplierAccounts: Object.fromEntries((await sql<{ party: string; account: string }>`select distinct on (p.party) p.party::text as party, x.account_id::text as account
          from (select distinct l.entry_id, l.party_id as party from journal_lines l join journal_entries e on e.id = l.entry_id
                 where e.business_id = ${bid}::uuid and e.state = 'posted' and l.party_id is not null) p
          join journal_lines x on x.entry_id = p.entry_id join accounts a on a.id = x.account_id and a.kind = 'expense'
         group by p.party, x.account_id order by p.party, count(*) desc, x.account_id`.execute(tx)).rows.map((r) => [r.party, r.account])),
      // the suppliers' account of the workspace's chart: Morocco's 4411, the UK / US 2000, France's 401, Spain's 400, China's 2202 (as Spending's bills do)
      payableDefault: await one(sql<{ id: string }>`select id::text as id from accounts where business_id = ${bid}::uuid and is_active
          and code in ('4411', '2000', '401', '400', '2202') order by case code when '4411' then 0 else 1 end limit 1`),
      purchasesDefault: await one(sql<{ id: string }>`select id::text as id from journals where business_id = ${bid}::uuid and kind = 'purchases' order by code limit 1`),
    };
  };
  app.get('/app/books/spending/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id=(req.params as {id:string}).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ p: await paperOf(tx, bid, id), c: await paperChoices(tx, bid), work:await readOverviewPaper(tx,bid,id) }));
    if (!got.p) return reply.callNotFound();
    const canRead = got.p.mediaType !== 'application/pdf' || Boolean(deps.pdfReadable);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: got.p.name, active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderPaper(locale, personOf(s), got.p, got.c, { available: Boolean(deps.documentReader), canRead },{...entryContext(req),previewHref:`/app/books/spending/${id}/preview`,...(got.work?{state:got.work.state,entryId:got.work.entryId}:{})})}` }));
  });
  app.get('/app/books/spending/:id/draft',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const id=(req.params as {id:string}).id;
    const asked=(req.query as {entry?:unknown}).entry;
    if(asked!==undefined&&(typeof asked!=='string'||!/^[0-9a-f-]{36}$/i.test(asked)))return reply.callNotFound();
    const got=await withTenantTx(deps.db,bid,async(tx)=>{
      const p=await paperOf(tx,bid,id),work=await readOverviewPaper(tx,bid,id);const entryId=typeof asked==='string'?asked:work?.entryId;
      if(!p||!entryId||!(p.entryId===entryId||p.readings.some(r=>r.entryId===entryId)))return null;
      const entry=await loadEntry(tx,bid,entryId);return entry?{p,entry,choices:await entryChoices(tx,bid),values:await draftEntryForm(tx,bid,entry.id)??{}}:null;
    });
    if(!got)return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.draft'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderSpendingDraft(locale,personOf(s),got.p,got.entry,got.choices,got.values,[],booksToday(),{...entryContext(req),previewHref:`/app/books/spending/${got.p.id}/preview`})}));
  });
  app.get('/app/books/spending/:id/preview',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid||!deps.documents)return reply.callNotFound();
    const id=(req.params as {id:string}).id;if(!/^[0-9a-f-]{36}$/i.test(id))return reply.callNotFound();
    const doc=await withTenantTx(deps.db,bid,tx=>deps.documents!.open(tx,id));
    if(!doc||!(PAPER_TYPES as readonly string[]).includes(doc.mediaType)||!looksLike(doc.bytes,doc.mediaType as PaperType))return reply.callNotFound();
    return reply.type(doc.mediaType).header('content-disposition',`inline; filename="${doc.name.replace(/["\\\r\n]/g,'_')}"`).header('x-content-type-options','nosniff').header('content-security-policy',"default-src 'none'; frame-ancestors 'self'; sandbox").header('cache-control','no-store').send(doc.bytes);
  });
  app.get('/app/books/papers/:id/file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid || !deps.documents) return reply.callNotFound();
    const doc = await withTenantTx(deps.db, bid, (tx) => deps.documents!.open(tx, (req.params as { id: string }).id));
    if (!doc) return reply.callNotFound();
    return reply.type(doc.mediaType).header('content-disposition', `attachment; filename="${doc.name.replace(/["\\\r\n]/g, '_')}"`)
      .header('cache-control', 'no-store').send(doc.bytes);
  });
  app.post('/app/books/papers/:id/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const back = entryDestination(req,`/app/books/spending/${id}`);
    if (!deps.documentReader || !deps.documents) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.noReader') });
    const allowance = await withTenantTx(deps.db, bid, (tx) => allowanceOf(tx));
    if (allowanceUsed(allowance) || allowance.photoReads >= PHOTO_READS_A_DAY) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.allowance') });
    const doc = await withTenantTx(deps.db, bid, (tx) => deps.documents!.open(tx, id));
    if (!doc || !(PAPER_TYPES as readonly string[]).includes(doc.mediaType)) return reply.callNotFound();
    if (doc.mediaType === 'application/pdf' && !deps.pdfReadable) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.pdfNotRead') });
    const read = await deps.documentReader.read({ base64: doc.bytes.toString('base64'), mediaType: doc.mediaType as PaperType });
    await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...read.usage }, { turn: false, photoReads: 1 });
    const raw = read.cutOff ? null : parseReadingAnswer(read.answer);
    const checked = raw ? checkReading(raw) : null;
    await withTenantTx(deps.db, bid, (tx) => keepReading(tx, bid, id, personOf(s).id, {
      outcome: read.cutOff ? 'cut_off' : checked ? 'read' : 'unreadable', reading: checked?.reading ?? null, problems: checked?.problems ?? [],
      modelId: read.modelId, promptVersion: read.promptVersion }));
    return flashTo(reply, back, checked && checked.problems.length === 0 ? 'books.flash.paperRead' : 'books.flash.paperReadProblems');
  });
  app.post('/app/books/papers/:id/draft', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const back = entryDestination(req,`/app/books/spending/${id}`);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const uuid = (k: string) => (typeof f[k] === 'string' && /^[0-9a-f-]{36}$/i.test(f[k] as string) ? (f[k] as string) : null);
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const p = await paperOf(tx, bid, id);
      const reading = p?.readings.find((r) => r.id === uuid('reading'));
      if (!reading?.reading) return { kind: 'refused' as const, reason: 'not_draftable' as const, detail: null };
      const lines = reading.reading.lines.map((_, i) => ({ accountId: uuid(`account${i}`), taxCodeId: uuid(`tax${i}`) }));
      const [journal, party, payable] = [uuid('journal'), uuid('party'), uuid('payable')];
      if (!journal || !party || !payable || lines.some((l) => !l.accountId)) return { kind: 'refused' as const, reason: 'choices' as const, detail: null };
      return draftFromReading(tx, bid, reading.id, personOf(s).id, { journalId: journal, partyId: party, payableAccountId: payable,
        lines: lines.map((l) => ({ accountId: l.accountId!, taxCodeId: l.taxCodeId })) });
    });
    if (out.kind === 'drafted') return flashTo(reply, paperDraftHref(req,id,out.id), 'books.flash.paperDrafted');
    const locale = localeOf(req);
    const why = out.reason === 'choices' ? t(locale, 'books.papers.chooseAll') : out.reason === 'not_draftable' ? t(locale, 'books.papers.notDraftable')
      : out.reason === 'already_drafted' ? t(locale, 'books.papers.alreadyDrafted') : out.reason === 'tax_account' ? t(locale, 'books.papers.taxAccount', { n: out.detail ?? '' })
      : entryRefusedWhy(locale, out as EntryRefusal);
    if(f['presentation']==='spending'){
      const got=await withTenantTx(deps.db,bid,async(tx)=>({p:await paperOf(tx,bid,id),c:await paperChoices(tx,bid)}));
      if(!got.p)return reply.callNotFound();
      const selected=got.p.readings.find(r=>r.id===uuid('reading'));
      const paper=selected?{...got.p,readings:[selected,...got.p.readings.filter(r=>r.id!==selected.id)]}:got.p;
      const linked=selected?.entryId?await withTenantTx(deps.db,bid,tx=>loadEntry(tx,bid,selected.entryId!)):null;
      const values:Record<string,string>={};for(const [key,value] of Object.entries(f))if(typeof value==='string')values[key]=value.slice(0,300);
      return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:paper.name,active:'settings',booksPath:'/app/books/spending',bodyHtml:renderPaper(locale,personOf(s),paper,got.c,{available:Boolean(deps.documentReader),canRead:paper.mediaType!=='application/pdf'||Boolean(deps.pdfReadable)},{...entryContext(req),previewHref:`/app/books/spending/${id}/preview`,entryId:selected?.entryId??null,...(linked?{state:linked.state==='posted'?'posted' as const:linked.state==='draft'?'draft' as const:'set_aside' as const}:{}),values,problems:[why]})}));
    }
    return flashTo(reply, back, 'books.flash.paperNotDrafted', { why });
  });
  /** R2 (0209) — the workspace's FEC file-name pattern; Nomi's default where none is set (no books_settings row yet). */
  const fecPatternOf = async (tx: Tx, bid: BusinessId): Promise<string> =>
    (await sql<{ p: string }>`select fec_filename as p from books_settings where business_id = ${bid}::uuid`.execute(tx)).rows[0]?.p ?? FEC_FILENAME_DEFAULT;
  /** D4 (Avis 24) — the Moroccan FEC: each fiscal year's file, its numbering checked, its accounts against the CGNC. */
  app.get('/app/books/reports/fec', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const { years, gaps, file } = await withTenantTx(deps.db, bid, async (tx) => {
      const ys = (await sql<{ id: string }>`select id::text as id from fiscal_years where business_id = ${bid}::uuid order by starts_on desc`.execute(tx)).rows;
      // E2 (0206) — what the file goes without, said on the page: the ICE, the IF, the RC.
      const id = (await sql<{ ice: string | null; tax: string | null; rc: string | null }>`select legal_ice as ice, legal_if as tax, legal_rc as rc
        from businesses where id = ${bid}::uuid`.execute(tx)).rows[0];
      const gaps = ([['ice', id?.ice], ['taxId', id?.tax], ['rc', id?.rc]] as const).filter(([, v]) => !v).map(([k]) => k);
      const pattern = await fecPatternOf(tx, bid);
      const out: FecYearView[] = [];
      for (const y of ys) {
        const f = await fecData(tx, bid, y.id);
        if (f) out.push({ id: y.id, startsOn: f.year.starts_on, endsOn: f.year.ends_on, state: f.year.state, lines: f.lines.length,
          numbering: numberingProblems(f.numbers), offChart: f.offChart });
      }
      return { years: out, gaps, file: { pattern, ice: id?.ice ?? null, canChange: personOf(s).isOwner } };
    });
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.fec.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderFec(locale, years, gaps, file)}` }));
  });
  /** R2 (0209) — the FEC's file name: Nomi's default, changed by the owner (`business_identifiers`), checked twice. */
  app.post('/app/books/fec/filename', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'business_identifiers', '/app/books/fec#file-name'); if (!s) return reply;
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const raw = (req.body as { pattern?: unknown } | undefined)?.pattern;
    const pattern = typeof raw === 'string' ? raw.trim() : '';
    const tokens = { ice: '{ICE}', date: '{YYYYMMDD}' };
    if (fecFileNameProblem(pattern) !== null) return flashTo(reply, '/app/books/reports/fec#file-name', 'books.flash.fecFilenameRefused', tokens);
    await withTenantTx(deps.db, bid, (tx) => sql`insert into books_settings (business_id, fec_filename) values (${bid}::uuid, ${pattern})
      on conflict (business_id) do update set fec_filename = excluded.fec_filename, updated_at = now()`.execute(tx));
    return flashTo(reply, '/app/books/reports/fec#file-name', 'books.flash.fecFilenameSaved', { name: pattern });
  });
  app.get('/app/books/fec/:file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const m = /^([0-9a-f-]{36})\.txt$/i.exec((req.params as { file: string }).file);
    if (!m) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books/reports/fec', 'data.export.flash.tooMany');
    const f = await withTenantTx(deps.db, bid, (tx) => fecData(tx, bid, m[1]!));
    if (!f) return reply.callNotFound();
    return reply.type('text/plain; charset=utf-8')
      // R2 (0209) — Nomi's default name, or the workspace's own: never presented as the DGI's (none is published)
      .header('content-disposition', `attachment; filename="${fecFileName(await withTenantTx(deps.db, bid, (tx) => fecPatternOf(tx, bid)), { ice: f.identity.ice, closesOn: f.year.ends_on })}"`)
      .header('cache-control', 'no-store').send(fecFile(f.lines, f.identity));
  });
  /** D4 (0190) — the books started from the CGNC chart: what is missing added, nothing the owner has changed. */
  app.post('/app/books/chart/cgnc', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => applyCgncChart(tx, bid));
    return flashTo(reply, '/app/settings/books/accounts#chart', 'books.flash.chartApplied', { accounts: out.accounts, journals: out.journals });
  });
  /**
   * 0225 (Block 2 PR 1) — THE COUNTRY PAGE: one subject, one Save. Choosing the country loads its pack (the chart, the
   * tax codes, the identifier, the retention the page says); the first financial year and the period length are
   * written once, here, where none exist (`books_start()` is the database's one-time choice); a country change after
   * anything is posted is refused in one sentence, and nothing else is written then. Roles: BOOKS_ROUTES (the owner's).
   */
  const countryPage = async (req: FastifyRequest, reply: FastifyReply, bid: BusinessId, status: number, form: CountryForm | null) => {
    const locale = localeOf(req);
    const v = await withTenantTx(deps.db, bid, async (tx) => ({ view: await countryBooksOf(tx, bid), states: await salesTaxesOf(tx, bid, booksToday()),
      // Tax, the page's second subject (rule 104): the dates the owner confirmed for a connected source's taxes.
      confirmed: await sql<{system:string;code:string;label:string;day:string}>`select d.system,d.code,coalesce((select t.label from tax_codes t where t.business_id=d.business_id and t.code=d.code order by valid_from desc limit 1),d.code) as label,d.valid_from::text as day from tax_start_dates d where d.business_id=${bid}::uuid and d.system in ('odoo','xero') order by d.system,d.code`.execute(tx).then(r=>r.rows) }));
    const forms=(['odoo','xero'] as const).map(system=>{const rows=v.confirmed.filter(r=>r.system===system);return rows.length?taxStartForm(locale,system,rows,Object.fromEntries(rows.map(r=>[r.code,r.day])),'tax-start-'+system):'';}).join('');
    return reply.code(status).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.country.title'), active: 'settings', booksPath: '/app/settings/books/country',
      bodyHtml: flashBanner(takeFlash(req, reply)) + renderBooksCountry(locale, v.view, form, v.states, booksToday(), (await loadCurrencyChoice(deps.db, bid))?.fixed ?? false,
        (req.query as {from?:string}).from === 'invoice' || (req.body as {from?:string} | undefined)?.from === 'invoice') + renderTaxSection(locale, forms) }));
  };
  app.get('/app/settings/books/country', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return countryPage(req, reply, bid, 200, null);
  });
  app.post('/app/books/country', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req); const by = personOf(s).id;
    const country = str('country').toUpperCase();
    // a country the packs do not cover: nothing to load, nothing written
    if (!isBooksCountry(country)) return flashTo(reply, '/app/settings/books/country', 'books.flash.countryNotYet');
    const pack = COUNTRY_PACKS[country];
    const form: CountryForm = { values: { country, period: str('period'), year_start: str('year_start'), company_number: str('company_number'), ein: str('ein'), vat_number: str('vat_number'), tax_basis: str('tax_basis') }, errors: {} };
    // the pack's identifier, checked before anything is written; a refusal is said under its field
    let ident: { readonly field: 'company_number' | 'ein'; readonly value: string | null } | null = null;
    let vatIdent: string | null | undefined;
    if (pack.identifier === 'company_number') {
      const r = checkRegistry({ country: 'GB', registry: str('company_number'), siret: '', registro: '', taxNumber: '' });
      if (!r.ok) return countryPage(req, reply, bid, 422, { ...form, errors: { company_number: t(locale, 'books.country.err.companyNumber') } });
      ident = { field: 'company_number', value: r.value.registry };
      // Jury fix I1 (BOOKS-18) — the seller's VAT number, optional, printed on every invoice
      const vatTyped = str('vat_number').trim();
      const vat = vatTyped === '' ? null : vatNumberOf(vatTyped);
      if (vatTyped !== '' && vat === null) return countryPage(req, reply, bid, 422, { ...form, errors: { vat_number: t(locale, 'booksTax.vatNumberBad') } });
      vatIdent = vat;
    } else if (pack.identifier === 'siren' || pack.identifier === 'nif' || pack.identifier === 'uscc') {
      // Rule 200 — France's SIREN, Spain's NIF (R3's rules, `checkRegistry`), China's 统一社会信用代码 (GB 32100-2015's
      // check character); France's and Spain's VAT number tied to it as R3 ties a party's. Each optional; empty clears.
      const typed = str('company_number').trim();
      let reg: string | null = null;
      if (typed !== '') {
        if (country === 'CN') reg = usccOf(typed);
        else { const r = checkRegistry({ country, registry: typed, siret: '', registro: '', taxNumber: '' }); reg = r.ok ? r.value.registry : null; }
        if (reg === null) return countryPage(req, reply, bid, 422, { ...form, errors: { company_number: t(locale, `booksPack.idBad.${country}` as MessageKey) } });
      }
      ident = { field: 'company_number', value: reg };
      if (country === 'FR' || country === 'ES') {
        const vatTyped = str('vat_number').trim();
        const vat = vatTyped === '' ? null : euVatNumberOf(country, vatTyped);
        const tied = vat === null || reg === null || checkRegistry({ country, registry: reg, siret: '', registro: '', taxNumber: vat }).ok;
        if ((vatTyped !== '' && vat === null) || !tied) return countryPage(req, reply, bid, 422, { ...form, errors: { vat_number: t(locale, `booksPack.vatBad.${country}` as MessageKey) } });
        vatIdent = vat;
      }
    } else if (pack.identifier === 'ein') {
      const e = einAsTyped(str('ein'));
      if (e !== '' && !isEin(e)) return countryPage(req, reply, bid, 422, { ...form, errors: { ein: t(locale, 'books.country.err.ein') } });
      ident = { field: 'ein', value: e === '' ? null : e };
    }
    const yearEndOf = (start: string) => { const d = new Date(`${start}T12:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + 1); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
    // one transaction: a refusal anywhere throws, and nothing of it is kept
    class Refused extends Error { constructor(readonly key: MessageKey, readonly params: Record<string, string | number> = {}) { super('refused'); } }
    try {
      const out = await withTenantTx(deps.db, bid, async (tx) => {
        const cur = await countryBooksOf(tx, bid);
        if (await saveBooksCountry(tx, bid, country, by) === 'posted') throw new Refused('books.flash.countryPosted', { country: countryName(locale, cur.country) ?? cur.country ?? '' });
        let year = cur.firstYear;
        if (!year) {
          const start = str('year_start');
          if (!isDayStr(start)) throw new Refused('books.flash.countryRefused', { why: t(locale, 'books.close.refused.bad_year') });
          const end = yearEndOf(start);
          const r = await openYear(tx, bid, start, end);
          if (r.kind === 'refused') throw new Refused('books.flash.countryRefused', { why: closeWhy(locale, r as CloseRefusal) });
          year = { startsOn: start, endsOn: end };
        }
        if (!cur.start) {
          // Jury fix I7 (BOOKS-13): the day the books begin, any day inside the first year (empty: the year's first day).
          const from = str('books_from') || await firstOpenStart(tx, bid, country, year.startsOn, year.endsOn, str('period') === 'quarter' ? 'quarter' : 'month');
          if (!isDayStr(from) || from < year.startsOn || from > year.endsOn) throw new Refused('books.flash.countryRefused', { why: t(locale, 'booksStart.fromBad') });
          const r = await startBooks(tx, bid, from, str('period') === 'quarter' ? 'quarter' : 'month', by);
          if (r.kind === 'refused') throw new Refused('books.flash.countryRefused', { why: closeWhy(locale, r as CloseRefusal) });
          // A start day locked the moment the books begin (Avis 24's periods) is refused whole, as on Year end: a locked
          // month is never written, so the opening entry could never be posted (the owner, 2026-12-09; rule 144).
          if (await dayLocked(tx, bid, from)) throw new Refused('books.flash.countryRefused', { why: t(locale, 'booksStart.startLocked') });
        }
        if (ident) await saveCountryIdentifier(tx, bid, ident.field, ident.value, by);
        if (vatIdent !== undefined) await saveCountryIdentifier(tx, bid, 'vat_number', vatIdent, by);
        // Jury fix I1 (BOOKS-4) — when tax is due: Morocco's, France's and Spain's choice (rule 200); the page sends it only there
        const basis = str('tax_basis');
        if (taxBasisChosen(country) && isTaxBasis(basis)) await saveTaxBasis(tx, bid, basis, by);
        return loadCountryPack(tx, bid, pack, year.startsOn);
      });
      return flashTo(reply, str('from') === 'invoice' ? '/app/settings/books/country?from=invoice&saved=1' : '/app/settings/books/country', 'books.flash.countrySaved',
        { country: countryName(locale, country) ?? country, accounts: out.accounts, journals: out.journals, taxes: out.taxCodes });
    } catch (e) {
      if (e instanceof Refused) return flashTo(reply, '/app/settings/books/country', e.key, e.params);
      throw e;
    }
  });
  /** The United States only: one sales-tax rate per state, a tax code on the sales-tax account from today. */
  app.post('/app/books/country/state-tax', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const str = closeForm(req);
    const state = usStateOf(str('state')); const rate = taxRateOf(str('rate'));
    if (!state || rate === null) return flashTo(reply, '/app/settings/books/country#states', 'books.flash.stateBad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'no_account' as const : addStateTax(tx, bid, state, rate, booksToday()));
    if (r === 'added') return flashTo(reply, '/app/settings/books/country#states', 'books.flash.stateAdded', { state, rate: `${rate}%` });
    return flashTo(reply, '/app/settings/books/country#states', r === 'exists' ? 'books.flash.stateExists' : 'books.flash.stateNoAccount', { state });
  });
  /** Jury fix I1 (BOOKS-3) — a local rate (a county, a city, a district) on the sales-tax account; the United States only. */
  app.post('/app/books/country/local-tax', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const str = closeForm(req);
    const state = usStateOf(str('state')); const rate = taxRateOf(str('rate')); const place = str('place').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!state || rate === null || !place) return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.bad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'no_account' as const : addLocalTax(tx, bid, state, place, rate, booksToday()));
    if (r === 'added') return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.localAdded', { place, rate: `${rate}%` });
    return flashTo(reply, '/app/settings/books/country#states', r === 'no_account' ? 'books.flash.stateNoAccount' : 'booksTax.flash.bad', { state });
  });
  /** Jury fix I1 (BOOKS-3) — a state or local rate that changes from a day: the old rate keeps every invoice before it. */
  app.post('/app/books/country/tax-rate', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const rate = taxRateOf(str('rate')); const from = str('from'); const code = str('code');
    if (rate === null || !isDayStr(from)) return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.bad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'unknown' as const : changeSalesTaxRate(tx, bid, code, rate, from));
    if (r === 'changed') return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.changed', { date: show.dateYear(locale, new Date(`${from}T12:00:00Z`)) });
    return flashTo(reply, '/app/settings/books/country#states', r === 'too_early' ? 'booksTax.flash.tooEarly' : r === 'used' ? 'booksTax.flash.used' : 'booksTax.flash.bad');
  });
  /** Which accounts hold money: the owner's ticks on the accounts page (the chart's marker; the code's rule still applies). */
  app.post('/app/books/accounts/money', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const ids = Object.keys((req.body ?? {}) as Record<string, unknown>).flatMap((k) => { const m = /^money_([0-9a-f-]{36})$/i.exec(k); return m ? [m[1]!] : []; });
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, ids));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  /**
   * Rule 104 — the same ticks, one row at a time: "Add a bank or till" ticks one more account, a row's Remove unticks
   * it. Each reads the ticks as they stand and saves the whole set through `setMoneyAccounts`, as the form above does.
   */
  app.post('/app/books/accounts/money/add', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const sent = ((req.body ?? {}) as Record<string, unknown>)['account'];
    const typed = typeof sent === 'string' ? sent.trim() : '';
    const money = await withTenantTx(deps.db, bid, (tx) => moneyAccountChoices(tx, bid));
    const hit = picked(moneyCandidates(money).map(accountOption), typed);
    if (!hit) return accountsPage(req, reply, bid, 422, { values: { account: typed }, errors: { account: t(localeOf(req), 'setBooks.acc.moneyUnknown') } });
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, [...money.filter((a) => a.marked).map((a) => a.id), hit.value]));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  app.post('/app/books/accounts/money/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const gone = ((req.body ?? {}) as Record<string, unknown>)['account'];
    const money = await withTenantTx(deps.db, bid, (tx) => moneyAccountChoices(tx, bid));
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, money.filter((a) => a.marked && a.id !== gone).map((a) => a.id)));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  /** D1 — the trial balance for a period; this fiscal year so far unless another is asked. */
  // D7 — the owner's custom fields: seen by the books' readers; added, retired and used again by the owner.
  app.get('/app/settings/books/fields', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listFields(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.fields.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderFields(locale, personOf(s), rows)}` }));
  });
  app.post('/app/books/fields', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const kind = str('kind') as 'text' | 'number' | 'date' | 'choice';
    const choices = str('choices').split(/\r?\n/).map((x) => x.trim()).filter((x) => x !== '');
    const out = await withTenantTx(deps.db, bid, (tx) => addField(tx, bid, {
      appliesTo: str('appliesTo') as 'entry' | 'line' | 'party', key: str('key'), label: str('label').slice(0, 200), kind,
      choices: kind === 'choice' ? choices : null, required: str('required') === '1' }));
    if (out.kind === 'refused') {
      return flashTo(reply, '/app/settings/books/fields#new-field', 'books.flash.fieldRefused', {
        why: t(locale, out.reason === 'taken' ? 'books.fields.taken' : out.reason === 'required_not_party' ? 'books.problem.required_not_party' : 'books.problem.bad_field') });
    }
    return flashTo(reply, '/app/settings/books/fields', 'books.flash.fieldAdded');
  });
  for (const [path, inUse] of [['retire', false], ['use', true]] as const) {
    app.post(`/app/books/fields/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const done = await withTenantTx(deps.db, bid, (tx) => setFieldInUse(tx, bid, (req.params as { id: string }).id, inUse));
      if (!done) return reply.callNotFound();
      return flashTo(reply, '/app/settings/books/fields', inUse ? 'books.flash.fieldInUse' : 'books.flash.fieldRetired');
    });
  }
  app.get('/app/books/advanced/trial-balance', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const q = req.query as { from?: unknown; to?: unknown };
    const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
      && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    const asked = q.from !== undefined || q.to !== undefined;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const fallback = await defaultPeriod(tx, bid, booksToday());
      const ok = isDay(q.from) && isDay(q.to) && q.from <= q.to;
      const period = ok ? { from: q.from as string, to: q.to as string } : fallback;
      return { period, problem: asked && !ok, tb: await trialBalanceOf(tx, bid, period),
        currency: (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c };
    });
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.trial.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderTrialBalance(locale, got.period, got.tb, got.currency, new Date(), got.problem)}` }));
  });
  app.get('/app/books/bank', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const query=req.query as {account?:unknown;line?:unknown;view?:unknown};
    if(query.view==='unmatched'){
      const scope=booksScopeOf(req);const rows=await withTenantTx(deps.db,bid,tx=>readOverviewBankLines(tx,bid,{page:overviewPageOf(req)}));
      return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.unmatched'),active:'settings',bodyHtml:renderBooksUnmatched(locale,scope,rows)}));
    }
    const lineId=typeof query.line==='string'&&/^[0-9a-f-]{36}$/i.test(query.line)?query.line:undefined;
    if(query.line!==undefined&&!lineId)return reply.callNotFound();
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      // Block 1 #2 (2026-11-06; the half of PR 427 left for later) — only the chart's bank and cash accounts are offered,
      // and none is opened for her: a statement read against a fixed asset was the mistake PR 427 fixed on the invoice.
      const accounts = await paymentAccounts(tx, bid);
      const historical=typeof query.account==='string'&&!accounts.some(a=>a.id===query.account)?(await sql<{id:string;code:string;name:string}>`select a.id::text as id,a.code,a.name from accounts a where a.business_id=${bid}::uuid and a.id::text=${query.account} and a.kind='asset' and not a.is_active and exists(select 1 from statement_lines l where l.business_id=a.business_id and l.account_id=a.id)`.execute(tx)).rows:[];
      const choices=[...accounts,...historical];
      const accountId = query.account===undefined?null:bankAccountOf(query.account,choices);
      const bookCurrency=(await sql<{c:string}>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c;
      return { accounts:choices, accountId, historical:historical.length>0, bookCurrency, open: accountId ? await openLines(tx, bid, accountId, lineId) : [], matched: accountId ? await matchedLines(tx, bid, accountId) : [] };
    });
    if((query.account!==undefined&&!got.accountId)||(lineId&&!got.open.length))return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.bank.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${got.historical?`<p>${esc(t(locale,'booksArea.inactiveBank'))}</p>`:''}${renderBank(locale, got.historical?{...personOf(s),isOwner:false}:personOf(s), got)}` }));
  });
  app.post('/app/books/bank/import', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const accounts = await withTenantTx(deps.db, bid, (tx) => bankAccounts(tx, bid));
    const accountId = bankAccountOf((req.query as { account?: string }).account, accounts);
    const to = `/app/books/bank${accountId ? `?account=${accountId}` : ''}`;
    if (!accountId) return flashTo(reply, to, 'books.flash.statementUnreadable');
    let text = '';
    try { const file = await req.file(); text = file ? (await file.toBuffer()).toString('utf8') : ''; } catch { text = ''; }
    const { book, layout } = await withTenantTx(deps.db, bid, async (tx) => ({ book: (await entryChoices(tx, bid)).bookCurrency, layout: await statementLayoutFor(tx, bid, accountId) }));
    text = text.slice(0, 5_000_000);
    const locale = localeOf(req);
    const problemOf = (r: StatementRead) => (r.kind === 'read' && r.problems.length > 0
      ? t(locale, 'books.flash.statementProblems', { n: r.problems.length, line: r.problems[0]!.line, why: t(locale, `books.bank.problem.${r.problems[0]!.reason}` as MessageKey) }) : null);
    // 0216 (d) — a CSV: with the columns kept for this account when it is laid out as they say; else the Nomi layout;
    // else (or when a line cannot be read) the columns page, where the owner says which column is what.
    const format = statementFormatOf(text);
    const delimited = format === null && csvRows(text).rows.filter((r) => r.length >= 2).length >= 2;
    let read: StatementRead;
    if (format === 'csv' || delimited) {
      const kept = layout ? readCsvWithLayout(text, layout, book) : null;
      const nomi = kept === null || kept.kind === 'differs' ? readStatement(text, book) : null;
      const usable = (r: StatementRead | { kind: 'differs' } | null): r is StatementRead => r !== null && r.kind === 'read' && r.problems.length === 0;
      if (usable(kept)) read = kept;
      else if (usable(nomi)) read = nomi;
      else {
        const { sep, rows } = csvRows(text);
        const accountName = accounts.find((a) => a.id === accountId)!;
        const why = kept?.kind === 'differs' ? t(locale, 'books.bank.columns.differs') : kept ? problemOf(kept) : nomi ? problemOf(nomi) : null;
        return reply.code(200).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.bank.columns.title'), active: 'settings',
          bodyHtml: renderStatementColumns(locale, { accountId, account: `${accountName.code} · ${accountName.name}`, book, preview: rows.slice(0, 12),
            guess: layout && kept?.kind !== 'differs' ? { ...layout, headerRow: Math.max(0, rows.findIndex((r) => layout.header.every((h, i) => h === '' || headerKey(r[i] ?? '') === h))) } : guessLayout(rows, sep),
            problems: why ? [why] : [] }) }));
      }
    } else {
      read = readStatement(text, book);
    }
    if (read.kind === 'unreadable') return flashTo(reply, to, 'books.flash.statementUnreadable');
    if (read.problems.length > 0) {
      const p = read.problems[0]!;
      return flashTo(reply, to, 'books.flash.statementProblems', { n: read.problems.length, line: p.line, why: t(locale, `books.bank.problem.${p.reason}` as MessageKey) });
    }
    const out = await withTenantTx(deps.db, bid, (tx) => importStatement(tx, bid, personOf(s).id, accountId, read.format, text, read.lines));
    return flashTo(reply, to, 'books.flash.statementRead', { added: out.added, refused: out.refused });
  });
  /** 0216 (d) — the columns of a bank's CSV, said once and kept on its account; then the file is given again. */
  app.post('/app/books/bank/columns', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const accounts = await withTenantTx(deps.db, bid, (tx) => bankAccounts(tx, bid));
    const accountId = bankAccountOf((req.query as { account?: string }).account, accounts);
    if (!accountId) return reply.callNotFound();
    const to = `/app/books/bank?account=${accountId}`;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const col = (k: string) => (/^\d{1,2}$/.test(str(k)) ? Number(str(k)) : null);
    let preview: string[][] = [];
    try { const p = JSON.parse(str('preview')) as unknown; if (Array.isArray(p)) preview = p.filter(Array.isArray).map((r) => (r as unknown[]).map((c) => (typeof c === 'string' ? c : ''))); } catch { preview = []; }
    const headerRow = col('headerRow') ?? 0;
    const header = (preview[headerRow] ?? []).map(headerKey);
    const out = col('out'); const inn = col('in'); const single = col('amount');
    const layout = layoutOf({
      v: 1, sep: str('sep') === 'tab' ? '\t' : str('sep'), header, date: col('date'), dateFormat: (DATE_FORMATS as readonly string[]).includes(str('dateFormat')) ? str('dateFormat') as DateFormat : null,
      amount: str('shape') === 'split' ? { out, in: inn } : { single }, decimal: str('decimal'),
      currency: col('currency'), description: col('description'), reference: col('reference'),
    } satisfies Record<keyof CsvLayout, unknown>);
    // a column chosen twice is not a layout: the day is not also the amount
    const used = layout ? [layout.date, ...('single' in layout.amount ? [layout.amount.single] : [layout.amount.out, layout.amount.in]), layout.currency, layout.description, layout.reference].filter((c) => c !== null) : [];
    if (!layout || new Set(used).size !== used.length) return flashTo(reply, to, 'books.flash.columnsRefused');
    const ok = await withTenantTx(deps.db, bid, (tx) => keepStatementLayout(tx, bid, accountId, layout));
    return flashTo(reply, to, ok ? 'books.flash.columnsSaved' : 'books.flash.columnsRefused');
  });
  app.post('/app/books/bank/match', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const to = `/app/books/bank?account=${encodeURIComponent(str('account'))}`;
    if (!/^[0-9a-f-]{36}$/i.test(str('line')) || !/^[0-9a-f-]{36}$/i.test(str('journalLine'))) return flashTo(reply, to, 'books.flash.matchRefused');
    const ok = await withTenantTx(deps.db, bid, (tx) => matchLine(tx, bid, personOf(s).id, str('line'), str('journalLine')));
    return flashTo(reply, to, ok ? 'books.flash.matched' : 'books.flash.matchRefused');
  });
  app.post('/app/books/bank/unmatch', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const ok = await withTenantTx(deps.db, bid, (tx) => unmatch(tx, bid, personOf(s).id, str('match')));
    return flashTo(reply, `/app/books/bank?account=${encodeURIComponent(str('account'))}`, ok ? 'books.flash.unmatched' : 'books.flash.matchRefused');
  });
  /**
   * Jury fix I2 (0267, rule 142) — A BOOKS CUSTOMER OR SUPPLIER, read from its form once (new and changed alike): the
   * name, the e-mail its invoices go to, the language they are written in, the address, the identifiers (the books'
   * country's by name, every other under "Customer abroad"), whether a US customer is tax-exempt, the custom fields.
   * The customer's country is the books' own unless another is chosen. A refusal is said in words, never a code.
   */
  type PartyRead = { ok: true; edit: import('../../db/booksParties.js').PartyEdit; custom: Record<string, unknown>; code: string; values: Record<string, string> } | { ok: false; why: string; values: Record<string, string> };
  async function readPartyForm(req: FastifyRequest, bid: BusinessId): Promise<PartyRead> {
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [key, v] of Object.entries(f)) if (typeof v === 'string') values[key] = v.trim();
    const str = (key: string) => values[key] ?? '';
    const books = await withTenantTx(deps.db, bid, async (tx) => (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null);
    const country = (str('country').toUpperCase() || books || '');
    const [name, ice, taxNumber, address, email, language, code] = [str('name').replace(/\s+/g, ' ').slice(0, 200), iceAsTyped(str('ice')), str('taxNumber'), str('address'),
      str('email'), str('language').toLowerCase(), str('code')];
    const bad = (key: MessageKey, vars?: Record<string, string>): PartyRead => ({ ok: false, why: t(locale, key, vars), values });
    if (!name) return bad('booksParty.problem.name');
    if (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return bad('booksParty.problem.email');
    if (country && !/^[A-Z]{2}$/.test(country)) return bad('books.flash.partyRefused');
    if (language && !/^[a-z]{2}$/.test(language)) return bad('books.flash.partyRefused');
    if (code && !/^[0-9A-Za-z][0-9A-Za-z.\-]{0,19}$/.test(code)) return bad('books.flash.partyRefused');
    if (ice && (!isIce(ice) || country !== ICE_COUNTRY)) return bad('booksParty.problem.ice');
    if (taxNumber.length > 40 || address.length > 400) return bad('books.flash.partyRefused');
    // R3 (0210) — the company registry number, country by country: hard rules refused, a doubtful check asked again
    const reg = checkRegistry({ country: country || null, registry: str('registry'), siret: str('siret'), registro: str('registro'), taxNumber });
    if (!reg.ok) return bad('books.flash.partyRegistryRefused', { why: reg.errors.map((e) => t(locale, `books.registry.problem.${e}` as MessageKey)).join(' ') });
    if (reg.warnings.length > 0 && str('registryConfirmed') !== '1') return bad('books.flash.partyRegistryCheck', { why: reg.warnings.map((w) => t(locale, `books.registry.check.${w}` as MessageKey)).join(' ') });
    // D7 — the party's custom values, every required one there (the database checks the same).
    const form = Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith('cf_')).map(([key, v]) => [key, v.slice(0, 600)]));
    const custom = customFromForm((await withTenantTx(deps.db, bid, (tx) => fieldsOf(tx, bid))).filter((x) => !x.retired), 'party', form, 'cf_party_');
    const wrong = custom.wrong[0];
    if (wrong) return bad('books.flash.partyFieldRefused', { why: t(locale, wrong.why === 'required_field' ? 'books.fields.problem.required' : 'books.fields.problem.value', { label: wrong.label }) });
    return { ok: true, code, values, custom: custom.values, edit: { name, email: email || null, country: country || null, language: language || null, address: address || null,
      ice: ice || null, taxNumber: taxNumber || null, registry: reg.value.registry, siret: reg.value.siret, registro: reg.value.registro,
      // Jury fix I1 (0266): a US customer who resells is tax-exempt, and their invoices carry no sales tax
      taxExempt: str('taxExempt') === '1' } };
  }
  const booksCountryOf = (bid: BusinessId) => withTenantTx(deps.db, bid, async (tx) => (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null);
  // Inline invoice requests keep the editor mounted. Only an active customer in this workspace can be selected.
  const inlineParty = async (reply: FastifyReply, bid: BusinessId, id: string | null, error: string) => {
    const party = id && await withTenantTx(deps.db, bid, async tx => (await sql<{id:string; code:string; name:string}>`
      select id::text as id, code, name from parties where business_id = ${bid}::uuid and id = ${id}::uuid
      and kind = 'customer' and is_active`.execute(tx)).rows[0]);
    reply.header('cache-control', 'no-store');
    return party ? reply.send(party) : reply.code(422).send({ error });
  };
  /** C2 — a customer, added to the books (I2: from the invoice form, or from the customers list). */
  app.post('/app/books/parties', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const fromList = String((req.body as { return?: unknown } | undefined)?.return ?? '') === 'customers';
    const r = await readPartyForm(req, bid);
    if (!r.ok) {
      if (req.headers.accept === 'application/json') return inlineParty(reply, bid, null, r.why);
      if (fromList) return partyNewPage(req, reply, bid, r.values, [r.why], 422);
      return flashTo(reply, '/app/books/invoices/new#customer', 'booksParty.flash.refused', { why: r.why });
    }
    const e = r.edit;
    let made: string | null = null;
    try {
      made = await withTenantTx(deps.db, bid, async (tx) => (await sql<{ id: string }>`insert into parties (business_id, code, name, kind, country, ice, tax_number, address, custom,
          registry_number, siret, registro_mercantil, tax_exempt, email, language)
        values (${bid}::uuid, ${r.code || await nextPartyCode(tx, bid, 'customer')}, ${e.name}, 'customer', ${e.country}, ${e.ice}, ${e.taxNumber}, ${e.address}, ${JSON.stringify(r.custom)}::jsonb,
                ${e.registry}, ${e.siret}, ${e.registro}, ${e.taxExempt}, ${e.email}, ${e.language}) returning id::text as id`.execute(tx)).rows[0]!.id);
    } catch { made = null; }
    if (req.headers.accept === 'application/json') return inlineParty(reply, bid, made, t(localeOf(req), 'books.flash.partyRefused'));
    if (!made) return fromList ? partyNewPage(req, reply, bid, r.values, [t(localeOf(req), 'books.flash.partyRefused')], 422)
      : flashTo(reply, '/app/books/invoices/new#customer', 'books.flash.partyRefused');
    return fromList ? flashTo(reply, `/app/books/customers/${made}`, 'books.flash.partyAdded') : flashTo(reply, '/app/books/invoices/new', 'books.flash.partyAdded');
  });
  /** I2 — a books customer started from a Sales customer: their name, e-mail, country and language copied, linked. */
  app.post('/app/books/parties/from-customer', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const client = String((req.body as { client?: unknown } | undefined)?.client ?? '');
    const id = await withTenantTx(deps.db, bid, (tx) => partyForClient(tx, bid, client));
    if (req.headers.accept === 'application/json') return inlineParty(reply, bid, id, t(localeOf(req), 'booksParty.flash.fromSalesRefused'));
    if (!id) return flashTo(reply, '/app/books/customers/new', 'booksParty.flash.fromSalesRefused');
    return flashTo(reply, `/app/books/customers/${id}`, 'booksParty.flash.fromSales');
  });
  /** I2 — the lists: customers, and suppliers (with the "other" parties an older chart made). */
  for (const kind of ['customer', 'supplier'] as const) {
    app.get(kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers', async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const locale = localeOf(req);
      const q = (req.query ?? {}) as Record<string, string | undefined>;
      const o = { q: (q['q'] ?? '').trim().slice(0, 200), archived: q['archived'] === '1' };
      const rows = await withTenantTx(deps.db, bid, (tx) => partiesList(tx, bid, kind, o.q, o.archived));
      return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, kind === 'customer' ? 'booksParty.customers' : 'booksParty.suppliers'), active: 'books',
        bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderPartyList(locale, personOf(s), kind, rows, o)}` }));
    });
  }
  const partyNewPage = async (req: FastifyRequest, reply: FastifyReply, bid: BusinessId, values: Record<string, string>, problems: readonly string[], code = 200) => {
    const locale = localeOf(req);
    const q = String(((req.query ?? {}) as Record<string, unknown>)['q'] ?? '').trim().slice(0, 200);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ rows: await salesCustomersFor(tx, bid, q), fields: (await fieldsOf(tx, bid)).filter((x) => !x.retired) }));
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksParty.add'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewParty(locale, await booksCountryOf(bid), values, problems, { q, rows: got.rows }, customInputs(locale, got.fields, 'party', PARTY_CUSTOM, values))}` }));
  };
  app.get('/app/books/customers/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return partyNewPage(req, reply, bid, {}, []);
  });
  const partyPage = async (req: FastifyRequest, reply: FastifyReply, kind: 'customer' | 'supplier', values: Record<string, string> | null, problems: readonly string[], code = 200) => {
    const s = sessionOf(req)!; const bid = bidOf(s)!; const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const p = await loadParty(tx, bid, id);
      if (!p) return null;
      const others = (await partiesList(tx, bid, kind)).filter((o) => o.id !== p.id).map((o) => ({ id: o.id, name: o.name, code: o.code }));
      return { p, others, fields: (await fieldsOf(tx, bid)).filter((x) => !x.retired),
        custom: (await sql<{ c: Record<string, unknown> }>`select custom as c from parties where id = ${p.id}::uuid`.execute(tx)).rows[0]?.c ?? {} };
    });
    if (!got || (kind === 'customer') !== (got.p.kind === 'customer')) return reply.callNotFound();
    const shown = values ?? { ...partyValues(got.p), ...Object.fromEntries(Object.entries(got.custom).map(([key, v]) => [`${PARTY_CUSTOM}${key}`, String(v ?? '')])) };
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: got.p.name, active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderParty(locale, personOf(s), await booksCountryOf(bid), got.p, shown, problems, got.others, customInputs(locale, got.fields, 'party', PARTY_CUSTOM, shown))}` }));
  };
  for (const kind of ['customer', 'supplier'] as const) {
    app.get(`${kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers'}/:id`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!bidOf(s)) return reply.callNotFound();
      return partyPage(req, reply, kind, null, []);
    });
  }
  const partyKindOf = (bid: BusinessId, id: string) => withTenantTx(deps.db, bid, async (tx) => (await loadParty(tx, bid, id))?.kind ?? null);
  const partyHref = (kind: string, id: string) => `${kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers'}/${id}`;
  app.post('/app/books/parties/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const kind = await partyKindOf(bid, id);
    if (!kind) return reply.callNotFound();
    const asKind = kind === 'customer' ? 'customer' as const : 'supplier' as const;
    const r = await readPartyForm(req, bid);
    if (!r.ok) return partyPage(req, reply, asKind, r.values, [r.why], 422);
    const ok = await withTenantTx(deps.db, bid, async (tx) => {
      const saved = await saveParty(tx, bid, id, r.edit);
      if (saved) await sql`update parties set custom = ${JSON.stringify(r.custom)}::jsonb where business_id = ${bid}::uuid and id = ${id}::uuid`.execute(tx);
      return saved;
    }).catch(() => false);
    if (!ok) return partyPage(req, reply, asKind, null, [t(localeOf(req), 'books.flash.partyRefused')], 422);
    return flashTo(reply, partyHref(kind, id), 'booksParty.flash.saved');
  });
  for (const act of ['archive', 'restore'] as const) {
    app.post(`/app/books/parties/:id/${act}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const id = (req.params as { id: string }).id;
      const kind = await partyKindOf(bid, id);
      if (!kind) return reply.callNotFound();
      const ok = await withTenantTx(deps.db, bid, (tx) => setPartyActive(tx, bid, id, act === 'restore'));
      return flashTo(reply, partyHref(kind, id), ok ? (act === 'archive' ? 'booksParty.flash.archived' : 'booksParty.flash.restored') : 'booksParty.flash.notChanged');
    });
  }
  app.post('/app/books/parties/:id/merge', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const kind = await partyKindOf(bid, id);
    if (!kind) return reply.callNotFound();
    const into = String((req.body as { into?: unknown } | undefined)?.into ?? '');
    const out = await withTenantTx(deps.db, bid, (tx) => mergeParties(tx, bid, id, into));
    if (out !== 'merged') return flashTo(reply, partyHref(kind, id), 'booksParty.flash.notMerged');
    return flashTo(reply, partyHref(kind, into), 'booksParty.flash.merged');
  });
  app.post('/app/books/odoo/disconnect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'odoo', personOf(s).id));
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooDisconnected');
  });
  app.post('/app/books/sheets/disconnect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'sheets'));
    // 0213 — not confirmed by Google (or Sheets not offered here any more), the grant is a stale one: said, tried again
    const gaveBack = !conn?.grant ? undefined : deps.sheetsClient
      ? await booksConnector('sheets', { bookCurrency: 'MAD', sheets: sheetsDeps() })!.revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'sheets', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.disconnectedStale', { system: 'Google Sheets' });
    return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsDisconnected');
  });
  /**
   * D8 — THE SHOP'S OWN XERO. Connecting goes to Xero's own consent page, where the owner signs in and chooses the
   * organisation; back here the code is exchanged, the ONE organisation chosen is found, and the grant sealed. Reading
   * in, sending posted entries and disconnecting as for Odoo; every Xero call rotates the grant first
   * (src/books/connectors/xero.ts).
   */
  /**
   * 0212 — CONNECTING AGAIN, and a STALE GRANT tried again (src/books/staleGrants.ts). "Connect again" is a POST: it
   * gives the grant held back first, then goes to the consent page — never the GET that starts it, which any link
   * could open. Not confirmed, it goes on all the same (the owner is never locked out) and the callback says so.
   */
  const grantDeps = () => ({ db: deps.db, credentialKey: deps.credentialKey!, ...(xeroReady() ? { xero: xeroDeps() } : {}), ...(qboReady() ? { quickbooks: qboDeps() } : {}),
    ...(sheetsReady() ? { sheets: sheetsDeps() } : {}) });
  const GRANT_SYSTEM = { xero: { name: 'Xero', notOffered: 'books.flash.xeroNotOffered' }, quickbooks: { name: 'QuickBooks', notOffered: 'books.flash.quickbooksNotOffered' },
    sheets: { name: 'Google Sheets', notOffered: 'books.flash.sheetsNotOffered' } } as const;
  function ledgerAgain(system: 'xero' | 'quickbooks' | 'sheets', ready: () => boolean): void {
    const { notOffered, name } = GRANT_SYSTEM[system];
    app.post(`/app/books/${system}/again`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!ready()) return flashTo(reply, `/app/settings/books/connections#${system}`, notOffered);
      await giveBackFirst(grantDeps(), s.businessId, system, personOf(s).id);
      return reply.redirect(`/app/books/${system}/start`);
    });
    app.post(`/app/books/${system}/stale`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!ready()) return flashTo(reply, `/app/settings/books/connections#${system}`, notOffered);
      const r = await retryStaleGrants(grantDeps(), s.businessId, personOf(s).id, system);
      if (r.endedLive.length > 0) return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.staleEndedConnectAgain', { system: name });
      return flashTo(reply, `/app/settings/books/connections#${system}`, r.left > 0 ? 'books.flash.staleNotYet' : 'books.flash.staleEnded', { system: name });
    });
  }
  const XERO_COOKIE = 'yf_xero_oauth';
  const xeroRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/xero/callback`;
  const xeroDeps = () => ({ client: deps.xeroClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch) });
  app.get('/app/books/xero/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    const nonce = randomBytes(24).toString('base64url');
    // The signed state (provider and verifier unused: Xero's web flow has a client secret, and no PKCE).
    writeCookie(reply, XERO_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/xero', maxAgeSec: 600 });
    return reply.redirect(xeroAuthorizeUrl(deps.xeroClient!, { redirectUri: xeroRedirect(), state: nonce }));
  });
  app.get('/app/books/xero/callback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[XERO_COOKIE];
    writeCookie(reply, XERO_COOKIE, '', { path: '/app/books/xero', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!xeroReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code) {
      return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotConnected', { why: '' });
    }
    const connected = await xeroConnector(xeroDeps(), await bookCurrencyOf(bid.value)).connect({ code: q.code.slice(0, 2048), redirectUri: xeroRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotConnected', { why: xeroWhy(locale, connected.reason) });
    const saved = await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'xero', secret: connected.grant!.secret, by: personOf(s).id,
      settings: { tenantId: connected.source.tenantId, tenantName: connected.source.tenantName ?? '' },
    }));
    // 0212 — an old grant this replaced that Xero had not confirmed given back: said, and tried again every hour
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.connectedStale', { system: 'Xero', org: connected.source.tenantName ?? '' });
    return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroConnected', { org: connected.source.tenantName ?? '' });
  });
  app.post('/app/books/xero/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    return answerRead(req, reply, 'xero', await readConnectedSystem(readDeps(), s.businessId, 'xero', personOf(s).id));
  });
  app.post('/app/books/xero/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    return answerWrite(req, reply, 'xero', await writeBackXero(readDeps(), s.businessId, personOf(s).id));
  });
  app.post('/app/books/xero/disconnect', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'xero'));
    // Revoking the refresh token removes Nomi's connection in Xero too. 0212 — not confirmed (or Xero not offered here
    // any more, so nothing could ask), the grant is a stale one: said, and tried again every hour.
    const gaveBack = !conn?.grant ? undefined : xeroReady() ? await xeroConnector(xeroDeps(), 'MAD').revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'xero', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.disconnectedStale', { system: 'Xero' });
    return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroDisconnected');
  });
  ledgerAgain('xero', xeroReady);
  ledgerAgain('sheets', sheetsReady);   // 0213 — after GRANT_SYSTEM above
  /**
   * D9 — THE SHOP'S OWN QUICKBOOKS ONLINE. Connecting goes to Intuit's own page; back here come the code and the
   * company's realmId, the code is exchanged, the company checked, the grant sealed. Reading in, sending posted entries
   * and disconnecting as for Xero; the refresh token Intuit returns is kept first (src/books/connectors/quickbooks.ts).
   */
  const QBO_COOKIE = 'yf_qbo_oauth';
  const qboRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/quickbooks/callback`;
  // R4 (items 5, 6) — each call to Intuit is logged with what it was, its status, Intuit's error code and its
  // intuit_tid: never a payload, a token, the realm or QuickBooks' data (src/books/connectors/quickbooks.ts, QboCall).
  const qboDeps = () => ({ client: deps.qboClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch),
    log: (c: QboCall) => (c.status !== null && c.status < 300 && c.error === null ? app.log.debug({ intuit: c }, 'quickbooks call') : app.log.warn({ intuit: c }, 'quickbooks call')) });
  app.get('/app/books/quickbooks/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    const nonce = randomBytes(24).toString('base64url');
    // The signed state (provider and verifier unused: Intuit's web flow has a client secret, and no PKCE).
    writeCookie(reply, QBO_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/quickbooks', maxAgeSec: 600 });
    const to = await qboAuthorizeUrl(qboDeps(), { redirectUri: qboRedirect(), state: nonce });
    if (typeof to !== 'string') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: ledgerWhy(localeOf(req), 'quickbooks', to.reason) });
    return reply.redirect(to);
  });
  app.get('/app/books/quickbooks/callback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; realmId?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[QBO_COOKIE];
    writeCookie(reply, QBO_COOKIE, '', { path: '/app/books/quickbooks', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!qboReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code || typeof q.realmId !== 'string') {
      return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: '' });
    }
    const connected = await qboConnector(qboDeps(), await bookCurrencyOf(bid.value)).connect({ code: q.code.slice(0, 512), realmId: q.realmId.slice(0, 30), redirectUri: qboRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: ledgerWhy(locale, 'quickbooks', connected.reason) });
    const saved = await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'quickbooks', secret: connected.grant!.secret, by: personOf(s).id,
      // R4 (item 1) — the realmId is sealed with the grant; the settings hold only the company's name, for the page.
      settings: { companyName: connected.source.companyName ?? '' },
    }));
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.connectedStale', { system: 'QuickBooks', org: connected.source.companyName ?? '' });
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksConnected', { org: connected.source.companyName ?? '' });
  });
  app.post('/app/books/quickbooks/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    return answerRead(req, reply, 'quickbooks', await readConnectedSystem(readDeps(), s.businessId, 'quickbooks', personOf(s).id));
  });
  app.post('/app/books/quickbooks/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    return answerWrite(req, reply, 'quickbooks', await writeBackQuickbooks(readDeps(), s.businessId, personOf(s).id));
  });
  app.post('/app/books/quickbooks/disconnect', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'quickbooks'));
    // Revoking the refresh token ends Nomi's connection to the company at Intuit too (0212: or it is a stale grant).
    const gaveBack = !conn?.grant ? undefined : qboReady() ? await qboConnector(qboDeps(), 'MAD').revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'quickbooks', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.disconnectedStale', { system: 'QuickBooks' });
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksDisconnected');
  });
  ledgerAgain('quickbooks', qboReady);
  /**
   * R4 (item 10) — Intuit's DISCONNECT URL: where QuickBooks sends an owner who disconnected Nomi there. It says what
   * that means and changes NOTHING here: a link anyone can open must not disconnect anybody. The next read sees the
   * grant refused and asks to connect again.
   */
  app.get('/app/books/quickbooks/disconnected', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksDisconnectedThere');
  });

  app.get('/app/settings/data/:file', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    const file = (req.params as { file: string }).file;
    const subject = exportSubjectOf(file.endsWith('.csv') ? file.slice(0, -'.csv'.length) : file);
    if (!subject) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const sheet = await loadExport(deps.db, s.businessId, subject, localeOf(req));
    await recordExport(deps.db, s.businessId, subject, sheet.rows.length, personOf(s).id);
    const now = new Date();
    return reply
      .type('text/csv; charset=utf-8')
      // The filename is quoted: a browser reads an unquoted one up to the first
      // space, and `nomi-buyers-2026-09-21.csv` has none today but the next
      // subject might. `attachment` so a browser saves rather than renders —
      // a CSV rendered inline is a page of somebody's private messages.
      // The warmth run, phase 9 (V1-380) — named in the reader's plain-letter words, as its page names it.
      .header('content-disposition', `attachment; filename="${csvFilename(downloadName(subject, localeOf(req)), now)}"`)
      // It is her data, freshly read. Nothing between here and her laptop may
      // keep a copy to hand to the next person who asks.
      .header('cache-control', 'no-store')
      .send(csvFile(sheet.header, sheet.rows, show.csvDialectFor(localeOf(req))));
  });
}
