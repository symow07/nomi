import { describe, it, expect } from 'vitest';
import { DEFAULT_WEEK, parseWeek, weekText, weekFromForm, dayName } from '../../src/core/owner/week.js';

/** Jury fix S4 (2026-12-04): working hours as a week, kept as the one line the assistant reads. */
describe('S4 · the week, day by day', () => {
  it('a week is written as one line and read back the same', () => {
    const w = { ...DEFAULT_WEEK, sat: { open: true, from: '10:00', to: '14:00' } };
    const text = weekText(w);
    expect(text).toBe('Mon 09:00–18:00, Tue 09:00–18:00, Wed 09:00–18:00, Thu 09:00–18:00, Fri 09:00–18:00, Sat 10:00–14:00, Sun closed');
    expect(parseWeek(text)).toEqual({ ...w, sun: { open: false, from: '09:00', to: '18:00' } });
  });
  it('a line typed before the week is not read as one', () => {
    for (const old of ['Mon–Fri 9–18', '', null, 'Mon 09:00–18:00']) expect(parseWeek(old)).toBeNull();
  });
  it('a day ticked open needs both times; an unticked day needs none', () => {
    const b: Record<string, string> = { open_mon: '1', from_mon: '09:00', to_mon: '17:30' };
    const r = weekFromForm(b);
    expect(r.ok && r.week.mon).toEqual({ open: true, from: '09:00', to: '17:30' });
    expect(r.ok && r.week.tue.open).toBe(false);
    expect(weekFromForm({ open_wed: '1', from_wed: '09:00', to_wed: '' })).toEqual({ ok: false, day: 'wed' });
  });
  it('the days are named in the owner\'s language', () => {
    expect(dayName('en', 'mon')).toBe('Monday');
    expect(dayName('fr', 'sun', 'short')).toMatch(/^dim/);
    expect(dayName('zh', 'mon')).toBe('星期一');
  });
});
