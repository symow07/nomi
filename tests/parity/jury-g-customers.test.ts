// Jury fix G4 — the customer list's filters read only closed values; the file never hands a spreadsheet a formula.
import { describe, expect, it } from 'vitest';
import { customerFilters, NO_FILTERS } from '../../src/db/customers.js';
import { csvCell, readCustomerDetails } from '../../src/db/customerEdits.js';
import { renderCustomerAdd, renderAbout } from '../../src/api/web/customerAdd.js';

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
  it('"About them" leaves out what is not known, and only the owner is offered the edit', () => {
    const d = { name: 'Amara', phone: '+2348012345678', email: '', country: 'NG', language: 'en', notes: '' };
    expect(renderAbout('en', 'c1', d, true)).toContain('href="/app/customers/c1/details"');
    expect(renderAbout('en', 'c1', d, false)).not.toContain('/details');
    expect(renderAbout('en', 'c1', d, true)).not.toContain('E-mail');
    expect(renderAbout('ar', 'c1', d, true)).toContain('dir="ltr"');
  });
});
