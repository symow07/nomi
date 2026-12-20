import { esc } from './layout.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { solarSvg, type SolarName } from './icons.js';
import { markDetail } from '../../core/owner/brand.js';
import { settingsHref } from './settingsNavigation.js';
import { BOARD_ROW, BOARD_ROWS, BOARD_MIN_ROWS } from './switchboardStyle.js';
import { t, booksShown } from './say.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { Viewer } from '../../core/conversation/people.js';

/**
 * THE SWITCHBOARD (the owner, 2026-12-01: "something like this first reference … from our main website … replace the
 * names WhatsApp, Instagram, Messenger with their icons, actual icons"). Settings › Channels opens on a board: the
 * seal in the middle, the places customers write on one side, the tools the business sells and keeps its books with
 * on the other, each joined to the seal by one thin curved line. Each place is its own mark, its name and where its
 * connection stands, and the whole of it is the door to that place's own page.
 *
 * Calm states: a place that is connected has a whole line in the brand's rose and its word in green after the check;
 * one that needs the owner says so after the waiting dot; one not connected has a broken line and plain words; one this installation
 * cannot connect is drawn faint and opens nothing (rule 104, the owner's condition 3).
 *
 * No script: the lines are one drawing stretched over the middle column, in rows of a fixed height, so every line
 * leaves from the middle of its row at any width. On a phone the board is a spine: the seal on top, every mark on
 * one line under it.
 */
export type BoardState = 'on' | 'attention' | 'off' | 'none';
export type BoardNode = {
  readonly id: string;
  readonly label: string;
  /** The place's own mark; absent (e-mail, a chat page: no brand), a Solar shape. */
  readonly logo?: BrandLogo;
  readonly glyph?: SolarName;
  /** Its own page; null where there is nothing to open here. */
  readonly href: string | null;
  readonly state: BoardState;
  readonly stateText: string;
  readonly account?: string;
  /** A channel may be connected but waiting for the seller before it can reply. */
  readonly connected?: boolean;
};


const TONE: Readonly<Record<BoardState, string>> = { on: ' ok', attention: ' warn', off: '', none: '' };

function node(n: BoardNode, side: 'in' | 'out'): string {
  const mark = n.logo ? brandSvg('sb-logo', n.logo, 24, `sb-${n.id}`) : solarSvg('sb-logo sb-glyph', n.glyph ?? 'chat-round-dots', 24);
  const inner = `<span class="sb-tile">${mark}</span><span class="sb-text"><span class="sb-name">${esc(n.label)}</span>`
    + `${n.account ? `<bdi class="sb-account">${esc(n.account)}</bdi>` : ''}<span class="sb-state"><span class="sb-st${TONE[n.state]}"><bdi>${esc(n.stateText)}</bdi></span></span></span>`;
  return `<li class="sb-node sb-${side} is-${n.state}" data-node="${esc(n.id)}">${n.href
    ? `<a class="sb-link" href="${esc(settingsHref(n.href))}">${inner}</a>` : `<div class="sb-link">${inner}</div>`}</li>`;
}

/** One side's lines: from the middle of each row at the board's edge to the seal, fanned a little where they arrive. */
function lines(nodes: readonly BoardNode[], rows: number, side: 'in' | 'out'): string {
  const h = rows * BOARD_ROW, top = ((rows - nodes.length) * BOARD_ROW) / 2;
  const x = (v: number): number => (side === 'in' ? v : 100 - v);
  return nodes.map((n, i) => {
    const y0 = top + i * BOARD_ROW + BOARD_ROW / 2;
    const y1 = h / 2 + (i - (nodes.length - 1) / 2) * 7;
    return `<path class="sb-line is-${n.state}" d="M${x(0)} ${y0}C${x(26)} ${y0} ${x(22)} ${y1} ${x(44)} ${y1}L${x(50)} ${y1}"/>`;
  }).join('');
}

export function renderSwitchboard(o: {
  readonly inHead: string; readonly outHead: string;
  readonly inbound: readonly BoardNode[]; readonly outbound: readonly BoardNode[];
}): string {
  const rows = Math.min(BOARD_ROWS, Math.max(BOARD_MIN_ROWS, o.inbound.length, o.outbound.length));
  const side = (id: 'in' | 'out', head: string, nodes: readonly BoardNode[]): string => nodes.length === 0 ? `<div class="sb-side sb-side-${id}"></div>`
    : `<section class="sb-side sb-side-${id}" aria-labelledby="sb-h-${id}"><h2 class="sb-head" id="sb-h-${id}">${esc(head)}</h2>
      <ul class="sb-list">${nodes.map((n) => node(n, id)).join('')}</ul></section>`;
  // The diagram is decorative. Keep all destinations and their real states in the lists.
  const marks = [...o.inbound, ...o.outbound].filter(n => n.state === 'on' || n.connected)
    .map(n => `<span class="sb-pin">${n.logo ? brandSvg('sb-logo', n.logo, 24, 'map-' + n.id)
      : solarSvg('sb-logo', n.glyph ?? 'chat-round-dots', 24)}</span>`);
  const split = Math.ceil(marks.length / 2);
  return `<div class="sb r-${rows}">
    ${side('in', o.inHead, o.inbound)}
    <div class="sb-mid" aria-hidden="true">
      <svg class="sb-lines" viewBox="0 0 100 ${rows * BOARD_ROW}" preserveAspectRatio="none" focusable="false">${lines(o.inbound, rows, 'in')}${lines(o.outbound, rows, 'out')}</svg>
      <div class="sb-pins">${marks.slice(0, split).join('')}</div>
      <span class="sb-seal">${markDetail(72, null)}</span>
      <div class="sb-pins">${marks.slice(split).join('')}</div>
    </div>
    ${side('out', o.outHead, o.outbound)}
  </div>`;
}

/**
 * The other side of the board: where the business sells. Each tool's state is read by the page (app.ts,
 * `boardToolFacts`); `none` is a tool this installation, or this workspace's country, cannot connect.
 * Jury fix S4 (SELLER-18, 2026-12-04): the books' tools (Xero, QuickBooks, Odoo, Google Sheets) are not on Channels —
 * they are Books' own (Settings › Books › Connections) — and a tool that cannot be connected here is not drawn.
 */
export type BoardTools = Readonly<Record<'shopify' | 'catalogue' | 'stripe' | 'xero' | 'quickbooks' | 'odoo' | 'sheets', BoardState>>;

/** The tools as the board draws them: only those that can be connected here. A page that is the owner's alone is the
 * owner's door alone. */
export function toolNodes(tools: BoardTools | null, locale: Locale, viewer: Viewer): readonly BoardNode[] {
  const owner = viewer.isOwner;
  const text = (s: BoardState): string => t(locale, s === 'on' ? 'connect.state.connected' : 'connect.state.notConnected');
  const tool = (id: keyof BoardTools, label: string, logo: BrandLogo, href: string, door: boolean): BoardNode[] => {
    const state = tools?.[id] ?? 'none';
    if (state === 'none') return [];
    return [{ id, label, logo, href: door ? href : null, state, stateText: text(state) }];
  };
  return [
    ...tool('shopify', t(locale, 'side.shopify'), 'shopify', '/app/settings/business/shopify', owner),
    ...tool('catalogue', t(locale, 'waCatalog.title'), 'whatsapp', '/app/products/whatsapp', true),
    ...tool('stripe', 'Stripe', 'stripe', '/app/payments/stripe', owner && booksShown()),
  ];
}
