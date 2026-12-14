import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { disagree, clashWith, subjectOf } from '../../src/core/owner/siteClash.js';
import { DEFAULT_LOOK } from '../../src/core/channel/webChatLook.js';
import { websiteSections, WEBSITE_CLASH } from '../../src/api/web/websiteChat.js';
import { renderProposal, pagePrint } from '../../src/api/web/pageFacts.js';
import { goesByMail } from '../../src/pipeline/notify.js';
import { FLASH_CONFIRMATIONS, FLASH_REFUSALS } from '../../src/core/owner/flashTone.js';
import { webAppSource } from '../web-app-source.js';

/**
 * Rule 175 — the business's own site as knowledge (the owner, 2026-12-14, website support block 2): its pages on Your
 * website, a weekly look that reads a changed page again for her ticks, and what she taught wins over the site.
 */
describe('rule 175 · two lines disagree only on the same subject, with no figure in common', () => {
  const cases: readonly (readonly [string, string, boolean])[] = [
    ['Returns are accepted within 14 days.', 'We accept returns for 30 days.', true],
    ['Delivery takes 3 to 5 days.', 'We deliver in 5 days.', false],
    ['Returns within 30 days of delivery.', 'We deliver in 3 days.', false],
    ['Shipping costs $5.', 'Free shipping over $50.', false],
    ['Free shipping on orders over 300 MAD.', 'Free delivery from 500 dh.', true],
    ['Open 9am to 6pm.', 'Our hours are 10:00 to 18:00.', true],
    ['Open 9am to 6pm.', 'Open 9am to 6pm every day.', false],
    ['Livraison en 48h.', 'Livraison sous 2 jours.', false],
    ['Livraison en 48h.', 'Livraison en 24 heures.', true],
    ['التوصيل خلال ٣ أيام', 'التوصيل خلال 5 أيام', true],
    ['退货期为7天', '退货期为14天', true],
    ['We ship worldwide.', 'Delivery in 3 days.', false],
    ['10% off your first order.', 'Payment by card or cash.', false],
    ['Returns cost $1,200.', 'Returns cost $1,500.', true],
    ['Returns cost $1,200.', 'Returns cost $1200.', false],
    ['Livraison offerte dès 1\u202f000 MAD.', 'Livraison offerte dès 1000 MAD.', false],
    ['Shipping costs €4,50.', 'Shipping costs €4.50.', false],
  ];
  for (const [a, b, want] of cases) it(`${a} | ${b}`, () => expect(disagree(a, b)).toBe(want));
  it('names the subject a line names first', () => {
    expect(subjectOf('Returns within 30 days of delivery.')).toBe('returns');
    expect(subjectOf('Our story')).toBe(null);
  });
  it('finds the taught line a read line disagrees with', () => {
    const taught = [{ id: 'a', content: 'Payment by card.' }, { id: 'b', content: 'Returns within 30 days.' }];
    expect(clashWith('Returns within 14 days.', taught)?.id).toBe('b');
    expect(clashWith('Returns within 30 days, unworn.', taught)).toBe(null);
  });
});

describe('rule 175 · Your website shows what the chat knows from the site', () => {
  const look = { ...DEFAULT_LOOK, siteUrl: 'https://myshop.com', siteHosts: ['myshop.com', 'www.myshop.com'] };
  const at = new Date('2026-12-14T10:00:00Z');
  const base = { look, business: 'Atlas Studio', logo: null };
  const knows = {
    pages: [
      { id: '11111111-1111-4111-8111-111111111111', source: 'https://myshop.com/pages/shipping', decided: true, written: 4, at, rereadWaiting: null },
      { id: '22222222-2222-4222-8222-222222222222', source: 'https://myshop.com/policies/refund-policy', decided: true, written: 3, at, rereadWaiting: '33333333-3333-4333-8333-333333333333' },
      { id: '44444444-4444-4444-8444-444444444444', source: 'https://myshop.com/pages/faq', decided: false, written: null, at, rereadWaiting: null },
    ],
    lookedAt: at,
    clashes: [{ site: { id: '55555555-5555-4555-8555-555555555555', label: 'l', content: 'Returns within 14 days.', source: 'https://myshop.com/policies/refund-policy' },
      taught: { id: '66666666-6666-4666-8666-666666666666', label: 'l', content: 'Returns within 30 days.' } }],
  };
  it('lists each page with its state, opening its reading (the changed one opens the new reading)', () => {
    const html = websiteSections('en', { ...base, site: knows }, 'https://app.example/chat/K', () => '', true);
    expect(html).toContain('id="site"');
    expect(html).toContain('/pages/shipping');
    expect(html).toContain('4 lines learned');
    expect(html).toContain('href="/app/assistant/knowledge/readings/33333333-3333-4333-8333-333333333333"');
    expect(html).toContain('Changed: waiting for your ticks');
    expect(html).toContain('Waiting for your ticks');
    expect(html).toContain('href="/app/assistant/knowledge/site?address=https%3A%2F%2Fmyshop.com"');
    expect(html).toContain('Looked at on');
  });
  it('shows a disagreement with both lines; only the owner chooses', () => {
    const owner = websiteSections('en', { ...base, site: knows }, 'https://app.example/chat/K', () => '', true);
    expect(owner).toContain('Returns within 14 days.');
    expect(owner).toContain('Returns within 30 days.');
    expect(owner).toContain(`action="${WEBSITE_CLASH}"`);
    expect(owner).toContain('value="taught"');
    expect(owner).toContain('value="site"');
    const team = websiteSections('en', { ...base, site: knows }, 'https://app.example/chat/K', () => '', false);
    expect(team).toContain('Returns within 14 days.');
    expect(team).not.toContain(WEBSITE_CLASH);
  });
  it('without a site address: says to add one; where pages cannot be read here: no section', () => {
    const none = websiteSections('en', { ...base, look: DEFAULT_LOOK, site: { pages: [], lookedAt: null, clashes: [] } }, 'https://app.example/chat/K', () => '', true);
    expect(none).toContain('Add your site’s address');
    expect(none).not.toContain('knowledge/site?address');
    expect(websiteSections('en', base, 'https://app.example/chat/K', () => '', true)).not.toContain('id="site"');
  });
});

