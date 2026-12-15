import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import {
  GRACE_MS, OwnKeyHeld, asWorkspace, keyBook, keyFailureOf, keyShapeOk, lastFour, ownKeyClient, ownKeyEmbeddings,
  ownKeyTranscriber, transcriptionFailureOf, routeFor, tryOwnKey, workspaceOfCall, type BookEntry, type KeyBook,
} from '../../src/llm/ownKey.js';
import { modelOf } from '../../src/llm/provider.js';
import { renderBilling, ownKeySection, OWN_KEY_ACTION, OWN_KEY_REMOVE_ACTION, type BillingView } from '../../src/api/web/billing.js';
import { plansFor, type Plan } from '../../src/db/billing.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { renderOwnerAlert } from '../../src/pipeline/notify.js';

/**
 * Rule 192 (0285) — a workspace answers on its own OpenAI or Anthropic account (the owner, 2026-12-15), and when the
 * key fails, Nomi's own account covers it for 24 hours, then its replies wait for a person (the owner's pick).
 * The table, the book's read and the Billing routes over Postgres: tests/integration/own-key.test.ts.
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const OPENAI_KEY = `sk-proj-${'a'.repeat(40)}wxyz`;
const ANTHROPIC_KEY = `sk-ant-api03-${'b'.repeat(40)}`;
const NOW = Date.parse('2026-12-15T08:00:00Z');
const B = '00000000-0000-4000-8000-0000000000b1';

const entry = (over: Partial<BookEntry> = {}): BookEntry =>
  ({ provider: 'anthropic', key: ANTHROPIC_KEY, failingSince: null, ownKeyPlan: false, ...over });

/** A client of Nomi's that records what it was asked. */
function nomiFake() {
  const asked: Record<string, unknown>[] = [];
  const client = { messages: { create: async (params: Record<string, unknown>) => { asked.push(params); return { content: [{ type: 'text', text: 'nomi' }] }; } } } as unknown as Anthropic;
  return { client, asked };
}

/** Their company, at Anthropic's own address: answers, or fails with a status, as told. */
function theirs(status: () => number) {
  const calls: { url: string; key: string | null; body: Record<string, unknown> }[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), key: headers.get('x-api-key'), body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> });
    const s = status();
    if (s === 200) {
      return new Response(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
        content: [{ type: 'text', text: 'theirs' }], stop_reason: 'end_turn', usage: { input_tokens: 3, output_tokens: 1 } }),
      { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const type = s === 401 ? 'authentication_error' : s === 429 ? 'rate_limit_error' : s === 400 ? 'invalid_request_error' : 'api_error';
    return new Response(JSON.stringify({ type: 'error', error: { type, message: 'no' } }), { status: s, headers: { 'content-type': 'application/json' } });
  };
  return { fetch, calls };
}

/** A book in memory, with what it reported. */
function memoryBook(e: BookEntry | null) {
  const reported: string[] = [];
  const book = keyBook({
    load: async () => [], open: (s) => s,
    report: { failed: async (b, why) => { reported.push(`failed:${b}:${why}`); }, answered: async (b) => { reported.push(`answered:${b}`); } },
    clock: () => NOW, log: () => undefined,
  });
  if (e) book.put(B, e);
  return { book, reported };
}

const ask = (c: Anthropic) => (c.messages.create as unknown as (p: Record<string, unknown>) => Promise<{ content: { text: string }[] }>)(
  { model: 'gpt-6-luna', max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] });

describe('rule 192 · the key itself', () => {
  it('each company\'s secret key shape; no spaces; only the last four are ever shown', () => {
    expect(keyShapeOk('openai', OPENAI_KEY)).toBe(true);
    expect(keyShapeOk('anthropic', ANTHROPIC_KEY)).toBe(true);
    expect(keyShapeOk('openai', ANTHROPIC_KEY)).toBe(false);
    expect(keyShapeOk('anthropic', OPENAI_KEY)).toBe(false);
    expect(keyShapeOk('openai', 'sk-short')).toBe(false);
    expect(keyShapeOk('openai', `${OPENAI_KEY} `)).toBe(false);
    expect(lastFour(OPENAI_KEY)).toBe('wxyz');
  });

  it('a failure is the key\'s (refused, no credit, limited, no such model), the company\'s moment, or our request', () => {
    expect(keyFailureOf({ kind: 'auth', status: 401 })).toBe('refused');
    expect(keyFailureOf({ kind: 'billing', status: 429, words: 'insufficient_quota' })).toBe('no_credit');
    expect(keyFailureOf({ kind: 'rate_limited', status: 429 })).toBe('limited');
    expect(keyFailureOf({ kind: 'other', status: 404 })).toBe('other');
    expect(keyFailureOf({ kind: 'other', status: 400 })).toBe('ours');
    expect(keyFailureOf({ kind: 'timeout' })).toBeNull();
    expect(keyFailureOf({ kind: 'server', status: 500 })).toBeNull();
  });
});

