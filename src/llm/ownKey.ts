import { AsyncLocalStorage } from 'node:async_hooks';
import type Anthropic from '@anthropic-ai/sdk';
import { classifyProviderFailure, type ProviderFailure } from './providerFailure.js';
import { llmClient, markAnsweredBy, requestExtrasFor, type LlmProvider } from './provider.js';
import { openAiEmbeddings, type EmbeddingProvider } from './embed.js';
import { whisperTranscriber, type Transcriber, type TranscriptResult } from './transcribe.js';
import { openTenantId } from '../db/client.js';

/**
 * Rule 192 (0285) — A WORKSPACE ANSWERS ON ITS OWN OPENAI OR ANTHROPIC ACCOUNT (the owner, 2026-12-15).
 *
 * The owner of a workspace may give the secret key of their own OpenAI or Anthropic account; their plan then costs
 * less. Every model call made for that workspace goes to their account: replies, Copilot, translations, photos, pages
 * read, and (OpenAI only) search meanings and voice notes. Every other workspace is answered on Nomi's own account,
 * exactly as before.
 *
 * WHICH WORKSPACE A CALL IS FOR is read from the call chain, never passed: the open tenant transaction's workspace
 * (`openTenantId`, every turn and every page's reads), else the one named by `asWorkspace` (a queued job, a signed-in
 * request). A call with neither is Nomi's.
 *
 * THE KEYS ARE IN MEMORY. A call is made inside a workspace's open transaction, and asking the database there would
 * take a second pooled connection (the connection cliff, 2026-12-11). So each process keeps a book of every workspace's
 * key, read whole every minute (`model_keys_book()`), and updated at once where the owner saved or removed it.
 *
 * WHEN THEIR KEY FAILS (the owner's pick, 2026-12-15 07:02 UTC): refused, out of credit, limited, or no such model for
 * that account. The first failure starts 24 hours in which the workspace is answered on Nomi's account; the owner is
 * told once (the five-minute sweep, `claim_model_key_failures`). Past the 24 hours their key is still tried first, and
 * when it fails the call throws `OwnKeyHeld`: the turn hands the customer to a person (`own_key_failed`), never
 * retried. The first answer from their key ends it all. A workspace on an own-key plan with no key is held at once.
 *
 * THEIR FAILURES ARE NEVER NOMI'S. Their key's client is built without Nomi's billing watch and health listeners, and
 * a raw error from it never leaves this file (only `OwnKeyHeld`, or Nomi's own call's error): Nomi's outage alarms and
 * /health speak of Nomi's account alone. A 400 is our request, not their key, and is thrown as it came.
 */

export type OwnProvider = 'openai' | 'anthropic';

/** Where each company is asked, and which model: the ones Nomi itself is measured on and prices (answerPath.ts). */
export const OWN_ENGINES: Readonly<Record<OwnProvider, { readonly baseURL: string; readonly model: string }>> = {
  openai: { baseURL: 'https://api.openai.com/v1', model: 'gpt-6-luna' },
  anthropic: { baseURL: 'https://api.anthropic.com', model: 'claude-haiku-5-5' },
};

/** How long a failing key is covered by Nomi's own account (the owner's pick). */
export const GRACE_MS = 24 * 60 * 60 * 1000;
/** How often each process reads the book again. A key saved in another process is used within this. */
export const BOOK_REFRESH_MS = 60_000;

/** The shape of each company's secret keys. Checked before the test call; never logged. */
export function keyShapeOk(provider: OwnProvider, key: string): boolean {
  if (key.length > 400 || /\s/.test(key)) return false;
  return provider === 'anthropic' ? /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key) : /^sk-(?!ant-)[A-Za-z0-9_-]{20,}$/.test(key);
}

/** All a page ever shows of the key. */
export const lastFour = (key: string): string => key.slice(-4);

export const isOwnProvider = (v: unknown): v is OwnProvider => v === 'openai' || v === 'anthropic';

export type KeyFailure = 'refused' | 'no_credit' | 'limited' | 'other';

/**
 * What a failure of their key means. `null`: it is not about the key (a timeout, an overload, a server error): their
 * company is having a bad moment, so the call goes to Nomi's account inside the grace, and the grace is not started.
 * `'ours'`: the request was wrong (a 400), thrown as it came.
 */
