import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { knownQuestion, KNOWN_QUESTIONS } from '../../src/advisor/answer.js';
import { answerConversation, type ConversationContext } from '../../src/advisor/conversation.js';
import { searchWords } from '../../src/advisor/reads.js';
import { advisorRoutes, renderAdvisor, type AdvisorIO } from '../../src/api/web/advisor.js';
import { renderCopilotPanel, costLine } from '../../src/api/web/copilotPanel.js';
import type { CopilotPanelView } from '../../src/api/web/conversationAdvisor.js';
import type { AdvisorModel } from '../../src/llm/ports.js';
import type { Db } from '../../src/db/client.js';
import { esc } from '../../src/api/web/layout.js';
import { t } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import type { MessageKey } from '../../src/core/owner/i18n/messages.js';
import { COPILOT_CALLS_A_DAY } from '../../src/db/allowance.js';

/**
 * Jury fixes, thread H (Copilot), PR 1 — H1, H2, H3. The rows (the ledger's two parts, the reads that search the
 * knowledge and past replies, a starting question answered with no model) are tests/integration/jury-h-copilot.test.ts.
 */

const read = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const untouchable = new Proxy({}, { get: (_t, p) => { throw new Error(`the database was touched: ${String(p)}`); } }) as unknown as Db;
const counting = (calls: string[]): AdvisorModel => ({
  recognise: async () => { calls.push('recognise'); return { pick: null, usage: { inputTokens: 1, outputTokens: 1 } }; },
  phrase: async () => { calls.push('phrase'); return { text: 'x', usage: { inputTokens: 1, outputTokens: 1 } }; },
});

