#!/usr/bin/env node
/**
 * Seed the demos — separate from schema migration, idempotent by construction
 * (all inserts guarded). Ordinary PostgreSQL. Two businesses:
 *   - the beauty brand (Verbena Beauty, tests/shops/beauty.ts, jury fix L1): what a
 *     local instance shows (smoke.sh signs in to it), with its product photos
 *     from tests/shops/photos/;
 *   - the homeware shop (Juniper Home, tests/shops/homeShop.ts): the second seed,
 *     and the tests built on it (tools/demo.sh: DEMO=home).
 *
 *   node tools/seed-demo.mjs
 *
 * SQL comes from the single sources of truth: tests/shops/homeShop.ts and
 * tests/shops/trust.ts (rendered via tsx so the fixtures and the database can
 * never drift apart).
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('MIGRATE_DATABASE_URL or DATABASE_URL is required');
  process.exit(1);
}

// M22 — DEMO_NAMESPACE seeds the same shop under a different id block, so a
// test run can have a tenant of its own instead of mutating the shared demo.
const sqlText = execFileSync('npx', ['-y', 'tsx', '-e', `
  import { demoSeedSql, DEMO_NAMESPACE } from '${root}/tests/shops/homeShop.ts';
  import { demoTrustSeedSql } from '${root}/tests/shops/trust.ts';
  import { beautySeedSql, BEAUTY_NAMESPACE } from '${root}/tests/shops/beauty.ts';
  const ns = process.env.DEMO_NAMESPACE || DEMO_NAMESPACE;
  console.log(demoSeedSql(ns)); console.log(demoTrustSeedSql(ns));
  if (!process.env.DEMO_NAMESPACE) console.log(beautySeedSql(BEAUTY_NAMESPACE));
`], { encoding: 'utf8', cwd: root, maxBuffer: 64 * 1024 * 1024 });

// The beauty demo's photos: bytes, written beside the SQL (only for the canonical demos, not a run tenant).
const photosDir = join(root, 'tests', 'shops', 'photos');
const photoSql = process.env.DEMO_NAMESPACE ? '' : execFileSync('npx', ['-y', 'tsx', '-e', `
  import { readFileSync, readdirSync } from 'node:fs';
  import { beautyPhotoSql } from '${root}/tests/shops/beauty.ts';
  const dir = ${JSON.stringify(photosDir)};
  const files = new Map(readdirSync(dir).filter((f) => f.endsWith('.jpg')).map((f) => [f, readFileSync(dir + '/' + f)]));
  console.log(beautyPhotoSql(files));
`], { encoding: 'utf8', cwd: root, maxBuffer: 64 * 1024 * 1024 });

const NS = process.env.DEMO_NAMESPACE || 'de300000';
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('begin');
  await client.query(sqlText);
  if (photoSql) await client.query(photoSql);
  await client.query('commit');
  const counts = (await client.query(`
    select (select count(*) from products where business_id = '${NS}-0000-4000-8000-0000000000b1') as products,
           (select count(*) from clients  where business_id = '${NS}-0000-4000-8000-0000000000b1') as buyers,
           (select count(*) from conversations where business_id = '${NS}-0000-4000-8000-0000000000b1') as conversations,
           (select count(*) from capability_events where business_id = '${NS}-0000-4000-8000-0000000000b1') as trust_events
  `)).rows[0];
  // G21 — A BUYER WITH NO NUMBER IS A SEED THAT LOOKS COMPLETE AND IS NOT.
  // `client_channels` is unique on (channel, channel_user_id) across every
  // tenant, so a namespace whose phone block collides with one already seeded
  // loses its rows to `on conflict do nothing` — and every consequence is
  // silent: replies queue nothing, windows read as expired, and once messaging
  // is on, each buyer reads as a number that is not on her list. Loud here
  // instead.
  const unreachable = (await client.query(`
    select cl.display_name as name
      from clients cl
      left join client_channels cc on cc.client_id = cl.id and cc.channel = 'whatsapp'
     where cl.business_id = '${NS}-0000-4000-8000-0000000000b1' and cc.client_id is null
  `)).rows;
  if (unreachable.length) {
    console.error(`\n  seeded ${unreachable.length} buyer(s) with no WhatsApp number: ${
      unreachable.map((r) => r.name).join(', ')}`);
    console.error('  their numbers are already held by another tenant — seed under a different DEMO_NAMESPACE.\n');
    process.exit(1);
  }
  console.log('demo shop seeded:', JSON.stringify(counts));
  if (!process.env.DEMO_NAMESPACE) {
    const beauty = (await client.query(`
      select (select count(*) from products where business_id = 'bea70000-0000-4000-8000-0000000000b1') as products,
             (select count(*) from product_images i join products p on p.id = i.product_id
               where p.business_id = 'bea70000-0000-4000-8000-0000000000b1' and i.bytes is not null) as photos,
             (select count(*) from clients where business_id = 'bea70000-0000-4000-8000-0000000000b1') as customers,
             (select count(*) from conversations where business_id = 'bea70000-0000-4000-8000-0000000000b1') as conversations
    `)).rows[0];
    console.log('beauty demo seeded:', JSON.stringify(beauty));
  }
} catch (e) {
  await client.query('rollback');
  console.error('seed failed:', e.message);
  process.exit(1);
} finally {
  await client.end();
}
