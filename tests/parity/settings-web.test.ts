import { describe, it, expect } from 'vitest';
import {
  validateProfile, renderProfile as renderPart, renderHours, type ProfileInput, type BusinessProfile,
} from '../../src/api/web/settings.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { DEFAULT_WEEK } from '../../src/core/owner/week.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { withoutIsolates } from './isolates.js';

/**
 * Jury fix S5 (2026-12-04): the profile is drawn in three parts — the three questions, "Name, kind of business and
 * website", "Address and contact details" — each its own form. These tests read the whole profile: all three parts.
 */
const renderProfile = (p: BusinessProfile, l: Parameters<typeof renderPart>[1], f: null,
  draft: Parameters<typeof renderPart>[3] = {}, errors: Parameters<typeof renderPart>[4] = {}): string =>
  (['main', 'details', 'contact'] as const).map((part) => renderPart(p, l, f, draft, errors, null, null, undefined, undefined, null, part)).join('');

const baseInput: ProfileInput = {
  name: 'Acme', description: '', location: '', workingHours: '',
  contactEmail: '', contactPhone: '', languagesServed: ['en', 'zh'],
};

const full: BusinessProfile = {
  name: 'Yiwu Sunshine Trading', description: 'Household goods exporter', location: 'Yiwu, Zhejiang',
  workingHours: '9:00-18:00 Mon-Sat', contactEmail: 'sales@example.com', contactPhone: '+8613800000000',
  languagesServed: ['en', 'zh'], whatYouSell: { category: 'other' },
};

const bare: BusinessProfile = {
  name: 'New Factory', description: null, location: null, workingHours: null,
  contactEmail: null, contactPhone: null, languagesServed: [],
};

describe('M11.1 · profile validation (pure)', () => {
  it('name required; empty/too-long rejected', () => {
    expect(validateProfile(baseInput).ok).toBe(true);
    expect(validateProfile({ ...baseInput, name: '   ' }).ok).toBe(false);
    expect(validateProfile({ ...baseInput, name: 'x'.repeat(201) }).ok).toBe(false);
  });

  it('email + phone shapes; empty optionals become null', () => {
    expect(validateProfile({ ...baseInput, contactEmail: 'nope' }).ok).toBe(false);
    expect(validateProfile({ ...baseInput, contactEmail: 'a@b.co' }).ok).toBe(true);
    expect(validateProfile({ ...baseInput, contactPhone: 'abc' }).ok).toBe(false);
    const r = validateProfile({ ...baseInput, contactPhone: '+86 138 0000 0000' });
    expect(r.ok && r.value.contactPhone).toBe('+8613800000000');
    const empty = validateProfile(baseInput);
    expect(empty.ok && empty.value.description).toBeNull();
    expect(empty.ok && empty.value.contactPhone).toBeNull();
  });

  it('languages filtered to the supported set; description capped', () => {
    // 0093 — the nine languages served; anything else is dropped.
    const r = validateProfile({ ...baseInput, languagesServed: ['en', 'xx', 'ar', 'fr', 'klingon'] });
    expect(r.ok && r.value.languagesServed).toEqual(['en', 'ar', 'fr']);
    expect(validateProfile({ ...baseInput, description: 'x'.repeat(1001) }).ok).toBe(false);
  });
});

describe('M11.1 · settings renderer (localized)', () => {
  it('en: title, fields, what it sells, save', () => {
    const html = withoutIsolates(renderProfile(full, 'en', null));
    expect(html).toContain('Business profile');
    expect(html).toContain('Business name'); expect(html).toContain('Yiwu Sunshine Trading');
    expect(html).toContain('Languages served'); // S3: hours have one home, not on this page
    // Jury fix S4: "What you sell" is the page's first question; the kind of goods How you sell recorded stays a
    // value with the door to that question (V1-006).
    expect(html).toContain('What you sell'); expect(html).toContain('Something else');
    expect(html).toContain('href="/app/settings/business/selling/product-claims"');
    // Rule 104 — the page's ONE Save sends the whole profile to the page's own address.
    expect(html).toContain('<form method="post" action="/app/settings/business/profile" class="set-form" data-save id="profile-form">');
    // …and working hours and the time zone have their own menu row (jury fix S3): no box pointing there.
    expect(html).not.toContain('href="/app/settings/business/hours"');
  });

  it('Phase F: this page no longer keeps its own answer to “what is missing”', () => {
    // My factory owns that question now, from ONE derivation (loadOnboarding).
    // A blank field on this form already says the same thing where it matters.
    for (const p of [full, bare]) {
      const html = withoutIsolates(renderProfile(p, 'en', null));
      expect(html).not.toContain('Profile checklist');
      expect(html).not.toContain('All set');
      expect(html).not.toContain('○');
      expect(html).not.toContain('%');
    }
  });

  it('what it sells, not answered yet; language checkboxes reflect served set', () => {
    expect(withoutIsolates(renderProfile({ ...bare, whatYouSell: { category: null } }, 'en', null))).toContain('Not answered yet');
    const html = withoutIsolates(renderProfile(full, 'en', null));
    expect(html).toMatch(/name="lang_en"[^>]*checked/);
    expect(html).toMatch(/name="lang_zh"[^>]*checked/);
    expect(html).not.toMatch(/name="lang_ar"[^>]*checked/);   // ar not served here
  });

  it('zh + ar render localized labels', () => {
    expect(withoutIsolates(renderProfile(full, 'zh', null))).toContain('商家资料');
    expect(withoutIsolates(renderProfile(full, 'zh', null))).toContain('商家名称');
    const ar = withoutIsolates(renderProfile(full, 'ar', null));
    expect(ar).toContain('ملف النشاط'); expect(ar).toContain('اسم النشاط التجاري');
  });

  it('escapes owner-entered values; no tables; no tech vocabulary (every locale)', () => {
    const evil = withoutIsolates(renderProfile({ ...full, name: '<script>x</script>' }, 'en', null));
    expect(evil).not.toContain('<script>x'); expect(evil).toContain('&lt;script&gt;');
    for (const l of LOCALES) {
      const html = (withoutIsolates(renderProfile(full, l, null)) + withoutIsolates(renderProfile(bare, l, null))).toLowerCase();
      expect(html).not.toContain('<table');
      for (const w of ['ai', 'llm', 'model', 'api', 'webhook', 'database']) {
        expect(new RegExp(`\\b${w}\\b`).test(html), `${l}:${w}`).toBe(false);
      }
    }
  });
});