describe('H2 (DESK-36) · the starting questions are answered from the records, without the model', () => {
  it('each starting question, in each of the five languages, is known; other questions are not', () => {
    for (const key of Object.keys(KNOWN_QUESTIONS)) {
      for (const l of LOCALES) {
        const words = t(l, key as MessageKey);
        expect(knownQuestion(words), `${l} ${key}`).toEqual(KNOWN_QUESTIONS[key]);
        // Typed with other spacing, case or punctuation: the same question.
        expect(knownQuestion(`  ${words.toUpperCase()}!! `), `${l} ${key} typed`).toEqual(KNOWN_QUESTIONS[key]);
      }
    }
    expect(knownQuestion('Who is waiting for me? And how much did we sell?')).toBeNull();
    expect(knownQuestion('what is our return policy')).toBeNull();
    expect(KNOWN_QUESTIONS['advisor.example.1']).toEqual({ entry: 'B1', period: null });
    expect(KNOWN_QUESTIONS['advisor.example.2']).toEqual({ entry: 'D1', period: 'month' });
    expect(KNOWN_QUESTIONS['advisor.example.3']).toEqual({ entry: 'C1', period: null });
  });

  it('the page\'s cards name their question; the route asks neither the allowance nor the model for it', async () => {
    const html = renderAdvisor('en');
    for (const k of ['advisor.example.1', 'advisor.example.2', 'advisor.example.3']) expect(html).toContain(`<input type="hidden" name="known" value="${k}">`);
    const calls: string[] = []; const asked: string[] = []; const spent: unknown[] = [];
    const io: AdvisorIO = {
      viewer: () => ({ businessId: '00000000-0000-4000-8000-000000000001', viewerId: 'p1' }), locale: () => 'en', page: (_r, x) => x.bodyHtml,
      db: untouchable, model: counting(calls),
      allowanceUsed: async () => { asked.push('allowance'); return true; }, spent: async (_b, s) => { spent.push(s); },
      memory: null, processor: () => 'X', provider: null, flashTo: (reply) => reply, takeFlash: () => null,
    };
    const handlers: Record<string, (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>> = {};
    const fake = { get: () => undefined, post: (p: string, _o: unknown, h: typeof handlers[string]) => { handlers[p] = h; } };
    let drawn = '';
    advisorRoutes(fake as unknown as FastifyInstance, { ...io, page: (_r, o) => { drawn = o.bodyHtml; return 'PAGE'; } });
    const reply = { redirect: () => reply, type: () => reply, send: () => reply };
    // The card's question, and the same words typed: the read runs (here, on a database that refuses it: "could not
    // look that up"), never the model, and the allowance is not asked — the answer costs nothing.
    for (const body of [{ q: t('en', 'advisor.example.1'), known: 'advisor.example.1' }, { q: 'how much did we sell this month' }]) {
      await handlers['/app/advisor']!({ body } as unknown as FastifyRequest, reply as unknown as FastifyReply);
      expect(drawn).toContain(esc(t('en', 'advisor.failed')));
    }
    expect(calls).toEqual([]); expect(asked).toEqual([]); expect(spent).toEqual([]);
    // An unknown key in the form is not trusted: the question goes the usual way (here, the allowance is used up).
    await handlers['/app/advisor']!({ body: { q: 'what are my competitors doing', known: 'nav.inbox' } } as unknown as FastifyRequest, reply as unknown as FastifyReply);
    expect(asked).toEqual(['allowance']); expect(calls).toEqual([]);
    expect(drawn).toContain(esc(t('en', 'advisor.allowanceUsed')));
  });

  it('beside a conversation, a starting question typed in its words asks no model', async () => {
    const calls: string[] = [];
    const c = { businessId: '00000000-0000-4000-8000-000000000001', conversationId: 'c', customerId: 'k', customerName: 'Maya', revision: 'r', assistantName: null, pendingDraftId: null, assignedTo: null,
      closed: false, messages: [], earlier: false, lastOrder: null, pricing: null } satisfies ConversationContext;
    const r = await answerConversation(c, t('en', 'advisor.example.3'), 'en', counting(calls), null,
      { db: untouchable, businessId: '00000000-0000-4000-8000-000000000001', viewerId: 'p1', now: new Date() });
    expect(calls).toEqual([]);
    expect(r.spent.llmCalls).toBe(0);
    expect(r.answer.kind).toBe('failed');
  });
});

describe('H3 (DESK-9) · Copilot spends its own allowance, and each answer says what it cost', () => {
  it('every Copilot spend is written as Copilot\'s part, and asks Copilot\'s allowance — never the assistant\'s', () => {
    const app = read('src/api/web/app.ts');
    expect(app).toContain('allowanceUsed: (businessId) => copilotAllowanceFor(deps.db, businessId).then((a) => a.used),');
    expect(app).toContain("spent: (businessId, u) => recordSpendAlone(deps.db, businessId, u, { turn: false, copilot: true }),");
    // The draft's translation for the person reading it.
    const translate = app.slice(app.indexOf("app.post('/app/inbox/:conversationId/translate'"), app.indexOf("app.post('/app/inbox/:conversationId/testing'"));
    expect(translate).toContain('copilotAllowanceOf(tx)');
    expect(translate).toContain('{ turn: false, copilot: true }');
    expect(translate).not.toMatch(/allowanceUsed\(/);
    for (const f of ['src/pipeline/suggestReply.ts', 'src/pipeline/askAsCustomer.ts']) {
      const s = read(f);
      expect(s, f).toContain('(await copilotAllowanceOf(tx)).used');
      expect(s, f).toContain('{ turn: false, copilot: true }');
      expect(s, f).not.toMatch(/allowanceUsed\(await allowanceOf/);
    }
    // The ledger: totals unchanged (rule 29), Copilot's part beside them; the assistant's allowance leaves it out.
    expect(read('src/db/usage.ts')).toContain('copilot_calls = u.copilot_calls + excluded.copilot_calls');
    const sqlText = read('migrations/0258_copilot_allowance.sql');
    expect(sqlText).toContain('greatest(coalesce(u.llm_calls, 0) - coalesce(u.copilot_calls, 0), 0)');
    expect(sqlText).toContain('create or replace function copilot_allowance_today()');
    expect(COPILOT_CALLS_A_DAY).toBe(200);
  });

  it('the line under an answer: nothing spent from the records, or how many credits, and what is left — in every language', () => {
    for (const l of LOCALES) {
      expect(costLine(l, { calls: 0, left: 198, cap: 200 })).toContain(esc(t(l, 'copilotCost.free', { left: '198', cap: '200' })));
      expect(costLine(l, { calls: 1, left: 197, cap: 200 })).toContain(esc(t(l, 'copilotCost.one', { left: '197', cap: '200' })));
      expect(costLine(l, { calls: 2, left: 195, cap: 200 })).toContain(esc(t(l, 'copilotCost.other', { n: '2', left: '195', cap: '200' })));
      // The used-up sentences say whose allowance it is, and that customers are still answered.
      expect(t(l, 'advisor.allowanceUsed'), l).toContain('Copilot');
      expect(t(l, 'inbox.tools.allowance.used'), l).toContain('Copilot');
    }
    const page = renderAdvisor('en', { asked: 'q', answer: { kind: 'fact', text: '', lines: ['a'], phrased: false } }, { cost: { calls: 0, left: 200, cap: 200 } });
    expect(page).toContain('class="cp-cost caption muted"');
  });
});

describe('H1 (DESK-7) · Copilot beside a conversation answers from the workspace, with sources, and can add to the reply', () => {
  const base: CopilotPanelView = {
    conversationId: 'c1', customerId: 'k', customerName: 'Maya', revision: 'r', allowance: 'available', asked: 'what is our return policy', intent: null,
    answer: { kind: 'fact', text: 'Returns are free within 30 days.', facts: [], reply: null, lines: ['Returns: free within 30 days'],
      sources: [{ label: 'Returns', href: '/app/knowledge' }, { label: 'Elsewhere', href: 'https://outside.invalid/' }], insert: 'Returns are free within 30 days.' },
    history: { threadHref: null, consent: false, processor: '' }, cost: { calls: 2, left: 198, cap: 200 },
  };
  it('the answer, its lines, where they come from (links inside the workspace only), "Add to reply", and its cost', () => {
    const html = renderCopilotPanel('en', base);
    expect(html).toContain('<ul class="cp-lines"><li><bdi>Returns: free within 30 days</bdi></li></ul>');
    expect(html).toContain(`<h3>${esc(t('en', 'inbox.tools.answerSources'))}</h3>`);
    expect(html).toContain('<a href="/app/knowledge"><bdi>Returns</bdi></a>');
    expect(html).not.toContain('outside.invalid');
    expect(html).toContain('<form class="cp-insert" data-copilot-insert><input type="hidden" name="text" value="Returns are free within 30 days." />');
    // Hidden until the script can put it in the box: without a script there is nothing to press.
    expect(html).toContain(`data-use-reply hidden>${esc(t('en', 'inbox.tools.addToReply'))}</button>`);
    expect(html).toContain(esc(t('en', 'copilotCost.other', { n: '2', left: '198', cap: '200' })));
    // Nothing here sends: no action, no draft, no conversation write.
    expect(html.slice(html.indexOf('cp-insert'), html.indexOf('</form>', html.indexOf('cp-insert')))).not.toContain('action=');
  });
  it('the script puts the words in the reply box and sends nothing', () => {
    const s = read('src/api/web/copilotScript.ts');
    expect(s).toContain("if (form.hasAttribute('data-copilot-insert')) {");
    expect(s).toContain('if (into) put(into, form.elements.text.value); else say(\'no-composer\');');
    const put = s.slice(s.indexOf('function put('), s.indexOf('function bodyOf('));
    expect(put).not.toMatch(/fetch|submit\(|requestSubmit/);
  });
  it('the pane routes among its own three asks and the workspace catalogue in one call; "this customer" is the one beside it', () => {
    const s = read('src/advisor/conversation.ts');
    expect(s).toContain('entries: [...catalogue, ...(workspace ? CATALOGUE.map((e) => ({ id: e.id, ask: e.ask })) : [])]');
    expect(s).toContain("const ABOUT_ONE: ReadonlySet<string> = new Set(['A3', 'A4', 'E6']);");
  });
  it('past replies are searched by the question\'s own words, never by the common ones', () => {
    expect(searchWords('What did we tell customers about returns?')).toEqual(['return']);
    expect(searchWords('Did we promise free shipping?')).toEqual(['promise', 'free', 'shipp']);
    expect(searchWords('¿Qué dijimos sobre el envío gratis?')).toEqual(['envío', 'grati']);
    expect(searchWords('who')).toEqual([]);
    expect(searchWords('退货政策是什么')).toEqual(['退货政策是什么']);
  });
});

describe('H4 (DESK-7) · a real summary, drafts for any request, and the reply box\'s own tools', () => {
  const chat = (): ConversationContext => ({ businessId: '00000000-0000-4000-8000-000000000001', conversationId: 'c', customerId: 'k', customerName: 'Maya',
    revision: 'r', assistantName: null, pendingDraftId: null, assignedTo: null, closed: false, earlier: false, lastOrder: null, pricing: null,
    messages: [{ id: 'm1', direction: 'inbound', text: 'Hi, is the rose serum good for dry skin? I need 2 bottles by Friday.', at: '2026-12-07T09:00:00Z' },
      { id: 'm2', direction: 'outbound', text: 'Yes, it suits dry skin.', at: '2026-12-07T09:05:00Z' }] });
  const phrasing = (text: string, calls: string[] = []): AdvisorModel => ({
    recognise: async () => { calls.push('recognise'); return { pick: null, usage: { inputTokens: 1, outputTokens: 1 } }; },
    phrase: async (i) => { calls.push(`phrase:${i.language}`); return { text, usage: { inputTokens: 10, outputTokens: 5 } }; },
  });

  it('the summary is written in the reader\'s language when Copilot may ask, and counted', async () => {
    const calls: string[] = [];
    const r = await answerConversation(chat(), 'x', 'fr', phrasing('Maya demande si le sérum convient aux peaux sèches et en veut 2 flacons.', calls), 'summarise_chat', null, true);
    expect(calls).toEqual(['phrase:French']);
    expect(r.answer.text).toBe('Maya demande si le sérum convient aux peaux sèches et en veut 2 flacons.');
    expect(r.answer.facts.length).toBeGreaterThan(0);           // the lines it rests on stay under it
    expect(r.spent.llmCalls).toBe(1);
  });

  it('a summary carrying a figure, a price or a percentage the chat does not is thrown away: the recap stands', async () => {
    for (const bad of ['Maya wants 3 bottles.', 'Maya was offered 10% off.', 'Maya will pay $40.']) {
      const r = await answerConversation(chat(), 'x', 'en', phrasing(bad), 'summarise_chat', null, true);
      expect(r.answer.text, bad).toBe(`${t('en', 'copilot.summary', { n: 2 })}`);
    }
  });

  it('with the allowance used (or no model) the recap is drawn and no model is asked', async () => {
    const calls: string[] = [];
    const r = await answerConversation(chat(), 'x', 'en', phrasing('anything', calls), 'summarise_chat', null, false);
    expect(calls).toEqual([]);
    expect(r.spent.llmCalls).toBe(0);
  });

  it('"Draft a reply" with no percentage goes to the assistant\'s own writer, in the customer\'s language', () => {
    const src = read('src/api/web/conversationAdvisor.ts');
    expect(src).toMatch(/answered\.intent === 'draft_reply'[\s\S]{0,200}copilot\.percentMissing[\s\S]{0,120}io\.suggest/);
    expect(read('src/api/web/app.ts')).toMatch(/conversationAdvisorRoutes\(app, \{\s*\.\.\.advisorIO, renderCopilotPanel, \.\.\.\(deps\.suggestReply \? \{ suggest: deps\.suggestReply \} : \{\}\)/);
  });

  it('a rewrite keeps exactly the figures, currencies and links typed, or it is thrown away', async () => {
    const { checkRewrite } = await import('../../src/advisor/rewrite.js');
    const typed = 'ok 2 bottles $34.90 each, ships 12/09 https://shop.example/x';
    expect(checkRewrite(typed, 'Of course! 2 bottles at $34.90 each, shipping on 12/09: https://shop.example/x', 'friendly').ok).toBe(true);
    expect(checkRewrite(typed, 'Of course! 2 bottles at $34.90 each with 10% off, shipping on 12/09: https://shop.example/x', 'friendly').ok).toBe(false);
    expect(checkRewrite(typed, 'Of course! 3 bottles at $34.90 each, shipping on 12/09: https://shop.example/x', 'friendly').ok).toBe(false);
    expect(checkRewrite(typed, 'Of course! 2 bottles at $34.90 each, shipping on 12/09.', 'short').ok).toBe(false);          // the link went
    expect(checkRewrite(typed, 'Bien sûr ! 2 flacons à 34,90 $ chacun, expédiés le 12/09 : https://shop.example/x', 'translate').ok).toBe(true);
    expect(checkRewrite('thanks, see you', 'Thank you so much, see you soon €', 'friendly').ok).toBe(false);
    expect(checkRewrite('thanks', '', 'expand').ok).toBe(false);
  });

  it('the reply box draws the five tools as submits of its own form, to the rewrite address; the route sends nothing', () => {
    const inbox = read('src/api/web/inbox.ts');
    expect(inbox).toContain("['friendly', 'short', 'formal', 'translate', 'expand'] as const");
    expect(inbox).toContain('/copilot/rewrite');
    const app = read('src/api/web/app.ts');
    const route = app.slice(app.indexOf("app.post('/app/conversations/:conversationId/copilot/rewrite'"), app.indexOf('S2 (Phase 5, item 19; 0196)'));
    expect(route).toContain('copilotAllowanceOf');
    expect(route).toContain('{ turn: false, copilot: true }');
    expect(route).toContain('checkRewrite(typed, done.text, action)');
    expect(route).not.toMatch(/outbound_messages|sendReply|enqueue|commitTurn|applyOwnerCommand/);
    for (const l of LOCALES) for (const a of ['friendly', 'short', 'formal', 'translate', 'expand']) expect(t(l, `copilot.rewrite.${a}` as MessageKey)).not.toBe('');
  });
});
