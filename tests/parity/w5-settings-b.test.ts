import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import { sellingTermsSections, renderHours, renderCurrency, renderSampleRequests, incotermOptions, type TermsView, type SamplesView, type RateView } from '../../src/api/web/settings.js';
import { saveActs } from '../../src/api/web/settingsPage.js';
import type { Kept } from '../../src/api/web/rows.js';
// Rule 104 (the settings overhaul) — the terms and the sample policy are sections of How you sell; the rate is a
// section of Currency; the time zone is a field of Hours and closures. Each is drawn here as the page that holds it.
const renderTerms = (v: TermsView, l: Locale, _f: null, _viewer?: undefined, kept: Kept | null = null): string => sellingTermsSections(v, { policy: null, waiting: [] }, l, undefined, kept);
const renderSamples = (v: SamplesView, l: Locale, _f: null, at: Date): string => `${sellingTermsSections({ terms: null }, v, l)}${renderSampleRequests(v, l, null, at)}`;
const renderRate = (v: RateView, l: Locale, _f: null): string => renderCurrency(v, null, l, null);
const zonePage = (l: Locale, zone = 'Asia/Shanghai', country: string | null = null): string => renderHours({ workingHours: null, zone: { zone, country }, closures: [] }, l, null);
import { validateTradeTerms } from '../../src/core/commerce/terms.js';
import { parseAnswer, linesFor, type SellingState } from '../../src/core/owner/howYouSell.js';
import { renderQuestion, type QuestionView } from '../../src/api/web/howYouSell.js';
import { CATALOGUE_QUESTIONS } from '../../src/core/owner/howYouSell.js';
import { profileOf } from '../../src/core/owner/sellingStyle.js';
import { guardClaims } from '../../src/core/safety/claims.js';

/**
 * THE WARMTH RUN, phase 9 — the fix wave for Who works here, the business
 * profile, the rate, samples and terms, and the outreach area (contacts,
 * finding customers, first e-mails): the merged list's findings
 * (docs/history/UI-AUDIT.md §9), each held here.
 */

const read = (rel: string): string => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const NOW = new Date('2026-10-03T10:00:00Z');

// ── V1-537 · payment terms without a delivery term ─────────────────────────
const terms = (l: Locale, stated: { incoterm: string | null } | null = null) =>
  renderTerms({ terms: stated ? { paymentTerms: 'Cash when you collect', incoterm: stated.incoterm, statedAt: NOW } : null }, l, null);
const selectOf = (html: string): string => html.slice(html.indexOf('<select id="tm-incoterm"'), html.indexOf('</select>', html.indexOf('<select id="tm-incoterm"')));

