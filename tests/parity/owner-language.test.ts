import { describe, it, expect } from 'vitest';
import { usd } from '../../src/core/types/money.js';
import { STATUS, TERM, BANNED_OWNER_TERMS, HONEST_ABOUT_AI_KEYS, capabilityStatus } from '../../src/core/owner/vocabulary.js';
import { formatRmb, formatMoney, formatQtyZh, formatDateZh, formatWhenZh } from '../../src/core/owner/format.js';
import { messages, t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { computeQuote } from '../../src/core/commerce/quote.js';
import { parseOwnerReply } from '../../src/core/conversation/cards.js';
import { renderConversationDetail } from '../../src/api/web/inbox.js';
import { renderSplitInbox as renderInboxList } from '../../src/api/web/splitInbox.js';
import { everyScreen } from './employee-screens.js';
import { renderOperationsHome } from '../../src/api/web/operations.js';
import type { TodayData } from '../../src/api/web/today.js';
import { renderAnalytics } from '../../src/api/web/analytics.js';
import { product, tiers, policy } from './fixtures.js';
import { SHOPIFY_SCREEN_LABELS, withoutShopifyScreenLabels } from './shopify-screen-labels.js';

/**
 * M1's oldest rule: nothing we say to the owner is software talk.
 *
 * M34.8 — RE-POINTED. This file used to assert that rule against
 * `renderDailyDigest`, `renderPush` and `renderConversation`: three text-card
 * renderers superseded by the web app in Phase A–F and reachable from no
 * production entrypoint. The rule was being enforced against text no owner
 * would ever read, while the surfaces she DOES read were covered only where
 * some other test happened to look. Deleting those modules first would have
 * removed the product's oldest invariant with a green suite — the disease
 * applied to its own cure — so the rule moved first and the modules go next.
 *
 * It now binds two things instead of six fixtures:
 *   1. the ENTIRE i18n catalogue, in all three locales — every owner-facing
 *      string this product can emit, which is strictly more than any set of
 *      rendered examples could ever be; and
 *   2. the live rendered surfaces, which catches copy hardcoded into a page
 *      instead of going through the catalogue.
 *
 * The vocabulary, the number formats and the quote/approval cards are asserted
 * exactly as before: those modules are reachable and were never in question.
 */

const NOW = new Date('2026-07-17T11:30:00Z'); // 19:30 Beijing

/*
 * M34.11 — the quoteCard / approvalCard fixtures went with their renderers.
 * They were the last two text cards in LIVE_SURFACES; what remains there is
 * what an owner actually opens. The catalogue scan below is unaffected and is
 * the stronger half of this rule anyway: it covers every string the product can
 * emit, including the ones these cards never contained.
 */

/**
 * Whole-word for Latin terms, substring for CJK — unchanged from M1. Compiled once per term: flake 2c (PROGRESS) was
 * this file building a RegExp, a failure message and a full `expect()` for every key × every term — some 150,000
 * assertions a language, 1–1.7 s alone, past vitest's 5 s when the machine was busy.
 */
const matcherFor = (banned: string): ((lower: string) => boolean) => {
  const needle = banned.toLowerCase();
  if (!/^[a-z ]+$/.test(needle)) return (lower) => lower.includes(needle);
  const word = new RegExp(`\\b${needle}\\b`);
  return (lower) => word.test(lower);
};
const MATCHERS = BANNED_OWNER_TERMS.map((banned) => ({ banned, found: matcherFor(banned) }));
const bannedIn = (text: string): readonly string[] => {
  const lower = text.toLowerCase();
  return MATCHERS.filter((m) => m.found(lower)).map((m) => m.banned);
};

/* ── the rule, over every string we can say ──────────────────────────────── */

describe('M1 · no owner-facing string is software talk (the whole catalogue)', () => {
  for (const locale of LOCALES) {
    it(`${locale}: no message in the catalogue contains a banned term`, () => {
      const table = messages[locale];
      const found: string[] = [];
      for (const [key, value] of Object.entries(table)) {
        // The named exceptions: buyer-facing strings whose whole job is to say
        // that a machine wrote the reply. The rule is about owner-facing
        // software talk; see HONEST_ABOUT_AI_KEYS for why these are not that.
        if (HONEST_ABOUT_AI_KEYS.includes(key)) continue;
        for (const banned of bannedIn(withoutShopifyScreenLabels(key, value))) found.push(`"${banned}" in ${locale} ${key}: "${value}"`);
      }
      expect(found).toEqual([]);
    });
  }

  it('excepts only exact Shopify labels in their named keys, leaving other banned words visible', () => {
    for (const [key, phrases] of Object.entries(SHOPIFY_SCREEN_LABELS)) {
      const copy = messages.en[key as MessageKey];
      for (const phrase of phrases ?? []) {
        if (key === 'storeToken.token') {
          expect(phrase).toBe('Admin API access token');
          expect(copy).toBe(phrase);
        } else {
          expect(phrase).toMatch(/^“[^“”]+”$/);
        }
        expect(copy).toContain(phrase);
      }
      expect(bannedIn(withoutShopifyScreenLabels(key, `${copy} API`))).toContain('API');
    }
    expect(bannedIn(withoutShopifyScreenLabels('storeToken.refused.choose_one', 'Admin API access token'))).toContain('API');
    expect(bannedIn(withoutShopifyScreenLabels('another.key', '“Admin API access token”'))).toContain('API');
  });

  it('the scan itself finds a banned term: as a whole word in Latin, as a substring in Chinese', () => {
    const latin = BANNED_OWNER_TERMS.find((b) => /^[a-z ]+$/.test(b.toLowerCase()))!;
    const cjk = BANNED_OWNER_TERMS.find((b) => /\p{Script=Han}/u.test(b))!;
    expect(bannedIn(`Ask the ${latin} today`)).toContain(latin);
    expect(bannedIn(`Ask the x${latin}x today`)).not.toContain(latin);
    expect(bannedIn(`请问${cjk}吗`)).toContain(cjk);
  });

  it('the catalogue is complete — no locale falls back to English by omission', () => {
    const keys = Object.keys(messages.en) as MessageKey[];
    for (const locale of LOCALES) {
      for (const k of keys) {
        expect(messages[locale][k], `${locale} is missing ${k}`).toBeTruthy();
      }
    }
  });
});

/* ── the rule, over what the surfaces actually render ────────────────────── */

const emptyOps = renderOperationsHome({
  range: 'today',
  attention: { pendingApprovals: 2, handoffs: 1, ownerHandling: 0, blockedMessages: 1 },
  hasAttention: true,
  activity: { handled: 9, draftsCreated: 3, corrections: 1 },
  knowledge: { openGaps: 2, recentCorrections: 1, recentlyTaught: 4 },
  channel: { provider: 'meta', status: 'connected' }, budget: null,
}, 'zh', {
  now: new Date('2026-09-29T08:00:00Z'),
  needs: { total: 2, rows: [{
    conversationId: 'c1', buyer: 'Ahmed', country: 'AE', status: 'awaiting', needsAction: true,
    ownership: 'WAITING_HUMAN', heldBy: null, awaitingReview: false, handoffReason: 'human_requested',
    latestMessage: null, latestAt: new Date('2026-09-29T07:40:00Z'),
    product: { name: 'Canvas tote', nameZh: '帆布袋' }, quantity: 20000, unitPrice: null,
  }] },
  // The warmth run — the hero's faces and the day's three figures replace the last 24 hours and Coming up.
  handled: { total: 9, people: [{ conversationId: 'c9', clientId: '99999999-9999-4999-8999-999999999999', name: 'Ahmed', photo: null, word: 'quoted' }] },
  tally: { orders: 1, quotes: 3, afterHours: 2 },
  sending: ['whatsapp'],
} satisfies TodayData);

const inboxList = renderInboxList({
  filter: 'all', waitingCount: 2, blockedCount: 1,
  conversations: [{
    conversationId: 'c1', buyer: 'Ahmed', country: 'AE', status: 'awaiting',
    needsAction: true, ownership: 'AI', heldBy: null, awaitingReview: true, handoffReason: null,
    latestMessage: 'Can you quote 20000 pcs?', latestAt: NOW,
    product: { name: 'Canvas tote', nameZh: '帆布袋' }, quantity: 20000, unitPrice: usd('0.38'),
  }],
}, 'zh', NOW);

const conversationDetail = renderConversationDetail({
  conversationId: 'c1', buyer: 'Ahmed', country: 'AE', status: 'awaiting',
  product: { name: 'Canvas tote', nameZh: '帆布袋' }, quantity: 20000, quote: null, order: null,
  messages: [{ direction: 'inbound', text: 'Can you quote 20000 pcs?', at: NOW }],
  pendingDraft: { draftId: 'd1', draftText: 'For 20,000 pcs: $0.38/pc FOB Ningbo.', capability: 'quote' },
  ownership: 'AI', refusals: [], uncertainSends: [], handoffReasons: [], unheardReason: null,
  lastHumanAction: null, knowledgeUsed: [], rate: null, leadTimeBlocked: null, sampleAsked: null, proof: { quoteId: null, token: null },
}, 'zh', NOW, null);

const analytics = renderAnalytics({
  range: 'month', hasActivity: true,
  summary: { newClients: 4, activeConvos: 12, quotes: 3, orders: 1 },
  activity: { inbound: 12, replied: 9, waiting: 2 },
  commerce: { quotes: 3, orders: 1, deals: [{ status: 'confirmed', n: 1 }], totals: [usd('7300')] },
  employee: { handled: 9, waiting: 2, edits: 1 },
}, 'zh');

/**
 * A rendered page carries markup and a stylesheet; neither is read by the
 * owner. Strip both before scanning, or `<html lang=…>` and a CSS class fail a
 * vocabulary rule about human words.
 */
const ownerReads = (html: string): string =>
  html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]*>/g, ' ');

