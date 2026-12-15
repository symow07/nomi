import { describe, it, expect } from 'vitest';
import { renderChatPage } from '../../src/api/web/webChat.js';
import { widgetScript } from '../../src/channels/web_chat/widget.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * Rule 197 — the website chat looks premium (the owner, 2026-12-15, direction "A · Paper"): a white window, the
 * shop's colour only where the customer acts or wrote, the one-tap questions as one list card (never pills that look
 * like the customer's own words), a pill box with a round send arrow, one short line under it.
 */
const base = { locale: 'en' as const, key: 'K', business: 'Atlas Studio', mark: '0', now: new Date('2026-12-15T12:00:00Z'), embed: 'v1', framed: true };
const look = { tone: '#1a7f5a', greeting: 'Welcome to Atlas', questions: ['Where is my order?', 'Returns'], logo: null };

describe('rule 197 · the window', () => {
  it('the head is white: the colour is not drawn on it', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    const tone = html.slice(html.lastIndexOf('#1a7f5a') - 200, html.lastIndexOf('#1a7f5a') + 40);
    expect(html).not.toMatch(/\.chat-head[^{}]*\{[^}]*#1a7f5a/);
    expect(html).toMatch(/\.chat-line\.mine, \.chat-send i, \.chat-logo:not\(\.pic\) \{ background:#1a7f5a/);
    expect(tone).toContain('.chat-ask svg');
  });
  it('the one-tap questions are rows of one card, each with an arrow, and sit on the shop\'s side', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    expect(html).toMatch(/<div class="chat-asks">(<form class="chat-ask"[^]*?<button type="submit"><span dir="auto">[^<]+<\/span><svg[^]*?<\/form>){2}<\/div>/);
    expect(html).not.toMatch(/justify-content:flex-end; gap:var\(--space-8\); margin-top/);
    expect(html).toContain('<p class="chat-empty" dir="auto"><span class="chat-logo chat-av"');
  });
  it('send is a round arrow that still says its name to a screen reader; close is a chevron', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    expect(html).toMatch(/<div class="chat-pill"><textarea[^>]*><\/textarea>\s*<div class="chat-send"><button type="submit"><i><svg[^>]*>[^]*?<\/svg><\/i><span>Send<\/span><\/button>/);
    expect(html).toMatch(/data-close aria-label="[^"]+"><span><svg/);
  });
  it('what the shop said carries its small mark; the customer\'s own words do not', () => {
    const lines = [{ mine: true, text: 'Hi', at: base.now }, { mine: false, text: 'Hello!', at: base.now }];
    const html = renderChatPage({ ...base, lines: lines as never, look: { ...look, logo: '/chat/K/logo' } });
    expect(html).toContain('<li class="chat-line mine"><span class="chat-who">');
    expect(html).toContain('<li class="chat-line" id="latest"><span class="chat-logo pic chat-av" aria-hidden="true"><img src="/chat/K/logo" alt="" /></span>');
  });
  it('the line under the box is short, in every language, and never names Nomi or uses a dash', () => {
    for (const l of LOCALES) {
      const kept = messages[l]['chat.kept'], lede = messages[l]['chat.lede'];
      expect(kept.length, l).toBeLessThan(40);
      for (const x of [kept, lede]) { expect(x, l).not.toMatch(/Nomi|—|–|--/); }
    }
  });
});

describe('rule 197 · the button on the shop\'s site', () => {
  const js = widgetScript('K', { label: 'Chat', closeLabel: 'Close', corner: 'right', helloAfter: 5, hello: 'Hi', hosts: [] });
  it('is 56 px, turns into a chevron while the window is open, and rises in only when motion is welcome', () => {
    expect(js).toContain('width:56px;height:56px');
    expect(js).toMatch(/function shut\(\)\{[^}]*b\.innerHTML=/);
    expect(js).toMatch(/m5 8 5 5 5-5/);
    expect(js).toContain('@keyframes nomi-chat-in');
    expect(js).toContain('@media (prefers-reduced-motion:reduce){.nomi-chat-b{transition:none}.nomi-chat-f,.nomi-chat-n{animation:none}}');
  });
});

