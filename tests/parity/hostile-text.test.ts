import { describe, it, expect } from 'vitest';
import { asksToStop, optOutLanguage, asksOnlyOffAList, namesAPerson, namesTheMachine } from '../../src/core/safety/optOut.js';
import { asksForPerson, personRequestLanguage, readOptOut, shopOpener, asksAboutStock } from '../../src/core/scoring/detect.js';
import { extractNumerals } from '../../src/core/safety/numerals.js';
import { asksForDeletion } from '../../src/core/safety/deletion.js';
import { detectInjection } from '../../src/core/safety/injection.js';
import { asksAboutBeingAi } from '../../src/core/safety/identity.js';
import { orderParts } from '../../src/core/commerce/basket.js';
import { asksForSample } from '../../src/core/commerce/samples.js';
import { asksOrderStatus } from '../../src/core/commerce/orderState.js';
import { readOrderAsk } from '../../src/core/commerce/shopifyOrders.js';
import { asksOrHolds, soundsLikeYes } from '../../src/core/conversation/acceptance.js';
import { extractEmail, parseEmail } from '../../src/core/types/ids.js';
import { isEmailShape } from '../../src/core/owner/signup.js';
import { parseAddress, stripHtml } from '../../src/channels/email/gmailMessage.js';
import { parseInboundMail, MAX_REPLY_CHARS } from '../../src/channels/email/inbound.js';

/**
 * NO MESSAGE MAY HOLD THE PROCESS (2026-12-16, the V1 review).
 *
 * One process serves every shop. Every customer message, and every e-mail's From and HTML, is read by fixed rules
 * before anything else, and a pattern that can read the same text in two ways doubles its work at every repeat:
 * "thanks" thirty times over, sent by anyone, held the process for minutes, and the queue then tried it again.
 * So each reader is timed here on text made to be slow. A new reader of a stranger's words joins the list.
 */

const READERS: readonly (readonly [string, (s: string) => unknown])[] = [
  ['asksToStop', asksToStop], ['optOutLanguage', optOutLanguage], ['asksOnlyOffAList', asksOnlyOffAList],
  ['namesAPerson', namesAPerson], ['namesTheMachine', namesTheMachine],
  ['asksForPerson', asksForPerson], ['personRequestLanguage', personRequestLanguage], ['readOptOut', readOptOut],
  ['shopOpener', shopOpener], ['asksAboutStock', asksAboutStock],
  ['extractNumerals', extractNumerals], ['asksForDeletion', asksForDeletion], ['detectInjection', detectInjection],
  ['asksAboutBeingAi', asksAboutBeingAi], ['orderParts', orderParts], ['asksForSample', asksForSample],
  ['asksOrderStatus', asksOrderStatus], ['readOrderAsk', readOrderAsk], ['asksOrHolds', asksOrHolds],
  ['soundsLikeYes', soundsLikeYes], ['extractEmail', extractEmail], ['parseEmail', parseEmail],
  ['isEmailShape', isEmailShape], ['parseAddress', parseAddress], ['stripHtml', stripHtml],
];

/** One of these, said again and again, is what a slow pattern trips on. */
const UNITS = [
  'thanks ', 'thank you ', 'please ', 'pls ', 'gracias ', 'merci ', '谢谢 ', 'now ', 'ok ', 'stop ', 'any more ', 'i dont want those any more ',
  '亲亲 !', '亲', '你好, ', 'hi,', 'hello! ', 'hola, ', 'السلام عليكم ', 'لو سمحت ', 'is there ', 'the ', 'a ', 'and ', 'de la ',
  '1', '1,', '1.', '1 ', '$1 ', '一', ' ', '\t', '\n', ' \n', ',', '.', '!', '-', 'a', 'a@', 'a.', '@', '<', '<a ', '<style', '<script>', '"', '&nbsp;',
] as const;
const ENDS = ['', 'x', '>', '@'] as const;

/** Milliseconds of this process's own work, so a busy machine does not look like a slow pattern. */
const ms = (f: () => unknown): number => { const t = process.cpuUsage(); f(); const d = process.cpuUsage(t); return (d.user + d.system) / 1000; };

