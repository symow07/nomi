import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderBusinessScreen, type FactoryView } from '../../src/api/web/factory.js';
import { renderChannelScreen, renderConnectGuide, type ChannelsData } from '../../src/api/web/channels.js';
import { renderMetaHelp, META_HELP_STEPS } from '../../src/api/web/help.js';
import type { Viewer } from '../../src/core/conversation/people.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import { withoutIsolates } from './isolates.js';

/**
 * UI Block 7 · F34 — Channels. Each place a customer writes says three things, each under its own label: the
 * connection, whether it can answer now, and who gets replies; then the one next step.
 * The text pass (the owner, 2026-11-26): a CALM row — answering with nothing to do, or a place not offered here — is
 * its connection alone, as one pill, and no row says "nothing for you to do". A row that needs a step keeps all three. The setup instructions fold;
 * the chat page's codes have Copy (and the page Open) beside them; every row has an icon in one column. Nothing a
 * connection does changed: every confirmation, and who may press what, is held below as it was.
 */

const STAFF: Viewer = { id: 'p2', isOwner: false };
const wa = (connected: boolean) => ({
  kind: 'whatsapp' as const, connected, status: (connected ? 'connected' : 'not_connected') as 'connected' | 'not_connected',
  healthOk: connected, displayId: connected ? '+1 555 ••• 0123' : null, lastActivityAt: null, problem: null, activated: false,
});
const base: FactoryView = {
  profile: { name: 'Juniper Skin', description: null, location: null, workingHours: null, contactEmail: null, contactPhone: null, languagesServed: ['en'] },
  products: { total: 3, needPrice: 0, names: [] },
  promises: { certs: [], floorLow: null, floorHigh: null, ceilingPct: null, ceilingVaries: false },
  connection: { channel: wa(false), ownerPhone: null, channelsUsed: [], others: [
    { channel: 'instagram', state: 'not_connected' }, { channel: 'messenger', state: 'not_connected' },
    { channel: 'email', state: 'connected', as: 'hello@juniper.test' }, { channel: 'web_chat', state: 'connected' },
  ] },
  nextStep: null,
  readiness: { canActivate: false, blockers: ['no_channel'], recipients: [], lifecycle: 'not_connected', live: false, activatedAt: null, activatedBy: null },
  rehearsal: { findings: [], violations: [], probesRun: 0, productsChecked: 0, productsTotal: 0 },
  prices: { businessDefault: null, products: [], unanswered: 0, volume: [], currency: 'USD' },
} as FactoryView;
// WhatsApp connected on record while this installation cannot send it (a local instance, or no provider yet).
const wiredHere: FactoryView = { ...base, connection: { ...base.connection, connected: { whatsapp: true } } } as FactoryView;

