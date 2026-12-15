import { describe, it, expect } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { hereOf, HERE_FOR_MODEL, HERE_FACTS, type HereKind } from '../../src/advisor/here.js';
import { pageFrom } from '../../src/api/web/helpTopics.js';
import { entryOf } from '../../src/advisor/catalogue.js';
import { READS } from '../../src/advisor/reads.js';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { anthropicAdvisorModel } from '../../src/llm/anthropic.js';

/**
 * Rule 189 (the owner, 2026-12-15) — Copilot knows the page it is opened from. The database side is held in
 * tests/integration/copilot-here.test.ts; this file holds the pure parts: every app page has a name, the model is
 * told the kind of page and never a record, and the prompt says what the page decides.
 */
const ID = '5b7c1e2a-0d3f-4a6b-9c8d-1e2f3a4b5c6d';

describe('rule 189 · which page Copilot is opened over', () => {
  it('every owner page the rail and the sections open is named (none falls through to "no page")', () => {
    const cases: readonly (readonly [string, HereKind, string | null])[] = [
      ['/app', 'today', null], ['/app/inbox', 'inbox', null], ['/app/conversations', 'inbox', null],
      ['/app/inbox/replies', 'replies', null], [`/app/inbox/${ID}`, 'conversation', ID], [`/app/conversations/${ID}`, 'conversation', ID],
      [`/app/inbox/${ID}/copilot`, 'conversation', ID],
      ['/app/customers', 'customers', null], [`/app/customers/${ID}`, 'customer', ID], [`/app/customers/${ID}/details`, 'customer', ID],
      ['/app/customers/orders', 'orders', null], [`/app/orders/${ID}`, 'order', ID], ['/app/customers/outreach', 'followUps', null],
      ['/app/customers/feedback', 'feedback', null], ['/app/customers/samples', 'samples', null], ['/app/customers/labels', 'customers', null],
      ['/app/products', 'products', null], [`/app/products/${ID}`, 'product', ID], ['/app/products/add', 'products', null],
      ['/app/calendar', 'calendar', null], ['/app/results', 'results', null], ['/app/analytics', 'results', null],
      ['/app/alerts', 'alerts', null], ['/app/search', 'search', null], ['/app/help', 'help', null],
      ['/app/assistant/ask', 'copilot', null], ['/app/assistant/ask/panel', 'copilot', null], ['/app/knowledge', 'knowledge', null],
      ['/app/assistant/knowledge', 'knowledge', null], ['/app/assistant/practice', 'practice', null], ['/app/assistant', 'assistant', null],
      ['/app/books', 'books', null], ['/app/books/invoices', 'invoices', null], [`/app/books/invoices/${ID}`, 'invoice', ID],
      ['/app/books/spending', 'spending', null], ['/app/books/bank', 'bank', null], ['/app/books/reports', 'booksReports', null],
      ['/app/books/year-end', 'booksOther', null], ['/app/settings', 'settings', null], ['/app/settings/business/terms', 'settings', null],
      ['/app/channels', 'settings', null], [`/app/team/${ID}`, 'team', null], ['/app/get-started', 'setup', null],
    ];
    for (const [path, kind, id] of cases) expect(hereOf(pageFrom(path)), path).toEqual({ kind, id });
  });

  it('an id is a record only when it is one (a UUID), and it is read lower case; anything but an owner page is no page', () => {
    expect(hereOf(`/app/customers/${ID.toUpperCase()}`)).toEqual({ kind: 'customer', id: ID });
    expect(hereOf('/app/customers/not-an-id')).toEqual({ kind: 'customers', id: null });
    expect(hereOf(pageFrom('https://elsewhere.example/app'))).toBeNull();
    expect(hereOf(pageFrom('/login'))).toBeNull();
    expect(hereOf(null)).toBeNull();
  });

  it('every page has a name in all five languages, and what the model is told carries no id, name or figure', () => {
    for (const kind of Object.keys(HERE_FOR_MODEL) as HereKind[]) {
      for (const [lang, table] of Object.entries(messages)) expect(table[`here.page.${kind}` as MessageKey], `${lang} ${kind}`).toBeTruthy();
      expect(HERE_FOR_MODEL[kind]).not.toMatch(/\d|\{/);
    }
  });

  it('each page\'s facts come from a read that exists, and P1 is a catalogue entry with its own read', () => {
    for (const f of Object.values(HERE_FACTS)) expect(READS[f!.entry], f!.entry).toBeTypeOf('function');
    expect(entryOf('P1')?.kind).toBe('new');
    expect(READS['P1']).toBeTypeOf('function');
  });

  it('the routing prompt names the page and what it decides, and only when there is one', async () => {
    const systems: string[] = [];
    const client = { messages: { create: async (req: { system: string }) => {
      systems.push(req.system);
      return { content: [{ type: 'text', text: '{"id":"P1","period":null,"customer":null,"product":null,"reference":null}' }], usage: { input_tokens: 1, output_tokens: 1 }, model: 'm', stop_reason: 'end_turn' };
    } } } as unknown as Anthropic;
    const m = anthropicAdvisorModel(client, 'm');
    const picked = await m.recognise({ question: 'how many are there?', entries: [{ id: 'P1', ask: 'page' }], page: HERE_FOR_MODEL.products });
    expect(picked.pick?.id).toBe('P1');
    expect(systems[0]).toContain(`The owner is looking at this page while asking: ${HERE_FOR_MODEL.products}.`);
    expect(systems[0]).toContain('P1 is ONLY for a question about the page as a whole');
    expect(systems[0]).toContain('Never pick P1 for a question about');
    await m.recognise({ question: 'how many are there?', entries: [{ id: 'P1', ask: 'page' }] });
    expect(systems[1]).not.toContain('looking at this page');
  });
});