describe('rule 192 · where a call goes (the owner\'s pick: 24 hours on Nomi\'s account, then it waits)', () => {
  it('no line: Nomi; a key: theirs, Nomi behind it; failing under 24 hours: still covered; past them: not', () => {
    expect(routeFor(null, NOW)).toEqual({ kind: 'nomi' });
    expect(routeFor(entry(), NOW)).toEqual({ kind: 'own', provider: 'anthropic', key: ANTHROPIC_KEY, thenNomi: true });
    expect(routeFor(entry({ failingSince: new Date(NOW - GRACE_MS + 60_000) }), NOW)).toMatchObject({ kind: 'own', thenNomi: true });
    expect(routeFor(entry({ failingSince: new Date(NOW - GRACE_MS) }), NOW)).toMatchObject({ kind: 'own', thenNomi: false });
  });
  it('on the own-key plan with no key: held at once; on Nomi\'s plan with none: Nomi', () => {
    expect(routeFor(entry({ key: null, provider: null, ownKeyPlan: true }), NOW)).toEqual({ kind: 'held' });
    expect(routeFor(entry({ key: null, provider: null }), NOW)).toEqual({ kind: 'nomi' });
  });
  it('the workspace is the open transaction\'s, else the one named, else none', () => {
    expect(workspaceOfCall()).toBeUndefined();
    expect(asWorkspace(B, () => workspaceOfCall())).toBe(B);
  });
});

