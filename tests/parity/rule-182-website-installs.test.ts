import { readFileSync } from 'node:fs';
import { crc32, inflateRawSync } from 'node:zlib';
import { describe, it, expect } from 'vitest';
import { wordpressPluginFiles, storedZip, WP_PLUGIN_SLUG } from '../../src/core/channel/wordpressPlugin.js';
import { shopifyEmbedLink, SHOPIFY_EMBED_HANDLE } from '../../src/core/channel/shopifyEmbed.js';
import {
  readHelpdeskAddress, fromHelpdesk, helpdeskRef, readHelpdeskRef, helpdeskReplyText, helpdeskMail, REPLY_ABOVE,
} from '../../src/core/channel/helpdesk.js';
import { DEFAULT_LOOK, readLookForm } from '../../src/core/channel/webChatLook.js';
import { websiteSections, WEBSITE_WORDPRESS } from '../../src/api/web/websiteChat.js';
import { helpdeskSigner } from '../../src/channels/email/helpdeskRef.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { webAppSource } from '../web-app-source.js';

/** Rule 182 — the chat on a site in one step; a hand-off also goes to the shop's helpdesk, and its reply comes back. */
const CHAT = 'https://app.example.com/chat/AbCdEf123456';
const enc = (s: string) => new TextEncoder().encode(s);
const sign = helpdeskSigner(Buffer.alloc(32, 7));
const CONV = '0b5c7d2e-1f3a-4b6c-8d9e-0a1b2c3d4e5f';

/** Reads a zip's central directory: the names and the bytes of each entry (stored or deflated). */
function unzip(z: Uint8Array): Map<string, string> {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  const end = z.length - 22;
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  const out = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(at, true)).toBe(0x02014b50);
    const method = v.getUint16(at + 10, true);
    const crc = v.getUint32(at + 16, true);
    const size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(z.slice(at + 46, at + 46 + nameLen));
    const dataAt = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = z.slice(dataAt, dataAt + size);
    const bytes = method === 0 ? raw : new Uint8Array(inflateRawSync(raw));
    expect(crc32(bytes) >>> 0).toBe(crc);
    out.set(name, new TextDecoder().decode(bytes));
    at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}

describe('rule 182 · the WordPress plugin', () => {
  it('is two files in one folder, a readable zip whose checksums hold', () => {
    const files = wordpressPluginFiles(CHAT, '1.0.0')!;
    const zip = storedZip(files.map((f) => ({ name: f.name, bytes: enc(f.text) })), (b) => crc32(b), enc);
    const got = unzip(zip);
    expect([...got.keys()]).toEqual([`${WP_PLUGIN_SLUG}/${WP_PLUGIN_SLUG}.php`, `${WP_PLUGIN_SLUG}/readme.txt`]);
    const php = got.get(`${WP_PLUGIN_SLUG}/${WP_PLUGIN_SLUG}.php`)!;
    expect(php).toContain('Plugin Name: Website chat');
    expect(php).toContain(`esc_url('${CHAT}/widget.js')`);
    expect(php).toContain("add_action('wp_footer', 'website_chat_footer');");
    expect(php).toContain("if (!defined('ABSPATH'))");
  });
  it('the same shop gets the same bytes', () => {
    const z = () => storedZip(wordpressPluginFiles(CHAT, '1.0.0')!.map((f) => ({ name: f.name, bytes: enc(f.text) })), (b) => crc32(b), enc);
    expect(Buffer.from(z()).equals(Buffer.from(z()))).toBe(true);
  });
  it('no plugin for anything but the plain https chat address', () => {
    for (const bad of ['http://app.example.com/chat/AbCdEf123456', "https://app.example.com/chat/Ab'); evil(); //", 'https://app.example.com/other/AbCdEf123456',
      'https://app.example.com/chat/short', `${CHAT}/x`, `${CHAT}?a=1`]) {
      expect(wordpressPluginFiles(bad, '1.0.0'), bad).toBeNull();
    }
  });
  it('the plugin and the page never say "Nomi" (no word of ours where the shop\'s people read)', () => {
    for (const f of wordpressPluginFiles(CHAT, '1.0.0')!) expect(f.text.toLowerCase()).not.toContain('nomi');
    const liquid = readFileSync('integrations/shopify-app/extensions/website-chat/blocks/website-chat.liquid', 'utf8');
    expect(liquid.toLowerCase()).not.toContain('nomi');
    expect(readFileSync('integrations/shopify-app/extensions/website-chat/locales/en.default.json', 'utf8').toLowerCase()).not.toContain('nomi');
  });
  it('the download is the owner\'s, a GET that changes nothing', () => {
    const src = webAppSource();
    const at = src.indexOf('app.get(WEBSITE_WORDPRESS');
    expect(at).toBeGreaterThan(0);
    expect(src.slice(at, at + 400)).toContain("ownerOnly(req, reply, 'messaging_activation'");
    expect(WEBSITE_WORDPRESS).toBe('/app/settings/channels/chat/wordpress.zip');
  });
});

