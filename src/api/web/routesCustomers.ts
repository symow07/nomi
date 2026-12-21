import { readAssistantActivity, activityShow } from '../../db/assistantActivity.js';
import { renderAssistantActivity } from './assistantActivity.js';
import { dailyAssistantScreen } from './assistantArea.js';
import { GO_LIVE_PATH } from '../../db/goLive.js';
import { workspaceZone } from './zone.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { withTenantTx } from '../../db/client.js';
import { readCustomersPage, customerFilters, customerFilterChoices } from '../../db/customers.js';
import { addCustomer, readDetails, saveDetails, csvCell, type CustomerDetails, type DetailsError } from '../../db/customerEdits.js';
import { renderCustomerAdd, renderCustomerDetails, renderCustomerFields, type CustomFields } from './customerAdd.js';
import { listFields as listCustomerFields, addField as addCustomerField, removeField as removeCustomerField, readFieldValues, saveFieldValues, listSegments, saveSegment, removeSegment, segmentQuery } from '../../db/customerFields.js';
import { readCustomerOrdersPage } from '../../db/customerOrders.js';
import { renderCustomers, customerArea, CUSTOMER_EXPORT_MAX } from './customers.js';
import { suggestedPairs } from '../../db/persons.js';
import { renderCustomerOrders } from './customerOrders.js';
import { readAttention } from './operations.js';
import { ASSISTANT_PAGE_NOW } from './settingsNavigation.js';
import { foldDoors } from './folds.js';
import { contactImportScope } from './contactImportRoutes.js';
import { NOTIFICATIONS_SAVE } from './phoneAlerts.js';
import { loadEmployee, renderEmployeeScreen } from './employee.js';
import { renderReport } from './reports.js';
import { loadReport, parsePeriod, type ReportPeriod } from '../../db/reports.js';
import { loadSupportReport } from '../../db/supportReport.js';
import { monthFrame, readMinutesPerReply, saveMinutesPerReply, saveMonthMail } from '../../db/monthReport.js';
import { isMonth } from '../../core/report/month.js';
import { renderCalendar, parseCalendarQuery, legacyCalendarAddress } from './calendar.js';
import { loadCalendar } from '../../db/calendar.js';
import { readEntry, addEntry, removeEntry, restoreEntry, firstDayOfWeek, businessCountry } from '../../db/calendarEntries.js';
import { markPromiseKept } from '../../db/promisedDates.js';
import {
  loadSamples,
} from './settings.js';
import { parseBusinessId } from '../../core/types/ids.js';
import {
  missingPage,
  ASSISTANT_HOME,
} from './layout.js';
import { flashBanner } from './flash.js';
import { listLabels } from '../../db/labels.js';
import { dayKey } from '../../core/owner/i18n/format.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, outreachShown, booksShown, exportSettingsShown, setupState } from './say.js';
import { searchWorkspace, renderSearch, SEARCH_MAX } from './globalSearch.js';
import { readAlertItems } from '../../db/alertItems.js';
import { readBuyerCounts } from '../../db/buyersList.js';
import { readAlertsNow, renderAlerts } from './alertsList.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerCustomersRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    UUID,
    adSpendCard,
    authed,
    customerQuery,
    facts,
    flashTo,
    herContext,
    keptFrom,
    localeOf,
    movedPage,
    ownerOnly,
    page,
    personOf,
    seesTeamNow,
    sentBack,
    sessionOf,
    takeFlash,
  } = kit;

    app.get('/app/customers', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) { reply.code(404); return missingPage(locale, t(locale, 'inbox.notFound'), {href:'/app',label:t(locale,'nav.home')}); }
    const query = customerQuery(req);
    const filters = customerFilters(query);
    const [data, labels, choices, segments, pairs] = await withTenantTx(deps.db, bid.value, async (tx) => [
      await readCustomersPage(tx, {businessId:bid.value,viewerId:personOf(s).id,...query,filters}), await listLabels(tx,bid.value),
      await customerFilterChoices(tx, bid.value), await listSegments(tx, bid.value),
      // Jury fix E13 — Labels and "Possible same person" fold into this page: a door each, with its count.
      (await suggestedPairs(tx, 50)).length,
    ] as const);
    const folds = foldDoors(locale, [
      { href: '/app/customers/labels', label: 'customers.labels', count: labels.length, keep: true },
      { href: '/app/customers/same-person', label: 'samePerson.nav', count: pairs },
    ]);
    reply.header('cache-control','private, no-store');
    // Block 4.4 — the notice a route left on its way here (staff sent away from the customer import, "the owner
    // decides"): drawn above the list, as Labels and Feedback draw theirs, and cleared once read.
    return {title:t(locale,'customers.all'),bodyHtml:customerArea(`${flashBanner(takeFlash(req, reply))}${renderCustomers(data,locale,new Date(),{labels,returnHref:req.url,choices,owner:personOf(s).isOwner,segments,folds})}`,locale,'all')};
  }));
  // Jury fix G4 (IA-27) — one customer typed in, by the owner (the customer list is theirs to grow, as the import is).
  app.get('/app/customers/add', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.customer.add.title'), active: 'customers', bodyHtml: customerArea(renderCustomerAdd(locale), locale, 'all') }));
  });
  /** A field over its length rolls the whole save back, and the form comes back saying which. */
  class FieldTooLong extends Error { constructor(readonly field: string, readonly fields: readonly { id: string; name: string }[]) { super('field too long'); } }
  const detailsOf = (req: FastifyRequest): CustomerDetails => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const v = (k: string) => typeof b[k] === 'string' ? (b[k] as string).slice(0, 2000) : '';
    return { name: v('name'), phone: v('phone'), email: v('email'), country: v('country'), language: v('language'), notes: v('notes') };
  };
  app.post('/app/customers/add', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const d = detailsOf(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => addCustomer(tx, bid.value, d, personOf(s).id));
    if (out.ok) return flashTo(reply, `/app/customers/${encodeURIComponent(out.id)}`, 'juryG.customer.flash.added', { name: d.name.trim() || d.phone.trim() || d.email.trim() });
    if ('exists' in out) return flashTo(reply, `/app/customers/${encodeURIComponent(out.exists)}`, 'juryG.customer.flash.exists');
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'juryG.customer.add.title'), active: 'customers', bodyHtml: customerArea(renderCustomerAdd(locale, d, out.error), locale, 'all') }));
  });
  // Jury fix G4 (DESK-37) — the list as a file, with the filters and order the owner is looking at. Owner only: it is
  // every customer's contact details at once. Read 100 at a time through the list's own query, up to EXPORT_MAX.
  app.get('/app/customers/export.csv', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const query = customerQuery(req);
    const filters = customerFilters(query);
    const EXPORT_MAX = CUSTOMER_EXPORT_MAX;
    const lines: string[] = [['name', 'phone', 'email', 'channels', 'labels', 'orders', 'spent', 'currency', 'last_contact'].join(',')];
    await withTenantTx(deps.db, bid.value, async (tx) => {
      let after: string | undefined;
      for (let n = 0; n < EXPORT_MAX; n += 100) {
        const p = await readCustomersPage(tx, { businessId: bid.value, viewerId: personOf(s).id,
          ...(query.q !== undefined ? { q: query.q } : {}), ...(query.label !== undefined ? { label: query.label } : {}),
          filters, size: 100, ...(after ? { after } : {}) });
        for (const r of p.rows) lines.push([r.name ?? '', r.phone ?? '', r.email ?? '', r.channels.join(' '), r.labels.map((l) => l.name).join('; '),
          String(r.value.orders), r.value.spent ? String(r.value.spent.amount) : '', r.value.spent?.currency ?? '',
          r.lastContactAt ? r.lastContactAt.toISOString() : ''].map(csvCell).join(','));
        if (!p.next) break;
        after = p.next;
      }
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return reply.header('cache-control', 'private, no-store').header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="customers-${stamp}.csv"`)
      .send(`\ufeff${lines.join('\r\n')}\r\n`);
  });
  // Jury fix G4 — the customer's own details, changed by the owner: a form of its own, opened from their page.
  const detailsPage = (req: FastifyRequest, reply: FastifyReply, id: string, d: CustomerDetails, error: DetailsError | null,
    custom: CustomFields, bad = false) => {
    const locale = localeOf(req);
    return reply.code(error || bad ? 400 : 200).type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.customer.details'), active: 'customers', bodyHtml: customerArea(renderCustomerDetails(locale, id, d, error, custom), locale, 'all') }));
  };
  /** The typed values of the business's own fields: `field.<id>` → value. */
  const fieldValuesOf = (req: FastifyRequest): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries((req.body ?? {}) as Record<string, unknown>)) {
      const m = /^field\.([0-9a-f-]{36})$/i.exec(k);
      if (m && typeof v === 'string') out[m[1]!.toLowerCase()] = v.slice(0, 2000);
    }
    return out;
  };
  app.get('/app/customers/:clientId/details', async (req, reply) => {
    const id = (req.params as { clientId: string }).clientId;
    const s = await ownerOnly(req, reply, 'data_rights', `/app/customers/${encodeURIComponent(id)}`);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const got = bid.ok && UUID.test(id) ? await withTenantTx(deps.db, bid.value, async (tx) => {
      const d = await readDetails(tx, bid.value, id.toLowerCase());
      return d ? { d, fields: await listCustomerFields(tx, bid.value), values: await readFieldValues(tx, bid.value, id.toLowerCase()) } : null;
    }) : null;
    if (!got) return reply.callNotFound();
    return detailsPage(req, reply, id.toLowerCase(), got.d, null, { fields: got.fields, values: Object.fromEntries(got.values.map((v) => [v.fieldId, v.value])) });
  });
  app.post('/app/customers/:clientId/details', async (req, reply) => {
    const id = (req.params as { clientId: string }).clientId;
    const back = `/app/customers/${encodeURIComponent(id)}`;
    const s = await ownerOnly(req, reply, 'data_rights', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(id)) return reply.callNotFound();
    const d = detailsOf(req);
    const typed = fieldValuesOf(req);
    // The details and the business's own fields are one save: either both land or neither does.
    const out = await withTenantTx(deps.db, bid.value, async (tx) => {
      const fields = await listCustomerFields(tx, bid.value);
      const saved = await saveDetails(tx, bid.value, id.toLowerCase(), d);
      if (!saved.ok) return { saved, fields, tooLong: null };
      const own = await saveFieldValues(tx, bid.value, id.toLowerCase(), typed);
      if (!own.ok) throw new FieldTooLong(own.field, fields);
      return { saved, fields, tooLong: null };
    }).catch((e: unknown) => { if (e instanceof FieldTooLong) return { saved: { ok: true as const }, fields: e.fields, tooLong: e.field }; throw e; });
    if (out.saved.ok && !out.tooLong) return flashTo(reply, back, 'juryG.customer.flash.saved');
    if (!out.saved.ok && out.saved.error === 'gone') return flashTo(reply, '/app/customers', 'juryG.customer.flash.gone');
    return detailsPage(req, reply, id.toLowerCase(), d, out.saved.ok || out.saved.error === 'gone' ? null : out.saved.error, { fields: out.fields, values: typed, tooLong: out.tooLong }, true);
  });
  // Jury fix G4 part 2 (0261, DESK-M17) — the business's own fields, named and taken off by the owner.
  const fieldsPage = (req: FastifyRequest, reply: FastifyReply, fields: readonly { id: string; name: string }[], error: 'name' | 'exists' | 'limit' | null, typed: string) => {
    const locale = localeOf(req);
    return reply.code(error ? 400 : 200).type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.fields.title'), active: 'customers', bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderCustomerFields(locale, fields, error, typed)}`, locale, 'all') }));
  };
  app.get('/app/customers/fields', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    return fieldsPage(req, reply, await withTenantTx(deps.db, bid.value, (tx) => listCustomerFields(tx, bid.value)), null, '');
  });
  app.post('/app/customers/fields', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers/fields');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const raw = (req.body as Record<string, unknown> | undefined)?.['name'];
    const name = typeof raw === 'string' ? raw.slice(0, 200) : '';
    const out = await withTenantTx(deps.db, bid.value, async (tx) => ({ r: await addCustomerField(tx, bid.value, name, personOf(s).id), fields: await listCustomerFields(tx, bid.value) }));
    if (out.r.ok) return flashTo(reply, '/app/customers/fields', 'juryG.fields.flash.added', { name: name.replace(/\s+/g, ' ').trim() });
    return fieldsPage(req, reply, out.fields, out.r.reason, name);
  });
  app.post('/app/customers/fields/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers/fields');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (bid.ok && UUID.test(id)) await withTenantTx(deps.db, bid.value, (tx) => removeCustomerField(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/customers/fields', 'juryG.fields.flash.removed');
  });
  // Jury fix G4 part 2 (0261, DESK-M17) — a Customers list saved by name: its filters, as the list's own address.
  app.post('/app/customers/segments', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const query = segmentQuery(Object.fromEntries(new URLSearchParams(typeof b['query'] === 'string' ? b['query'].slice(0, 2000) : '')));
    const name = typeof b['name'] === 'string' ? b['name'].slice(0, 200) : '';
    const out = await withTenantTx(deps.db, bid.value, (tx) => saveSegment(tx, bid.value, name, query, personOf(s).id));
    const to = `/app/customers${query ? `?${query}` : ''}`;
    return out.ok ? flashTo(reply, to, 'juryG.customers.saved.flash.saved', { name: name.replace(/\s+/g, ' ').trim() })
      : flashTo(reply, to, 'juryG.customers.saved.flash.refused');
  });
  app.post('/app/customers/segments/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (bid.ok && UUID.test(id)) await withTenantTx(deps.db, bid.value, (tx) => removeSegment(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/customers', 'juryG.customers.saved.flash.removed');
  });
  // Jury fix E5 — one search for the whole workspace, at the rail's foot (globalSearch.ts). Invoices are searched for
  // the owner only, where Books is on (staff do not read Books; an accountant's routes are the books', ACCOUNTANT_ALSO).
  app.get('/app/search', authed('search', async (s, req, locale, reply) => {
    reply.header('cache-control', 'private, no-store');
    const raw = (req.query as Record<string, unknown> | undefined)?.['q'];
    const q = typeof raw === 'string' ? raw.trim().slice(0, SEARCH_MAX) : '';
    const bid = parseBusinessId(s.businessId);
    if (!q || !bid.ok) return { title: t(locale, 'search.title'), bodyHtml: renderSearch(locale, q, null) };
    const hits = await withTenantTx(deps.db, bid.value, (tx) => searchWorkspace(tx, q, { invoices: booksShown() && personOf(s).isOwner }));
    return { title: t(locale, 'search.title'), bodyHtml: renderSearch(locale, q, hits) };
  }));
  // Jury fix E7 — the alerts list's place at the rail's foot (alertsList.ts): what C4's batched alerts tell, read now.
  app.get('/app/alerts', authed('alerts', async (s, _req, locale, reply) => {
    reply.header('cache-control', 'private, no-store');
    const bid = parseBusinessId(s.businessId);
    const [now, items, queues] = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => [await readAlertsNow(tx), await readAlertItems(tx, personOf(s).id), await readBuyerCounts(tx, personOf(s).id)] as const)
      : [{ replies: 0, window: 0, failed: 0 }, []] as const;
    return { title: t(locale, 'deskAlerts.title'), bodyHtml: renderAlerts(locale, now, { settings: true, items, ...(queues ? { queues } : {}), now: new Date() }) };
  }));
  app.get('/app/customers/orders', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) { reply.code(404); return missingPage(locale,t(locale,'order.notFound'), {href:'/app/customers',label:t(locale,'customers.back')}); }
    const query = customerQuery(req);
    const data = await withTenantTx(deps.db,bid.value,(tx)=>readCustomerOrdersPage(tx,{businessId:bid.value,...query,
      ...(query.client !== undefined ? {clientId:query.client} : {})}));
    reply.header('cache-control','private, no-store');
    // Jury fix E13 — sample requests fold into Orders: a door, with how many wait, where samples are a thing at all.
    const samples = exportSettingsShown() ? (await loadSamples(deps.db, s.businessId)).waiting.length : 0;
    const folds = foldDoors(locale, [{ href: '/app/customers/samples', label: 'settingsArea.sampleRequests', count: samples }]);
    return {title:t(locale,'customers.orders'),bodyHtml:customerArea(renderCustomerOrders(data,locale,new Date(),{returnHref:req.url,folds}),locale,'orders')};
  }));

  // Rule 158 (the owner, 2026-12-10): the assistant's own page is gone. Its setup is the Settings window's Assistant
  // groups, where this address now opens; what waited on it (replies to check, questions to teach) is on Today.
  app.get('/app/assistant', movedPage(ASSISTANT_PAGE_NOW));
  for(const screen of ['checks','history','learning','talk'] as const)app.get(`${ASSISTANT_HOME}/${screen}`,movedPage(dailyAssistantScreen(screen)!));
  app.get('/app/assistant/review',authed('assistant',async(s,req,locale,reply)=>({title:t(locale,'assistantArea.review'),bodyHtml:renderEmployeeScreen('checks',await loadEmployee(deps.db,s.businessId),locale,takeFlash(req,reply),undefined,personOf(s))})));

  app.get('/app/assistant/activity',authed('assistant',async(s,req,locale)=>{
    const bid=parseBusinessId(s.businessId);if(!bid.ok)return missingPage(locale,t(locale,'assistantArea.activityEmpty'),{href:ASSISTANT_PAGE_NOW,label:t(locale,'nav.assistant')});
    const pageNumber=Number((req.query as {page?:unknown}).page),only=activityShow((req.query as {show?:unknown}).show);
    const events=await withTenantTx(deps.db,bid.value,tx=>readAssistantActivity(tx,bid.value,{page:pageNumber,show:only}));
    return {title:t(locale,'assistantArea.activity'),bodyHtml:renderAssistantActivity(events,locale,only)};
  }));

  // ── Jury fixes K1–K4 (2026-12-07): ONE Reports page, one period, four sections (src/db/reports.ts, web/reports.ts) ──
  // The old views answer with their place on it: Sales (`range`), the assistant's "This month" (`view=assistant`),
  // "Getting started" (`view=setup`: it left Reports, its figures are these) and the Monthly report (its month).
  const reportsHref = (period: string, hash = '') => `${period === 'month' ? '/app/results' : `/app/results?period=${encodeURIComponent(period)}`}${hash}`;
  app.get('/app/results', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const query = req.query as { range?: unknown; period?: unknown; view?: unknown; month?: unknown; channel?: unknown };
    if (query.view === 'assistant' || query.view === 'setup') {
      const period = parsePeriod(query);
      return reply.redirect(reportsHref(period === 'bad' ? 'month' : period, query.view === 'assistant' ? '#assistant' : ''), 302);
    }
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    const asked = parsePeriod(query);
    const now = new Date();
    const read = await withTenantTx(deps.db, bid.value, async (tx) => {
      const frame = await monthFrame(tx, bid.value, now);
      // A month after the current one, before the workspace began, or not a period at all: the nearest one there is.
      const period: ReportPeriod = asked === 'bad' ? 'month' : asked === frame.current ? 'month'
        : isMonth(asked) && asked > frame.current ? 'month' : isMonth(asked) && asked < frame.first ? frame.first as ReportPeriod : asked;
      if (period !== asked || (query.range !== undefined && query.period === undefined)) return { redirect: period } as const;
      const report = await loadReport(tx, bid.value, period, now);
      // Rule 181 — the Support part: every channel, or the one the owner chose.
      const channel = typeof query.channel === 'string' && /^[a-z_]{1,32}$/.test(query.channel) ? query.channel : null;
      return { report, support: await loadSupportReport(tx, bid.value, report.frame, channel, now) } as const;
    });
    if ('redirect' in read) return reply.redirect(reportsHref(read.redirect), 302);
    const report = read.report;
    const owner = personOf(s).isOwner;
    // The ad spend card keeps its own months, in the ad account's zone; an earlier month asks it for the same month.
    const adMonth = query.month ?? (isMonth(report.frame.period) ? report.frame.period : undefined);
    const bodyHtml = renderReport(report, locale, {
      support: read.support, owner, team: await seesTeamNow(s), flash: takeFlash(req, reply), setupDone: (setupState()?.next ?? null) === null,
      adSpend: await adSpendCard(s, locale, adMonth),
    });
    reply.header('cache-control', 'private, no-store');
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'nav.reports'), active: 'analytics', bodyHtml }));
  });

  /** Block 4.3's month page is a period of Reports now: its address (the monthly e-mail's link) answers with it. */
  const monthBack = (raw: unknown) => reportsHref(isMonth(raw) ? raw : 'month');
  app.get('/app/results/month', async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    return reply.redirect(monthBack((req.query as Record<string, unknown>)['month']), 302);
  });
  /** The owner's minutes per reply (the design spec §2.1): 1–60, or empty to show no estimate. A refusal changes nothing. */
  app.post('/app/results/month/minutes', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const period = parsePeriod({ period: b['period'] });
    const back = reportsHref(period === 'bad' ? 'month' : period, '#assistant');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !personOf(s).isOwner) return flashTo(reply, back, 'monthMail.flash.ownerOnly');
    const typed = readMinutesPerReply(b['minutes']);
    if (!typed.ok) return flashTo(reply, back, 'monthMail.flash.minutesInvalid');
    await withTenantTx(deps.db, bid.value, (tx) => saveMinutesPerReply(tx, bid.value, typed.minutes, personOf(s).id));
    return typed.minutes === null ? flashTo(reply, back, 'monthMail.flash.minutesCleared')
      : flashTo(reply, back, 'monthMail.flash.minutesSaved', { minutes: typed.minutes });
  });
  /**
   * The monthly e-mail on or off (the design spec §3.3), the owner's. `mail` is `on` or `off`; anything else can only be
   * a hand-made request: a 400, nothing changed, no notice.
   */
  app.post('/app/results/month/mail', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    // Jury fix S4 (2026-12-04): the switch is on Notifications now; it answers back there.
    const back = b['from'] === 'notifications' ? `${NOTIFICATIONS_SAVE}#monthly` : monthBack(b['month']);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !personOf(s).isOwner) return flashTo(reply, back, 'monthMail.flash.ownerOnly');
    const mail = b['mail'];
    if (mail !== 'on' && mail !== 'off') return reply.code(400).type('text/plain; charset=utf-8').send('Bad request');
    await withTenantTx(deps.db, bid.value, (tx) => saveMonthMail(tx, bid.value, mail === 'on', personOf(s).id));
    return flashTo(reply, back, mail === 'on' ? 'monthMail.flash.mailOn' : 'monthMail.flash.mailOff');
  });

  // ── V2 · the calendar: a read-only list of dates already on record ─────────
  // Reached from Buyers. No writes, no job, no table: a view over the columns
  // that already hold a date. Follow-ups show only where the outreach area is on.
  // The owner's correction (2026-10-04) — one screen, the month and the list together. The old views'
  // addresses (?view=, ?at=, ?from=) answer with the same place on this screen, the day they meant chosen.
  const calendarPage = authed('calendar', async (s, req, locale, reply) => {
    const now = new Date();
    // The design pass — the week starts on the business's country's first day.
    const bid = parseBusinessId(s.businessId);
    const firstDay = bid.ok ? firstDayOfWeek(await withTenantTx(deps.db, bid.value, (tx) => businessCountry(tx, bid.value))) : 1;
    const ask = parseCalendarQuery(req.query, now, firstDay);
    const flash = takeFlash(req, reply);
    return `${flashBanner(flash)}${renderCalendar(await loadCalendar(deps.db, s.businessId, { ...ask, outreach: outreachShown() }, now), locale,
      { ask, now })}`;
  });
  app.get('/app/calendar', async (req, reply) => {
    const old = legacyCalendarAddress(req.query, new Date());
    if (old !== null) return reply.redirect(sessionOf(req) ? old : '/login');
    return calendarPage(req, reply);
  });

  /**
   * 0082 — the owner's own dates: put one on the calendar, or take it off
   * (archived, never deleted). Staff may too, as they may set closures (rule
   * 11): a date on the calendar is neither a price nor a go-live condition.
   */
  app.post('/app/calendar/entries', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/calendar');
    const r = readEntry((req.body ?? {}) as Record<string, unknown>, workspaceZone());
    if (!r.ok) {
      // Phase 7 — the calendar again, its add form open, the reason under the field and what was typed in it.
      const locale = localeOf(req);
      const kept = keptFrom(locale, `calendar.flash.${r.problem}`, (req.body ?? {}) as Record<string, unknown>);
      if (!kept) return flashTo(reply, '/app/calendar', `calendar.flash.${r.problem}` as MessageKey);
      const now = new Date();
      const firstDay = firstDayOfWeek(await withTenantTx(deps.db, bid.value, (tx) => businessCountry(tx, bid.value)));
      // Back on the day being added, when it is a day: the form sits beside it.
      const ask = parseCalendarQuery({ day: (req.body as Record<string, unknown> | undefined)?.['day'] }, now, firstDay);
      return sentBack(req, reply, 'calendar', renderCalendar(await loadCalendar(deps.db, s.businessId, { ...ask, outreach: outreachShown() }, now), locale,
        { ask, now, kept }));
    }
    const entry = r.entry;
    await withTenantTx(deps.db, bid.value, (tx) => addEntry(tx, bid.value, entry, personOf(s).id));
    // On the screen, the day it was added on chosen, so the owner sees it there.
    const added = dayKey(entry.startsAt, workspaceZone());
    return flashTo(reply, `/app/calendar?month=${added.slice(0, 7)}&day=${added}`, 'calendar.flash.added');
  });

  app.post('/app/calendar/entries/:id/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
    const gone = await withTenantTx(deps.db, bid.value, (tx) => removeEntry(tx, bid.value, id, personOf(s).id));
    return gone ? flashTo(reply, '/app/calendar', 'calendar.flash.removed', undefined, `/app/calendar/entries/${id}/restore`)
      : flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
  });

  // Audit batch 3 (B13) — a promise kept, by the owner's (or staff's) word: off what is owed, ✓ on the calendar.
  app.post('/app/calendar/promises/:id/kept', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notKept');
    const kept = await withTenantTx(deps.db, bid.value, (tx) => markPromiseKept(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/calendar', kept ? 'calendar.flash.kept' : 'calendar.flash.notKept');
  });

  // Phase 5 — Undo, from the notice that followed taking a date off.
  app.post('/app/calendar/entries/:id/restore', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
    const back = await withTenantTx(deps.db, bid.value, (tx) => restoreEntry(tx, bid.value, id));
    return flashTo(reply, '/app/calendar', back ? 'calendar.flash.restored' : 'calendar.flash.notFound');
  });

  // ── Block 4.4 — customers from a file (src/api/web/contactImportRoutes.ts), owner only ───────────────────────────
  contactImportScope(app, {
    db: deps.db,
    owner: async (req, reply) => {
      const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
      return s ? { businessId: s.businessId, actor: personOf(s).id } : null;
    },
    locale: localeOf,
    takeFlash,
    flashTo: (reply, path, key) => flashTo(reply, path, key),
    page,
    evict: (businessId) => facts.evict(businessId),
  });

  // Jury fix D3 — Getting started and Going live are ONE page now, in the assistant's area (docs/history/JURY-FIXES.md, the
  // Assistant-area map): the one list, Start, Stop and what waits on others. The old addresses answer with it.
  app.get('/app/get-started', movedPage(GO_LIVE_PATH));
  app.get('/app/assistant/permissions/ready', movedPage(GO_LIVE_PATH));

  app.get('/app/onboarding/practice',movedPage('/app/assistant/practice#checklist'));
  app.get('/app/ready',movedPage('/app/assistant/practice#readiness'));
}