describe('rule 197 · after the owner tried it live (2026-12-15)', () => {
  it('the head reads the site\'s own icon first: the sharpest it names, then /favicon.ico; https only', async () => {
    const { iconCandidates, iconType } = await import('../../src/core/channel/siteIcon.js');
    const html = '<link rel="icon" href="/f-32.png" sizes="32x32"><link rel="apple-touch-icon" href="https://cdn.shop.com/t.png">'
      + '<link rel="stylesheet" href="/a.css"><link rel="shortcut icon" href="http://shop.com/old.ico">';
    expect(iconCandidates(html, 'https://shop.com/')).toEqual(['https://cdn.shop.com/t.png', 'https://shop.com/f-32.png', 'https://shop.com/favicon.ico']);
    expect(iconCandidates('', 'https://shop.com/')).toEqual(['https://shop.com/favicon.ico']);
    expect(iconType('image/png; charset=binary', 'x')).toBe('image/png');
    expect(iconType('text/html', 'https://shop.com/favicon.ico')).toBe(null);
    expect(iconType('application/octet-stream', 'https://shop.com/favicon.ico')).toBe('image/x-icon');
  });
  it('a site icon read once is kept; a page never waits on the site longer than it says', async () => {
    const { siteIconReader } = await import('../../src/net/siteIcon.js');
    let asked = 0;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    const reader = siteIconReader({ get: async (url: string) => { asked++; return url.endsWith('/') ? { status: 200, contentType: 'text/html', body: '<link rel=icon href=/i.png>' } : { status: 200, contentType: 'image/png', body: '', bytes: png }; } }, () => 1000);
    expect((await reader.get('https://shop.com', 1000))?.type).toBe('image/png');
    expect(reader.known('https://shop.com')?.bytes).toEqual(png);
    await reader.get('https://shop.com', 1000);
    expect(asked).toBe(2);
    const slow = siteIconReader({ get: () => new Promise(() => {}) });
    expect(await slow.get('https://slow.com', 20)).toBe(null);
  });
  it('waiting for an answer, the page asks its own mark every 1.2 s for a minute, not at 2.5, 5, 9, 14 s', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    expect(html).toContain('Q=1200;');
    expect(html).toMatch(/function quick\(\)\{typing\(\);if\(Date\.now\(\)>=waitTill\)return;fetch\(u,/);
    expect(html).not.toContain('[2500,5000,9000');
  });
  it('the typing dots are three small dots in a bubble beside the shop\'s mark, moving 2 px, never the 16 px rise', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    expect(html).toContain("bu.className='chat-dots';bu.innerHTML='<i></i><i></i><i></i>'");
    expect(html).toContain("var hm=document.querySelector('.chat-head .chat-logo')");
    expect(html).toContain('30% { opacity:.9; transform:translateY(calc(-1 * var(--travel-nudge))); }');
    expect(html).not.toContain('translateY(var(--travel-rise))');
  });
  it('the box grows with each new line up to 160 px, and shrinks back once sent; a sent message takes the questions away', () => {
    const html = renderChatPage({ ...base, lines: [], look });
    expect(html).toContain("function grow(){tx.style.height='auto';tx.style.height=Math.min(tx.scrollHeight,160)+'px';}tx.addEventListener('input',grow);");
    expect(html).toContain("ta.value='';grow();var qs=document.querySelector('.chat-asks');if(qs)qs.parentNode.removeChild(qs);");
  });
});

describe('rule 197 · the site icon\'s last try', () => {
  it('/favicon.ico is always tried, however many icons the page names', async () => {
    const { iconCandidates } = await import('../../src/core/channel/siteIcon.js');
    const html = [1, 2, 3, 4, 5].map((n) => `<link rel="icon" href="/i${n}.png" sizes="${n * 16}x${n * 16}">`).join('');
    const c = iconCandidates(html, 'https://shop.com/');
    expect(c).toHaveLength(4);
    expect(c.at(-1)).toBe('https://shop.com/favicon.ico');
  });
});
