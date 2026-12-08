import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import {
  ORDER_STATES, isOrderState, asksOrderStatus, orderStatusReply, type OrderUpdate,
} from '../../src/core/commerce/orderState.js';
import { renderOrder, type OrderView } from '../../src/api/web/orders.js';
import { esc } from '../../src/api/web/layout.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { decimal } from '../../src/core/types/decimal.js';

/**
 * M46 — after the order.
 *
 * `confirmable.ts` and `invoice.ts` existed and the trail stopped at
 * confirmation, so three weeks later "where is my order?" had no answer. The
 * risk in answering it is not silence, it is helpfulness: a model given a state
 * and a lead time will produce "should ship around the 20th", which is a
 * delivery promise assembled by arithmetic and held against HER.
 *
 * So the reply is built here, from two fields, by no model at all.
 */

const at = new Date('2026-08-03T02:00:00Z');
const update = (over: Partial<OrderUpdate> = {}): OrderUpdate =>
  ({ state: 'in_production', at, note: null, trackingReference: null, by: 'owner', ...over });
const fmt = (d: Date) => d.toISOString().slice(0, 10);

describe('M46 · she reports the state and its date, and nothing more', () => {
  it('names the state and the day SHE set it', () => {
    const r = orderStatusReply({ reference: 'PI-HF-20260803-0301', update: update(), formatDate: fmt });
    expect(r.reply).toContain('PI-HF-20260803-0301');
    // The positioning rewrite: not everything sold is produced to order.
    expect(r.reply).toContain('being prepared');
    expect(r.reply).toContain('2026-08-03');
  });

  it('NO ESTIMATE — not a date, not a window, not a "should"', () => {
    for (const state of ORDER_STATES) {
      const r = orderStatusReply({ reference: 'PI-1', update: update({ state }), formatDate: fmt });
      expect(r.reply.toLowerCase(), state).not.toMatch(/expect|estimate|should|around|approximately|by the|next week|eta/);
    }
  });

  it('the tracking reference appears only when she pasted one', () => {
    expect(orderStatusReply({ reference: 'PI-1', update: update(), formatDate: fmt }).reply)
      .not.toContain('tracking');
    const withRef = orderStatusReply({
      reference: 'PI-1', update: update({ trackingReference: 'SF1234567890' }), formatDate: fmt,
    });
    expect(withRef.reply).toContain('SF1234567890');
  });

  it('HER NOTE IS NEVER SENT — it is a note to herself', () => {
    const r = orderStatusReply({
      reference: 'PI-1',
      update: update({ note: 'ask Wang to chase the dye lot' }),
      formatDate: fmt,
    });
    expect(r.reply).not.toContain('Wang');
    expect(r.reply).not.toContain('dye lot');
  });

  it('every digit in the sentence is sourced, so the numeral guard passes it', async () => {
    const { guardNumerals } = await import('../../src/core/safety/numerals.js');
    const { emptyState } = await import('./fixtures.js');
    const r = orderStatusReply({
      reference: 'PI-HF-20260803-0301',
      update: update({ trackingReference: 'SF1234567890' }),
      formatDate: fmt,
    });
    expect(guardNumerals({
      reply: r.reply, quote: null, state: emptyState(), clientText: '', allow: [...r.allow],
    }).ok).toBe(true);
  });

  it('and a sentence with an invented figure in it would NOT pass', async () => {
    // The guard is what makes the no-estimate rule enforceable rather than
    // aspirational: any figure not in `allow` stops the reply.
    const { guardNumerals } = await import('../../src/core/safety/numerals.js');
    const { emptyState } = await import('./fixtures.js');
    const r = orderStatusReply({ reference: 'PI-1', update: update(), formatDate: fmt });
    expect(guardNumerals({
      reply: `${r.reply} It should arrive in 14 days.`,
      quote: null, state: emptyState(), clientText: '', allow: [...r.allow],
    }).ok).toBe(false);
  });
});

describe('M46 · the question is recognised deterministically', () => {
  it('in the three languages a buyer writes in', () => {
    for (const text of [
      'where is my order?', 'any update on my order', 'has it shipped yet?', 'tracking number please',
      '我的订单到哪了', '什么时候发货', '快递单号是多少',
      'أين طلبي؟', 'هل تم الشحن؟',
    ]) expect(asksOrderStatus(text), text).toBe(true);
  });

  it('and not on an ordinary message', () => {
    for (const text of ['price for 5000?', 'can you send a sample?', '有没有帆布袋', '我的订单删了吧，重新下一个']) {
      expect(asksOrderStatus(text), text).toBe(false);
    }
  });
});

