/**
 * JURY FIXES, THREAD E, PR 2 (2026-12-07) — the areas' maps, rule 139.
 *
 *   E2 / E12 · the assistant's own pages live under /app/assistant; an address of before says where it went.
 *   E8 · one Apps and connections page; payment links only where they run live (E11).
 *   E10 · the credit notes and the workbook have pages of their own.
 *   E13 · Labels, "Possible same person", sample requests and the reply checks fold into their parent page.
 *   E15 · one sending status: one source (`aloneNow` through `sendingStateOf`), one wording (`sending.*`), one mark.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREAS } from '../../src/api/web/sections.js';
import { assistantMoved } from '../../src/api/web/settingsNavigation.js';
import { APPS, renderAppsPage } from '../../src/api/web/appsPage.js';
import { renderWorkbookPage } from '../../src/api/web/books.js';
import { foldDoors } from '../../src/api/web/folds.js';
import { sendingStateOf, sendingMark, sendingMarkHere, SENDING_HREF, SENDING_PAGES } from '../../src/api/web/sendingStatus.js';
import { aloneNow } from '../../src/core/conversation/aloneNow.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { OWNER_VIEW } from '../../src/core/conversation/people.js';

const OWNER: RequestScope = { name: 'Lily', several: false, outreach: true, setup: null, books: true, viewerRole: 'owner', ads: true, business: 'Atlas Studio' };
const asOwner = <T>(scope: Partial<RequestScope>, f: () => T): T => withWorkspace({ ...OWNER, ...scope }, f);
const hrefs = (area: keyof typeof AREAS) => AREAS[area].flatMap((g) => g.items.map((i) => i.href));

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
});
const SRC = files('src').map((p) => ({ p, s: readFileSync(p, 'utf8') }));

describe('E2 / E12 · the assistant\'s pages under /app/assistant', () => {
  it('every address of before says where it went, keeping what follows', () => {
    const old = '/app/settings/' + 'assistant';
    expect(assistantMoved(`${old}/name`)).toBe('/app/assistant/name');
    expect(assistantMoved(`${old}/promises?x=1#a`)).toBe('/app/assistant/promises?x=1#a');
    expect(assistantMoved(`${old}`)).toBe('/app/assistant/permissions');
    expect(assistantMoved(`${old}/autonomy`)).toBe('/app/assistant/permissions/autonomy');
    expect(assistantMoved('/app/settings/' + 'business/selling')).toBe('/app/assistant/selling');
    expect(assistantMoved('/app/settings/business/hours')).toBeNull();
  });
  // Rule 158: the assistant's pages are Settings' rows now, every one still under /app/assistant.
  it('the assistant\'s groups in Settings list only its own addresses', () => {
    for (const g of AREAS.settings.filter((x) => ['assistant', 'teach', 'try'].includes(x.id ?? ''))) for (const i of g.items) expect(i.href, i.href).toMatch(/^\/app\/assistant(?:[/#?]|$)/);
  });
});

describe('E8 / E11 · Apps and connections', () => {
  it('payment links are listed only where they run live, on the page and in Products', () => {
    const pay = APPS.find((a) => a.href === '/app/payments/stripe')!;
    expect(asOwner({ paymentLinks: false }, () => pay.show())).toBe(false);
    expect(asOwner({ paymentLinks: true }, () => pay.show())).toBe(true);
    expect(asOwner({ paymentLinks: false }, () => renderAppsPage('en'))).not.toContain('/app/payments/stripe');
    expect(asOwner({ paymentLinks: true }, () => renderAppsPage('en'))).toContain('href="/app/payments/stripe"');
    const item = AREAS.products.flatMap((g) => g.items).find((i) => i.href === '/app/payments/stripe')!;
    expect(asOwner({ paymentLinks: false }, () => item.show?.())).toBe(false);
  });
  it('a team member sees none of the owner\'s connections', () => {
    expect(asOwner({ viewerRole: 'team', paymentLinks: true }, () => renderAppsPage('en'))).toContain(t('en', 'apps.none'));
  });
});

describe('E10 · pages of their own', () => {
  it('Books lists the credit notes and the workbook', () => {
    expect(hrefs('books')).toEqual(expect.arrayContaining(['/app/books/credit-notes', '/app/books/workbook']));
  });
  it('the workbook page keeps what it said under Connections', () => {
    const html = asOwner({}, () => renderWorkbookPage('en', OWNER_VIEW));
    expect(html).toContain(t('en', 'books.workbook.asDrafts'));
    expect(html).toContain(t('en', 'books.workbook.history'));
  });
});

describe('E13 · near-empty pages fold into their parent', () => {
  it('Labels, Possible same person, sample requests and the reply checks are not sidebar entries; their pages light the parent', () => {
    expect(hrefs('customers')).not.toEqual(expect.arrayContaining(['/app/customers/labels']));
    for (const h of ['/app/customers/labels', '/app/customers/same-person', '/app/customers/samples']) expect(hrefs('customers')).not.toContain(h);
    // Rule 158: the assistant has no area; the reply checks are counted on Today and are no Inbox or Settings entry.
    for (const area of ['home', 'inbox', 'settings'] as const) expect(hrefs(area)).not.toContain('/app/assistant/review');
    const also = (area: keyof typeof AREAS, href: string) => AREAS[area].flatMap((g) => g.items).find((i) => i.href === href)?.also ?? [];
    expect(also('customers', '/app/customers')).toEqual(expect.arrayContaining(['/app/customers/labels', '/app/customers/same-person']));
    expect(also('customers', '/app/customers/orders')).toContain('/app/customers/samples');
  });
  it('a door is drawn with its count when its page holds something; an empty one only when it is where to start', () => {
    const html = asOwner({}, () => foldDoors('en', [
      { href: '/app/customers/labels', label: 'customers.labels', count: 0, keep: true },
      { href: '/app/customers/same-person', label: 'samePerson.nav', count: 0 },
      { href: '/app/customers/samples', label: 'settingsArea.sampleRequests', count: 3 },
    ]));
    expect(html).toContain('href="/app/customers/labels"');
    expect(html).not.toContain('same-person');
    expect(html).toMatch(/href="\/app\/customers\/samples"><span>[^<]+<\/span><span class="pill muted">3<\/span><span class="go"/);
    expect(asOwner({}, () => foldDoors('en', [{ href: '/x', label: 'samePerson.nav', count: 0 }]))).toBe('');
  });
});

describe('E15 · one sending status', () => {
  const now = (f: Partial<Parameters<typeof aloneNow>[0]>) => aloneNow({ capabilities: [], released: true, ...f });
  it('one source: three states read from aloneNow', () => {
    expect(sendingStateOf(now({ stopped: true, capabilities: [{ capability: 'greeting', mode: 'auto' }] }))).toBe('stopped');
    expect(sendingStateOf(now({ silenced: true }))).toBe('stopped');
    expect(sendingStateOf(now({ capabilities: [{ capability: 'greeting', mode: 'auto' }] }))).toBe('alone');
    // Set to go alone but held (no native read): it waits, as the send gate makes it.
    expect(sendingStateOf(now({ released: false, capabilities: [{ capability: 'greeting', mode: 'auto' }] }))).toBe('waits');
    expect(sendingStateOf(now({ capabilities: [{ capability: 'greeting', mode: 'draft' }] }))).toBe('waits');
  });
  it('one mark: the approved pill, its one word in every language, a link to where it changes', () => {
    for (const l of LOCALES) for (const s of ['alone', 'waits', 'stopped'] as const) {
      const html = asOwner({}, () => sendingMark(s, l));
      expect(html).toContain(`href="${SENDING_HREF[s]}"`);
      expect(html).toMatch(/<span class="pill (ok|owner|bad)">/);
      expect(html).toContain(t(l, `sending.${s}`).replace(/&/g, '&amp;'));
    }
    expect(SENDING_HREF.stopped).toBe('/app/assistant/go-live#stop');
    expect(SENDING_HREF.waits).toBe('/app/assistant/permissions');
    expect(asOwner({}, () => sendingMarkHere('en'))).toBe('');
    expect(asOwner({ sending: 'waits' }, () => sendingMarkHere('en'))).toContain('data-sending="waits"');
  });
  it('one wording: the words live in one module, and only the status module says them', () => {
    const users = SRC.filter(({ s }) => /['`]sending\.(?:alone|waits|stopped|label|\$\{)/.test(s)).map(({ p }) => p.replace(/\\/g, '/'));
    expect(users.sort()).toEqual(['src/api/web/sendingStatus.ts', 'src/core/owner/i18n/juryNavigation.ts']);
  });
  // Rule 158: the Assistant overview, which also drew it, is gone; Reply permissions says it in words ("Right now").
  it('shown on the Inbox and a conversation, not on Today', () => {
    const src = (p: string) => readFileSync(p, 'utf8');
    for (const p of ['src/api/web/splitInbox.ts', 'src/api/web/inbox.ts']) expect(src(p), p).toContain('sendingMarkHere(locale)');
    // Rule 166, round 5 (the owner, 2026-12-11: "remove that replies wait for you. Delete it from there"): not on Today;
    // Today's amber notice says when nothing goes out.
    expect(src('src/api/web/splitToday.ts')).not.toContain('sendingMarkHere(');
    for (const u of ['/app', '/app?x=1', '/app/inbox', '/app/inbox?filter=pending', '/app/inbox/0b6a2f1e-1111-4111-8111-111111111111',
      '/app/customers/0b6a2f1e-1111-4111-8111-111111111111?conversation=x']) expect(SENDING_PAGES.test(u), u).toBe(true);
    for (const u of ['/app/customers', '/app/settings', '/app/inboxes', '/app/customers/orders']) expect(SENDING_PAGES.test(u), u).toBe(false);
  });
});