describe('rule 192 · the one client', () => {
  it('a workspace with no key is Nomi\'s, untouched', async () => {
    const nomi = nomiFake(); const { book } = memoryBook(null); const co = theirs(() => 200);
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: co.fetch });
    expect((await asWorkspace(B, () => ask(c))).content[0]!.text).toBe('nomi');
    expect(co.calls).toHaveLength(0);
    // And with no workspace at all.
    expect((await ask(c)).content[0]!.text).toBe('nomi');
  });

  it('a workspace with a key is answered on it: their address, their key, their model, marked as theirs', async () => {
    const nomi = nomiFake(); const { book, reported } = memoryBook(entry()); const co = theirs(() => 200);
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: co.fetch });
    const a = await asWorkspace(B, () => ask(c));
    expect(a.content[0]!.text).toBe('theirs');
    expect(modelOf(a, 'gpt-6-luna')).toBe('claude-haiku-5-5');
    expect(co.calls).toHaveLength(1);
    expect(co.calls[0]!.url).toContain('https://api.anthropic.com');
    expect(co.calls[0]!.key).toBe(ANTHROPIC_KEY);
    expect(co.calls[0]!.body['model']).toBe('claude-haiku-5-5');
    expect(nomi.asked).toHaveLength(0);
    expect(reported).toEqual([]);
  });

  it('their key refused: the grace starts, the owner\'s sweep will tell, and Nomi answers this call', async () => {
    const nomi = nomiFake(); const { book, reported } = memoryBook(entry()); const co = theirs(() => 401);
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: co.fetch });
    expect((await asWorkspace(B, () => ask(c))).content[0]!.text).toBe('nomi');
    expect(reported).toEqual([`failed:${B}:refused`]);
    expect(book.entry(B)?.failingSince?.getTime()).toBe(NOW);
    // Asked once, no retries of theirs: Nomi's account is the retry.
    expect(co.calls).toHaveLength(1);
  });

  it('past the 24 hours: their key is still tried first, and its failure holds the call (never Nomi\'s, never a raw error)', async () => {
    const nomi = nomiFake(); const { book } = memoryBook(entry({ failingSince: new Date(NOW - GRACE_MS - 1) }));
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: theirs(() => 401).fetch });
    await expect(asWorkspace(B, () => ask(c))).rejects.toBeInstanceOf(OwnKeyHeld);
    expect(nomi.asked).toHaveLength(0);
  });

  it('past the 24 hours and the key works again: answered on it, and the failing ends', async () => {
    const nomi = nomiFake(); const { book, reported } = memoryBook(entry({ failingSince: new Date(NOW - GRACE_MS - 1) }));
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: theirs(() => 200).fetch });
    expect((await asWorkspace(B, () => ask(c))).content[0]!.text).toBe('theirs');
    expect(reported).toEqual([`answered:${B}`]);
    expect(book.entry(B)?.failingSince).toBeNull();
  });

  it('their company\'s bad moment (a 500) is covered by Nomi and does not start the grace; a 400 is ours and thrown', async () => {
    const nomi = nomiFake(); const { book, reported } = memoryBook(entry());
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: theirs(() => 500).fetch });
    expect((await asWorkspace(B, () => ask(c))).content[0]!.text).toBe('nomi');
    expect(reported).toEqual([]);
    const bad = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: theirs(() => 400).fetch });
    await expect(asWorkspace(B, () => ask(bad))).rejects.not.toBeInstanceOf(OwnKeyHeld);
  });

  it('the own-key plan with no key: held, nothing asked anywhere', async () => {
    const nomi = nomiFake(); const { book } = memoryBook(entry({ key: null, provider: null, ownKeyPlan: true })); const co = theirs(() => 200);
    const c = ownKeyClient({ nomi: nomi.client, book, clock: () => NOW, fetch: co.fetch });
    await expect(asWorkspace(B, () => ask(c))).rejects.toBeInstanceOf(OwnKeyHeld);
    expect(nomi.asked).toHaveLength(0);
    expect(co.calls).toHaveLength(0);
  });

  it('the test call before saving: answered, or why not', async () => {
    expect(await tryOwnKey('anthropic', ANTHROPIC_KEY, theirs(() => 200).fetch)).toEqual({ ok: true });
    expect(await tryOwnKey('anthropic', ANTHROPIC_KEY, theirs(() => 401).fetch)).toEqual({ ok: false, why: 'refused' });
    expect(await tryOwnKey('anthropic', ANTHROPIC_KEY, theirs(() => 429).fetch)).toEqual({ ok: false, why: 'limited' });
    expect(await tryOwnKey('anthropic', ANTHROPIC_KEY, theirs(() => 503).fetch)).toEqual({ ok: false, why: 'unreachable' });
  });
});

describe('rule 192 · the book', () => {
  it('reads every line, opens each key, and keeps the last book when a read fails', async () => {
    let fail = false;
    const book: KeyBook = keyBook({
      load: async () => { if (fail) throw new Error('down'); return [{ businessId: B, provider: 'openai', sealed: 'S', failingSince: null, ownKeyPlan: true }]; },
      open: (s) => (s === 'S' ? OPENAI_KEY : null),
      report: { failed: async () => undefined, answered: async () => undefined }, log: () => undefined,
    });
    await book.refresh();
    expect(book.entry(B)).toEqual({ provider: 'openai', key: OPENAI_KEY, failingSince: null, ownKeyPlan: true });
    fail = true;
    await book.refresh();
    expect(book.entry(B)?.key).toBe(OPENAI_KEY);
    book.put(B, null);
    expect(book.entry(B)).toBeNull();
  });
});

