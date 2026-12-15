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
