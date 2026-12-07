import { describe, it, expect } from 'vitest';
import { replyWhen, handoffReply } from '../../src/core/conversation/handoffWhen.js';
import { HANDOFF_REPLIES } from '../../src/core/conversation/templates.js';
import { parseWeek } from '../../src/core/owner/week.js';
import { addressesInGender } from '../../src/core/safety/address.js';
import { FIXED_LANGUAGES } from '../../src/core/conversation/gateLanguage.js';

/**
 * B4 (jury fix, AGENT-19, AGENT-M9) — no dead ends: a customer handed to a person is told roughly when, from the
 * owner's hours, zone and holidays. The turn's side (the line goes alone, the owner's choice of 2026-12-07) is in the
 * golden set: `handoff-at-night-says-when-we-open`, `handoff-in-hours-says-until-when`.
 */
const WEEK = parseWeek('Mon 09:00–18:00, Tue 09:00–18:00, Wed 09:00–18:00, Thu 09:00–18:00, Fri 09:00–17:00, Sat closed, Sun closed');
const ZONE = 'Europe/Madrid';   // 2026-12: UTC+1
const at = (iso: string) => new Date(iso);

describe('B4 · when a person is there', () => {
  it('open now: until today\'s closing time', () => {
    expect(replyWhen({ week: WEEK, zone: ZONE, now: at('2026-12-08T10:00:00Z') })).toEqual({ kind: 'open', until: '18:00' });
  });
  it('before opening: today, at opening time', () => {
    expect(replyWhen({ week: WEEK, zone: ZONE, now: at('2026-12-08T06:00:00Z') })).toEqual({ kind: 'closed', day: 'today', at: '09:00' });
  });
  it('after hours: tomorrow', () => {
    expect(replyWhen({ week: WEEK, zone: ZONE, now: at('2026-12-08T20:00:00Z') })).toEqual({ kind: 'closed', day: 'tomorrow', at: '09:00' });
  });
  it('Friday night: Monday, by its name (in the workspace\'s zone, not UTC)', () => {
    // 2026-12-11 is a Friday; 17:30 in Madrid is past Friday's 17:00.
    expect(replyWhen({ week: WEEK, zone: ZONE, now: at('2026-12-11T16:30:00Z') })).toEqual({ kind: 'closed', day: 'mon', at: '09:00' });
  });
  it('a holiday is skipped', () => {
    const closures = [{ label: 'Inmaculada', from: at('2026-12-08T00:00:00Z'), to: at('2026-12-08T00:00:00Z') }];
    expect(replyWhen({ week: WEEK, zone: ZONE, now: at('2026-12-07T20:00:00Z'), closures })).toEqual({ kind: 'closed', day: 'wed', at: '09:00' });
  });
  it('no week written, or a week with no day open: nothing to say, and the sentence is the one it always was', () => {
    expect(replyWhen({ week: null, zone: ZONE, now: at('2026-12-08T10:00:00Z') })).toBeNull();
    const shut = parseWeek('Mon closed, Tue closed, Wed closed, Thu closed, Fri closed, Sat closed, Sun closed');
    expect(replyWhen({ week: shut, zone: ZONE, now: at('2026-12-08T10:00:00Z') })).toBeNull();
    for (const l of FIXED_LANGUAGES) expect(handoffReply(l, null)).toBe(HANDOFF_REPLIES[l]);
  });
});

describe('B4 · the sentence, in each language', () => {
  const open = { kind: 'open', until: '18:00' } as const;
  const monday = { kind: 'closed', day: 'mon', at: '09:00' } as const;
  const tomorrow = { kind: 'closed', day: 'tomorrow', at: '09:00' } as const;
  it('names the time, and the day in the language\'s own words', () => {
    expect(handoffReply('en', open)).toContain('until 18:00');
    expect(handoffReply('en', monday)).toContain('when we open, Monday at 09:00');
    expect(handoffReply('es', monday)).toContain('el lunes a las 09:00');
    expect(handoffReply('fr', tomorrow)).toContain('demain à 09:00');
    expect(handoffReply('zh', tomorrow)).toContain('明天09:00');
    expect(handoffReply('ar', monday)).toContain('يوم الاثنين الساعة 09:00');
    expect(handoffReply('pt', monday)).toContain('segunda-feira às 09:00');
  });
  it('addresses nobody as a man or a woman (rule 6), and never says it is a person (rule 4)', () => {
    for (const l of FIXED_LANGUAGES) for (const w of [open, monday, tomorrow]) {
      const s = handoffReply(l, w);
      expect(addressesInGender(s), `${l}: ${s}`).toBeNull();
      expect(s).not.toMatch(/obrigad[oa]/i);
    }
  });
});
