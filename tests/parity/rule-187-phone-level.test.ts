/**
 * Rule 187 (the owner, 2026-12-14): on a phone everything sits level. Each pin below is a place found ragged or off
 * its edge by walking every app page at 360, 390 and 430 wide.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PHONE_CSS } from '../../src/api/web/phoneStyle.js';

const layout = readFileSync('src/api/web/layout.ts', 'utf8');
const phone = PHONE_CSS.slice(PHONE_CSS.indexOf('@media (max-width:720px)'));

describe('rule 187 · on a phone everything sits level', () => {
  it('the sheet comes just before the no-cut sheet, after every area sheet', () => {
    expect(layout).toMatch(/const SPLIT_SHEET = sheet\('split', [^;]*\+ PHONE_CSS \+ FIT_CSS\);/);
  });

  it('a row of choices is one sliding line, not ragged rows: the Inbox channel filter, periods, tabs, team chips', () => {
    for (const row of ['.il-filter .si-fils', 'nav.ba-actions', 'nav.ak-tabs', '.tabs', 'fieldset.ts-chips']) expect(PHONE_CSS).toContain(row);
    expect(phone).toContain('flex-wrap:nowrap; overflow-x:auto;');
    expect(phone).toContain('[dir="rtl"]');
  });

  it('the filters that rule 170 keeps two to a row are left alone', () => {
    expect(phone).not.toMatch(/\.fbar(?![-\w])|ca-filters/);
    expect(phone).not.toMatch(/fbar[-\w]*[^{]*\{[^}]*grid-template/);
  });

  it('one edge: the area header sits on the page edge', () => {
    expect(phone).toContain('.owner-shell .content > nav.area-nav { padding-inline:var(--space-24); }');
  });

  it('labels over values, same widths, level rows', () => {
    expect(phone).toContain('a.srow.sr-menu.sr-two:has(> .sr-value) > .sr-value { grid-column:1; grid-row:2;');
    expect(phone).toContain('.owner-shell main span.prod-h { flex-direction:column;');
    expect(phone).toContain('.owner-shell main div.ord-acts > .pill:first-child { margin-inline-end:calc(100% - 1px); }');
    expect(phone).toContain('.owner-shell main ul.al-counts { flex-direction:column; align-items:stretch; }');
    expect(phone).toContain('form.pform:has(> label.pq + button.btn) > button.btn { align-self:flex-end;');
    expect(phone).toContain('.owner-shell main table.bk-sources tr.tm > td:empty { display:none; }');
  });

  it('only design tokens give colour', () => {
    expect(PHONE_CSS).not.toMatch(/:\s*#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