// Phase 7 — the landing and every screen it opens.
const employee = everyScreen({
  hireDate: NOW, knows: 14, stage: 'probation',
  canDo: [], needConfirm: ['quote', 'negotiate'],
  capabilities: [{ capability: 'quote', mode: 'draft', promotable: true }],
  growth: [{ kind: 'spotcheck_pass', capability: null, at: NOW }],
  promoted: false,
  conditions: [{ cond: 'passed_spotcheck', met: true }, { cond: 'learned_correction', met: false }],
  assistantNamed: true,
  spotChecks: [{
    id: 's1', capability: 'quote', conversationId: 'c1', askedAt: NOW,
    buyerMessage: 'Can you quote 20000 pcs?',
    reply: 'For 20,000 pcs: $0.38/pc FOB Ningbo.',
  }],
}, 'zh', null);

const LIVE_SURFACES: Record<string, string> = {
  employee,
  operations: emptyOps,
  inboxList,
  conversationDetail,
  analytics,
};

describe('M1 · no live surface renders software talk', () => {
  for (const [name, html] of Object.entries(LIVE_SURFACES)) {
    it(`${name}: contains no banned term`, () => {
      const text = ownerReads(html);
      expect(bannedIn(text), `banned terms found in ${name}`).toEqual([]);
    });
  }
});

