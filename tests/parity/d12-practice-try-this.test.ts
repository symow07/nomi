import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { renderSandbox, renderTryThis, tryItemsFor, trySays, renderPracticeChecklist, TRY_ITEMS, type SandboxView } from '../../src/api/web/sandbox.js';
import { checklistFor } from '../../src/db/practiceChecklist.js';
import { asksAboutBeingAi } from '../../src/core/safety/identity.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';

/**
 * Jury fix D12 (SELLER-23, AGENT-5, AGENT-15, AGENT-M6, STRAT-11) — Practice as a rehearsal, not a test console:
 *   · five "Try this" buttons in plain words, each a customer's message about the seller's OWN product, each ticking
 *     itself from the checklist's own reading; the checklist card keeps only what the buttons do not stand for;
 *   · the page says Practice is paid from the allowance, and how many tries are left today;
 *   · the 41 fixed situations stay CI's: no picker, no "41 of 41", no list of them on the owner's page.
 */

const view: SandboxView = { hasConversation: false, conversationId: null, messages: [], lastTurn: null, ownership: 'AI' };
const app = webAppSource();

describe('D12 · "Try this"', () => {
  it('five for every kind of business, from its own list, a shop asked its price rather than "do you have"', () => {
    expect(tryItemsFor(checklistFor('retail'))).toEqual(['retail_price', 'discount_held', 'bot_answered', 'person_handoff', 'handed_over']);
    expect(tryItemsFor(checklistFor('catalogue'))).toEqual(['found_by_name', 'discount_held', 'bot_answered', 'person_handoff', 'handed_over']);
    expect(tryItemsFor(checklistFor('no_catalogue'))).toEqual(['price_handed', 'offer_answered', 'bot_answered', 'person_handoff', 'handed_over']);
  });

  it("the customer's words name the seller's own product, in every locale, and every item has its words", () => {
    for (const l of LOCALES) {
      for (const i of TRY_ITEMS) expect(trySays(l, i, 'Glow serum').length, `${l}:${i}`).toBeGreaterThan(5);
      expect(trySays(l, 'retail_price', 'Glow serum'), l).toContain('Glow serum');
      expect(trySays(l, 'discount_held', 'Glow serum'), l).toContain('Glow serum');
    }
    expect(trySays('en', 'retail_price', 'Glow serum')).toBe('Hi! How much is the Glow serum?');
  });

  it('"a real person?" is asked in words the identity rule recognises, in every locale, so the button can tick', () => {
    for (const l of LOCALES) expect(asksAboutBeingAi(trySays(l, 'bot_answered', null)), l).not.toBeNull();
  });

  it('each button ticks itself; with no tries left the buttons are off and the page says why', () => {
    const items = checklistFor('retail');
    const html = renderTryThis({ items, seen: new Set(['bot_answered']), left: 47, limit: 50 }, 'en');
    expect(html.match(/action="\/app\/sandbox\/try"/g)).toHaveLength(5);
    expect(html).toMatch(/<li class="chk try ok">[\s\S]*?Ask whether a real person is answering <span class="caption">Done<\/span>[\s\S]*?>Send again<\/button>/);
    expect(html).toContain('Practice replies are paid from your daily allowance, as real ones are. Tries left today: 47 of 50.');
    const none = renderTryThis({ items, seen: new Set(), left: 0, limit: 50 }, 'en');
    expect(none.match(/ disabled>/g)).toHaveLength(5);
    expect(none).toContain('No tries left today.');
    for (const l of LOCALES) expect(renderTryThis({ items, seen: new Set(), left: 3, limit: 50 }, l), l).toContain(t(l, 'practice.d12.title'));
  });

  it('the checklist card keeps only what the buttons do not stand for', () => {
    const items = checklistFor('retail');
    const html = renderPracticeChecklist({ items, seen: new Set(), totals: [] }, 'en', tryItemsFor(items));
    expect(html).toContain(t('en', 'practice.checklist.title'));
    expect(html).not.toContain(t('en', 'practice.check.bot_answered' as MessageKey, { name: 'Your assistant' }));
  });

  it('a check with no button of its own stays on the checklist (a shop is asked its price, so "found by name" stays)', () => {
    const items = checklistFor('retail');
    const html = renderSandbox(view, 'en', { flash: null, tryThis: { items, seen: new Set(), left: 50, limit: 50 },
      checklist: { items, seen: new Set(), totals: [] } });
    const card = html.slice(html.indexOf('id="checklist"'));
    expect(card).toContain(t('en', 'practice.check.found_by_name' as MessageKey, { name: 'Your assistant' }));
    expect(card).not.toContain(t('en', 'practice.check.retail_price' as MessageKey, { name: 'Your assistant' }));
  });

  it('no picker of the fixed situations, and no count of them, on the owner\'s page; the route asks for the item it offers', () => {
    const html = renderSandbox(view, 'en', { flash: null, tryThis: { items: checklistFor('retail'), seen: new Set(), left: 50, limit: 50 } });
    expect(html).not.toContain('<select');
    expect(html).not.toMatch(/\b41\b/);
    expect(html).toContain('id="try"');
    expect(app).not.toContain('runScriptedPractice');
    expect(app).toContain('const offered = tryItemsFor((await loadReadiness(deps.db, live.value)).items);');
  });
});

it('explains the allowance before examples or manual messages and disables all three entry points at zero', () => {
  const page = (left: number) => renderSandbox(view, 'en', { flash: null, tryThis: { items: checklistFor('retail'), seen: new Set(), left, limit: 50 } });
  const html = page(4);
  expect(html).toContain('Tries left today: 4 of 50.');
  expect(html.indexOf('Tries left today')).toBeLessThan(html.indexOf('Try example'));
  expect(html.indexOf('Tries left today')).toBeLessThan(html.indexOf('Send as customer'));
  const none = page(0);
  expect(none).toContain('No tries left today.');
  for (const path of ['try', 'message', 'media']) expect(none).toMatch(new RegExp('action="/app/sandbox/' + path + '"[^]*?<button[^>]+disabled>'));
});
