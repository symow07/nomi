import { describe, it, expect } from 'vitest';
import { inkOn, readLookForm, readSiteAddress, readSitePage, readTone, DEFAULT_LOOK } from '../../src/core/channel/webChatLook.js';
import { widgetScript } from '../../src/channels/web_chat/widget.js';
import { frameAncestors, renderChatPage } from '../../src/api/web/webChat.js';
import { websiteSections } from '../../src/api/web/websiteChat.js';
import { renderChannelScreen } from '../../src/api/web/channels.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * Rule 173 — the chat on the business's own website (the owner, 2026-12-12): black unless the owner picks a colour,
 * the shop's own name and logo, Nomi's mark in black on the button only, and no word "Nomi" anywhere a customer reads.
 */
describe('rule 173 · the look, as the owner types it', () => {
  it('reads the form: black by default, the colour only when chosen, questions de-duplicated, hello from the list', () => {
    const r = readLookForm({ toneChoice: 'own', tone: '#1A7F5A', greeting: '  Hi   there ', q0: 'Where is my order?', q1: 'Where is my order?', q2: 'Returns', corner: 'left', hello: '45', site: 'www.myshop.com/' });
    expect(r).toEqual({ ok: true, look: { tone: '#1a7f5a', greeting: 'Hi there', questions: ['Where is my order?', 'Returns'], corner: 'left', helloAfter: 45, siteUrl: 'https://www.myshop.com', siteHosts: ['myshop.com', 'www.myshop.com'], helpdesk: null } });
    const black = readLookForm({ toneChoice: 'black', tone: '#ff0000', hello: '7' });
    expect(black.ok && black.look.tone).toBe(null);
    expect(black.ok && black.look.helloAfter).toBe(null);
  });
  it('refuses, never cuts: a long first line, a long question, an address that is not one', () => {
    expect(readLookForm({ greeting: 'x'.repeat(201) })).toEqual({ ok: false, why: 'greetingTooLong' });
    expect(readLookForm({ q1: 'x'.repeat(61) })).toEqual({ ok: false, why: 'questionTooLong' });
    for (const site of ['localhost', 'http://10.0.0.1', 'https://shop.com:8443', 'https://a:b@shop.com', 'shop .com', 'printer.local'])
      expect(readLookForm({ site }), site).toEqual({ ok: false, why: 'siteNotAddress' });
  });
  it('a colour is #rrggbb only; words on it are whichever reads better', () => {
    expect(readTone('red')).toBe(null);
    expect(readTone('#ABCDEF')).toBe('#abcdef');
    expect(inkOn('#171717')).toBe('light');
    expect(inkOn('#ffe066')).toBe('dark');
  });
  it('reads a site address as https on its own names', () => {
    expect(readSiteAddress('http://Shop.example.org')).toEqual({ url: 'https://shop.example.org', hosts: ['shop.example.org', 'www.shop.example.org'] });
  });
  it('"Check my site" reads the builder and the line from the page words only', () => {
    expect(readSitePage('<link href="//cdn.shopify.com/x.css"><script src="https://app.example/chat/K1/widget.js" async></script>', 'K1')).toEqual({ platform: 'shopify', found: true });
    expect(readSitePage('<link href="/wp-content/themes/a.css">', 'K1')).toEqual({ platform: 'wordpress', found: false });
    expect(readSitePage('<p>hello</p>', 'K1').platform).toBe('other');
  });
});

