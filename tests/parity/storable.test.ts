import { describe, it, expect } from 'vitest';
import { storable } from '../../src/db/storable.js';
import { decoded, parseCookies } from '../../src/api/web/session.js';
import { awayDay } from '../../src/api/web/people.js';
import { dayStart, addDays } from '../../src/core/owner/i18n/format.js';
import { siteLinks } from '../../src/api/web/knowledgeIntake.js';

/** What the database refuses never reaches it (src/db/storable.ts), and what is badly escaped never throws. */
describe('a parameter Postgres can hold', () => {
  it('ordinary values are returned as they are', () => {
    for (const v of ['hello', '', 'أهلا', '你好 🙂', '{"a":"🙂"}', '{"a":"\\\\ud83d"}', 'C:\\\\u0000', 12, null, undefined, true]) expect(storable(v)).toBe(v);
    const at = new Date(0); expect(storable(at)).toBe(at);
    const b = Buffer.from([0, 1]); expect(storable(b)).toBe(b);
  });
  it('a NUL is taken out: of text, of an array, of JSON', () => {
    expect(storable('a\u0000b')).toBe('ab');
    expect(storable(['a\u0000', 'b'])).toEqual(['a', 'b']);
    expect(JSON.parse(storable(JSON.stringify({ t: 'a\u0000b' })) as string)).toEqual({ t: 'ab' });
  });
  it('half an emoji in JSON becomes the replacement mark; a whole one stays', () => {
    const cut = 'sizes 🙂'.slice(0, -1);
    expect(JSON.parse(storable(JSON.stringify({ said: cut })) as string)).toEqual({ said: 'sizes \ufffd' });
    expect(JSON.parse(storable(JSON.stringify({ said: `${cut} and 🙂`, low: '\ude42x' })) as string)).toEqual({ said: 'sizes \ufffd and 🙂', low: '\ufffdx' });
    expect(JSON.parse(storable('{"a":"\\ud83d\\ude42","b":"\\ud83d"}') as string)).toEqual({ a: '🙂', b: '\ufffd' });
    // A person who typed a backslash, a u and four digits typed exactly that.
    expect(JSON.parse(storable(JSON.stringify({ t: '\\u0000 and \\ud83d', x: '\u0000' })) as string)).toEqual({ t: '\\u0000 and \\ud83d', x: '' });
  });
});

describe('a bare percent sign is not an error', () => {
  it('in a cookie another tool wrote, the rest of the cookies still read', () => {
    expect(parseCookies('promo=100%; yf_session=abc.def; n=a%20b')).toEqual({ promo: '100%', yf_session: 'abc.def', n: 'a b' });
    expect(decoded('%E0%A4%A')).toBe('%E0%A4%A');
  });
  it('in a page address on a shop\'s site', () => {
    const html = '<a href="/pages/100%-cotton"></a><a href="/pages/shipping">Shipping</a>';
    expect(siteLinks(html, 'https://shop.example.com').map((l) => l.label)).toContain('Shipping');
  });
});

describe('the day a person is away until', () => {
  it('is shown as it was picked, whichever side of Greenwich the workspace is', () => {
    for (const zone of ['UTC', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Africa/Casablanca', 'Asia/Shanghai', 'Pacific/Auckland']) {
      const kept = dayStart(addDays('2026-12-20', 1), zone);
      expect(awayDay(kept, new Date('2026-12-16T12:00:00Z'), zone), zone).toBe('2026-12-20');
    }
    expect(awayDay(new Date('2026-12-01T00:00:00Z'), new Date('2026-12-16T12:00:00Z'), 'UTC')).toBe('');
    expect(awayDay(null, new Date(), 'UTC')).toBe('');
  });
});
