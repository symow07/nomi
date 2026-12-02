import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  beautySeedSql, beautyPhotoSql, beautyChecks, beautyBusinessId, beautyPhotoFile,
  BEAUTY_NAMESPACE, BEAUTY_PRODUCTS, BEAUTY_CUSTOMERS, BEAUTY_CONVERSATIONS, BEAUTY_CLAIMS,
  BEAUTY_HANDED, BEAUTY_DRAFT, BEAUTY_DRAFT_TEXT, BEAUTY_TEAMMATE, BEAUTY_REGULAR_PAST, BEAUTY_ANSWERS, BEAUTY_BUSINESS,
} from '../../src/demo/beauty.js';
import { detectClaims } from '../../src/core/safety/claims.js';
import { productPhotoType, PRODUCT_PHOTO_MAX_BYTES } from '../../src/db/productPhotos.js';
import { DEMO_NAMESPACE } from '../../src/demo/factory.js';

/**
 * THE BEAUTY DEMO, AS A FIXTURE (jury fixes L1 and L2, 2026-12-01). The integration test of the same subject
 * (tests/integration/demo-seeds.test.ts) holds what the pages make of it; this holds its shape.
 */
const DAY = 1440;
const lastAge = (c: { messages: readonly { ageMin: number }[] }) => c.messages.at(-1)!.ageMin;
const replies = BEAUTY_CONVERSATIONS.flatMap((c) => c.messages.filter((m) => m.dir === 'outbound').map((m) => m.text));
const allowed = new Set(BEAUTY_CLAIMS.map(([k, key]) => `${k}:${key}`));

