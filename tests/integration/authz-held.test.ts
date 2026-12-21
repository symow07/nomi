import pg from 'pg';
import { expect, it } from 'vitest';
import { heldBy } from './authzHeld.js';

const url = process.env['MIGRATE_DATABASE_URL'];

it.skipIf(!url)('the authorization scan catches foreign UUIDs anywhere in a scoped row, including keys and late text', async () => {
  const admin = new pg.Client({ connectionString: url });
  const id = 'bbbbbbbb-0000-4000-8000-000000000001';
  const upper = id.toUpperCase();
  await admin.connect();
  try {
    await admin.query('create temporary table held_probe (owner text, label text, detail jsonb, note text)');
    await admin.query(`insert into held_probe values
      ('A', $1, $2, $3), ('A', null, $4, 'non-id'), ('B', null, $2, $3)`,
    [id, JSON.stringify({ [upper]: true }), 'x'.repeat(5000) + upper, JSON.stringify({ label: id })]);
    const result = await heldBy(admin, [{ table: 'held_probe', where: 'x.owner = $1' }], 'A', new Set([id]));
    expect(Object.fromEntries(result)).toEqual({
      'held_probe.detail': { n: 1, shapes: ['{"U": true}'] },
      'held_probe.note': { n: 1, shapes: ['x'.repeat(5000) + 'U'] },
    });
  } finally {
    await admin.end();
  }
});
