import { describe, it, expect } from 'vitest';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { widgetScript } from '../../src/channels/web_chat/widget.js';
import { DEFAULT_BATCH_CONFIG, batchConfigForChannel, decideBatch } from '../../src/core/conversation/batching.js';

/**
 * Rule 199 — the website chat starts fresh each visit (the owner, 2026-12-16): the widget keeps the visitor's handle
 * in the site's sessionStorage, so it lasts while the visitor moves between pages in one tab and is gone on a hard
 * refresh or once the tab or browser is closed. A handle an older widget left in localStorage is removed.
 */
const opts = { label: 'Chat', closeLabel: 'Close', corner: 'right' as const, helloAfter: null, hello: 'Hi', hosts: [] };
const js = widgetScript('K', opts);
const hardJs = widgetScript('K', { ...opts, fresh: true });

class Store {
  readonly m = new Map<string, string>();
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, String(v)); }
  removeItem(k: string): void { this.m.delete(k); }
}

/** One page load of the shop's site: runs the widget, opens the window, and gives back the frame's address. */
function load(session: Store, local: Store, path = '/', hard = false): string {
  const made: Array<Record<string, unknown>> = [];
  const el = (): Record<string, unknown> => {
    const e: Record<string, unknown> = { style: {}, setAttribute() {}, appendChild() {}, remove() {}, focus() {} };
    made.push(e);
    return e;
  };
  const document = {
    currentScript: { src: 'https://app.example/chat/K/widget.js' },
    createElement: el, head: { appendChild() {} }, body: { appendChild() {} }, addEventListener() {},
  };
  const window: Record<string, unknown> = { addEventListener() {} };
  runInNewContext(hard ? hardJs : js, {
    window, document, sessionStorage: session, localStorage: local, crypto: webcrypto, btoa, URL,
    location: { hostname: 'shop.example', pathname: path }, setInterval() {}, setTimeout() {},
  });
  const button = made.find((e) => typeof e['onclick'] === 'function')!;
  (button['onclick'] as () => void)();
  const frame = made.find((e) => typeof e['src'] === 'string')!;
  return new URL(frame['src'] as string).searchParams.get('v')!;
}

describe('rule 199 · the visitor starts fresh each visit', () => {
  it('pages of the same visit share one handle, kept in sessionStorage and never in localStorage', () => {
    const session = new Store(), local = new Store();
    const first = load(session, local, '/');
    expect(first).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(load(session, local, '/products/ring')).toBe(first);
    expect(session.getItem('nomi_chat_K')).toBe(first);
    expect(local.m.size).toBe(0);
  });
  it('closing the tab or browser (a new session) gives a new handle: the old conversation is not shown', () => {
    const local = new Store();
    const first = load(new Store(), local);
    const later = load(new Store(), local);
    expect(later).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(later).not.toBe(first);
  });
  it('a normal refresh keeps the chat; a hard refresh starts fresh, and the next page of the visit keeps the new one', () => {
    const session = new Store(), local = new Store();
    const first = load(session, local, '/');
    expect(load(session, local, '/')).toBe(first);
    const refreshed = load(session, local, '/', true);
    expect(refreshed).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(refreshed).not.toBe(first);
    expect(load(session, local, '/products/ring')).toBe(refreshed);
  });
  it('a handle an older widget left in localStorage is removed and not reused', () => {
    const local = new Store();
    local.setItem('nomi_chat_K', 'Old-visitor_0123456789abcdefghij');
    const v = load(new Store(), local);
    expect(v).not.toBe('Old-visitor_0123456789abcdefghij');
    expect(local.getItem('nomi_chat_K')).toBeNull();
  });
  it('the script never writes localStorage', () => {
    expect(js).not.toContain('localStorage.setItem');
    expect(js).toContain('sessionStorage.setItem(s,v)');
  });
});

describe('rule 199 · the website chat answers without the quiet wait', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 16, 10, 0, s));
  const one = [{ id: 'm1', text: 'Do you ship to Casablanca?', receivedAt: at(0) }];
  it('a web chat message is answered at once; WhatsApp still waits for the customer to stop typing', () => {
    expect(decideBatch(one, at(0), batchConfigForChannel(DEFAULT_BATCH_CONFIG, 'web_chat')).action).toBe('process');
    expect(decideBatch(one, at(0), batchConfigForChannel(DEFAULT_BATCH_CONFIG, 'whatsapp')).action).toBe('wait');
    expect(batchConfigForChannel(DEFAULT_BATCH_CONFIG, 'instagram')).toBe(DEFAULT_BATCH_CONFIG);
  });
  it('only the quiet changes: the window and the count caps stay', () => {
    const c = batchConfigForChannel(DEFAULT_BATCH_CONFIG, 'web_chat');
    expect([c.debounceMs, c.maxWindowMs, c.maxFragments]).toEqual([0, DEFAULT_BATCH_CONFIG.maxWindowMs, DEFAULT_BATCH_CONFIG.maxFragments]);
  });
});