describe('V1-537 · how customers pay can be saved without a delivery term', () => {
  it('the delivery term is not required, and its first choice is none at all, in every locale', () => {
    for (const l of LOCALES) {
      const sel = selectOf(terms(l));
      expect(sel, l).not.toContain(' required');
      expect(sel, l).not.toContain('disabled');
      expect(sel.indexOf(`<option value="" selected>${esc(t(l, 'terms.incoterm.none'))}</option>`), l).toBeGreaterThan(0);
      // The hint says when none is needed.
      expect(terms(l), l).toContain(esc(t(l, 'terms.incoterm.hint', { name: 'Lily' }).slice(0, 30)));
    }
  });
  it('payment terms stated alone say so, and that no proforma follows; no code is chosen for the owner', () => {
    for (const l of LOCALES) {
      const html = terms(l, { incoterm: null });
      expect(html, l).toContain('<p class="stated-now"><bdi>Cash when you collect</bdi></p>');
      expect(html, l).toContain(`<p class="muted">${esc(t(l, 'terms.stated.noIncoterm'))}</p>`);
      expect(selectOf(html), l).toContain('<option value="" selected>');
      expect(selectOf(html), l).not.toMatch(/<option value="[A-Z]+" selected>/);
    }
  });
  it('with a term stated, that term is chosen, as before', () => {
    expect(selectOf(terms('en', { incoterm: 'FOB' }))).toContain('<option value="FOB" selected>');
    expect(selectOf(terms('en', { incoterm: 'FOB' }))).toContain('<option value="">No delivery term</option>');
  });
  it('a form sent back keeps the owner\'s choice of none', () => {
    const kept = { values: { payment: '', incoterm: '' }, field: 'payment', text: 'x' };
    const html = renderTerms({ terms: { paymentTerms: 'T/T', incoterm: 'CIF', statedAt: NOW } }, 'en', null, undefined, kept);
    expect(selectOf(html)).toContain('<option value="" selected>');
    expect(selectOf(html)).not.toContain('<option value="CIF" selected>');
  });
  it('the validator: empty is null, a code is checked, payment is still required', () => {
    expect(validateTradeTerms({ payment: 'T/T', incoterm: '', now: NOW })).toEqual({ ok: true, value: { paymentTerms: 'T/T', incoterm: null, statedAt: NOW } });
    expect(validateTradeTerms({ payment: '', incoterm: '', now: NOW })).toEqual({ ok: false, error: 'payment_missing' });
    expect(validateTradeTerms({ payment: 'T/T', incoterm: 'XYZ', now: NOW })).toEqual({ ok: false, error: 'incoterm_invalid' });
  });
  it('nothing a customer is sent changes: no delivery term allows none to be said, and no proforma is made without one', () => {
    // The two writers allow an Incoterm claim only when one was chosen.
    for (const [file, guard] of [['src/api/web/settings.ts', 'if (v.value.incoterm !== null) {'], ['src/db/howYouSell.ts', 'if (l.incoterm !== null) {']] as const) {
      const src = read(file);
      const at = src.indexOf(guard);
      expect(at, file).toBeGreaterThan(0);
      expect(src.indexOf("'incoterm', ${", at) - at, file).toBeLessThan(400);
    }
    // With no Incoterm allowed, a reply that names one is refused — default-deny, as with no terms.
    expect(guardClaims({ reply: 'We ship FOB Ningbo.', policy: [] }).ok).toBe(false);
    // The proforma still needs a delivery term (proformaText), so none is made.
    expect(read('src/api/web/orders.ts')).toContain('if (!unitPrice || !total || !v.paymentTerms || !v.incoterm) return null;');
  });
  it('the column may be null (0125), and the app requires it', async () => {
    const sql = read('migrations/0125_trade_terms_optional_incoterm.sql').split('\n').filter((x) => !x.trimStart().startsWith('--')).join('\n');
    expect(sql).toContain('alter table trade_terms alter column incoterm drop not null;');
    expect(sql).toContain("values (125, 'trade_terms_optional_incoterm')");
    const { REQUIRED_SCHEMA_VERSION } = await import('../../src/db/schemaVersion.js');
    expect(REQUIRED_SCHEMA_VERSION).toBeGreaterThanOrEqual(125);
  });

  // How you sell's payment question for a maker writes the same terms.
  const STATE: SellingState = { quantityFirst: false, products: [], allowed: new Set(), terms: null, workingHours: null, closures: [], words: new Set(), told: {} };
  const MAKER = { profile: profileOf('manufacturer'), pricesToOwner: false };
  const view = (over: Partial<QuestionView> = {}): QuestionView => ({
    facts: { kind: 'manufacturer', profile: profileOf('manufacturer'), pricesToOwner: false, zone: 'UTC' } as QuestionView['facts'],
    order: CATALOGUE_QUESTIONS, progress: {}, q: 'payment', state: STATE, ...over,
  });
  it('How you sell: none first, and an answer with none read as null', () => {
    for (const l of LOCALES) {
      expect(renderQuestion(view(), l, null), l).toContain(incotermOptions(l, null));
    }
    const r = parseAnswer('payment', { payment: 'Cash when you collect', incoterm: '' }, MAKER);
    expect(r).toEqual({ ok: true, answer: { q: 'payment', told: '', terms: { payment: 'Cash when you collect', incoterm: null } } });
    if (!r.ok) return;
    expect(linesFor(r.answer, STATE)).toEqual([{ key: 'terms', kind: 'terms', payment: 'Cash when you collect', incoterm: null }]);
  });
});

