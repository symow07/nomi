import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { readReply, differsOn } from '../../src/core/owner/reading.js';
import { tn, t } from '../../src/core/owner/i18n/messages.js';
import { renderConversationDetail, replyRows, type ConversationDetail } from '../../src/api/web/inbox.js';
import { moneyFromRow } from '../../src/core/types/money.js';
import { buttonsAndDoors } from './buttons-and-doors.js';
import { withoutIsolates } from './isolates.js';

/**
 * THE APPROVAL CARD (the design pass, 2026-09-29; the plan's §1): one card,
 * the reply once, the acts in a row, and — in place of a confidence number —
 * where each figure and product name in the reply came from, and whether a
 * second, separate reading of the message agreed.
 */

const usd = (n: string) => moneyFromRow(n, 'USD')!;
const NOW = new Date('2026-09-29T10:00:00Z');
const QUOTE = { unitPrice: 34.9, total: 349, quantity: 10, discountPct: 0, leadTimeDays: 5, moq: null };

describe('how the reply was read: each figure and name, with its source', () => {
  it('names the product, and gives each figure the source the numeral guard would', () => {
    const r = readReply({
      reply: 'Hi Maya! The Rose Face Serum is $34.90 each, $349 for 10, ready in 5 days.',
      productNames: ['Rose Face Serum', '玫瑰精华'], quote: QUOTE, theirTexts: ['how much for 10?'], heldQuantity: null,
    });
    // "for 10" and "in 5 days" are small plain figures: the guard lets them pass as words, and so does the card.
    expect(r.lines).toEqual([
      { kind: 'product', name: 'Rose Face Serum' },
      { kind: 'figure', value: 34.9, source: 'price' },
      { kind: 'figure', value: 349, source: 'total' },
    ]);
    expect(r.everyFigureSourced).toBe(true);
  });

  it('can inspect small numbers for display while retaining product names/codes and the default reading', () => {
    const input = { reply: 'Model ZX-3 and Serum 7: 4 pieces, ready in 12 days, plus 2 extras.',
      productNames: ['Serum 7'], productCodes: ['ZX-3'], quote: { ...QUOTE, quantity: 4, leadTimeDays: 12 },
      theirTexts: ['I need 4 pieces'], heldQuantity: null };
    expect(readReply(input).lines).toEqual([{kind:'product',name:'Serum 7'}, {kind:'code',code:'ZX-3'}]);
    expect(readReply({...input, includeSmallFigures: true}).lines).toEqual([
      {kind:'product',name:'Serum 7'}, {kind:'code',code:'ZX-3'},
      {kind:'figure',value:4,source:'their_words',words:'4 pieces',customerText:'I need 4 pieces'}, {kind:'figure',value:12,source:'lead_time',words:'12 days'},
      {kind:'figure',value:2,source:'unsourced',words:'2'},
    ]);
    expect(readReply({...input, includeSmallFigures:true}).everyFigureSourced).toBe(false);
  });

  it('does not turn a small duration into a price or confuse equal quantities and days', () => {
    const input = {reply:'Ships in 5 days.',productNames:[],theirTexts:['5 pieces please'],heldQuantity:5,
      quote:{unitPrice:5,total:500,quantity:5,discountPct:0,leadTimeDays:30,moq:null}};
    expect(readReply(input).lines).toEqual([]);
    expect(readReply({...input,includeSmallFigures:true}).lines).toEqual([
      {kind:'figure',value:5,source:'unsourced',words:'5 days'},
    ]);
    expect(readReply({...input,reply:'5 pieces, ships in 5 days, $5 each.',includeSmallFigures:true}).lines).toEqual([
      {kind:'figure',value:5,source:'their_words',words:'5 pieces',customerText:'5 pieces please'},
      {kind:'figure',value:5,source:'unsourced',words:'5 days'},
      {kind:'figure',value:5,source:'price'},
    ]);
    expect(readReply({...input,quote:{...input.quote,quantity:100,leadTimeDays:5},reply:'5 pieces',theirTexts:['5 days please'],heldQuantity:null,includeSmallFigures:true}).lines)
      .toEqual([{kind:'figure',value:5,source:'unsourced',words:'5 pieces'}]);
  });

  it('says so when a figure has no source — and the card then does not claim every figure has one', () => {
    const r = readReply({ reply: 'It is $29 today.', productNames: [], quote: QUOTE, theirTexts: [], heldQuantity: null });
    expect(r.lines).toEqual([{ kind: 'figure', value: 29, source: 'unsourced' }]);
    expect(r.everyFigureSourced).toBe(false);
  });

  it('a figure the customer wrote is theirs; one the conversation holds is theirs too', () => {
    const r = readReply({ reply: 'Yes, 5,000 units by March.', productNames: [], quote: null, theirTexts: ['can you do 5000?'], heldQuantity: null });
    expect(r.lines).toEqual([{ kind: 'figure', value: 5000, source: 'their_words' }]);
    expect(readReply({ reply: 'For 800 units, yes.', productNames: [], quote: null, theirTexts: [], heldQuantity: 800 }).lines)
      .toEqual([{ kind: 'figure', value: 800, source: 'their_words' }]);
  });

  it('reads a second reading\'s disagreement from the stored turn, and nothing from anything else', () => {
    expect(differsOn({ agrees: { language: true, quantity: true, product: true, complaint: true, phase: true } })).toEqual([]);
    expect(differsOn({ agrees: { language: null, quantity: false, product: false, complaint: true, phase: true } })).toEqual(['product', 'quantity']);
    expect(differsOn(null)).toBeNull();
    expect(differsOn({ own: {} })).toBeNull();
  });
});

