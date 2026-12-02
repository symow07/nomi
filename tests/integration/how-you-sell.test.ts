import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { runDigits, flashSaid } from './tenant.js';
import { FakeAnalyzer, FakeReplyWriter } from '../pipeline/fakes.js';
import type { Analysis } from '../../src/core/conversation/decide.js';

/**
 * HS (0096) — "HOW YOU SELL", through the owner's real routes and into the
 * rows that already hold each fact, in production's own composition.
 *
 *   · Jury fix D8: one step per question, saved by its own Save; price first
 *     and the minimum are a wholesaler's; hours, words and certifications are
 *     kept on their own pages, which How you sell shows with "Change".
 *   · Each line goes to its own table, audited there; one `how_you_sell_saved`
 *     row names the lines.
 *   · Her returns answer, once saved, is what a customer who asks gets, word
 *     for word, alone on "sells" — and a new answer replaces it (archived,
 *     never erased).
 *   · A question that is not this business's is no page.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd980000-0000-4000-8000-${RUN}0001`;
const P1 = `dd980000-0000-4000-8001-${RUN}0001`;
const P2 = `dd980000-0000-4000-8001-${RUN}0002`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const KEY = 'e'.repeat(64);

const until = async <T>(probe: () => Promise<T | undefined>, what: string, ms = 90_000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await probe();
    if (v !== undefined) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 200));
  }
};

d('HS · How you sell, end to end (requires DATABASE_URL)', () => {
  let prod: import('../../src/main.js').Production;
  let sim: import('../../src/channels/whatsapp/simulator.js').Simulator;
  let cookie = '';
  let webSecret = '';
  const analyzer = new FakeAnalyzer();
  const replyWriter = new FakeReplyWriter();

  const q = async <R>(fn: (tx: import('../../src/db/client.js').Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(prod.db, b.value, fn);
  };
  const post = (url: string, payload: string) => prod.app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload });
  const get = (url: string) => prod.app.inject({ method: 'GET', url: settingsHref(url), headers: { cookie } });
  const answer = (question: string) => q((tx) => sql<{ state: string; told_id: string | null }>`
    select state, told_id::text as told_id from selling_answers where business_id = ${BIZ}::uuid and question = ${question}`
    .execute(tx).then((x) => x.rows[0]));
  const audit = (action: string) => q((tx) => sql<{ detail: Record<string, unknown> }>`
    select detail from channel_audit where business_id = ${BIZ}::uuid and action = ${action} order by at, id`
    .execute(tx).then((r) => r.rows.map((x) => x.detail)));

  beforeAll(async () => {
    const { buildProduction } = await import('../../src/main.js');
    const { whatsappSimulator } = await import('../../src/channels/whatsapp/simulator.js');
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { modesFor } = await import('../../src/core/conversation/autonomyLevel.js');
    const { createHmac } = await import('node:crypto');
    webSecret = createHmac('sha256', KEY).update('yf-web-session').digest('hex');
    sim = whatsappSimulator([], { tag: `hs${RUN}` });
    const setup = createDb(DATABASE_URL!);
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await withTenantTx(setup, b.value, async (t) => {
      await sql`insert into businesses (id, name, engine, kind, timezone) values (${BIZ}, 'Juniper Linen', 'service', 'brand', 'Asia/Dubai') on conflict (id) do nothing`.execute(t);
      await sql`update businesses set batch_debounce_ms = 300, batch_max_window_ms = 10000 where id = ${BIZ}`.execute(t);
      await sql`insert into channels (business_id, kind, status, display_phone, connected_at, activated_at, activated_by, pilot_mode)
                values (${BIZ}, 'whatsapp', 'connected', '+971 50****0098', now(), now(), 'test', false)`.execute(t);
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine)
                values (${BIZ}, 'whatsapp', ${sim.phoneNumberId}, 'sim-test', 'service')`.execute(t);
      for (const [cap, mode] of Object.entries(modesFor('sells'))) {
        if (cap === 'confirm_order') continue;
        await sql`insert into autonomy_policy (business_id, capability, mode) values (${BIZ}, ${cap}, ${mode})
                  on conflict (business_id, capability) do update set mode = ${mode}`.execute(t);
      }
      await sql`insert into assistants (business_id, name, is_default) values (${BIZ}, 'Lily', true)`.execute(t);
      await sql`insert into onboarding_state (business_id, assistant_named_at) values (${BIZ}, now())
                on conflict (business_id) do update set assistant_named_at = now()`.execute(t);
      for (const [id, sku, name] of [[P1, 'JL-1', 'Linen shirt'], [P2, 'JL-2', 'Linen trousers']] as const) {
        await sql`insert into products (id, business_id, sku, name, unit, moq, price_usd_per_unit, currency, is_active)
                  values (${id}, ${BIZ}, ${sku}, ${name}, 'item', null, 40, 'USD', true)`.execute(t);
      }
    });
    await setup.destroy();
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    prod = await buildProduction({
      provider: 'meta', DATABASE_URL: DATABASE_URL!, ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_WHATSAPP_ACCESS_TOKEN: 'meta-token-not-real-shape-ok', META_WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: '987654321098765', META_APP_SECRET: 'meta-app-secret-not-real',
      META_GRAPH_API_VERSION: 'v23.0', WEBHOOK_VERIFY_TOKEN: 'hs-verify-token-xxxx', CREDENTIAL_KEY: KEY, PORT: 0,
    }, { adapter: sim.adapter, logger: false, media: {}, models: { analyzer, replyWriter } });
    const login = await prod.app.inject({ method: 'POST', url: '/login', headers: FORM,
      payload: `code=${encodeURIComponent(prod.ownerAccessCode)}` });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await prod?.close(); });

  it('THE HUB: a brand is asked a shop\'s questions; a question that is not its own is no page; hours, words and certifications are values with their home', async () => {
    const hub = await get('/app/settings/business/selling');
    expect(hub.statusCode).toBe(200);
    for (const question of ['payment', 'product-claims']) {
      expect(hub.body, question).toContain(`href="/app/settings/business/selling/${question}"`);
    }
    // Jury fix D16 — returns and delivery are promises, answered on Promises and words: values here, with that home.
    for (const question of ['returns', 'delivery']) expect(hub.body, question).not.toContain(`href="/app/settings/business/selling/${question}"`);
    expect((await get('/app/business/selling/returns')).headers['location']).toBe('/app/settings/assistant/promises#returns');
    // Jury fix D8 (SELLER-11) — price first and the minimum are a wholesaler's questions.
    for (const question of ['price', 'minimum', 'offered', 'hours', 'words', 'certifications']) {
      expect(hub.body, question).not.toContain(`href="/app/settings/business/selling/${question}"`);
    }
    // Jury fix D7 — a brand is not shown factory certifications (no row for them here).
    expect(hub.body).not.toContain('href="/app/settings/assistant/promises#certs"');
    for (const home of ['/app/settings/business/hours', '/app/settings/assistant/promises#words',
      '/app/settings/assistant/promises#returns', '/app/settings/assistant/promises#delivery']) {
      expect(hub.body, home).toContain(`href="${home}"`);
    }
    const notOurs = await get('/app/business/selling/offered');
    expect(notOurs.statusCode).toBe(302);
    expect(notOurs.headers['location']).toBe('/app/business/selling');
    expect((await get('/app/business/selling/price')).headers['location']).toBe('/app/business/selling');
    // D8 (S3) — an old step of a fact kept elsewhere opens its home.
    expect((await get('/app/business/selling/hours')).headers['location']).toBe('/app/settings/business/hours');
    expect((await get('/app/business/selling/words')).headers['location']).toBe('/app/settings/assistant/promises#words');
    expect((await get('/app/business/selling/certifications')).headers['location']).toBe('/app/settings/assistant/promises#certs');
    // Jury fix S1 (rule 111): How you sell is the assistant's, reached from the Assistant area's Settings group;
    // the Settings menu has one "Your assistant" row that opens that area.
    expect((await get('/app/settings/business')).body).toContain('href="/app/assistant"');
    expect((await get('/app/settings/business/selling')).body).toContain('href="/app/settings/business/selling"');
  });

  it('A STEP IS SAVED BY ITS OWN SAVE (a wholesaler\'s price question): to its own row, audited, and the next question opens', async () => {
    await q((tx) => sql`update businesses set kind = 'wholesale' where id = ${BIZ}::uuid`.execute(tx));
    const quantityFirst = () => q((tx) => sql<{ v: boolean | null }>`select quantity_first as v from businesses where id = ${BIZ}::uuid`
      .execute(tx).then((x) => x.rows[0]!.v));
    expect(await quantityFirst()).toBeNull();
    const page = await get('/app/business/selling/price');
    expect(page.statusCode).toBe(200);
    expect(page.body).not.toContain('Question 1 of');
    // A wholesaler asks how many first by default (rule 48): she chooses the price of one first.
    const saved = await post('/app/business/selling/price', 'quantityFirst=no');
    expect(saved.statusCode).toBe(302);
    expect(saved.headers['location']).toBe('/app/business/selling/minimum');
    expect(flashSaid(saved, webSecret)).toContain('Saved.');
    expect(await quantityFirst()).toBe(false);
    expect((await answer('price'))?.state).toBe('answered');
    expect((await audit('selling_set')).at(-1)).toEqual({ field: 'quantityFirst', from: null, to: false, via: 'how_you_sell' });
    expect((await audit('how_you_sell_saved')).at(-1)).toEqual({ question: 'price', lines: ['quantity_first'] });
    // The old confirm address opens the question.
    expect((await get('/app/business/selling/price/confirm')).headers['location']).toBe('/app/business/selling/price');
  });

  it('THE MINIMUM: the same minimum on every product, each audited; a refused answer is shown back and nothing is kept', async () => {
    expect((await post('/app/business/selling/minimum', 'mode=same&qty=2')).statusCode).toBe(302);
    const moq = await q((tx) => sql<{ id: string; moq: number | null }>`select id::text as id, moq from products where business_id = ${BIZ}::uuid order by sku`
      .execute(tx).then((x) => x.rows));
    expect(moq).toEqual([{ id: P1, moq: 2 }, { id: P2, moq: 2 }]);
    expect((await audit('product_edited')).slice(-2)).toEqual([
      { productId: P1, changes: { moq: { from: null, to: 2 } }, source: { via: 'how_you_sell' } },
      { productId: P2, changes: { moq: { from: null, to: 2 } }, source: { via: 'how_you_sell' } },
    ]);
    const bad = await post('/app/business/selling/minimum', 'mode=same&qty=0');
    expect(bad.statusCode).toBe(400);
    expect(bad.body).toContain('A whole number, 1 or more.');
    expect((await answer('minimum'))?.state).toBe('answered');   // the earlier answer stands
    // Back to a brand: price and minimum leave its list again.
    await q((tx) => sql`update businesses set kind = 'brand' where id = ${BIZ}::uuid`.execute(tx));
    expect((await post('/app/business/selling/minimum', 'mode=none')).headers['location']).toBe('/app/business/selling');
    expect(await q((tx) => sql<{ n: number }>`select count(*)::int as n from products where business_id = ${BIZ}::uuid and moq = 2`
      .execute(tx).then((x) => x.rows[0]!.n))).toBe(2);
  });

  it('RETURNS: the switch and the words, saved at once — and a customer who asks gets her words, word for word, alone', async () => {
    const said = 'Free returns within 14 days, unworn and with the tags on.';
    const saved = await post('/app/business/selling/returns', `offer:returns=on&told=${encodeURIComponent(said)}`);
    expect(saved.statusCode).toBe(302);
    expect(saved.headers['location']).toBe('/app/settings/assistant/promises#returns');
    const told = await q((tx) => sql<{ id: string; label: string; content: string; kind: string; product_id: string | null; source_language: string }>`
      select id::text as id, label, content, kind, product_id, source_language from product_knowledge
       where business_id = ${BIZ}::uuid and status = 'active'`.execute(tx).then((x) => x.rows));
    expect(told).toEqual([{ id: expect.any(String), label: 'Returns and refunds', content: said, kind: 'faq', product_id: null, source_language: 'en' }]);
    expect((await answer('returns'))?.told_id).toBe(told[0]!.id);
    // Jury fix D16 — Promises and words shows the words in its returns form.
    expect((await get('/app/settings/assistant/promises')).body).toContain(`name="told_returns" rows="3" dir="auto" maxlength="1000">${said}</textarea>`);

    analyzer.next = {
      language: { detected: 'en', replyIn: 'en' },
      intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
      recommendedPhase: 'clarification', wantsPerson: false,
    } satisfies Analysis;
    replyWriter.replies = ['THE WRITER WAS ASKED'];
    const from = `9715${runDigits(RUN, 6)}1`;
    const w = sim.inboundText({ from, text: 'What are your returns and refunds?' });
    expect((await prod.app.inject({ method: 'POST', url: '/webhook/whatsapp', payload: w.rawBody,
      headers: { 'content-type': 'application/json', ...w.headers } })).statusCode).toBe(200);
    const sent = await until(() => q((tx) => sql<{ body: string }>`
      select o.body from outbound_messages o join conversations c on c.id = o.conversation_id join clients cl on cl.id = c.client_id
       where c.business_id = ${BIZ}::uuid and cl.phone like ${`%${from}`} and o.origin = 'employee'`.execute(tx)
      .then((x) => x.rows[0]?.body)), 'the reply');
    expect(sent).toContain(said);
    expect(sent).not.toContain('THE WRITER WAS ASKED');
  }, 120_000);

  it('A NEW ANSWER REPLACES THE OLD ONE: archived, never erased, the new row naming it', async () => {
    const before = (await answer('returns'))!.told_id!;
    const said = 'Free returns within 30 days.';
    expect((await post('/app/business/selling/returns', `offer:returns=on&told=${encodeURIComponent(said)}`)).statusCode).toBe(302);
    const rows = await q((tx) => sql<{ id: string; status: string; content: string; supersedes_id: string | null }>`
      select id::text as id, status, content, supersedes_id::text as supersedes_id from product_knowledge
       where business_id = ${BIZ}::uuid order by created_at`.execute(tx).then((x) => x.rows));
    expect(rows).toEqual([
      { id: before, status: 'archived', content: expect.stringContaining('14 days'), supersedes_id: null },
      { id: expect.any(String), status: 'active', content: said, supersedes_id: before },
    ]);
  });

  it('AN ANSWER THAT PROMISES WHAT IS OFF is saved, stays on its page, and says it is not sent until allowed', async () => {
    const held = await post('/app/business/selling/delivery', `told=${encodeURIComponent('Free shipping on every order.')}`);
    expect(held.statusCode).toBe(302);
    expect(held.headers['location']).toBe('/app/settings/assistant/promises#delivery');
    expect(flashSaid(held, webSecret)).toContain('not sent until you allow it');
    expect((await answer('delivery'))?.state).toBe('answered');
    const page = await get('/app/settings/assistant/promises');
    expect(page.body).toMatch(/<p class="fwarn" role="note">It promises Free shipping or delivery, which /);
  });

  it('A QUESTION LEFT FOR LATER; payment in words for a shop', async () => {
    const skipped = await post('/app/business/selling/product_claims/skip', '');
    expect(skipped.statusCode).toBe(302);
    expect((await answer('product_claims'))?.state).toBe('skipped');

    // A shop says how customers pay in words; no trade terms are written.
    expect((await post('/app/business/selling/payment', `told=${encodeURIComponent('Card, Apple Pay or cash on delivery.')}`)).statusCode).toBe(302);
    expect(await q((tx) => sql<{ n: number }>`select count(*)::int as n from trade_terms where business_id = ${BIZ}::uuid`
      .execute(tx).then((x) => x.rows[0]!.n))).toBe(0);
    expect((await answer('payment'))?.state).toBe('answered');
    const hub = await get('/app/settings/business/selling');
    expect(hub.body).toContain('Answered');
    expect(hub.body).toContain('Left for later');
    const how = await get('/app/settings/business/selling');
    expect(how.body).not.toMatch(/\d+ of \d+ answered/);   // D1, D8 (jury fixes): no count
    expect(how.body).toContain('href="/app/settings/business/selling"');
    const menu = await get('/app/settings/business');
    expect(menu.body).toContain('href="/app/assistant"');
    // The Settings menu (jury fix S1, rule 111) opens the assistant's area, where How you sell is listed.
    const index = (await get('/app/settings')).body;
    expect(index.slice(index.indexOf('<main'), index.indexOf('</main>'))).toContain('href="/app/assistant"');
  });

  it('Jury fix D16 · Promises and words answers returns and delivery in one form, with one Save', async () => {
    const page = (await get('/app/settings/assistant/promises')).body;
    expect(page).toContain('<form method="post" action="/app/settings/assistant/promises/answers" class="set-form" data-save>');
    expect(page).toContain('<section class="set-sec" id="returns">');
    expect(page).toContain('<section class="set-sec" id="delivery">');
    const said = 'Free returns within 7 days.';
    const r = await post('/app/settings/assistant/promises/answers', `offer:returns=on&told_returns=${encodeURIComponent(said)}&offer:express=on&told_delivery=`);
    expect(r.statusCode).toBe(302);
    expect(r.headers['location']).toBe('/app/settings/assistant/promises#returns');
    const allowed = await q((tx) => sql<{ claim_key: string; allowed: boolean }>`
      select claim_key, allowed from claims_policy where business_id = ${BIZ}::uuid and claim_key in ('returns', 'express') order by claim_key`
      .execute(tx).then((x) => x.rows));
    expect(allowed).toEqual([{ claim_key: 'express', allowed: true }, { claim_key: 'returns', allowed: true }]);
    expect((await get('/app/settings/assistant/promises')).body).toContain(`>${said}</textarea>`);
    // Too long for a word-for-word answer: nothing past the limit is kept, and it says so.
    const long = await post('/app/settings/assistant/promises/answers', `told_returns=${'x'.repeat(1001)}`);
    expect(flashSaid(long, webSecret)).toContain('longer than 1,000 characters');
  });
});