// ── Business profile ───────────────────────────────────────────────────────
import { renderProfile, type BusinessProfile, type ProfilePart } from '../../src/api/web/settings.js';
import { zoneKept, zoneCity } from '../../src/core/owner/zones.js';

const bare: BusinessProfile = { name: 'Shop', description: null, location: null, workingHours: null, contactEmail: null, contactPhone: null, languagesServed: [] };
const profile = (l: Locale, p: BusinessProfile = bare, zone = 'Asia/Shanghai', country: string | null = null, part: ProfilePart = 'main') =>
  renderProfile(p, l, null, {}, {}, { zone, country }, { currency: 'USD', fixed: true }, OWNER_VIEW, {}, null, part);
const zoneOptions = (html: string) => {
  const at = html.indexOf('<select id="pf-zone"');
  return [...html.slice(at, html.indexOf('</select>', at)).matchAll(/<option value="([^"]+)"([^>]*)>([^<]*)<\/option>/g)]
    .map((m) => ({ z: m[1]!, selected: m[2]!.includes('selected'), label: m[3]! }));
};

describe('w4-settings-b-outreach-06, -08 · either contact detail is enough, and each field says so', () => {
  it('with neither, the e-mail says "this or the phone" and the phone "this or the e-mail" — never both "needed"', () => {
    for (const l of LOCALES) {
      // Jury fix S5: the contact details are their own part of the profile.
      const html = profile(l, bare, 'Asia/Shanghai', null, 'contact');
      const row = (id: string) => html.slice(html.lastIndexOf('<div class="setrow', html.indexOf(`for="${id}"`)), html.indexOf('</div></div>', html.indexOf(`id="${id}"`)));
      // Rule 104 — said as the template's small mark beside the field's name.
      expect(row('pf-contact_email'), l).toContain(`<span class="set-need">${esc(t(l, 'ws.profile.orPhone'))}</span>`);
      expect(row('pf-contact_phone'), l).toContain(`<span class="set-need">${esc(t(l, 'ws.profile.orEmail'))}</span>`);
      expect(row('pf-contact_email'), l).not.toContain(`<span class="set-need">${esc(t(l, 'set.needed'))}</span>`);
      expect(row('pf-contact_email'), l).not.toContain(esc(t(l, 'settings.profile.need')) + '<');
    }
  });
  it('one of them given, neither is marked', () => {
    for (const l of LOCALES) expect(profile(l, { ...bare, contactPhone: '+971500000000' }, 'Asia/Shanghai', null, 'contact'), l).not.toContain(esc(t(l, 'ws.profile.orPhone')));
  });
  it('English writes "e-mail" one way on the page', () => {
    expect(t('en', 'settings.field.contactEmail')).toBe('Contact e-mail');
    expect(profile('en').replace(/<[^>]*>/g, ' ')).not.toMatch(/\b[Ee]mail\b/);   // the words, not the field's name
  });
});

describe('V1-006 (part: categories), V1-525, w4-settings-b-outreach-07 · what the business sells, in the owner\'s words, with a door that leads there', () => {
  it('How you sell\'s answer, named in the owner\'s language, and the door to that very question', () => {
    for (const l of LOCALES) {
      const html = profile(l, { ...bare, whatYouSell: { category: 'cosmetics' } });
      expect(html, l).toContain(esc(t(l, 'hs.q.product_claims')));
      expect(html, l).toContain(`<span class="fr-value">${esc(t(l, 'hs.category.cosmetics'))}</span>`);
      expect(html, l).toContain(`href="/app/assistant/selling/product-claims"`);
      expect(html, l).not.toContain('href="/app/products"');
    }
  });
  it('not answered yet says so; a business How you sell does not ask draws no row; no raw code anywhere', () => {
    expect(profile('zh', { ...bare, whatYouSell: { category: null } })).toContain(esc(t('zh', 'setup.state.notAnswered')));
    expect(profile('en', bare)).not.toContain(esc(t('en', 'hs.q.product_claims')));
    // The catalogue no longer carries the old line that sent the owner to a product page.
    expect(read('src/core/owner/i18n/messages.ts')).not.toContain("'settings.categories.from'");
    expect(read('src/api/web/settings.ts')).not.toContain('select distinct category from products');
  });
});

