import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { noDashes, hasDash } from '../../src/core/safety/noDashes.js';
import { plainText } from '../../src/core/safety/plainText.js';
import { FIXED_LANGUAGES } from '../../src/core/conversation/gateLanguage.js';
import {
  HANDOFF_REPLIES, SAFE_REPLIES, INVOICE_NEXT, guardFallbackReply, orderBlockedReply, orderConfirmedReply,
} from '../../src/core/conversation/templates.js';
import { handoffReply } from '../../src/core/conversation/handoffWhen.js';
import { whichOne } from '../../src/core/conversation/whichProduct.js';
import { SURVEY_LOCALES, surveyText, surveyThanksText, surveyClosedText } from '../../src/core/conversation/survey.js';
import { GREETING_LOCALES, greetingText } from '../../src/core/conversation/greeting.js';
import { DISCLOSURE_LOCALES, disclosureFor } from '../../src/core/conversation/disclosure.js';
import { SAFE_FALLBACK_REPLIES } from '../../src/core/safety/injection.js';
import { OPT_OUT_REPLIES } from '../../src/core/safety/optOut.js';
import {
  INVOICE_LANGUAGES, invoiceCaption, invoiceMailSubject, invoiceMailText, invoiceLinkText, invoiceReminderText,
  invoiceReminderSubject,
} from '../../src/core/books/invoiceWords.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { marketingFooter } from '../../src/outbound/worker.js';
import type { BlockingReason } from '../../src/core/types/commerce.js';

/**
 * Rule 180 (the owner, 2026-12-14: "the -- in the texts, nomi should never use them"): no em dash, en dash or "--" in
 * anything Nomi says to a customer. Every fixed sentence is written without one, in every language; whatever the
 * writer or a taught answer says is made dash-free before it is kept or sent (`noDashes`, last step of `computeTurn`).
 */

describe('rule 180 · noDashes', () => {
  const cases: [string, string][] = [
    ['Thanks — someone will reply.', 'Thanks, someone will reply.'],
    ['Sure -- which size?', 'Sure, which size?'],
    ['Sure--which size?', 'Sure, which size?'],
    ['Which one – red or blue?', 'Which one, red or blue?'],
    ['word—word', 'word, word'],
    ['谢谢——我们会回复您。', '谢谢，我们会回复您。'],
    ['شكرًا — سيصلك ردّ', 'شكرًا، سيصلك ردّ'],
    ['Merci — à bientôt.', 'Merci, à bientôt.'],
    ['— first\n– second\n-- third', 'first\nsecond\nthird'],
    ['That is all —', 'That is all'],
    ['Done —.', 'Done.'],
    ['Hi — — there', 'Hi, there'],
    ['Ready in 3–5 days.', 'Ready in 3-5 days.'],
    ['Ready in 3 — 5 days.', 'Ready in 3-5 days.'],
    ['Open 9--18.', 'Open 9-18.'],
  ];
  for (const [from, to] of cases) {
    it(`${JSON.stringify(from)} → ${JSON.stringify(to)}`, () => {
      expect(noDashes(from)).toBe(to);
      expect(hasDash(noDashes(from))).toBe(false);
      expect(noDashes(noDashes(from))).toBe(to);
    });
  }

  for (const kept of [
    'T-shirt, size M-L, ZX-300', 'Owed: -$1,200.00', 'Order date 2026-12-14', 'Ready in 3 - 5 days.',
    'See https://shop.example/a--b and mail a--b@shop.example', '您好！请问是哪一款？', 'Line one\nLine two',
  ]) {
    it(`leaves ${JSON.stringify(kept)} as it is`, () => {
      expect(noDashes(kept)).toBe(kept);
      expect(hasDash(kept)).toBe(false);
    });
  }

  it('the writer\'s words are made dash-free with the rest of plain text', () => {
    expect(plainText('**Yes** — we have it in _sand_.')).toBe('Yes, we have it in sand.');
  });

  it('runs on every reply of the turn, after the guards, and the writer is told', () => {
    const turn = readFileSync('src/pipeline/turn.ts', 'utf8');
    expect(turn).toContain('if (reply !== null) reply = noDashes(reply);');
    const prompt = readFileSync('prompts/response.txt', 'utf8');
    expect(prompt).toContain('No dashes between words: never an em dash (—), an en dash (–) or a double hyphen (--)');
    // The prompt's own example replies show no dash for the writer to copy.
    for (const example of prompt.match(/"[A-Z][^"\n]{12,}[.?!]"/g) ?? []) {
      if (example === '"Thanks — happy to help."') continue;   // the rule's own counter-example
      expect(hasDash(example), example).toBe(false);
    }
  });
});