describe('rule 173 · the button', () => {
  const js = widgetScript('KEY', { label: 'Chat with us', closeLabel: 'Close', corner: 'left', helloAfter: 20, hello: 'Hello! Ask us anything.', hosts: ['myshop.com', 'www.myshop.com'] });
  it('is Nomi\'s mark in black on a white tile, in the owner\'s corner, only on the site\'s own names', () => {
    expect(js).toContain('#171717');
    expect(js).toContain('"left"');
    expect(js).toContain('["myshop.com","www.myshop.com"]');
    expect(js).not.toMatch(/Nomi(?!Chat|_chat|-chat)/);
    expect(js).not.toMatch(/https?:\/\//);
    expect(js).not.toContain('fetch(');
  });
  it('the chat page may be framed only by the site\'s own names when they are set', () => {
    expect(frameAncestors(['myshop.com', 'www.myshop.com'])).toBe("'self' https://myshop.com https://www.myshop.com");
    expect(frameAncestors([])).toBe('*');
    expect(frameAncestors(['bad host;'])).toBe('*');
  });
});

describe('rule 173 · the window a customer reads', () => {
  const base = { locale: 'en' as const, key: 'K', business: 'Atlas Studio', lines: [], mark: '0', now: new Date('2026-12-12T12:00:00Z') };
  it('carries the shop\'s name, its first line and quick questions, and the owner\'s colour', () => {
    const html = renderChatPage({ ...base, embed: 'v1', framed: true, look: { tone: '#1a7f5a', greeting: 'Welcome to Atlas', questions: ['Where is my order?'], logo: null } });
    expect(html).toContain('Atlas Studio');
    expect(html).toContain('Welcome to Atlas');
    expect(html).toContain('Where is my order?');
    expect(html).toContain('#1a7f5a');
    expect(html).toContain('data-close');
  });
  it('never says Nomi, in any language', () => {
    for (const locale of LOCALES) {
      const html = renderChatPage({ ...base, locale, embed: 'v1', framed: true });
      expect(html, locale).not.toMatch(/\bNomi\b/);
      for (const k of ['webChat.close', 'webChat.placeholder', 'webChat.hello'] as const) expect(messages[locale][k], `${locale} ${k}`).not.toMatch(/Nomi/);
    }
  });
});

describe('rule 173 · Settings › Channels › Your website', () => {
  const site = { look: { ...DEFAULT_LOOK, siteUrl: 'https://myshop.com', siteHosts: ['myshop.com'], platform: 'wix' as const, checkedAt: new Date('2026-12-12T10:00:00Z'), checkFound: true }, business: 'Atlas Studio', logo: null };
  it('draws the look form, a preview, the one line, the builder found first and open, and the check', () => {
    const html = websiteSections('en', site, 'https://app.example/chat/K', (c) => `<tools>${c}</tools>`, true);
    expect(html).toContain('action="/app/settings/channels/chat/look"');
    expect(html).toContain('class="ws-prev');
    expect(html).toContain('&lt;script src=&quot;https://app.example/chat/K/widget.js&quot; async&gt;&lt;/script&gt;');
    expect(html.indexOf('Wix')).toBeLessThan(html.indexOf('Shopify'));
    expect(html).toMatch(/<details class="[^"]*ws-how" open><summary><span class="sa-sum"><span class="sa-sname">Wix/);
    expect(html).toContain('action="/app/settings/channels/chat/check"');
    expect(html).toContain('The button is on myshop.com.');
  });
  it('staff see the preview and the steps, not the fields', () => {
    const html = websiteSections('en', site, 'https://app.example/chat/K', () => '', false);
    expect(html).not.toContain('/chat/look');
    expect(html).toContain('class="ws-prev');
  });
  it('a refused Save keeps what was typed and says why at its field', () => {
    const html = websiteSections('en', { ...site, kept: { values: { site: 'not a site', greeting: 'Hi' }, why: 'siteNotAddress' } }, 'https://app.example/chat/K', () => '', true);
    expect(html).toContain('value="not a site"');
    expect(html).toContain('That is not a website address.');
    expect(html).toContain('aria-invalid="true"');
  });
  it('the screen is titled "Your website"', () => {
    const data = {} as Parameters<typeof renderChannelScreen>[1];
    const html = renderChannelScreen('chat', data, 'en', null, undefined, { chatPage: { url: 'https://app.example/chat/K', served: true }, website: site });
    expect(html).toContain('<h1 class="page">Your website</h1>');
  });
});
