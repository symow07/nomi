import { esc } from './layout.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { solarSvg, type SolarName } from './icons.js';
import { markDetail } from '../../core/owner/brand.js';
import { settingsHref } from './settingsNavigation.js';
import { BOARD_ROW, BOARD_ROWS } from './switchboardStyle.js';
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
  /** The one fact a calm place must still say (WhatsApp answering only the listed numbers). */
  readonly note?: string;
};


const TONE: Readonly<Record<BoardState, string>> = { on: ' ok', attention: ' warn', off: '', none: '' };

function node(n: BoardNode, side: 'in' | 'out'): string {
  const mark = n.logo ? brandSvg('sb-logo', n.logo, 24, `sb-${n.id}`) : solarSvg('sb-logo sb-glyph', n.glyph ?? 'chat-round-dots', 24);
  const inner = `<span class="sb-tile">${mark}</span><span class="sb-text"><span class="sb-name">${esc(n.label)}</span>`
    + `<span class="sb-state"><span class="sb-st${TONE[n.state]}"><bdi>${esc(n.stateText)}</bdi></span>${n.note ? `<span class="sb-note"><bdi>${esc(n.note)}</bdi></span>` : ''}</span></span>`;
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
  const rows = BOARD_ROWS;
  const side = (id: 'in' | 'out', head: string, nodes: readonly BoardNode[]): string => nodes.length === 0 ? `<div class="sb-side sb-side-${id}"></div>`
    : `<section class="sb-side sb-side-${id}" aria-labelledby="sb-h-${id}"><h2 class="sb-head" id="sb-h-${id}">${esc(head)}</h2>
      <ul class="sb-list">${nodes.map((n) => node(n, id)).join('')}</ul></section>`;
  return `<div class="sb">
    ${side('in', o.inHead, o.inbound)}
    <div class="sb-mid" aria-hidden="true">
      <svg class="sb-lines" viewBox="0 0 100 ${rows * BOARD_ROW}" preserveAspectRatio="none" focusable="false">${lines(o.inbound, rows, 'in')}${lines(o.outbound, rows, 'out')}</svg>
      <span class="sb-seal">${markDetail(72, null)}</span>
    </div>
    ${side('out', o.outHead, o.outbound)}
  </div>`;
}

/**
 * The other side of the board: where the business sells and keeps its books. Each tool's state is read by the page
 * (app.ts, `boardToolFacts`); `none` is a tool this installation, or this workspace's country, cannot connect.
 */
export type BoardTools = Readonly<Record<'shopify' | 'catalogue' | 'stripe' | 'xero' | 'quickbooks' | 'odoo' | 'sheets', BoardState>>;

const BOOKS = '/app/settings/books/connections';

/** The tools as the board draws them. A page that is the owner's alone is the owner's door alone; the books' tools
 * open only where the workspace keeps its books here. */
export function toolNodes(tools: BoardTools | null, locale: Locale, viewer: Viewer): readonly BoardNode[] {
  const owner = viewer.isOwner, books = owner && booksShown();
  const text = (s: BoardState): string => t(locale, s === 'on' ? 'connect.state.connected' : s === 'attention' ? 'connect.state.attention'
    : s === 'off' ? 'connect.state.notConnected' : 'connect.state.notHere');
  const tool = (id: keyof BoardTools, label: string, logo: BrandLogo, href: string, door: boolean): BoardNode => {
    const state = tools?.[id] ?? 'none';
    return { id, label, logo, href: door && state !== 'none' ? href : null, state, stateText: text(state) };
  };
  return [
    tool('shopify', t(locale, 'side.shopify'), 'shopify', '/app/settings/business/shopify', owner),
    tool('catalogue', t(locale, 'waCatalog.title'), 'whatsapp', '/app/products/whatsapp', true),
    tool('stripe', 'Stripe', 'stripe', '/app/payments/stripe', books),
    tool('xero', t(locale, 'books.xero.title'), 'xero', `${BOOKS}#xero`, books),
    tool('quickbooks', t(locale, 'books.quickbooks.title'), 'quickbooks', `${BOOKS}#quickbooks`, books),
    tool('odoo', t(locale, 'books.odoo.title'), 'odoo', `${BOOKS}#odoo`, books),
    tool('sheets', t(locale, 'books.sheets.title'), 'sheets', `${BOOKS}#sheets`, books),
  ];
}
