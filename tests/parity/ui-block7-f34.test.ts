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
import type { MetaReview } from '../../src/core/channel/metaReview.js';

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
// Jury fix S4 — only the places this installation can connect are drawn (TikTok and Telegram are "Coming soon" here);
// only the tools that can be connected, and never the books' (Xero, QuickBooks, Odoo, Google Sheets).
const PLACES = ['whatsapp', 'instagram', 'messenger', 'email', 'web_chat'];
const BOOKS_TOOLS = ['xero', 'quickbooks', 'odoo', 'sheets'];
const withOthers = (others: FactoryView['connection']['others']): FactoryView => ({ ...base, connection: { ...base.connection, others } }) as FactoryView;

describe('UI Block 7 · F34 · Channels: the switchboard', () => {
  it('every place a customer can write here is one mark on the board, named, with where it stands, in every language', () => {
    for (const l of LOCALES) {
      const html = home(base, l), n = nodes(html);
      expect([...n.keys()], l).toEqual(PLACES);
      expect(html, l).toContain(`<h2 class="sb-head" id="sb-h-in">${said(l, 'board.in')}</h2>`);
      // No tool can be connected without its state read: the other side is empty, and has no heading.
      expect(html, l).not.toContain('id="sb-h-out"');
      for (const [id, row] of n) {
        expect(row.match(/class="sb-name"/g)?.length, `${l} ${id}`).toBe(1);
        expect(row.match(/class="sb-st[ "]/g)?.length, `${l} ${id}`).toBe(1); // where it stands, said once
        expect(row.match(/<svg/g)?.length, `${l} ${id}`).toBe(1); // its own mark, one
      }
      // one line from each place to the seal, and the seal once; the board as tall as its longer side
      expect(html.match(/<path class="sb-line /g)?.length, l).toBe(PLACES.length);
      expect(html.match(/class="sb-seal"/g)?.length, l).toBe(1);
      expect(html, l).toContain('<div class="sb r-5">');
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

  it('one word per state (Connected, Not connected); nothing says "nothing for you to do"', () => {
    const n = nodes(home(base));
    expect(n.get('email')).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(n.get('whatsapp')).toContain(`<span class="sb-st"><bdi>${said('en', 'connect.state.notConnected')}</bdi></span>`);
    expect(n.get('instagram')).toContain(`<span class="sb-st"><bdi>${said('en', 'connect.state.notConnected')}</bdi></span>`);
    for (const l of LOCALES) {
      const html = home(base, l);
      expect(html, l).not.toContain(said(l, 'ch.next.none'));
      expect(html, l).not.toContain(said(l, 'connect.state.attention')); // "Needs you" is not a connection's word
    }
  });

  it('a WhatsApp connected on record but not sendable here reads Connected, never a failure', () => {
    const w = nodes(home(wiredHere)).get('whatsapp')!;
    expect(w).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(w).not.toMatch(/sb-st (bad|warn)/);
  });

  it('a place this installation cannot connect is not a tile: it is named once under the board, "Coming soon"; no WeChat, WeCom or RED', () => {
    for (const l of LOCALES) {
      const html = home(base, l);
      expect(html, l).not.toContain('data-node="tiktok"');
      expect(html, l).not.toContain('href="/app/settings/channels/tiktok"');
      const soon = html.match(/<p class="muted small">([^]*?)<\/p>/)?.[1] ?? '';
      for (const ch of ['tiktok', 'tiktok_shop', 'telegram'] as const) expect(soon, `${l} ${ch}`).toContain(`<bdi>${said(l, `reach.channel.${ch}`)}</bdi>`);
      expect(soon.replace(/<[^>]+>/g, ''), l).toContain(t(l, 'channel.soon.note', { list: '' }).replace(/[.。]$/, '').trim());
      for (const k of ['channel.platform.wechat', 'channel.platform.wecom', 'channel.platform.rednote'] as const) expect(html, `${l} ${k}`).not.toContain(said(l, k));
    }
    // Everything connectable: no "Coming soon" line at all.
    const all = withOthers([...(base.connection.others ?? []), { channel: 'tiktok', state: 'not_connected' }, { channel: 'tiktok_shop', state: 'not_connected' }, { channel: 'telegram', state: 'not_connected' }]);
    expect(home(all)).not.toContain(t('en', 'channel.soon.note', { list: '' }).slice(0, 8));
  });

  // Rule 170 (the owner, 2026-12-12): the board "is just to show people which platform they are connected to" — one
  // word per place and no reason line under it; each place's own page says what to do.
  it('one word per place and nothing under it: a connection to make again, a stopped assistant, where Nomi stands with Meta', () => {
    const again = nodes(home(withOthers([{ channel: 'instagram', state: 'attention' }, { channel: 'messenger', state: 'not_connected' }]))).get('instagram')!;
    expect(again).toContain(`<span class="sb-st warn"><bdi>${said('en', 'connect.state.notConnected')}</bdi></span></span></span>`);
    const stopped = { ...base, readiness: { ...base.readiness, assistantStop: { stoppedAt: '2026-12-01T00:00:00Z' } } } as unknown as FactoryView;
    const mail = nodes(home(stopped)).get('email')!;
    expect(mail).toContain(`<span class="sb-st warn"><bdi>${said('en', 'connect.state.connected')}</bdi></span></span></span>`);
    const ig = withOthers([{ channel: 'instagram', state: 'connected', as: 'juniper' }, { channel: 'messenger', state: 'connected', as: 'juniper' }]);
    const board = (metaReview: MetaReview) => nodes(withoutIsolates(renderBusinessScreen('channels', ig, 'en', null, undefined, { metaReview })));
    for (const l of LOCALES) {
      const asked = nodes(withoutIsolates(renderBusinessScreen('channels', ig, l, null, undefined, { metaReview: { state: 'reviewing' } }))).get('messenger')!;
      expect(asked, l).toContain(`<span class="sb-st warn"><bdi>${said(l, 'chs.waitingMeta')}</bdi></span></span></span>`);
    }
    const notAsked = board({ state: 'not_submitted' }).get('instagram')!;
    expect(notAsked).toContain(`<span class="sb-st warn"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    const approved = board({ state: 'approved', on: new Date(Date.UTC(2026, 10, 20)) }).get('instagram')!;
    expect(approved).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    for (const n of [again, mail, notAsked, approved]) expect(n).not.toContain('sb-why');
  });

  it('the tools: only those that can be connected, never the books’; a page that is the owner’s alone is no door for a sales assistant', () => {
    const tools = { shopify: 'on', catalogue: 'off', stripe: 'none', xero: 'attention', quickbooks: 'off', odoo: 'on', sheets: 'none' } as const;
    const board = (viewer?: Viewer) => nodes(withoutIsolates(renderBusinessScreen('channels', base, 'en', null, viewer, { tools })));
    const o = board();
    expect([...o.keys()].filter((k) => !PLACES.includes(k))).toEqual(['shopify', 'catalogue']);
    for (const id of [...BOOKS_TOOLS, 'stripe']) expect(o.has(id), id).toBe(false);
    expect(o.get('shopify')).toContain('<a class="sb-link" href="/app/settings/business/shopify">');
    expect(o.get('shopify')).toContain(`<span class="sb-st ok"><bdi>${said('en', 'connect.state.connected')}</bdi></span>`);
    expect(o.get('catalogue')).toContain('<a class="sb-link" href="/app/products/whatsapp">');
    expect(o.get('catalogue')).toContain(`<span class="sb-st"><bdi>${said('en', 'connect.state.notConnected')}</bdi></span>`);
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

it('the Channels summary isolates connected account names and never displays private alert numbers or stale identities', () => {
  const v: FactoryView = { ...wiredHere, connection: { ...wiredHere.connection,
    channel: { ...wa(true), displayId: '+1202****0148' }, ownerPhone: '+12025550199',
    others: [{ channel: 'instagram', state: 'connected', as: 'shop<east>' },
      { channel: 'email', state: 'not_connected', as: 'old@example.test' }],
  } };
  const owner = home(v, 'en', { isOwner: true });
  expect(owner).toContain('<bdi class="sb-account">shop&lt;east&gt;</bdi>');
  expect(owner).toContain('+1202****0148');
  expect(owner).not.toContain('old@example.test');
  // The separate Notifications row must still show the owner their alert destination.
  expect([...nodes(owner).values()].join('')).not.toContain('+12025550199');
  expect(owner.split('href="/app/settings/personal/notifications#whatsapp"')[1]).toContain('+12025550199');
  expect(home(v, 'en', STAFF)).not.toContain('class="sb-account"');
  const raw = { ...v, connection: { ...v.connection, channel: { ...wa(true), displayId: '+12025550148' } } };
  expect(home(raw)).not.toContain('+12025550148');
});