describe('a counted sentence takes its language\'s form (Intl.PluralRules)', () => {
  it('English two, Chinese one, Arabic six', () => {
    expect([1, 2].map((n) => tn('en', 'card.reasons.count', n))).toEqual(['1 reason', '2 reasons']);
    expect([1, 7].map((n) => tn('zh', 'card.reasons.count', n))).toEqual(['1 条依据', '7 条依据']);
    expect([1, 2, 3, 11, 100].map((n) => tn('ar', 'card.reasons.count', n)))
      .toEqual(['سبب واحد', 'سببان', '3 أسباب', '11 سببًا', '100 سبب']);
  });
});

describe('the card, drawn', () => {
  const base: ConversationDetail = {
    conversationId: 'c-1', buyer: 'Maya Rahman', country: 'GB', status: 'awaiting',
    product: { name: 'Rose Face Serum', nameZh: '玫瑰精华' }, quantity: 10,
    quote: { unitPrice: usd('34.9'), total: usd('349'), quantity: 10 }, order: null,
    messages: [{ direction: 'inbound', text: 'how much for 10 of the rose serum?', at: new Date('2026-09-29T09:58:00Z') }],
    pendingDraft: { draftId: 'd-1', draftText: 'The Rose Face Serum is $34.90 each, $349 for 10.', capability: 'quote' },
    ownership: 'AI', refusals: [], uncertainSends: [], handoffReasons: [], unheardReason: null, lastHumanAction: null,
    knowledgeUsed: ['Ships from Leeds'], rate: null, leadTimeBlocked: null, sampleAsked: null, proof: { quoteId: null, token: null },
    channel: 'instagram',
    reading: { intent: 'price_request', quantity: { value: 10, unit: 'bottles' }, language: 'en', differsOn: [], quote: QUOTE },
  };
  const card = (html: string) => html.slice(html.indexOf('id="approve"'), html.indexOf('</section>', html.indexOf('id="approve"')));

  it('2026-09-30 · a reply held for its language says which language, and why — in the owner\'s own words', () => {
    const held = (reason: 'disclosure_not_reviewed' | 'language_without_disclosure', language: string) =>
      ({ ...base, pendingDraft: { ...base.pendingDraft!, withheld: { reason, language } } });
    const es = withoutIsolates(card(renderConversationDetail(held('disclosure_not_reviewed', 'es'), 'en', NOW, null)));
    expect(es).toContain('<b>Needs you</b>');
    expect(es).toContain('does not send alone to customers writing in Spanish yet');
    const pt = withoutIsolates(card(renderConversationDetail(held('language_without_disclosure', 'pt'), 'zh', NOW, null)));
    expect(pt).toContain('目前没有葡萄牙语版的身份说明');
    const ar = withoutIsolates(card(renderConversationDetail(held('disclosure_not_reviewed', 'fr'), 'ar', NOW, null)));
    expect(ar).toContain('لا تُرسَل الردود باللغة الفرنسية دون موافقتك بعد');
    // a draft that waited only because its capability is in draft says nothing of the kind
    expect(card(renderConversationDetail(base, 'en', NOW, null))).not.toContain('writing in');
  });

  it('phase 2 · decision first: who drafted it and where it goes; the reply once; the acts; how it was read, last and closed', () => {
    const html = withoutIsolates(renderConversationDetail(base, 'en', NOW, null));
    const c = card(html);
    // The conversation redrawn (the owner, 2026-11-29: "just the logo everywhere"): a blush dot, not the seal.
    expect(c).toMatch(/<div class="top"><span class="as"><span class="cm cm-pic cm-16" data-mark="copilot" aria-hidden="true"><\/span> Your assistant drafted<\/span><span class="k">Instagram<\/span><\/div>/);
    // The plain "for 10" has no unit; inspection does not invent a unit or repeat unrelated evidence.
    expect(c).not.toContain('how much for 10 of the rose serum?');
    expect(html.split('how much for 10 of the rose serum?')).toHaveLength(2);
    expect(c).not.toContain('asked ·');
    // what was understood and how it was read: one quiet line under the acts, opening downward
    // Phase 9 (V1-222) — the line carries only what needs the owner: no count of reasons.
    expect(c).toMatch(/<details class="reading"><summary><span class="t">How your assistant read this<\/span>/);
    // Jury fix D5 — the figure nothing accounts for is a whole sentence above the answers, not a word in the fold.
    expect(c).toContain('<bdi class="fig">10</bdi> in <bdi>“$349 for 10”</bdi> is not in your records.');
    expect(c).not.toContain('No source for 10');
    expect(c).toContain('<bdi>a price question</bdi> · <bdi>Rose Face Serum</bdi> · <bdi>10\u00a0bottles</bdi> · <bdi>English</bdi>');
    expect(c).toContain('<span><bdi>$34.90</bdi></span><span>your price for <bdi class="pname">Rose Face Serum</bdi></span>');
    expect(c).toContain('<span><bdi>$349.00</bdi></span><span>the total, at your prices</span>');
    expect(c).toContain('<span><bdi>Ships from Leeds</bdi></span><span>something you taught</span>');
    expect(c).toContain('checked twice');
    expect(c.indexOf('class="acts"')).toBeLessThan(c.indexOf('class="reading"'));
    expect(c).toMatch(/Instagram takes replies until \d\d:\d\d tomorrow/);
    expect(html.split('The Rose Face Serum is $34.90 each')).toHaveLength(2);   // once, in the box
    // one filled button — the warmth pass: the deep fill of the act that answers a reply waiting for the owner; the rest outlined alike; no Edit (the box is always editable)
    expect(c.match(/class="btn send needs"/g)).toHaveLength(1);
    expect(c.replace(/<div class="fixes"[\s\S]*?<\/ul><\/div>/, '')).not.toContain(t('en', 'card.edit'));   // D5's Edit belongs to a warning
    expect(c).not.toContain('<label class="btn"');
    expect(c).not.toContain('quiet');
    expect(buttonsAndDoors(html)).toEqual([]);
  });

  it('phase 2 · the card stays in the page\'s order: it never docks over the transcript, and the box shows the whole draft', () => {
    const css = readFileSync(new URL('../../src/api/web/layout.ts', import.meta.url), 'utf8');
    const rules = css.split('}').filter((r) => /#approve\b/.test(r));
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r, r).not.toMatch(/position\s*:\s*(sticky|fixed|absolute)/);
    expect(css).toMatch(/\.approve textarea \{[^}]*field-sizing:content/);
    // where the browser cannot grow the box, it opens with rows enough for the draft at a phone's width
    expect(replyRows('Short.')).toBe(3);
    expect(replyRows('x'.repeat(200))).toBe(7);
    expect(replyRows('x'.repeat(2000))).toBe(10);
  });

  it('what made it wait is the card\'s state line, drawn before the rest', () => {
    const held = withoutIsolates(renderConversationDetail({ ...base, pendingDraft: { ...base.pendingDraft!, heldBecause: 'discount_needs_owner' } }, 'en', NOW, null));
    const c = card(held);
    expect(c).toMatch(/<p class="stateline" role="note"><span class="dot warn shape s-waiting" aria-hidden="true"><\/span> <b>Needs you<\/b> /);
    expect(c.indexOf('class="stateline"')).toBeLessThan(c.indexOf('<textarea'));
  });

  it('a figure nothing accounts for, and a second reading that differed, are said plainly', () => {
    const html = withoutIsolates(renderConversationDetail({
      ...base,
      pendingDraft: { ...base.pendingDraft!, draftText: 'Today only: $29.' },
      reading: { ...base.reading!, differsOn: ['product'] },
    }, 'en', NOW, null));
    const c = card(html);
    // Phase 9 (V1-220) — and where in the reply it stands.
    // The fix wave (w4-conversation-01) — "check this" is a question mark in ink, not the magenta ○ of waiting.
    expect(c).toContain('<span class="mk check" aria-hidden="true">?</span><span><bdi>29</bdi></span><span>no source found <bdi class="muted">Today only: $29.</bdi></span>');
    // Phase 9 (V1-222) — which figure, on the line itself.
    // B2-V01 groups the original warning nodes for the phone band; the exact warning still belongs to the
    // native summary and is visible without opening its evidence. Only the new grouping span changes this pin.
    // Jury fix D5 — said in a whole sentence above the answers, with its three ways; the fold's line no longer repeats it.
    expect(c).toContain('<bdi class="fig">29</bdi> in <bdi>“Today only: $29”</bdi> is not in your records.');
    expect(c).toContain('name="cut" value="figure:29"');
    expect(c).not.toContain('class="approval-warnings"');
    expect(c).toContain('a second, separate reading differed on the product');
  });

  it('phase 9 (V1-221) · a claim the reply makes is on the card, and says whether you confirmed it', () => {
    const draft = { ...base.pendingDraft!, draftText: 'All our lamps are CE certified.' };
    const no = card(withoutIsolates(renderConversationDetail({ ...base, pendingDraft: draft, claimsAllowed: [] }, 'en', NOW, null)));
    expect(no).toContain(t('en', 'card.source.claimUnconfirmed'));
    // Jury fix D5 — a whole sentence, and the strong button takes the claim out before it sends.
    expect(no).toContain('You have not confirmed <bdi>“CE certified”</bdi>.');
    // The claim is the whole reply: taking it out would leave nothing, so no button is the strong one.
    expect(no).not.toContain('value="cutsend"');
    const more = card(withoutIsolates(renderConversationDetail({ ...base, pendingDraft: { ...draft, draftText: 'Thanks for asking! All our lamps are CE certified.' }, claimsAllowed: [] }, 'en', NOW, null)));
    expect(more).toContain('<button class="btn send needs" type="submit" name="command" value="cutsend">Remove “CE certified” and send</button>');
    expect(no).toContain('value="send">Send as written</button>');
    const yes = card(withoutIsolates(renderConversationDetail({ ...base, pendingDraft: draft, claimsAllowed: ['certification:CE'] }, 'en', NOW, null)));
    expect(yes).toContain(t('en', 'card.source.claim'));
    expect(yes).not.toContain('Not confirmed by you');
  });

  it('phase 9 (V1-220) · a model code\'s number is shown in its words, so the owner sees where it came from', () => {
    const html = withoutIsolates(renderConversationDetail({
      ...base, pendingDraft: { ...base.pendingDraft!, draftText: 'Our sturdy model ZX-300 ships within a week.' },
    }, 'en', NOW, null));
    // a code that is not the product's own: its figure has no source, and the pointer keeps the code whole (w4-conversation-08)
    expect(card(html)).toMatch(/<span><bdi>300<\/bdi><\/span><span>no source found <bdi class="muted">[^<]*<span class="fig">ZX-300<\/span>[^<]*<\/bdi>/);
  });

  it('the fix wave (V1-220) · the product\'s own code is the code, not a figure: no "No source for 300"', () => {
    const html = withoutIsolates(renderConversationDetail({
      ...base, product: { ...base.product, sku: 'ZX-300' },
      pendingDraft: { ...base.pendingDraft!, draftText: 'Our sturdy model ZX-300 ships within a week.' },
    }, 'en', NOW, null));
    const c = card(html);
    expect(c).toContain(`<span class="mk" aria-hidden="true"><span class="shape s-ok" aria-hidden="true"></span></span><span><bdi>ZX-300</bdi></span><span>${t('en', 'card.source.code')}</span>`);
    expect(c).not.toContain('<bdi>300</bdi>');
    expect(c).not.toContain('No source for');
    // an import's made-up number is not the owner's code (CC-31): its figure stays a figure
    const made = card(withoutIsolates(renderConversationDetail({
      ...base, product: { ...base.product, sku: 'NEW-m1abcdef-3' },
      pendingDraft: { ...base.pendingDraft!, draftText: 'Our sturdy model ZX-300 ships within a week.' },
    }, 'en', NOW, null)));
    expect(made).toContain('<span><bdi>300</bdi></span>');
  });

  it('in Chinese and Arabic: the same card, the customer\'s words kept in their own direction, nobody gendered', () => {
    const zh = card(withoutIsolates(renderConversationDetail(base, 'zh', NOW, null)));
    expect(zh).toContain(t('zh', 'card.goes', { channel: 'Instagram' }));
    expect(zh).toContain('<bdi>问价</bdi> · <bdi>玫瑰精华</bdi>');
    expect(zh).not.toContain('条依据');
    const ar = card(withoutIsolates(renderConversationDetail(base, 'ar', NOW, null)));
    expect(ar).not.toContain('أسباب');
    expect(ar).toContain(t('ar', 'card.handToMe'));
    // the reply box takes the draft's own direction
    expect(ar).toMatch(/<textarea id="reply" name="edit" rows="\d+" dir="auto"/);
  });

  it('the page\'s other cards are states of the one card: a dot, the state\'s own words, then why and what to do', () => {
    const html = withoutIsolates(renderConversationDetail({
      ...base, unheardReason: 'transcription_failed',
      refusals: [{ outboundId: 'o-1', conversationId: 'c-1', buyer: 'Maya', reason: 'window_closed', at: NOW, origin: 'employee' }],
    }, 'en', NOW, null));
    expect(html).toContain(`<p class="stateline rf-h"><span class="dot warn shape s-waiting" aria-hidden="true"></span> <b>${t('en', 'unheard.title')}</b></p>`);
    expect(html).toContain(`<p class="stateline rf-h"><span class="dot bad shape s-failed" aria-hidden="true"></span> <b>${t('en', 'refused.title')}</b></p>`);
    expect(html).not.toContain('<h3 class="rf-h">');
  });

  it('CH5 · under two hours left in the window, the card says so first, with the time left in words', () => {
    const late = { ...base, messages: [{ ...base.messages[0]!, at: new Date(NOW.getTime() - (22 * 60 + 40) * 60_000) }] };
    const en = card(withoutIsolates(renderConversationDetail(late, 'en', NOW, null)));
    expect(en).toContain('<p class="stateline" role="note"><span class="dot warn shape s-waiting" aria-hidden="true"></span> <b>Closing soon</b> Instagram takes replies for 1 hour, 20 minutes more</p>');
    expect(en.indexOf('Closing soon')).toBeLessThan(en.indexOf('<textarea'));
    expect(card(withoutIsolates(renderConversationDetail(late, 'zh', NOW, null)))).toContain('Instagram 还能回复 1小时20分钟');
    // with the day still ahead, nothing to say about it but the time it closes
    expect(card(withoutIsolates(renderConversationDetail(base, 'en', NOW, null)))).not.toContain('Closing soon');
  });

  it('no turn on record (a fixture, an old conversation): the card still works, and claims nothing it cannot show', () => {
    const c = card(withoutIsolates(renderConversationDetail({ ...base, reading: null, knowledgeUsed: [] }, 'en', NOW, null)));
    // no reading of the message: no intent, no language, no second reading — only the product the conversation holds
    expect(c).toContain('<p class="und"><span class="k">Understood as:</span> <span><bdi>Rose Face Serum</bdi></span></p>');
    expect(c).not.toContain('checked twice');
    // …and the quote the page holds still sources its figures
    expect(c).toContain('<span><bdi>$34.90</bdi></span><span>your price for <bdi class="pname">Rose Face Serum</bdi></span>');
    expect(c).not.toContain('Not every figure');
    expect(c).toContain('name="command" value="send"');
  });
});