describe('no message can hold the process', () => {
  // Short first: a pattern that doubles at every repeat is caught here in a second or two, not in an hour below.
  it.each(READERS)('%s answers at once on a few dozen repeats', (_name, read) => {
    for (const n of [18, 22, 26]) {
      for (const u of UNITS) for (const end of ENDS) {
        const took = ms(() => read(u.repeat(n) + end));
        expect(took, `${JSON.stringify(u)} × ${n} + ${JSON.stringify(end)}`).toBeLessThan(1_500);
      }
    }
  }, 60_000);

  // The longest message kept (an e-mail's body). The limit is far above what any reader takes, and far below a stall.
  it.each(READERS)('%s answers the longest message without a stall', (_name, read) => {
    for (const u of UNITS) {
      const s = `${u.repeat(Math.ceil(MAX_REPLY_CHARS / u.length)).slice(0, MAX_REPLY_CHARS)}x`;
      const took = ms(() => read(s));
      expect(took, `${JSON.stringify(u)} to ${MAX_REPLY_CHARS}`).toBeLessThan(4_000);
    }
  }, 120_000);

  it('an HTML e-mail of a megabyte, and a From header of any length', () => {
    for (const u of ['<', '<style', '<a ', ' ', '\t', '&nbsp;', '\n ']) {
      expect(ms(() => stripHtml(`x${u.repeat(Math.floor(1_000_000 / u.length))}x`)), JSON.stringify(u)).toBeLessThan(4_000);
    }
    for (const u of [' ', '"', '<', 'a@', '<a@b.com> ']) {
      expect(ms(() => parseAddress(`${u.repeat(50_000)}x`)), JSON.stringify(u)).toBeLessThan(1_000);
      expect(ms(() => parseInboundMail({ from: `<${u.repeat(50_000)}`, messageId: '<a@b>', text: 'hi' })), JSON.stringify(u)).toBeLessThan(1_000);
    }
  }, 60_000);

  it('an address is measured before it is read: the sign-in page takes one from anybody', () => {
    const long = `a@${'.'.repeat(900_000)}@`;
    expect(ms(() => isEmailShape(long))).toBeLessThan(500);
    expect(isEmailShape(long)).toBe(false);
    expect(isEmailShape(`${'a'.repeat(245)}@b.com`)).toBe(true);
    expect(isEmailShape(`${'a'.repeat(250)}@b.com`)).toBe(false);
    expect(parseEmail(`${'a'.repeat(250)}@b.com`).ok).toBe(false);
  });
});

describe('what the readers say is what they said before', () => {
  it('politeness round a stop, in every spacing', () => {
    for (const s of ['stop thanks', 'stop, thanks', 'stop , please thanks', 'please stop, thank you', '退订谢谢', 'stop. gracias', 'stop thanks thanks thanks']) {
      expect(asksToStop(s)?.kind, s).toBe('stop');
    }
    expect(asksToStop('thanks thanks thanks')).toBeNull();
    expect(asksToStop("I don't want any more messages")?.kind).toBe('stop');
    expect(asksToStop("I don't want those any more messages")?.kind).toBe('stop');
  });

  it('a shop\'s opener behind greetings', () => {
    for (const s of ['亲，老板在吗', '亲亲，老板在吗', '亲亲亲，老板在吗', '你好！请问客服在吗', 'Hi, hello, is anyone there?']) expect(shopOpener(s), s).toBe('only');
    expect(shopOpener('亲亲这个包多少钱')).toBeNull();
  });

  it('a figure beside its unit is commercial, however long it is written', () => {
    for (const s of ['12%', '5 %', '1,200 usd', '3 rupees', '50个起订', `${'9'.repeat(80)} %`, `1.${'0'.repeat(60)}5 usd`]) {
      expect(extractNumerals(s).some((n) => n.commercial), s).toBe(true);
    }
    expect(extractNumerals('3 to 5 days').some((n) => n.commercial)).toBe(false);
  });

  it('a From header: the name, the address, and nothing when there are two', () => {
    expect(parseAddress('"Al Noor Trading" <sales@alnoor.ae>')).toEqual({ address: 'sales@alnoor.ae', name: 'Al Noor Trading' });
    expect(parseAddress('Al Noor <Sales@AlNoor.ae>')).toEqual({ address: 'sales@alnoor.ae', name: 'Al Noor' });
    expect(parseAddress('<sales@alnoor.ae>')).toEqual({ address: 'sales@alnoor.ae', name: null });
    expect(parseAddress('<a@x.test> <b@x.test>')).toBeNull();
  });

  it('an HTML body as text: style and script gone, a lone "<" kept', () => {
    expect(stripHtml('<STYLE>p{color:red}</style><p>Hello</p><script>alert(1)</script><div>Is it 5 &lt; 6?</div>')).toBe('Hello\n Is it 5 < 6?');
    expect(stripHtml('one   two \n\n\n\n three')).toBe('one two\n\n three');
    expect(stripHtml('<style>never closed')).toBe('never closed');
  });
});
