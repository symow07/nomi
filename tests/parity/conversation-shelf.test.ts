import { describe, it, expect } from 'vitest';
import { snoozeUntil, snoozeForOf } from '../../src/db/conversationShelf.js';

/** 0245 — when a snooze ends, on the workspace's own clock. */
describe('a snooze ends at a time the workspace would call nine o\'clock', () => {
  const wall = (d: Date, zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
  it('three hours is three hours', () => {
    const now = new Date('2026-12-01T02:23:00Z');
    expect(snoozeUntil('hours', now, 'Asia/Shanghai').getTime() - now.getTime()).toBe(3 * 3_600_000);
  });
  it('tomorrow at nine, where the workspace is', () => {
    // Tuesday 10:23 in Shanghai.
    expect(wall(snoozeUntil('tomorrow', new Date('2026-12-01T02:23:00Z'), 'Asia/Shanghai'), 'Asia/Shanghai')).toBe('Wed 09:00');
    // Still Monday evening in New York at that instant.
    expect(wall(snoozeUntil('tomorrow', new Date('2026-12-01T02:23:00Z'), 'America/New_York'), 'America/New_York')).toBe('Tue 09:00');
  });
  it('Monday at nine: the next one, a week on when today is Monday', () => {
    expect(wall(snoozeUntil('week', new Date('2026-12-03T12:00:00Z'), 'Europe/London'), 'Europe/London')).toBe('Mon 09:00');
    const monday = new Date('2026-11-30T12:00:00Z');
    const until = snoozeUntil('week', monday, 'Europe/London');
    expect(wall(until, 'Europe/London')).toBe('Mon 09:00');
    expect(Math.round((until.getTime() - monday.getTime()) / 86_400_000)).toBe(7);
  });
  it('nine o\'clock holds across a clock change', () => {
    // Saturday before the United States' clocks go forward (2027-03-14), and before they go back (2026-11-01).
    expect(wall(snoozeUntil('tomorrow', new Date('2027-03-13T20:00:00Z'), 'America/New_York'), 'America/New_York')).toBe('Sun 09:00');
    expect(wall(snoozeUntil('week', new Date('2027-03-12T20:00:00Z'), 'America/New_York'), 'America/New_York')).toBe('Mon 09:00');
    expect(wall(snoozeUntil('tomorrow', new Date('2026-10-31T20:00:00Z'), 'America/New_York'), 'America/New_York')).toBe('Sun 09:00');
  });
  it('only the three lengths are a length', () => {
    expect(['hours', 'tomorrow', 'week', 'forever', '', undefined].map(snoozeForOf)).toEqual(['hours', 'tomorrow', 'week', null, null, null]);
  });
});
