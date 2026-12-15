import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { EMAIL_ASK, ORDER_ASK, ORDER_ASK_EMAIL, replyMail, withEmailAsk } from '../../src/core/conversation/supportAsks.js';
import { cleanPagePath } from '../../src/db/webChatVisits.js';
import { widgetScript } from '../../src/channels/web_chat/widget.js';
import { renderChatPage } from '../../src/api/web/webChat.js';
import { briefHtml } from '../../src/api/web/inbox.js';
import { FIXED_LANGUAGES } from '../../src/core/conversation/gateLanguage.js';

/**
 * RULE 179 — website support, block 3: what is said in fixed words, what the button sends, what the person reads.
 */
describe('rule 179 · the fixed sentences', () => {
  it('every one in every fixed language, never naming Nomi, asking and promising nothing about time or money', () => {
    for (const set of [ORDER_ASK, ORDER_ASK_EMAIL, EMAIL_ASK]) {
      for (const l of FIXED_LANGUAGES) {
        const s = set[l];
        expect(s.trim().length).toBeGreaterThan(10);
        expect(s).not.toMatch(/nomi|\bAI\b|\d/i);
      }
    }
    expect(ORDER_ASK.en).toContain('#');
    // The Arabic addresses nobody by gender (rule 6): the passive and «يُرجى».
    for (const set of [ORDER_ASK, ORDER_ASK_EMAIL, EMAIL_ASK]) expect(set.ar).toContain('يُرجى');
  });

  it('the e-mail ask follows the hand-off only on the website chat, with no e-mail and a mailbox', () => {
    const h = 'Thanks.';
    expect(withEmailAsk(h, 'en', { channel: 'web_chat', hasEmail: false, canMail: true })).toBe(`${h} ${EMAIL_ASK.en}`);
    expect(withEmailAsk(h, 'en', { channel: 'web_chat', hasEmail: true, canMail: true })).toBe(h);
    expect(withEmailAsk(h, 'en', { channel: 'web_chat', hasEmail: false, canMail: false })).toBe(h);
    expect(withEmailAsk(h, 'en', { channel: 'whatsapp', hasEmail: false, canMail: true })).toBe(h);
  });

  it('the mail after leaving: in the shop\'s name, the replies as written, the way back; no Nomi', () => {
    const m = replyMail('en', 'Verbena Beauty', ['Your parcel left today.', 'Anything else?'], 'https://x.test/chat/k?v=v');
    expect(m.subject).toBe('Verbena Beauty replied to your message');
    expect(m.text).toContain('Your parcel left today.\n\nAnything else?');
    expect(m.text).toContain('https://x.test/chat/k?v=v');
    for (const l of FIXED_LANGUAGES) expect(JSON.stringify(replyMail(l, 'Shop', ['x'], null))).not.toMatch(/nomi/i);
    expect(replyMail('en', 'A\r\nBcc: x', ['x'], null).subject).not.toMatch(/[\r\n]/);
  });
});

describe('rule 179 · the page the customer was on', () => {
  it('a path only: no query, no fragment, no other site, at most 200 characters', () => {
    expect(cleanPagePath('/products/serum?utm=x#top')).toBe('/products/serum');
    expect(cleanPagePath('//evil.test/x')).toBeNull();
    expect(cleanPagePath('https://evil.test/')).toBeNull();
    expect(cleanPagePath('/' + 'a'.repeat(200))).toBeNull();
    expect(cleanPagePath('/a b')).toBeNull();
    expect(cleanPagePath(3)).toBeNull();
  });

  it('the button sends the path into the window, and the window carries it with each message', () => {
    const js = widgetScript('k'.repeat(22), { label: 'Chat', closeLabel: 'Close', corner: 'right', helloAfter: null, hello: 'Hi', hosts: [] });
    expect(js).toContain("lp=location.pathname.slice(0,200);f.src=o+'/chat/'+k+'?v='+encodeURIComponent(v)+'&w=1&p='+encodeURIComponent(lp)");
    // Rule 193 — a site that changes page without reloading tells the open window the new path, to the chat's own origin only.
    expect(js).toContain("f.contentWindow.postMessage({nomiChatPage:q},o)");
    const html = renderChatPage({ locale: 'en', key: 'k'.repeat(22), business: 'Shop', lines: [], mark: '0', now: new Date(), embed: 'v'.repeat(32), framed: true, pagePath: '/products/serum' });
    expect(html).toContain('<input type="hidden" name="p" value="/products/serum" />');
    // …and the window takes it from its own parent only, as a path, into the field each message carries.
    expect(html).toContain("e.source===parent&&e.data?e.data.nomiChatPage:null;if(typeof q!=='string'||q.charAt(0)!=='/'||q.length>200)return;");
    const plain = renderChatPage({ locale: 'en', key: 'k'.repeat(22), business: 'Shop', lines: [], mark: '0', now: new Date(), pagePath: '/x' });
    expect(plain).not.toContain('name="p"');
  });
});

describe('rule 179 · the brief', () => {
  it('what was asked, the order and whether it matched, the e-mail and page on the website chat only', () => {
    const web = briefHtml({ asked: 'Where is #1042?', order: { name: '#1042', checked: false }, emailGiven: true, web: true, page: '/orders' }, 'en');
    expect(web).toContain('Where is #1042?');
    expect(web).toContain('#1042</bdi> · not checked');
    expect(web).toContain('/orders');
    expect(web).toContain('your reply reaches them even after they leave');
    const wa = briefHtml({ asked: 'Hello', order: null, emailGiven: false, web: false, page: null }, 'en');
    expect(wa).not.toContain('E-mail');
    expect(briefHtml({ asked: null, order: null, emailGiven: false, web: false, page: null }, 'en')).toBe('');
    expect(briefHtml({ asked: '<b>x</b>', order: null, emailGiven: false, web: false, page: null }, 'en')).not.toContain('<b>');
  });

  it('the turn, the mail job and the routes are wired', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('boss.work<WebChatMailJob>(QUEUES.webChatMail');
    expect(main).toContain('web_chat: webChatAdapter({');
    expect(readFileSync('src/worker/main.ts', 'utf8')).toContain('canMailCustomer: () => shopCanMail(tx, businessId.value)');
  });
});
