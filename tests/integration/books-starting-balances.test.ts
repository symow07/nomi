import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { sql } from 'kysely';
import { createDb, withTenantTx, type Db } from '../../src/db/client.js';
import type { BusinessId } from '../../src/core/types/ids.js';
import { loadCountryPack } from '../../src/db/booksCountry.js';
import { COUNTRY_PACKS } from '../../src/core/books/countryPacks.js';
import { lockTo, startBooks, statementGaps } from '../../src/db/booksClose.js';
import { dayLocked, postStartingBalances, startWithNothing, startingBalancesDone, startingBalancesOf } from '../../src/db/booksStart.js';
import { purgeBusinesses } from './books-db.js';

/**
 * Jury fix I7 (BOOKS-11, BOOKS-12, BOOKS-13; 0269; rule 144) — the books may begin in the middle of their first year,
 * the balances on that day are asked for and posted once as the opening entry (the owner's own money balancing it),
 * "started with nothing" is a done step too, and the year-end checklist counts a money account with entries and no
 * statement in the month instead of calling it clear.
 */
const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const businesses: string[] = [];

d('I7 · starting balances (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let db: Db; let admin: pg.Client;
  const workspace = async () => {
    const bid = randomUUID() as BusinessId; businesses.push(bid);
    await admin.query("insert into businesses(id,name,engine,country,currency,books_area,timezone) values($1,'Starting fixture','service','GB','GBP',true,'UTC')", [bid]);
    const ids = await withTenantTx(db, bid, async (tx) => {
      await loadCountryPack(tx, bid, COUNTRY_PACKS.GB, '2026-01-01');
      await sql`insert into fiscal_years(business_id,starts_on,ends_on) values(${bid}::uuid,'2026-01-01','2026-12-31')`.execute(tx);
      return Object.fromEntries((await sql<{ id: string; code: string }>`select id::text as id, code from accounts`.execute(tx)).rows.map((x) => [x.code, x.id]));
    });
    return { bid, ids };
  };
  beforeAll(async () => { admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] }); await admin.connect(); db = createDb(process.env['DATABASE_URL']!); });
  afterAll(async () => { await db?.destroy(); if (admin) { await purgeBusinesses(admin, businesses, 'books-starting-balances-test'); await admin.end(); } });

  it('a locked month is never changed: a start day in one says so, and nothing is posted (the owner, 2026-12-09)', async () => {
    const { bid } = await workspace();
    await withTenantTx(db, bid, async (tx) => {
      expect((await startBooks(tx, bid, '2026-04-01', 'month', 'owner')).kind).toBe('done');
      expect(await dayLocked(tx, bid, '2026-04-01')).toBe(false);
      expect((await startingBalancesOf(tx, bid)).locked).toBe(false);
      expect((await lockTo(tx, bid, '2026-05-31', 'owner')).kind).toBe('done');
      expect(await dayLocked(tx, bid, '2026-04-01')).toBe(true);
      expect(await dayLocked(tx, bid, '2026-06-01')).toBe(false);
      const v = await startingBalancesOf(tx, bid);
      expect(v.locked).toBe(true);
      expect(await postStartingBalances(tx, bid, 'owner', { money: { [v.money[0]!.id]: '100' }, receivable: '', payable: '', payableAccount: '', loans: '', loansAccount: '', equityAccount: v.equityDefault! }))
        .toEqual({ kind: 'bad', why: 'locked' });
      expect((await sql<{ n: number }>`select count(*)::int as n from journal_entries e join journals j on j.id = e.journal_id where j.kind = 'opening'`.execute(tx)).rows[0]!.n).toBe(0);
      expect(await startingBalancesDone(tx, bid)).toBe(false);
    });
  });

  it('a mid-year start: the balances on that day are posted once, the owner’s money balancing them', async () => {
    const { bid, ids } = await workspace();
    await withTenantTx(db, bid, async (tx) => {
      expect((await startBooks(tx, bid, '2026-04-01', 'month', 'owner')).kind).toBe('done');
      expect(await startingBalancesDone(tx, bid)).toBe(false);
      const v = await startingBalancesOf(tx, bid);
      expect(v.day).toBe('2026-04-01');
      expect(v.journalId).not.toBeNull();
      expect(v.money.length).toBeGreaterThan(0);
      const bank = v.money[0]!.id;
      expect(await postStartingBalances(tx, bid, 'owner', { money: { [bank]: 'x' }, receivable: '', payable: '', payableAccount: '', loans: '', loansAccount: '', equityAccount: v.equityDefault! }))
        .toEqual({ kind: 'bad', why: 'amount' });
      expect(await postStartingBalances(tx, bid, 'owner', { money: {}, receivable: '', payable: '', payableAccount: '', loans: '', loansAccount: '', equityAccount: v.equityDefault! }))
        .toEqual({ kind: 'bad', why: 'nothing' });
      const out = await postStartingBalances(tx, bid, 'owner', { money: { [bank]: '1,500.00' }, receivable: '', payable: '200', payableAccount: v.payableDefault ?? v.liabilities[0]!.id,
        loans: '', loansAccount: '', equityAccount: v.equityDefault! });
      expect(out.kind).toBe('posted');
      expect(await startingBalancesDone(tx, bid)).toBe(true);
      const lines = (await sql<{ code: string; debit: string | null; credit: string | null; day: string }>`select a.code, l.debit::text as debit, l.credit::text as credit, e.entry_date::text as day
        from journal_lines l join journal_entries e on e.id = l.entry_id join accounts a on a.id = l.account_id join journals j on j.id = e.journal_id
        where j.kind = 'opening' and e.state = 'posted' order by l.line_no`.execute(tx)).rows;
      expect(lines.map((l) => l.day)).toEqual(['2026-04-01', '2026-04-01', '2026-04-01']);
      expect(lines.map((l) => [l.debit, l.credit])).toEqual([['1500.00', '0.00'], ['0.00', '200.00'], ['0.00', '1300.00']]);
      expect(ids['1000']).toBeDefined();
      // posted once: a second time is refused
      expect(await postStartingBalances(tx, bid, 'owner', { money: { [bank]: '1' }, receivable: '', payable: '', payableAccount: '', loans: '', loansAccount: '', equityAccount: v.equityDefault! }))
        .toEqual({ kind: 'bad', why: 'done' });
    });
  });

  it('"started with nothing" is a done step, with no entry', async () => {
    const { bid } = await workspace();
    await withTenantTx(db, bid, async (tx) => {
      expect((await startBooks(tx, bid, '2026-01-01', 'month', 'owner')).kind).toBe('done');
      await startWithNothing(tx, bid, 'owner');
      expect(await startingBalancesDone(tx, bid)).toBe(true);
      expect((await startingBalancesOf(tx, bid)).none).toBe(true);
    });
  });

  it('the year-end checklist counts a money account with entries in the month and no statement', async () => {
    const { bid } = await workspace();
    await withTenantTx(db, bid, async (tx) => {
      expect((await startBooks(tx, bid, '2026-04-01', 'month', 'owner')).kind).toBe('done');
      expect(await statementGaps(tx, bid, '2026-04-30')).toBe(0);
      const v = await startingBalancesOf(tx, bid);
      expect((await postStartingBalances(tx, bid, 'owner', { money: { [v.money[0]!.id]: '50' }, receivable: '', payable: '', payableAccount: '', loans: '', loansAccount: '', equityAccount: v.equityDefault! })).kind).toBe('posted');
      expect(await statementGaps(tx, bid, '2026-04-30')).toBe(1);
      expect(await statementGaps(tx, bid, '2026-05-31')).toBe(0);
    });
  });
});