describe('rule 182 · the Shopify theme embed', () => {
  const APP = '0123456789abcdef0123456789abcdef';
  it('opens the store\'s theme editor with the embed on, only with a store and an app', () => {
    expect(shopifyEmbedLink('https://verbena.myshopify.com', APP))
      .toBe(`https://verbena.myshopify.com/admin/themes/current/editor?context=apps&activateAppId=${APP}/${SHOPIFY_EMBED_HANDLE}`);
    expect(shopifyEmbedLink(null, APP)).toBeNull();
    expect(shopifyEmbedLink('https://verbena.myshopify.com', null)).toBeNull();
    expect(shopifyEmbedLink('https://evil.example.com', APP)).toBeNull();
    expect(shopifyEmbedLink('https://verbena.myshopify.com', 'not-an-app')).toBeNull();
  });
  it('the embed is a body block with one field, and draws the line only for an https chat address', () => {
    const liquid = readFileSync('integrations/shopify-app/extensions/website-chat/blocks/website-chat.liquid', 'utf8');
    expect(liquid).toContain('"target": "body"');
    expect(liquid).toContain('"id": "chat_address"');
    expect(liquid).toContain("{%- if starts == 'https://' and parts.size == 2 -%}");
    expect(liquid).toContain('<script src="{{ chat | escape }}/widget.js" async></script>');
    expect(readFileSync(`integrations/shopify-app/extensions/website-chat/blocks/${SHOPIFY_EMBED_HANDLE}.liquid`, 'utf8')).toBe(liquid);
  });
  it('with the app: the chat address, Copy and "Turn on in your theme"; without: the line by hand only', () => {
    const base = { look: { ...DEFAULT_LOOK, platform: 'shopify' as const }, business: 'Verbena', logo: null };
    const on = websiteSections('en', { ...base, shopifyEmbed: 'https://verbena.myshopify.com/admin/themes/current/editor?context=apps&activateAppId=x/website-chat' }, CHAT, () => '<button>copy</button>', true);
    expect(on).toContain(messages.en['ws.install.shopify.embed']);
    expect(on).toContain(`<span class="code" dir="ltr">${CHAT}</span>`);
    expect(on).toContain('target="_blank" rel="noopener noreferrer"');
    const off = websiteSections('en', base, CHAT, () => '', true);
    expect(off).not.toContain(messages.en['ws.install.shopify.embed']);
    expect(off).toContain('Open Online Store, then Themes, then Edit code');
  });
  it('WordPress: the download for the owner, not for a teammate', () => {
    const base = { look: DEFAULT_LOOK, business: 'Verbena', logo: null };
    expect(websiteSections('en', base, CHAT, () => '', true)).toContain(`href="${WEBSITE_WORDPRESS}" download`);
    expect(websiteSections('en', base, CHAT, () => '', false)).not.toContain(WEBSITE_WORDPRESS);
  });
});