describe('the beauty demo · the fixture (L1)', () => {
  it('is deterministic, and every write is guarded', () => {
    const sql = beautySeedSql();
    expect(sql).toBe(beautySeedSql());
    const inserts = sql.split('\n').filter((l) => l.startsWith('insert into'));
    expect(inserts.length).toBeGreaterThan(300);
    expect((sql.match(/on conflict|where not exists/g) ?? []).length).toBeGreaterThanOrEqual(inserts.length);
  });

  it('is a beauty brand: retail, cosmetics, in dollars, in its own zone, apart from the factory', () => {
    const sql = beautySeedSql();
    expect(sql).toMatch(/'service', 'brand', 'cosmetics', 'US', 'USD'/);
    expect(sql).toContain("'America/New_York'");
    expect(BEAUTY_NAMESPACE).not.toBe(DEMO_NAMESPACE);
    expect(sql).not.toContain(DEMO_NAMESPACE);
  });

  // The jury's measure (STRAT-10): the demo said "pcs" 111 times, "FOB" 43, "lead time" 41, "proforma" 14.
  it('speaks a shop\'s words: nothing in it is an export factory\'s', () => {
    // Every word a person reads: the messages, the catalogue, the shop's answers, its name and description.
    const words = [
      ...BEAUTY_CONVERSATIONS.flatMap((c) => c.messages.map((m) => m.text)), BEAUTY_DRAFT_TEXT,
      ...BEAUTY_PRODUCTS.flatMap((p) => [p.name, p.label, p.facts, ...p.aliases.map(([a]) => a), ...p.options.flat(2)]),
      ...BEAUTY_ANSWERS.flat(), BEAUTY_BUSINESS.name, BEAUTY_BUSINESS.description, ...BEAUTY_CUSTOMERS.map((c) => c.name),
    ].join('\n');
    for (const word of [/\bpcs\b/i, /\bFOB\b/, /proforma/i, /lead[- ]time/i, /\bMOQ\b/i, /minimum order/i, /\bsamples?\b/i, /\bfactory\b/i, /wholesale/i, /\bquotes?\b/i, /Yiwu|Ningbo/i, /\bbuyers?\b/i]) {
      expect(words.match(word)?.[0] ?? null, String(word)).toBeNull();
    }
  });

  it('twelve products, each with a retail price, a floor under it, no minimum, its options and a photo', () => {
    expect(BEAUTY_PRODUCTS).toHaveLength(12);
    expect(new Set(BEAUTY_PRODUCTS.map((p) => p.sku)).size).toBe(12);
    for (const p of BEAUTY_PRODUCTS) {
      expect(p.floor, p.sku).toBeLessThan(p.price);
      expect(p.price, p.sku).toBeLessThan(100);
      for (const [name, values] of p.options) {
        expect(name, p.sku).toMatch(/^[A-Z][a-z]+$/);
        for (const v of values) expect(v, p.sku).not.toMatch(/[/,]/);   // rule 69: one value, never "S/M"
      }
    }
    expect(beautySeedSql()).toMatch(/'item', null, 34, 'USD'/);
    expect(BEAUTY_PRODUCTS.filter((p) => p.options.length > 0).length).toBeGreaterThanOrEqual(7);
  });

  it('each product has a name in every language it serves, so none reads "Name missing"', () => {
    for (const p of BEAUTY_PRODUCTS) {
      for (const lang of ['es', 'fr', 'ar']) expect(p.aliases.some(([, l]) => l === lang), `${p.sku} ${lang}`).toBe(true);
    }
  });

  it('every photo is on disk, a JPEG, under what WhatsApp takes', () => {
    const dir = fileURLToPath(new URL('../../src/demo/photos/', import.meta.url));
    const files = new Map<string, Uint8Array>();
    for (const p of BEAUTY_PRODUCTS) {
      const f = `${dir}${beautyPhotoFile(p)}`;
      expect(existsSync(f), f).toBe(true);
      const bytes = readFileSync(f);
      expect(productPhotoType(bytes), f).toBe('image/jpeg');
      expect(bytes.length).toBeLessThan(Math.min(PRODUCT_PHOTO_MAX_BYTES, 200 * 1024));
      files.set(beautyPhotoFile(p), bytes);
    }
    const sql = beautyPhotoSql(files);
    expect(sql.split('\n').filter((l) => l.startsWith('insert into product_images'))).toHaveLength(12);
    // Every token is at least 32 characters, as the table holds (product_images_token_check).
    for (const [, token] of sql.matchAll(/'\/media\/([^']+)'/g)) expect(token!.length).toBeGreaterThanOrEqual(32);
  });

  it('sixty-eight customers, on Instagram and WhatsApp, each reachable on one handle of their own', () => {
    expect(BEAUTY_CUSTOMERS).toHaveLength(68);
    expect(new Set(BEAUTY_CUSTOMERS.map((c) => c.handle)).size).toBe(68);
    for (const c of BEAUTY_CUSTOMERS) expect(c.handle, c.name).toMatch(c.channel === 'whatsapp' ? /^\d{13}$/ : /^\d{17}$/);
    const ig = BEAUTY_CUSTOMERS.filter((c) => c.channel === 'instagram').length;
    expect(ig).toBeGreaterThan(30);
    expect(ig).toBeLessThan(68);
    expect(new Set(BEAUTY_CUSTOMERS.map((c) => c.language))).toEqual(new Set(['en', 'es', 'fr', 'ar']));
  });

  it('every reply was one the guards would have let out: no claim the owner did not allow', () => {
    expect(replies.length).toBeGreaterThan(80);
    for (const r of replies) {
      for (const c of detectClaims(r)) expect(allowed.has(`${c.kind}:${c.claimKey}`), `${c.matchedText} in: ${r}`).toBe(true);
    }
    // Prices said are the products' own.
    const prices = new Set(BEAUTY_PRODUCTS.flatMap((p) => [p.price, 2 * p.price]).map((n) => `$${n.toFixed(2)}`));
    for (const r of replies) for (const m of r.match(/\$\d+\.\d\d/g) ?? []) expect(prices.has(m), `${m} in: ${r}`).toBe(true);
    // The shop's own answers say only what is allowed too.
    for (const [, a] of BEAUTY_ANSWERS) for (const c of detectClaims(a)) expect(allowed.has(`${c.kind}:${c.claimKey}`), a).toBe(true);
  });

  it('the script\'s cases: one handed to the teammate and older than every other, a complaint, spam, one nobody answered', () => {
    const by = (k: string) => BEAUTY_CONVERSATIONS.filter((c) => c.kind === k);
    expect(by('handed')).toEqual([BEAUTY_HANDED]);
    expect(BEAUTY_HANDED.messages.at(-1)!.dir).toBe('outbound');
    expect(lastAge(BEAUTY_HANDED)).toBeGreaterThan(7 * DAY);
    for (const c of BEAUTY_CONVERSATIONS) if (c !== BEAUTY_HANDED) expect(lastAge(c), c.customer.name).toBeLessThan(lastAge(BEAUTY_HANDED));
    expect(beautySeedSql()).toContain(`'${BEAUTY_TEAMMATE.id}'`);
    for (const k of ['complaint', 'spam', 'unanswered', 'order', 'approved']) expect(by(k), k).toHaveLength(1);
    for (const k of ['spam', 'unanswered']) expect(by(k)[0]!.messages.every((m) => m.dir === 'inbound'), k).toBe(true);
    expect(BEAUTY_CONVERSATIONS.some((c) => lastAge(c) < 8 * 60)).toBe(true);
    expect(BEAUTY_CONVERSATIONS.some((c) => lastAge(c) > DAY && lastAge(c) < 2 * DAY)).toBe(true);
    expect(BEAUTY_REGULAR_PAST).toHaveLength(2);
  });

  it('every reply is sent the way the product records a send: a sent row, and its copy under the row\'s id', () => {
    const sql = beautySeedSql();
    const sent = [...sql.matchAll(/insert into outbound_messages[^\n]*\n  \('([0-9a-f-]{36})', '[^']+', '[0-9a-f-]{36}', \d+, '(?:[^']|'')*', 'sent', '(?:employee|owner)', '(?:instagram|whatsapp)'/g)];
    const copies = new Set([...sql.matchAll(/'out:([0-9a-f-]{36})', 'outbound'/g)].map((m) => m[1]!));
    expect(sent.length).toBe(replies.length + BEAUTY_REGULAR_PAST.length);
    for (const [, id] of sent) expect(copies.has(id!), id).toBe(true);
    expect(sql).not.toMatch(/'beauty-[0-9a-f]{4}-\d+', 'outbound'/);
  });

  it('re-namespacing touches ids, the credentials and the phones, and nothing else', () => {
    const a = beautySeedSql();
    const b = beautySeedSql('b1234567');
    expect(b).not.toContain(BEAUTY_NAMESPACE);
    expect(b.length).toBe(a.length);
    expect(b).toContain(beautyBusinessId('b1234567'));
  });

  it('carries no real-looking secret, and no address a provider could reach', () => {
    const sql = beautySeedSql();
    expect(sql).not.toMatch(/api[_-]?key|Bearer|sk-|EAA[A-Za-z0-9]/i);
    expect(sql).toContain('https://verbenabeauty.example');
  });

  it('every check reads this business and answers with `ok`', () => {
    const checks = beautyChecks('b1234567');
    expect(checks.map((c) => c.key)).toEqual(['brand', 'sixty', 'handed', 'window', 'draft', 'catalogue', 'unanswered', 'teammate', 'yesterday']);
    for (const c of checks) {
      expect(c.sql, c.key).toContain(beautyBusinessId('b1234567'));
      expect(c.sql, c.key).toMatch(/ as ok\b/);
      expect(c.sql, c.key).not.toContain(BEAUTY_NAMESPACE);
    }
  });
});

/**
 * L2 — THE HERO ON TODAY IS A CLEAN DRAFT. The first thing anyone sees once read "…$1.45/pc FOB Ningbo, lead time 25
 * days, CE certified", with "No source for 25" and "Not confirmed by you" under its Send button (STRAT-13). The draft
 * that waits carries no claim at all, and its only figure is the product's own price; the integration test renders
 * its card and finds no warning.
 */
describe('the beauty demo · the draft that waits (L2)', () => {
  it('is one draft, on a customer who wrote within the hour', () => {
    expect(BEAUTY_CONVERSATIONS.filter((c) => c.kind === 'draft')).toEqual([BEAUTY_DRAFT]);
    expect(BEAUTY_DRAFT.messages.at(-1)!.dir).toBe('inbound');
    expect(lastAge(BEAUTY_DRAFT)).toBeLessThan(60);
    expect(beautySeedSql()).toMatch(/insert into drafts[^;]*'pending'/);
  });

  it('claims nothing, and says no figure but the product\'s price', () => {
    expect(detectClaims(BEAUTY_DRAFT_TEXT)).toEqual([]);
    expect(BEAUTY_DRAFT_TEXT.match(/\d+(?:[.,]\d+)*/g)).toEqual([BEAUTY_DRAFT.product!.price.toFixed(2)]);
    // The shade it names is one the product comes in (rule 69).
    expect(BEAUTY_DRAFT.product!.options[0]![1]).toContain('Light Medium');
    expect(BEAUTY_DRAFT_TEXT).toContain('Light Medium');
  });
});
