import { describe, expect, it } from 'vitest';
import { withOrderChips, customerActive, ACTIVE_WINDOW_MS, type OrderRef } from '../../src/api/web/inbox.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * The conversation's desk (the owner, 2026-11-30). A chip says "this is an order on record", and a dot says "they wrote
 * just now": both must be true, so each is drawn only from what is on record.
 */
describe('an order named in a message is a chip only when it is on record', () => {
  const shopify: OrderRef = { name: '#1042', kind: 'shopify', title: 'Checked' };
  const own: OrderRef = { name: 'USAB-0001', kind: 'order', href: '/app/orders/abc', title: 'Open the order' };

  it('marks a verified Shopify order, and leaves the words around it alone', () => {
    const html = withOrderChips(esc('Mi pedido es el #1042. Gracias'), [shopify]);
    expect(html).toContain('<span class="ref-chip" title="Checked">');
    expect(html).toContain('<bdi>#1042</bdi>');
    expect(html.startsWith('Mi pedido es el ')).toBe(true);
    expect(html.endsWith('. Gracias')).toBe(true);
  });

  it('never marks a number nobody verified, nor a longer number that only starts the same', () => {
    expect(withOrderChips(esc('order #2077 and #10425'), [shopify])).toBe('order #2077 and #10425');
    expect(withOrderChips(esc('order #1042'), [])).toBe('order #1042');
  });

  it("makes the customer's order in Nomi a door to it", () => {
    expect(withOrderChips(esc('ref USAB-0001 please'), [own])).toContain('<a class="ref-chip" href="/app/orders/abc"');
  });

  it('draws nothing a message could smuggle in: the words are escaped before a chip is set', () => {
    const html = withOrderChips(esc('<b>#1042</b>'), [shopify]);
    expect(html).not.toContain('<b>');
    expect(html).toContain('ref-chip');
  });
});

describe('the dot beside a customer says they wrote in the last five minutes, and nothing else', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  const said = (msAgo: number) => ({ catchUp: null, messages: [{ direction: 'inbound' as const, text: 'hi', at: new Date(now.getTime() - msAgo) }] });
  it('is on just after they wrote, and off after the window', () => {
    expect(customerActive(said(60_000), now)).toBe(true);
    expect(customerActive(said(ACTIVE_WINDOW_MS + 1), now)).toBe(false);
  });
  it('is off when only the business has spoken', () => {
    expect(customerActive({ catchUp: null, messages: [{ direction: 'outbound', text: 'hello', at: now }] }, now)).toBe(false);
  });
});