/* ── the owner alerts (P3): the live replacement for renderPush ──────────── */

describe('M1 · an owner alert fits a lock screen and exists in every language', () => {
  /**
   * `renderPush` and its routing table lived in the deleted notifications.ts.
   * The live path is `pipeline/notify.ts`: a language-NEUTRAL alert code on the
   * queue, localized by `t()` at delivery. The KIND LIST IS THE WIRE TYPE'S —
   * transcribing it here is the bug this repo keeps paying for, so it is
   * derived from the notify copy keys instead.
   *
   * The routing rule the old test asserted (hot_lead → digest, never a push) is
   * NOT carried over, because the live product does push hot_lead: `alertKindFor`
   * returns it and the notify consumer sends it. Porting a rule the product no
   * longer follows would be inventing coverage, not preserving it.
   */
  const ALERT_KEYS = (Object.keys(messages.en) as MessageKey[])
    .filter((k) => k.startsWith('notify.'));

  /**
   * NOT CARRIED OVER: the old "≤60 columns" budget. That was a phone LOCK
   * SCREEN measurement for `renderPush`, and the live alert is a WhatsApp
   * message to the owner — a channel with no such limit. `notify.hot_lead` is
   * 71 columns in English today and is perfectly fine as a message.
   *
   * Transplanting the number would have invented a rule the product never
   * adopted; raising it to 72 to make the copy pass would have been choosing
   * the budget to fit the text. Neither is coverage. Whether an owner alert
   * deserves a length budget on WhatsApp is an open product question, flagged
   * rather than answered here.
   */
  it('there is at least one alert, and every one of them is a single line', () => {
    expect(ALERT_KEYS.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      for (const k of ALERT_KEYS) {
        const s = t(locale, k, { name: '小雅', buyer: 'Ahmed', when: '20 Sep' });
        expect(s.includes('\n'), `${locale} ${k} wraps`).toBe(false);
        expect(s.trim().length, `${locale} ${k} is empty`).toBeGreaterThan(4);
      }
    }
  });

  it('an alert never leaves a placeholder unfilled', () => {
    // CC-02a — the deletion alert names each request: whose, which kind, asked
    // and due when, and how many. `count` since CC-10: the error alert says how
    // many times, and how many more were held back — `renderOwnerAlert` fills
    // both, so the test does too.
    // G5 — an alert about a conversation links to it.
    // G1 — the operator's sign-up alerts name the workspace, its kind and country,
    // what it sells and its website.
    const base = { name: '小雅', buyer: 'Ahmed', when: '20 Sep', count: 3, url: 'https://app.nomidoes.com/app/inbox/x#latest',
      business: 'Atlas Trading', kind: 'Brand', country: 'AE', n: 1, sells: 'Leather bags', website: 'https://atlas.example',
      // G3 — the allowance alerts: how much is used, and when it renews.
      pct: 80, time: '08:00',
      // 0246 — the price of a customer past the plan's count, as the plan holds it.
      price: '$0.20',
      // G7 — a switch still on, on the daily list.
      flag: 'connections_off', who: 'everyone', since: '1 Oct',
      // G9 — the day's sign-up forms.
      forms: 5, used: 3,
      // G9 — where the cohort stands.
      workspaces: 12, practised: 7, replied: 4,
      // R5 — which replies stepped back, and why.
      caps: 'Quote and Negotiate', why: 'a spot check found a wrong price',
      // 0163 — one stepped back in one language: "Quote, in Arabic".
      cap: 'Quote', language: 'Arabic',
      // 0167 — production behind main: what runs, main's head, minutes, its first line.
      running: '2ecdad0', main: '531f934', minutes: 72, title: 'Merge pull request #362',
      // MAIL — yesterday's mail on the operator's list.
      codes: 12, alerts: 40, refused: 3,
      // KS5 — the installation's day against its ceiling.
      tokens: '20,400,000', calls: '9,120', maxTokens: '20,000,000', maxCalls: '20,000',
      // KS6 — an ask to connect a first channel, and the daily count.
      page: 'https://facebook.com/oudhouse', id: 'b0000000-0000-4000-8000-000000000001',
      // RET — the day a never-connected workspace goes.
      date: '31 Dec',
      // Phase 9 — the WhatsApp number an owner gave, and the address to write back to.
      number: '971505550101', email: 'owner@shop.example',
      // 0128 — the model provider's account: who, its words, how long, the end; the balance's figures.
      provider: 'DeepSeek', words: 'Insufficient Balance', hours: 6, until: '1 Oct 23:28',
      balance: 'CNY 7.21', floor: 'CNY 10.00', days: 2.5 };
    const deletion = { n: 3, business: 'Atlas Trading', what: 'One buyer', asked: '1 Sep', due: '1 Oct' };
    // CEIL — the Meta-errors alert names each workspace with the day's counts.
    const metaErrors = { n: 2, business: 'Atlas Trading', failed: 6, attempted: 10, errors: 'meta 401' };
    // 0217 — a failed backup names its run, its step and the job's words; a dead mailbox its address.
    const backupFailed = { step: 'uploading the copy', reason: 'upload', address: 'ops@example.com' };
    for (const locale of LOCALES) {
      for (const k of ALERT_KEYS) {
        const params = k.startsWith('notify.deletion_due') ? { ...base, ...deletion }
          : k.startsWith('notify.meta_errors') ? { ...base, ...metaErrors }
          : k.startsWith('notify.backup_failed') || k.startsWith('notify.mailbox_disconnected') ? { ...base, ...backupFailed } : base;
        expect(t(locale, k, params), `${locale} ${k}`).not.toContain('{');
      }
    }
  });
});