describe('rule 180 · no fixed sentence a customer can receive holds a dash', () => {
  const said: [string, string][] = [];
  const add = (where: string, text: string) => said.push([where, text]);

  for (const l of FIXED_LANGUAGES) {
    add(`HANDOFF_REPLIES.${l}`, HANDOFF_REPLIES[l]);
    add(`SAFE_REPLIES.${l}`, SAFE_REPLIES[l]);
    add(`SAFE_FALLBACK_REPLIES.${l}`, SAFE_FALLBACK_REPLIES[l]);
    add(`OPT_OUT_REPLIES.${l}`, OPT_OUT_REPLIES[l]);
    add(`INVOICE_NEXT.${l}`, INVOICE_NEXT[l]);
    add(`handoffReply(${l}, null)`, handoffReply(l, null));
    add(`handoffReply(${l}, open)`, handoffReply(l, { kind: 'open', until: '18:00' }));
    add(`handoffReply(${l}, tomorrow)`, handoffReply(l, { kind: 'closed', day: 'tomorrow', at: '09:00' }));
    add(`handoffReply(${l}, mon)`, handoffReply(l, { kind: 'closed', day: 'mon', at: '09:00' }));
    add(`guardFallbackReply(${l})`, guardFallbackReply(null, null, l));
    add(`whichOne(${l})`, whichOne(['Rose lip oil', 'Rose balm'], l));
    add(`orderConfirmedReply(${l})`, orderConfirmedReply({
      orderReference: 'A-1001', productName: 'Rose lip oil', quantity: 2, unit: 'piece', language: l, invoiceNext: true,
    }));
    const reasons: BlockingReason[] = ['missing_product', 'product_not_confirmed_by_client', 'quantity_missing',
      'quantity_below_moq', 'price_missing', 'email_invalid', 'total_mismatch', 'pending_question_unresolved',
      'problem_score_too_high', 'conversation_handed_off'];
    for (const r of reasons) add(`orderBlockedReply(${r}, ${l})`, orderBlockedReply([r], null, l));
  }
  for (const l of SURVEY_LOCALES) {
    add(`survey.${l}`, surveyText(l));
    add(`survey thanks.${l}`, surveyThanksText(l));
    add(`survey closed.${l}`, surveyClosedText(l));
  }
  for (const l of GREETING_LOCALES) add(`greeting.${l}`, greetingText(l));
  for (const l of DISCLOSURE_LOCALES) add(`disclosure.${l}`, disclosureFor({ detected: l, business: 'Halden Studio' }) ?? '');
  const w = { key: 'F-2026-0001', currency: 'MAD', owed: '1440.60', business: 'Halden Studio' };
  for (const l of INVOICE_LANGUAGES) {
    add(`invoiceCaption.${l}`, invoiceCaption(w, l));
    add(`invoiceMailSubject.${l}`, invoiceMailSubject(w, l));
    add(`invoiceMailText.${l}`, invoiceMailText(w, l));
    add(`invoiceLinkText.${l}`, invoiceLinkText(w, 'https://app.example/i/abc', l));
    add(`invoiceReminderText.${l}`, invoiceReminderText(w, l));
    add(`invoiceReminderSubject.${l}`, invoiceReminderSubject(w, l));
  }
  // The words of the pages and mails a customer opens: the website chat, a mail's footer, a price's proof page.
  for (const [locale, table] of Object.entries(messages)) {
    for (const [key, text] of Object.entries(table)) {
      if (/^(chat|mail\.footer|proof)\./.test(key)) add(`${locale} ${key}`, text);
    }
  }
  add('marketingFooter', marketingFooter({ businessName: 'Halden Studio', postalAddress: '1 Rue X, Rabat' }, 'https://u.example/x', 'en'));

  it('covers the sentences it claims to', () => { expect(said.length).toBeGreaterThan(200); });
  for (const [where, text] of said) {
    it(where, () => { expect(hasDash(text), text).toBe(false); });
  }
});

/**
 * The files whose strings are the customer's sentences. Every string in them is read, so a sentence added later with a
 * dash fails here even if no test above names it.
 */
const SENTENCE_FILES = [
  'src/core/conversation/templates.ts',
  'src/core/conversation/handoffWhen.ts',
  'src/core/conversation/fastpath.ts',
  'src/core/conversation/whichProduct.ts',
  'src/core/conversation/disclosure.ts',
  'src/core/safety/injection.ts',
  'src/core/books/invoiceWords.ts',
];

/** The string literals of a TypeScript file, comments left out; `${…}` inside a template reads as `${}`. */
function literals(src: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const end = src.indexOf('*/', i + 2); i = end < 0 ? src.length : end + 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let text = '';
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') { text += src.slice(i, i + 2); i += 2; continue; }
        if (c === '`' && src[i] === '$' && src[i + 1] === '{') {
          let depth = 1; i += 2; text += '${}';
          while (i < src.length && depth > 0) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; i++; }
          continue;
        }
        if (c !== '`' && src[i] === '\n') break;
        text += src[i]; i++;
      }
      i++;
      out.push(text);
      continue;
    }
    i++;
  }
  return out;
}

describe('rule 180 · every string in the files of customer sentences', () => {
  for (const file of SENTENCE_FILES) {
    it(file, () => {
      const found = literals(readFileSync(file, 'utf8')).filter(hasDash);
      expect(found).toEqual([]);
    });
  }
});
