import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { asLetters, mailboxSystemMailer, type SystemMail, type SystemMessage } from '../../src/channels/email/systemMail.js';
import { providerRequest } from '../../src/channels/email/httpsMail.js';
import { mimeMessage } from '../../src/channels/email/senders.js';
import {
  codeLetterBlocks, codeLetterTitle, letterFromText, morningLetterBlocks, renderLetter,
} from '../../src/core/owner/mailLetter.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { MAIL_SEAL_PNG } from '../../src/api/web/appIcons.js';
import { webAppSource } from '../web-app-source.js';
import type { MailTransport } from '../../src/channels/email/transport.js';
import type { MailMessage } from '../../src/channels/contract.js';

/** Rule 169 — Nomi's own mail leaves as a designed letter beside its text. */

const BASE = 'https://app.nomidoes.com';
const where = { sealUrl: `${BASE}/assets/mail-seal.png`, home: `${BASE}/app` };

function capture(): { mail: SystemMail; sent: SystemMessage[] } {
  const sent: SystemMessage[] = [];
  return { sent, mail: { from: 'no-reply@nomidoes.com', async send(m) { sent.push(m); return { ok: true }; } } };
}

describe('rule 169 — reading a plain mail into a letter', () => {
  it('turns "Label: address" into a button, then short links, and never shows a raw address', () => {
    const text = `${t('en', 'notify.morning_summary')}\n\n${t('en', 'summary.open', { url: `${BASE}/app` })}\n${t('en', 'summary.off', { url: `${BASE}/app/settings/alerts#morning` })}`;
    const blocks = letterFromText('en', text);
    expect(blocks[0]).toEqual({ k: 'lead', text: 'Good morning. Here is where things stand.' });
    expect(blocks[1]).toEqual({ k: 'button', label: 'Open Nomi', url: `${BASE}/app` });
    expect(blocks[2]).toEqual({ k: 'link', label: 'To turn this summary off, or to set quiet hours', url: `${BASE}/app/settings/alerts#morning` });
    const html = renderLetter({ locale: 'en', title: 'Your morning summary', blocks, ...where });
    expect(html).not.toMatch(/>https?:\/\//);
  });

  it('gives an address alone on its line a button of its own, the words before it kept', () => {
    const text = t('en', 'invite.mail.body', { name: 'Lina', business: 'Verbena Beauty', link: `${BASE}/invite?t=abc`, days: 7 });
    const blocks = letterFromText('en', text);
    expect(blocks).toContainEqual({ k: 'button', label: t('en', 'mail.open'), url: `${BASE}/invite?t=abc` });
    expect(blocks).toContainEqual({ k: 'p', text: 'To choose your password, open this link within 7 days:' });
  });

  it('reads the label in every language’s colon (French " :", Chinese "：")', () => {
    expect(letterFromText('fr', t('fr', 'notify.open', { url: `${BASE}/x` }))[0]).toEqual({ k: 'button', label: 'Ouvrir la conversation', url: `${BASE}/x` });
    expect(letterFromText('zh', t('zh', 'notify.open', { url: `${BASE}/x` }))[0]).toEqual({ k: 'button', label: '打开对话', url: `${BASE}/x` });
  });

  it('never makes a link of anything but a web address, and escapes every word', () => {
    const blocks = letterFromText('en', 'Hi <b>there</b>\n\nRun: javascript:alert(1)');
    const html = renderLetter({ locale: 'en', title: 'A & B', blocks, ...where });
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('Hi &lt;b&gt;there&lt;/b&gt;');
    expect(html).toContain('<title>A &amp; B</title>');
  });
});

describe('rule 169 — the letter', () => {
  it('has the seal as a PNG the app serves, the foot, light and dark, and a phone layout', () => {
    const html = renderLetter({ locale: 'en', title: 'T', blocks: [{ k: 'lead', text: 'Hello' }], ...where });
    expect(html).toContain(`<img src="${BASE}/assets/mail-seal.png"`);
    expect(html).toContain('prefers-color-scheme:dark');
    expect(html).toContain('@media (max-width:620px)');
    expect(html).toContain('app.nomidoes.com</a>');
    expect(html).not.toContain('<svg');
  });

  it('runs right to left in Arabic', () => {
    const html = renderLetter({ locale: 'ar', title: 'T', blocks: [], ...where });
    expect(html).toContain('<html lang="ar" dir="rtl">');
  });

  it('says "nomi" in words where no address is known for the seal', () => {
    const html = renderLetter({ locale: 'en', title: 'T', blocks: [], sealUrl: null, home: null });
    expect(html).not.toContain('<img');
    expect(html).toContain('>nomi</span>');
  });

  it('draws the morning summary as counts in tiles, never names, what waits for the owner in magenta', () => {
    const blocks = morningLetterBlocks('en', {
      greeting: t('en', 'notify.morning_summary'), waiting: 2, quiet: 0, sold: { n: 3, totals: ['€120.00'] }, links: '',
    });
    expect(blocks[1]).toEqual({ k: 'tiles', tiles: [
      { n: '2', label: 'Waiting for you', needs: true },
      { n: '0', label: 'Went quiet' },
      { n: '3', label: 'Orders yesterday', sub: '€120.00' },
    ] });
    expect(renderLetter({ locale: 'en', title: 'T', blocks, ...where })).toContain('stat stat-need');
  });

  it('draws the sign-in code large, under its own heading, with the mail’s other words after it', () => {
    const body = t('en', 'otp.mail.body', { code: '482913' });
    const blocks = codeLetterBlocks('482913', body);
    expect(blocks[0]).toEqual({ k: 'code', code: '482913' });
    expect(blocks.some((b) => 'text' in b && b.text.includes('Your code is'))).toBe(false);
    expect(codeLetterTitle('en')).toBe('Your sign-in code');
  });
});

describe('rule 169 — the letter travels', () => {
  it('asLetters adds the letter and keeps the text word for word', async () => {
    const { mail, sent } = capture();
    await asLetters(mail, where).send({ to: 'a@b.c', subject: 'A customer is waiting for you', text: `Words.\n\nOpen the conversation: ${BASE}/app/c/1` });
    expect(sent[0]!.text).toBe(`Words.\n\nOpen the conversation: ${BASE}/app/c/1`);
    expect(sent[0]!.html).toContain('>Open the conversation</a>');
    expect(sent[0]!.html).toContain('<h1');
  });

  it('a message that brings its own HTML keeps it', async () => {
    const { mail, sent } = capture();
    await asLetters(mail, where).send({ to: 'a@b.c', subject: 's', text: 't', html: '<p>own</p>' });
    expect(sent[0]!.html).toBe('<p>own</p>');
  });

  it('MIME carries the text first and the letter as its alternative', () => {
    const raw = mimeMessage({ from: 'n@nomidoes.com', to: 'a@b.c', subject: 's', text: 'plain', html: '<p>x</p>', headers: {}, tag: null }, 'id@x', new Date(0));
    expect(raw).toMatch(/Content-Type: multipart\/alternative; boundary="=_nomi_alt_/);
    expect(raw.indexOf('text/plain')).toBeLessThan(raw.indexOf('text/html'));
    const bare = mimeMessage({ from: 'n@nomidoes.com', to: 'a@b.c', subject: 's', text: 'plain', headers: {}, tag: null }, 'id@x', new Date(0));
    expect(bare).toContain('Content-Type: text/plain; charset=UTF-8');
    expect(bare).not.toContain('multipart');
  });

  it('MIME with a file holds the alternative inside the mixed mail', () => {
    const raw = mimeMessage({ from: 'n@nomidoes.com', to: 'a@b.c', subject: 's', text: 'plain', html: '<p>x</p>', headers: {}, tag: null,
      attachments: [{ filename: 'a.pdf', contentType: 'application/pdf', bytes: new Uint8Array([1, 2]) }] }, 'id@x', new Date(0));
    expect(raw).toMatch(/^Content-Type: multipart\/mixed/m);
    expect(raw).toMatch(/Content-Type: multipart\/alternative; boundary="=_nomi_alt_/);
  });

  it('both HTTPS providers are handed the letter', () => {
    const m = { to: 'a@b.c', subject: 's', text: 't', html: '<p>x</p>' };
    expect(JSON.parse(providerRequest({ provider: 'resend', apiKey: 'k'.repeat(10), from: 'n@nomidoes.com' }, m).body).html).toBe('<p>x</p>');
    expect(JSON.parse(providerRequest({ provider: 'postmark', apiKey: 'k'.repeat(10), from: 'n@nomidoes.com' }, m).body).HtmlBody).toBe('<p>x</p>');
  });

  it('the operator’s mailbox is handed the letter', async () => {
    const got: MailMessage[] = [];
    const transport = { provider: 'test', async send(m: MailMessage) { got.push(m); return { ok: true as const, providerMessageId: 'x' }; } } as unknown as MailTransport;
    await mailboxSystemMailer('n@nomidoes.com', () => transport).send({ to: 'a@b.c', subject: 's', text: 't', html: '<p>x</p>' });
    expect(got[0]!.html).toBe('<p>x</p>');
  });

  it('the seal is a real PNG, served signed out, and production wraps both of Nomi’s own senders', () => {
    expect(MAIL_SEAL_PNG.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(webAppSource()).toContain("app.get('/assets/mail-seal.png'");
    const main = readFileSync(new URL('../../src/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('lettered(httpsSystemMailer(dedicatedConfig))');
    expect(main).toMatch(/systemSmtp \? lettered\(firstThatSends\(/);
  });
});