describe('V1-522, w4-settings-b-outreach-09, -10 · the zone list in the owner\'s language, each zone by the time it keeps now', () => {
  it('no English city in Chinese or Arabic, and no country named twice, in the whole list', () => {
    for (const l of LOCALES) {
      const opts = zoneOptions(zonePage(l));
      expect(opts.length, l).toBeGreaterThan(250);
      if (l === 'zh' || l === 'ar') expect(opts.filter((o) => /[A-Za-z]{2,}/.test(o.label)).map((o) => o.label), l).toEqual([]);
      expect(opts.filter((o) => /\([^)]*, [^)]*\)|（[^）]*，[^）]*）/.test(o.label)).map((o) => o.label), l).toEqual([]);
      const labels = opts.map((o) => o.label);
      expect(labels.filter((x, i) => labels.indexOf(x) !== i), `${l}: two choices read the same`).toEqual([]);
    }
  });
  it('zones of a country that keep the same clock all year are one choice; the workspace\'s own zone stays chosen', () => {
    const ar = zoneOptions(zonePage('en', 'America/Argentina/Buenos_Aires', 'AR'));
    expect(ar.map((o) => o.z)).toEqual(['America/Argentina/Buenos_Aires']);
    const knox = zoneOptions(zonePage('en', 'America/Indiana/Knox', 'US'));
    expect(knox.find((o) => o.selected)?.z).toBe('America/Indiana/Knox');
    expect(knox.map((o) => o.z)).not.toContain('America/Chicago');   // the same clock: Knox stands for it here
    expect(zoneOptions(zonePage('en', 'America/New_York', 'US')).map((o) => o.z)).toContain('America/Chicago');
    expect(zoneOptions(zonePage('zh')).map((o) => o.z)).not.toContain('America/Argentina/Cordoba');
  });
  it('Lord Howe and Galápagos are named by the time they keep today, not by Sydney\'s and Ecuador\'s in 1970', () => {
    expect(zoneKept('en', 'Australia/Lord_Howe')).toBe('Lord Howe Time');
    expect(zoneKept('en', 'Pacific/Galapagos')).toBe('Galapagos Time');
    expect(zoneKept('zh', 'Australia/Lord_Howe')).not.toBe(zoneKept('zh', 'Australia/Sydney'));
  });
  it('French never falls back to "heure : …"; a city reads in the owner\'s language where this build names it', () => {
    expect(zoneOptions(zonePage('fr')).filter((o) => o.label.includes('heure :')).map((o) => o.label)).toEqual([]);
    expect(zoneCity('zh', 'America/Argentina/Cordoba')).toBe('科尔多瓦');
    expect(zoneCity('ar', 'America/Argentina/Cordoba')).toBe('كوردوبا');
    expect(zoneCity('zh', 'Europe/Madrid')).toBeNull();   // Spain's own: the country says it
  });
});

// ── Contacts, first e-mails, finding customers ─────────────────────────────
import { renderContacts, renderSuppressConfirm, type ContactsView } from '../../src/api/web/contacts.js';
import type { ContactRow } from '../../src/db/contacts.js';
import { renderSequenceList } from '../../src/api/web/sequences.js';
import { shell } from '../../src/api/web/layout.js';
import { linkedCss } from './linked-css.js';

const css = linkedCss(shell({ title: 'T', active: 'home', locale: 'en', path: '/app', bodyHtml: '<h1 class="page">X</h1>' }));
const AT = new Date('2026-08-01T02:00:00Z');
const CLIENT = '11111111-2222-4333-8444-555555555555';
const wrote: ContactRow = { id: null, channel: 'whatsapp', identity: '212600000105', displayName: 'Fatima Zahra', company: null,
  source: 'inbound', firstSeen: AT, archivedAt: null, consent: { evidence: 'inbound_message', obtainedAt: AT, recordedBy: 'buyer' }, suppression: null, clientId: CLIENT };