describe('rule 175 · approving never writes a line that disagrees with what she taught', () => {
  it('the review page shows the held line beside the taught one, with no tick box', () => {
    const p = { id: '77777777-7777-4777-8777-777777777777', source: 'https://myshop.com/pages/returns', createdAt: new Date(), decidedAt: null, written: null, replacedBy: null, rereadOf: null,
      lines: [{ key: 'f1', fact: 'Returns within 14 days.', quote: 'Returns within 14 days.' }, { key: 'f2', fact: 'Exchanges are free.', quote: 'Exchanges are free.' }] };
    const html = renderProposal(p, 'en', null, false, '', new Map([['f1', 'Returns within 30 days.']]));
    expect(html).not.toContain('name="line:f1"');
    expect(html).toContain('name="line:f2"');
    expect(html).toContain('Change what you taught first to keep it: “Returns within 30 days.”');
  });
  it('confirm and the turn hold it back in code', () => {
    const facts = readFileSync('src/api/web/pageFacts.ts', 'utf8');
    expect(facts).toMatch(/clashWith\(String\(l\.fact\), taught\) === null/);
    const repos = readFileSync('src/db/repos.ts', 'utf8');
    expect(repos).toMatch(/!fromSite\.has\(r\.id\) \|\| clashWith\(r\.content, taught\) === null/);
  });
  it('the choice is the owner\'s, and archives (never deletes)', () => {
    expect(webAppSource()).toMatch(/app\.post\(WEBSITE_CLASH, async \(req, reply\) => \{\n\s+const s = await ownerOnly\(/);
    const db = readFileSync('src/db/siteReading.ts', 'utf8');
    expect(db).not.toMatch(/delete from/i);
    expect(db).toContain("status = 'archived'");
  });
});

describe('rule 175 · the weekly look', () => {
  it('a page is known again by 16 hex of its text\'s SHA-256', () => {
    expect(pagePrint('Delivery in 3 days.')).toMatch(/^[0-9a-f]{16}$/);
    expect(pagePrint('a')).not.toBe(pagePrint('b'));
  });
  it('is scheduled daily, picks workspaces a week after their last look, and reads a changed page for her ticks', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toMatch(/boss\.schedule\(QUEUES\.siteReread, '50 4 \* \* \*'/);
    const sql = readFileSync('migrations/0280_site_reading.sql', 'utf8');
    expect(sql).toContain("interval '7 days'");
    expect(sql).toMatch(/practice_of is null and b\.is_active/);
    const job = readFileSync('src/pipeline/siteReread.ts', 'utf8');
    expect(job).toContain('rereadPageFacts(');
    expect(job).not.toContain('confirmPageFacts');
  });
  it('the owner hears of it once, by mail, opening Your website', () => {
    expect(goesByMail('site_changed')).toBe(true);
    expect(readFileSync('src/pipeline/notify.ts', 'utf8')).toContain("job.kind === 'site_changed' ? '/app/settings/channels/chat#site'");
  });
  it('every flash is classified', () => {
    for (const k of ['site.flash.allHeld', 'site.flash.gone']) expect(FLASH_REFUSALS.has(k)).toBe(true);
    for (const k of ['site.flash.someHeld', 'site.flash.kept']) expect(FLASH_CONFIRMATIONS.has(k)).toBe(true);
  });
});
