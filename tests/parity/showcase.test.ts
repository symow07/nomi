import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { showcaseAdapter, showcaseAdapters, SHOWCASE_CHANNELS } from '../../src/channels/showcase.js';
import type { ChannelAdapter } from '../../src/channels/contract.js';

/**
 * Rule 204 (0292) — a showcase workspace looks connected everywhere and sends nothing out. Its sends are answered
 * "sent" by an adapter that touches no network; its website chat keeps the real adapter, which stays inside Nomi;
 * and every background read that would ask an outside service leaves it out.
 */
const src = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('rule 204: the showcase adapter', () => {
  it('answers every send as sent, with an id of its own, and hears no webhook', async () => {
    const a = showcaseAdapter('whatsapp');
    expect(a.provider).toBe('showcase');
    const r = await a.sendText('+447700900123', 'hi');
    expect(r.ok).toBe(true);
    expect(r.ok && r.providerMessageId.startsWith('showcase-')).toBe(true);
    const r2 = await a.sendText('+447700900123', 'hi');
    expect(r.ok && r2.ok && r.providerMessageId !== r2.providerMessageId).toBe(true);
    expect(a.verifyWebhook('{}', undefined)).toBe(false);
    expect(a.parseWebhook({})).toEqual([]);
  });

  it('covers every channel a conversation can be on, and keeps a website chat adapter when given one', () => {
    const fake = { kind: 'web_chat', provider: 'web' } as unknown as ChannelAdapter;
    const pick = showcaseAdapters(fake);
    for (const c of SHOWCASE_CHANNELS) expect(pick(c)).toBeDefined();
    expect(pick('web_chat')).toBe(fake);
    expect(pick('email')?.provider).toBe('showcase');
    expect(showcaseAdapters()('web_chat')?.provider).toBe('showcase');
  });
});

describe('rule 204: nothing asks an outside service about a showcase', () => {
  it('the send path, the chat mail and the helpdesk use the showcase adapters', () => {
    const main = src('src/main.ts');
    expect(main).toMatch(/const showcase = await isShowcase\(tx, businessId\)/);
    expect(main).toMatch(/adapters: showcase \? showcaseAdapters\(/);
    expect(main.match(/isShowcase\(tx, bid\.value\)\) \? showcaseAdapters\(\)/g)?.length).toBe(2);
  });

  it('every background read leaves showcases out', () => {
    for (const p of ['src/pipeline/adSpendRead.ts', 'src/pipeline/shopifySalesRead.ts', 'src/pipeline/siteReread.ts', 'src/books/readIn.ts']) {
      expect(src(p), p).toMatch(/withoutShowcases\(/);
    }
    expect(src('src/main.ts').match(/withoutShowcases\(/g)?.length).toBeGreaterThanOrEqual(2);
    expect(src('src/db/mailAccounts.ts')).toMatch(/showcase_workspaces\(\)/);
    expect(src('src/pipeline/orderLookup.ts')).toMatch(/isShowcase\(/);
    expect(src('src/db/showcase.ts')).toMatch(/from showcase_workspaces\(\)/);
  });

  it('payment links refuse a showcase with their own reason', () => {
    expect(src('src/api/web/paymentRoutes.ts')).toMatch(/b\?\.showcase\)\{refuse\(req,reply,'showcase'\)/);
    expect(src('src/core/owner/i18n/paymentLinks.ts')).toMatch(/'paymentLinks\.reason\.showcase'/);
  });

  it('only the admin connection sets the mark; the app role reads it through a definer', () => {
    const m = src('migrations/0292_showcase.sql');
    expect(m).toMatch(/add column if not exists showcase boolean not null default false/);
    expect(m).toMatch(/security definer/);
    expect(m).toMatch(/grant execute on function showcase_workspaces\(\) to nomi_app/);
  });
});