export function keyFailureOf(f: ProviderFailure): KeyFailure | 'ours' | null {
  if (f.kind === 'auth') return 'refused';
  if (f.kind === 'billing') return 'no_credit';
  if (f.kind === 'rate_limited') return 'limited';
  if (f.kind === 'other') return f.status === 404 ? 'other' : f.status === 400 ? 'ours' : null;
  return null;
}

/** One workspace's line in the book. `key` is the opened secret; null with `ownKeyPlan` = on the cheaper plan, no key. */
export type BookEntry = {
  readonly provider: OwnProvider | null;
  readonly key: string | null;
  readonly failingSince: Date | null;
  readonly ownKeyPlan: boolean;
};

/** Where one call goes. `thenNomi`: if their key fails, Nomi's account answers this call. */
export type Route =
  | { readonly kind: 'nomi' }
  | { readonly kind: 'own'; readonly provider: OwnProvider; readonly key: string; readonly thenNomi: boolean }
  | { readonly kind: 'held' };

export function routeFor(e: BookEntry | null | undefined, now: number): Route {
  if (!e) return { kind: 'nomi' };
  if (!e.key || !e.provider) return e.ownKeyPlan ? { kind: 'held' } : { kind: 'nomi' };
  const thenNomi = e.failingSince === null || now - e.failingSince.getTime() < GRACE_MS;
  return { kind: 'own', provider: e.provider, key: e.key, thenNomi };
}

/** The call is held: their key has failed for more than 24 hours, or their plan needs a key they removed. */
export class OwnKeyHeld extends Error {
  constructor() { super('own key held: the workspace\'s own account does not answer'); this.name = 'OwnKeyHeld'; }
}
export const isOwnKeyHeld = (e: unknown): boolean => e instanceof OwnKeyHeld;

// ── Which workspace this call chain is for ──────────────────────────────────────────────────────────────────────

const named = new AsyncLocalStorage<string>();
/** Runs `fn` as work for one workspace: model calls in it with no tenant transaction open are that workspace's. */
export function asWorkspace<T>(businessId: string, fn: () => T): T { return named.run(businessId, fn); }
export const workspaceOfCall = (): string | undefined => openTenantId() ?? named.getStore();

// ── The book ────────────────────────────────────────────────────────────────────────────────────────────────────

export type BookRow = {
  readonly businessId: string; readonly provider: string | null; readonly sealed: string | null;
  readonly failingSince: Date | null; readonly ownKeyPlan: boolean;
};

export type KeyBook = {
  readonly entry: (businessId: string) => BookEntry | null;
  /** The owner saved, removed or tested a key in this process: its line now, before the next read. */
  readonly put: (businessId: string, e: BookEntry | null) => void;
  readonly failed: (businessId: string, why: KeyFailure) => void;
  readonly answered: (businessId: string) => void;
  readonly refresh: () => Promise<void>;
  /** Reads the book now and every minute after. Returns the stop. */
  readonly start: () => () => void;
};

export function keyBook(o: {
  readonly load: () => Promise<readonly BookRow[]>;
  /** Opens a sealed key; null when it cannot be opened (a rotated CREDENTIAL_KEY), then the workspace is Nomi's. */
  readonly open: (sealed: string) => string | null;
  readonly report: { readonly failed: (b: string, why: KeyFailure) => Promise<void>; readonly answered: (b: string) => Promise<void> };
  readonly clock?: () => number;
  readonly log?: (line: string) => void;
}): KeyBook {
  const clock = o.clock ?? Date.now;
  const log = o.log ?? ((l: string) => console.warn(l));
  let lines = new Map<string, BookEntry>();
  const refresh = async (): Promise<void> => {
    try {
      const next = new Map<string, BookEntry>();
      for (const r of await o.load()) {
        const key = r.sealed ? o.open(r.sealed) : null;
        next.set(r.businessId, {
          provider: isOwnProvider(r.provider) ? r.provider : null, key,
          failingSince: r.failingSince, ownKeyPlan: r.ownKeyPlan,
        });
      }
      lines = next;
    } catch (e) {
      // Kept as it was: a failed read never turns every own-key workspace into Nomi's.
      log(`[own key] the book could not be read (${e instanceof Error ? e.name : 'error'}); keeping the last one`);
    }
  };
  // The report is a write of its own, never awaited by the call (the call holds a pooled connection).
  const quietly = (p: Promise<void>) => { p.catch(() => log('[own key] a key\'s state could not be written')); };
  return {
    entry: (b) => lines.get(b) ?? null,
    put: (b, e) => { if (e) lines.set(b, e); else lines.delete(b); },
    failed: (b, why) => {
      const e = lines.get(b);
      if (e && e.failingSince === null) lines.set(b, { ...e, failingSince: new Date(clock()) });
      quietly(o.report.failed(b, why));
    },
    answered: (b) => {
      const e = lines.get(b);
      if (!e || e.failingSince === null) return;
      lines.set(b, { ...e, failingSince: null });
      quietly(o.report.answered(b));
    },
    refresh,
    start: () => {
      void refresh();
      const t = setInterval(() => { void refresh(); }, BOOK_REFRESH_MS);
      t.unref?.();
      return () => clearInterval(t);
    },
  };
}

