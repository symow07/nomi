import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import { readFileSync } from 'node:fs';
import { renderEmployee, type EmployeeProfile } from '../../src/api/web/employee.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t, assistantName } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import { withoutIsolates } from './isolates.js';

/**
 * G4 (0102) — sending alone is earned in a workspace that signed itself up:
 * the level page says replies wait for now and offers only stepping down;
 * both grant routes refuse anything above "waits". The turn's half is
 * tests/pipeline/not-earned.test.ts; over Postgres, tests/integration/g4-earned.test.ts.
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const profile = (over: Partial<EmployeeProfile>): EmployeeProfile => ({
  knows: 3, assistantNamed: true, spotChecks: [], hireDate: new Date('2026-10-01T00:00:00Z'), stage: 'probation',
  canDo: [], needConfirm: [], growth: [], promoted: false, conditions: [],
  capabilities: [{ capability: 'greet', mode: 'draft', promotable: false }, { capability: 'qualify', mode: 'draft', promotable: false }],
  ...over,
});

describe('G4 · the level page', () => {
  for (const locale of LOCALES) {
    it(`${locale} · not earned: replies wait for now, and no level above "waits" is offered`, () => {
      const html = withoutIsolates(renderEmployee(profile({ earned: false }), locale, null));
      expect(html).toContain(esc(t(locale, 'autonomy.notEarned.title')));
      expect(html).toContain(esc(withoutIsolates(t(locale, 'autonomy.notEarned.body', { name: assistantName(locale) }))));
      expect(html).not.toMatch(/name="level" value="(talks|sells)"/);
    });
  }
  it('a level chosen before G4 can be taken back from the same page', () => {
    const html = renderEmployee(profile({ earned: false, capabilities: [{ capability: 'greet', mode: 'auto', promotable: false }, { capability: 'qualify', mode: 'auto', promotable: false }] }), 'en', null);
    expect(html).toContain('<input type="hidden" name="level" value="waits" />');
    expect(html).toContain(esc(t('en', 'autonomy.notEarned.stepDown')));
  });
  it('earned (and every workspace the operator made): the levels as before', () => {
    for (const earned of [true, undefined]) {
      const html = renderEmployee(profile(earned === undefined ? {} : { earned }), 'en', null);
      expect(html).toMatch(/name="level" value="sells"/);
      expect(html).not.toContain(esc(t('en', 'autonomy.notEarned.title')));
    }
  });
});

describe('G4 · the rule, where it is decided', () => {
  it('both grant routes ask it, after the native-review gate, and "waits" never', () => {
    const app = webAppSource();
    // R2 — rung-aware since 0106: a level, or a capability, past the earned rung.
    expect(app).toContain("if (verb === 'promote' && need <= 2 && need > await rungFor(s.businessId)) {");
    // Rule 104 — the level's two checks are one function (`levelRefusal`), asked by BOTH routes that set a level
    // (the level alone, and Reply permissions' one Save) before either may choose it.
    expect(app).toContain("level !== 'waits' && !(deps.autonomyReleased ?? autonomyReleased)() ? 'autonomy.flash.notReleased'\n      : rungOfLevel(level) > await rungFor(businessId) ? 'autonomy.flash.notEarned' : null;");
    const asked = [...app.matchAll(/await levelRefusal\(s\.businessId, level\)/g)].map((m) => m.index!);
    const chosen = [...app.matchAll(/await chooseLevel\(s, level\)/g)].map((m) => m.index!);
    expect(asked).toHaveLength(2);
    expect(chosen).toHaveLength(2);
    for (const [i, at] of chosen.entries()) expect(asked[i]!, `route ${i}`).toBeLessThan(at);
    expect(app.match(/chooseAutonomyLevel\(deps\.db/g)).toHaveLength(1);   // and nothing else chooses one
  });
  it('commitTurn asks it before it would send alone, and names it first', () => {
    const turn = src('src/pipeline/turn.ts');
    // D2 (2026-10-11) — the ramp is about her writing; the line that answers a stop is fixed.
    // B4 (jury fix, the owner's choice 2026-12-07) — and so is the line that hands a customer to a person.
    expect(turn).toContain('const fixedLine = stopLine || handoffLine;');
    expect(turn).toContain('const earned = !speaksAlone || fixedLine || (await tenant.autonomy.earnedRung()) >= rungOf(capability);');
    // R3 — and the product's first quote, beside it.
    // LG — and the language's first five, beside it.
    // 0163 — and not withdrawn in this language.
    // S4 (2026-10-22) — strict mode joined the conditions: where a language is strict, only signed sentences.
    // Changed by the approved 5.5 order-facts patch: a reply using a Shopify order never goes alone (`!orderHeld`).
    expect(turn).toContain('const mayDisclose = !speaksAlone || (!orderHeld && earned && vetted && released && proven && withdrawnLanguage === null && strictOk && named && sentence !== null);');
    // Changed by the approved 5.5 order-facts patch: `order_facts` is named before every other reason.
    expect(turn).toContain("...(orderHeld ? { reason: 'order_facts' } : !earned ? { reason: 'not_earned' } :");
  });
  it('the one function answers for the caller only, from the workspace that pays, and no outside a tenant', () => {
    const m = src('migrations/0102_sending_alone_earned.sql');
    expect(m).toContain('join businesses p on p.id = coalesce(me.practice_of, me.id)');
    expect(m).toContain('where me.id = current_business_id()), false);');
  });
});
