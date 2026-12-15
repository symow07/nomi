import { describe, it, expect, afterAll } from 'vitest';
import { sql } from 'kysely';
import { createDb, type Db } from '../../src/db/client.js';

/** The real driver and the real Postgres: what it refuses is taken out before it is sent (src/db/storable.ts). */
const url = process.env['DATABASE_URL'];
describe.skipIf(!url)('what Postgres cannot hold never fails a write (requires DATABASE_URL)', () => {
  const db: Db | null = url ? createDb(url) : null;
  afterAll(async () => { await db?.destroy(); });

  it('a NUL and half an emoji, as text, as jsonb and in an array', async () => {
    const cut = 'thanks 🙂'.slice(0, -1);
    const r = (await sql<{ t: string; j: { said: string }; a: string[] }>`
      select ${'a\u0000b'}::text as t, ${JSON.stringify({ said: `${cut}\u0000` })}::jsonb as j, ${['x\u0000', 'y']}::text[] as a`.execute(db!)).rows[0]!;
    expect(r).toEqual({ t: 'ab', j: { said: 'thanks \ufffd' }, a: ['x', 'y'] });
  });
  it('everything else arrives as it was sent', async () => {
    const said = 'أهلا 你好 🙂 \\u0000 100%';
    const r = (await sql<{ t: string; j: { said: string }; b: Buffer }>`
      select ${said}::text as t, ${JSON.stringify({ said })}::jsonb as j, ${Buffer.from([0, 255])}::bytea as b`.execute(db!)).rows[0]!;
    expect(r.t).toBe(said); expect(r.j.said).toBe(said); expect([...r.b]).toEqual([0, 255]);
  });
});