describe('rule 192 · search meanings and voice notes on their OpenAI key', () => {
  it('their OpenAI key where it works; Nomi\'s otherwise (an Anthropic key, a failing key, or theirs gave nothing)', async () => {
    const used: string[] = [];
    const nomi = { embedMany: async () => { used.push('nomi'); return { vectors: [], inputTokens: 0 }; } };
    const make = (key: string) => ({ embedMany: async () => { used.push(key === OPENAI_KEY ? 'theirs' : 'other'); return key === OPENAI_KEY ? { vectors: [], inputTokens: 1 } : null; } });
    for (const [e, want] of [
      [entry({ provider: 'openai', key: OPENAI_KEY }), ['theirs']],
      [entry(), ['nomi']],
      [entry({ provider: 'openai', key: OPENAI_KEY, failingSince: new Date(NOW) }), ['nomi']],
      [entry({ provider: 'openai', key: 'sk-other' }), ['other', 'nomi']],
    ] as const) {
      used.length = 0;
      const { book } = memoryBook(e);
      await asWorkspace(B, () => ownKeyEmbeddings({ nomi, book, make }).embedMany(['x']));
      expect(used).toEqual(want);
    }
  });
  it('voice notes: their OpenAI key hears it, even with no ear of Nomi\'s; an Anthropic key leaves it to Nomi\'s', async () => {
    const audio = { base64: '', mediaType: 'audio/ogg' };
    const nomi = async () => ({ ok: true as const, text: 'nomi', language: null });
    const mine = () => async () => ({ ok: true as const, text: 'theirs', language: null });
    const { book } = memoryBook(entry({ provider: 'openai', key: OPENAI_KEY }));
    const t = ownKeyTranscriber({ nomi, book, make: mine, clock: () => NOW });
    expect(await asWorkspace(B, () => t(audio))).toMatchObject({ text: 'theirs' });
    expect(await t(audio)).toMatchObject({ text: 'nomi' });
    const alone = ownKeyTranscriber({ nomi: undefined, book, make: mine, clock: () => NOW });
    expect(await asWorkspace(B, () => alone(audio))).toMatchObject({ text: 'theirs' });
    expect(await alone(audio)).toMatchObject({ ok: false });
    const anth = memoryBook(entry());
    expect(await asWorkspace(B, () => ownKeyTranscriber({ nomi, book: anth.book, make: mine, clock: () => NOW })(audio))).toMatchObject({ text: 'nomi' });
  });
  it('voice notes keep the 24 hours: a refused key is recorded and Nomi\'s ear stands in; past them the note waits', async () => {
    const audio = { base64: '', mediaType: 'audio/ogg' };
    const nomi = async () => ({ ok: true as const, text: 'nomi', language: null });
    const refused = () => async () => ({ ok: false as const, retryable: false, error: 'transcription 401 invalid_api_key' });
    const fresh = memoryBook(entry({ provider: 'openai', key: OPENAI_KEY }));
    const t = ownKeyTranscriber({ nomi, book: fresh.book, make: refused, clock: () => NOW });
    expect(await asWorkspace(B, () => t(audio))).toMatchObject({ text: 'nomi' });
    expect(fresh.reported).toEqual([`failed:${B}:refused`]);
    const old = memoryBook(entry({ provider: 'openai', key: OPENAI_KEY, failingSince: new Date(NOW - GRACE_MS - 1) }));
    let heard = 0;
    const late = ownKeyTranscriber({ nomi: async () => { heard += 1; return { ok: true as const, text: 'nomi', language: null }; },
      book: old.book, make: refused, clock: () => NOW });
    expect(await asWorkspace(B, () => late(audio))).toMatchObject({ ok: false, error: 'own key held' });
    expect(heard).toBe(0);
    expect(transcriptionFailureOf('transcription 429 insufficient_quota')).toBe('no_credit');
    expect(transcriptionFailureOf('transcription 429 rate_limit_exceeded')).toBe('limited');
    expect(transcriptionFailureOf('transcription 503')).toBeNull();
    expect(transcriptionFailureOf('unsupported audio: audio/x')).toBeNull();
  });
});

