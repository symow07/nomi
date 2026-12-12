#!/usr/bin/env node
/**
 * Ready the site demo (Halden Studio, tools/site-demo.ts) for the public site's pictures (rule 171), just before
 * tools/site-shots.mjs takes them:
 *
 *   MIGRATE_DATABASE_URL=postgresql://postgres@127.0.0.1:55440/nomi node tools/site-shots-prep.mjs
 *
 *   - the profile filled in (what it sells, where, an address), so Today shows no setup step;
 *   - the shop's clock set to a zone where it is afternoon now, so Today's day reads as a day in full.
 * Every time in the demo is relative to when it was seeded, so seed, prepare and take the pictures in one go.
 * LOCAL ONLY: it refuses any database that is not on this machine.
 */
import pg from 'pg';

const BIZ = '5d0e0000-0000-4000-8000-b00000000001';
const url = process.env.MIGRATE_DATABASE_URL;
if (!url) throw new Error('MIGRATE_DATABASE_URL is required');
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('a local database only: this writes demo rows');

// A zone where it is between 15:00 and 17:59 now.
const ZONES = ['Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York',
  'America/Halifax', 'America/Sao_Paulo', 'Atlantic/Azores', 'Europe/London', 'Europe/Paris', 'Europe/Athens', 'Europe/Moscow', 'Asia/Dubai',
  'Asia/Karachi', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Noumea', 'Pacific/Auckland'];
const hourIn = (zone) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const zone = ZONES.find((z) => hourIn(z) >= 15 && hourIn(z) < 18) ?? 'Europe/London';

const a = new pg.Client({ connectionString: url });
await a.connect();
const r = await a.query(`update businesses set timezone = $2, country = coalesce(country, 'GB'),
    description = coalesce(description, 'Clothes in linen, merino and silk, made in small runs and sold on Instagram, WhatsApp and TikTok.'),
    location = coalesce(location, 'London'), contact_email = coalesce(contact_email, 'hello@haldenstudio.example')
  where id = $1`, [BIZ, zone]);
if (r.rowCount !== 1) throw new Error('seed the site demo first (tools/seed-site-demo.mjs)');
await a.end();
console.log(`site demo ready for pictures: clock ${zone}`);