/** A book with no keys in it: every call is Nomi's. Tests and tools. */
export const emptyBook: KeyBook = {
  entry: () => null, put: () => undefined, failed: () => undefined, answered: () => undefined,
  refresh: async () => undefined, start: () => () => undefined,
};

// ── Their client ────────────────────────────────────────────────────────────────────────────────────────────────

export const ownLlmProvider = (provider: OwnProvider, key: string): LlmProvider =>
  ({ name: 'custom', apiKey: key, baseURL: OWN_ENGINES[provider].baseURL, model: OWN_ENGINES[provider].model });

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
type Params = Record<string, unknown>;
type Create = (p: Params, opt?: Record<string, unknown>) => Promise<object>;

/**
 * ONE client for every workspace: Nomi's (`nomi`, with its failover, watch and health) for most, theirs for a
 * workspace that gave its own key. Everything but `messages.create` is Nomi's client's.
 */
export function ownKeyClient(o: {
  readonly nomi: Anthropic;
  readonly book: KeyBook;
  readonly workspace?: () => string | undefined;
  readonly clock?: () => number;
  /** Tests: their company's fetch. */
  readonly fetch?: FetchLike;
}): Anthropic {
  const workspace = o.workspace ?? workspaceOfCall;
  const clock = o.clock ?? Date.now;
  // One client per key, made once: a key changed makes a new one, the old one is dropped.
  const theirs = new Map<string, Anthropic>();
  const clientOf = (provider: OwnProvider, key: string): Anthropic => {
    const id = `${provider}:${key}`;
    let c = theirs.get(id);
    if (!c) {
      if (theirs.size > 500) theirs.clear();
      c = llmClient(ownLlmProvider(provider, key), o.fetch ? { fetch: o.fetch } : {});
      theirs.set(id, c);
    }
    return c;
  };
  const nomiCreate = (params: Params, options?: Record<string, unknown>) =>
    (o.nomi.messages.create as unknown as Create)(params, options);
  const create = async (params: Params, options?: Record<string, unknown>): Promise<unknown> => {
    const b = workspace();
    const route = b ? routeFor(o.book.entry(b), clock()) : ({ kind: 'nomi' } as const);
    if (route.kind === 'nomi' || !b) return nomiCreate(params, options);
    if (route.kind === 'held') throw new OwnKeyHeld();
    const p = ownLlmProvider(route.provider, route.key);
    try {
      const answer = await (clientOf(route.provider, route.key).messages.create as unknown as Create)(
        { ...params, model: p.model, ...requestExtrasFor(p) },
        // Nomi's account is the retry inside the grace; past it, their own retries.
        route.thenNomi ? { ...(options ?? {}), maxRetries: 0 } : options);
      o.book.answered(b);
      return markAnsweredBy(answer, p.model);
    } catch (e) {
      const why = keyFailureOf(classifyProviderFailure(e));
      if (why === 'ours') throw e;
      if (why !== null) o.book.failed(b, why);
      // Read again: this very failure may have started the grace.
      const now = routeFor(o.book.entry(b), clock());
      if (now.kind === 'own' && now.thenNomi) return nomiCreate(params, options);
      throw new OwnKeyHeld();
    }
  };
  const messages = { create };
  return new Proxy(o.nomi, {
    get(t, k) {
      if (k === 'messages') return messages;
      const v = Reflect.get(t, k) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
}

/** Search meanings: their OpenAI key where they gave one (and it is not failing), else Nomi's. */
export function ownKeyEmbeddings(o: {
  readonly nomi: EmbeddingProvider;
  readonly book: KeyBook;
  readonly workspace?: () => string | undefined;
  readonly make?: (key: string) => EmbeddingProvider;
}): EmbeddingProvider {
  const workspace = o.workspace ?? workspaceOfCall;
  const make = o.make ?? ((key: string) => openAiEmbeddings({ apiKey: key, baseUrl: OWN_ENGINES.openai.baseURL }));
  return {
    async embedMany(texts) {
      const b = workspace();
      const e = b ? o.book.entry(b) : null;
      if (e?.provider === 'openai' && e.key && e.failingSince === null) {
        const got = await make(e.key).embedMany(texts);
        if (got) return got;
      }
      return o.nomi.embedMany(texts);
    },
  };
}

/**
 * A refused transcription in the failure words of rule 192, from the status the transcriber reports
 * ("transcription 429 insufficient_quota"). Null: not the key's fault (a bad file, their server down).
 */
export function transcriptionFailureOf(error: string): KeyFailure | null {
  const m = /^transcription (\d{3})(?: (\S+))?/.exec(error);
  if (!m) return null;
  const status = Number(m[1]);
  const code = m[2] ?? '';
  if (status === 401 || status === 403) return 'refused';
  if (status === 402 || /quota|billing|credit/i.test(code)) return 'no_credit';
  if (status === 429) return 'limited';
  return null;
}

const NOT_HEARD = (error: string): TranscriptResult => ({ ok: false, retryable: false, error });

/**
 * Voice notes, under the same rule 192 as every other call: an OpenAI key of theirs hears it; a failure of that key is
 * recorded, Nomi's ear stands in for the 24 hours, and after them the note waits for a person. An Anthropic key has no
 * ear, so Nomi's hears it while that key works, as search meanings stay on Nomi's. Without an ear of Nomi's, a key of
 * theirs still hears.
 */
export function ownKeyTranscriber(o: {
  readonly nomi: Transcriber | undefined;
  readonly book: KeyBook;
  readonly workspace?: () => string | undefined;
  readonly clock?: () => number;
  readonly make?: (key: string) => Transcriber;
}): Transcriber {
  const workspace = o.workspace ?? workspaceOfCall;
  const clock = o.clock ?? Date.now;
  const make = o.make ?? ((key: string) => whisperTranscriber({ apiKey: key, baseUrl: OWN_ENGINES.openai.baseURL }));
  const nomi: Transcriber = o.nomi ?? (async () => NOT_HEARD('no transcriber configured'));
  return async (audio) => {
    const b = workspace();
    const route = b ? routeFor(o.book.entry(b), clock()) : ({ kind: 'nomi' } as const);
    if (route.kind === 'nomi' || !b) return nomi(audio);
    if (route.kind === 'held') return NOT_HEARD('own key held');
    if (route.provider !== 'openai') return nomi(audio);
    const got = await make(route.key)(audio);
    if (got.ok) { o.book.answered(b); return got; }
    const why = transcriptionFailureOf(got.error);
    if (why !== null) o.book.failed(b, why);
    // Not the key's fault and not worth a second try (a bad file): the same answer from Nomi's ear.
    else if (!got.retryable) return got;
    const now = routeFor(o.book.entry(b), clock());
    if (now.kind === 'own' && now.thenNomi) return nomi(audio);
    return NOT_HEARD('own key held');
  };
}

/**
 * The test call before a key is saved: the smallest question there is, to their account, with their key. True when
 * it answered; else why not, in the failure's words for the page.
 */
export async function tryOwnKey(provider: OwnProvider, key: string, fetchImpl?: FetchLike): Promise<{ readonly ok: true } | { readonly ok: false; readonly why: KeyFailure | 'unreachable' }> {
  const p = ownLlmProvider(provider, key);
  try {
    await (llmClient(p, fetchImpl ? { fetch: fetchImpl } : {}).messages.create as unknown as Create)(
      { model: p.model, ...requestExtrasFor(p), max_tokens: 8, messages: [{ role: 'user', content: 'Reply with the word OK.' }] },
      { timeout: 20_000, maxRetries: 0 });
    return { ok: true };
  } catch (e) {
    const why = keyFailureOf(classifyProviderFailure(e));
    return { ok: false, why: why === null || why === 'ours' ? 'unreachable' : why };
  }
}