describe('rule 182 · the helpdesk', () => {
  it('one address or none; anything else is refused at its field', () => {
    expect(readHelpdeskAddress('')).toEqual({ ok: true, address: null });
    expect(readHelpdeskAddress(' Support@Verbena.Zendesk.com ')).toEqual({ ok: true, address: 'support@verbena.zendesk.com' });
    for (const bad of ['support', 'a@b', 'a@b.c d', 'a@b.com, c@d.com', '<a@b.com>']) expect(readHelpdeskAddress(bad).ok, bad).toBe(false);
    expect(readLookForm({ helpdesk: 'nope' })).toEqual({ ok: false, why: 'helpdeskNotAddress' });
    const ok = readLookForm({ helpdesk: 'help@shop.com' });
    expect(ok.ok && ok.look.helpdesk).toBe('help@shop.com');
  });
  it('the reference: signed, read back, refused when touched or signed by another key', () => {
    const ref = helpdeskRef(CONV, sign);
    expect(ref).toMatch(/^\[#ws-[0-9a-f]{32}\.[0-9a-f]{16}\]$/);
    expect(readHelpdeskRef(`Re: Website chat: Lena ${ref}`, sign)).toBe(CONV);
    const touched = ref.replace(/\.([0-9a-f])/, (_m, c: string) => `.${c === '0' ? '1' : '0'}`);
    expect(readHelpdeskRef(`Re: ${touched}`, sign)).toBeNull();
    expect(readHelpdeskRef(`Re: ${ref}`, helpdeskSigner(Buffer.alloc(32, 8)))).toBeNull();
    expect(readHelpdeskRef('Re: no reference here', sign)).toBeNull();
  });
  it('only the helpdesk\'s own domain', () => {
    expect(fromHelpdesk('agent@verbena.zendesk.com', 'support@verbena.zendesk.com')).toBe(true);
    expect(fromHelpdesk('someone@gmail.com', 'support@verbena.zendesk.com')).toBe(false);
    expect(fromHelpdesk('x@zendesk.com', 'support@verbena.zendesk.com')).toBe(false);
  });
  it('the reply\'s own words: what stands above the quote', () => {
    expect(helpdeskReplyText(`Your parcel left today.\n\n${REPLY_ABOVE}\nold text`)).toBe('Your parcel left today.');
    expect(helpdeskReplyText('Yes, refunded.\n\nOn Mon, 14 Dec 2026, Verbena <shop@verbena.com> wrote:\n> old')).toBe('Yes, refunded.');
    expect(helpdeskReplyText('Done.\n##- Please type your reply above this line -##\nold')).toBe('Done.');
    expect(helpdeskReplyText('Sent.\n-----Original Message-----\nold')).toBe('Sent.');
    expect(helpdeskReplyText('> only a quote')).toBe('');
  });
  it('the mail: the marker first, the brief, the conversation; the reference closes the subject; no address added', () => {
    const m = helpdeskMail({
      subject: (c) => `Website chat: ${c}`, lead: (s) => `The website chat of ${s} handed this customer to your team.`,
      brief: 'Brief', conversation: 'Conversation', customer: 'Customer',
    }, { ref: helpdeskRef(CONV, sign), customer: 'Lena', shop: 'Verbena', brief: ['Asked: where is #1042?'],
      lines: [{ from: 'customer', text: 'Where is #1042?' }, { from: 'shop', text: 'A person from our team will reply here.' }] });
    expect(m.subject).toBe(`Website chat: Lena ${helpdeskRef(CONV, sign)}`);
    expect(m.text.split('\n')[0]).toBe(REPLY_ABOVE);
    expect(m.text).toContain('· Asked: where is #1042?');
    expect(m.text).toContain('Customer:\nWhere is #1042?');
    expect(m.text).toContain('Verbena:\nA person from our team will reply here.');
    expect(m.text).not.toMatch(/@/);
  });
  it('the reader asks the helpdesk first, before the "a machine wrote it" skip; the job sends from the shop\'s mailbox', () => {
    const reader = readFileSync('src/channels/email/inboxReader.ts', 'utf8');
    expect(reader.indexOf("mail.subject.includes('[#ws-')")).toBeLessThan(reader.indexOf('if (mail.automatic || own.has(mail.from))'));
    const job = readFileSync('src/pipeline/helpdesk.ts', 'utf8');
    expect(job).toContain('shopCanMail');
    expect(job).toContain('ownerReply(');
    const worker = readFileSync('src/worker/main.ts', 'utf8');
    expect(worker).toContain('QUEUES.helpdesk');
  });
  it('words in every language', () => {
    for (const l of ['en', 'zh', 'ar', 'es', 'fr'] as const) {
      for (const k of ['ws.helpdesk', 'ws.helpdesk.desc', 'ws.helpdesk.on', 'helpdesk.mail.lead', 'ws.install.wordpress.get'] as const) {
        expect(messages[l][k], `${l} ${k}`).toBeTruthy();
      }
    }
  });
});
