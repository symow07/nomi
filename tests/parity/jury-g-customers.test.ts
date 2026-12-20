import { countrySelect } from '../../src/api/web/customerAdd.js';
import { brandSvg } from '../../src/api/web/brandLogos.js';
import { countryVariants } from '../../src/core/owner/business.js';
// Jury fix G4 — the customer list's filters read only closed values; the file never hands a spreadsheet a formula.
import { describe, expect, it } from 'vitest';
import { customerFilters, NO_FILTERS, type CustomerSelection } from '../../src/db/customers.js';
import type { CustomerProfile } from '../../src/db/customerProfile.js';
import { csvCell, readCustomerDetails } from '../../src/db/customerEdits.js';
import { renderRecord } from '../../src/api/web/customerRecord.js';
import { renderCustomerAdd, renderCustomerFields } from '../../src/api/web/customerAdd.js';
import { segmentQuery } from '../../src/db/customerFields.js';
import { guessColumns, readContactMapping, readContacts, readCountry, readInstagram, readLabels } from '../../src/core/onboard/contactImport.js';

describe('jury fix G4 — customers', () => {
  it('a filter value outside its closed set is dropped, and the order defaults to last contact', () => {
    expect(customerFilters({})).toEqual(NO_FILTERS);
    expect(customerFilters({ country: 'fr', channel: 'whatsapp', sort: 'new', seen: '30' })).toMatchObject({ country: 'FR', channel: 'whatsapp', sort: 'new', seen: '30' });
    expect(customerFilters({ country: "FR' or 1=1", channel: '<b>', sort: 'sideways', seen: '9999' })).toEqual(NO_FILTERS);
  });
  it('a cell that starts like a formula is written as text; commas and quotes are quoted', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('+33 6 12')).toBe("'+33 6 12");
    expect(csvCell('Smith, "Jo"')).toBe('"Smith, ""Jo"""');
    expect(csvCell('Camille')).toBe('Camille');
  });
  it('a customer needs a phone or an e-mail; a phone needs its country code', () => {
    const blank = { name: '', phone: '', email: '', country: '', language: '', notes: '' };
    expect(readCustomerDetails({ ...blank, name: 'Amara' }, true)).toEqual({ ok: false, error: 'contact' });
    expect(readCustomerDetails({ ...blank, email: 'amara@example.com' }, true).ok).toBe(true);
    expect(readCustomerDetails({ ...blank, email: 'nope' }, true)).toEqual({ ok: false, error: 'email' });
    expect(readCustomerDetails({ ...blank, name: 'Amara' }, false).ok).toBe(true);
  });
  it('the add form keeps what was typed and says what is wrong under its field', () => {
    const html = renderCustomerAdd('en', { name: 'Amara', phone: '', email: 'nope', country: 'NG', language: '', notes: '' }, 'email');
    expect(html).toContain('value="Amara"');
    expect(html).toMatch(/name="email"[^>]*value="nope"[^]*?role="alert"/);
    expect(html).toContain('<option value="NG" selected>');
  });
  it('the record\'s customer data leaves out what is not known, and only the owner is offered the edit', () => {
    const d = { name: 'Amara', phone: '+2348012345678', email: '', country: 'NG', language: 'en', notes: '' };
    const now = new Date('2026-12-11T10:00:00Z');
    const selection: CustomerSelection = { card: { clientId: 'c1', name: 'Amara', photo: null, channels: [], lastWrote: null, bought: [], askedAbout: [],
      value: { clientId: 'c1', spent: null, orders: 0, lastOrderAt: null, regular: false, quietSince: null, omittedCurrencyOrders: 0, unknownAmountOrders: 0 },
      waiting: false, conversationId: null }, conversationId: null, conversations: { rows: [], total: 0, from: 0, to: 0, next: null, prev: null } };
    const profile: CustomerProfile = { since: now, email: null, phone: null, handles: [], holder: null, people: [], rate: { asked: 0, answered: 0 }, conversations: [], story: [], involved: { nomi: false, people: [] } };
    const draw = (locale: 'en' | 'ar', mayEdit: boolean) => renderRecord({ selection, profile, details: d, own: [{ fieldId: 'f', name: 'Size', value: 'M' }],
      labels: [], labelsHtml: '', personHtml: '', privacyHtml: '', mayEdit }, locale, now);
    expect(draw('en', true)).toContain('href="/app/customers/c1/details"');
    expect(draw('en', false)).not.toContain('/details');
    expect(draw('en', true)).not.toContain('E-mail');
    expect(draw('en', true)).toContain('Size');
    expect(draw('ar', true)).toContain('dir="ltr"');
  });

  it('a saved list keeps only the list\'s own keys, never a cursor', () => {
    expect(segmentQuery({ channel: 'whatsapp', after: 'x', evil: '1', country: 'FR' })).toBe('channel=whatsapp&country=FR');
    expect(segmentQuery({})).toBe('');
  });
  it('the fields page takes each field off with a question first', () => {
    const html = renderCustomerFields('en', [{ id: 'f1', name: 'Skin type' }]);
    expect(html).toContain('action="/app/customers/fields/f1/remove"');
    expect(html).toMatch(/onclick="return confirm\(this\.dataset\.confirm\)" data-confirm=/);
  });
});