describe('M46 · nothing is inferred', () => {
  it('there is no rule that advances a state', async () => {
    // An order is in production when she says it is. A schedule that advanced
    // it would be a promise made by arithmetic.
    const src = await readFile(new URL('../../src/core/commerce/orderState.ts', import.meta.url), 'utf8');
    expect(src).toContain('SHE SETS IT. NOTHING IS INFERRED');
    // The CODE, not the comments — the comments say the word "advance" while
    // explaining why nothing does. Same lesson as M44's holiday-table check.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
    expect(code).not.toMatch(/leadTime|daysSince|addDays|advance|nextState/i);
  });

  it('the states are a fixed vocabulary, not an owner-defined one', () => {
    // A state only she understands cannot be reported to a buyer in his
    // language. What she calls it in her own words goes in the note.
    expect([...ORDER_STATES]).toEqual(['confirmed', 'in_production', 'shipped', 'cancelled']);
    expect(isOrderState('in_production')).toBe(true);
    expect(isOrderState('almost_ready')).toBe(false);
  });

  it('ONE FUNCTION writes both the log and the current state, and it names the authority', async () => {
    // Two representations that can drift is worse than one materialised in the
    // same transaction by the same writer — and WHICH of the two is the record
    // is stated where the writing happens, not only in a commit message.
    const src = await readFile(new URL('../../src/db/orders.ts', import.meta.url), 'utf8');
    expect(src).toContain('THE ONE WRITER OF ORDER STATE');
    expect(src).toContain('`order_updates` IS THE RECORD');
    expect(src).toContain('`orders.status` IS A CACHE OF ITS HEAD');
    // The log row and the column move together, in that order, in one function.
    expect(src).toMatch(/insert into order_updates[\s\S]{0,600}update orders set status/);
    // and a tracking reference she did not repeat is not erased
    expect(src).toContain('coalesce(${input.trackingReference}, tracking_reference)');
  });

  it('THE PRODUCTION CALLER answers from the row, before any model is asked', async () => {
    const turn = await readFile(new URL('../../src/pipeline/turn.ts', import.meta.url), 'utf8');
    // Changed by the approved 5.5 order-facts patch: a Shopify order already verified this turn answers instead.
    expect(turn).toContain('if (orderCtx === null && asksOrderStatus(req.text)) {');
    // G4 — by BUYER: the question arrives in a new conversation, because
    // confirming closed the one the order was confirmed in.
    expect(turn).toContain('await tenant.orders.latestForClient(state.clientId)');
    expect(turn).toContain('orderStatusReply({');
    // It sits BEFORE the taught-answer path and the generative path.
    expect(turn.indexOf('asksOrderStatus(req.text)'))
      // Changed by the approved 5.5 order-facts patch: no taught answer stands in for a verified order.
      .toBeLessThan(turn.indexOf('const faq = orderCtx ? undefined : knowledge.find'));
  });
});