/* ── M1: vocabulary, unchanged (vocabulary.ts is reachable) ──────────────── */
describe('M1 · locked vocabulary', () => {
  it('the five canonical statuses are exactly the spec strings', () => {
    expect(Object.values(STATUS)).toEqual(['已处理', '等你审批', '学习中', '已晋升', '夜班中']);
  });

  it('capability status maps to canonical labels only', () => {
    expect(capabilityStatus('draft', false)).toBe('学习中');
    expect(capabilityStatus('auto', false)).toBe('已晋升');
    expect(capabilityStatus('auto', true)).toBe('夜班中');
  });

  it('the wire words the owner presses are the ones the parser reads', () => {
    // Was asserted against the deleted approval card. The live inbox posts the
    // same words as button VALUES, and parseOwnerReply reads them back — which
    // is the coupling that actually has to hold.
    expect(parseOwnerReply('发送').kind).toBe('approve');
    expect(parseOwnerReply('不回').kind).toBe('skip');
    expect(parseOwnerReply('收回').kind).toBe('revoke');
    expect(TERM.nightShift.length).toBeGreaterThan(0);
  });
});

/* ── M1: Chinese business formats, unchanged (format.ts is reachable) ────── */
describe('M1 · ￥, 万, GMT+8', () => {
  it('currency', () => {
    expect(formatRmb(1234.5)).toBe('￥1,234.50');
    expect(formatMoney(usd('7300'))).toBe('$7,300.00');
  });
  it('万-quantities the way owners say them', () => {
    expect(formatQtyZh(5000)).toBe('5000');
    expect(formatQtyZh(12000)).toBe('1.2万');
    expect(formatQtyZh(20000)).toBe('2万');
    expect(formatQtyZh(200000)).toBe('20万');
  });
  it('dates and relative times in Beijing time', () => {
    expect(formatDateZh(NOW, 'Asia/Shanghai')).toBe('7月17日 周五');
    expect(formatWhenZh(new Date('2026-07-17T01:15:00Z'), NOW, 'Asia/Shanghai')).toBe('今天09:15');
    expect(formatWhenZh(new Date('2026-07-16T15:40:00Z'), NOW, 'Asia/Shanghai')).toBe('昨晚23:40');
  });
  it('quantities render the way owners say them, wherever they appear', () => {
    // The 报价卡 assertions went with renderQuoteCard. formatQtyZh above is the
    // rule those lines were checking; the live inbox formats its quote line
    // through the i18n formatter, covered in inbox and locale tests.
    expect(formatQtyZh(20000)).toBe('2万');
  });
});
