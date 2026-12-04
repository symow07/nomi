import { describe, it, expect } from 'vitest';
import { renderChannelScreen, type ChannelsData } from '../../src/api/web/channels.js';
import { renderShopifyOrdersPage } from '../../src/api/web/shopifyOrders.js';
import { helpFor, GUIDES } from '../../src/api/web/helpTopics.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Jury fix S4, rule 120 — the WhatsApp, E-mail and Shopify pages (SELLER-37, SELLER-19, STRAT-17, SELLER-5, SELLER-4).
 */
const base: ChannelsData = {
  whatsapp: { kind: 'whatsapp', connected: false, status: 'not_connected', healthOk: false, displayId: null, lastActivityAt: null, problem: null, activated: false },
  ownerPhone: null, templateState: 'none', outreach: new Map(), domain: null,
};
const owner = { id: 'p1', isOwner: true } as const;

describe('WhatsApp: plain states, the number first, and who pays Meta', () => {
  it('the number requirement is said before the connect door, and the fees with the payment method', () => {
    for (const l of LOCALES) {
      const html = renderChannelScreen('whatsapp', { ...base, waSelfServe: true }, l, null, owner, {});
      const need = html.indexOf(esc(t(l, 'channel.wa.connectOwn.lede')));
      expect(need, l).toBeGreaterThan(-1);
      expect(need, l).toBeLessThan(html.indexOf('/app/connect/whatsapp/start'));
      expect(html, l).toContain('id="fees"');
      const plain = (x: string) => x.replace(/[\u2068\u2069]/g, '');
      expect(plain(html), l).toContain(plain(esc(t(l, 'chs.wa.fees'))));
      expect(plain(html), l).toContain(plain(esc(t(l, 'chs.wa.fees.pay'))));
    }
  });

  it('no opening warning about closed accounts; every requirement says Done, Waiting for Meta or Do this', () => {
    const html = renderChannelScreen('whatsapp', { ...base, waSelfServe: true }, 'en', null, owner, {});
    expect(t('en', 'reach.intro')).not.toMatch(/clos|ban|suspend/i);
    const pills = [...html.matchAll(/class="pill(?: [a-z]+)?">([^<]+)</g)].map((m) => m[1]);
    for (const p of pills.filter((x) => /Done|Do this|Waiting|Not yet|Unknown/.test(x!))) {
      expect(['Done', 'Do this', 'Waiting for Meta']).toContain(p);
    }
  });
});

describe('E-mail: the domain records behind Advanced', () => {
  it('closed until a domain is saved; open once one is', () => {
    const closed = renderChannelScreen('email', base, 'en', null, owner, {});
    expect(closed).toMatch(/<details class="sa-subject ch-fold" id="advanced"><summary>/);
    const open = renderChannelScreen('email', { ...base, domain: { domain: 'shop.example', dkimSelector: 'nomi', check: null, checkedAt: null, addedAt: new Date() } }, 'en', null, owner, {});
    expect(open).toMatch(/<details class="sa-subject ch-fold" id="advanced" open>/);
  });
  it('Gmail and Outlook, where not set up, are "Coming soon"', () => {
    expect(t('en', 'connect.unavailable')).toBe('Coming soon: {list}.');
  });
});

describe('Shopify: the steps behind "This needs your Shopify admin", and its own help', () => {
  it('the connect form sits in the fold, numbered, closed until a try is refused', () => {
    const view = { owner: true, connection: null, lookups: [], flash: null };
    for (const l of LOCALES) {
      const html = renderShopifyOrdersPage(l, view);
      expect(html, l).toMatch(/<details class="sa-subject ch-fold shop-admin" id="admin"><summary>/);
      expect(html, l).toContain(t(l, 'chs.shop.fold'));
      expect(html.match(/<ol class="shop-steps">(.*?)<\/ol>/s)![1]!.split('<li>').length - 1, l).toBe(5);
      expect(html.indexOf('id="admin"'), l).toBeLessThan(html.indexOf('<form'));
      expect(html.indexOf('</form></details>'), l).toBeGreaterThan(-1);
    }
    const refused = renderShopifyOrdersPage('en', { ...view, refused: { code: 'spaces', address: 'a.myshopify.com' } });
    expect(refused).toMatch(/id="admin" open>/);
  });
  it('the help panel on the Shopify page is about Shopify', () => {
    expect(helpFor('/app/settings/business/shopify')[0]).toBe('shopify');
    expect(GUIDES.shopify.door).toBe('/app/settings/business/shopify');
  });
});
