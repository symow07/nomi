import { settingsHref } from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import { asTenant, purgeBusinesses, type Q } from './books-db.js';

/**
 * Rule 200 (0289) — THE FRANCE, SPAIN AND CHINA PACKS, through the country page's route, one fixture workspace each:
 * the chart, journals and tax codes loaded; the accounts Nomi drafts with; the identifiers checked by each country's
 * rule and refused under their field; when tax is due, where the owner chooses it; the retention in years; what the
 * page says Nomi does not do; and the invoice's own words (the SIREN named so; China's "not a fapiao").
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = { FR: `b2890000-0000-4000-8000-${RUN}0001`, ES: `b2890000-0000-4000-8000-${RUN}0002`, CN: `b2890000-0000-4000-8000-${RUN}0003` } as const;
type Fixture = keyof typeof BIZ;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('0289 · the books\' country packs: FR, ES, CN (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 180_000 }, () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let tenant: pg.Client;
  const apps: Partial<Record<Fixture, import('fastify').FastifyInstance>> = {};
  const owners: Partial<Record<Fixture, string>> = {};
  const YEAR = '2026-01-01';
  const as = <T>(f: Fixture, fn: (q: Q) => Promise<T>) => asTenant(tenant, BIZ[f], fn);
  const cookieOf = (r: { headers: Record<string, unknown> }) =>
    ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session=')) ?? '';
  const get = (f: Fixture, url: string) => apps[f]!.inject({ method: 'GET', url: settingsHref(url), headers: { cookie: owners[f]! } });
  const post = (f: Fixture, url: string, body: Record<string, string>) =>
    apps[f]!.inject({ method: 'POST', url, payload: new URLSearchParams(body).toString(), headers: { cookie: owners[f]!, ...FORM } });
  const notice = async (f: Fixture, r: { headers: Record<string, unknown> }) => {
    const set = ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).join('; ');
    return (await apps[f]!.inject({ method: 'GET', url: settingsHref(String(r.headers['location']).split('#')[0]!), headers: { cookie: `${owners[f]}; ${set}` } })).body;
  };
  const business = async (f: Fixture) => (await admin.query(`select country, company_number, vat_number from businesses where id = $1`, [BIZ[f]])).rows[0];
  const count = async (f: Fixture, table: string) => (await as(f, (q) => q(`select count(*)::int as n from ${table}`))).rows[0].n as number;
  const codes = (f: Fixture) => as(f, async (q) => (await q(`select t.code, t.rate::text as rate, t.kind, a.code as account from tax_codes t
    left join accounts a on a.id = t.account_id order by t.code`)).rows.map((r) => [r.code, r.rate, r.kind, r.account]));
  const drafts = (f: Fixture) => as(f, async (q) => (await q(`select j.code as journal, r.code as receivable, s.code as sales, l.code as loss, g.code as gain from books_settings b
      join journals j on j.id = b.sales_journal_id join accounts r on r.id = b.receivable_account_id join accounts s on s.id = b.sales_account_id
      join accounts l on l.id = b.fx_loss_account_id join accounts g on g.id = b.fx_gain_account_id`)).rows[0]);
  const basis = async (f: Fixture) => (await as(f, (q) => q(`select tax_basis from books_settings`))).rows[0]?.tax_basis ?? null;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL }); await admin.connect();
    tenant = new pg.Client({ connectionString: DATABASE_URL }); await tenant.connect();
    for (const [f, cur, zone] of [['FR', 'EUR', 'Europe/Paris'], ['ES', 'EUR', 'Europe/Madrid'], ['CN', 'CNY', 'Asia/Shanghai']] as const) {
      await admin.query(`insert into businesses (id, name, engine, country, currency, books_area, timezone) values ($1, $2, 'service', null, $3, true, $4)`, [BIZ[f], `Pack ${f} ${RUN}`, cur, zone]);
    }
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    for (const f of ['FR', 'ES', 'CN'] as const) {
      const app = Fastify({ logger: false });
      registerWebApp(app, {
        db, businessId: BIZ[f], accessCode: `pack-${f}-${RUN}`, sessionSecret: SECRET, factsTtlMs: 0,
        employeeName: 'Nomi', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
        kickOutbound: async () => {}, kickDrive: async () => {},
      } as unknown as Parameters<typeof registerWebApp>[1]);
      await app.ready();
      apps[f] = app;
      owners[f] = cookieOf(await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(`pack-${f}-${RUN}`)}`, headers: FORM }));
    }
  });
  afterAll(async () => {
    for (const app of Object.values(apps)) await app?.close();
    await db?.destroy(); await tenant?.end();
    await purgeBusinesses(admin, Object.values(BIZ), 'books-packs-fr-es-cn-test');
    await admin?.end();
  });

  it('FRANCE: a SIREN or TVA number that is not one is refused under its field and nothing is written; then the PCG, TVA, the SIREN, débits or encaissement, ten years', async () => {
    const badSiren = await post('FR', '/app/books/country', { country: 'FR', period: 'month', year_start: YEAR, company_number: '12345' });
    expect(badSiren.statusCode).toBe(422);
    expect(badSiren.body).toContain('A SIREN is nine digits.');
    const notTied = await post('FR', '/app/books/country', { country: 'FR', period: 'month', year_start: YEAR, company_number: '732 829 320', vat_number: 'FR44552100554' });
    expect(notTied.statusCode).toBe(422);
    expect(notTied.body).toContain('the nine digits of the SIREN above');
    expect(await count('FR', 'accounts')).toBe(0);
    expect((await business('FR')).country).toBeNull();
    const saved = await post('FR', '/app/books/country', { country: 'FR', period: 'month', year_start: YEAR, company_number: '732 829 320', vat_number: 'fr 44 732829320', tax_basis: 'cash' });
    expect(await notice('FR', saved)).toContain('Saved: France. Added 48 accounts, 7 journals and 12 tax codes.');
    expect(await business('FR')).toEqual({ country: 'FR', company_number: '732829320', vat_number: 'FR44732829320' });
    expect(await drafts('FR')).toEqual({ journal: 'VT', receivable: '411', sales: '707', loss: '656', gain: '756' });
    expect(await codes('FR')).toEqual(expect.arrayContaining([['TVA20', '20.0000', 'collected', '44571'], ['TVA5_5_D', '5.5000', 'deductible', '44566'], ['FRANCHISE', '0.0000', 'exempt', null]]));
    expect(await basis('FR')).toBe('cash');   // services: on payment, the owner's choice (France's default is the invoice)
    const page = (await get('FR', '/app/settings/books/country')).body;
    expect(page).toContain('value="732829320"');
    expect(page).toContain('10 years after the end');
    expect(page).toContain('Nomi is not a plateforme agréée');
    expect((await as('FR', (q) => q(`select code from accounts where holds_money order by code`))).rows.map((r) => r.code)).toEqual(['512', '53']);
    // the Moroccan FEC is not theirs
    expect((await get('FR', '/app/books/reports/fec')).statusCode).toBe(404);
  });

  it('SPAIN: the PGC de PYMES, IVA and the recargo, the NIF and ES+NIF, the criterio de caja; a VAT number that is not ES and the NIF is refused', async () => {
    const bad = await post('ES', '/app/books/country', { country: 'ES', period: 'month', year_start: YEAR, company_number: 'B12345674', vat_number: 'ESA12345674' });
    expect(bad.statusCode).toBe(422);
    expect(bad.body).toContain('A Spanish VAT number is ES followed by the NIF above.');
    const saved = await post('ES', '/app/books/country', { country: 'ES', period: 'month', year_start: YEAR, company_number: 'b12345674', vat_number: 'B12345674', tax_basis: 'invoice' });
    expect(await notice('ES', saved)).toContain('Saved: Spain. Added 45 accounts, 7 journals and 11 tax codes.');
    expect(await business('ES')).toEqual({ country: 'ES', company_number: 'B12345674', vat_number: 'ESB12345674' });
    expect(await drafts('ES')).toEqual({ journal: 'VE', receivable: '430', sales: '700', loss: '668', gain: '768' });
    expect(await codes('ES')).toEqual(expect.arrayContaining([['IVA21', '21.0000', 'collected', '477'], ['IVA21_D', '21.0000', 'deductible', '472'], ['IVA21_RE', '26.2000', 'collected', '477']]));
    expect(await basis('ES')).toBeNull();   // the invoice is Spain's default: kept as no choice
    const page = (await get('ES', '/app/settings/books/country')).body;
    expect(page).toContain('Nomi is not a VERI*FACTU invoicing system');
  });

  it('CHINA: the 小企业会计准则 chart with 应交增值税 under 2221, VAT and the small-scale rates, the credit code checked, no choice of when tax is due, thirty years', async () => {
    const bad = await post('CN', '/app/books/country', { country: 'CN', period: 'month', year_start: YEAR, company_number: '91440300708461136U' });
    expect(bad.statusCode).toBe(422);
    expect(bad.body).toContain('This is not a unified social credit code');
    const saved = await post('CN', '/app/books/country', { country: 'CN', period: 'month', year_start: YEAR, company_number: '91440300708461136t', tax_basis: 'cash' });
    expect(await notice('CN', saved)).toContain('Saved: China. Added 37 accounts, 7 journals and 10 tax codes.');
    expect(await business('CN')).toEqual({ country: 'CN', company_number: '91440300708461136T', vat_number: null });
    expect(await basis('CN')).toBeNull();   // the page offers no choice, and the route takes none
    expect(await drafts('CN')).toEqual({ journal: 'XS', receivable: '1122', sales: '5001', loss: '5603', gain: '5603' });
    expect((await as('CN', (q) => q(`select c.code, p.code as parent from accounts c join accounts p on p.id = c.parent_id order by c.code`))).rows)
      .toEqual(['222101', '222102', '222103', '222104', '222105'].map((code) => ({ code, parent: '2221' })));
    expect(await codes('CN')).toEqual(expect.arrayContaining([['SS1', '1.0000', 'collected', '222103'], ['VAT13_D', '13.0000', 'deductible', '222102']]));
    // thirty years from the end of the year with an entry (0289's row of books_retention)
    expect((await admin.query(`select years from books_retention where country = 'CN'`)).rows[0].years).toBe(30);
    const page = (await get('CN', '/app/settings/books/country')).body;
    expect(page).toContain('30 years after the end');
    expect(page).toContain('Nomi does not issue fapiao');
  });
});