const met: ContactRow = { id: 'k1', channel: 'email', identity: 'mei@gulf.example', displayName: 'Mei', company: 'Gulf Trading',
  source: 'manual', firstSeen: AT, archivedAt: null, consent: null, suppression: null, clientId: null };
const view = (contacts: readonly ContactRow[], over: Partial<ContactsView> = {}): ContactsView =>
  ({ contacts, outreach: new Map(), satisfied: new Set(), ...over });

describe('w4-settings-b-outreach-13 · Follow-ups leads back to its Customers directory', () => {
  it('All customers before the heading, in every locale', () => {
    for (const l of LOCALES) {
      const html = renderContacts(view([wrote]), l, null);
      const back = `<a class="back" href="/app/customers">${BACK}${esc(t(l, 'customers.back'))}</a>`;
      expect(html, l).toContain(back);
      expect(html.indexOf(back), l).toBeLessThan(html.indexOf('<h1 class="page">'));
    }
  });
});

describe('w4-settings-b-outreach-14 · every contact has a face; a customer\'s opens their card', () => {
  it('someone who wrote: the face links to their card, with their photo when one is kept', () => {
    const html = renderContacts(view([wrote], { photos: new Map([[CLIENT, 'v7']]) }), 'en', null);
    expect(html).toContain(`<a class="face-link ct-face" href="/app/customers/${CLIENT}" data-card aria-label="${esc(t('en', 'buyers.row.card', { who: 'Fatima Zahra' }))}">`);
    expect(html).toContain(`/app/faces/${CLIENT}?v=v7`);
  });
  it('someone added by hand who never wrote: their initial, and no card to open', () => {
    const html = renderContacts(view([met]), 'en', null);
    expect(html).toMatch(/<span class="face face-m t\d+ ct-face" aria-hidden="true"><span class="face-i">M<\/span><\/span>/);
    expect(html).not.toContain('data-card');
  });
  it('the face is the row\'s first column; the name, the facts and the acts share the second', () => {
    expect(css).toMatch(/\.ct \{ display:grid; grid-template-columns:auto minmax\(0, 1fr\);/);
    expect(read('src/db/contacts.ts')).toContain('min(c.id::text) as client_id');
  });
});

describe('w4-settings-b-outreach-15, -16, -18 · the fold apart from the search; the row\'s act a button; the way back rounded', () => {
  it('the search keeps its distance from the fold above it', () => {
    expect(css).toContain('.act-fold + .search { margin-top:var(--space-12); }');
  });
  it('"Never write to them again" is outlined like the row\'s other buttons, never ghost words', () => {
    for (const l of LOCALES) {
      const html = renderContacts(view([wrote]), l, null);
      // Rule 168 (2026-12-11): a button in the row's "More" menu, beside the archive, never ghost words.
      expect(html, l).toContain(`<button type="submit">${esc(t(l, 'contacts.suppress.button'))}</button>`);
      expect(html, l).not.toContain('btn ghost');
      // Audit batch 5 — folded under "More" on each row: it cannot be undone, and was the page's loudest thing.
      const fold = html.slice(html.indexOf('<details class="ct-more fu-more">'));
      expect(fold.slice(0, fold.indexOf('</details>')), l).toContain(esc(t(l, 'contacts.suppress.button')));
    }
  });
  it('the focused way back on the never-again page has a control\'s padding and corner', () => {
    expect(renderSuppressConfirm({ channel: 'whatsapp', identity: '212600000105', displayName: 'Fatima Zahra' }, 'ar')).toContain('<a class="back" href="/app/customers/outreach" autofocus>');
    expect(css).toContain('.confirm > .back { padding:0 var(--space-12); border-radius:var(--radius-control); }');
  });
});

describe('V1-548, V1-552, w4-settings-b-outreach-17 · one name for the page; "e-mail"; Arabic genders nobody', () => {
  it('the Inbox\'s door says the page\'s name: its separate wording is gone', () => {
    expect(read('src/core/owner/i18n/messages.ts')).not.toContain("'contacts.door'");
    // The navigation block (2026-11-25): the door is Customers' sidebar item, under the page's own name.
    expect(read('src/api/web/sections.ts')).toContain("{ label: 'customers.followups', href: '/app/customers/outreach'");
  });
  it('the add form writes e-mail the product\'s way', () => {
    expect(t('en', 'contacts.add.identity')).toBe('Phone number or e-mail address');
  });
  it('the outreach lines agree with "جهات الاتصال", never with a man who wrote', () => {
    for (const k of ['contacts.intro', 'contacts.empty', 'seq.needs', 'seq.noneReady'] as const) {
      const v = t('ar', k);
      expect(v, k).not.toMatch(/راسلك|أُضيف |يبقى|يعود|مراسلته أولًا في|تصله(?!ا)|يراسلك/);
    }
    expect(t('ar', 'contacts.intro')).toContain('جهات الاتصال');
  });
});

describe('w4-settings-b-outreach-12, -19, -20 · wide empties; the credit said once; one door to Contacts', () => {
  it('the empty list of first e-mails is as wide as the cards on the page', () => {
    expect(renderSequenceList([], 'en', null, { ready: 2 })).toContain(`<div class="empty whole">${esc(t('en', 'seq.empty'))}</div>`);
    expect(css).toContain('.empty.whole { max-width:100%; }');
  });
  it('before a key, the panel says what the search is; the key\'s line alone says what a credit is', () => {
    for (const l of LOCALES) {
      expect(t(l, 'prospects.preview'), l).not.toMatch(/credit|额度|رصيد|crédito|crédit/i);
      expect(t(l, 'prospects.key.none'), l).toMatch(/credit|额度|رصيد|crédito|crédit/i);
    }
  });
  it('Follow-ups with nobody ready: one door to Contacts, the way back', () => {
    for (const l of LOCALES) expect(renderSequenceList([], l, null, { ready: 0 }).match(/href="\/app\/customers\/outreach"/g)?.length, l).toBe(1);
  });
});

// ── Who works here ─────────────────────────────────────────────────────────
import { renderPeople, type TeamMember } from '../../src/api/web/people.js';
import type { Assistant } from '../../src/core/owner/assistants.js';
import { renderNameIdentity } from '../../src/api/web/assistants.js';
import { OWNER_VIEW } from '../../src/core/conversation/people.js';

const you: TeamMember = { id: 'p-you', name: 'Hongfa Trading', isOwner: true, addedAt: NOW, signsInWithEmail: false, lastSeenAt: NOW };
const chen: TeamMember = { id: 'p-chen', name: '陈莉', isOwner: false, addedAt: NOW, signsInWithEmail: false, lastSeenAt: null };
const noor: Assistant = { id: '00000000-0000-4000-8000-000000000002', name: 'Noor', role: 'support', note: null, channels: ['instagram'], isDefault: false, voice: { tone: 'warm', length: 'normal', emoji: 'never' } };
const people = (l: Locale) => renderPeople({ people: [you, chen], justIssued: null, assistants: [noor], business: 'Hongfa Trading' }, l, null, NOW);

describe('w4-settings-b-outreach-01 to -05 · Who works here', () => {
  it('-01 · "Online now" is a line of its own, never led by a dot', () => {
    for (const l of LOCALES) {
      const html = people(l);
      expect(html, l).toContain(`<span class="caption"><span class="pill stop">${esc(t(l, 'people.online'))}</span></span>`);
      expect(html, l).not.toMatch(/·\s*<span class="pill/);
    }
  });
  it('-02 · the owner\'s own name form sits in the owner\'s row, before the next person', () => {
    for (const l of LOCALES) {
      const html = people(l);
      // Rule 104 — the owner's own name is a field of the page's ONE Save, in a section of its own, asked of the
      // owner only (never of the next person).
      const field = html.indexOf('<input id="pp-name-p-you" name="name_p-you" maxlength="60" />');
      expect(field, l).toBeGreaterThan(html.indexOf('<form method="post" action="/app/settings/team" class="set-form" data-save id="team-save">'));
      expect(html, l).toContain(esc(t(l, 'people.name.askYou')));
      expect(html, l).not.toContain('name="name_p-chen"');
    }
  });
  it('-03, -04 · the lists are as wide as the forms; a row\'s form takes the whole row; its act stretches on a phone', () => {
    // Rule 104 — who answers customers is a table on Settings › Assistant › Name and identity: as wide as its section,
    // each row's acts in the row's own last cell (never squeezed in the name's column), and nothing folded.
    const lily: Assistant = { ...noor, id: '00000000-0000-4000-8000-000000000001', name: 'Lily', role: 'sales', channels: [], isDefault: true };
    const html = renderNameIdentity({ pending: 'Lily' }, [lily, noor], 'en', null, OWNER_VIEW);
    expect(people('en')).not.toContain('/assistants/');
    expect(html).toContain('<table class="team-table as-team">');
    expect(html).toMatch(/<td class="as-act"><a class="deeper"[^>]*>[\s\S]*?<\/a><form method="post" action="\/app\/settings\/people\/assistants\/[^"]+\/archive" class="set-act">/);
    expect(html).not.toContain('act-fold');
    expect(css).toContain('.team-table{width:100%;');
    expect(css).toContain('@media(max-width:600px){.team-table .as-act{text-align:start;white-space:normal;}');
    expect(css).toContain('.set-save .btn{flex:1 1 auto;}');   // the page's Save stretches on a phone
  });
  it('-05 · Arabic does not say "entering with an entry code"', () => {
    expect(t('ar', 'people.via.code')).toBe('الدخول برمز خاص');
  });
});

// ── The rate, samples, terms: the currency in a sentence, and where a form's act goes ──
import { currencyInLine } from '../../src/core/owner/currencies.js';
import { BACK } from '../../src/api/web/icons.js';

describe('w4-settings-b-outreach-11 · the currency said as a sentence says it', () => {
  it('"in US dollars (USD)", «en dólares estadounidenses (USD)», «en dollars des États-Unis (USD)»; Arabic says it as a label', () => {
    expect(currencyInLine('en', 'USD')).toBe('US dollars (USD)');
    expect(currencyInLine('es', 'USD')).toBe('dólares estadounidenses (USD)');
    expect(currencyInLine('fr', 'USD')).toBe('dollars des États-Unis (USD)');
    const rate = renderRate({ current: null, previous: [], pair: null, currency: 'USD' }, 'en', null);
    expect(rate).toContain('Your prices are in US dollars (USD), and');
    expect(renderSamples({ policy: null, waiting: [], currency: 'USD' }, 'en', null, NOW)).toContain('In US dollars (USD). 0 means free.');
    expect(t('ar', 'samples.price.desc', { currency: 'دولار أمريكي (USD)' })).toBe('العملة: دولار أمريكي (USD). صفر يعني مجانًا.');
    expect(t('ar', 'rate.none', { from: 'x' })).not.toContain('بعملة x');
  });
});

describe('NEW (prev.) primary act in different places · a one-card form ends with its act inside the card', () => {
  // Rule 104 — pin moved, not loosened: a settings page has ONE act that saves, its Save, at the END of its one form,
  // with Cancel beside it; no page draws the older save bar; and it is the page's only filled button.
  it('How you sell\'s terms and samples, the rate, and the profile: one Save at the end of the page\'s one form', () => {
    const pages = [
      renderSamples({ policy: null, waiting: [], currency: 'USD' }, 'en', null, NOW),
      terms('en'),
      renderRate({ current: null, previous: [], pair: { from: 'USD', to: 'CNY' }, currency: 'USD' }, 'en', null),
      profile('en'),
    ];
    for (const html of pages) {
      expect(html).not.toContain('class="savebar"');
      expect(html.match(/data-save/g)?.length).toBe(1);
      expect(html).toContain(`${saveActs('en')}</form>`);
      expect(html.match(/<button class="btn send" type="submit">/g)?.length).toBe(1);
    }
  });
});