describe('jury fix G5 — the import reads any column', () => {
  const FILE = [
    ['Name', 'Email', 'Instagram', 'Country', 'Tags', 'Skin type', 'Phone'],
    ['Amara', 'Amara@Example.com', '@amara.glow', 'Nigeria', 'VIP; wholesale', 'Oily', ''],
    ['Bo', '', 'https://instagram.com/bo_b/', 'fr', '', 'Dry', '+33612345678'],
    ['Cy', '', '', '', '', 'Normal', ''],
    ['Di', 'not-an-address', '', '', '', '', ''],
    ['Amara again', 'amara@example.com', '', '', '', '', ''],
  ];
  it('pre-chooses e-mail, Instagram, country and labels, and keeps every other named column as a field', () => {
    const g = guessColumns(FILE);
    expect(g.mapping).toMatchObject({ name: 0, email: 1, instagram: 2, country: 3, labels: 4, phone: 6, keep: [5] });
  });
  it('a customer needs a phone, an e-mail or an Instagram handle; the rest is read or the row says why', () => {
    const rows = readContacts(FILE, true, guessColumns(FILE).mapping);
    expect(rows[0]!.verdict).toEqual({ kind: 'candidate', contact: { name: 'Amara', phone: null, language: null, notes: null, email: 'amara@example.com',
      country: 'NG', labels: ['VIP', 'wholesale'], fields: [{ name: 'Instagram', value: '@amara.glow' }, { name: 'Skin type', value: 'Oily' }] } });
    expect(rows[1]!.verdict).toMatchObject({ kind: 'candidate', contact: { phone: '33612345678', country: 'FR', fields: [{ name: 'Instagram', value: '@bo_b' }, { name: 'Skin type', value: 'Dry' }] } });
    expect(rows[2]!.verdict).toEqual({ kind: 'refused', reason: 'no_phone' });
    expect(rows[3]!.verdict).toEqual({ kind: 'refused', reason: 'bad_email' });
    expect(rows[4]!.verdict).toEqual({ kind: 'duplicate_in_file', firstRow: 2 });
  });
  it('a mapping needs one way to reach a customer, and keeps only columns not already chosen', () => {
    expect(readContactMapping({ email: '1', keep: ['1', '2', '9'] as unknown as string }, 4)).toMatchObject({ ok: true, mapping: { email: 1, keep: [2] } });
    expect(readContactMapping({ name: '0' }, 4)).toEqual({ ok: false, reason: 'no_phone_column' });
  });
  it('reads countries, handles and labels as people write them', () => {
    expect(readCountry('United Kingdom')).toBe('GB'); expect(readCountry('uk')).toBe('GB'); expect(readCountry('Maroc')).toBe('MA');
    expect(readCountry('Atlantis')).toBeUndefined(); expect(readCountry('')).toBeNull();
    expect(readInstagram('@Glow.Shop')).toBe('glow.shop'); expect(readInstagram('not a handle!')).toBeUndefined();
    expect(readLabels('VIP, vip; Wholesale | ')).toEqual(['VIP', 'Wholesale']);
  });
});

describe('customer audit regressions', () => {
  it('uses current codes for names and preserves ambiguous historic values for review', () => {
    const options = countrySelect('en', 'DD');
    expect(options.match(/>Germany<\/option>/g)).toHaveLength(1);
    expect(options).toContain('value="DE" selected');
    expect(countrySelect('en', 'SU')).toContain('value="SU" selected');
    expect(countryVariants('DE')).toContain('DD');
    for (const [name, code] of Object.entries({ Germany: 'DE', Deutschland: 'DE', Serbia: 'RS', Vietnam: 'VN', DD: 'DE' })) {
      expect(readCountry(name)).toBe(code);
    }
  });

  it('gives repeated Instagram logos independent paint references', () => {
    const icons = [brandSvg('icon', 'instagram'), brandSvg('icon', 'instagram')];
    const ids = icons.map((svg) => svg.match(/linearGradient id="([^"]+)"/)?.[1]);
    expect(new Set(ids).size).toBe(2);
    icons.forEach((svg, i) => expect(svg).toContain(`url(#${ids[i]})`));
  });
});