describe('M46 · the owner page', () => {
  const view = (over: Partial<OrderView> = {}): OrderView => ({
    orderId: 'o1', reference: 'PI-HF-20260803-0301', conversationId: 'c1',
    buyer: 'Ahmed', productName: 'Vacuum cup', productSku: 'ZX-200',
    quantity: 5000, unit: 'pcs', unitPriceAmount: decimal('0.92'), totalAmount: decimal('4600'),
    currency: 'USD', email: 'a@example.com',
    paymentTerms: '50% with order, balance against B/L copy', incoterm: 'CIF',
    sellerName: '义乌宏发日用品厂',
    confirmedAt: new Date('2026-08-01T00:00:00Z'),
    history: [update({ state: 'in_production', note: 'chase the dye lot' })],
    ...over,
  });

  it('shows what she recorded, and the note she wrote to herself', () => {
    const html = renderOrder(view(), 'en', null);
    expect(html).toContain('PI-HF-20260803-0301');
    expect(html).toContain(t('en', 'order.state.in_production'));
    expect(html).toContain('chase the dye lot');
    expect(html).toContain('/app/orders/o1/update');
    // CC-25 — the way back lands on the conversation's newest message, not its top.
    expect(html).toContain('<a class="back" href="/app/inbox/c1#latest">');
  });

  it('THE PROFORMA IS REACHABLE — invoice.ts is wired, not exempt', () => {
    const html = renderOrder(view(), 'en', null);
    expect(html).toContain('PROFORMA INVOICE');
    // ONE identifier: the proforma's number IS the order's reference, not a
    // second one derived beside it.
    expect(html).toContain('PROFORMA INVOICE PI-HF-20260803-0301');
    // and the seller is HER factory, from the row — not a placeholder that
    // would go out on paperwork a buyer reads.
    expect(html).toContain('义乌宏发日用品厂');
    expect(html).toContain('Qty: 5,000 pcs');
    // Its figures are the order's own; this page does no arithmetic.
    expect(html).toContain('$0.92');
    expect(html).toContain('$4,600.00');
    // G6 — and its terms are the ones on the order: hers, verbatim.
    expect(html).toContain('50% with order, balance against B/L copy');
    expect(html).toContain('Unit price: $0.92 CIF');
    expect(html).not.toContain(' FOB');
  });

  it('G6 · WITHOUT HER TERMS THERE IS NO PROFORMA — the page says why and where', () => {
    for (const over of [{ incoterm: null }, { paymentTerms: null }, { paymentTerms: null, incoterm: null }]) {
      for (const locale of LOCALES) {
        const html = renderOrder(view(over), locale, null);
        expect(html, `${locale} ${JSON.stringify(over)}`).not.toContain('PROFORMA INVOICE');
        // The warmth run (V1-537) — payment terms with no delivery term is a
        // state of its own: the page names the one thing a proforma lacks.
        expect(html).toContain(esc(t(locale, over.paymentTerms === null ? 'order.invoice.noTerms' : 'order.invoice.noIncoterm')));
        expect(html).toContain('href="/app/settings/business/selling#terms"');
      }
    }
  });

  it('audit B14 · a shop is never told what its proforma lacks: no delivery-term line, no door to Terms', () => {
    for (const over of [{ incoterm: null }, { paymentTerms: null }, { paymentTerms: null, incoterm: null }]) {
      for (const locale of LOCALES) {
        for (const sellerKind of ['brand', 'online_shop', 'retail', 'agency']) {
          const html = renderOrder(view({ ...over, sellerKind }), locale, null);
          expect(html, `${locale} ${sellerKind}`).not.toContain(esc(t(locale, 'order.invoice.noTerms')));
          expect(html, `${locale} ${sellerKind}`).not.toContain(esc(t(locale, 'order.invoice.noIncoterm')));
          expect(html, `${locale} ${sellerKind}`).not.toContain('href="/app/settings/business/selling#terms"');
        }
        // a factory, an exporter, a wholesaler — and a workspace with no kind — are still told
        for (const sellerKind of ['manufacturer', 'trading', 'wholesale', null]) {
          expect(renderOrder(view({ ...over, sellerKind }), locale, null), `${locale} ${sellerKind}`).toContain('href="/app/settings/business/selling#terms"');
        }
      }
    }
  });

  it('offers every state, and no others', () => {
    const html = renderOrder(view(), 'en', null);
    for (const s of ORDER_STATES) expect(html, s).toContain(`value="${s}"`);
    expect(html).not.toContain('value="pending_confirmation"');
  });

  it('an order with nothing recorded says so rather than showing an empty list', () => {
    for (const locale of LOCALES) {
      const html = renderOrder(view({ history: [], confirmedAt: null }), locale, null);
      const visible = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
      expect(visible, locale).toContain(t(locale, 'order.history.empty'));
      // Jury fix G3 — the stage is recorded by its own buttons, under "Record a stage".
      expect(visible, locale).toContain(t(locale, 'juryG.order.stage'));
      // Phase 9 (V1-189) — a confirmed order has a story already: its confirmation, not "nothing recorded".
      const confirmed = renderOrder(view({ history: [], confirmedAt: new Date('2026-09-30T06:00:00Z') }), locale, null);
      expect(confirmed, locale).not.toContain(t(locale, 'order.history.empty'));
      expect(confirmed, locale).toContain(t(locale, 'order.history.confirmed'));
    }
  });

  it('it is reachable from the conversation, and registered as routes', async () => {
    const inbox = await readFile(new URL('../../src/api/web/inbox.ts', import.meta.url), 'utf8');
    expect(inbox).toContain('/app/orders/${esc(d.order.id)}');
    const app = await readFile(new URL('../../src/api/web/app.ts', import.meta.url), 'utf8');
    expect(app).toContain("app.get('/app/orders/:id'");
    expect(app).toContain("app.post('/app/orders/:id/update'");
  });

  it('every string exists in all three locales', () => {
    const KEYS: MessageKey[] = [
      'order.state.confirmed', 'order.state.in_production', 'order.state.shipped',
      'order.state.cancelled', 'order.back', 'order.since', 'order.field.buyer',
      'order.field.product', 'order.field.quantity', 'order.field.total',
      'order.field.confirmed', 'order.field.tracking', 'order.update.title',
      'order.update.intro', 'order.update.state', 'order.update.tracking',
      'order.update.tracking.placeholder', 'order.update.note', 'order.update.note.placeholder',
      'order.update.save', 'order.history.title', 'order.history.empty',
      'order.invoice.title', 'order.invoice.intro', 'order.invoice.noTerms', 'order.flash.recorded',
      'order.flash.unknown_state', 'order.flash.failed', 'order.open', 'order.notFound',
    ];
    for (const locale of LOCALES) {
      for (const k of KEYS) {
        const s = t(locale, k, { date: '3 Aug' });
        expect(s.length, `${locale} ${k}`).toBeGreaterThan(1);
        expect(s, `${locale} ${k}`).not.toContain('{');
      }
    }
  });
});