describe('rule 192 · Billing', () => {
  const base: BillingView = {
    configured: false, plans: [], people: 1, assistants: 1, returned: null,
    state: { billed: false } as unknown as BillingView['state'],
  };
  it('no form where a key cannot be sealed; the form, the companies and a password field where it can', () => {
    expect(ownKeySection(base, 'en')).toBe('');
    const html = renderBilling({ ...base, ownKeyOffered: true, ownKey: null }, 'en', null);
    expect(html).toContain('id="own-key"');
    expect(html).toContain(`action="${OWN_KEY_ACTION}"`);
    expect(html).toContain('type="password"');
    expect(html).toContain('value="openai"');
    expect(html).toContain('value="anthropic"');
    expect(html).toContain(messages.en['ownKey.value.nomi']);
    expect(html.match(/id="own-key"/g)).toHaveLength(1);
    expect(html).not.toContain(OWN_KEY_REMOVE_ACTION);
  });
  it('a key saved: its company and last four, never more; the way back to Nomi\'s; a failing key says until when', () => {
    const now = new Date(NOW);
    const k = { provider: 'openai' as const, last4: 'wxyz', setAt: now, checkedAt: now, failingSince: null, failure: null };
    const html = ownKeySection({ ...base, ownKeyOffered: true, ownKey: k, now }, 'en');
    expect(html).toContain('Your OpenAI account, key ending wxyz');
    expect(html).toContain(OWN_KEY_REMOVE_ACTION);
    expect(html).not.toContain('own-key-failing');
    const failing = ownKeySection({ ...base, ownKeyOffered: true, ownKey: { ...k, failingSince: new Date(NOW - 60_000), failure: 'no_credit' }, now }, 'en');
    expect(failing).toContain('own-key-failing');
    expect(failing).toContain('the account is out of credit');
    const held = ownKeySection({ ...base, ownKeyOffered: true, ownKey: { ...k, failingSince: new Date(NOW - GRACE_MS - 1), failure: 'refused' }, now }, 'en');
    expect(held).toContain('New messages wait for you until it works again');
  });
  it('plans: with a key, the own-key plans when there are any; without one, the others', () => {
    const p = (id: string, ownKey: boolean): Plan => ({ id, name: id, amountMinor: 100, currency: 'usd', period: 'month', customersAMonth: 300,
      seats: null, assistants: null, stripePriceId: `price_${id}xxxxxx`, extraAmountMinor: null, ownKey });
    expect(plansFor([p('std', false), p('own', true)], true).map((x) => x.id)).toEqual(['own']);
    expect(plansFor([p('std', false), p('own', true)], false).map((x) => x.id)).toEqual(['std']);
    expect(plansFor([p('std', false)], true).map((x) => x.id)).toEqual(['std']);
  });
  it('every language has every word; the alert says the company, why and until when', () => {
    const keys = Object.keys(messages.en).filter((k) => k.startsWith('ownKey.') || k.startsWith('notify.own_key_failing') || k === 'takeover.reason.own_key_failed');
    expect(keys.length).toBeGreaterThan(25);
    for (const l of LOCALES) for (const k of keys) expect((messages[l] as Record<string, string>)[k], `${l} ${k}`).toBeTruthy();
    const words = renderOwnerAlert('en', 'own_key_failing', null, { ownKey: { provider: 'anthropic', failure: 'refused', since: new Date(NOW) }, zone: 'UTC' });
    expect(words).toContain('Anthropic');
    expect(words).toContain('the key was refused');
  });
});

describe('rule 192 · the wiring', () => {
  it('every model client is the one client; the probe stays Nomi\'s; the job and the request name their workspace', () => {
    const worker = src('src/worker/main.ts');
    expect(worker).toContain('ownKeyClient({ nomi: nomiModelClient(observe), book: ownKeys })');
    expect(worker).toContain('const res = await nomiProbe.messages.create({');
    expect(worker).toContain('asWorkspace(job.data.businessId, () => onInbound(job))');
    expect(worker).toContain("{ kind: 'own_key_failed' }");
    expect(src('src/api/web/app.ts')).toContain('asViewer(personOf(s).id, () => asWorkspace(s.businessId, done))');
    expect(src('src/main.ts')).toContain('ownKeyEmbeddings({ nomi: meanings, book: ownKeys })');
    // The key is never logged by the route that receives it.
    const route = src('src/api/web/routesBilling.ts');
    const save = route.slice(route.indexOf('app.post(OWN_KEY_ACTION'), route.indexOf('app.post(OWN_KEY_REMOVE_ACTION'));
    expect(save).not.toMatch(/log\.(info|warn|error)/);
    expect(save).toContain('encryptSecret(key, deps.credentialKey)');
  });
});

describe('rule 192 · work outside a tenant transaction names its workspace', () => {
  it('the team groups\' questions, recaps and writes go on the workspace\'s own key', () => {
    const s = src('src/teamGroups/handle.ts');
    expect(s).toContain('asWorkspace(bid, () => answerFollowUp(');
    expect(s).toContain('asWorkspace(bid, () => p.model.recap(');
    expect(s).toContain('asWorkspace(bid, () => p.model.understand(');
  });
});
