import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { SITE_SLUGS } from '../../src/api/site/shell.js';
import { sql } from 'kysely';
import { seedRunTenant, RUN_BIZ, RUN_NS } from './tenant.js';
import { buttonsAndDoors } from '../parity/buttons-and-doors.js';
import { unisolatedFigures, unisolatedLatin } from '../parity/isolates.js';
import { thirdPartyIn, pageRequests, cssRequests, scriptRequests, offList } from '../parity/third-party.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { ENGLISH_ON_PURPOSE, BRANDS } from '../parity/english-on-purpose.js';
import { withoutSpotEmoji } from '../parity/spot-emoji.js';

/**
 * M36.0 — EVERY SURFACE, AGAINST A TENANT THAT HAS ROWS IN IT.
 *
 * M35's proof page carried a query with a set-returning function in a JOIN
 * condition. It threw 0A000 — but ONLY for a conversation that had taught
 * knowledge attached, which is the exact case the feature exists for. Both
 * suites missed it: the parity tests render from a fixture, so they exercise
 * the renderer and never the query.
 *
 * The sibling risk is worse, because it is systemic. An EMPTY tenant is the
 * safest possible input and the least representative one: every join returns
 * nothing, every optional block is skipped, and a query that only breaks when
 * rows exist passes cleanly.
 *
 * WHAT THE EXISTING WALK ACTUALLY DID, before this file. boot.test.ts loops
 * CONTEXTUAL_ROUTES and asserts 200, against the seeded run tenant — so it was
 * populated, not empty, which is better than the brief assumed. But it covered
 * only that list minus two exclusions: no NAV route, no parameterised route
 * (`/app/inbox/:id`, `/app/products/:id`, `/app/knowledge/:id`), and not
 * `/p/:token`. The proof page was reachable by no walk at all.
 *
 * This walks EVERY registered GET route, with REAL ids from the seeded demo
 * factory — 12 products, 6 buyers, 5 conversations, taught knowledge, quotes,
 * trust history — and a proof link issued through the owner's own route so the
 * public page is exercised against a real quote rather than a fixture.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;


d('M36.0 · every surface answers on a POPULATED tenant (requires DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let advisorDb: import('../../src/db/client.js').Db;
  let cookie = '';
  const routes: string[] = [];
  const real: Record<string, string> = {};
  /**
   * Phase 2c (and the public links after it) — a link route walked with its OWN credential, minted in setup through
   * the owner's route; every other `:token` is the price link's. A route with no credential of its own is walked as
   * before.
   */
  const ownToken: Record<string, string> = {};
  const tokenParams = (url: string): Record<string, string | undefined> =>
    ownToken[url] ? { ...real, token: ownToken[url] } : real;
  const CODE = 'surface-walk-code';
  /**
   * CC-26 — the live line's addresses answer only with the mark a page was
   * drawn at (a request without one is refused, 400). Walked here the way a
   * page asks them, with a well-formed mark from long ago, so their reads run
   * on these real rows like every page's; `live-refresh.test.ts` holds what
   * they answer.
   */
  const STALE_MARK: Record<string, string> = {
    '/app/live/home': '0.0.0.0.0.0',
    '/app/live/today': '0.0.0.0.0.0',
    '/app/live/buyers': '0.0000000000000000',
    '/app/live/channels': '0.0000000000000000',
    '/app/live/conversation/:conversationId': '0.0.00000000',
    '/app/live/practice': '0.0.00000000',
    // Phase 6 — Billing watches for the card Stripe is confirming.
    '/app/live/billing': '0.none',
    // The warmth run, phase 8 — every page asks the rail how many wait, from the count it was drawn with.
    '/app/live/rail': '0',
  };
  const asked = (url: string, target: string): string =>
    STALE_MARK[url] ? `${target}?since=${STALE_MARK[url]}` : target;

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb, createReadOnlyDb, withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    advisorDb = createReadOnlyDb(DATABASE_URL!);
    const bid = parseBusinessId(RUN_BIZ); if (!bid.ok) throw new Error('fixture');

    // D — every GET route must answer, including the outreach area's, which
    // exists only where the area is switched on. On for this tenant; the OFF
    // state (404s, no links) is outreach-area.test.ts.
    await withTenantTx(db, bid.value, (tx) =>
      // A6 (0176) — and the books, which also exist only where they are switched on (off: books-roles.test.ts).
      // Audit B17 — and the Moroccan FEC, which exists only for Moroccan books: an ICE on record (off: audit-batch-2.test.ts).
      sql`update businesses set outreach_area = true, books_area = true, legal_ice = '001234567000089' where id = ${RUN_BIZ}::uuid`.execute(tx));

    // REAL ids out of the seeded data, not invented ones: a route given a
    // nonexistent id takes its not-found branch and never runs the query that
    // matters.
    await withTenantTx(db, bid.value, async (tx) => {
      const one = async (q: string) =>
        (await sql<{ id: string }>`${sql.raw(q)}`.execute(tx)).rows[0]?.id ?? '';
      real['conversationId'] = await one(
        `select id::text as id from conversations where business_id = '${RUN_BIZ}' limit 1`);
      real['productId'] = await one(
        `select id::text as id from products where business_id = '${RUN_BIZ}' limit 1`);
      real['id'] = await one(
        `select id::text as id from product_knowledge where business_id = '${RUN_BIZ}' limit 1`);
    });
    expect(real['conversationId'], 'the seed produced no conversation').not.toBe('');

    // P3 — the workspace has practised once: its copy, and a practice line, so
    // Practice and its live line are drawn on real rows too.
    {
      const { refreshPractice, practiceConversation } = await import('../../src/db/practice.js');
      const copy = await refreshPractice(db, bid.value);
      await withTenantTx(db, copy, async (tx) => {
        const conv = await practiceConversation(tx, copy);
        await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                  values (${conv}::uuid, ${`practice:walk-${RUN_BIZ}`}, 'inbound', 'text', 'How much for 5,000 pieces?', now())
                  on conflict do nothing`.execute(tx);
      });
    }
    expect(real['productId'], 'the seed produced no product').not.toBe('');

    // K1 — a list being checked, from a photo, with a discount given: its
    // review, its floors page and its photo are drawn on real rows.
    real['importId'] = await withTenantTx(db, bid.value, async (tx) => {
      const rows = [
        { key: 'p1-1', line: 'Canvas tote $12.00', photo: 1, sku: null, name: 'Canvas tote', nameZh: null, price: 12, unit: 'item', moq: null,
          names: [], refused: null, removed: false, ticked: false, challenge: 'ask', reopened: false, edited: false },
        { key: 'p1-2', line: 'Hoodie S-M $40 / L-XL $45', photo: 1, sku: null, name: 'Hoodie S-M / L-XL', nameZh: null, price: 40, unit: 'item', moq: 5,
          names: ['hoodie'], refused: null, removed: false, ticked: true, challenge: null, reopened: false, edited: true },
        { key: 'p1-3', line: 'PRICE LIST', photo: 1, sku: null, name: 'PRICE LIST', nameZh: null, price: null, unit: 'item', moq: null,
          names: [], refused: 'no_price_on_page', removed: false, ticked: false, challenge: null, reopened: false, edited: false },
      ];
      const id = (await sql<{ id: string }>`
        insert into catalog_imports (business_id, kind, currency, rows, discount_pct, created_by)
        values (${RUN_BIZ}, 'photo', 'USD', ${JSON.stringify(rows)}::jsonb, 10, 'owner') returning id::text as id`.execute(tx)).rows[0]!.id;
      await sql`insert into catalog_import_photos (business_id, import_id, position, media_type, bytes, transcript)
                values (${RUN_BIZ}, ${id}::uuid, 1, 'image/png', ${Buffer.from('walk-photo')}, 'Canvas tote $12.00')`.execute(tx);
      return id;
    });
    real['n'] = '1';

    // THE DEMO SEED CREATES NO QUOTES. A "fully populated fake company" with no
    // quote cannot exercise the quote context, the proof link, or anything
    // downstream of a price — which is why the proof page had no walk covering
    // it. One is added here so this test means something; the seed itself
    // arguably should grow one, which is reported rather than changed under a
    // test's feet.
    await withTenantTx(db, bid.value, async (tx) => {
      const n = (await sql<{ n: number }>`
        select count(*)::int as n from quotes where business_id = ${RUN_BIZ}`.execute(tx)).rows[0]!.n;
      if (n === 0) {
        await sql`insert into quotes (business_id, conversation_id, product_id, quantity,
                                      inputs, unit_price_usd, total_usd, engine_version)
                  values (${RUN_BIZ}, ${real['conversationId']}::uuid, ${real['productId']}::uuid,
                          20000, '{}'::jsonb, 0.85, 17000, 'surface-walk')`.execute(tx);
      }
      // And a knowledge_used event, so the LATERAL that shipped broken is on
      // the path this walk takes rather than skipped as an empty join.
      if (real['id']) {
        await sql`insert into conversation_events (business_id, conversation_id, type, payload)
                  values (${RUN_BIZ}, ${real['conversationId']}::uuid, 'knowledge_used',
                          ${JSON.stringify({ ids: [real['id']] })}::jsonb)`.execute(tx);
      }
    });

    process.env['PILOT_BUSINESS_ID'] = RUN_BIZ;
    app = Fastify({ logger: false });
    app.addHook('onRoute', (r) => {
      const ms = Array.isArray(r.method) ? r.method : [r.method];
      // `/logout` is not a surface: since 0243 it ends the walk's own session on the server, so every page after it
      // would be the sign-in page.
      if (ms.includes('GET') && r.url !== '/logout') routes.push(r.url);
    });
    registerWebApp(app, {
      db, advisorDb, businessId: RUN_BIZ, accessCode: CODE,
      // The component gallery is a local instance's switch (COMPONENT_GALLERY=on), for the installation's
      // own workspace — which this walk's is: switched on, so the gallery is walked like every page.
      componentGallery: true,
      sessionSecret: 'a-test-session-secret-of-sufficient-length',
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
      // 0238 — ad spend is drawn only where the installation has its login: on here, so Results' card and the
      // connect routes are walked on real rows. Meta is never asked (a GET draws; the read is the daily job's).
      adsLogin: { appId: '4070500000000001', appSecret: 'walk-secret', configId: '9876543210' },
      adsFetch: async () => { throw new Error('the walk never asks Meta'); },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    // 0238 — a live ad account with this month's spend, an unknown placement among it, so Results draws every line.
    await withTenantTx(db, bid.value, async (tx) => {
      await sql`insert into ad_spend_connections (business_id, ad_account_id, ad_account_name, account_currency, timezone_name, token_ciphertext, token_fingerprint, connected_by)
        select ${RUN_BIZ}::uuid, '123450000', 'Walk ads 2', 'USD', 'Asia/Shanghai', 'v1.walk', 'walk', 'owner'
         where not exists (select 1 from ad_spend_connections where business_id = ${RUN_BIZ}::uuid and archived_at is null)`.execute(tx);
      const acct = (await sql<{ a: string }>`select ad_account_id as a from ad_spend_connections where business_id = ${RUN_BIZ}::uuid and archived_at is null`.execute(tx)).rows[0]!.a;
      for (const [platform, amount] of [['instagram', '1234.56'], ['facebook', '7.5'], ['messenger', '0.99'], ['zz_walk_place', '3']] as const) {
        await sql`insert into ad_spend_days (business_id, ad_account_id, day, platform, amount, currency, timezone_name)
          values (${RUN_BIZ}::uuid, ${acct}, (now() at time zone 'Asia/Shanghai')::date, ${platform}, ${amount}, 'USD', 'Asia/Shanghai')
          on conflict do nothing`.execute(tx);
      }
    });

    const login = await app.inject({
      method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');

    // A REAL proof link, issued through the owner's route, so /p/:token is
    // walked against an actual quote with actual taught knowledge behind it.
    // This is the precise shape that was broken and shipped.
    const conv = await withTenantTx(db, bid.value, (tx) => sql<{ id: string }>`
      select c.id::text as id from conversations c
       join quotes q on q.conversation_id = c.id
       where c.business_id = ${RUN_BIZ} limit 1`.execute(tx).then((r) => r.rows[0]?.id));
    if (conv) {
      await app.inject({ method: 'POST', url: `/app/inbox/${conv}/proof`, headers: { cookie } });
      const tk = await withTenantTx(db, bid.value, (tx) => sql<{ token: string }>`
        select token from quote_proofs where business_id = ${RUN_BIZ} and revoked_at is null limit 1`
        .execute(tx).then((r) => r.rows[0]?.token));
      if (tk) real['token'] = tk;
    }
    // Phase 2c — a REAL proforma link, made through the owner's route on an order with what a proforma needs (a
    // price, the owner's payment terms, a delivery term): the seed has no order, so this is the walk's one.
    const order = await withTenantTx(db, bid.value, (tx) => sql<{ id: string }>`
      insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit,
                          agreed_unit_price_usd, total_value_usd, currency, status, confirmed_at, payment_terms, incoterm)
      select ${`PI-${RUN_NS}`}, c.business_id, c.client_id, c.id, ${real['productId']}::uuid, 2500, 'pcs', 1.95, 4875, 'USD',
             'confirmed', now() - interval '1 day', '30% deposit, 70% before shipment', 'FOB Ningbo'
        from conversations c where c.id = ${real['conversationId']}::uuid
      returning id::text as id`.execute(tx).then((r) => r.rows[0]?.id));
    if (order) {
      await app.inject({ method: 'POST', url: `/app/orders/${order}/proforma-link`, payload: 'from=order',
        headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' } });
      const pi = await withTenantTx(db, bid.value, (tx) => sql<{ t: string | null }>`
        select proforma_token as t from orders where id = ${order}::uuid`.execute(tx).then((r) => r.rows[0]?.t ?? null));
      if (pi) ownToken['/pi/:token'] = pi;
    }
    // Phase 2d — a REAL product photo, kept through the owner's route: /media/:token is walked with its own address.
    const BOUNDARY = '----walk2d';
    await app.inject({
      method: 'POST', url: `/app/products/${real['productId']}/photo`,
      headers: { cookie, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
      payload: Buffer.concat([
        Buffer.from(`--${BOUNDARY}\r\nContent-Disposition: form-data; name="photo"; filename="walk.png"\r\nContent-Type: image/png\r\n\r\n`),
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]), Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
    });
    const photo = await withTenantTx(db, bid.value, (tx) => sql<{ t: string | null }>`
      select token as t from product_images where product_id = ${real['productId']}::uuid and token is not null`
      .execute(tx).then((r) => r.rows[0]?.t ?? null));
    if (photo) ownToken['/media/:token'] = photo;
    // The catalogue has a separate, explicitly selected publication grant; another token must remain 404.
    const { seedCatalogueForWalk } = await import('./catalogue-fixture.js');
    const catalogue = await seedCatalogueForWalk(db, bid.value);
    ownToken['/catalogue-media/:token'] = catalogue.token;
    real['batchId'] = catalogue.batchId;
  }, 90_000);

  afterAll(async () => { await app?.close(); await advisorDb?.destroy(); await db?.destroy(); });

  it('the seeded tenant actually has rows — otherwise this walk proves nothing', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(RUN_BIZ); if (!bid.ok) throw new Error('fixture');
    const counts = await withTenantTx(db, bid.value, (tx) => sql<{
      products: number; convos: number; knowledge: number; quotes: number;
    }>`
      select (select count(*)::int from products where business_id = ${RUN_BIZ}) as products,
             (select count(*)::int from conversations where business_id = ${RUN_BIZ}) as convos,
             (select count(*)::int from product_knowledge where business_id = ${RUN_BIZ}) as knowledge,
             (select count(*)::int from quotes where business_id = ${RUN_BIZ}) as quotes
    `.execute(tx).then((r) => r.rows[0]!));
    expect(counts.products).toBeGreaterThan(0);
    expect(counts.convos).toBeGreaterThan(0);
    expect(counts.quotes).toBeGreaterThan(0);
  });

  it('EVERY GET route renders against real data — not one of them 500s', async () => {
    const broken: string[] = [];
    for (const url of [...new Set(routes)]) {
      // Params get REAL values; anything unknown is skipped rather than probed
      // with a fake id, which would silently exercise the not-found branch.
      let target = url;
      let skip = false;
      for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
        const v = tokenParams(url)[m[1]!];
        if (!v) { skip = true; break; }
        target = target.replace(`:${m[1]}`, encodeURIComponent(v));
      }
      if (skip) continue;

      const res = await app.inject({ method: 'GET', url: asked(url, target), headers: { cookie } });
      if (res.statusCode >= 500) {
        broken.push(`${target} → ${res.statusCode} ${res.body.slice(0, 160)}`);
      }
    }
    expect(broken, `these threw on real data:\n  ${broken.join('\n  ')}`).toEqual([]);
  }, 120_000); // walks every route in turn, like the walks below: past 5 s on a busy runner (PR 514, 5007 ms)

  it('M51.5 · the month-change query runs against real rows', async () => {
    // A three-way UNION with month bounds in her timezone is exactly the shape
    // that passes a fixture and throws on a database — M35's LATERAL did.
    const { loadInsights } = await import('../../src/api/web/insights.js');
    const data = await loadInsights(db, RUN_BIZ);
    expect(Array.isArray(data.insights)).toBe(true);
    for (const i of data.insights) {
      // The insight rule, over whatever the seeded tenant actually produced.
      expect(i.action.href, JSON.stringify(i)).toMatch(/^\/app\//);
    }
  });

  it('the proof page specifically — the one that shipped broken', async () => {
    expect(real['token'], 'no proof link was issued, so this walk skipped it').toBeTruthy();
    const res = await app.inject({ method: 'GET', url: `/p/${real['token']}` });
    expect(res.statusCode, res.body.slice(0, 200)).toBe(200);
  });

  /**
   * The audit's last rows (2026-09-28), over real rows instead of a fixture:
   * every page drawn in English and Arabic, as an owner opens it.
   *   CC-13 — no Chinese colon or space in the page's own words, and no
   *           figure run into its unit ("5,000pcs", "5,000قطعة").
   *   CC-14 — the shell names the business, from its own row.
   *   CC-20 — the skip link first, `main` its target, one heading per page.
   *   CC-29 — every form that takes something away asks first.
   *   Buttons and doors (2026-09-29) — a link is never drawn as a button, a
   *     button outside a form is only a script's, a form that posts can be
   *     posted. The components gallery draws specimens on purpose.
   * What a PERSON wrote (a bubble, a draft, a field's value) is theirs, and
   * is left out of the punctuation check.
   */
  it('CC-13, CC-14, CC-20, CC-29, buttons and doors · every owner page, in English and Arabic, on real rows', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(RUN_BIZ); if (!bid.ok) throw new Error('fixture');
    const business = await withTenantTx(db, bid.value, (tx) => sql<{ name: string }>`
      select name from businesses where id = ${RUN_BIZ}::uuid`.execute(tx).then((r) => r.rows[0]!.name));
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const ASK = 'onclick="return confirm(this.dataset.confirm)"';
    const TAKES = /\/(remove|archive|disconnect|revoke|promote|withdraw|dismiss|delete|stop|erase|close)$|^\/app\/channels\/outreach$/;
    // Phase 5 — these set something aside at once, and the notice that follows carries Undo
    // (audit-closeout.test.ts holds which, and that each route offers it).
    const UNDONE = /^\/app\/settings\/forbidden\/[0-9a-f-]{36}\/remove$|^\/app\/settings\/closures\/[0-9a-f-]{36}\/remove$|^\/app\/knowledge\/archive$|^\/app\/calendar\/entries\/[0-9a-f-]{36}\/remove$/;
    const words = (html: string) => html
      .replace(/<(textarea|script|template)\b[\s\S]*?<\/\1>/g, ' ')
      .replace(/<div[^>]*class="[^"]*\b(bubble|proposed)\b[^"]*"[^>]*>[\s\S]*?<\/div>/g, ' ')
      // a customer's own words in a list row are theirs, not the page's
      .replace(/<span class="cr-text"[^>]*>[\s\S]*?<\/span>/g, ' ')
      .replace(/<p class="voice">[\s\S]*?<\/p>/g, ' ')
      .replace(/\svalue="[^"]*"/g, ' ')
      .replace(/<[^>]+>/g, ' ');
    const { messages } = await import('../../src/core/owner/i18n/messages.js');
    const spaces = [...new Set(Object.keys(messages.en).map((k) => k.split('.')[0]!))].join('|');
    const KEYISH = new RegExp(`\\b(?:${spaces})\\.[a-z][A-Za-z0-9_]*(?:\\.[A-Za-z0-9_]+)*\\b`, 'g');
    const problems: string[] = [];
    let pages = 0;
    for (const locale of ['en', 'ar'] as const) {
      for (const url of [...new Set(routes)]) {
        if (!url.startsWith('/app') || url.startsWith('/app/live')) continue;
        let target = url; let skip = false;
        for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
          const v = real[m[1]!];
          if (!v) { skip = true; break; }
          target = target.replace(`:${m[1]}`, encodeURIComponent(v));
        }
        if (skip) continue;
        const res = await app.inject({ method: 'GET', url: settingsHref(target), headers: { cookie: `${cookie}; yf_locale=${locale}` } });
        if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('text/html')) continue;
        const html = res.body;
        if (!html.includes('<nav class="side">')) continue;   // a download or a fragment, not a page
        pages++;
        const at = `${locale} ${target}`;
        const text = words(html);
        // A line the catalogue does not have prints its own key
        // ("people.ownerOnly.data_rights", 2026-09-30): no page shows one.
        for (const m of text.matchAll(KEYISH)) problems.push(`${at}: a raw catalogue key "${m[0]}"`);
        for (const m of text.matchAll(/[：　]|\d(?:pcs|قطعة)/g)) {
          problems.push(`${at}: "${text.slice(Math.max(0, m.index! - 40), m.index! + 20).replace(/\s+/g, ' ').trim()}"`);
        }
        if (!html.includes(`<span class="brandname"><bdi>${esc(business)}</bdi><small>Nomi</small></span>`)) problems.push(`${at}: the shell does not name the business`);
        if (!/<body(?: class="[^"]*")?><a class="skip" href="#main">[^<]+<\/a>/.test(html) || !/<main id="main"(?: class="wide")?>/.test(html)) problems.push(`${at}: no skip link to main`);
        const h1 = html.match(/<h1[\s>]/g)?.length ?? 0;
        if (h1 !== 1) problems.push(`${at}: ${h1} headings of the first rank`);
        // Phase 4 of the UI rebuild — graphite fills ONE act on a page: the one it exists for.
        const fills = html.match(/class="btn send\b/g)?.length ?? 0;
        // Rule 104 — no exception left: Business profile is one form with one Save, the kind of business in it.
        const maxFills = 1;
        if (fills > maxFills && target !== '/app/settings/components') problems.push(`${at}: ${fills} filled buttons — one primary act per page`);
        for (const f of html.matchAll(/<form\b[^>]*\baction="([^"]+)"[\s\S]*?<\/form>/g)) {
          const action = f[1]!.replace(/&amp;/g, '&').split('?')[0]!;
          if ((f[0].match(/class="btn send\b/g)?.length ?? 0) > 1) problems.push(`${at}: multiple primary actions in ${action}`);
          if (TAKES.test(action) && !UNDONE.test(action) && !f[0].includes(ASK)) problems.push(`${at}: ${action} does not ask first`);
        }
        if (target !== '/app/settings/components') {
          for (const p of buttonsAndDoors(html)) problems.push(`${at}: ${p}`);
        }
      }
    }
    expect(pages, 'the walk drew no owner page').toBeGreaterThan(40);
    expect(problems).toEqual([]);
  }, 180_000);

  /**
   * Jury fix F4 (2026-12-07) — the A3 "english" check (tests/parity/build-checks.test.ts) over REAL rows: every owner
   * page drawn in zh, ar, es and fr shows no run of three or more English words that the English page shows. The
   * parity walk reads empty pages; the words a page says only about a conversation, an order or a draft are read here.
   * What a person wrote or named is theirs and stays as written: it is in its own isolate (`<bdi>` or `dir="auto"`),
   * the buyer chooser's options and any option standing for a record (a product) are names, and a field's value is the
   * seller's.
   */
  it('F4 · every owner page in zh, ar, es and fr, on real rows: no English the English page shows', async () => {
    const runs = (html: string): Set<string> => {
      const i = html.indexOf('<main'); const j = html.indexOf('</main>');
      const main = i < 0 ? html : html.slice(i, j < 0 ? undefined : j);
      return new Set(main
        .replace(/<(script|style|template|textarea|svg)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<bdi\b[^>]*>[\s\S]*?<\/bdi>/g, ' ')
        .replace(/<(\w+)\b[^>]*\sdir="auto"[^>]*>[\s\S]*?<\/\1>/g, ' ')
        .replace(/<select\b[^>]*\bname="who"[^>]*>[\s\S]*?<\/select>/g, ' ')
        // an option that stands for a record (its value is the record's id) is that record's name: a product, a person
        .replace(/<option value="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"[^>]*>[\s\S]*?<\/option>/g, ' ')
        .replace(/\svalue="[^"]*"/g, ' ')
        .replace(/<[^>]+>/g, '\u0001')
        .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
        .split('\u0001').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean));
    };
    const draw = async (target: string, locale: string): Promise<string | null> => {
      const res = await app.inject({ method: 'GET', url: settingsHref(target), headers: { cookie: `${cookie}; yf_locale=${locale}` } });
      if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('text/html')) return null;
      return res.body.includes('<nav class="side">') ? res.body : null;
    };
    const english: string[] = [];
    let pages = 0;
    for (const url of [...new Set(routes)]) {
      if (!url.startsWith('/app') || url.startsWith('/app/live')) continue;
      let target = url; let skip = false;
      for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
        const v = real[m[1]!];
        if (!v) { skip = true; break; }
        target = target.replace(`:${m[1]}`, encodeURIComponent(v));
      }
      if (skip) continue;
      const en = await draw(target, 'en'); if (!en) continue;
      const said = runs(en);
      pages++;
      for (const locale of ['zh', 'ar', 'es', 'fr'] as const) {
        const html = await draw(target, locale); if (!html) continue;
        for (const run of runs(html)) {
          const latin = (run.match(/[A-Za-z][A-Za-z'’-]+/g) ?? []).filter((w) => !BRANDS.test(w));
          if (latin.length < 3 || !said.has(run) || ENGLISH_ON_PURPOSE.some((r) => r.test(run))) continue;
          english.push(`${locale} ${target}: "${run.slice(0, 80)}"`);
        }
      }
    }
    expect(pages, 'the walk drew too few owner pages').toBeGreaterThan(30);
    expect(english, `English on a page in another language:\n  ${english.join('\n  ')}`).toEqual([]);
  }, 300_000);

  /**
   * RIGHT TO LEFT, BY DESIGN (the design pass §9, 2026-09-30): every owner
   * page drawn in Arabic, over real rows with a value of each kind — money
   * (quotes, prices), quantities and units, counts, dates, times, a phone
   * number, an order number, a calendar entry of the owner's own — and not one
   * digit run or currency sign outside an isolate. What a person wrote is in
   * its own `dir="auto"` element, so it is its own isolate.
   */
  it('right to left · every owner page in Arabic: every figure and currency sign isolated', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(RUN_BIZ); if (!bid.ok) throw new Error('fixture');
    // A value of each kind the seed may not have: an order (its number), and
    // a date the owner put on the calendar, this week.
    await withTenantTx(db, bid.value, async (tx) => {
      const orders = (await sql<{ n: number }>`select count(*)::int as n from orders where business_id = ${RUN_BIZ}`.execute(tx)).rows[0]!.n;
      if (orders === 0) {
        await sql`insert into orders (order_reference, business_id, client_id, conversation_id, product_id,
                                      quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, confirmed_at)
                  select ${`RTL-${RUN_NS}`}, c.business_id, c.client_id, c.id, ${real['productId']}::uuid,
                         2500, 'pcs', 1.95, 4875, 'USD', 'confirmed', now() - interval '1 day'
                    from conversations c where c.id = ${real['conversationId']}::uuid`.execute(tx);
      }
      await sql`insert into calendar_entries (business_id, title, starts_at, created_by)
                values (${RUN_BIZ}, 'Visit 2', now() + interval '1 day', 'owner')`.execute(tx);
    });
    // I12 — a comment asking a price, so the Comments page draws its English sentences and a figure ("Hours left to
    // reply"). The Page it came through is archived: nothing on any page reaches Meta.
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] });
    await admin.connect();
    const ig = `7${Date.now()}`;
    try {
      const account = (await admin.query(`insert into meta_accounts (business_id, page_id, page_name, ig_account_id, token_ciphertext, fingerprint,
          scopes, connected_by, archived_at, archived_by) values ($1, $2, 'Page', $2, 'v1.fake-test-ciphertext', '000000000000',
          'instagram_manage_comments', 'owner', now(), 'owner') returning id`, [RUN_BIZ, ig])).rows[0].id as string;
      await admin.query(`insert into ig_comments (business_id, meta_account_id, account_id, comment_id, identity, words, media_id, asking, created_at)
          values ($1, $2, $3, $4, 'rtl-person', 'How much is the blue one?', 'rtl-post', true, now() - interval '5 hours')`,
        [RUN_BIZ, account, ig, `${ig}1`]);
    } finally { await admin.end(); }
    const problems: string[] = [];
    const english: string[] = [];
    let commentsDrawn = false;
    let pages = 0;
    for (const url of [...new Set(routes)]) {
      if (!url.startsWith('/app') || url.startsWith('/app/live')) continue;
      let target = url; let skip = false;
      for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
        const v = real[m[1]!];
        if (!v) { skip = true; break; }
        target = target.replace(`:${m[1]}`, encodeURIComponent(v));
      }
      if (skip) continue;
      const res = await app.inject({ method: 'GET', url: settingsHref(target), headers: { cookie: `${cookie}; yf_locale=ar` } });
      if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('text/html')) continue;
      if (!res.body.includes('<nav class="side">')) continue;
      pages++;
      for (const hit of unisolatedFigures(res.body)) problems.push(`${target}: «${hit}»`);
      // I12 — the Comments pages' own words (the settings area's content, not its navigation or the shell's): no
      // English sentence runs right to left. The other English-only areas and the navigation's labels are not held yet.
      if (target.startsWith('/app/channels/instagram/comments')) {
        const main = /<div class="sa-content">([\s\S]*)<\/main>/.exec(res.body)?.[1] ?? '';
        commentsDrawn ||= main.includes((messages.ar['igComments.hours'].split('{')[0] ?? '').trim());
        for (const hit of unisolatedLatin(main)) english.push(`${target}: «${hit}»`);
      }
    }
    expect(commentsDrawn, 'the Comments page was drawn with its comment').toBe(true);
    expect(english, `English outside an isolate:\n  ${english.join('\n  ')}`).toEqual([]);
    expect(pages, 'the walk drew too few owner pages').toBeGreaterThan(30);
    expect(problems, `figures outside an isolate:\n  ${problems.join('\n  ')}`).toEqual([]);
  }, 180_000);

  /**
   * THE ICONS RUN (2026-10-04) — the owner: "Move the whole app to one crafted, consistent icon family … Remove
   * the generic four-point 'sparkle' on the agent entirely … No icon may be drawn by a fallback ornament font
   * anywhere." Every page there is — the owner's, the door's, the public ones — in English, Arabic and Chinese,
   * on real rows: no four-point star, no emoji, no character standing in for an icon; every drawing an inline
   * Phosphor one (or the brand's mark); the assistant marked only by its slot.
   *
   * THE SOLAR NAV (#228) and THE SOLAR RUN (2026-10-05) — every icon is Solar's Linear drawing, copied unchanged
   * (solar.ts), a line, never filled, the assistant's slot its user-circle. (The seven meanings held in
   * Phosphor's until the owner chose their Solar drawings, 2026-10-05, are Solar's now: no other family.)
   */
  it('the icons run · every page in en, ar and zh: no star, no emoji, no glyph as an icon; every drawing Solar\'s', async () => {
    const { SOLAR, SOLAR_BOLD } = await import('../../src/api/web/solar.js');
    const solarDrawings = new Set<string>(Object.values(SOLAR));
    // A rail icon (icons.ts `railIcon`, the owner, 2026-12-11) holds one icon twice: Solar's Linear drawing at rest and
    // Solar's Bold drawing of the SAME icon where you are. Nothing else passes as one: both halves, of one name, unchanged.
    const solidDrawings = new Set<string>(Object.keys(SOLAR_BOLD).filter((n) => n in SOLAR)
      .map((n) => `<g class="ni-rest">${(SOLAR as Record<string, string>)[n]}</g><g class="ni-here">${(SOLAR_BOLD as Record<string, string>)[n]}</g>`));
    const isSolid = (attrs: string, body: string) => /^ class="ni ni-solid" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"$/.test(attrs) && solidDrawings.has(body);
    const { BRAND_LOGO } = await import('../../src/api/web/brandLogos.js');
    const logoDrawings = new Set<string>(Object.values(BRAND_LOGO));
    const ORNAMENT = /[✦✧✨★☆⭐]|\p{Extended_Pictographic}|\p{Regional_Indicator}|\u{FE0F}/u;
    // what a customer or the owner wrote is theirs (an emoji in a message stays): only the page's own drawing is held
    // rule 185: a spot's one emoji (emojiMark) is the page's own words' companion, not a drawing; it is held apart below
    const chrome = (html: string) => withoutSpotEmoji(html)
      .replace(/<(textarea|script|style|template|pre)\b[\s\S]*?<\/\1>/g, ' ')
      .replace(/<div[^>]*class="[^"]*\b(bubble|proposed)\b[^"]*"[^>]*>[\s\S]*?<\/div>/g, ' ')
      .replace(/<(span|bdi)[^>]*class="(cr-text|ir-text)"[^>]*>[\s\S]*?<\/\1>/g, ' ')
      .replace(/<p class="voice">[\s\S]*?<\/p>/g, ' ')
      // rule 109 — the picker's rows are the characters the owner puts INTO a message, not the page's drawing of anything
      .replace(/<div class="tk-row"[^>]*>[\s\S]*?<\/div>/g, ' ')
      .replace(/\s(value|placeholder|content)="[^"]*"/g, ' ');
    const problems: string[] = [];
    let pages = 0;
    for (const locale of ['en', 'ar', 'zh'] as const) {
      for (const url of [...new Set(routes)]) {
        if (url.startsWith('/app/live') || url === '/p/:token' || url === '/u') continue;
        let target = url; let skip = false;
        for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
          const v = tokenParams(url)[m[1]!];
          if (!v) { skip = true; break; }
          target = target.replace(`:${m[1]}`, encodeURIComponent(v));
        }
        if (skip) continue;
        const res = await app.inject({ method: 'GET', url: settingsHref(target), headers: { cookie: `${cookie}; yf_locale=${locale}` } });
        if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('text/html')) continue;
        pages++;
        const at = `${locale} ${target}`;
        // rule 185: an emoji at a spot is never on the rail, a button, a tab, a pill or a page's title
        for (const m of res.body.matchAll(/<(nav|button|h1)\b[^>]*>((?:(?!<\/\1>)[\s\S])*?)<\/\1>/g)) {
          if (m[2]!.includes('class="em"')) problems.push(`${at}: an emoji inside a <${m[1]}>`);
        }
        if (/class="[^"]*\b(pill|tab)\b[^"]*"[^>]*>[^<]*<span class="em"/.test(res.body)) problems.push(`${at}: an emoji on a pill or a tab`);
        const html = chrome(res.body);
        const hit = ORNAMENT.exec(html.replace(/<[^>]+>/g, ' '));
        if (hit) problems.push(`${at}: "${hit[0]}"`);
        if (/class="[^"]*\bs-assistant\b|M8 1\.2C8\.6 5\.5|M11 3\.5c\.7 4\.6/.test(html)) problems.push(`${at}: the four-point star`);
        for (const m of html.matchAll(/aria-hidden="true">([^<]{1,2})<\/span>/g)) {
          if (/[\p{S}\p{P}]/u.test(m[1]!) && m[1] !== '•') problems.push(`${at}: "${m[1]}" drawn as an icon`);
        }
        const nav = /<nav class="side">[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
        let navIcons = 0;
        for (const m of nav.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)) {
          if (/class="mark"/.test(m[1]!)) continue;                     // the brand's mark (brand.ts), drawn on its own grid
          navIcons++;
          if (!isSolid(m[1]!, m[2]!) && (!/viewBox="0 0 24 24"/.test(m[1]!) || !/ fill="none"/.test(m[1]!) || !solarDrawings.has(m[2]!))) {
            problems.push(`${at}: a nav icon that is not Solar's Linear drawing: ${m[0].slice(0, 80)}`);
          }
          if (/data-mark="agent"/.test(m[1]!) && m[2] !== SOLAR['user-circle']) problems.push(`${at}: the agent's slot in the nav drawn by something else`);
        }
        // The owner keeps all seven area destinations on Books and Sales pages alike.
        const railIcons = 7;
        if (nav && navIcons < railIcons) problems.push(`${at}: the nav drew ${navIcons} icons`);
        for (const m of html.replace(nav, ' ').matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)) {
          const [whole, attrs, body] = [m[0], m[1]!, m[2]!];
          if (/class="mark"/.test(attrs)) continue;                     // the brand's mark (brand.ts), drawn on its own grid
          // A channel's or a store's own logo beside its item in the sidebar (the owner, 2026-11-26; brandLogos.ts):
          // held to the logos' own drawings, so nothing else passes as one.
          // The switchboard's lines (rule 110): one drawing of paths, each a line to the seal, never an icon.
          if (/class="sb-lines"/.test(attrs) && /^(<path class="sb-line is-(on|attention|off|none)" d="[^"]+"\/>)+$/.test(body)) continue;
          // Rule 147: Today's waiting rows carry the channel's own logo (`channelMark`), held to the same drawings.
          // The conversation's head (the owner, 2026-12-11): the customer's face wears its channel's own logo, held to the
          // logos' drawings; e-mail and web chat wear a Solar drawing instead, which the family check below holds.
          if (/class="cu-ch-i"/.test(attrs)) {
            const drawn = [...body.matchAll(/ d="([^"]+)"/g)].map((x) => x[1]!);
            if (drawn.length && drawn.every((d) => logoDrawings.has(d))) continue;
          }
          // Rule 168: the record, Follow-ups and Alerts mark each channel with the same logos (`channelMark`, their own class).
          // Rule 183: the site's scenes draw the same logos (`sc-lg`), held to the same drawings.
          if (/class="(sect-ic sect-logo|sb-logo|si-ch|rc-chm|fu-chm|al-chm|sc-lg)"/.test(attrs)) {
            const drawn = [...body.matchAll(/ d="([^"]+)"/g)].map((x) => x[1]!);
            if (!drawn.length || drawn.some((d) => !logoDrawings.has(d))) problems.push(`${at}: a logo that is not one of the channels' own: ${whole.slice(0, 80)}`);
            continue;
          }
          // Rule 166 — Today's plots are plots, not icons: the sales ring and the margin gauge (each read out by its
          // label) and the pipeline's wave (hidden, its figures in words beside it). Each is held to its own class and to
          // shapes only (no Solar path passes as one); the day's columns are HTML, checked in split-today.test.ts.
          if (target === '/app' && (
            (/^ class="fc-(donut|gauge)-art" viewBox="[\d .-]+" role="img" aria-label="[^"]+"$/.test(attrs))
            || (/^ class="fc-pipe-art" viewBox="[\d .-]+" preserveAspectRatio="none" aria-hidden="true" focusable="false"( data-flip)?$/.test(attrs)))
            && !/<(?!\/?(circle|g|path|defs|linearGradient|radialGradient|stop|clipPath|ellipse|rect|filter|feDropShadow)\b)[a-zA-Z]/.test(body)
            && ![...body.matchAll(/ d="([^"]+)"/g)].some((x) => solarDrawings.has(x[1]!))) continue;
          // The line chart (patterns.ts `lineChart`, jury fixes A2; Copilot's trend and the gallery draw it) is a plot,
          // not an icon: hidden from a screen reader beside a legend in words, left to right, and made only of its own
          // lines and the last point's dot. A page's report stretches it to the page (data-wide, 2026-12-09): its last
          // point is then a round end of a line of no length, so it stays round when stretched.
          if (/^ class="ap-chart" viewBox="0 0 \d+ \d+"( data-wide preserveAspectRatio="none")? aria-hidden="true" focusable="false"$/.test(attrs)
              && /^(\s*<(path class="ap-(then-line|area|now-line)"( pathLength="1")? d="[^"]+"|circle class="ap-(pulse|dot)" cx="[\d.]+" cy="[\d.]+" r="\d+"|path class="ap-end" d="M[\d.]+,[\d.]+h0")\/>)+\s*$/.test(body)
              && res.body.includes(`<div class="ap-plot" dir="ltr">${whole}`)) continue;
          // Rule 172 — a person's card on Team draws their week as a sparkline: a plot, not an icon, hidden from a screen
          // reader beside the figure in words, made only of its own filled area and line.
          if (target === '/app/team' && /^ class="ts-spark" viewBox="0 0 \d+ \d+" preserveAspectRatio="none" aria-hidden="true" focusable="false"$/.test(attrs)
              && /^<path class="ts-spark-a" d="[^"]+"\/><polyline class="ts-spark-l" points="[\d., ]+"\/>$/.test(body)) continue;
          // The public site (rule 115) draws its own paper, not icons: its ink filters (an empty drawing of definitions)
          // and the switchboard's wires (paths only, stretched to their box). Its mark passes above, as everywhere. Since
          // 2026-12-04 the site is pages (`/site/inbox` …), drawn the same way.
          if ((target === '/site' || target.startsWith('/site/')) && (/^ class="defs" width="0" height="0" aria-hidden="true" focusable="false"$/.test(attrs)
            || (/^ viewBox="0 0 100 \d+" preserveAspectRatio="none" focusable="false"$/.test(attrs) && /^(<path( pathLength="1")? d="[^"]+"\/>)+$/.test(body)))) continue;
          const solar = /\bsl\b/.test(/class="([^"]*)"/.exec(attrs)?.[1] ?? '') && /viewBox="0 0 24 24"/.test(attrs) && / fill="none"/.test(attrs) && solarDrawings.has(body);
          if (!solar && !isSolid(attrs, body)) problems.push(`${at}: a drawing that is not Solar's: ${whole.slice(0, 80)}`);
          if (/data-mark="agent"/.test(attrs) && body !== SOLAR['user-circle']) problems.push(`${at}: the agent's slot drawn by something else`);
        }
      }
    }
    expect(pages, 'the walk drew too few pages').toBeGreaterThan(120);
    expect(problems, problems.join('\n')).toEqual([]);
  }, 240_000);

  /**
   * D7 (the owner's decision, 2026-10-07) — every page there is, signed in and not, in English
   * and Arabic, on real rows: nothing the browser would fetch from a host off the allow-list
   * (src/api/web/thirdParty.ts), in the page or in any stylesheet or script it links; and every
   * cookie any response sets is in the cookie registry the privacy page is drawn from. The walked
   * product first gets a photo on another host — the hole this gate found (products.ts) is on the
   * path. Links and form actions are the person's choice, not requests (tests/parity/third-party.ts).
   */
  it('D7 · every page, signed in and not: nothing fetched from a host off the list; every cookie set is in the registry', async () => {
    const { COOKIES } = await import('../../src/api/web/thirdParty.js');
    const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
    if (MIGRATE_URL) {
      const { createDb } = await import('../../src/db/client.js');
      const admin = createDb(MIGRATE_URL);
      try {
        // Not the primary image: the walk's own photo (Phase 2d) already is, and a product has one.
        await sql`insert into product_images (product_id, url, is_primary, sort_order)
                  values (${real['productId']}::uuid, 'https://elsewhere.example/walk.jpg', false, 0)`.execute(admin);
      } finally { await admin.destroy(); }
    }
    const problems: string[] = [];
    const assets = new Set<string>();
    const cookiesSet = new Set<string>();
    const noteCookies = (h: string | string[] | number | undefined) => {
      for (const c of (Array.isArray(h) ? h : h === undefined ? [] : [String(h)])) cookiesSet.add(c.split('=')[0]!.trim());
    };
    const login = await app.inject({
      method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    noteCookies(login.headers['set-cookie']);
    let pages = 0;
    let product = '';
    for (const locale of ['en', 'ar'] as const) {
      for (const signedIn of [true, false]) {
        for (const url of [...new Set(routes)]) {
          // `:id` is a taught fact's id everywhere else in this walk; the product page is given its product.
          const given: Record<string, string | undefined> = url === '/app/products/:id' ? { ...real, id: real['productId'] } : tokenParams(url);
          let target = url; let skip = false;
          for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
            const v = given[m[1]!];
            if (!v) { skip = true; break; }
            target = target.replace(`:${m[1]}`, encodeURIComponent(v));
          }
          if (skip) continue;
          const res = await app.inject({ method: 'GET', url: asked(url, target), headers: { cookie: `${signedIn ? `${cookie}; ` : ''}yf_locale=${locale}` } });
          noteCookies(res.headers['set-cookie']);
          if (res.statusCode !== 200 || !String(res.headers['content-type'] ?? '').includes('text/html')) continue;
          pages++;
          if (url === '/app/products/:id' && signedIn) product = res.body;
          for (const p of thirdPartyIn(res.body, url)) problems.push(`${locale} ${target}: ${p}`);
          for (const r of pageRequests(res.body)) if (/^\/assets\/[a-z]+\.[0-9a-f]{16}\.(css|js)$/.test(r.url)) assets.add(r.url);
        }
      }
    }
    for (const a of assets) {
      const res = await app.inject({ method: 'GET', url: a });
      const found = a.endsWith('.css') ? cssRequests(res.body) : scriptRequests(res.body);
      for (const r of offList(found, a)) problems.push(`${a}: ${r.kind} ${r.url}`);
    }
    expect(pages, 'the walk drew too few pages').toBeGreaterThan(80);
    expect(problems, problems.join('\n')).toEqual([]);
    expect(product, 'the product page was not walked').toContain('<h1 class="page">');
    if (MIGRATE_URL) expect(product).not.toContain('elsewhere.example');
    const listed = new Set(COOKIES.map((c) => c.name));
    expect(cookiesSet.size, 'no response set a cookie: the walk proves nothing about them').toBeGreaterThan(0);
    expect([...cookiesSet].filter((n) => !listed.has(n)), 'a cookie set but not in the registry').toEqual([]);
  }, 240_000);

  it('and every surface returns 200, not merely "not 500"', async () => {
    expect(ownToken['/pi/:token'], 'no proforma link was made, so /pi/:token would be walked with another link').toBeTruthy();
    expect(ownToken['/media/:token'], 'no product photo was kept, so /media/:token would be walked with another address').toBeTruthy();
    expect(ownToken['/catalogue-media/:token'], 'no selected catalogue photo was published').toBeTruthy();
    const notOk: string[] = [];
    for (const url of [...new Set(routes)]) {
      // Skipped because this walk cannot mint the credential they carry in the
      // URL, or because they are a redirect by design. Both are covered
      // elsewhere: the proof page by the test directly above, `/u` by
      // contacts.test.ts with a real signed token. The site's pages at the root (`/inbox` …) are pages only on a site
      // host, and this walk calls the app host: site.test.ts walks them on both.
      if (url === '/p/:token' || url === '/u' || url === '/' || (SITE_SLUGS as readonly string[]).includes(url.slice(1))) continue;
      let target = url; let skip = false;
      for (const m of url.matchAll(/:([A-Za-z]+)/g)) {
        const v = tokenParams(url)[m[1]!];
        if (!v) { skip = true; break; }
        target = target.replace(`:${m[1]}`, encodeURIComponent(v));
      }
      if (skip) continue;
      const res = await app.inject({ method: 'GET', url: asked(url, target), headers: { cookie } });
      if (res.statusCode !== 200 && res.statusCode !== 302) notOk.push(`${target} → ${res.statusCode}`);
    }
    expect(notOk, `unexpected status:\n  ${notOk.join('\n  ')}`).toEqual([]);
  }, 120_000);
});