/**
 * M20.4 (F-07) — the M21 rehearsal stopped here: a Chinese landline without a
 * leading "+" was rejected, the error said only "check what you entered", and
 * the description, location, hours, e-mail and languages were all discarded.
 */
describe('M20.4 · F-07 · a rejected save loses nothing and says which field', () => {
  const typed = {
    name: '义乌宏发保温杯厂', description: '不锈钢保温杯、饭盒、竹砧板。',
    location: '浙江义乌', workingHours: '周一至周六 9:00-18:00',
    contactEmail: 'sales@hongfa.example', contactPhone: '8657985001234',   // the M21 input
    languagesServed: ['zh', 'en'],
  };

  it('THE M21 REPRODUCTION: that exact phone is rejected, and only the phone', () => {
    const r = validateProfile(typed);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual({ contactPhone: 'phoneShape' });
  });

  it('reports EVERY bad field at once, so one retry is enough', () => {
    const r = validateProfile({ ...typed, name: '', contactEmail: 'not-an-email', contactPhone: 'abc' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual({ name: 'required', contactEmail: 'emailShape', contactPhone: 'phoneShape' });
  });

  it('the re-render carries the owner’s own words back, not the stored row', () => {
    const stored: BusinessProfile = { ...bare, name: 'OLD NAME' };
    const html = withoutIsolates(renderProfile(stored, 'zh', null, typed, { contactPhone: 'phoneShape' }));
    for (const v of ['义乌宏发保温杯厂', '不锈钢保温杯、饭盒、竹砧板。', '浙江义乌',
                     'sales@hongfa.example', '8657985001234'])
      expect(html, v).toContain(v);
    // Rule 104 — working hours are a field of Hours and closures now; jury fix S4: a week, and what was sent comes back.
    const week = { ...DEFAULT_WEEK, sat: { open: true, from: '10:30', to: '14:00' } };
    const back = withoutIsolates(renderHours({ workingHours: 'OLD HOURS', zone: null, closures: [] }, 'zh', null, null, { week, error: 'x' }));
    expect(back).toContain('name="from_sat" value="10:30"');
    expect(back).toMatch(/<input type="checkbox" name="open_sat" value="1" checked /);
    expect(back).not.toContain('OLD HOURS');
    // UI Block 9 (F10): each part now reads first — its summary lists what is STORED (the refused save changed nothing,
    // and says so). The submission still wins in every form: no field of any form carries the stored row.
    const forms = [...html.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((m) => m[0]).join('');
    expect(forms).toContain('义乌宏发保温杯厂');
    expect(forms).not.toContain('OLD NAME');          // the submission wins
  });

  it('marks the field that failed, and only that one', () => {
    const html = withoutIsolates(renderProfile(bare, 'en', null, typed, { contactPhone: 'phoneShape' }));
    expect(html.match(/class="setrow bad"/g) ?? []).toHaveLength(1);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Start with + and the country code');
  });

  it('the phone error states the shape it wants', () => {
    // The positioning rewrite: the shape, without a Yiwu number as the example.
    expect(withoutIsolates(renderProfile(bare, 'en', null, typed, { contactPhone: 'phoneShape' })))
      .toContain('Start with + and the country code.');
    expect(withoutIsolates(renderProfile(bare, 'zh', null, typed, { contactPhone: 'phoneShape' })))
      .toContain('要以+和国家号开头');
    expect(withoutIsolates(renderProfile(bare, 'ar', null, typed, { contactPhone: 'phoneShape' })))
      .toContain(t('ar', 'settings.err.phoneShape'));   // states the shape: + and the country code
  });

  it('checkbox state survives too — the languages she ticked stay ticked', () => {
    const html = withoutIsolates(renderProfile(bare, 'en', null, { ...typed, languagesServed: ['ar'] }, { contactPhone: 'phoneShape' }));
    expect(html).toMatch(/name="lang_ar"[^>]*checked/);
    expect(html).not.toMatch(/name="lang_zh"[^>]*checked/);
  });

  it('a valid phone with + still passes, in every locale’s rendering', () => {
    expect(validateProfile({ ...typed, contactPhone: '+8657985001234' }).ok).toBe(true);
    expect(validateProfile({ ...typed, contactPhone: '' }).ok).toBe(true);   // empty clears
  });
});