const home = (v: FactoryView, l: Locale = 'en', viewer?: Viewer) => withoutIsolates(renderBusinessScreen('channels', v, l, null, viewer));
// The switchboard (the owner, 2026-12-01) — each place is a mark on the board: `data-node` names it, an `<a>` is its door.
const nodes = (html: string) => new Map([...html.matchAll(/<li class="sb-node [^"]*" data-node="([a-z_]+)">([\s\S]*?)<\/li>/g)].map((m) => [m[1]!, m[2]!]));
const said = (l: Locale, k: Parameters<typeof t>[1], p?: Record<string, string>) => esc(t(l, k, p));
const PLACES = ['whatsapp', 'instagram', 'messenger', 'tiktok', 'telegram', 'email', 'web_chat'];
const TOOLS = ['shopify', 'catalogue', 'stripe', 'xero', 'quickbooks', 'odoo', 'sheets'];

describe('UI Block 7 · F34 · Channels: the switchboard', () => {
  it('every place a customer writes and every tool is one mark on the board, named, with where it stands, in every language', () => {
    for (const l of LOCALES) {
      const html = home(base, l), n = nodes(html);
      expect([...n.keys()], l).toEqual([...PLACES, ...TOOLS]);
      expect(html, l).toContain(`<h2 class="sb-head" id="sb-h-in">${said(l, 'board.in')}</h2>`);
      expect(html, l).toContain(`<h2 class="sb-head" id="sb-h-out">${said(l, 'board.out')}</h2>`);
      for (const [id, row] of n) {
        expect(row.match(/class="sb-name"/g)?.length, `${l} ${id}`).toBe(1);
        expect(row.match(/class="sb-st[ "]/g)?.length, `${l} ${id}`).toBe(1); // where it stands, said once
        expect(row.match(/<svg/g)?.length, `${l} ${id}`).toBe(1); // its own mark, one
      }
      // one line from each place to the seal, and the seal once
      expect(html.match(/<path class="sb-line /g)?.length, l).toBe(PLACES.length + TOOLS.length);
      expect(html.match(/class="sb-seal"/g)?.length, l).toBe(1);
    }
  });

  it('a mark is the door to its own page; Instagram and Messenger share the one page a Facebook Page connects', () => {
    const n = nodes(home(base));
    expect(n.get('whatsapp')).toContain('<a class="sb-link" href="/app/settings/channels/whatsapp">');
    expect(n.get('instagram')).toContain('<a class="sb-link" href="/app/settings/channels/meta">');
    expect(n.get('messenger')).toContain('<a class="sb-link" href="/app/settings/channels/meta">');
    expect(n.get('email')).toContain('<a class="sb-link" href="/app/settings/channels/email">');
    expect(n.get('web_chat')).toContain('<a class="sb-link" href="/app/settings/channels/chat">');
  });

  it('calm states: connected is the green word after its check; not connected is plain words; nothing says "nothing for you to do"', () => {
    const n = nodes(home(base));
    expect(n.get('email')).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(n.get('whatsapp')).toContain(`<span class="sb-st"><bdi>${said('en', 'channel.state.not_connected')}</bdi></span>`);
    expect(n.get('instagram')).toContain(`<span class="sb-st"><bdi>${said('en', 'connect.state.notConnected')}</bdi></span>`);
    for (const l of LOCALES) expect(home(base, l), l).not.toContain(said(l, 'ch.next.none'));
  });

  it('a WhatsApp connected on record but not sendable here reads Connected, never a failure', () => {
    const w = nodes(home(wiredHere)).get('whatsapp')!;
    expect(w).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(w).not.toMatch(/sb-st (bad|warn)/);
  });

  it('a place this installation does not offer says so once ("not set up here yet"), opens nothing, and carries no failure colour', () => {
    // Rule 104 (the owner's condition 3): it says so and opens nothing.
    const html = home(base), tk = nodes(html).get('tiktok')!;
    expect(tk).toContain(said('en', 'connect.state.notHere'));
    expect(tk.split(said('en', 'connect.state.notHere')).length - 1).toBe(1);
    expect(tk).toContain('<div class="sb-link">');
    expect(html).not.toContain('href="/app/settings/channels/tiktok"');
    expect(html).toMatch(/<li class="sb-node sb-in is-none" data-node="tiktok">/);
    expect(tk).not.toMatch(/sb-st (ok|bad|warn)/);
  });

  it('while the assistant is stopped no connected place reads as answering: it says Stopped, as something waiting', () => {
    const stopped = { ...base, readiness: { ...base.readiness, assistantStop: { stoppedAt: '2026-12-01T00:00:00Z' } } } as unknown as FactoryView;
    const mail = nodes(home(stopped)).get('email')!;
    expect(mail).toContain(`<span class="sb-st warn"><bdi>${said('en', 'business.live.stopped')}</bdi></span>`);
  });

  it('the tools: without their state read they open nothing; a page that is the owner’s alone is no door for a sales assistant', () => {
    const tools = { shopify: 'on', catalogue: 'off', stripe: 'none', xero: 'attention', quickbooks: 'off', odoo: 'off', sheets: 'none' } as const;
    const board = (viewer?: Viewer) => nodes(withoutIsolates(renderBusinessScreen('channels', base, 'en', null, viewer, { tools })));
    for (const id of TOOLS) expect(nodes(home(base)).get(id), id).toContain('<div class="sb-link">');
    const o = board();
    expect(o.get('shopify')).toContain('<a class="sb-link" href="/app/settings/business/shopify">');
    expect(o.get('shopify')).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(o.get('catalogue')).toContain('<a class="sb-link" href="/app/products/whatsapp">');
    expect(o.get('stripe')).toContain('<div class="sb-link">');
    expect(o.get('stripe')).toContain(said('en', 'connect.state.notHere'));
    expect(o.get('xero')).toContain(`<span class="sb-st warn"><bdi>${said('en', 'connect.state.attention')}</bdi></span>`);
    const staff = board(STAFF);
    expect(staff.get('shopify')).toContain('<div class="sb-link">');
    expect(staff.get('shopify')).toContain(said('en', 'connect.state.connected')); // the state is still said
    expect(staff.get('catalogue')).toContain('<a class="sb-link" href="/app/products/whatsapp">');
  });
});

describe('UI Block 7 · F34 · setup instructions fold; codes have Copy and Open', () => {
  const data: ChannelsData = { whatsapp: wa(false), ownerPhone: null, templateState: 'none', outreach: new Map(), domain: null };

  it('the Instagram and Messenger help: each step a fold under its title, the first open, every id kept', () => {
    for (const l of LOCALES) {
      const html = renderMetaHelp(l);
      for (const [i, s] of META_HELP_STEPS.entries()) {
        expect(html, `${l} ${s.id}`).toContain(`<details class="sa-subject help-step" id="${s.id}"${i === 0 ? ' open' : ''}>`);
      }
      expect(html, l).toContain(said(l, 'ch.howMeta'));
    }
  });

  it('WhatsApp’s connect steps fold too, above the number they ask for', () => {
    const html = renderConnectGuide('en', { canAsk: true });
    expect(html).toMatch(/<details class="sa-subject ch-fold" id="how" open><summary>[\s\S]*?<ol class="wa-steps">[\s\S]*?<\/details>[\s\S]*?action="\/app\/channels\/whatsapp\/ask"/);
  });

  it('the chat page: Copy beside the address and the code, Open beside the address; Telegram has Copy only', () => {
    const chat = renderChannelScreen('chat', data, 'en', null, undefined, { chatPage: { url: 'https://chat.example.test/c/juniper', served: true } });
    expect(chat.match(/data-copy=/g)?.length).toBe(2);
    expect(chat).toContain(`href="https://chat.example.test/c/juniper" target="_blank" rel="noopener"`);
    expect(chat).toContain(said('en', 'ch.openNote'));
    expect(chat).toContain('role="status"');
    const tg = renderChannelScreen('telegram', data, 'en', null, undefined, { telegram: { url: 'https://t.me/juniper_bot', served: true } });
    expect(tg.match(/data-copy=/g)?.length).toBe(1);
    expect(tg).not.toContain('target="_blank"');
  });

  it('nothing a connection does changed: disconnect still asks first, and the chat page’s Off still confirms', () => {
    const on = renderChannelScreen('whatsapp', { ...data, whatsapp: wa(true) }, 'en', null);
    expect(on).toContain(`data-confirm="${said('en', 'channel.action.disconnectConfirm')}"`);
    const chat = renderChannelScreen('chat', data, 'en', null, undefined, { chatPage: { url: 'https://chat.example.test/c/j', served: true } });
    expect(chat).toMatch(/onclick="return confirm\(this\.dataset\.confirm\)" data-confirm=/);
    const staff = renderChannelScreen('chat', data, 'en', null, STAFF, { chatPage: { url: 'https://chat.example.test/c/j', served: true } });
    expect(staff).not.toContain('action="/app/channels/chat"');
  });

  it('the new classes are styled with logical sides only, and every fold here is a sa-subject the deep link opens', () => {
    const css = readFileSync(new URL('../../src/api/web/settingsAreaStyle.ts', import.meta.url), 'utf8');
    const ours = css.split('\n').filter((x) => /\.ch-(states|state|k|v|next|code|tools|said)|\.help-step/.test(x)).join('\n');
    expect(ours).toContain('.ch-states{');
    expect(ours).not.toMatch(/(?:^|[;{])\s*(?:margin|padding|border)-(?:left|right)|text-align:(?:left|right)|\b(?:left|right):/);
    const script = readFileSync(new URL('../../src/api/web/liveScript.ts', import.meta.url), 'utf8');
    expect(script).toContain("closest('details.sa-subject,details.ak-add')");
  });
});
