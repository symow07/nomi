import { SETTINGS_AREA_CSS } from './settingsAreaStyle.js';
import { MONTH_REPORT_CSS } from './monthReportStyle.js';
import { SETUP_MINUTES_CSS } from './setupMinutesStyle.js';
import { FOLLOW_UP_CSS } from './followUpStyle.js';
import { FILTER_BAR_CSS } from './filterBarStyle.js';
import { LISTS_CSS } from './listsStyle.js';
import { EDIT_FOLD_CSS } from './editFoldStyle.js';
import { CONTROLS_CSS } from './controlsStyle.js';
import { CONVERSATION_LOOK_CSS } from './conversationLookStyle.js';
import { STATE_CSS } from './stateBlockStyle.js';
import { EMOJI_CSS } from './emojiMark.js';
import { pageFrom } from './helpTopics.js';
import { settingsHref } from './settingsNavigation.js';
import { ASSISTANT_AREA_CSS } from './assistantAreaStyle.js';
import { BOOKS_SPENDING_CSS } from './booksSpendingStyle.js';
import { BOOKS_AREA_CSS } from './booksAreaStyle.js';
import { BOOKS_INVOICE_CSS } from './booksInvoiceStyle.js';
import { PRODUCTS_CSS } from './productsStyle.js';
import { WA_CATALOGUE_CSS } from './waCatalogueStyle.js';
import { PRODUCT_IMPORT_CSS } from './productImportStyle.js';
import { BUSINESS_KINDS, countryOptions } from '../../core/owner/business.js';
import { zoneChoices, zoneLabelsAmong, zonesOf } from '../../core/owner/zones.js';
import { asksCurrency, currencyLabel, CURRENCY_CHOICES } from '../../core/owner/currencies.js';
import { type Locale, dirOf, LOCALES, LOCALE_LABEL } from '../../core/owner/i18n/locale.js';
import { messageLocale, type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName, businessName, needsYouCount, needsYouSince, teamNewCount, tn, workspaceFrozen, workspaceFrozenWhy, booksShown, viewerRole } from './say.js';
import { cssVariables } from '../../core/owner/css.js';
import { DESIGN_TOKENS, PUBLIC_TOKENS } from '../../core/owner/tokens.js';
import { railFigure } from './values.js';
import { markDetail, markSmall, faviconDataUri, copilotMark } from '../../core/owner/brand.js';
import { INSTALL_LINKS } from './phone.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LIVE_SCRIPT } from './liveScript.js';
import { ASK_PICTURE_SCRIPT } from './askPictureScript.js';
import { TYPE_CSS, TYPE_ZH_CSS, typeSetFor, facesFor, fontAt } from './type.js';
import { SPLIT_CSS } from './splitStyle.js';
import { INBOX_LIST_CSS } from './inboxListStyle.js';
import { CONVERSATION_CSS } from './conversationStyle.js';
import { CUSTOMERS_CSS } from './customersStyle.js';
import { CUSTOMER_TOOLS_CSS } from './customerToolsStyle.js';
import { shapeMask, SHAPE_BOX, SHAPE_CSS } from './marks.js';
import { icon, iconImage, iconMask, railIcon, solarSvg, type RailIcon, GO, BACK } from './icons.js';
import { agentMark } from './agentMark.js';
import { SECTIONS_CSS } from './sectionsStyle.js';
import { POLISH_CSS } from './polishStyle.js';
import { ALIGN_CSS } from './alignStyle.js';
import { WIDTH_CSS } from './widthStyle.js';
import { LIFT_CSS, DOOR_LIFT_CSS } from './liftStyle.js';
import { TODAY_FACE_CSS } from './todayFaceStyle.js';
import { FIT_CSS } from './fitStyle.js';
import { PHONE_CSS } from './phoneStyle.js';
import { INSTALL_CSS } from './installPage.js';
import { GLASS_CSS } from './glassStyle.js';
import { PREVIEW_CSS } from './customerPreviewStyle.js';
import { CUSTOMER_REDESIGN_CSS } from './customerRedesignStyle.js';
import { TEAM_SEATS_CSS } from './teamSeatsStyle.js';
import { PATTERNS_CSS } from './patternsStyle.js';
import { CONVERSATION_DESK_CSS } from './conversationDeskStyle.js';
import { COMPOSER_CSS } from './composerStyle.js';
import { SWITCHBOARD_CSS } from './switchboardStyle.js';
import { COMPOSER_SCRIPT } from './composerScript.js';
import { TABS_SCRIPT } from './tabsScript.js';
import { SITE_SCRIPT } from '../site/siteScript.js';
import { AREAS, sectionSidebar, sectionChooser, isSectionPage, type AreaId } from './sections.js';
import { mayLoad } from './thirdParty.js';

/**
 * M9.1 + ADR-0008 — The command-center shell (pure HTML), now locale-aware
 * (en/zh/ar) with RTL for Arabic and a language switcher. Owner language only.
 *
 * Phase A introduced the owner-facing brand "Nomi" while internal identifiers
 * kept the name `yiwuflow`. That split is reversed (B1): there is one name now.
 * The i18n KEYS are English-keyed by ADR-0008 and were never affected either
 * way — no owner-facing string ever contained the old name.
 */

/** Stable primary destinations. Visibility is applied once in shell. */
export const NAV: readonly { readonly href: string; readonly id: string }[] = [
  { href: '/app', id: 'home' },
  { href: '/app/inbox', id: 'inbox' },
  { href: '/app/customers', id: 'customers' },
  // Rule 158 (the owner, 2026-12-10): no Assistant entry. Its setup is in Settings, its daily work on Today; Copilot,
  // at the rail's foot, is the one AI entry.
  { href: '/app/products', id: 'products' },
  { href: '/app/books', id: 'books' },
  // The navigation block (2026-11-25): Reports is its own area; Copilot sits at the rail's foot, by Settings.
  { href: '/app/results', id: 'reports' },
  // Rule 172 (the owner, 2026-12-12): the team, each person's seat. Always drawn, a shop of one included (owner, 2026-12-12 16:46 UTC).
  { href: '/app/team', id: 'team' },
  // Jury fix E5–E7: the rail's foot holds Search, Alerts and Help, then Copilot and Settings.
  { href: '/app/search', id: 'search' },
  { href: '/app/alerts', id: 'alerts' },
  { href: '/app/help', id: 'help' },
  { href: '/app/assistant/ask', id: 'ask' },
  { href: '/app/settings', id: 'settings' },
];

/**
 * THE ADVISOR RUN — the assistant's settings: how much it does alone (first, whole), then its menu, one level
 * into Settings. Each screen sits under it (`employee.ts` `screenHref`). `/app/employee` and everything under it
 * redirect here, so a bookmark, an alert's link or a tab left open still arrives.
 */
export const ASSISTANT_HOME = '/app/assistant/permissions';

/**
 * THE WARMTH RUN — each entry's shape (icons.ts), so the eye finds it before
 * the word. The comment above (V1) took the emoji away for good reasons that
 * still hold: these are drawn by the product, in the text's colour, the same
 * on every device and beside every script.
 *
 * THE SOLAR NAV (2026-10-05) — drawn in Solar's Linear set (icons.ts, solar.ts),
 * the owner's choice after two trials: Today a rounded house, Inbox a tray,
 * Calendar a calendar with its days, Settings a gear. (The Icons run's
 * Phosphor drawings — a sun, a tray, a blank calendar, a gear — were these
 * entries' until then.) The assistant's entry is not here: it is the
 * assistant's own slot (`agentMark`), which the owner's character fills.
 */
export const NAV_ICON: Readonly<Record<string, RailIcon>> = {
  home: 'home-2', inbox: 'inbox', calendar: 'calendar', settings: 'settings',
  // The advisor run — the owner's choice: Solar's round chat bubble; since 2026-10-09 without its three dots; since
  // 2026-10-11 unlit, a plain rail icon like the others.
  advisor: 'chat-round', assistant: 'chat-round', customers: 'users-group-rounded', products: 'box', books: 'notebook-minimalistic',
  // Copilot ('ask') is not here: since 2026-12-09 it is its own character (`navGlyph`), never the assistant's bubble.
  reports: 'chart-2', team: 'users-group-two-rounded', search: 'magnifier', alerts: 'bell', help: 'question-circle',
};

/**
 * A rail entry's drawing. Copilot is its character (the owner, 2026-12-09: "a character for it … instead of the stars",
 * on the sidebar and on Copilot), drawn in the icon's box; every other entry is its line icon.
 */
export const navGlyph = (id: string): string => id === 'ask' ? copilotMark(28, 'ni cm') : railIcon(NAV_ICON[id] ?? 'home-2');


/**
 * Reached from a surface above rather than the nav. Nothing here was removed.
 *
 * EACH ROUTE NAMES THE PAGE THAT LINKS TO IT, and the integration walk asserts
 * the link is actually there. It used to be a flat list with the hub written in
 * a trailing comment and the walk hardcoding `r !== '/app/conversations' && r
 * !== '/app/analytics'` — so a route reached from anywhere but My factory had
 * to be added to an exclusion list by hand, and one that was forgotten would be
 * asserted against the wrong page. The comment is now the data.
 *
 * D — the drawer split. What you SELL sits under My business; how the assistant
 * BEHAVES under the assistant's own entry; how the installation is WIRED under
 * Setup. URLs did not move: `/app/settings/terms` is still where it was, it is
 * reached from My business now. A group marked `outreach` exists only for a
 * workspace whose outreach area is switched on (`isOutreachRoute` below).
 */
export const CONTEXTUAL_ROUTES_BY_HUB: readonly {
  readonly hub: string; readonly routes: readonly string[]; readonly outreach?: true;
}[] = [
  // The settings overhaul (2026-11-27, rule 104): ONE Settings area. Its menu page lists every settings page, so the
  // menu page is the hub of them all. Web chat, Telegram and TikTok are listed only where they can be connected, so
  // they are not named here; Team, Billing, Data, Shopify and the books' pages are the owner's.
  { hub: '/app/settings', routes: [
    ...['profile','hours','currency','data'].map(s=>'/app/settings/business/'+s), '/app/settings/team', '/app/settings/billing',
    '/app/settings/channels', '/app/settings/apps',
    ...['country','starting-balances','accounts','invoices-out','connections','fields'].map(s=>'/app/settings/books/'+s),
    '/app/settings/personal/account', '/app/settings/personal/notifications',
    // Rule 158: the assistant's setup pages are rows of the Settings menu.
    '/app/assistant/go-live', ASSISTANT_HOME, '/app/assistant/name', '/app/assistant/activity', '/app/assistant/knowledge',
    '/app/assistant/first-look', '/app/assistant/selling', '/app/assistant/promises', '/app/assistant/prices',
    '/app/assistant/knowledge/procedures', '/app/assistant/knowledge/to-you', '/app/assistant/knowledge/checks', '/app/assistant/practice',
    '/app/assistant/knows',
  ] },
  // The jury fixes (S4): Team's invite form and its table of roles, and Business profile's two parts, are sub-pages.
  { hub: '/app/settings/team', routes: ['/app/settings/team/invite', '/app/settings/team/roles'] },
  { hub: '/app/settings/business/profile', routes: ['/app/settings/business/profile/details', '/app/settings/business/profile/contact'] },
  { hub: '/app/settings/business/hours', routes: ['/app/settings/business/hours/holiday'] },
  // The jury fixes (S1): each place on the Channels board is a sub-page of Channels, opened from the board.
  { hub: '/app/settings/channels', routes: [...['whatsapp','meta','email'].map(s=>'/app/settings/channels/'+s), '/app/settings/business/shopify'] },
  // Rule 158: the sent replies to check are reached from Today, which shows the door only while some wait; the
  // page lights Today (`belongs`), and is no route a hub must always link to.
  // M38 — everyone the assistant may write to, reached from the list of
  // everyone who wrote. A — that list is Buyers now (it was Customers).
  { hub: '/app/customers', routes: ['/app/customers/outreach'], outreach: true },
  // S1 (0195) — the saved replies a person answers buyers with: kept under Buyers.
  { hub: '/app/inbox', routes: ['/app/inbox/replies'] },
  { hub: '/app/customers', routes: ['/app/customers/orders', '/app/customers/labels', '/app/customers/feedback'] },
  // The navigation block: what you sell through sits under Products (Shopify's own page is Settings › Connections;
  // Products keeps a shortcut to it, which the sidebar draws).
  { hub: '/app/products', routes: ['/app/products/add', '/app/products/whatsapp', '/app/payments/stripe'] },
  // C4.b — follow-ups are written for the people on her list, so they are
  // reached from it.
  // Writing and suppression remain per-contact workflows requiring an identity, not bare hub doors.
  // Their canonical and legacy route guards are covered by outreach-area and command integration tests.
  { hub: '/app/customers/outreach', routes: ['/app/customers/outreach/sequences', '/app/customers/outreach/find'], outreach: true },
  // The navigation block: Reports is its own area; the older address of its first page is still reached from it.
  // Jury K1 — "How it is going" (D3 left it as Going live's last door) left for Reports: its address opens Reports.
  { hub: '/app/results', routes: ['/app/analytics', '/app/results/month', '/app/onboarding/activity'] },
];

/**
 * A (2026-09-28) — an address that is another page now. Customers
 * (`/app/conversations`) merged into Buyers: the address answers with a
 * redirect to the one list (app.ts), and the buyer's own pages beneath it
 * (`/app/conversations/:id`) did not move — the URLs of pages do not move
 * (`docs/architecture/IA-PROPOSAL.md`) — and belong to Buyers, which `hubFor` reads here.
 */
export const MERGED_INTO_BUYERS = '/app/conversations';

export const CONTEXTUAL_ROUTES: readonly string[] =
  CONTEXTUAL_ROUTES_BY_HUB.flatMap((g) => g.routes);

/**
 * D — the outreach area, by address. Everything under these answers 404 for a
 * workspace whose area is off, and nothing links there. One list, read by the
 * gate in app.ts and by the tests that walk every page for stray links.
 */
export const OUTREACH_PREFIXES: readonly string[] = [
  '/app/contacts', '/app/prospects', '/app/sequences', '/app/channels/outreach',
  '/app/customers/outreach',
];
export const isOutreachRoute = (url: string): boolean => {
  const path = url.split('?')[0] ?? url;
  return OUTREACH_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
};

const under = (prefixes: readonly string[], url: string): boolean => {
  const path = url.split('?')[0]?.split('#')[0] ?? url;
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
};
/** Audit B14 — the export trade's pages (`tradesForExport`): 404 for a shop, a brand or an agency, read by the gate in app.ts. */
export const EXPORT_PREFIXES: readonly string[] = ['/app/settings/terms', '/app/settings/samples', '/app/settings/business/terms', '/app/settings/business/samples', '/app/customers/samples'];
export const isExportRoute = (url: string): boolean => under(EXPORT_PREFIXES, url);
/** Audit B17 — the Moroccan FEC and the CGNC chart (`keepsMoroccanBooks`): 404 for any other books. */
export const MOROCCAN_BOOKS_PREFIXES: readonly string[] = ['/app/books/fec', '/app/books/reports/fec', '/app/books/chart/cgnc'];
export const isMoroccanBooksRoute = (url: string): boolean => under(MOROCCAN_BOOKS_PREFIXES, url);

/**
 * The one "go deeper" link. Phase F: every surface used to grow its own — .more,
 * .fmore, .link, a bare <a> — so the same affordance looked different on every
 * page. One shape, one style, mirrored in RTL by `.go`.
 */
/**
 * Phase 5 / 6 — something at work, said in place: what is happening and three
 * dots that breathe (still for a reader who asked for less motion); a polite
 * status, heard once. The assistant's work carries its mark (`agentMark`);
 * anything else (Stripe confirming a card) does not.
 */
export const atWork = (text: string, assistant = false): string =>
  `<div class="block working" role="status">${assistant ? `${agentMark(16, 'am as')} ` : ''}<span>${esc(text)}</span>`
  + `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></div>`;

/**
 * Phase 6 — a page that is not there says so as a state, not a bare heading
 * and one word: what is missing, the likely reason, and the way back.
 */
/** UI Block 9 (F47) — a record that is not here is the state `unavailable`, drawn as the state block (stateBlock.ts):
 * its heading is the page's one h1, then the likely reason, then the one way back. */
export const missingPage = (locale: Locale, title: string, door: { readonly href: string; readonly label: string }): string =>
  `<section class="state" data-state="unavailable"><h1 class="page state-h">${esc(title)}</h1><p class="state-p">${esc(t(locale, 'common.notFoundBody'))}</p><p class="state-next">${deeper(door.href, door.label)}</p></section>`;

export const deeper = (href: string, label: string, extra = '', attrs = '', labelLanguage?: 'en'): string =>
  `<a class="deeper${extra ? ` ${extra}` : ''}" href="${settingsHref(href)}"${attrs ? ` ${attrs}` : ''}>${labelLanguage ? `<bdi lang="en" dir="ltr">${esc(label)}</bdi>` : esc(label)}${GO}</a>`;

/** The text an escaped fragment stands for: the inverse of `esc`, for the five it writes. */
export const unescapeHtml = (s: string): string =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&');

/**
 * THE ASSISTANT'S HAND (the design pass, 2026-09-29): its name where it is
 * the author, in the LIGHT magenta (`--color-assistant`; the deep one says
 * "waiting for you", the warmth pass). Only ever text; never on a link, a
 * button, a heading or the mark (`palette.test.ts`). The icons run
 * (2026-10-04): its NAME TAG, the name alone, where a four-pointed star used
 * to stand before it (over a reply it is the chip: its wash, its words).
 * `name` arrives escaped or is escaped here.
 */
export const byAssistant = (name: string): string =>
  `<span class="as">${esc(name)}</span>`;

/** Its opposite. The arrow is a mirrored span, never a character in the copy. */
export const back = (href: string, label: string, attrs = '', labelLanguage?: 'en'): string =>
  `<a class="back" href="${settingsHref(href)}"${attrs ? ` ${attrs}` : ''}>${BACK}${labelLanguage ? `<bdi lang="en" dir="ltr">${esc(label)}</bdi>` : esc(label)}</a>`;

/** CC-25 — the address of a conversation: one definition, shared with the alerts (G5). */
export { conversationUrl } from '../../core/owner/addresses.js';

/* D — a stack of doors (`.doors`) is styled once, in the shell: My business,
   the assistant's page and Setup each hold one. */

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A catalogue sentence in HTML: keep English fallback separate from the page's direction. */
export const wordsHtml = (locale: Locale, key: MessageKey, params?: Record<string, string | number>): string =>
  fallbackHtml(locale, key, esc(t(locale, key, params)));

/** Rule 121 — escaped HTML of the words under `key`, isolated as English only while this locale still falls back to
 * English for that key. A page never marks its own language's words `lang="en"`. */
export const fallbackHtml = (locale: Locale, key: MessageKey, html: string): string =>
  locale !== 'en' && messageLocale(locale, key) === 'en' ? `<bdi lang="en" dir="ltr">${html}</bdi>` : html;

/** The `labelLanguage` of `deeper` / `back` for the words under `key`: 'en' only while they fall back to English. */
export const labelLang = (locale: Locale, key: MessageKey): 'en' | undefined =>
  locale !== 'en' && messageLocale(locale, key) === 'en' ? 'en' : undefined;

/** The EN·中文·العربية switcher — links to the public /locale route, returns to `path`. */
export function switcher(locale: Locale, path: string): string {
  // A plain path stays plain: percent-encoding would put `%` into the page,
  // and the owner surface bans that character (settings-web.test.ts scans
  // for it). Anything with a query or an odd character is encoded as before.
  const raw = path || '/app';
  const next = /^[A-Za-z0-9/_.-]*$/.test(raw) ? raw : encodeURIComponent(raw);
  return `<div class="langsw" role="group" aria-label="${esc(t(locale, 'switcher.aria'))}">
    ${LOCALES.map((l) =>
      `<a class="${l === locale ? 'on' : ''}" hreflang="${l}" lang="${l}" href="/locale?set=${l}&next=${next}">${esc(LOCALE_LABEL[l])}</a>`,
    ).join('')}</div>`;
}

/**
 * UI correction Block 8 (audit F42) — the language choice on a public page, quietly: the language in use, in a small
 * button at the end of the page's top line; the same five links open under it (a disclosure, so it works with no
 * script). The pill (`switcher`) stays on the site, which is held byte for byte, and in Setup.
 */
export const langMenu = (locale: Locale, path: string): string =>
  `<details class="langmenu"><summary><span class="lm-label">${esc(t(locale, 'switcher.aria'))}</span>`
  + `<span class="lm-now" lang="${locale}">${esc(LOCALE_LABEL[locale])}</span></summary>${switcher(locale, path)}</details>`;

/**
 * PHASE 4 OF THE UI REBUILD (2026-10-02) — THE FOUR SIGNALS (`signal` in
 * tokens.ts): ok ✓, waiting ●, failed ✕ (the assistant's star was retired by the icons run). Colour does those
 * jobs and no others, and never alone: each is a shape as well as a hue.
 *
 * `signalMark` draws the shape as its own element, for a line that a shape
 * opens (a state line, a calendar entry, Today's sending line). The class
 * names are the stylesheet's older ones — `warn` is waiting (the deep magenta
 * since the warmth pass, `--color-needs`), `bad` the red of failed — kept so
 * one word does not mean two things in two places of the same file.
 */
export type Signal = keyof typeof DESIGN_TOKENS.signal;
const SIGNAL_CLASS: Readonly<Record<Signal, string>> = { ok: 'ok', waiting: 'warn', failed: 'bad' };
export const signalMark = (s: Signal): string =>
  `<span class="dot ${SIGNAL_CLASS[s]} shape s-${s}" aria-hidden="true"></span>`;
/**
 * THE WARMTH RUN'S RE-AUDIT (w4-whole-06) — something left TO DO that is not a
 * customer waiting: a setup step, a hold, a check. The same open ○, in the
 * secondary ink, so the magenta ○ keeps its one meaning — a customer waits for
 * you — and a chore never reads as one.
 */
export const todoMark = (): string =>
  `<span class="dot todo shape s-chore" aria-hidden="true"></span>`;

/**
 * THE WARMTH PASS (2026-10-04) — the one act that ANSWERS something waiting for
 * the owner, filled in the deep magenta (`--color-needs`) instead of the ink: a
 * variant of the primary act, never an ad-hoc colour. Exactly three acts, each
 * resolving an item the rail counts as waiting for you (`NEEDS_OWNER`):
 *
 *   - Send, on a reply waiting for the owner's review (the draft card);
 *   - Confirm, on an order the customer said yes to, waiting for the tap;
 *   - Reply, in a conversation handed to the reader (not to a colleague).
 *
 * Practice rehearses the same three cards and draws them the same way. Every
 * other primary act — Save, Add, Connect, Next — stays the ink fill, and the
 * deletion request keeps its red (it takes something away).
 * `warmth-pass.test.ts` holds the list, and that nothing else wears it.
 */
export const NEEDS_ACT = 'btn send needs';

/**
 * Where the stylesheet draws a signal's shape BEFORE a state's own words — a
 * pill, a field's error, a setting's value. The second `content` gives the
 * shape an empty alternative, so a screen reader says the words alone; a
 * browser that does not know that form keeps the first.
 * `phase4-colour.test.ts` holds that every use of a signal colour is either
 * here or named there with the way its shape is drawn.
 */
export const SIGNAL_BEFORE: Readonly<Record<Signal, readonly string[]>> = {
  ok: ['.pill.ok', '.pill.taught', '.sbx-trust.pass .verdict', '.chip.auto', '.sr-value.ok', '.p-tag.big', '.sb-st.ok'],
  // The warmth run's re-audit (w4-whole-06): magenta's ○ is a CUSTOMER waiting for you — a reply, a hand-over,
  // an order, a deletion asked. A chore or a check carries the same ○ in the secondary ink (TODO_BEFORE).
  waiting: ['.pill.warn', '.pill.reason', '.draft .held-why', '.chip.draft', '.pc-wait', '.sb-st.warn'],
  failed: ['.pill.bad', '.flash.bad', '.perr', '.fielderr', '.ev-d', '.sbx-trust.fail .verdict', '.chip.warn', '.sr-value.bad', '.prob.bad'],
};
/**
 * THE IDENTITY SYSTEM (2026-10-04) — THE NEEDS DOT. "Needs you" is said by a
 * SHAPE, not by the deep shade alone: a solid disc before the words, drawn (no
 * font draws it), in the words' own colour — deep on a light ground, white on
 * the deep fill. It has no text, so a screen reader hears the words alone. In a
 * forced-colours mode it keeps the system's text colour (`NEEDS_DOT_FORCED`).
 * Every other state's shape is DRAWN the same way (marks.ts, the type pass): no
 * face the product serves has ✓ ○ ✕, so a typed one came from the device's fonts.
 */
export const NEEDS_DOT = 'content:""; display:inline-block; inline-size:0.55em; block-size:0.55em; border-radius:var(--radius-chip); background:currentColor; vertical-align:baseline;';

const markBefore = (s: Signal, selectors: readonly string[]): string => {
  const list = selectors.map((x) => `${x}::before`).join(', ');
  if (s === 'waiting') return `  ${list} { ${NEEDS_DOT} margin-inline-end:0.4em; }`;
  return `  ${list} { content:""; ${SHAPE_BOX} ${shapeMask(s)} margin-inline-end:var(--space-4); }`;
};
/** Lines drawn with the chore's open ring before them, in their own (secondary) ink — never the needs dot. */
export const TODO_BEFORE: readonly string[] = ['.fwarn', '.imp-warn', '.sr-value.warn', '.prob:not(.bad)'];
const SIGNAL_CSS = `  /* Phase 4 — the four signals: a colour and a shape. */
${SHAPE_CSS}  .dot.todo { color:var(--color-ink-secondary); }
  ${TODO_BEFORE.map((x) => `${x}::before`).join(', ')} { content:""; ${SHAPE_BOX} ${shapeMask('chore')} margin-inline-end:var(--space-4); }
  .dot.ok { color:var(--color-ok); }
  /* The needs dot as an element (signalMark): the disc is its own box, the glyph it carries for a page read
     without the sheet is pushed out of it. */
  .dot.warn { color:var(--color-needs); display:inline-block; inline-size:0.55em; block-size:0.55em; border-radius:var(--radius-chip);
    background:currentColor; overflow:hidden; text-indent:1em; white-space:nowrap; vertical-align:baseline; }
  .dot.bad { color:var(--color-warn); }
  /* THE IDENTITY SYSTEM (2026-10-04) — THE ASSISTANT'S NAME TAG, its shape now that the four-point mark is gone:
     its wash as the ground, its light words, a chip, beside what it wrote. Draw it with .as-tag; the
     selectors after it are where its label is drawn today. The takeover pill is one: no mark before it. */
  .as-tag, .msg-by .as, #approve .top > .as, .card > p > .as { display:inline-flex; align-items:center; gap:var(--space-4);
    padding:2px var(--space-8); border-radius:var(--radius-chip); background:var(--color-assistant-wash); color:var(--color-assistant); font-weight:600; }
  .card > p > .as { font-size:var(--font-size-caption); }
  .pill.as { background:var(--color-assistant-wash); color:var(--color-assistant); }
  /* THE SOLAR RUN (2026-10-05) — every icon is Solar's Linear drawing (icons.ts). Its line is drawn at a fixed
     width on screen whatever the icon's size, and a little lighter as the icon gets smaller, so every icon
     reads at the nav's weight (measured side by side with the nav's 28 px): 1.75 px from 23 px up, 1.65 at 20
     to 22, 1.6 at 18 to 19.5, 1.5 at 17 and under. Each place below names its own; the assistant's mark grows
     with its words, so the larger words it stands in name theirs. */
  svg.sl * { vector-effect:non-scaling-stroke; }
  svg.sl > * { stroke-width:1.75px; }
  .sheet-x > .xi.sl > *, .dl-get > .ni.sl > *, .dl-who.dl-only .kind-icon.sl > *,
  .face-s .face-i svg.sl > * { stroke-width:1.65px; }
  .mo-e .kind-icon.sl > *, .face-xs .face-i svg.sl > *, .dl-say .am.sl > * { stroke-width:1.6px; }
  .am.sl > *, .mi.sl > *, .go > .gi.sl > *, .ir-reg .ni.sl > *, .dl-who .kind-icon.sl > * { stroke-width:1.5px; }
  .td-head .am.sl > * { stroke-width:1.75px; }
  /* The icons run (2026-10-04) — the assistant's slot drawn inline, as a MARK beside words (agentMark.ts): a little
     larger than the line's capitals and centred on them, in the colour its place gives it (the light shade, with .as). */
  .am { display:inline-block; flex:none; inline-size:1.15em; block-size:1.15em; vertical-align:-0.22em; }
  /* What a customer sent that is not words — a file, a voice note, a photo — before the words that say it, in the ink. */
  .mi { display:inline-block; flex:none; inline-size:1.15em; block-size:1.15em; vertical-align:-0.22em; margin-inline-end:var(--space-4); color:var(--color-ink); }
${(Object.keys(SIGNAL_BEFORE) as Signal[]).map((s) => markBefore(s, SIGNAL_BEFORE[s])).join('\n')}
  @media (forced-colors: active) {
    .dot.warn { inline-size:auto; block-size:auto; text-indent:0; background:none; }
    ${[...SIGNAL_BEFORE.waiting, '.btn.send.needs'].map((x) => `${x}::before`).join(', ')} { forced-color-adjust:none; }
  }
`;

/**
 * PHASE 5 OF THE UI REBUILD (2026-10-02) — MOTION; RETUNED BY THE MOTION PASS
 * (2026-10-04). The owner: "Motion is wired but unfeelable … retune the whole
 * motion layer to land around 200 ms with enough travel to be felt and a
 * natural settle." docs/architecture/MOTION-TRUTH.md measured why nothing read as motion:
 * 8 px on a curve that did 90 per cent of it in 100 ms, played while the page
 * was still appearing; nothing left, nothing moved between pages.
 *
 * Now, from the tokens (`motionMs`, `motionEase`, `motionTravelPx`, `motionScale`):
 *
 *   arriving   220 ms, the gentle ease-out, only for what completes: a notice
 *              after a save, and the draft drawn in place once the assistant
 *              has written it — 16 px, from transparent. UI Block 9 (F44): a
 *              page an owner opens many times a day arrives still — Today's
 *              band and faces, a menu's groups, the at-work line and a fold
 *              drawn open no longer rise in on every arrival
 *   opening    a fold opened by hand fades in and drops 8 px (220 ms); one the
 *              page draws open does not move
 *   dialogs    the question grows in from 0.96 and 16 px; the profile card
 *              springs up 48 px over 250 ms (from the screen's foot on a
 *              phone); both sink away in 160 ms when closed, with their dimming
 *   the toast  slides in 24 px from its own edge, and back out the same way
 *   pages      the next page is simply there (UI Block 9, F44: the content's
 *              fade and 12 px rise played on every navigation). Nothing
 *              crosses from one page to the next (the owner, 2026-11-27): the
 *              cross-document transition could only start once the next page
 *              had arrived, drew the page over the bars for its 250 ms, and
 *              held every click until it ended. No page opts into one
 *   hand       a hover or a press settles both ways (160 ms): a control
 *              presses to 0.97 and comes back; a rail icon lifts 2 px, and
 *              a press sets it back down
 *   the rail   the icon of the page you arrive on settles into its place,
 *              filled (2 px, 220 ms)
 *
 * Every rule that moves anything sits inside `prefers-reduced-motion:
 * no-preference` so a reader who asked for less
 * gets none of it; the block after it stops anything else that would move.
 * `phase5-motion.test.ts` holds that, the durations by name, and that each
 * rule's selector is one the pages really draw.
 */
const MOTION_CSS = `  @media (prefers-reduced-motion: no-preference) {
    .btn, .sp-btn, .srow, :is(a,button).navlink, .tab, .deeper, summary, nav.side .ni {
      transition: background-color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease),
        box-shadow var(--motion-fast) var(--motion-ease), color var(--motion-fast) var(--motion-ease),
        transform var(--motion-fast) var(--motion-ease); }
    .btn:active, .sp-btn:active, a.srow:active, .tab:active, nav.side :is(a,button).navlink:active { transform:scale(var(--motion-scale-press)); }
    nav.side :is(a,button).navlink:hover .ni { transform:translateY(calc(-1 * var(--travel-nudge))); }
    nav.side :is(a,button).navlink:active .ni { transform:none; }
    nav.side a.navlink.active .ni { animation:nomi-settle var(--motion-normal) var(--motion-ease); }
    /* A fold moves when it is opened, never because a page arrived with it open. Hiding waits only when closing:
       opening must expose its fields to the very next Tab. */
    details[open]::details-content { transition:opacity var(--motion-normal) var(--motion-ease), transform var(--motion-normal) var(--motion-ease); }
    details:not([open])::details-content { opacity:0; transform:translateY(calc(-1 * var(--travel-fold))); transition:opacity var(--motion-fast) var(--motion-ease-in), content-visibility var(--motion-fast) allow-discrete; }
    details > summary::before { transition:transform var(--motion-fast) var(--motion-ease); }
    .flash, main[data-drawn-again] #approve { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; }
    .working .dots i { animation:nomi-breathe var(--motion-max) var(--motion-ease) infinite alternate; }
    .working .dots i + i { animation-delay:var(--motion-fast); }
    .working .dots i + i + i { animation-delay:var(--motion-normal); }
    .face-link[aria-busy="true"] .face { animation:nomi-breathe var(--motion-max) var(--motion-ease) infinite alternate; }
    dialog.ask, dialog.sheet, dialog.ask::backdrop, dialog.sheet::backdrop {
      transition: opacity var(--motion-fast) var(--motion-ease-in), transform var(--motion-fast) var(--motion-ease-in),
        overlay var(--motion-fast) allow-discrete, display var(--motion-fast) allow-discrete; }
    dialog.ask:not([open]), dialog.sheet:not([open]) { opacity:0; transform:translateY(var(--travel-rise)) scale(var(--motion-scale-enter)); }
    dialog.ask:not([open])::backdrop, dialog.sheet:not([open])::backdrop { opacity:0; }
    dialog.ask[open] { transition-duration:var(--motion-normal); transition-timing-function:var(--motion-ease); }
    dialog.sheet[open] { transition-duration:var(--motion-max); transition-timing-function:var(--motion-spring); }
    dialog.ask[open]::backdrop, dialog.sheet[open]::backdrop { transition-duration:var(--motion-normal); transition-timing-function:var(--motion-ease); }
    @starting-style {
      dialog.ask[open] { opacity:0; transform:translateY(var(--travel-rise)) scale(var(--motion-scale-enter)); }
      dialog.sheet[open] { opacity:0; transform:translateY(var(--travel-sheet)) scale(var(--motion-scale-enter)); }
      dialog.ask[open]::backdrop, dialog.sheet[open]::backdrop { opacity:0; }
    }
    .toast { animation:nomi-toast-in var(--motion-normal) var(--motion-ease) both; }
    [dir="rtl"] .toast { animation-name:nomi-toast-in-rtl; }
    .toast.out { animation:nomi-toast-out var(--motion-fast) var(--motion-ease-in) both; }
    [dir="rtl"] .toast.out { animation-name:nomi-toast-out-rtl; }
  }
  @media (prefers-reduced-motion: reduce) {
    /* The record disclosure margin must settle immediately, not animate through the global 1ms duration. */
    .record-section>summary { transition-property:none; }
    *, *::before, *::after { animation-duration:1ms !important; animation-iteration-count:1 !important;
      animation-delay:0s !important; transition-duration:1ms !important; scroll-behavior:auto !important;
      animation-name:none !important; transition-property:none !important; }
  }
  @keyframes nomi-settle { from { opacity:0.5; transform:translateY(calc(-1 * var(--travel-nudge))); } }
  @keyframes nomi-rise { from { opacity:0; transform:translateY(var(--travel-rise)); } }
  @keyframes nomi-breathe { from { opacity:0.25; } to { opacity:1; } }
  @keyframes nomi-toast-in { from { opacity:0; transform:translateX(var(--travel-toast)); } }
  @keyframes nomi-toast-out { to { opacity:0; transform:translateX(var(--travel-toast)); } }
  @keyframes nomi-toast-in-rtl { from { opacity:0; transform:translateX(calc(-1 * var(--travel-toast))); } }
  @keyframes nomi-toast-out-rtl { to { opacity:0; transform:translateX(calc(-1 * var(--travel-toast))); } }
  @keyframes nomi-toast-up { from { opacity:0; transform:translateY(var(--travel-toast)); } }
  @keyframes nomi-toast-down { to { opacity:0; transform:translateY(var(--travel-toast)); } }
  /* The assistant at work: its mark, what it is doing, three dots. One run of text, so the dots follow
     the last word when the words wrap (w4-conversation-25), not the far edge of the line. */
  .working { display:block; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .working .dots { display:inline-flex; gap:var(--space-4); margin-inline-start:var(--space-8); vertical-align:middle; }
  .working .dots i { width:6px; height:6px; border-radius:var(--radius-chip); background:var(--color-ink-secondary); }
  /* Asking first: the product's own dialog over a dimmed page. */
  dialog.ask { border:0; border-radius:var(--radius-panel); padding:var(--space-24); max-width:var(--measure-form);
    inline-size:min(var(--measure-form), calc(100vw - var(--space-32))); box-shadow:var(--shadow-lift2);
    background:var(--color-surface); color:var(--color-ink); }
  dialog.ask::backdrop { background:var(--color-ink); opacity:0.35; }
  /* THE WARMTH RUN, phase 3 — THE PROFILE CARD (customerCard.ts): a rounded
     panel, the face large at its head, two figures, what they bought, and one
     action at its foot. As a page it sits in the column; lifted by the script
     into its sheet, it springs up over the page — from the bottom edge on a
     phone, where it is a bottom sheet. */
  .pcard { display:flex; flex-direction:column; gap:var(--space-16); max-width:var(--measure-form); margin-inline:auto;
    padding:var(--space-24); background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); }
  .pc-top { display:flex; flex-direction:column; align-items:center; gap:var(--space-4); text-align:center; }
  .pc-top .face { margin-block-end:var(--space-8); }
  .pc-name { margin:0; font-size:var(--font-size-display); font-weight:700; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); overflow-wrap:anywhere; }
  .pc-meta { margin:0; display:flex; flex-wrap:wrap; justify-content:center; gap:var(--space-4) var(--space-12);
    color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .pc-wait { margin:0; color:var(--color-needs); font-weight:600; font-size:var(--font-size-small); }
  .pc-regular { margin:0; color:var(--color-ink-secondary); font-weight:600; font-size:var(--font-size-caption); }
  .pc-facts { display:grid; grid-template-columns:1fr 1fr; gap:var(--space-8); margin:0; }
  .pc-facts > div { padding:var(--space-12) var(--space-16); background:var(--color-sand); border-radius:var(--radius-card); }
  .pc-facts dt { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .pc-facts dd { margin:0; font-size:var(--font-size-display); font-weight:300; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
  .pc-h { margin:0 0 var(--space-4); font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); }
  .pc-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-4); }
  .pc-qty, .pc-none { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .pc-none { margin:0; }
  .pc-top + .pc-facts, .pc-things + .pc-open { margin-block-start:var(--space-4); }
  /* Phase 9 (w4-customers-26) — the card's one action is the primary one: the brand fill (the identity system), its words inside their own padding
     (scoped to the card, so it is not the plain door's colour and inset, which the shell draws later). */
  .pcard .pc-open { align-self:stretch; width:auto; justify-content:center; min-height:48px; padding:var(--space-12) var(--space-16);
    border-radius:var(--radius-control); background:var(--color-brand); color:var(--color-surface); font-weight:600; }
  .pcard .pc-open .go { color:var(--color-surface); }
  .pcard .pc-open:hover, .pcard .pc-open:focus-visible { box-shadow:var(--shadow-lift2); }
  dialog.sheet { border:0; padding:0; background:transparent; color:var(--color-ink); overflow:visible;
    inline-size:min(var(--measure-form), calc(100vw - var(--space-32))); max-width:var(--measure-form); }
  dialog.sheet::backdrop { background:var(--color-ink); opacity:0.35; }
  dialog.sheet .pcard { box-shadow:var(--shadow-lift2); max-block-size:calc(100vh - 2 * var(--space-48)); overflow-y:auto; }
  .sheet-bar { display:flex; justify-content:flex-end; margin:0 0 var(--space-8); }
  .sheet-x { display:inline-grid; place-items:center; inline-size:44px; block-size:44px; border:0; border-radius:var(--radius-chip); background:var(--color-surface);
    color:var(--color-ink); cursor:pointer; box-shadow:var(--shadow-lift1); }
  .sheet-x > .xi { inline-size:20px; block-size:20px; }
  @media (max-width: 720px) {
    dialog.sheet { inline-size:100%; max-width:100%; margin:auto 0 0; }
    dialog.sheet .pcard { border-end-start-radius:0; border-end-end-radius:0; max-block-size:calc(100vh - 2 * var(--space-48)); }
    .sheet-bar { padding-inline:var(--space-8); }
  }
  .ask-q { margin:0 0 var(--space-16); }
  /* Phase 9 (cross-new-04) — the two buttons share one row on a phone: a long word wraps inside its own button. */
  .ask-acts { display:flex; gap:var(--space-8); flex-wrap:nowrap; align-items:stretch; }
  .ask-acts .btn { min-width:0; }
  .ask-acts [data-ask-yes] { flex:1 1 auto; }
  .ask-acts [data-ask-no] { flex:none; }
  /* Phase 6 — a form on its way does not take a second press. The owner, 2026-12-15: no dots after the button's word
     while it goes ("I hate that"); the button stays exactly as it was pressed. */
  .btn[aria-busy="true"] { cursor:progress; }
  /* Undo, inside the notice that says what was done. */
  .flash.has-undo { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8) var(--space-16); flex-wrap:wrap; }
  .flash .undo { margin:0; }
${PREVIEW_CSS}
${CUSTOMER_REDESIGN_CSS}
${TEAM_SEATS_CSS}`;

/**
 * The switcher's rules, defined once: the shell carries them, and so does a
 * public document that shows the switch (the site, Phase 5) — it does not get
 * the shell's stylesheet, and a second copy of these rules would drift.
 */
export const LANGSW_CSS = `  .langsw { display:inline-flex; gap:var(--space-4); background:var(--color-sand);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); padding:3px; }
  /* Phase 9 (public-missed-09) — the same pill on the site, the door and the shell:
     names, not underlined links. */
  .langsw a { display:inline-flex; align-items:center; min-height:44px; padding:0 var(--space-8);
    border-radius:var(--radius-chip); font-size:var(--font-size-caption);
    color:var(--color-ink-secondary); white-space:nowrap; text-decoration:none; }
  /* Five names fit a 360 px phone with the narrow padding; a wider screen gets the roomier one. */
  @media (min-width: 25rem) { .langsw a { padding:0 var(--space-12); } }
  /* The switcher is chrome. A solid jade fill made it the loudest object
     on a page whose subject was somebody's business. */
  .langsw a.on { background:var(--color-surface); color:var(--color-brand); font-weight:600; }
`;

/**
 * Block 8 (F42) — the language menu's rules: one small bordered button (the language's word for "Language" in small
 * type, then the language in use), and the five names as a short list under it. The chosen one is ink, in weight.
 */
export const LANGMENU_CSS = `  .langmenu { position:relative; margin:0; padding:0; border:0; flex:none; }
  .langmenu > summary { display:inline-flex; align-items:center; gap:var(--space-8); min-height:44px; padding:0 var(--space-12);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink);
    font-size:var(--font-size-caption); line-height:1.2; cursor:pointer; list-style:none; white-space:nowrap; }
  .langmenu > summary::-webkit-details-marker, .langmenu > summary::before { display:none; }
  .langmenu > summary:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .langmenu > summary::after { content:""; inline-size:0.4em; block-size:0.4em; border-inline-end:2px solid currentColor;
    border-block-end:2px solid currentColor; transform:translateY(-0.12em) rotate(45deg); }
  .langmenu[open] > summary::after { transform:translateY(0.12em) rotate(-135deg); }
  .langmenu > summary:dir(rtl)::after { transform:translateY(-0.12em) rotate(-45deg); }
  .langmenu[open] > summary:dir(rtl)::after { transform:translateY(0.12em) rotate(135deg); }
  .langmenu .lm-label { color:var(--color-ink-secondary); }
  .langmenu .lm-now { font-weight:600; }
  .langmenu > .langsw { position:absolute; inset-inline-end:0; z-index:5; margin-block-start:var(--space-4);
    display:flex; flex-direction:column; gap:0; min-inline-size:11rem; padding:var(--space-4); background:var(--color-surface);
    border:1px solid var(--color-border); border-radius:var(--radius-card); }
  .langmenu > .langsw a { justify-content:flex-start; padding:0 var(--space-12); border-radius:var(--radius-control); color:var(--color-ink); }
  .langmenu > .langsw a.on { background:var(--color-sand); color:var(--color-ink); font-weight:600; }
  @media (max-width: 22rem) { .langmenu .lm-label { display:none; } }
`;

/**
 * The stylesheet holds NO literal colour and NO literal type size. Every one is
 * `var(--…)`, emitted by `cssVariables()` from `DESIGN_TOKENS`. This file used
 * to hand-write all of them, which is how the product shipped 15px/1.5 in cold
 * blue-grey while the token file described 17px/1.6 on warm paper, and how
 * `design-system.test.ts` asserted `base >= 16` and passed for months.
 *
 * Tints are `--color-*-wash` / `--color-*-line` tokens, not `color-mix(… 12% …)`:
 * the owner surface bans the `%` character in rendered HTML, and a CSS
 * percentage trips that rule exactly as a fake metric would. If you need a
 * colour that is not here, add it to `DESIGN_TOKENS.color` — it becomes a
 * variable on its own, with no edit to the emitter.
 */
/**
 * The face's rules (faces.ts), drawn in the shell's sheet and, from here, on the one public
 * page that shows a face (the site's example, w4-public-03), so the class is defined once.
 */
export const FACE_CSS = `  .face { position:relative; display:inline-grid; place-items:center; flex:none; overflow:hidden;
    border-radius:var(--radius-chip); inline-size:40px; block-size:40px; font-size:var(--font-size-base);
    font-weight:600; line-height:1; user-select:none; }
  .face-xs { inline-size:24px; block-size:24px; font-size:var(--font-size-caption); }
  .face-s { inline-size:32px; block-size:32px; font-size:var(--font-size-small); }
  .face-l { inline-size:56px; block-size:56px; font-size:var(--font-size-title); }
  .face-xl { inline-size:96px; block-size:96px; font-size:var(--font-size-hero); }
  .face-i { display:grid; place-items:center; inline-size:100%; block-size:100%; }
  /* The Solar run — the person drawn for a customer with no name yet is Solar's, at 1.4em of the face's size; its
     line is the one for the size it is drawn at (18 px on the smallest face, 24 on the usual one). */
  .face-i svg { inline-size:1.4em; block-size:1.4em; }
  .face-p { position:absolute; inset:0; inline-size:100%; block-size:100%; object-fit:cover; }
  .face.t1 { background:var(--face-1-bg); color:var(--face-1-fg); }
  .face.t2 { background:var(--face-2-bg); color:var(--face-2-fg); }
  .face.t3 { background:var(--face-3-bg); color:var(--face-3-fg); }
  .face.t4 { background:var(--face-4-bg); color:var(--face-4-fg); }
  .face.t5 { background:var(--face-5-bg); color:var(--face-5-fg); }
  .face.t6 { background:var(--face-6-bg); color:var(--face-6-fg); }
  .face.t7 { background:var(--face-7-bg); color:var(--face-7-fg); }
  .face.t8 { background:var(--face-8-bg); color:var(--face-8-fg); }`;

const STYLE = `
${cssVariables()}
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--color-paper); color: var(--color-ink);
    font: var(--font-size-base)/var(--line-height) var(--font-family); letter-spacing: var(--tracking-body);
    font-optical-sizing: auto; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
  a { color: inherit; text-decoration: none; }
  /* The identity system (2026-10-04) — what the owner selects is lifted out in the brand. */
  ::selection { background:var(--color-brand); color:var(--color-surface); }
  /* Anything a PERSON says — her draft, a buyer's quoted words. Never a label. */
  .voice { font-family: var(--font-voice); }
  /* THE WARMTH RUN (2026-10-03) — a customer's face (faces.ts): their photo laid
     on their coloured initial, round. The initial is always there under it, so a
     photo that does not arrive leaves the initial, never a hole. */
${FACE_CSS}
  .face-link { display:inline-flex; align-items:center; gap:var(--space-8); color:inherit; min-width:0; }
  .face-link:focus-visible { outline:none; box-shadow:none !important; }
  .face-link:focus-visible .face { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  /* w4-whole-22 — a pressed face is opening its card: it dims until the card is there. */
  .face-link[aria-busy="true"] .face { opacity:0.6; }
  .layout { display: grid; grid-template-columns: 208px 1fr; min-height: 100vh; }
  /* A grid child does not shrink below its own content unless told to: its
     default min-width is auto, so one unbreakable string — a long sku, a URL a
     buyer pasted — widens the content track and scrolls the whole page
     sideways. Nothing in the product does that today; this is the guard, not a
     repair. */
  .layout > * { min-width: 0; }
  /* The rail (the design pass): its groups down the side, Setup and Log out
     at its foot, and the whole of it in view while the page scrolls. */
  nav.side { background: var(--color-paper); border-inline-end: 1px solid var(--color-border);
    padding: var(--space-16) var(--space-12); display:flex; flex-direction:column;
    position:sticky; top:0; height:100vh; overflow-y:auto; }
  .navgroup + .navgroup { margin-top: var(--space-12); }
  .navfoot { margin-top:auto; padding-top: var(--space-16); }
  .brand { display:flex; align-items:center; gap:var(--space-8); font-weight: 700;
    font-size: var(--font-size-base); padding: 6px 12px 18px; letter-spacing: var(--tracking-tight); }
  .brand .mark { flex:none; }
  /* Two cuts of one mark (brand.ts): the detail cut beside the word on a desktop,
     the small reversed cut alone in the phone nav — below 40px the pale disc
     would not read. One is drawn at a time. */
  .brand .mark-detail { display:flex; }
  .brand .mark-small { display:none; }
  .brand small { display:block; color:var(--color-ink-secondary); font-weight:500;
    font-size:var(--font-size-caption); letter-spacing:0; margin-top:var(--space-4); }
  /* CC-14 — the business's own name leads the block, and a long one wraps
     inside the rail rather than widening it. */
  /* Phase 9 (V1-014, V1-099) — a Chinese name is one word: it breaks only at
     its spaces. One too long to sit beside the mark goes under it, where the
     rail's whole width is its own; a word longer than the rail still breaks. */
  .brand { flex-wrap:wrap; }
  .brand .brandname { flex:1 1 0; max-width:100%; overflow-wrap:break-word; }
  .brand .brandname bdi { word-break:keep-all; }
  /* On a phone the rail is one row with no room for a name, so the name heads
     Today instead: one line that scrolls away with the page. Drawn on the
     phone only; the rail carries it everywhere else. */
  .business-name { display:none; margin:0 0 var(--space-4); font-size:var(--font-size-caption);
    font-weight:600; color:var(--color-ink-secondary); overflow-wrap:anywhere; }
  /* CC-20 — the way past the nav for a keyboard: out of sight until it has
     focus, then the first thing on the page, over the rail. */
  .skip { position:absolute; top:calc(-2 * var(--space-48)); inset-inline-start:var(--space-8); z-index:3;
    padding:var(--space-8) var(--space-16); border-radius:var(--radius-card);
    background:var(--color-surface); color:var(--color-ink); box-shadow:var(--shadow-lift2);
    font-size:var(--font-size-small); font-weight:600; min-height:44px; display:inline-flex; align-items:center; }
  .skip:focus, .skip:focus-visible { top:var(--space-8); }
  /* THE WARMTH RUN, phase 1 — each entry is its shape and its word. */
  /* The icons run (2026-10-04) — the icon is level with the word's FIRST line, not with the word and its count
     together: the row starts at the top, its padding centres one line in the row's height, and the icon
     sits in that line (the Solar nav: a 28 px icon in a 24 to 26 px line). It used to drop 10.5 px under its word. */
  /* The Solar nav (2026-10-05) — airier, as the owner asked: each entry 52 px tall (it was 44), 16 px between
     the icon and its word (12), and 8 px between entries (4). */
  nav.side :is(a,button).navlink { display: flex; align-items: flex-start; gap: var(--space-16); padding: var(--space-8) var(--space-12);
    padding-block: calc((52px - 1lh) / 2);
    min-height: 52px; border-radius: var(--radius-control); color: var(--color-ink-secondary);
    font-size: var(--font-size-small); font-weight:500; margin-bottom: var(--space-8); }
  /* The Solar nav (2026-10-05) — Solar's Linear drawings at 28 px (the Icons run's 24, sized up 15 per cent):
     a 1.5-unit line on a 24-unit square, so 1.75 px, between the stems of the 15 px words beside it at 500
     (1.5 to 1.6 px) and at 600 (1.9). Every icon in the ink, the wordmark's near-black, whatever the
     colour of its word. */
  nav.side .ni { flex:none; inline-size:28px; block-size:28px; margin-block:calc((1lh - 28px) / 2); color: var(--color-ink); }
  /* The fix wave (the guide's frames, 1024 px) — the word and its count wrap TOGETHER: the word keeps
     itself whole (never a letter a line), and where the two do not fit side by side the count goes
     under the word, aligned with it. On a phone the pair dissolves into the tile (display:contents). */
  nav.side .nl-body { display:flex; flex:1 1 auto; flex-wrap:wrap; align-items:center; column-gap:var(--space-8); row-gap:0; min-width:0; }
  nav.side .nl-text { flex:0 1 auto; max-inline-size:100%; overflow-wrap:break-word; }
  html[lang="zh"] nav.side .nl-text { word-break:keep-all; }
  /* An icon that points (Log out's arrow, a reply's) is mirrored on a right-to-left page, wherever it is drawn. */
  [dir="rtl"] svg.flips { transform:scaleX(-1); }
  nav.side :is(a,button).navlink:hover { background: var(--color-surface); color: var(--color-ink); }
  /* The accountant's Log out is a button in a form (it posts): the form gives way, and the button takes a link's face and width. */
  nav.side .navout { display:contents; }
  @media (min-width: 721px) { nav.side .navfoot.has-me .navout { display:none; } }
  nav.side button.navlink { appearance:none; background:none; border:0; font:inherit; color:inherit; text-align:start; cursor:pointer; inline-size:100%; box-sizing:border-box; }
  /* The entry you are on is unmistakable without a colour: a raised white
     tile on the rail's grey, its word in weight, its icon in the deep magenta
     (the colour one job's variable). The Solar nav: the same line drawing as
     at rest — never a filled icon; the owner's "white pill with a deep-magenta
     icon". The needs dot means something waits, and it never sits on the icon
     of the entry you are on. */
  nav.side a.navlink.active { background: var(--color-surface); color: var(--color-ink); font-weight:600;
    box-shadow: var(--shadow-lift1); }
  nav.side a.navlink.active .ni { color: var(--color-nav-active); }
  /* The rail's one number: customers waiting for the owner. Wine under a white figure, the owner's choice; the row's dot is
     the same wine. Hidden at nothing; on a phone it rides the icon's corner. */
  nav.side .navcount { display:inline-flex; align-items:center; justify-content:center; flex:none; white-space:nowrap; min-inline-size:1.6em; padding:0 var(--space-4);
    font-size:var(--font-size-caption); font-weight:700; color:var(--color-surface); background:var(--color-coin);
    border-radius:var(--radius-chip); font-variant-numeric:tabular-nums; line-height:1.6; }
  /* V1 · option A (2026-09-24) — there is no header band. The nav row is the
     chrome; the language switch and log out are the first rows of Setup, and
     the login page keeps its own switcher. */
${LANGSW_CSS}
  /* M49 — THE COLUMN. One measure for the whole product, centred in the space
     beside the nav rather than stuck against it. At 2000px the old page put a
     1040px block hard left and left 700px of nothing to its right, which reads
     as a window that failed to fill rather than a sheet placed on a desk.
     Centred is a decision; the accidental middle was not. */
  main { padding: var(--space-32); max-width: var(--measure-column); margin-inline: auto; width: 100%; }
  /* Prose is allowed to be narrower INSIDE the column. It may not be a
     different number: these two classes are the only prose measures there are. */
  .measure-prose { max-width: var(--measure-prose); }
  .measure-form { max-width: var(--measure-form); }
  /* Phase 9 (settings-a-new-19, settings-a-missed-17) — a heading that wraps breaks into even lines, never one word alone. */
  /* The type pass (2026-10-04) — the page title is the top of the hierarchy: the largest size, bold, closed up. */
  /* The UI correction (2026-11-13, audit F01) — one page-title role on every route: display (26), semibold; 24 on a phone. */
  h1.page { font-size:var(--font-size-display); font-weight:600; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight);
    margin: 0 0 var(--space-24); text-wrap:balance; }
  @media (max-width: 560px) { h1.page { font-size:var(--font-size-overview-phone); } }
  /* The hairline in --shadow-lift1 does what a 1px border used to; two would
     read as a double rule at the same edge. */
  .card { background:var(--color-surface); border:0; border-radius:var(--radius-card);
    box-shadow:var(--shadow-lift1); padding:var(--space-24); margin:var(--space-16) 0; }
  /* Phase F: section headings speak to the owner in her own sentence case.
     The 13px tracked-uppercase eyebrow was the one SaaS tell the product had. */
  .card h2, .block h2, main h2 { font-size:var(--font-size-title); font-weight:600; line-height:var(--line-height-tight);
    color:var(--color-ink); margin:0 0 var(--space-12); text-transform:none; letter-spacing:var(--tracking-tight); text-wrap:balance; }
  /* Phase 9 (missed-19, missed-21) — a heading that wraps leaves no word alone on its last line; nor does a paragraph. */
  h1.page, main h2, main h3 { text-wrap:balance; }
  main p, main li { text-wrap:pretty; }

  /* Counts. Never a KPI tile — a plain line, the way Today has always drawn it. */
  .stats { display:flex; flex-direction:column; }
  .stat { display:flex; align-items:baseline; gap:var(--space-8); padding:8px 0;
    border-bottom:1px solid var(--color-border); }
  .stat:last-child { border-bottom:0; }
  .stat .v { font-size:var(--font-size-base); font-weight:600; color:var(--color-ink);
    font-variant-numeric:tabular-nums; min-width:2.5em; }
  .stat .l { font-size:var(--font-size-small); color:var(--color-ink-secondary); }

  /* One pill. It marks STATE — never decoration, never a label wearing a costume. */
  .pill { display:inline-block; padding:4px 10px; border-radius:var(--radius-chip);
    font-size:var(--font-size-caption); font-weight:600;
    margin-inline-end:var(--space-8); margin-block-end:var(--space-8); white-space:nowrap; }
  .pill.ok { background:var(--color-ok-wash); color:var(--color-ok); }
  /* B20 — a pill that holds a sentence (what a file goes without, a journal's gaps) wraps inside the page's measure:
     on a phone it ran 820 px wide and the whole page scrolled sideways. */
  .pill.long { white-space:normal; max-width:100%; overflow-wrap:anywhere; }
  .pill.bad { background:var(--color-warn-wash); color:var(--color-warn); }
  .pill.warn { background:var(--color-needs-wash); color:var(--color-needs); }
  .pill.owner { background:var(--color-sand); color:var(--color-ink); font-weight:600; }
${SIGNAL_CSS}${MOTION_CSS}
  /* One button (the design pass, 2026-09-29). The primary act is the one
     FILL on a screen; every other button is outlined in Stone on white, its
     words ink; a quiet one is words; red takes something away.
     The identity system (2026-10-04) — the ordinary primary act (Save, Add,
     Connect, Next) is filled in the BRAND magenta. The act that answers
     something WAITING for the owner (.btn.send.needs, NEEDS_ACT: Send on a
     reply waiting for review, Confirm on an order waiting for the tap, Reply
     in a conversation handed to you) is the DEEP fill, and its word is led
     by the white needs dot — so it is told from Save by its shape, not by
     its shade alone. The light magenta is never a button. A fill's edge is
     the fill itself (a transparent border), so no magenta draws a frame. */
  .btn { display:inline-flex; align-items:center; justify-content:center; min-height:44px;
    padding:10px 18px; border-radius:var(--radius-control);
    border:1px solid var(--color-control-line);
    background:var(--color-surface); color:var(--color-ink);
    font:inherit; font-size:var(--font-size-small); font-weight:500; cursor:pointer; }
  /* The UI correction (2026-11-13, audit F06) — three acts, told apart in greyscale: the PRIMARY is the one fill (ink on
     every signed-in page: the owner theme sets the brand variable to the ink there); a SECONDARY is white with a
     hairline edge; a CONSEQUENTIAL act (.danger: remove, stop, close) is white with a heavy ink edge and weight —
     never a fill, never red. */
  .btn.send { background:var(--color-brand); border-color:transparent; color:var(--color-surface); font-weight:600; }
  .btn:not(.send):not(.ghost):not(:disabled):hover { background:var(--color-sand); border-color:var(--color-ink); }
  .btn.send:hover { box-shadow:var(--shadow-lift2); }
  .btn.send.needs { background:var(--color-needs); border-color:transparent; color:var(--color-surface); }
  .btn.send.needs::before, .sp-btn.sp-send.needs::before { ${NEEDS_DOT} margin-inline-end:0.5em; flex:none; }
  .btn.danger { border-color:var(--color-warn); border-width:1.5px; color:var(--color-warn); font-weight:600; }
  .btn.ghost { background:transparent; border-color:transparent; color:var(--color-ink-secondary); font-weight:400; }
  .btn.ghost:hover { color:var(--color-ink); }
  .inline { display:inline; }
  .doors { display:flex; flex-direction:column; gap:var(--space-8); margin-top:var(--space-12); }
  /* M49 — a button in a column form stretched to the width of the input above
     it, which made "Save" a 455px slab. A button is as wide as its word. */
  form .btn, form button:not(.full) { align-self:start; }

  /* ── The form. ONE definition, in the shell, because five pages use it.
     Three of them (the rate, the closures, the samples) referenced these
     classes while emitting no rule for them, so their fields rendered as
     inline labels strung across the page — the same failure as a renderer
     reaching for a variable nobody emits, and invisible to every test that reads
     strings rather than boxes. Caught by a screenshot. */
  .pform { display:flex; flex-direction:column; gap:var(--space-16);
           max-width:var(--measure-form); margin-top:var(--space-12); }
  .fld { display:flex; flex-direction:column; gap:var(--space-4);
         font-size:var(--font-size-small); color:var(--color-ink); }
  /* Phase 9 — a text field's box, for text-like fields only: a tick or a
     radio given its padding, border and height drew a stretched, padded box
     and pushed the last choice of a row onto a line of its own. A choice is
     reached through its label, which is the 44px target. */
  .pform input:not([type="checkbox"]):not([type="radio"]), .pform textarea, .pform select {
    background:var(--color-surface); border:1px solid var(--color-control-line);
    border-radius:var(--radius-control); color:var(--color-ink); padding:11px 14px; font:inherit;
    min-height:44px; resize:none; }
  .pform label.check { display:flex; align-items:center; gap:var(--space-8); min-height:44px; }
  /* Phase 9 (cross-new-03) — a field sent back is marked by its edge on every form, the calendar's too, not only a settings row. */
  main input[aria-invalid="true"], main textarea[aria-invalid="true"], main select[aria-invalid="true"] { border-color:var(--color-warn); }
  .chkbox { display:inline-flex; align-items:center; gap:var(--space-8);
            font-size:var(--font-size-small); color:var(--color-ink); min-height:44px; }
  .chkbox input { min-height:0; }
  /* Phase 9 (V1-416) — a chosen radio or tick in the product's own colour (the brand, since the identity system), not the browser's blue. */
  input[type="radio"], input[type="checkbox"] { accent-color:var(--color-brand); }
  /* One figure, stated large: the rate she set, the sample price, the state an
     order is in. It is a READING, not a KPI tile. */
  .stated-now { font-size:var(--font-size-display); font-weight:300; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); margin:var(--space-12) 0; }

  /* One notice — in two tones, because one of them is a refusal.
     D5: every notice was painted in the jade of a success, so "Only the owner
     may do that" and "Sent" looked alike at a glance. The bad tone carries
     a line as well as a wash, since the two washes are close enough in
     value that colour alone would be the whole signal. */
  .flash { background:var(--color-surface); color:var(--color-ink);
    border:1px solid transparent; box-shadow:var(--shadow-lift1);
    border-radius:var(--radius-card); padding:var(--space-12) var(--space-16);
    margin-bottom:var(--space-16); font-size:var(--font-size-small); }
  .flash.bad { background:var(--color-warn-wash); color:var(--color-warn);
    border-color:var(--color-warn-line); }
  /* CC-26 · the line a page shows when something new arrives while it is
     open: the notice's own tone, and the whole line one door to the newest.
     The design pass (UI-PASS 6): it sits in the page's header, in the flow —
     the list's, the conversation's — never over a control; empty, it takes
     no room. */
  .live { max-width:var(--measure-prose); }
  .dhead .live { margin-inline-start:auto; }
  .dhead.listhead { margin-bottom:var(--space-16); }
  .listhead h1.page { margin:0; }
  .live-line { padding:0; margin:0; }
  .live-line .deeper { gap:var(--space-8); padding:0 var(--space-12); color:inherit; font-weight:600; }

  /* One tab row. */
  .tabs { display:flex; gap:var(--space-8); margin-bottom:var(--space-16); }
  .tab { display:inline-flex; align-items:center; min-height:44px; padding:8px 16px;
    border-radius:var(--radius-chip); background:var(--color-surface);
    border:1px solid var(--color-border); color:var(--color-ink-secondary);
    font-size:var(--font-size-small); font-weight:500; }
  /* Phase 9 (V1-171) — the chosen tab is the one that stands out: an edge twice as heavy and weight, not a paler grey than its
     neighbours. The identity system — the edge and the words in the brand: the edge of what you are on is one of the three edges
     the brand may draw (a focus ring and an underline are the others). */
  .tab.on { background:var(--color-surface); border-color:var(--color-accent); box-shadow:inset 0 0 0 1px var(--color-accent); color:var(--color-accent); font-weight:600; }

  .list { display:flex; flex-direction:column; gap:var(--space-12); }
  .back { display:inline-flex; align-items:center; gap:var(--space-4); min-height:44px;
    color:var(--color-brand); font-size:var(--font-size-small); }
  pre { background:var(--color-paper); border:1px solid var(--color-border);
    border-radius:var(--radius-card); padding:18px; overflow-x:auto;
    font:var(--font-size-small)/1.55 "SF Mono", ui-monospace, Menlo, monospace;
    color:var(--color-ink); white-space:pre; margin:0; }
  /* Phase 9 (V1-193) — at the prose measure, as wide as the form above it reads, not the whole column. */
  pre.doc { white-space:pre-wrap; overflow-wrap:anywhere; text-align:start; max-width:var(--measure-prose); }
  /* One "go deeper" link for the whole product; the chevron mirrors in RTL. */
  /* Each "go deeper" is its own ROW. Inline-flex put three of them on one
     line on the settings page, where they read as one run-on sentence with
     chevrons in it rather than three separate doors. fit-content keeps the
     target the width of its words, not the width of the column. */
  /* The identity system (2026-10-04) — a door is the brand: its words, its chevron, its underline. */
  .deeper { display:flex; width:fit-content; align-items:center; justify-content:center; gap:var(--space-4); min-height:44px; min-inline-size:44px;
    padding:var(--space-8) 0; font-size:var(--font-size-small); color:var(--color-brand); }
  /* The chevron carries the affordance now that the label does not shout — in the brand, on every door and row. */
  /* The caret is Solar's chevron at 16 px (the Solar run; Phosphor's before), in the brand like the door's words;
     it was the font's character once, a third of the row's icon. */
  .go { display:inline-flex; align-items:center; flex:none; color:var(--color-brand); }
  .go > .gi { inline-size:16px; block-size:16px; }
  [dir="rtl"] .go { transform:scaleX(-1); }
  .tlines { list-style:none; margin:var(--space-8) 0 0; padding:0; display:flex; flex-direction:column; }
  .tline { display:flex; align-items:baseline; flex-wrap:wrap; gap:var(--space-4) var(--space-8); min-height:44px; padding:var(--space-8) 0;
    border-bottom:1px solid var(--color-paper); color:var(--color-ink); text-decoration:none; }
  .tline .go { margin-inline-start:auto; }
  .tl-who { font-weight:600; }
  /* Settings in labelled groups (phase 3 of the UI rebuild): one card of rows
     per group; a row names the setting, says it in one line, shows what it is
     set to now at the line's end, and opens it. */
  .sgroup { margin:0 0 var(--space-32); }
  .sgroup-h { font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); margin:0 0 var(--space-8); }
  /* The warmth pass — a menu card rests on the page: a warm shadow, its own hairline inside it, no drawn border. */
  .scard { list-style:none; margin:0; padding:0; background:var(--color-surface); border:0;
    border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); overflow:hidden; }
  .scard > li + li, .scard > .srow + .srow { border-top:1px solid var(--color-border); }
  .srow { display:flex; align-items:center; gap:var(--space-12); min-height:56px; padding:var(--space-8) var(--space-16); color:var(--color-ink); }
  a.srow:hover, a.srow:focus-visible { background:var(--color-paper); }
  /* Phase 9 (w4-whole-16) — the card clips its rows to its corners, so a row's focus ring is drawn inside the row, rounded like the card. */
  .scard .srow:focus-visible { outline-offset:-2px; border-radius:calc(var(--radius-card) - 1px); }
  .sr-main { display:flex; flex-direction:column; flex:1 1 auto; min-width:0; }
  .sr-label { font-weight:500; font-size:var(--font-size-small); }
  .sr-desc { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .sr-value { flex:0 1 auto; max-width:45%; font-size:var(--font-size-small); color:var(--color-ink-secondary); text-align:end; overflow-wrap:anywhere; }
  /* A value that is a state says which, with its shape (the four signals); any other value stays quiet. */
  .sr-value.ok { color:var(--color-ok); font-weight:600; }
  .sr-value.warn { color:var(--color-ink-secondary); font-weight:600; }
  .sr-value.bad { color:var(--color-warn); font-weight:600; }
  .srow .go { flex:none; }
  /* Phase 9 (w4-today-setup-23, w4-whole-08) — a menu row is a grid of four: the shape, the name, the value, the door.
     The name and the value share the room equally until the shorter of the two is whole, then the longer one wraps
     between words; nothing is cut, and the columns follow the page's direction. */
  .srow.sr-menu { display:grid; grid-template-columns:min-content minmax(0, auto) minmax(0, max-content) min-content; column-gap:0; }
  .srow.sr-menu > .ni { grid-column:1; margin-inline-end:var(--space-12); }
  .srow.sr-menu > .sr-main { grid-column:2; }
  /* The icons run (2026-10-04) — the icon is level with its row's NAME, not centred on the name and the line under it
     (it fell 11.5 px under the name of a two-line row): the grid's row is centred in the row's height, the icon and
     the name start at its top, and the icon sits in the name's first line (a 24 px icon in a 24 to 26 px line). */
  .srow.sr-menu { align-content:center; }
  .srow.sr-menu > .ni, .srow.sr-menu > .sr-main { align-self:start; }
  .srow.sr-menu > .ni { font-size:var(--font-size-small); margin-block:calc((1lh - 24px) / 2); }
  .srow.sr-menu > .sr-value { grid-column:3; margin-inline-start:var(--space-12); max-width:100%; min-width:0; overflow-wrap:break-word; }
  .srow.sr-menu > .go { grid-column:4; margin-inline-start:var(--space-12); }
  .sr-ctl { flex:0 1 auto; min-width:0; }
  /* THE WARMTH RUN — a menu row (Settings, and the menus phase 7 makes of My
     business, the assistant and Setup): its shape, its name, where it stands,
     and the door. The value stays beside the name on a phone, and wraps under
     itself rather than being cut. A row that does something (Log out) is a button drawn
     as a row, in its own card at the foot. */
  /* The Solar run — Solar's drawing at 24 px in the ink, the nav's 1.75 px line, beside the name's 15 px. */
  .sr-menu > .ni { flex:none; inline-size:24px; block-size:24px; color:var(--color-ink); }
  /* The owner's decision (2026-10-03): 56 for a row, 64 for a row that carries a line under its name. */
  a.srow.sr-menu:has(.sr-desc), div.srow.sr-menu:has(.sr-desc) { min-height:64px; }
  button.srow { inline-size:100%; border:0; background:none; font:inherit; color:var(--color-ink); text-align:start; cursor:pointer; }
  button.srow:hover, button.srow:focus-visible { background:var(--color-paper); }
  .sr-foot { margin-block-start:var(--space-24); }
  /* A setting as a row inside its card: what it is on the start side, its
     control on the end side; stacked on a phone. One save per form, at the
     form's end. Phase 9 (settings-b-outreach-new-04): the bar no longer
     sticks to the foot of the screen, where it lay across the form's first
     screen and read as the save of whichever card it covered. */
  .scard > .setrow + .setrow, .scard > .setrow + .fr-acts { border-top:1px solid var(--color-border); }
  /* Alignment pass (the owner, 2026-12-08): ONE form row everywhere — the label and its help in a column of their own
     width, the field beside it at a width of its own, both starting at the heading's edge (no inset outside a card). */
  .setrow { display:grid; grid-template-columns:minmax(0, 22rem) minmax(0, 34rem); gap:var(--space-8) var(--space-24);
    align-items:start; padding:var(--space-12) 0; }
  .scard > .setrow { padding-inline:var(--space-16); }
  /* A form of rows is as wide as its rows: the narrow form measure is for a column of stacked fields. */
  .owner-shell form:has(> .setrow) { max-width:100%; }
  .fr-l { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; padding-top:var(--space-8); }
  .fr-name { font-weight:500; font-size:var(--font-size-small); }
  .fr-desc { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .fr-c { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  .fr-c > input:not([type="checkbox"]):not([type="radio"]), .fr-c > select, .fr-c > textarea { width:100%; }
  .fr-c > .fr-value { padding-top:var(--space-8); }
  /* A tick in the control column sits at its start, beside the line that names it, never centred in the column. */
  .fr-c > input[type="checkbox"], .fr-c > input[type="radio"], .fr-c > .chkbox { align-self:flex-start; }
  .setrow.bad .fr-c > input, .setrow.bad .fr-c > textarea, .setrow.bad .fr-c > select { border-color:var(--color-warn); }
  /* A5 (DESIGN-8, DESIGN-34): Save, Add and Create sit where Settings' Save sits — at the form's end, on the start side. */
  .fr-acts { display:flex; flex-wrap:wrap; justify-content:flex-start; gap:var(--space-8); padding:var(--space-12) var(--space-16); }
  .savebar { display:flex; justify-content:flex-start; gap:var(--space-8);
    margin:var(--space-8) 0 0; padding:var(--space-12) 0; border-top:1px solid var(--color-border); }
  @media (max-width: 720px) {
    .setrow { grid-template-columns:minmax(0, 1fr); }
    .fr-l { padding-top:0; }
    .savebar .btn, .fr-acts .btn { flex:1 1 auto; }
  }
  /* On a phone the value goes under the line that says what the setting is, the door staying at the end. */
  @media (max-width: 560px) {
    a.srow { flex-wrap:wrap; row-gap:0; }
    a.srow .sr-main { flex-basis:0; }
    .sr-value { order:3; flex-basis:100%; max-width:100%; text-align:start; }
    .srow.sr-menu > .sr-value { order:0; max-width:100%; text-align:end; }
  }
  .tl-why, .tl-when { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .today-date { font-weight:400; }
  .today-worth { margin-top:var(--space-12); }
  /* Phase 9 (w4-today-setup-05) — a line worth the owner's attention is said at the size of the band's own lines,
     and one about a customer leads with their face. */
  .today-worth .grow { text-wrap:pretty; font-size:var(--font-size-small); }
  .today-worth .row.has-face { display:grid; grid-template-columns:min-content minmax(0, 1fr) auto; column-gap:var(--space-12); }
  .today-foot { font-size:var(--font-size-small); margin:var(--space-16) 0 0; }
  .block.home-start, .block.home-start:first-of-type { background:var(--color-surface); border-radius:var(--radius-card); box-shadow:var(--shadow-lift1);
    padding:var(--space-24); margin:0 0 var(--space-24); }
  .home-start h2 { font-size:var(--font-size-display); line-height:var(--line-height-tight); margin:0; text-wrap:balance; }
  .home-start > p { margin:var(--space-8) 0 0; max-width:var(--measure-prose); }
  .home-start-go { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12) var(--space-24); margin-top:var(--space-16); }
  .home-steps { list-style:none; margin:var(--space-24) 0 0; padding:var(--space-16) 0 0; border-top:1px solid var(--color-border);
    display:grid; gap:var(--space-8); counter-reset:home-step; font-size:var(--font-size-small); }
  .home-steps li { counter-increment:home-step; display:flex; gap:var(--space-8); align-items:baseline; color:var(--color-ink-secondary); }
  .home-steps li::before { content:counter(home-step); flex:none; display:inline-grid; place-items:center; inline-size:1.7em; block-size:1.7em;
    border-radius:var(--radius-chip); border:1px solid var(--color-border); font-size:var(--font-size-caption); font-weight:600; }
  .home-steps li.next { color:var(--color-ink); font-weight:600; }
  .home-steps li.next::before { border-color:var(--color-ink); color:var(--color-ink); }
  .home-steps li.ok::before { background:var(--color-ok-wash); border-color:var(--color-ok-line); }
  .setup-strip { display:flex; flex-wrap:wrap; align-items:baseline; gap:var(--space-4) var(--space-12); margin:0 0 var(--space-16);
    padding:var(--space-8) var(--space-16); border-radius:var(--radius-card); background:var(--color-surface); border:1px solid var(--color-border); }
  .setup-strip .deeper { margin:0; }
  .today-foot p { margin:0; }
  /* Phase 9 (w4-today-setup-07) — setting up is its own small block under the band, never inside the calm panel. */
  .today-foot.setup { margin:0 0 var(--space-24); }
  /* Phase 9 (V1-102) — the next step and its video, side by side where they fit. */
  .today-next { display:flex; flex-wrap:wrap; column-gap:var(--space-24); }
  /* THE WARMTH RUN, phase 2 — Today in three zones. 1 · who waits for you: a
     thin band whose one colour is the waiting signal's, a face and a name and
     one line of why per person, in a card of rows; nobody waiting is a calm,
     warm line on white, never a dashed box. */
  main h2.tw-head { margin:0 0 var(--space-12); }
  .tw-need { color:var(--color-needs); font-weight:600; }
  .tw-calm-line { margin:var(--space-4) 0 0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  /* THE HOME RUN (2026-10-05) — Home, composed from the shell's own parts and nothing new: the greeting
     open on the page in the page title's size; the rule between it and the card is the section's own
     hairline (.block); what needs you is the caught-up box's card (the surface, lift1, the card's radius),
     compact when it is one calm line; the schedule and the wins are LIGHTER — the same warm white and
     radius resting flat on the rule's hairline instead of a lift. Two up on a wide screen, stacked on a
     phone; the wins' headline at the section size, the greeting being the page's title. */
  .home-hello h1.page { margin:0; }
  .home-date { margin:var(--space-4) 0 0; color:var(--color-ink-secondary); }
  .home-ready { margin:var(--space-12) 0 0; color:var(--color-ink-secondary); }
  .home-card { background:var(--color-surface); border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); padding:var(--space-24); }
  .home-card.is-calm { padding:var(--space-16) var(--space-24); }
  .home-card .tw-list { background:transparent; box-shadow:none; }
  main h2.home-calm { margin:0; font-size:var(--font-size-base); font-weight:600; }
  .home-care { font-weight:400; color:var(--color-ink-secondary); }
  .home-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-24); align-items:start; }
  .home-tile { min-width:0; background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); padding:var(--space-24); }
  main .home-tile h2.td-head { font-size:var(--font-size-title); }
  .home-how { margin:var(--space-4) 0 var(--space-12); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .home-schedule .dl.home-dates { margin:0 0 var(--space-8); background:transparent; box-shadow:none; }
  .home-schedule .home-dates .dl-row { padding-inline:0; }
  .home-wins .tt { margin-top:var(--space-16); }
  .tw-note { margin:0 0 var(--space-12); }
  .tw-note-t { margin:0; font-weight:600; }
  .tw-note .muted { margin:var(--space-4) 0 0; }
  .tw-list { list-style:none; margin:0; padding:0; background:var(--color-surface); border-radius:var(--radius-card);
    box-shadow:var(--shadow-lift1); overflow:hidden; }
  .tw-list > li + li { border-top:1px solid var(--color-border); }
  .tw-item { display:flex; align-items:center; gap:var(--space-12); padding-inline-start:var(--space-12); }
  .tw-go { display:flex; align-items:center; gap:var(--space-8); flex:1 1 auto; min-width:0; min-height:56px;
    padding-block:var(--space-8); padding-inline-end:var(--space-12); color:var(--color-ink); }
  .tw-who { display:flex; flex-direction:column; flex:1 1 auto; min-width:0; }
  .tw-name, .tw-why { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:match-parent; }
  .tw-name { font-weight:600; font-size:var(--font-size-small); }
  /* A Latin name on an Arabic page keeps the page's side, as the Inbox's row does. */
  [dir="rtl"] .tw-name:dir(ltr), [dir="ltr"] .tw-name:dir(rtl) { text-align:end; }
  .tw-why { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .tw-go .go { flex:none; }
  /* 2 · what the assistant handled: the headline in its name, then the faces,
     a word under each, in one row that scrolls sideways (from the right in
     Arabic), snaps to a face, and fades at its end to say there is more. The
     padding at the end leaves the last face clear of the fade. */
  main h2.td-head { font-size:var(--font-size-display); font-weight:600; margin:0 0 var(--space-16); }
  /* Nothing connected yet: a heading for the way forward, not the day's news. */
  main h2.td-head.is-plain { font-size:var(--font-size-title); margin-block-end:var(--space-8); }
  .td-ready { margin:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .td-row { list-style:none; margin:0 0 var(--space-8); padding:var(--space-4) 0; padding-inline-end:var(--space-48);
    display:flex; gap:var(--space-8); overflow-x:auto; overscroll-behavior-inline:contain;
    scroll-snap-type:inline proximity; scrollbar-width:thin; scrollbar-color:var(--color-ink-secondary) transparent;
    -webkit-mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-48)), transparent);
    mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-48)), transparent); }
  [dir="rtl"] .td-row {
    -webkit-mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-48)), transparent);
    mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-48)), transparent); }
  .td-row > li { flex:none; scroll-snap-align:start; }
  .td-face, .td-more { display:flex; flex-direction:column; align-items:center; gap:var(--space-4);
    inline-size:calc(56px + var(--space-16)); padding-block:var(--space-4); color:var(--color-ink); text-align:center; }
  /* Phase 9 (w4-today-setup-02, -03) — under a face, the customer's name, then one word of what happened; neither
     breaks inside itself, and a name too long for the column ends in an ellipsis on its own side. */
  .td-name, .td-word { max-inline-size:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .td-name { font-size:var(--font-size-caption); font-weight:600; }
  .td-word { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .td-face:hover .td-word { color:var(--color-ink); }
  .td-plus { display:grid; place-items:center; inline-size:56px; block-size:56px; border-radius:var(--radius-chip);
    background:var(--color-surface); box-shadow:var(--shadow-lift1); font-size:var(--font-size-small); font-weight:600; }
  /* 3 · the day's three figures: a figure over its word, in ink, side by side. */
  main h2.tt-head { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .tt-row { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--space-12); }
  .tt-row > li { display:flex; flex-direction:column; min-width:0; }
  .tt-n { font-size:var(--font-size-display); font-weight:300; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); font-variant-numeric:tabular-nums; }
  .tt-l { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  @media (max-width: 560px) {
    main h2.td-head { font-size:var(--font-size-title); }
    .home-card, .home-card.is-calm, .home-tile { padding:var(--space-16); }
  }
  @media (max-width: 720px) {
    .home-grid { grid-template-columns:minmax(0, 1fr); gap:var(--space-16); }
  }
  /* Phase 9 (V1-094) — on a phone a line's door goes under its sentence, so the sentence keeps the width. */
  @media (max-width: 560px) {
    .today-worth .row { flex-direction:column; align-items:flex-start; gap:0; }
    .today-worth .row.has-face { grid-template-columns:min-content minmax(0, 1fr); align-items:center; }
    .today-worth .row.has-face > .tw-face { grid-row:1 / 3; align-self:start; }
    .today-worth .row.has-face > .deeper { grid-column:2; }
  }
  /* The chevron above mirrors because it POINTS — "onward" is to the left in
     Arabic. The mark does NOT, and its absence here is deliberate rather than an
     oversight: a brand mark is a constant, the same object in every language,
     and flipping it would make Nomi a different mark for Arabic readers. Only
     directional glyphs mirror. Do not add .mark to this rule. */
  a:focus-visible, button:focus-visible, input:focus-visible,
  textarea:focus-visible, select:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .muted { color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  /* M49 — one empty state, aligned like everything else. It was centred while
     the page around it was left-aligned, which is the single clearest way to
     make a considered page look like an accident. It mirrors in RTL on its own.
     Phase 6 — and a panel of its own, so it never reads as the caption of the
     button above it: what will be here, why it is not yet, and where there is
     one, the door to the next step. */
  /* The warmth pass — no dashed box: on the page it is a soft card of its own, resting on the paper;
     inside a card it is a recess of paper, so it never reads as a card in a card. */
  .empty { text-align:start; color:var(--color-ink); font-size:var(--font-size-small);
    padding:var(--space-16); margin:var(--space-12) 0 0; max-width:var(--measure-prose);
    background:var(--color-surface); border:0; border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); }
  .card .empty, .scard .empty, .pcard .empty, .tw-list .empty { background:var(--color-paper); box-shadow:none; }
  .empty .muted { color:var(--color-ink-secondary); }
  .empty .deeper, .empty .doors { margin-top:var(--space-8); }

  /* ── Speech: the two voices. ─────────────────────────────────────────────
     Anything a PERSON says — the buyer's words, her drafts, her sent replies —
     is set in the voice serif. Everything around the speech (labels,
     timestamps, buttons, counts) is the product speaking, and stays sans.
     One family per speaker, everywhere: these components are declared HERE and
     owned by the shell, because inbox and sandbox each carrying a copy is how
     the two drifted apart last time. */
  .timeline { display:flex; flex-direction:column; gap:var(--space-12); }
  .msg { max-width:82%; }
  .msg.inbound { align-self:flex-start; } .msg.outbound { align-self:flex-end; }
  .bubble { font-family:var(--font-voice); padding:10px 14px; border-radius:var(--radius-card);
    white-space:pre-wrap; word-break:break-word; }
  /* The buyer's words are FULL SIZE; every reply is one step down. The page
     belongs to the buyer's business — she works inside it. */
  .msg.inbound .bubble { font-size:var(--font-size-base);
    background:var(--color-sand); border:1px solid var(--color-border); border-start-start-radius:4px; }
  /* Phase 9 (V1-236, V1-261, V1-292) — the hairline every bubble has: on a phone, and in Practice,
     the page is paper too, and the customer's words floated as indented text with no bubble. */
  /* Phase 9 (V1-267) — the day once, where it changes; each caption then gives its time. */
  .tday { align-self:center; margin:var(--space-8) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  /* Her sent replies: neutral. These carried an amber fill — colour on every
     message she ever sent, marking no state at all. */
  .msg.outbound .bubble { font-size:var(--font-size-small);
    background:var(--color-surface); border:1px solid var(--color-border);
    border-start-end-radius:4px; }
  /* THE WARMTH RUN, phase 5 — what the ASSISTANT said sits on its wash, and the caption under it
     says its name in magenta; a person's reply keeps the plain bubble. A newcomer to the
     conversation tells the two apart at a glance. A wash, never a frame: the hairline goes. */
  .msg.outbound .bubble.by-as { background:var(--color-assistant-wash); border-color:transparent; }
  .ts { font-size:var(--font-size-caption); margin-top:var(--space-4); }
  /* The cleanup (2026-11-26) - messages one speaker sends within minutes are a run: the time stands once, under the
     run's last message. Each other caption is still there for a reader, and shows under the pointer. */
  .msg { position:relative; }
  .msg.mid { margin-block-end:calc(-1 * var(--space-8)); }
  .msg.mid > .ts, .ts .sr, .pn-facts.sr { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; margin:0; }
  /* The tester's pass (2026-11-26) - a message inside a run takes the focus (a key, or a finger's press), so its time
     is reached with no pointer; the time shows beside the message, at its foot, clear of the bubble under it. */
  .msg.mid:is(:hover, :focus, :focus-within, :active) > .ts { inline-size:auto; block-size:auto; overflow:visible; clip-path:none; z-index:1;
    inset-block-end:0; padding-inline:var(--space-4); border-radius:var(--radius-chip); background:var(--color-surface); }
  .msg.mid.inbound > .ts { inset-inline-start:calc(100% + var(--space-4)); } .msg.mid.outbound > .ts { inset-inline-end:calc(100% + var(--space-4)); }
  .msg.mid:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; border-radius:var(--radius-card); }
  .msg.mid:focus:not(:focus-visible) { outline:0; }
  /* A phone has no room beside a wide bubble: the time takes its own line under it while the message is held. */
  @media (max-width:720px) {
    .msg.mid:is(:hover, :focus, :focus-within, :active) { margin-block-end:0; }
    .msg.mid:is(:hover, :focus, :focus-within, :active) > .ts { position:static; padding-inline:0; background:none; }
  }
  .pn-head:is(:hover, :focus-within) > .pn-facts.sr { position:static; inline-size:auto; block-size:auto; overflow:visible; clip-path:none; white-space:normal; margin:var(--space-4) 0 0; }
  @media (hover:none) { .pn-head > .pn-facts.sr { position:static; inline-size:auto; block-size:auto; overflow:visible; clip-path:none; white-space:normal; margin:var(--space-4) 0 0; font-size:var(--font-size-caption); } }
  .pn-who:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; border-radius:var(--radius-chip); }
  /* Audit F14 — a long message: its opening, then the whole of it by one press, closed again by the same press. */
  .bubble.long { white-space:normal; }
  .msg-long > summary { display:block; cursor:pointer; list-style:none; border-radius:var(--radius-control); font:inherit; }
  .msg-close { display:block; margin-block-start:var(--space-8); min-block-size:44px; padding:var(--space-8) 0; border:0; background:transparent; color:var(--color-ink); font:inherit; font-size:var(--font-size-small); cursor:pointer;font-weight:600; }
  .msg-close[hidden] { display:none; }
  .msg-long > summary::-webkit-details-marker, .msg-long > summary::before { display:none; }
  .msg-opening, .msg-whole { display:block; white-space:pre-wrap; overflow-wrap:anywhere; }
  .msg-toggle { display:inline-flex; align-items:center; min-height:44px; font-family:var(--font-family); font-size:var(--font-size-small); font-weight:600;
    color:var(--color-ink); }
  .msg-long[open] .msg-opening, .msg-long[open] .mt-more, .msg-long:not([open]) .mt-less { display:none; }
  /* The fix wave (w4-conversation-17) — its name tag over the assistant's words, so it is read first. */
  .msg-by { font-size:var(--font-size-caption); margin-bottom:var(--space-4); }
  .as { color:var(--color-assistant); }
  /* CC-25 — a link into a transcript lands on its newest message: clear of the
     sticky phone nav, with the message before it still in view. After an
     action it lands on the notice the action left, drawn under that message.
     The practice box is a landing of the same kind. */
  #latest, #compose, #main { scroll-margin-top:25vh; }
  /* Phase 9 (V1-239) — on a laptop the newest message lands lower: a short conversation does not
     move at all, so the header is never cut through; a long one keeps the reply under it in view. */
  @media (min-width: 1100px) { #latest { scroll-margin-top:40vh; } }
  /* The fix wave (V1-239) — a conversation that fits the first screen does not move to reach its newest
     message: the strip above it made the old 40vh scroll the page and cut through the way back. */
  @media (min-width: 1100px) { .timeline.few #latest { scroll-margin-top:100vh; } }
  /* Her PROPOSAL — visually subordinate to the buyer's words above it. Not a
     boxed rival: a quiet serif paragraph behind a jade hairline that means
     "hers, awaiting your decision". border-inline-start keeps the hairline on
     the reading edge in RTL with no override. */
  .proposed { font-family:var(--font-voice); font-size:var(--font-size-small);
    border-inline-start:2px solid var(--color-ink); padding:2px 14px;
    margin-bottom:var(--space-12); white-space:pre-wrap; word-break:break-word; }

  /* ── A plain section: air and a hairline. The DEFAULT grouping. ──────────
     A card is reserved for a boundary that MEANS something — one buyer's
     business, one verdict. A page of prose and counts is sections, not boxes. */
  /* M49 — one gap between sections, from the scale. It was 22px here and
     anything from 40 to 180 once each page had added its own margins. */
  .block { padding:var(--space-32) 0; border-top:1px solid var(--color-border); }
  .block:first-of-type { border-top:0; padding-top:var(--space-4); }
  /* RTL needs NO override here: a grid's first track already sits on the
     inline-start edge, so the sidebar mirrors to the right on its own. The
     three rules that used to live here re-flipped it — putting the sidebar
     back on the LEFT in Arabic, and, because two explicitly-placed columns ran
     against DOM order, pushing the whole content column into grid row 2 behind
     a screen-height gap. Every page was affected at desktop width. */

  /* ── V1 step two — the shared families, defined ONCE (Symow, decision 4:
     "define what already exists, once, in one stylesheet"). Each rule below
     was declared in two or more pages with small differences; this is the one
     body, and tests/parity/v1-one-stylesheet.test.ts refuses a second. Names
     that meant two things (.acts, .certs, .tag, .prow…) were renamed on the
     page that used them differently, so a name has one meaning again. */
  .editform { display:flex; flex-direction:column; gap:var(--space-8); }
  .replyform { display:flex; flex-direction:column; gap:var(--space-8); }
  .replyform .reply-tools { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-16); }
  .replyform .answer { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-8); }
  .replyform .answer textarea { align-self:stretch; }
  /* Phase 9 (V1-238, V1-263) — the hand-over card reads down: whose it is, why, then what to do.
     In a row its state floated mid-card beside a stray label, with an empty band above. */
  .takeover { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-8); }
  .takeover > .pill { white-space:normal; margin:0; }
  .takeover-note { margin:0; font-size:var(--font-size-small); }
  .acts { display:flex; gap:var(--space-8); flex-wrap:wrap; margin-bottom:var(--space-16); }
  .perr { color:var(--color-warn); font-size:var(--font-size-caption); margin:0; }
  /* Phase 6 — a form's refusal under the field it concerns: why, the rule it follows, the way on. */
  .perr-block { margin:var(--space-8) 0; display:flex; flex-direction:column; gap:var(--space-4); }
  .perr-block p { margin:0; }
  .pq { display:flex; flex-direction:column; gap:var(--space-4); font-size:var(--font-size-small); color:var(--color-ink); }
  .subline { font-size:var(--font-size-caption); margin-bottom:var(--space-12); }
  .dhead { display:flex; align-items:center; gap:var(--space-12); flex-wrap:wrap; margin-bottom:var(--space-8); }
  .chips { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .chip { background:var(--color-sand); border:1px solid var(--color-border); border-radius:var(--radius-chip); padding:5px 12px; font-size:var(--font-size-caption); }
  .as-box { display:inline-flex; align-items:center; gap:var(--space-4); font-size:var(--font-size-small); min-height:44px; }
  .facts { margin-top:var(--space-16); display:flex; flex-direction:column; gap:var(--space-8); }
  .sub { margin:var(--space-16) 0 var(--space-12); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .note { font-size:var(--font-size-small); margin-top:var(--space-8); margin-bottom:var(--space-12); }
  .ok-line { color:var(--color-ok); font-weight:600; margin-bottom:var(--space-12); }
  .frow { display:flex; gap:var(--space-12); font-size:var(--font-size-small); }
  .flabel { color:var(--color-ink-secondary); min-width:8.5em; }
  .dhead.spread { justify-content:space-between; }
  /* ── V1 · what ten pages each drew for themselves, named once (step four).
     A list of hairline rows — dense, as decision 2 says of lists — and the
     column that names someone; two text sizes; a fieldset of choices; the
     one-time access code; the stopped pill. */
  .rows { list-style:none; margin:var(--space-12) 0 0; padding:0; }
  /* A list of counts or rows is read, not scanned: it keeps the prose measure,
     so a figure, its word and its chevron stay together at 1280 px. */
  .stats, .rows { max-width:var(--measure-prose); }
  .row { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap;
    padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); }
  .row:last-child { border-bottom:0; }
  /* One column the width of the row, each line at its own width, so a line
     that spreads (a name and its state) reaches the row's far edge. Left to
     the row's space-between, the column shrank to its content, and on the
     channels page each state sat a different distance from its name. */
  .row.lines { display:grid; grid-template-columns:minmax(0, 1fr); justify-items:start; gap:var(--space-4); }
  .row.lines > .spread { justify-self:stretch; }
  .row.top { align-items:flex-start; }
  .row p { margin:0; }
  .row .btn { flex:none; }
  .grow { flex:1; min-width:0; }
  /* .who is the inbox's inline line (flag · name · country) and must stay
     inline; the column that names someone on People is .person. */
  .person { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  .caption { font-size:var(--font-size-caption); }
  .stripe-payments article h3, .stripe-payments article .caption { overflow-wrap:anywhere; }
  .small { font-size:var(--font-size-small); }
  ul.chips { list-style:none; margin:var(--space-12) 0 0; padding:0; }
  /* The plain pill: a state that waits on nothing. Its hairline keeps it a pill on the page's own paper, not bare grey words. */
  .pill.stop { background:var(--color-sand); color:var(--color-ink-secondary); border:1px solid var(--color-border); }
  /* The one-time access code on the People page; tests read it by this class. */
  .issued .code { font-size:var(--font-size-display); font-weight:600; letter-spacing:.08em; margin:var(--space-8) 0; }
  .choices { border:0; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:var(--space-8) var(--space-16); }
  .choices legend { padding:0; margin-bottom:var(--space-4); font-size:var(--font-size-caption); }
  /* V1 · decision 5 (2026-09-28): the row's one tag. Caption size, never
     wrapped; state colour only when it names a state — now (waiting for the
     owner), you (a person here holds it). Any other label, the calendar's
     kinds among them, is the neutral tag. */
  .tag { display:inline-flex; align-items:center; padding:5px 11px; border-radius:var(--radius-chip);
    font-size:var(--font-size-caption); font-weight:600; white-space:nowrap;
    background:var(--color-sand); color:var(--color-ink-secondary); }
  .tag.you { background:transparent; color:var(--color-ink); font-weight:600; }
  /* The doors either side of one page of a list, and where it sits in the whole. */
  .pager { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-24); margin-top:var(--space-24); }
  /* Today (step four). The calm state IS the page: a short rule and one
     sentence in the product's voice — quiet, not jade, while messaging is off.
     And a count you can tap: the stat row as a link, its figure one step up. */
  .calm-page { padding:var(--space-32) 0 var(--space-48); }
  .calm-rule { height:2px; width:3.5rem; background:var(--color-ink); border-radius:2px; margin-bottom:var(--space-24); }
  .calm-page.off .calm-rule { background:var(--color-border); }
  .calm-say { font-size:var(--font-size-title); font-weight:300; line-height:1.45; color:var(--color-ink); margin:0; max-width:var(--measure-prose); }
  a.stat { color:inherit; }
  .stat.need .v { font-size:var(--font-size-title); }
  /* The controls the browser used to draw — the hand-to select, a details
     disclosure, a textarea outside a form — get the same recess as an input. */
  main select, main textarea, main input:not([type=checkbox]):not([type=radio]) {
    background:var(--color-surface); border:1px solid var(--color-control-line);
    border-radius:var(--radius-control); color:var(--color-ink); padding:11px 14px; font:inherit; min-height:44px; }
  main textarea { resize:none; }
  details > summary { display:flex; align-items:center; gap:var(--space-8); min-height:44px; cursor:pointer;
    color:var(--color-ink); font-size:var(--font-size-small); list-style:none; }
  details > summary::-webkit-details-marker { display:none; }
  /* The fold's caret is the doors' (Solar's chevron at 16 px, its 1.5 px line; the Solar run), drawn by the stylesheet:
     a box in the brand cut to the caret, so no face draws it. Open, it turns down. */
  details > summary::before { content:""; display:inline-block; flex:none; inline-size:16px; block-size:16px;
    color:var(--color-brand); background-color:currentColor; ${iconMask('go', 16, 1.5)} forced-color-adjust:none; }
  details[open] > summary::before { transform:rotate(90deg); }
  [dir="rtl"] details:not([open]) > summary::before { transform:scaleX(-1); }
  /* The alignment audit (2026-12-09, B6): a door written without its arrow ("New entry", "Back to the books") reads
     as plain text; the stylesheet draws the same caret after it. */
  .owner-shell a.deeper:not(:has(> .go))::after { content:""; display:inline-block; vertical-align:middle; inline-size:16px; block-size:16px;
    margin-inline-start:var(--space-4); background-color:var(--color-brand); ${iconMask('go', 16, 1.5)} forced-color-adjust:none; }
  [dir="rtl"] .owner-shell a.deeper:not(:has(> .go))::after { transform:scaleX(-1); }
  /* The twins of :hover and :focus-visible, so a page can SHOW a state without a
     pointer. Only the components page under Setup wears them. */
  .btn:hover:not(.send):not(.ghost), .btn.is-hover:not(.send):not(.ghost) { background:var(--color-paper); }
  .btn.send.is-hover { box-shadow:var(--shadow-lift2); }
  .is-focus { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .btn:disabled, .btn.is-disabled { background:var(--color-paper); border-color:var(--color-border);
    color:var(--color-ink-secondary); box-shadow:none; cursor:default; }
  /* The UI correction's fix round (2026-11-13) — on every signed-in page a button that cannot be pressed READS as one,
     whatever its area's sheet says about a fill: no fill (the sand of a recess), a separator's faint edge, its word
     in the secondary ink (5.8:1 on the sand, so it can still be read) and the cursor that says no. Not by opacity:
     a faded label drops under AA. It outranks every area's own button rule on purpose, hence the one use of the
     priority flag for a state. Hover changes nothing on it. */
  .owner-shell .btn:disabled, .owner-shell .btn.is-disabled { background:var(--color-sand) !important; border-color:var(--color-border) !important;
    color:var(--color-ink-secondary) !important; box-shadow:none !important; cursor:not-allowed !important; }
  /* And a button that CAN be pressed answers the pointer: the fill lifts to the secondary ink (its white word 6.5:1 on it),
     a quiet button takes the sand and the ink's edge (above). Stated here once for every area's fill. */
  .owner-shell .btn.send:not(:disabled):not(.is-disabled):hover, .owner-shell .btn.send.is-hover { background:var(--color-ink-secondary);
    border-color:transparent; }
  /* The identity system — the needs act goes quiet too when it cannot be pressed (its fill outranked the
     rule above and stayed deep). It keeps its dot, in the quiet ink. */
  .btn.send.needs:disabled, .btn.send.needs.is-disabled { background:var(--color-paper); border-color:var(--color-border);
    color:var(--color-ink-secondary); box-shadow:none; cursor:default; }

  @media (max-width: 720px) {
    /* Rows matter here. .layout carries min-height:100vh, and with one column
       and no declared rows the nav and the content shared that height evenly:
       the nav row grew to half the viewport and, because a flex row stretches
       its children by default, the ACTIVE tab's background filled all of it —
       a jade slab down the page, on every surface, at phone width. */
    .layout { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    /* Four destinations fit one row on a phone: an equal-width bottom-style bar
       at the top, each a full-height target, no wrapping to three ragged rows. */
    /* V1 step three — the nav STAYS (sticky) and compacts as the page scrolls.
       No script: the state is
       a pure function of scroll position, so nothing can be stuck collapsed and
       nothing changes when scripting is off. Where scroll-driven animation is
       unsupported the nav is simply sticky at full size. */
    nav.side { position:sticky; top:0; z-index:2; display:flex; flex-direction:row; align-items:center; gap:var(--space-4);
      height:auto; overflow:visible; padding:10px 12px; border-inline-end:none; border-bottom:1px solid var(--color-border); }
    /* The groups dissolve into the one row of five: Today, Inbox, Calendar,
       the assistant, Settings — each its icon over its word. "Customers", the
       wide rail's heading, is not an entry. */
    .navgroup, .navfoot { display:contents; }
    /* The mark belongs to the product, so it sits with the product's nav — small,
       and without the word beside it. */
    nav.side .brand { display:flex; padding:0; margin-inline-end:var(--space-4); }
    nav.side .brand .mark-detail { display:none; }
    nav.side .brand .mark-small { display:flex; }
    nav.side .brand .brandname { display:none; }
    .business-name { display:block; }
    nav.side :is(a,button).navlink { position:relative; flex:1 1 auto; flex-direction:column; flex-wrap:nowrap; white-space:nowrap;
      gap:var(--space-8); margin:0; padding:var(--space-4) 2px; min-height:64px; min-width:0; align-items:center; justify-content:center;
      font-size:var(--font-size-caption); text-align:center; box-shadow:none; }
    nav.side a.navlink.active { background: var(--color-surface); box-shadow: var(--shadow-lift1); }
    nav.side .nl-body { display:contents; }
    nav.side .nl-text { max-inline-size:100%; overflow:hidden; text-overflow:ellipsis; }
    nav.side .ni { margin-block:0; }
    /* The count rides the icon's corner on a phone: the word keeps its room. Cut out of the tile by a
       ring of the tile's own white, so on the filled entry it stays a count, not part of the shape. */
    nav.side .navcount { position:absolute; inset-block-start:2px; inset-inline-start:calc(50% + 4px); margin:0; padding:0 var(--space-4);
      box-shadow:0 0 0 2px var(--color-surface); }
    /* Phase 7 — one line: the shorter phone label where there is one, and a sideways scroll as the last resort. */
    nav.side { overflow-x:auto; scrollbar-width:none; padding-inline:var(--space-8); }
    /* Phase 9 (V1-014) — the entries sit edge to edge (each keeps its own padding), so "Customers" can carry its count on the one line. */
    nav.side { gap:0; }
    nav.side .navcount { margin-inline-start:var(--space-4); }
    @supports (animation-timeline: scroll()) {
      @media (prefers-reduced-motion: no-preference) {
        nav.side { animation: nav-compact linear both; animation-timeline: scroll(root); animation-range: 0 160px; }
        nav.side a.navlink { animation: navlink-compact linear both; animation-timeline: scroll(root); animation-range: 0 160px; }
      }
    }
    main { padding:var(--space-16); }
    .card { padding:var(--space-16); }
    .msg { max-width:92%; }
    .stats { grid-template-columns: repeat(2,1fr); }
    .frow { flex-direction:column; align-items:flex-start; gap:var(--space-4); }
    .flabel { min-width:0; font-size:var(--font-size-caption); }
    /* The motion pass — on a phone the toast comes up from the foot, and the profile card's sheet from the screen's edge, settling with no spring. */
    @media (prefers-reduced-motion: no-preference) {
      .toast, [dir="rtl"] .toast { animation-name:nomi-toast-up; }
      .toast.out, [dir="rtl"] .toast.out { animation-name:nomi-toast-down; }
      dialog.sheet[open] { transition-timing-function:var(--motion-ease); }
      dialog.sheet:not([open]) { transform:translateY(100%); }
      @starting-style { dialog.sheet[open] { transform:translateY(100%); } }
    }
  }
  /* Phase 7 — the narrowest phones: the five entries before the small mark.
     Phase 9 (V1-014, cross-new-02) — up to 440 px, now that "Customers" carries
     its count and each entry has one name at every width (measured at 360–430
     in five languages); below 400 px the entries sit edge to edge. */
  @media (max-width: 379px) {
    nav.side .brand { display:none; }
  }
  @media (max-width: 440px) {
    nav.side .brand { display:none; }
  }
  @media (max-width: 400px) {
    nav.side :is(a,button).navlink { padding-inline:0; }
  }
  /* V1 step three — the compaction the sticky phone nav plays over the first
     160px of scroll (see the phone block). Spacing from the scale only. */
  @keyframes nav-compact { to { padding-top:var(--space-4); padding-bottom:var(--space-4); } }
  @keyframes navlink-compact { to { min-height:44px; padding-top:var(--space-4); padding-bottom:var(--space-4); } }
`;

/**
 * V1 step four — the pages' own rules, one section per page, names defined
 * once. Served with the SHELL only: the login door and the public document
 * carry the base rules above and none of these, which kept the door at its
 * old size when the sections moved in.
 */
const STYLE_PAGES = `
  /* ── settings.ts — moved here whole in step four: page-specific names, defined once. */
  /* Phase 9 — five languages on the switch: it wraps inside its card rather than running past it on a phone. */
  .scard .langsw { flex-wrap:wrap; }
  /* Phase 7 — a menu row with a line under its name is 64 px; the line wraps rather than being cut,
     and the value beside it keeps its words (up to its half of the row) instead of giving way to the line. */
  .srow.sr-two { min-height:64px; }
  .srow.sr-menu.sr-two > .sr-main { flex:1 1 0; }
  /* ── helpPanel.ts (Block 6.1) — the "?" at the head of every page, and the help it opens. */
  .content { position:relative; }
  .help-door { position:absolute; z-index:2; inset-block-start:var(--space-16); inset-inline-end:var(--space-16);
    display:inline-grid; place-items:center; inline-size:44px; block-size:44px; border-radius:var(--radius-chip);
    color:var(--color-ink-secondary); text-decoration:none; }
  .help-door .hdi { inline-size:26px; block-size:26px; }
  /* On a phone the workspace's name heads the page: it keeps clear of the "?". */
  main > .business-name { padding-inline-end:var(--space-48); }
  /* …and so does every area's own menu at the head of a page, at every width where it is a row or a phone's chooser
     (6.1's check: at 390 px the "?" sat on the area menu's arrow on Today, Calendar and Results; between a phone and a
     laptop it sat on the last link of the Books, Assistant, Customers and Settings rows). Each stops short of the "?"
     by the door and a gap. tools/check-help-door.mjs measures every shell page against every control. */
  @media (max-width:720px) { .content .area-nav .area-chooser { margin-inline-end:calc(44px + var(--space-8)); } }
  .help-door:hover { color:var(--color-ink); background:var(--color-sand); }
  .help-door:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  /* The owner, 2026-11-30 ("totally misaligned ... a lot of talking for no reason"): the help is ONE centred card as wide
     as its sheet, its close inside it on the title's own line, and under the title only rows that open, a box to ask and
     a closed last resort. The rows share one tile in the app's one lift; the open row carries the brand bar at its start. */
  .help { display:flex; flex-direction:column; gap:var(--space-16); inline-size:100%; max-inline-size:560px; margin-inline:auto; box-sizing:border-box; }
  @media (min-width:721px) { dialog.sheet:has(.help) { inline-size:min(520px, calc(100vw - var(--space-32))); max-width:none; } }
  /* Jury fix E6 (DESIGN-39): on a desktop the help is a panel at the window's end, the page it explains still in view
     beside it, under no dark veil. */
  @media (min-width:961px) {
    dialog.sheet:has(.help) { position:fixed; inset-block:var(--space-8); inset-inline:auto var(--space-8); margin:0; inline-size:420px; max-block-size:none; block-size:auto; }
    dialog.sheet:has(.help)::backdrop { opacity:0; }
    dialog.sheet:has(.help) .help { max-block-size:calc(100vh - var(--space-16)); block-size:calc(100vh - var(--space-16)); }
  }
  /* The alignment audit (M1): the open help pushes the page over instead of lying on it, so no filter or button hides. */
  @media (min-width:961px) {
    .owner-shell:has(dialog.sheet[open]:not(:modal) .help) .layout > .content { margin-inline-end:calc(420px + var(--space-8)); }
    dialog.sheet:has(.help):not(:modal) { z-index:30; }
    /* In a conversation the help takes the Copilot side's place while it is open, so the conversation keeps its width. */
    .owner-shell:has(dialog.sheet[open]:not(:modal) .help) .conversation-workspace > .conversation-tools { display:none; }
    .owner-shell:has(dialog.sheet[open]:not(:modal) .help) .conversation-workspace.conversation-workspace { grid-template-columns:300px minmax(0, 1fr); }
  }
  .help > * { flex:none; }
  dialog.sheet .help { max-inline-size:none; max-block-size:min(85vh, 760px); overflow:auto; overscroll-behavior-y:contain;
    padding:0 var(--space-24) var(--space-24); background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift2); }
  dialog.sheet:has(.help) .sheet-bar { position:absolute; z-index:2; inset-block-start:var(--space-12); inset-inline-end:var(--space-12); margin:0; padding:0; }
  dialog.sheet:has(.help) .sheet-x { background:transparent; box-shadow:none; color:var(--color-ink-secondary); }
  dialog.sheet:has(.help) .sheet-x:hover { background:var(--color-sand); color:var(--color-ink); }
  dialog.sheet:has(.help) .sheet-x:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  dialog.sheet .help > a.back { display:none; }
  .help-head { display:flex; align-items:center; box-sizing:content-box; min-block-size:44px; }
  dialog.sheet .help-head { position:sticky; z-index:1; inset-block-start:0; margin-block-end:calc(-1 * var(--space-8));
    padding-block:var(--space-12) var(--space-8); padding-inline-end:var(--space-48); background:var(--color-surface); }
  .help .help-head h1.page { margin:0; font-size:var(--font-size-title); line-height:1.2; }
  /* Jury fix H5 — Copilot in the same panel: its name and the door to its page on top, the conversation, the box at the foot. */
  .cp-side-head { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; min-block-size:44px; padding-inline-end:var(--space-48); }
  dialog.sheet .cp-side-head { position:sticky; z-index:1; inset-block-start:0; padding-block:var(--space-12) var(--space-8); background:var(--color-surface); }
  .cp-full { display:inline-grid; place-items:center; flex:none; inline-size:44px; block-size:44px; margin-inline-start:auto; border-radius:var(--radius-chip);
    color:var(--color-ink-secondary); text-decoration:none; }
  .cp-full:hover { background:var(--color-sand); color:var(--color-ink); }
  .cp-full > .xi { inline-size:20px; block-size:20px; }
  [dir="rtl"] .cp-full > .xi { transform:scaleX(-1); }
  .cp-side-head h1.page { display:flex; align-items:center; gap:var(--space-8); margin:0; font-size:var(--font-size-title); }
  /* The owner, 2026-12-10: the side panel follows the Copilot page: the faded seal, its cards one under another, its glowing box. */
  .cp-side-start { display:flex; flex-direction:column; align-items:stretch; justify-content:center; flex:1; gap:var(--space-24); padding-block:var(--space-24) var(--space-16); }
  .cp-side-start > .cp-seal { min-block-size:0; }
  .cp-side .ask-line { display:flex; flex-direction:column; gap:var(--space-12); }
  .cp-side-form { display:block; margin-block-start:auto; padding-block-start:var(--space-12); }
  .cp-side-form textarea { font:inherit; }
  dialog.sheet .cp-side-form { position:sticky; z-index:1; inset-block-end:0; padding-block-end:var(--space-4); background:var(--color-surface); }
  .help-guides { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; border-radius:var(--radius-card);
    background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .help-guide { position:relative; }
  .help-guide + .help-guide { border-block-start:1px solid var(--color-border); }
  .help-guide:has(> details[open])::before { content:""; position:absolute; inset-inline-start:0; inset-block:var(--space-12); inline-size:3px;
    border-radius:var(--radius-chip); background:var(--color-cue); }
  .help .help-write > details { border-radius:var(--radius-card); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .help :is(.help-guide, .help-write) > details > summary { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12);
    min-block-size:48px; box-sizing:border-box; padding:var(--space-8) var(--space-16); cursor:pointer; list-style:none; border-radius:var(--radius-card); }
  .help :is(.help-guide, .help-write) > details > summary::-webkit-details-marker { display:none; }
  .help :is(.help-guide, .help-write) > details > summary::before { content:none; display:none; }
  .help :is(.help-guide, .help-write) > details > summary::after { content:""; flex:none; inline-size:7px; block-size:7px; margin-inline-end:var(--space-4);
    border-inline-end:1.5px solid var(--color-ink-secondary); border-block-end:1.5px solid var(--color-ink-secondary); transform:translateY(-2px) rotate(45deg); }
  .help :is(.help-guide, .help-write) > details[open] > summary::after { transform:translateY(2px) rotate(-135deg); }
  .help :is(.help-guide, .help-write) > details:not([open]) > summary:hover { background:var(--color-sand); }
  .help-guide > details > summary:focus-visible, .help-write > details > summary:focus-visible { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
  .help :is(.help-guide, .help-write) > details > summary h2 { flex:1 1 auto; margin:0; text-align:start; font-size:var(--font-size-base); font-weight:600; }
  .help .help-guide-body { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-4); padding:0 var(--space-16) var(--space-8); }
  .help .help-guide-body > :is(.help-lines, .help-video, form):last-child { margin-block-end:var(--space-8); }
  .help .help-guide-body > .help-video, .help .help-guide-body > .deeper { margin-block:0; }
  .help .help-guide-body > p { margin:0; font-size:var(--font-size-small); }
  .help .help-guide .help-lines { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); font-size:var(--font-size-small); line-height:1.5; }
  .help .help-lines li { position:relative; padding-inline-start:var(--space-16); }
  .help .help-lines li::before { content:""; position:absolute; inset-inline-start:0; inset-block-start:0.62em; inline-size:6px; block-size:6px; border-radius:var(--radius-chip); background:var(--color-cue); }
  /* The notice's lines are English in every language, each left to right by its own dir="auto": on a right-to-left page
     a line's bullet sits on its left, outside the list. Room on both sides keeps it inside whichever way a line runs
     (F1: 7 px of sideways scroll on the Arabic help page at 390). tools/check-help-fits.mjs measures it. */
  .help-sends { padding-inline:var(--space-24); }
  .help .help-sends { margin:0; font-size:var(--font-size-small); }
  .help-video video { inline-size:100%; max-inline-size:100%; block-size:auto; border-radius:var(--radius-card); margin-block:var(--space-8); }
  .help .help-guide-body .help-video { align-self:stretch; }
  .help-ask textarea, .help-write textarea { inline-size:100%; max-inline-size:100%; box-sizing:border-box; }
  .owner-shell :is(.layout, dialog) .help :is(.help-ask, .help-write) textarea:not(.bare) { inline-size:100%; max-inline-size:none; }
  .help .help-write form { align-self:stretch; display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-8); }
  .help .help-write label { font-size:var(--font-size-small); font-weight:600; }
  .help-answer { padding:var(--space-12) var(--space-16); border-inline-start:3px solid var(--color-cue); border-radius:var(--radius-control); background:var(--color-paper); font-size:var(--font-size-small); }
  .help-answer > :first-child { margin-block-start:0; }
  .help-answer > :last-child { margin-block-end:0; }
  .help .help-ask { display:flex; flex-direction:column; gap:var(--space-8); }
  .help .help-ask form { display:flex; flex-direction:column; gap:var(--space-8); margin:0; }
  .help-composer { position:relative; }
  .help .help-composer textarea { display:block; min-block-size:88px; margin:0; padding:var(--space-12) var(--space-12) 52px; font:inherit; font-size:var(--font-size-small); border:1px solid var(--color-border); border-radius:var(--radius-panel); font-size:var(--font-size-small); }
  .help .help-composer textarea:focus { outline:none; }
  .help .help-composer .btn { position:absolute; inset-block-end:var(--space-8); inset-inline-end:var(--space-8); margin:0; background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); }
  .help .help-ask .hint { margin:0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  @media (max-width:720px) {
    dialog.sheet:has(.help) .sheet-bar { inset-inline-end:var(--space-4); }
    dialog.sheet .help { border-end-start-radius:0; border-end-end-radius:0; padding-inline:var(--space-16); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .help-guide > details > summary, .help-write > details > summary { transition:background-color var(--motion-fast) var(--motion-ease); }
    .help-guide > details > summary::after, .help-write > details > summary::after { transition:transform var(--motion-normal) var(--motion-ease); }
    .help .help-guide, .help .help-ask, .help .help-write { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; }
    .help .help-guide + .help-guide { animation-delay:calc(var(--motion-fast) / 2); }
    .help .help-ask { animation-delay:var(--motion-fast); }
    .help .help-write { animation-delay:calc(var(--motion-fast) * 4 / 3); }
  }
  /* ── guide.ts — the guided path: five steps, each with its video and its words. */
  .guide { list-style:none; margin:var(--space-16) 0 var(--space-32); padding:0; display:flex; flex-direction:column; gap:var(--space-24); }
  .guide-step { border:0; border-radius:var(--radius-card); padding:var(--space-16); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  /* The step to do next rises a little higher than the rest: lifted, not framed. */
  .guide-step.next { box-shadow:var(--shadow-lift2); }
  /* Phase 9 (V1-114) — the number holds the first line of a heading that wraps; the state ends its words. */
  .guide-step h2.gs-h { display:flex; align-items:baseline; gap:var(--space-8); margin:0 0 var(--space-12); }
  .gs-n { flex:none; }
  /* Phase 9 (w4-today-setup-13) — balanced, so a heading that wraps never leaves its last word alone beside its state. */
  .gs-t { flex:1 1 auto; min-width:0; text-wrap:balance; }
  .gs-t .pill { margin:0; margin-inline-start:var(--space-8); }
  .guide-step ol { margin:0 0 var(--space-12); padding-inline-start:var(--space-24); max-width:var(--measure-prose); }
  .guide-step ol li + li { margin-top:var(--space-4); }
  .guide-video { display:block; width:100%; max-width:var(--measure-prose); border-radius:var(--radius-card); background:var(--color-paper); margin-bottom:var(--space-8); }
  /* Phase 9 (today-onboarding-new-09) — a phone plays the step recorded at its own width. */
  .guide-video.narrow { display:none; }
  @media (max-width: 560px) { .guide-video.wide { display:none; } .guide-video.narrow { display:block; } }
  /* ── channels.ts — WA-S, writing after 24 hours, under the number it belongs to. */
  .ch-reopen { margin-top:var(--space-16); border-top:1px solid var(--color-border); padding-top:var(--space-12); }
  .fielderr { color:var(--color-warn); font-size:var(--font-size-caption); }
  .fld.bad input, .fld.bad textarea { border-color:var(--color-warn-line); }
  /* Phase 9 (V1-527) — the languages in even columns, not ragged rows: three on a wide screen, two on a phone. */
  .langs { display:grid; grid-template-columns:repeat(3, max-content); gap:0 var(--space-24); }
  @media (max-width: 560px) { .langs { grid-template-columns:repeat(2, max-content); } }
  .cats { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .cat { background:var(--color-sand); border:1px solid var(--color-border); border-radius:var(--radius-chip); padding:5px 12px; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  /* Phase 9 (V1-502) — the fixed words, one line a language, inside their fold. */
  /* Phase 9 of the warmth run (w4-settings-a-20) — the fixed list stands apart from the empty panel above it. */
  .block.floor { margin-top:var(--space-24); }
  .floor-fold summary { cursor:pointer; min-height:44px; display:flex; align-items:center; font-size:var(--font-size-small); }
  .floor-langs { margin:var(--space-8) 0 0; }
  .floor-langs div { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-12); padding:var(--space-4) 0; font-size:var(--font-size-small); }
  .floor-langs dt { font-weight:600; min-width:7em; }
  .floor-langs dd { margin:0; flex:1 1 16em; color:var(--color-ink-secondary); }
  /* Phase 9 (V1-492) — a file to take, one row of a card each: its name, and its own Download at the row's end. */
  .dl-files .row { padding:var(--space-4) var(--space-16); border-bottom:0; }
  .dl-files .row > span { min-width:0; overflow-wrap:anywhere; }
  .dl-get { display:inline-flex; align-items:center; gap:var(--space-4); min-height:44px; color:var(--color-ink); font-size:var(--font-size-small); text-decoration:none; }
  /* The Solar run — the download at 22 px, its line the 22 px one. */
  .dl-get > .ni { inline-size:22px; block-size:22px; flex:none; }
  .data-more { margin:0 0 var(--space-12); }
  .data-more > summary { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  /* Phase 9 (settings-a-new-10) — on a settings page an empty panel spans the column, as the cards above it do. */
  .empty.whole { max-width:100%; }
  /* Phase 9 (V1-483) — in Arabic a date or a time sits on the reading side of its field, like every word around it
     (the browser draws the field left to right, so its end is the right). */
  [dir="rtl"] input[type="date"], [dir="rtl"] input[type="time"] { text-align:end; }
  /* The warmth pass — on Your data, a customer's request leads with their face; the words take the room beside it. */
  .rows .row.has-face { justify-content:flex-start; }
  .rows .row.has-face > .face-link, .rows .row.has-face > .face { flex:none; }
  .rows .row.has-face > .person { flex:1 1 12em; }
  .rate-hist { list-style:none; margin:var(--space-12) 0 0; padding:0; }
  .rate-hist li { padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .rate-hist li:last-child { border-bottom:0; }
  /* The warmth run, phase 9 (V1-008) — a closure's date in the owner's language: day, the month by name, year,
     side by side in the order the language writes a date, each with its small name above it. */
  .dparts { display:flex; gap:var(--space-8); max-width:var(--measure-form); }
  .dpart { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  .dpart-n { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .dpart-d { flex:0 0 4em; }
  .dpart-y { flex:0 0 5.5em; }
  .dpart-m { flex:1 1 0; }
  .dpart > input, .dpart > select { inline-size:100%; }
  .dpart > select { flex:1 1 auto; }
  .setrow.bad .dpart > input, .setrow.bad .dpart > select { border-color:var(--color-warn); }
  .closures { list-style:none; margin:var(--space-12) 0 0; padding:0; }
  .closures li { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); }
  .closures li:last-child { border-bottom:0; }
  .sreqs { list-style:none; margin:var(--space-12) 0 0; padding:0; display:flex; flex-direction:column; gap:var(--space-24); }
  .sreq-h { display:flex; align-items:baseline; gap:var(--space-8); flex-wrap:wrap; }
  .sreq-q { font-size:var(--font-size-small); margin-top:var(--space-4); max-width:var(--measure-prose); }
  .sreq-a { display:flex; flex-direction:column; gap:var(--space-8); margin-top:var(--space-8); max-width:var(--measure-form); }
  .sreq-do { display:flex; align-items:center; gap:var(--space-16); flex-wrap:wrap; }

  /* ── pilot.ts — moved here whole in step four: page-specific names, defined once. */
  .rbsub { font-size:var(--font-size-caption); letter-spacing:0; color:var(--color-ink-secondary); margin:var(--space-16) 0 var(--space-8); }
  /* Phase 9 (V1-127, V1-128) — a count follows its label; a door (Open, with its caret) ends the row, as on every row of this page. */
  .rbrow { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-4) var(--space-8); min-height:44px; padding:4px 0; border-bottom:1px solid var(--color-paper); }
  .rbrow:last-child { border-bottom:0; }
  a.rbrow, a.pr { color:inherit; text-decoration:none; }
  .rbgo { display:inline-flex; color:var(--color-brand); }
  .rbrow .lbl { font-size:var(--font-size-small); text-wrap:pretty; }
  .rbrow .n { font-size:var(--font-size-small); font-weight:700; color:var(--color-ink); font-variant-numeric:tabular-nums; }
  .rbrow .rbgo, .rbrow .rbwhen { margin-inline-start:auto; }
  .rblink { font-size:var(--font-size-caption); }
  .rbsteps { margin:var(--space-8) 0 var(--space-16); padding-inline-start:20px; color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .rbsteps li { padding:2px 0; }
  .rbrow .mono { font:var(--font-size-caption)/1.4 "SF Mono", ui-monospace, Menlo, monospace; font-weight:600; unicode-bidi:plaintext; }
  /* Phase 9 (V1-143) — an Arabic value is words, not code: the page's own face, at its labels' size. */
  :lang(ar) .rbrow .mono { font-family:inherit; font-size:var(--font-size-small); line-height:inherit; }
  /* Engine evidence: raw on purpose — it is read by whoever fixes the defect. */
  .ev { border:1px solid var(--color-warn-line); background:var(--color-warn-wash); border-radius:var(--radius-card); padding:12px 14px; margin-top:var(--space-12); }
  .ev-h { display:flex; gap:var(--space-8); flex-wrap:wrap; }
  .ev-h .mono { font:var(--font-size-caption)/1.4 "SF Mono", ui-monospace, Menlo, monospace; font-weight:600; unicode-bidi:plaintext; }
  .ev-d { font-size:var(--font-size-caption); color:var(--color-warn); margin-top:var(--space-8); }
  .ev-p { font:var(--font-size-caption)/1.5 "SF Mono", ui-monospace, Menlo, monospace; color:var(--color-ink-secondary); margin:var(--space-8) 0 0; overflow-x:auto; unicode-bidi:plaintext; direction:ltr; text-align:start; }
  /* Phase 9 (V1-133–V1-135, V1-142, missed-15) — a checklist row is a grid: the
     mark in a column of its own (a ✓ and a ○ start their words at one edge, and a
     long label never leaves its mark alone on a line), the label, and what the
     row says or offers at its end; on a phone that last part goes under the
     label, from the label's own edge. */
  .pr { display:grid; grid-template-columns:1.5em minmax(10em, 1fr) minmax(0, auto); align-items:center;
    gap:var(--space-4) var(--space-8); padding:12px 0; border-bottom:1px solid var(--color-paper); }
  .pr:last-child { border-bottom:0; }
  .pr > .mk { grid-column:1; justify-self:center; font-size:var(--font-size-base); font-weight:700; }
  .pr > .lbl { grid-column:2; font-size:var(--font-size-small); text-wrap:pretty; }
  .pr > .lbl:first-child { grid-column:1 / 3; }
  .pr > :not(.mk):not(.lbl):not(.pr-note) { grid-column:3; justify-self:end; }
  .pr.done .mk { color:var(--color-ok); }
  .pr.todo .mk:not(.dot) { color:var(--color-ink-secondary); }
  .pr.unknown .mk { color:var(--color-ink-secondary); }
  .pr-note { grid-column:2 / -1; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .help-links { margin:var(--space-8) 0 0; padding-inline-start:18px; font-size:var(--font-size-small); }
  .pr-b { display:flex; align-items:center; justify-content:flex-end; gap:var(--space-4) var(--space-8); flex-wrap:wrap; }
  .pr .deeper, .pr .btn { flex:none; }
  /* The name row: its label, the line under it, then the field with Confirm beside it — in every language. */
  /* Phase 9 (V1-134) — two columns, so the label keeps its line; the form is its own class (the price list's
     .pr-name, later in the sheet, wrapped Confirm under the field). */
  .pr.under { grid-template-columns:1.5em minmax(0, 1fr); }
  .pr.under > :not(.mk):not(.lbl):not(.pr-note) { grid-column:2; justify-self:stretch; }
  .pr.under > .pr-b { flex-direction:column; align-items:flex-start; }
  .pr-nameform { display:flex; flex-wrap:nowrap; align-items:center; gap:var(--space-8); width:100%; max-width:var(--measure-form); }
  .pr-nameform input { flex:1 1 auto; min-width:0; }
  .pr-nameform .btn { align-self:center; }
  @media (max-width: 560px) {
    .pr { grid-template-columns:1.5em minmax(0, 1fr); }
    .pr > :not(.mk):not(.lbl):not(.pr-note) { grid-column:2; justify-self:start; }
    .pr-b { justify-content:flex-start; }
  }
  .badge { font-size:var(--font-size-caption); padding:3px 10px; border-radius:var(--radius-chip); }
  .badge.sys { background:var(--color-ok-wash); color:var(--color-ok); }
  .badge.owner { background:var(--color-sand); color:var(--color-ink); font-weight:600; }
  /* Phase 9 (V1-130, missed-17) — where the page stands, said as a state line with its mark: not a box that looks pressable. */
  .verdict { margin:var(--space-16) 0 0; font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); text-wrap:pretty; }
  /* Phase 9 (w4-today-setup-19) — the checklist says where it stands under its intro, clear of the first section. */
  .muted + .verdict { margin:var(--space-8) 0 var(--space-24); }
  .verdict.ok { color:var(--color-ok); }
  /* ── ready.ts — Phase 9: the marks in one column, the state in words, its door under it. */
  .checks.rd .chk { grid-template-columns:1.25em minmax(0, 1fr); }
  .checks.rd .mk { justify-self:center; }
  .checks.rd .lbl { text-wrap:pretty; }
  .checks.rd .rd-state { grid-column:2; font-size:var(--font-size-small); color:var(--color-ink-secondary); text-wrap:pretty; }
  .checks.rd .deeper { grid-column:2; padding:0; min-height:44px; }

  /* ── Notifications (the warmth run, phase 8) — while the owner is in Nomi, a customer newly waiting
     shows wherever they are: a dot on Inbox, the count, and one small card. No sound, no counter
     in the tab's title, nothing that is not a customer waiting. */
  nav.side a.navlink[data-fresh] { position:relative; }
  nav.side a.navlink[data-fresh]::after { content:""; position:absolute; inset-block-start:var(--space-8);
    inset-inline-start:calc(var(--space-24) + 20px); inline-size:8px; block-size:8px;
    border-radius:var(--radius-chip); background:var(--color-needs); }
  /* The icons run — the needs dot never sits on the filled icon of the page you are on: on the Inbox the
     newcomer arrives in the list itself, with its card and the count. */
  nav.side a.navlink.active[data-fresh]::after { content:none; }
  .toasts { position:fixed; z-index:6; inset-block-end:var(--space-24); inset-inline-end:var(--space-24);
    inline-size:min(var(--measure-form), calc(100vw - var(--space-48))); display:flex; flex-direction:column;
    align-items:flex-end; pointer-events:none; }
  .toast { pointer-events:auto; display:flex; align-items:center; min-block-size:44px; max-inline-size:100%;
    padding:var(--space-12) var(--space-16); border-radius:var(--radius-card); background:var(--color-surface);
    color:var(--color-ink); box-shadow:var(--shadow-lift2); font-size:var(--font-size-small); text-decoration:none;
    overflow-wrap:anywhere; }
  /* The owner, 2026-12-11 ("a way to just click and remove them … they bumped into each other"): a page's notice leaves
     the page's flow for the corner the toasts use, so it never sits under the "?" or pushes the page; its X takes it away. */
  .toasts { gap:var(--space-8); }
  .toast.note { position:relative; display:block; margin:0; padding:0; }
  .toast.note > .flash { margin:0; padding-block:var(--space-12); padding-inline:var(--space-16) var(--space-48);
    background:none; box-shadow:none; }
  .toast.note:has(> .flash.bad) { background:var(--color-warn-wash); box-shadow:0 0 0 1px var(--color-warn-line), var(--shadow-lift2); }
  .note-x { position:absolute; inset-block-start:var(--space-8); inset-inline-end:var(--space-8); display:grid; place-items:center;
    inline-size:28px; block-size:28px; padding:0; border:0; border-radius:var(--radius-chip); background:none; color:var(--color-ink-secondary);
    cursor:pointer; }
  .note-x:hover { background:var(--color-sand); color:var(--color-ink); }
  .note-x::before, .note-x::after { content:""; position:absolute; inline-size:12px; block-size:1.5px; border-radius:var(--radius-chip);
    background:currentColor; transform:rotate(45deg); }
  .note-x::after { transform:rotate(-45deg); }
  @media (max-width: 720px) {
    nav.side a.navlink[data-fresh]::after { inset-block-start:var(--space-4); inset-inline-start:calc(50% - 18px); }
    .toasts { inset-inline:var(--space-16); inset-block-end:var(--space-16); inline-size:auto; align-items:stretch; }
  }
  /* The toast slides in from its edge and back out (MOTION_CSS). */
  /* The Notifications page: the three ways as the rows of one card, each dot beside the way's name (its first
     line); a way that cannot be chosen yet reads as such; what reaches nobody is said first; the save in the card. */
  fieldset.ways { min-inline-size:0; }
  .ways > * + * { border-top:1px solid var(--color-border); }
  .way { display:flex; align-items:flex-start; gap:var(--space-12); min-height:56px; padding:var(--space-12) var(--space-16); cursor:pointer; }
  .way > input { flex:none; margin:var(--space-4) 0 0; }
  .way-t { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  .way-n { font-weight:600; font-size:var(--font-size-small); }
  .way-d { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .way:has(> input:disabled) { cursor:default; }
  .way:has(> input:disabled) .way-n { color:var(--color-ink-secondary); }
  .way-door { white-space:nowrap; display:inline-flex; align-items:center; min-height:44px; }
  .way-foot { margin:0; padding:var(--space-12) var(--space-16); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .ways-none { margin:0 0 var(--space-12); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); max-width:var(--measure-prose); }
  .ways-sub { margin:0 0 var(--space-16); font-size:var(--font-size-small); color:var(--color-ink-secondary); max-width:var(--measure-prose); }
  /* The button that turns a phone on is drawn hidden and shown by the page's script where the browser can: a
     button's own display must not undo that (it showed beside "This browser cannot show notifications"). */
  .btn[data-push-key][hidden] { display:none; }
  /* ── employee.ts — moved here whole in step four: page-specific names, defined once. */
  .levels { display:flex; flex-direction:column; gap:var(--space-12); margin-top:var(--space-12); }
  .level { display:flex; align-items:flex-start; gap:var(--space-8); cursor:pointer; }
  .level > span { display:flex; flex-direction:column; gap:var(--space-4); }
  .lnote { font-size:var(--font-size-caption); }
  .levels .btn { align-self:flex-start; }
  /* Above the choice, not below it: she reads what happens before she decides, which is the whole point of putting it on this page. */
  .disclose { border-inline-start:1px solid var(--color-border); padding-inline-start:var(--space-12); margin-block:var(--space-12) 0; }
  /* M34.7 — a spot check reads as the work itself, not as a form to fill in. */
  .scheck { padding:12px 0; border-bottom:1px solid var(--color-border); }
  .scheck:last-child { border-bottom:0; }
  .sclabel { font-size:var(--font-size-caption); margin-top:var(--space-8); }
  .scsaid { padding:6px 0; }
  .scfix summary { color:var(--color-ink-secondary); font-size:var(--font-size-small); cursor:pointer; padding:6px 0; }
  .scfix textarea { width:100%; }
  /* Phase C: plain count rows and tappable gap rows — no matrix, no dense table. */
  .hrows { display:flex; flex-direction:column; gap:var(--space-4); }
  .hrow { display:flex; align-items:baseline; gap:var(--space-12); padding:8px 0; border-bottom:1px solid var(--color-border); }
  .hrow:last-child { border-bottom:0; }
  .hnum { font-size:var(--font-size-base); font-weight:700; color:var(--color-ink); min-width:2.2em; font-variant-numeric:tabular-nums; }
  .hlabel { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .gaps { display:flex; flex-direction:column; gap:var(--space-8); }
  a.gap { display:grid; grid-template-columns:1fr auto; gap:var(--space-4) var(--space-12); background:var(--color-surface); border:0; border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); padding:14px 16px; }
  a.gap:hover, a.gap:focus-visible { box-shadow:var(--shadow-lift2); }
  .gq { font-size:var(--font-size-small); color:var(--color-ink); }
  .gmeta { font-size:var(--font-size-caption); grid-column:1; }
  .gact { grid-row:1 / span 2; align-self:center; color:var(--color-ink); font-size:var(--font-size-small); white-space:nowrap; }
  @media (max-width:560px) { a.gap { grid-template-columns:1fr; } .gact { grid-row:auto; text-align:start; } }
  /* Phase 9 — the card says what the assistant does today; the h1 above it is the name. */
  .emp-stage { font-size:var(--font-size-small); font-weight:600; }
  .emp-hired { margin-top:var(--space-8); }
  /* A task list is a list, not a pile of cards: nothing in it can be pressed. The prose measure, like every list. */
  .dgroup { margin-bottom:var(--space-16); max-width:var(--measure-prose); }
  .dtitle { font-weight:600; margin-bottom:var(--space-4); }
  .ditems { list-style:none; margin:0; padding:0; }
  .ditem { padding:var(--space-4) 0; margin:0; font-size:var(--font-size-small); }
  .growth { list-style:none; padding:0; margin:0; }
  .growth li { padding:9px 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); }
  .growth li:last-child { border-bottom:none; }
  .pstage { margin:var(--space-8) 0; font-size:var(--font-size-small); }
  .conds { margin-top:var(--space-12); display:flex; flex-direction:column; gap:var(--space-8); }
  .cond { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .actrow { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); padding:10px 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); }
  .actrow:last-of-type { border-bottom:none; }
  /* THE WARMTH RUN, phase 7 — the landing: the control stands apart from the menu under it; what holds every level (stopped, paused) leads it. */
  .level-control { margin-bottom:var(--space-24); }
  /* The warmth pass — the control is an object of its own: a rounded card resting on the page, not prose on the paper. */
  .block.level-control { background:var(--color-surface); border:0; border-radius:var(--radius-card); box-shadow:var(--shadow-lift1);
    padding:var(--space-16) var(--space-24) var(--space-24); }
  @media (max-width: 560px) { .block.level-control { padding:var(--space-16); } }
  /* A short value ("24 products", "3 words") is said whole; the name beside it wraps instead. A long one still stops at half the row. */
  .asst-menu .sr-value { flex-shrink:0; }
  /* The warmth run, phase 9 (w4-products-knowledge-03) — on "what it can talk about", a value on a phone wraps in its column rather than being cut ("3 de 9 respondidas"). */
  @media (max-width: 560px) { .asst-menu.talk .sr-menu .sr-value { white-space:normal; overflow:visible; text-overflow:clip; } }
  .held-all { margin-bottom:var(--space-12); }
  .held-all p { margin:0 0 var(--space-4); }
  /* Phase 9 (rule 13) — the Stop under the levels: one line and its button, apart from the form above it. */
  .stop-here { margin-top:var(--space-16); padding-top:var(--space-12); border-top:1px solid var(--color-border); }
  .stop-here p { margin:0 0 var(--space-8); }
  /* V1-420 — the name waiting to be confirmed is confirmed where it is shown. */
  .emp-confirm { margin:var(--space-8) 0 var(--space-16); }
  /* The name screen: the name itself, at the size of a name. */
  .emp-called { font-size:var(--font-size-title); font-weight:600; margin:0 0 var(--space-12); }

  /* ── factory.ts — moved here whole in step four: page-specific names, defined once. */
  .lede { color:var(--color-ink-secondary); margin:0 0 var(--space-24); font-size:var(--font-size-small); max-width:var(--measure-prose); }
  /* The next step is a door, not a checklist row. It vanishes when done. */
  /* M49 — the next step is an ACTION, not a state. Filled in jade it was the loudest object on a page about somebody's factory, and it competed with the two lines that actually report how her business stands. A raised sheet says "start here" without spending the one colour that means something. */
  /* Sections are grouped decisions, not settings panels. */
  .fblock { border-top:1px solid var(--color-border); padding:var(--space-24) 0; }
  .fblock:first-of-type { border-top:0; padding-top:0; }
  .fhead { margin-bottom:var(--space-12); }
  .fhead h2 { margin:0; font-size:var(--font-size-base); font-weight:600; color:var(--color-ink); }
  /* Phase 9 — the one line under a heading that answers it ("Not yet: 2 things first"). */
  .fready { margin:var(--space-8) 0 0; font-size:var(--font-size-small); color:var(--color-ink); max-width:var(--measure-prose); }
  /* The next step stands apart from the first section, not on its heading. */
  .lede + .deeper.next { margin-bottom:var(--space-16); }
  .fdesc { color:var(--color-ink-secondary); font-size:var(--font-size-small); line-height:1.6; margin:var(--space-8) 0 0; max-width:var(--measure-prose); }
  .fdesc-lead { margin:0 0 var(--space-12); }
  .fempty { color:var(--color-ink-secondary); font-size:var(--font-size-small); line-height:1.6; margin:0; max-width:var(--measure-prose); }
  .fval { color:var(--color-ink); }
  .fnames { color:var(--color-ink-secondary); font-size:var(--font-size-small); line-height:1.6; margin:var(--space-8) 0 0; }
  /* Phase 9 — a name and its separator are one unit: a line breaks between names, never inside one or before a "·". */
  .fitem { display:inline-block; }
  .fwarn { color:var(--color-ink); font-weight:600; font-size:var(--font-size-small); margin:var(--space-12) 0 0; }
  .card.draft .teach-it { display:flex; align-items:center; justify-content:flex-start; align-self:flex-start; text-align:start; gap:var(--space-8); min-height:44px; font-size:var(--font-size-small); margin:var(--space-8) 0 0; }
  .fok { color:var(--color-ink); font-size:var(--font-size-small); margin:var(--space-12) 0 0; }
  .fchips { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .fchip { font-size:var(--font-size-caption); padding:6px 13px; border-radius:var(--radius-chip); background:var(--color-sand); color:var(--color-ink); border:1px solid var(--color-border); }
  .frules { margin:var(--space-16) 0 0; padding-inline-start:18px; color:var(--color-ink); font-size:var(--font-size-small); line-height:1.6; }
  /* The promise the whole product rests on — read it before the fine print. */
  .fnever { margin:var(--space-16) 0 0; font-size:var(--font-size-small); line-height:1.6; color:var(--color-ink); max-width:var(--measure-prose); border-inline-start:2px solid var(--color-ink); padding-inline-start:14px; }
  .fsteps { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); }
  .fsteps li { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .fsteps li.done { color:var(--color-ink); }
  .fsteps .blink { display:inline-flex; align-items:center; min-block-size:44px; min-inline-size:44px; }
  .sub3 { font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); margin:var(--space-24) 0 var(--space-4); }
  /* Findings are a to-do list, not an alarm: same weight as any other step. */
  .rehear { margin-top:var(--space-12); display:flex; flex-direction:column; gap:var(--space-12); }
  .fgap .fnames { margin-top:var(--space-4); }
  .fgap-s { margin:0; font-size:var(--font-size-small); color:var(--color-ink); max-width:var(--measure-prose); }
  .alform { display:flex; flex-direction:column; gap:var(--space-8); margin-top:var(--space-16); max-width:var(--measure-form); }
  .alform .fld { display:flex; flex-direction:column; gap:var(--space-4); font-size:var(--font-size-small); }
  .rm { margin-inline-start:var(--space-8); }
  /* M49 — a link is ink; jade is spent on sending and on state. */
  .blink { color:var(--color-ink);font-weight:600; }
  /* Phase 7 — the channels are rows of their own screen now (the menu row's value carries the state); the cards' rules went with them. */
  .fblock .deeper { margin-top:var(--space-8); }
  /* Doors in a column keep the column's own gap, as everywhere else. */
  .fblock .doors .deeper { margin-top:0; }
  /* priceRules.ts, phase 9 — a section's rule is as wide as its rows (missed-16); a product's
     name is the row's loudest word (V1-352); the answer for everything folds away when unused (V1-351). */
  .pr-block { max-width:var(--measure-prose); }
  .pr-name { font-size:var(--font-size-small); color:var(--color-ink); display:flex; flex-wrap:wrap; align-items:baseline; gap:var(--space-8); }
  .pr-fold > summary { cursor:pointer; min-height:44px; display:flex; align-items:center; font-size:var(--font-size-small); }
  /* Jury fix D13 — the rule said as a sentence, then one switch: two choices and the amount, each a full-height row. */
  .pr-rule { margin:var(--space-8) 0 var(--space-12); color:var(--color-ink); max-width:var(--measure-prose); }
  .pr-choices { border:0; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-4); }
  .pr-choice { display:flex; align-items:center; gap:var(--space-8); min-height:44px; font-size:var(--font-size-small); color:var(--color-ink); }
  .pr-pct { margin-inline-start:var(--space-32); }
  .pr-pct input { inline-size:8ch; }
  .pr-differ .fdesc { margin:var(--space-4) 0 0; }
  .pr-align { margin-top:var(--space-8); }
  /* Jury fix D17 — the products with only a price: one sentence, then three doors. */
  .d17-first { list-style:none; margin:var(--space-4) 0 0; padding:0; display:flex; flex-direction:column; }
  .d17-first .deeper { margin-top:0; }

  /* ── products.ts — moved here whole in step four: page-specific names, defined once. */
  .pq input { background:var(--color-surface); border:1px solid var(--color-control-line); border-radius:var(--radius-control); color:var(--color-ink); padding:11px 14px; font:inherit; min-height:44px; }
  .pcheck { display:flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-small); color:var(--color-ink); min-height:44px; }
  .phead { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  /* Products are a dense list (decision 2), not a card each. */
  /* Phase 9 (V1-302) — a row that opens carries the chevron every door has, at its end. */
  .prod { display:flex; align-items:center; gap:var(--space-12); padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); color:inherit; }
  .prod:last-child { border-bottom:0; }
  .prod-m { flex:1; min-width:0; }
  .prod-h { display:flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; }
  .prod-b { display:block; font-size:var(--font-size-caption); margin-top:var(--space-4); }
  .p-tag { display:block; color:var(--color-ink-secondary); font-size:var(--font-size-caption); margin-top:var(--space-8); }
  /* w4-products-knowledge-12 — "printed or handwritten?" is a question, at the size of the page's other labels. */
  .choices.hand legend { font-size:var(--font-size-small); color:var(--color-ink); }
  /* The warmth run, phase 9 (V1-305) — the larger orders' prices: a group of the form's own fields, under their name. */
  .tiers { border:0; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-16); }
  .tiers legend { padding:0; margin-bottom:var(--space-8); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); }
  /* w4-products-knowledge-09 — taking a name off is a field of the page: the label and the box at the page's size and width, the button its own width. */
  .alias-remove .btn { align-self:flex-start; }
  /* w4-products-knowledge-10 — a recent quote's facts break between them, never inside one ("$1.05/个"). */
  .q-fact { white-space:nowrap; }
  .p-tag.big { color:var(--color-ok); font-size:var(--font-size-small); margin-bottom:var(--space-12); }
  .info { display:flex; flex-direction:column; gap:var(--space-8); font-size:var(--font-size-small); }
  .imgs { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .sent-photo { padding:var(--space-4); }
  .sent-photo img { display:block; width:200px; max-width:100%; height:auto; border-radius:var(--radius-control); }
  .imgs img { width:96px; height:96px; object-fit:cover; border-radius:var(--radius-control); border:1px solid var(--color-border); }
  .qrow { font-size:var(--font-size-caption); padding:6px 0; border-bottom:1px solid var(--color-border); }
  .qrow:last-child { border-bottom:none; }
  .rev { display:flex; align-items:center; gap:var(--space-8); padding:10px 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); flex-wrap:wrap; }
  .rev:last-child { border-bottom:none; }
  .rev-src { flex-basis:100%; font-size:var(--font-size-caption); }
  .rev-move { flex-basis:100%; }
  .photo-in { display:block; width:100%; margin:var(--space-12) 0; font:inherit; color:var(--color-ink); min-height:44px; }
  /* Phase 9 (V1-323) — a file box in the page's own words: the browser's box stays the control
     (focusable, named by its label) but is not drawn, and the line beside it says whether one was chosen. */
  .filepick { position:relative; display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-12); margin:var(--space-12) 0; }
  .filepick input[type=file] { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:pointer; }
  .filepick:focus-within .btn { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .filepick input:invalid ~ .filepick-some, .filepick input:valid ~ .filepick-none { display:none; }
  .filepick-some { font-size:var(--font-size-small); color:var(--color-ink); }
  /* The alignment audit (2026-12-09, B7): a file box not yet in the page's own words is at least drawn as the page's
     secondary button, on the line of its label, not the browser's raw grey box. */
  .owner-shell input[type=file]:not(.filepick input) { display:block; max-inline-size:100%; margin-block:var(--space-8); font:inherit; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .owner-shell input[type=file]::file-selector-button { min-height:44px; margin-inline-end:var(--space-12); padding:0 var(--space-16); border:1px solid var(--color-control-line); border-radius:var(--radius-control); background:var(--color-surface); color:var(--color-ink); font:inherit; font-weight:500; cursor:pointer; }
  .owner-shell input[type=file]::file-selector-button:hover { background:var(--color-sand); }
  /* B5: a tick box sits on its words' line, never above them. */
  .owner-shell :is(label.check, .pq > span:has(> input[type=checkbox]:first-child)) { display:flex; align-items:center; gap:var(--space-8); }
  .owner-shell :is(label.check, .pq > span) > input[type=checkbox]:first-child { flex:none; margin:0; }
  textarea { width:100%; resize:none; margin:var(--space-12) 0; }
  @media (max-width:560px) { .imgs img { width:72px; height:72px; } }
  /* The import review: the photos beside the rows from a wide screen, above them on a phone. */
  .imp { display:block; }
  .imp.with-photos { display:grid; gap:var(--space-16); }
  @media (min-width:1100px) { .imp.with-photos { grid-template-columns:minmax(0, 2fr) minmax(0, 3fr); align-items:start; }
    .imp-photos { position:sticky; top:var(--space-16); } }
  .imp-photo { margin:0 0 var(--space-16); }
  .imp-photo img { display:block; width:100%; height:auto; border:1px solid var(--color-border); border-radius:var(--radius-control); background:var(--color-paper); }
  .imp-photo figcaption { font-size:var(--font-size-caption); color:var(--color-ink-secondary); margin-top:var(--space-4); }
  .imp-row { padding:var(--space-12) 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); }
  .imp-row:last-child { border-bottom:0; }
  .imp-row.need { border-inline-start:3px solid var(--color-ink-secondary); padding-inline-start:var(--space-12); }
  .imp-row.out { opacity:0.6; }
  .imp-h { display:flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; }
  .imp-warn { display:block; color:var(--color-ink-secondary); font-weight:600; font-size:var(--font-size-caption); margin-top:var(--space-4); }
  .imp-typed, .imp-q { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); margin-top:var(--space-8); }
  .imp-typed input, .imp-pct input { width:8em; }
  /* Phase 9 (V1-340) — the figure and its sign stay on one line, in either direction. */
  .imp-pct { display:inline-flex; align-items:center; gap:var(--space-4); white-space:nowrap; }
  /* Phase 9 (V1-336, V1-335) — the tick the owner gives, on its own line; a note under a row. */
  .imp-tick { margin-top:var(--space-8); }
  .imp-note { display:block; margin-top:var(--space-4); }
  .imp-pending { font-size:var(--font-size-small); color:var(--color-ink); margin:var(--space-16) 0 0; max-width:var(--measure-prose); }
  .imp-edit { margin-top:var(--space-8); }
  .imp-edit summary { cursor:pointer; color:var(--color-ink-secondary); min-height:44px; display:flex; align-items:center; }
  .imp-edit label { display:flex; flex-direction:column; gap:var(--space-4); margin:var(--space-8) 0; }
  .imp-edit label.pcheck { flex-direction:row; }
  .imp-acts { display:flex; flex-wrap:wrap; gap:var(--space-12); align-items:center; margin:var(--space-16) 0; }
  .imp-floor { align-items:flex-start; padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); }
  /* A store's table, a few rows of it, scrolling sideways inside its own box on a phone. */
  .imp-table { overflow-x:auto; margin:var(--space-12) 0; border:1px solid var(--color-border); border-radius:var(--radius-control); }
  .imp-table table { border-collapse:collapse; font-size:var(--font-size-caption); min-width:100%; }
  .imp-table th, .imp-table td { padding:6px 10px; border-bottom:1px solid var(--color-border); text-align:start; white-space:nowrap; }
  .imp-table td.num { text-align:end; font-variant-numeric:tabular-nums; }
  .imp-table tfoot th, .imp-table tfoot td { font-weight:600; border-bottom:0; }
  .imp-cols label { display:flex; flex-direction:column; gap:var(--space-4); margin:var(--space-12) 0; }
  .imp-cols label.pcheck { flex-direction:row; }

  /* ── channels.ts — moved here whole in step four: page-specific names, defined once. */
  .reach .reqs, .reach .instead ul { list-style:none; margin:var(--space-8) 0 0; padding:0; }
  .reach .reqs li, .reach .instead li { padding:var(--space-4) 0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  /* Phase 9 — a requirement's words wrap beside its pill, never back under it; what it takes sits under its name. */
  .reach .reqs li { display:flex; align-items:baseline; gap:var(--space-8); }
  .reach .reqs .pill { flex:none; margin:0; }
  .req-t { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  .req-how { font-size:var(--font-size-caption); }
  /* One column on this page: the cards keep the measure the rows and the prose keep. */
  .card.ch, .card.reach { max-width:var(--measure-prose); }
  /* The fix wave (w4-business-assistant-17) — a channel's screen is one column: its section rules and ledes stop where its cards do. */
  .ch-screen { max-width:var(--measure-prose); }
  .reach .win { font-size:var(--font-size-small); margin-top:var(--space-8); }
  .reach .instead { margin-top:var(--space-12); padding-top:var(--space-8); border-top:1px solid var(--color-border); }
  .reach .outreach { margin-top:var(--space-12); padding-top:var(--space-12); border-top:1px solid var(--color-border); display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12); }
  .reach .outreach .on { color:var(--color-ink); font-weight:600; }
  .reach .warn-line { flex-basis:100%; font-size:var(--font-size-small); margin:0; }
  .reach .capform { display:flex; flex-wrap:wrap; align-items:flex-end; gap:var(--space-8); flex-basis:100%; }
  .reach .capform input[type=number] { width:8ch; }
  .reach .cap-hint { font-size:var(--font-size-small); }
  .dom { margin-top:var(--space-12); }
  .dom-h { display:flex; align-items:center; gap:var(--space-12); flex-wrap:wrap; }
  .dom .who { font-weight:600; }
  .dns { list-style:none; margin:var(--space-8) 0; padding:0; }
  .dns li { display:flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; padding:var(--space-4) 0; font-size:var(--font-size-small); }
  .dns .host { color:var(--color-ink-secondary); overflow-wrap:anywhere; }
  .domform { display:grid; gap:var(--space-8); margin-top:var(--space-12); }
  /* M49 — a button is as wide as its word; a grid cell would stretch it to the card. */
  .domform .btn { justify-self:start; }
  /* V1 type scale — the headline pill carries a sentence ("You can write first once these are in place"); at caption 13 it no longer fits beside the name on a 390 px phone, and a pill is nowrap by rule. Let the row wrap and let this one pill break, rather than push the page 7 px wider than the screen. */
  .ch-h { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-8); }
  .ch-h .pill { white-space:normal; }
  .ch-name { font-size:var(--font-size-small); font-weight:700; }
  .ch-desc { font-size:var(--font-size-caption); margin:var(--space-8) 0 var(--space-12); }
  .ch-info { display:flex; flex-direction:column; gap:var(--space-4); background:var(--color-sand); border:1px solid var(--color-border); border-radius:var(--radius-control); padding:12px; font-size:var(--font-size-small); margin-bottom:var(--space-12); }
  .ch-acts { display:flex; gap:var(--space-8); flex-wrap:wrap; }
  .prob { background:var(--color-sand); color:var(--color-ink); border-radius:var(--radius-control); padding:12px; font-size:var(--font-size-small); margin-bottom:var(--space-12); line-height:1.6; }
  .prob.bad { background:var(--color-warn-wash); color:var(--color-warn); }
  .ownerform { display:flex; flex-direction:column; gap:var(--space-4); margin-bottom:var(--space-8); }
  /* ── howYouSell.ts — Phase 9: the hub and its questions. */
  .hs-count { font-size:var(--font-size-small); color:var(--color-ink-secondary); margin:0 0 var(--space-12); }
  .hs-start { margin:0 0 var(--space-8); }
  .hs-pos { margin:0 0 var(--space-4); }
  /* The usual choice is said on its own line, so no dash leads a line and no character is left alone at the end of one. */
  .hs-usual { display:block; }
  .hs-choices .pcheck span, .hs-hint { text-wrap:pretty; }
  /* The fix wave (w4-business-assistant-25) — the choices sit one under another in every language, short ones too. */
  .hs-choices { flex-direction:column; }
  .hs-acts { margin:var(--space-16) 0 0; }
  /* UI Block 6 · F33 — one question a page, compact: back and where she is on one row; what is in force now; the
     control; Next filled, Leave for later outlined. A field a choice needs shows only once that choice is made. */
  .hs-step { justify-content:flex-start; gap:0 var(--space-8); margin-bottom:var(--space-4); }
  .hs-where { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 var(--space-8); font-size:var(--font-size-small); }
  .hs-where p { margin:0; }
  .hs-state::before { content:"·"; margin-inline-end:var(--space-8); }
  .hs-step ~ .lede { margin-bottom:var(--space-16); }
  .hs-now { margin:0; max-width:var(--measure-prose); }
  .hs-choices.choices { gap:0; }
  .hs-min, .hs-claims { display:flex; flex-direction:column; gap:var(--space-8); }
  @supports selector(:has(*)) {
    .hs-min:not(:has(input[name="mode"][value="same"]:checked)) .hs-dep { display:none; }
    .hs-claims .hs-dep { display:none; }
    .hs-claims:has(input[name="category"][value="cosmetics"]:checked) .hs-cat-cosmetics,
    .hs-claims:has(input[name="category"][value="apparel"]:checked) .hs-cat-apparel { display:flex; }
  }
  .hs-more > summary { display:flex; align-items:center; min-height:44px; cursor:pointer; font-weight:600; }
  .hs-more > summary:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .hs-more[open] > summary { margin-bottom:var(--space-8); }
  .hs-more .pform { margin-bottom:var(--space-16); }
  .hs-acts .btn:not(.send), .hs-later .btn { background:transparent; color:var(--color-ink); border:1px solid var(--color-ink); }
  .pform > .hs-acts { margin-top:0; }
  .hs-lines { margin-top:0; }
  .hs-lines .row { padding-block:var(--space-4); }
  .hs-lines .pcheck { align-items:flex-start; padding-block:var(--space-8); }
  .hs-lines .pcheck input { flex:none; margin-block-start:0.3em; }
  @media (max-width:600px) {
    .hs-step { margin-bottom:0; flex-wrap:nowrap; }
    .hs-step > .back { flex:none; }
    .hs-step > .hs-where { min-inline-size:0; justify-content:flex-end; text-align:end; }
    .hs-step ~ h1.page { margin-bottom:var(--space-12); }
    .hs-step ~ .lede { margin-bottom:var(--space-8); }
    .hs-step ~ .pform { margin-top:0; gap:var(--space-8); }
    .hs-step ~ .pform .choices { row-gap:0; }
    .hs-step ~ .pform > p.small { margin-block:0; }
    .hs-step ~ .pform textarea { margin-block:var(--space-4); }
    .hs-step ~ .pform textarea[name="told"] { block-size:5rem; }
    .hs-step ~ .pform textarea[name="told"]:focus { block-size:8.5rem; }
  }
  /* Phase 9 — Connect WhatsApp: three numbered steps, read in order. */
  .wa-steps { list-style:decimal; margin:0 0 var(--space-16); padding-inline-start:var(--space-24); max-width:var(--measure-prose); font-size:var(--font-size-small); }
  .wa-steps li { margin-bottom:var(--space-8); }
  /* Phase 9 — the Meta help page: a step's title stands above its two lines; a link to Meta looks like a link and says it leaves. */
  .help-line { font-size:var(--font-size-small); margin:var(--space-8) 0 0; max-width:var(--measure-prose); }
  .help-links a { color:var(--color-ink); display:inline-flex; align-items:center; min-height:44px;font-weight:600; }
  .help-links .ext { margin-inline-start:var(--space-4); font-size:var(--font-size-small); }

  /* ── knowledge.ts — moved here whole in step four: page-specific names, defined once. */
  /* The two scopes sit side by side, so each says which one it is. */
  /* A scope caption explains; it is not a state, so it gets no colour. */
  /* Phase 9 (missed-20) — a short line never leaves one character alone on the next. */
  .scope { font-size:var(--font-size-caption); color:var(--color-ink-secondary); margin:var(--space-4) 0 var(--space-12); text-wrap:pretty; }
  /* Phase 9 (new-17) — lists, cards and empty panels share the one measure, so nothing on the page is narrower than its neighbours. */
  .kitem, .gap { max-width:var(--measure-prose); }
  /* The warmth run, phase 9 (new-17) — the measure is set once, on each section in the section's own type size,
     and everything inside runs its full width: the products, the panels, the cards, the teach fields and the section's rule end together. */
  .kpage .block { max-width:var(--measure-prose); }
  .kpage .kitem, .kpage .gap, .kpage .empty, .kpage .pform, .kpage .scard { max-width:100%; }
  /* The period's choices keep each label on one line, and wrap as whole choices (w4-products-knowledge-14). */
  .kpage #period .tabs { flex-wrap:wrap; }
  .kpage #period .tab { white-space:nowrap; }
  .kitem { border:0; border-radius:var(--radius-card); padding:14px; margin-bottom:var(--space-12); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .kh { display:flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; }
  .kh .src { margin-inline-start:auto; font-size:var(--font-size-caption); }
  .kc { margin:var(--space-8) 0; white-space:pre-wrap; }
  .teach, .krow-actions { display:flex; flex-direction:column; gap:var(--space-8); margin-top:var(--space-12); }
  .teach h3 { margin:0; font-size:var(--font-size-small); }
  input[type=text], textarea, select { width:100%; }
  .kbtns { display:flex; gap:var(--space-8); }
  /* Phase 9 (V1-372) — a certification is a row: its name, on or off in words, and the button that switches it. */
  .cert-name { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); font-size:var(--font-size-small); }
  .cert-name .pill { margin:0; }
  /* The warmth run, phase 9 (w4-products-knowledge-14) — a long name wraps beside its button, never under it: every button stays at the row's end. */
  .certlist .row { flex-wrap:nowrap; }
  .certlist .cert-name { flex:1 1 auto; min-width:0; }
  .certlist form { flex:none; }

  /* ── knowledge-insights.ts — moved here whole in step four: page-specific names, defined once. */
  h3.sub { font-size:var(--font-size-caption); color:var(--color-ink-secondary); margin:var(--space-16) 0 var(--space-8); }
  .reqs { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-4); }
  .reqs .q { color:var(--color-ink); }
  .gap { border:0; border-radius:var(--radius-card); padding:14px; margin-bottom:var(--space-12); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .ki-q { font-size:var(--font-size-small); margin-bottom:var(--space-8); }
  .ki-meta { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-8); align-items:center; margin-bottom:var(--space-12); }
  .gacts { display:flex; gap:var(--space-8); }
  .pill.reason { background:var(--color-needs-wash); color:var(--color-needs); }
  .pill.taught { background:var(--color-ok-wash); color:var(--color-ok); }
  .pill.corrected { background:var(--color-sand); color:var(--color-ink); font-weight:600; }
  .pill.archived { background:var(--color-border); color:var(--color-ink-secondary); }
  .ki-acts { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); }
  .ki-acts li { display:flex; align-items:center; gap:var(--space-8); }
  .usage { font-size:var(--font-size-caption); margin-top:var(--space-8); }

  /* ── contacts.ts — moved here whole in step four: page-specific names, defined once. */
  .cts { list-style:none; margin:var(--space-12) 0; padding:0; }
  /* The warmth run (-14, -16) — a row is the face, then everything else in one column, so the row's acts start where the name starts. */
  .ct { display:grid; grid-template-columns:auto minmax(0, 1fr); column-gap:var(--space-12); align-items:start;
    padding:var(--space-12) 0; border-bottom:1px solid var(--color-border); }
  .ct-main { min-width:0; }
  .ct:last-child { border-bottom:0; }
  .ct.gone { opacity:.55; }
  .ct-h { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .ct .id { color:var(--color-ink-secondary); margin-inline-start:var(--space-8); }
  .ct-a { display:flex; gap:var(--space-8); flex-wrap:wrap; margin-top:var(--space-8); }
  .ct-b { font-size:var(--font-size-small); margin-top:var(--space-4); }
  .ct .reach-line { font-size:var(--font-size-small); margin-top:var(--space-8); }
  .ct .ct-co { font-size:var(--font-size-small); margin-top:var(--space-8); display:block; }
  .ct .st { display:inline-flex; align-items:baseline; gap:var(--space-8); }
  .ct .since { font-size:var(--font-size-small); }
  .ct-more { display:inline-block; }
  .ct-more > summary { color:var(--color-ink-secondary); font-size:var(--font-size-small); cursor:pointer; }
  .ct-more[open] > summary { margin-bottom:var(--space-8); }
  /* Permanent, and it should read that way at a glance. */
  .ct.stopped .who { color:var(--color-ink-secondary); }
  .btn.stop { color:var(--color-ink-secondary); }
  .cform { display:grid; gap:var(--space-12); margin-top:var(--space-12); }
  .confirm { display:flex; gap:var(--space-12); align-items:center; flex-wrap:wrap; margin-top:var(--space-12); }
  /* The warmth run (-18) — the way back, which holds the focus on arrival, is a control's size and corner, so its ring is too. */
  .confirm > .back { padding:0 var(--space-12); border-radius:var(--radius-control); }
  .wform { display:grid; gap:var(--space-12); margin-top:var(--space-12); }
  .wform textarea { width:100%; }
  .wact { display:flex; gap:var(--space-12); align-items:center; flex-wrap:wrap; }
  /* Phase 9 (V1-543, V1-544) — the list grouped by its answer, the reason said once at each group's head. */
  .ctgroup { margin-top:var(--space-24); }
  .ctgroup-h { margin:0 0 var(--space-4); }
  .ctgroup > p { margin:0 0 var(--space-4); max-width:var(--measure-prose); }
  .ctgroup > .cts { margin-top:var(--space-8); }
  /* The warmth run (-15) — the fold that adds someone stands apart from the search under it. */
  .act-fold + .search { margin-top:var(--space-12); }
  /* ── Phase 9 · Who works here, the rate, samples and terms (settings-b). */
  .askname { margin-top:var(--space-16); }
  /* The warmth run (-02, -03, -04) — Who works here: the lists are as wide as the forms on the page; a
     person's name form and an assistant's fold take the whole width of their own row, under it; and
     their act stretches on a phone like every other form's (a row's buttons keep their size elsewhere). */
  .rows.team { max-width:100%; }
  .rows.team > .row > .askname, .rows.team > .row > .act-fold { flex-basis:100%; }
  .rows.team > .row > .askname { margin-top:var(--space-8); }
  @media (max-width: 720px) { .rows.team .fr-acts .btn { flex:1 1 auto; } }
  .owner-only { margin:var(--space-8) 0 var(--space-12); padding-inline-start:var(--space-24); max-width:var(--measure-prose);
    font-size:var(--font-size-small); color:var(--color-ink); }
  .owner-only li + li { margin-top:var(--space-4); }
  .act-fold { margin-top:var(--space-8); }
  .act-fold > .sform { margin-top:var(--space-8); }
  .as-chans { display:grid; grid-template-columns:repeat(2, max-content); gap:0 var(--space-16); }
  .fr-need { font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink); }
  /* A setting not made yet (the rate, samples, terms): a panel as wide as the
     card under it, apart from it, its last line never one word alone. */
  .empty.notset { max-width:100%; margin-bottom:var(--space-16); text-wrap:pretty; }

  /* ── calendar.ts — the owner's correction (2026-10-04): the month and the list on ONE screen, the grid for the glance,
     the list for what is owed; every date a face and a sentence; the chrome folded away.
     Where a date came from is its EDGE (solid: a conversation; dashed: the owner); colour is left for state. */
  /* Phase 9 (V1-199) — the month's name, then how to move from it, in words; one compact line where it fits. */
  .cal-period { display:flex; align-items:center; justify-content:space-between; gap:0 var(--space-12); flex-wrap:wrap; margin:var(--space-8) 0 0; }
  .cal-period .cal-span { margin:0; font-weight:600; color:var(--color-ink); font-size:var(--font-size-base); }
  .cal-move { display:flex; align-items:center; gap:0 var(--space-12); flex-wrap:wrap; }
  .cal-today { display:inline-flex; align-items:center; min-height:44px; padding:0 var(--space-12); font-weight:600; font-size:var(--font-size-small); }
  .cal-chosen { margin:0; color:var(--color-ink-secondary); }
  .cal-chosen a { display:inline-flex; align-items:center; min-height:44px; margin-inline-start:var(--space-8); color:var(--color-ink);font-weight:600; }
  /* The page's one fold: choosing one kind or one customer, adding a date, what the marks mean. Closed until reached for. */
  .cal-tools { margin:var(--space-4) 0 0; }
  .cal-tools > summary { color:var(--color-ink-secondary); }
  .cal-tools-in { display:grid; gap:var(--space-16); margin:var(--space-4) 0 var(--space-8); padding:var(--space-16); max-width:var(--measure-prose);
    background:var(--color-surface); border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); }
  .cal-sub { margin:0 0 var(--space-4); font-weight:600; font-size:var(--font-size-small); color:var(--color-ink); }
  .cal-key { border-top:1px solid var(--color-border); padding-top:var(--space-12); }
  .cal-lede { margin:0; }
  /* Phase 9 (V1-200) — the legend draws each mark it explains; an edge is a small square-cornered swatch, not a pill. */
  .cal-legend { display:flex; align-items:center; gap:var(--space-4) var(--space-16); flex-wrap:wrap; color:var(--color-ink-secondary); margin:var(--space-8) 0 0; }
  .cal-li { display:inline-flex; align-items:center; gap:var(--space-4); }
  .cal-sw { display:inline-block; inline-size:var(--space-16); block-size:var(--space-12); border:1px solid var(--color-control-line); border-inline-start-width:3px; border-radius:2px; }
  .cal-sw.dashed { border-style:dashed; }
  .cal-times { display:flex; gap:var(--space-12); flex-wrap:wrap; }
  .cal-rm { margin:var(--space-4) 0 0; }
  .cal-rm .btn { min-height:44px; padding:0; font-size:var(--font-size-small); color:var(--color-ink); }
  /* TODAY is marked in the light magenta (a soft accent, the warmth pass), in a word as well, and only ever as text. */
  .cal-now { font-size:var(--font-size-caption); font-weight:700; color:var(--color-brand); margin-inline-start:var(--space-4); }
  .cal-day .cal-now, .cal-span .cal-now { font-size:inherit; margin:0; }
  /* THE SCREEN: the grid, then the list — on a phone and in a narrow window one under the other, the grid on top; from
     1200px side by side, the grid the wider. The grid then fits its column: names wrap between words beside their face.
     Narrower than 1200px a column of the grid is too narrow for a whole surname beside its face (measured), so they stand. */
  .cal-screen { display:grid; gap:var(--space-24); margin:var(--space-12) 0 0; }
  .cal-grid, .cal-list { min-width:0; }
  .cal-list { max-width:var(--measure-prose); }
  @media (min-width: 1200px) {
    .cal-screen { grid-template-columns:minmax(0, 3fr) minmax(0, 2fr); align-items:start; }
    .cal-grid .mo td { height:5.5em; }
  }
  /* Wider than a phone, a name runs on beside its face and wraps under it at the cell's whole width. */
  @media (min-width: 721px) {
    .cal-grid .mo-e { display:block; }
    .cal-grid .mo-e > .face-link, .cal-grid .mo-e > .face, .cal-grid .mo-e > .kind-icon { vertical-align:middle; margin-inline-end:var(--space-4); }
  }
  /* The list's parts: what is owed, the month's other dates; a chosen day under the way back to the month. */
  .cal-part + .cal-part { margin-top:var(--space-32); }
  .cal-lh { display:flex; align-items:center; flex-wrap:wrap; gap:0 var(--space-8); margin:0 0 var(--space-12); font-size:var(--font-size-base); font-weight:600; }
  .cal-lhead .back { margin:0 0 var(--space-8); }
  p.cal-none { margin:0; }
  /* A day of the month's other dates: the day's heading, then its dates in a rounded card. */
  .cal-dayblock { margin:var(--space-16) 0 0; }
  .cal-day { display:flex; align-items:baseline; flex-wrap:wrap; gap:0 var(--space-8); margin:0 0 var(--space-8); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); }
  .cal-lh.cal-day { font-size:var(--font-size-base); }
  /* Phase 7 — the day as ONE list in time order; the warmth run — the hour, the face (its kind's icon on its corner), the sentence. */
  .dl { list-style:none; margin:var(--space-12) 0 0; padding:0; max-width:var(--measure-prose);
    background:var(--color-surface); border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); }
  .cal-dayblock .dl { margin:0; }
  .dl-row { display:flex; align-items:flex-start; gap:var(--space-12); padding:var(--space-12); border-top:1px solid var(--color-border); }
  .dl-row:first-child { border-top:0; }
  .dl-hour { flex:none; inline-size:4em; padding-top:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary);
    font-variant-numeric:tabular-nums; overflow-wrap:break-word; }
  /* In the owed list the hour stands under its day: "Oct 2", or "Today" in magenta. */
  .dl-on { display:block; font-weight:600; color:var(--color-ink); }
  .dl-on .cal-now { margin:0; font-size:inherit; }
  .dl-who { position:relative; flex:none; display:inline-grid; place-items:center; inline-size:32px; block-size:32px; }
  .dl-who .kind-icon { position:absolute; inset-block-end:-4px; inset-inline-end:-6px; inline-size:18px; block-size:18px; padding:2px;
    background:var(--color-surface); border-radius:var(--radius-chip); color:var(--color-ink); pointer-events:none; }
  /* A date that is nobody's — a closure, the owner's own — has its kind's icon in the face's place. */
  .dl-who.dl-only { border-radius:var(--radius-chip); background:var(--color-sand); }
  /* The icons run — the badge's kind is bold (14 px drawn, a 1.3 px line); in the face's place it is regular at 22. */
  .dl-who.dl-only .kind-icon { position:static; inline-size:22px; block-size:22px; padding:0; background:transparent; }
  .dl-go { flex:1; min-width:0; display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); min-height:32px; color:inherit; text-decoration:none; }
  .dl-body { display:flex; flex-direction:column; gap:var(--space-4); min-width:0; }
  /* A name is never cut: it wraps, a Latin name inside Arabic too (isolated by its bdi). */
  .dl-say { color:var(--color-ink); overflow-wrap:break-word; text-wrap:pretty; }
  .dl-say bdi { font-weight:600; }
  /* Phase 9 (w4-customers-16) — Chinese breaks only where its sentence has a space (around a Latin name), never inside 报价;
     a line too long for the column still breaks rather than leave it. */
  html[lang="zh"] .dl-say { word-break:keep-all; overflow-wrap:anywhere; }
  .dl-row.dashed .dl-go { border-inline-start:2px dashed var(--color-ink-secondary); padding-inline-start:var(--space-8); }
  .dl-row.solid .dl-go { border-inline-start:2px solid var(--color-ink-secondary); padding-inline-start:var(--space-8); }
  /* Done is greyed, never hidden: the words in Stone, the face without its colour. */
  .dl-row.done, .dl-row.done .dl-say { color:var(--color-ink-secondary); }
  .dl-row.done .dl-say bdi { font-weight:400; }
  .dl-row.done .face, .mo-e.done .face { filter:grayscale(1); opacity:0.55; }
  /* The list's days behind today, folded below; open by themselves when something in them is still owed. */
  .cal-earlier { margin:var(--space-24) 0 0; }
  .cal-earlier > summary { font-weight:600; color:var(--color-ink-secondary); }
  .cal-owed { display:inline-flex; align-items:center; gap:var(--space-4); font-weight:400; font-size:var(--font-size-caption); }
  /* An empty period: one warm panel, its one door — never a grey box under rows of scaffolding. */
  .empty.cal-empty { display:grid; justify-items:start; gap:var(--space-8); margin:var(--space-16) 0 0; padding:var(--space-24);
    border:0; border-radius:var(--radius-card); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .cal-empty-i { display:grid; place-items:center; inline-size:56px; block-size:56px; border-radius:var(--radius-chip);
    background:var(--color-sand); color:var(--color-ink); }
  /* The Solar run — 28 px beside the 20 px title, the nav's line. */
  .cal-empty-ic { inline-size:28px; block-size:28px; }
  .cal-empty-t { margin:0; font-size:var(--font-size-title); font-weight:600; color:var(--color-ink); text-wrap:balance; }
  .cal-empty .muted { margin:0; font-size:var(--font-size-small); }
  .cal-empty .cal-add { margin:0; }
  .cal-empty .cal-add > summary { font-weight:600; }
  /* Phase 7 — the month on a phone SAYS it is wider than the screen: a shade at each edge that has more beyond it (it goes when
     that edge is reached), and a thin bar. The warmth run — its frame rounded. Positioned, so a screen reader's words scroll with it. */
  .wk-scroll { position:relative; overflow-x:auto; margin:var(--space-12) 0; scrollbar-width:thin; scrollbar-color:var(--color-ink-secondary) transparent;
    border:0; border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1);
    overscroll-behavior-x:contain; background-color:var(--color-surface);
    background-image:linear-gradient(to right, var(--color-surface) var(--space-12), transparent), linear-gradient(to left, var(--color-surface) var(--space-12), transparent),
      linear-gradient(to right, var(--color-ink-secondary), transparent), linear-gradient(to left, var(--color-ink-secondary), transparent);
    background-position:left center, right center, left center, right center;
    background-size:var(--space-32) auto, var(--space-32) auto, var(--space-8) auto, var(--space-8) auto;
    background-repeat:no-repeat; background-attachment:local, local, scroll, scroll; }
  /* On the screen the grid's frame and the list's panel start level with each other. */
  .cal-grid .wk-scroll, .cal-list > .empty.cal-empty { margin:0; }
  /* Columns wide enough for a whole surname beside its face (a name wraps between words, never inside one). The seven
     share the width evenly, and a column whose longest word is wider than its share takes what that word needs (the
     others give it up); a month that cannot fit at all scrolls in its frame. A word is never split to fit. */
  .mo { width:100%; border-collapse:separate; border-spacing:0; table-layout:auto; background:transparent; }
  .mo th, .mo td { border:0; border-inline-end:1px solid var(--color-border); border-block-end:1px solid var(--color-border); vertical-align:top; padding:var(--space-4); }
  @media (min-width: 721px) { .mo th, .mo td { padding:var(--space-8); } }
  .mo tr > :last-child { border-inline-end:0; }
  .mo tbody tr:last-child td { border-block-end:0; }
  .mo thead th { width:calc(100% / 7); font-size:var(--font-size-caption); font-weight:400; color:var(--color-ink-secondary); text-align:start; padding:var(--space-8); }
  /* Every week the same height: a crowded day says "+N more" rather than stretching its row. */
  .mo td { height:7.5em; }
  .mo td.other { background:var(--color-paper); }
  .mo-d { display:inline-flex; min-width:1.75em; min-height:1.75em; align-items:center; justify-content:center;
    font-size:var(--font-size-caption); font-variant-numeric:tabular-nums; color:var(--color-ink); text-decoration:none; }
  .mo td.today .mo-d { color:var(--color-brand); font-weight:700; }
  /* Every day CHOOSES itself: its number's door covers the whole cell, under the faces (each opens its card) and "+N more".
     The chosen day wears a neutral ring, graphite like the primary action: magenta keeps its three jobs. */
  .mo td { position:relative; }
  .mo-d::after { content:""; position:absolute; inset:0; border-radius:var(--radius-control); }
  .mo td:hover .mo-d::after { box-shadow:inset 0 0 0 1px var(--color-border); }
  .mo td.sel .mo-d::after { box-shadow:inset 0 0 0 2px var(--color-ink); }
  .mo-d:focus-visible { outline:none; box-shadow:none !important; }
  .mo-d:focus-visible::after { box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .mo td.sel .mo-d { font-weight:700; }
  .mo-e .face-link, .mo-more { position:relative; z-index:1; }
  .mo-e > .face { pointer-events:none; }
  .mo-e { display:flex; align-items:center; gap:var(--space-4); margin-top:var(--space-4); font-size:var(--font-size-caption); line-height:1.3; color:var(--color-ink); }
  .mo-e .face-link { align-items:center; gap:var(--space-4); }
  .mo-n { min-width:0; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2; overflow:hidden; text-overflow:ellipsis; overflow-wrap:normal; word-break:normal; hyphens:none; text-wrap:balance; }
  .mo-e .kind-icon { flex:none; inline-size:24px; block-size:24px; padding:3px; border-radius:var(--radius-chip); background:var(--color-sand); color:var(--color-ink); }
  .mo-e.done { color:var(--color-ink-secondary); }
  .mo-more { display:inline-flex; align-items:center; min-height:24px; margin-top:var(--space-4); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink); }
  /* Phase 9 (w4-customers-17) — "+4 more" inside the cell's own inset, where its day's number and names start, never against the border. */
  .mo-more { padding-inline:var(--space-4); }
  .mo-e .dot { flex:none; }
  /* Phase 9 (V2 calendar-month) — on a phone the whole week fits: seven columns, each date its face (the card's door, its
     name for a screen reader) and its signal; the names fold away. The month showed Fri–Sun, the rest off the edge. */
  @media (max-width: 720px) {
    .mo th, .mo td { padding:var(--space-4) 2px; }
    .mo thead th { padding:var(--space-4) 2px; text-align:center; overflow-wrap:anywhere; }
    .mo td { height:auto; min-height:6em; }
    .mo-e { justify-content:center; flex-wrap:wrap; gap:0; }
    .mo-e .mo-n { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
    .mo-d { display:flex; margin-inline:auto; }
    .mo td.today .cal-now { display:block; margin:0; text-align:center; overflow-wrap:anywhere; hyphens:auto; }
    .mo-more { display:flex; justify-content:center; padding-inline:2px; text-align:center; }
  }

  /* ── orders.ts — an order (phase 9 of the warmth run): whose order it is, their face beside the heading; an article
     number in the proforma held whole. */
  .ord-head { display:flex; align-items:center; gap:var(--space-12); margin:0 0 var(--space-12); }
  .ord-head h1.page { margin:0; min-width:0; overflow-wrap:break-word; }
  pre.doc .doc-code { white-space:nowrap; }

  /* ── analytics.ts — Results (phase 9 of the warmth run): the period's first day under its tabs; what the orders come to,
     the Sales section's headline line. */
  .an-since { margin:var(--space-8) 0 0; }
  .an-total { display:flex; align-items:baseline; flex-wrap:wrap; gap:0 var(--space-8); margin:0 0 var(--space-8); max-width:var(--measure-prose); }
  .an-total .v { font-size:var(--font-size-title); font-weight:700; color:var(--color-ink); font-variant-numeric:tabular-nums; }
  .an-total .l { font-size:var(--font-size-small); color:var(--color-ink-secondary); }

  /* ── inbox.ts — Buyers (one list since A) and the conversation page; moved in at the V1 close-out. */
  /* The search: the field takes the room, its button and the way back beside it. */
  .search { display:flex; align-items:center; gap:var(--space-8); margin:0 0 var(--space-16); max-width:var(--measure-prose); }
  .search input { flex:1; min-width:0; appearance:none; }
  .search .clear { display:inline-flex; align-items:center; min-height:44px; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  /* Phase 9 (V1-171) — the button stands as tall as the field it sends, so their edges meet. */
  .search .btn { align-self:stretch; }
  /* Phase 9 (V1-181, inbox-calendar-missed-06) — the way back from a search is a link in what was found, never beside the field. */
  .found .clear { display:inline-flex; align-items:center; min-height:44px; color:var(--color-ink);font-weight:600; }
  /* Phase 9 (V1-182) — the searched words, marked by weight and a line: no colour of their own. */
  mark.hit { background:transparent; color:inherit; font-weight:700; }
  /* Grouped by who is speaking. Phase 1 (2026-10-02): the list takes the
     whole column, one ruled sheet of rows, so a laptop shows ten or more. */
  .lhead { display:flex; flex-direction:column; }
  .lhead .search { order:1; }
  .lhead .tabs { order:2; }
  @media (min-width: 1100px) {
    .lhead { flex-direction:row; flex-wrap:wrap; align-items:center; gap:var(--space-12) var(--space-24); margin-bottom:var(--space-16); }
    .lhead .dhead.listhead, .lhead .search, .lhead .tabs { margin:0; order:0; }
    .lhead .search { margin-inline-start:auto; flex:0 1 26rem; }
  }
  .bgroup { margin-bottom:var(--space-12); }
  .bgroup-h { font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); margin:0 0 var(--space-4); }
  .crows { list-style:none; margin:0; padding:0; background:var(--color-surface); border:0;
    border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); overflow:hidden; }
  .crows > li + li { border-top:1px solid var(--color-border); }
  /* The row: two lines in every script (56 to 72 px). The grid follows the
     page's direction, so in Arabic the mark is on the right and the time on the left. */
  a.crow { display:grid; grid-template-columns:1.25em minmax(0, 1fr) fit-content(40%); column-gap:var(--space-8); row-gap:0;
    align-items:baseline; min-height:56px; padding:6px var(--space-12); color:var(--color-ink);
    border-inline-start:3px solid transparent; }
  a.crow:hover, a.crow:focus-visible { background:var(--color-paper); }
  a.crow.on { background:var(--color-paper); border-inline-start-color:var(--color-brand); }
  .cr-mark { grid-row:1; grid-column:1; justify-self:center; font-size:var(--font-size-caption); line-height:1; }
  .is-needs .cr-mark { color:var(--color-needs); }
  .is-yours .cr-mark { color:var(--color-ink); }
  .is-hers .cr-mark { color:var(--color-assistant); }
  .cr-l1 { grid-row:1; grid-column:2; display:flex; align-items:baseline; gap:var(--space-8); min-width:0; font-size:var(--font-size-small); }
  .cr-name { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:match-parent; }
  .crow.is-new .cr-name { font-weight:700; }
  .cr-detail { flex:1 1 0; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
    font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .cr-when { grid-row:1; grid-column:3; justify-self:end; white-space:nowrap; font-size:var(--font-size-caption);
    color:var(--color-ink-secondary); font-variant-numeric:tabular-nums; }
  .cr-l2 { grid-row:2; grid-column:2; display:flex; align-items:baseline; gap:var(--space-4); min-width:0;
    font-size:var(--font-size-small); color:var(--color-ink-secondary); white-space:nowrap; }
  .cr-text { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; text-align:match-parent; }
  /* Phase 9 (inbox-calendar-new-04) — a Latin preview on a right-to-left page sits under the name, and is still cut at its own end. */
  [dir="rtl"] .cr-text:dir(ltr) { text-align:end; }
  /* A customer still waiting for an answer: full ink, as the transcript writes whose words lead. */
  .crow.unanswered .cr-text { color:var(--color-ink); }
  .cr-why { grid-row:2; grid-column:3; justify-self:end; min-width:0; max-width:100%; overflow:hidden; text-overflow:ellipsis;
    white-space:nowrap; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .is-needs .cr-why { color:var(--color-needs); font-weight:600; }
  /* Phase 9 (inbox-calendar-new-02) — on a phone the product stays on line one, cut at its end; its figures go. */
  @media (max-width: 720px) {
    .cr-fig { display:none; }
  }
  /* Phase 9 (inbox-calendar-new-03) — what the row marks mean, under the rows. */
  .cr-key { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-16); margin:var(--space-8) 0 var(--space-12); }
  .ck-i { display:inline-flex; align-items:baseline; gap:var(--space-4); }
  /* THE WARMTH RUN, phase 4 — the Inbox. One customer, one row, 64 px: the face
     (40 px, it opens their card), the name and the mark on a regular, what they
     spent as the headline number; under them why they need you (the waiting
     signal), the last message, the last contact. The row follows the page's
     direction: in Arabic the face is on the right, the time on the left. */
  .irows { list-style:none; margin:0; padding:0; background:var(--color-surface); border:0;
    border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); overflow:hidden; }
  .irows > li + li { border-top:1px solid var(--color-border); }
  .irow { display:flex; align-items:stretch; min-height:64px; color:var(--color-ink); }
  .irow:hover, .irow:focus-within, .irow.on { background:var(--color-paper); }
  @media (prefers-reduced-motion: no-preference) { .si-row { transition:background-color var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease); } }
  .irow > .ir-face { flex:none; display:inline-flex; align-items:center; padding-inline:var(--space-4) 10px; }
  .ir-main { flex:1 1 auto; min-width:0; display:grid; grid-template-columns:minmax(0, 1fr) auto; column-gap:var(--space-8);
    align-content:center; align-items:baseline; padding-block:5px; padding-inline-end:var(--space-12); color:inherit; }
  .ir-main:focus-visible { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
  .ir-l1 { grid-row:1; grid-column:1; display:flex; align-items:baseline; gap:var(--space-8); min-width:0; font-size:var(--font-size-small); }
  .ir-name { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:match-parent; }
  /* A row that needs you: a dot at its start, always; its name bold until it is opened. */
  .irow.is-new .ir-name { font-weight:700; }
  .row-dot { display:block; inline-size:var(--space-8); block-size:var(--space-8); border-radius:var(--radius-chip); background:var(--color-coin); }
  .irow > .ir-slot { flex:none; display:inline-flex; align-items:center; justify-content:center; inline-size:var(--space-16); margin-inline-start:var(--space-4); }
  .ir-reg { flex:none; display:inline-flex; align-items:center; gap:var(--space-4); white-space:nowrap;
    font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .ir-reg .ni { inline-size:1.15em; block-size:1.15em; flex:none; color:var(--color-ink); }
  .ir-spent { grid-row:1; grid-column:2; justify-self:end; white-space:nowrap; font-size:var(--font-size-base); font-weight:600;
    line-height:1.35; font-variant-numeric:tabular-nums; }
  /* Phase 9 (w4-customers-04) — in "matters most", the price a customer was given, in Stone: offered, not spent. */
  .ir-spent.ir-quoted { font-weight:400; color:var(--color-ink-secondary); }
  .ir-l2 { grid-row:2; grid-column:1; display:flex; align-items:baseline; gap:var(--space-8); min-width:0; overflow:hidden;
    white-space:nowrap; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  /* Why they need you comes before the message, whole where it fits: the message takes what is left. */
  .ir-wait { flex:0 0 auto; max-width:100%; overflow:hidden; text-overflow:ellipsis; color:var(--color-needs); font-weight:600; }
  .ir-hold, .ir-by { flex:none; }
  .ir-text { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; text-align:match-parent; }
  [dir="rtl"] .ir-text:dir(ltr) { text-align:end; }
  [dir="ltr"] .ir-text:dir(rtl) { text-align:end; }
  .irow.unanswered .ir-text { color:var(--color-ink); }
  .ir-when { grid-row:2; grid-column:2; justify-self:end; white-space:nowrap; font-size:var(--font-size-caption);
    color:var(--color-ink-secondary); font-variant-numeric:tabular-nums; }
  /* On a phone the name keeps the room: the regular's mark is its shape (its word still said, and
     explained under the list), the channel goes, the narrowings are a size smaller. */
  @media (max-width: 720px) {
    .ir-reg-w { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
    .ir-chan { display:none; }
    /* Phase 9 of the warmth run (V2 inbox phone preview) — a row that says why they wait, or who holds it, gives the
       message a line of its own: after "○ Respuesta por revisar" it kept "Hello, …". Such a row is a line taller. */
    .ir-l2:has(.ir-wait, .ir-hold) { flex-wrap:wrap; row-gap:0; }
    .ir-l2:has(.ir-wait, .ir-hold) .ir-text { flex-basis:100%; }
    .tabs.filters .tab { padding:8px 12px; font-size:var(--font-size-caption); }
  }
  /* The two lenses: one segmented switch, the width of a phone, its own size on a wide screen;
     the narrowings that hold something beside it, and what the lens orders by under it. */
  .lensbar { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-16); margin:var(--space-8) 0 var(--space-4); }
  .lensbar .tabs { margin:0; }
  .tabs.lens { flex:1 1 100%; gap:var(--space-4); padding:3px; background:var(--color-sand);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); }
  .tabs.lens .tab { flex:1 1 0; justify-content:center; background:transparent; border-color:transparent; }
  .tabs.lens .tab.on { background:var(--color-surface); border-color:var(--color-border); box-shadow:none; color:var(--color-accent); }
  @media (min-width: 721px) { .tabs.lens { flex:none; } .tabs.lens .tab { flex:none; } }
  .tabs.filters { flex-wrap:wrap; align-items:center; }
  .tabs.filters .clear { display:inline-flex; align-items:center; min-height:44px; font-size:var(--font-size-small);
    color:var(--color-ink);font-weight:600; }
  .lens-says { margin:0 0 var(--space-12); }
  /* "Needs attention": relationships slipping, in a soft panel above the switch. A face, a name, one
     line that may wrap — nothing cut; five, then the rest folded. */
  .attn { margin:0 0 var(--space-16); padding:var(--space-8) var(--space-16); background:var(--color-surface);
    border:0; border-radius:var(--radius-card); box-shadow:var(--shadow-lift1); }
  .attn-h { font-size:var(--font-size-small); font-weight:600; margin:var(--space-4) 0; }
  .arows { list-style:none; margin:0; padding:0; }
  .arow { display:flex; align-items:stretch; min-height:52px; }
  .arow > .ar-face { flex:none; display:inline-flex; align-items:center; padding-inline-end:var(--space-12); }
  .ar-main { flex:1 1 auto; min-width:0; display:flex; flex-direction:column; justify-content:center; padding-block:4px; color:inherit; }
  /* The name sits at the line's start in the page's direction, whatever its own script: a Latin name on an Arabic page stays on the right. */
  .ar-name { align-self:flex-start; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:var(--font-size-small); font-weight:600; }
  .ar-line { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .attn-more > summary { font-size:var(--font-size-small); color:var(--color-ink); }
  .dhead .who { font-size:var(--font-size-small); }
  /* CC-20 — on the conversation, the buyer's and the product's page, the name
     in the header is the page's title (an h1), drawn the size it always was. */
  .dhead h1.who { margin:0; font-weight:400; }
  /* THE WARMTH RUN, phase 5 — the catch-up strip over the messages: the customer's face (it opens
     their card) beside their name and where they write; under both, the column's width for what
     they bought and spent, and where things stand. Right to left the face sits at the start. */
  .catchup { display:grid; grid-template-columns:auto minmax(0, 1fr); align-items:center; gap:var(--space-4) var(--space-12);
    margin:var(--space-4) 0 var(--space-16); }
  .catchup.bare { display:block; }
  .catchup > .face-link { grid-row:span 2; }
  .catchup h1.who { margin:0; font-size:var(--font-size-base); font-weight:400; align-self:end; }
  .cu-where { margin:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); align-self:start; }
  .cu-facts, .cu-state { grid-column:1 / -1; margin:0; font-size:var(--font-size-small); }
  .cu-facts { color:var(--color-ink-secondary); }
  /* The cleanup (2026-11-26) - what they bought and where things stand share ONE line under the name. */
  .cu-line { grid-column:1 / -1; display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-16); min-width:0; }
  /* The tester's pass (2026-11-26) - the channel's word opens that line, so the line starts at the name's own edge
     and wraps there. The second test - the dot between two parts stands in the gap BEFORE the later one, and the
     line clips what falls outside its own edge: a part that opens a new line has no dot, and no line ends on one. */
  .catchup:not(.bare) > .cu-line { grid-column:2; }
  .cu-line { overflow-x:clip; }
  .cu-line > p { position:relative; }
  .cu-line > p:not(:first-child)::before { content:"·"; position:absolute; inset-inline-start:calc(-1 * var(--space-12)); color:var(--color-ink-secondary); }
  .cu-state { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-8); }
  .cu-state > .pill { margin:0; }
  .cu-facts bdi { color:var(--color-ink); }
  .cu-regular { display:inline-block; padding:0 var(--space-8); border-radius:var(--radius-chip);
    background:var(--color-surface); border:1px solid var(--color-border); color:var(--color-ink);
    font-size:var(--font-size-caption); white-space:nowrap; }
  .cu-state .pill { margin-block-end:0; }
  .cu-story b { font-weight:600; }
  .as-hand { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8);
    margin:var(--space-8) 0 var(--space-12); font-size:var(--font-size-small); }
  /* The approval card (the design pass): who asked, what was understood, how
     it was read, the reply once in the only box drawn in graphite, and the
     acts in one row with the quiet one at the far end. On a wide screen it
     stays in view at the foot of the conversation while the messages above
     it scroll; on a narrow one it sits in the page's own order. */
  #approve, #approve .draft-dock { display:flex; flex-direction:column; gap:var(--space-8); }
  #approve .top { display:flex; justify-content:flex-start; align-items:baseline; gap:var(--space-4) var(--space-8);
    flex-wrap:wrap; font-size:var(--font-size-small); }
  #approve .top b { font-weight:600; }
  #approve .said { font-family:var(--font-voice); margin:0; white-space:pre-wrap; word-break:break-word; }
  /* Phase 9 (V1-240) — one sentence: "Understood as: a price question · …", its values running on after the label. */
  #approve .und { margin:0; font-size:var(--font-size-small); }
  #approve .k { color:var(--color-ink-secondary); }
  #approve .top > .k::before { content:"·"; margin-inline-end:var(--space-8); }
  #approve details { font-size:var(--font-size-small); border-top:1px solid var(--color-border); padding-top:var(--space-4); }
  #approve summary { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-8); cursor:pointer; min-height:44px; align-items:center; }
  /* Phase 9 (conversation-new-04) — what needs the owner follows the fold's own words, and starts its own line when it wraps: right-aligned under them, it read as cut off. */
  #approve summary .c { color:var(--color-ink-secondary); }
  /* The fix wave (w4-conversation-01) — what to check is ink, marked by a question: magenta and ○ mean "waiting for you". */
  #approve summary .c.check { color:var(--color-ink); font-weight:600; }
  #approve details .und { margin:var(--space-4) 0 0; }
  .reasons { list-style:none; margin:var(--space-8) 0 0; padding:var(--space-8) var(--space-12); display:grid; gap:var(--space-4);
    background:var(--color-sand); border-radius:var(--radius-control); }
  .reasons li { display:grid; grid-template-columns:1.2em minmax(6em, max-content) 1fr; gap:var(--space-8); align-items:baseline; }
  .reasons .mk.check { color:var(--color-ink); }
  /* Jury fix D5 — what the card cannot vouch for, each a sentence above the answers, its three ways beside it. */
  .fixes { margin:0; align-self:stretch; inline-size:100%; box-sizing:border-box; text-align:start; }
  .fixes > .k { margin:0 0 var(--space-4); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); }
  .fixes ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); }
  .fixes li > p { margin:0; display:flex; align-items:baseline; gap:var(--space-8); }
  .fixes .mk.check { color:var(--color-ink); font-weight:700; }
  .fixes .fix-acts { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-12); margin-block-start:var(--space-4); padding-inline-start:calc(1ch + var(--space-8)); }
  .fixes .fix-acts .btn { min-height:44px; }
  .fixes .fix-acts a { display:inline-flex; align-items:center; min-height:44px; }
  /* Phase 9 (V1-242) — a product's name stays whole where the line has room. */
  .reasons .pname { display:inline-block; }
  /* Phase 9 (conversation-missed-03) — on a phone the source goes under what it explains, not into a sliver of a column. */
  @media (max-width: 560px) {
    .reasons li { grid-template-columns:1.2em minmax(0, 1fr); row-gap:0; }
    .reasons li > :last-child { grid-column:2; color:var(--color-ink-secondary); }
  }
  .approve { display:flex; flex-direction:column; gap:var(--space-8); }
  .approve textarea { font-family:var(--font-voice); font-size:var(--font-size-base); color:var(--color-ink);
    background:var(--color-surface); border:1.5px solid var(--color-ink); border-radius:var(--radius-control); padding:10px 14px;
    width:100%; min-height:4.5em; max-height:50vh; resize:none; margin:0; field-sizing:content; }
  .approve .acts { align-items:center; margin:0; }
  /* Phase 9 (V1-237) — the quiet act on its own line under the two answers, the window at its far end. */
  .acts-more { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-8) var(--space-16); }
  /* Phase 9 (V1-259, V1-260, V1-277) — a figure and its word never wrap apart: "total" stays with "$7,250.00". */
  .fig { white-space:nowrap; }
  /* The window sits at the far end of the acts row, and under them where the row runs out of room. */
  .acts-more .src { margin:0; margin-inline-start:auto; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .stateline { margin:0; font-size:var(--font-size-small); }
  .stateline b { font-weight:600; }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  /* The panes (the design pass): the list, the conversation, the customer.
     Below 1100 px the conversation stands alone, as it always did; the list
     and the customer are drawn and left out, so nothing waits on a script. */
  .panes > .listpane, .panes > .panel, .panel-open, .panel-close { display:none; }
  .panes > .conv { min-width:0; }
  .lp-h { font-size:var(--font-size-small); font-weight:600; margin:0 var(--space-16) var(--space-8); }
  /* Phase 9 (V1-248) — the three tabs on one line in every language: "Mías", «ما يخصّني» dropped to a second row. */
  .listpane .tabs { padding:0 var(--space-16); flex-wrap:nowrap; gap:var(--space-4); overflow-x:auto; scrollbar-width:none; }
  .listpane .tab { flex:none; padding:8px 12px; }
  .tab-n { margin-inline-start:var(--space-4); font-variant-numeric:tabular-nums; color:var(--color-ink-secondary); }
  .listpane .crows { margin:var(--space-8) 0; background:none; border:0; border-radius:0; }
  .listpane a.crow { padding-inline:var(--space-12) var(--space-16); }
  .listpane a.crow:hover, .listpane a.crow:focus-visible, .listpane a.crow.on { background:var(--color-surface); }
  .listpane .crows > li.lp-group, .listpane .crows > li.lp-group + li { border-top:0; }
  /* Phase 4 — the Inbox's own row beside a conversation: the open customer marked by an ink edge. */
  .listpane .irows { margin:var(--space-8) 0; background:none; border:0; border-radius:0; }
  .listpane .irow { border-inline-start:3px solid transparent; }
  .listpane .irow:hover, .listpane .irow:focus-within, .listpane .irow.on { background:var(--color-surface); }
  .listpane .irow.on { border-inline-start-color:var(--color-brand); }
  .listpane .irows > li.lp-group, .listpane .irows > li.lp-group + li { border-top:0; }
  .listpane .tabs.lens { margin:0 var(--space-16) var(--space-8); padding:3px; }
  .listpane .tabs.filters { margin:0 0 var(--space-8); }
  /* Beside a conversation the group heading says why; the narrow column keeps the name and the message. */
  .listpane .cr-why { display:none; }
  .lp-group { padding:var(--space-12) var(--space-16) var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .lp-empty { padding:var(--space-8) var(--space-16); }
  .listpane .search, .listpane .deeper { margin:var(--space-16); }
  /* Phase 9 (V1-235) — the field takes the column's width, its button under it: beside it, the placeholder was cut. */
  .listpane .search { flex-wrap:wrap; }
  .listpane .search input { flex:1 1 100%; }
  .panel h2 { font-size:var(--font-size-title); margin:0; }
  .pn-head { padding-bottom:var(--space-12); margin-bottom:var(--space-16); border-bottom:1px solid var(--color-border); }
  /* The warmth pass — the panel's customer, face and name side by side; a long name wraps beside the face. */
  .pn-who { display:flex; align-items:center; gap:var(--space-12); min-width:0; }
  .pn-who h2 { min-width:0; overflow-wrap:anywhere; }
  .pn-facts { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .pn-block { margin-bottom:var(--space-16); }
  .pn-block h3 { font-size:var(--font-size-small); font-weight:600; margin:0 0 var(--space-4); }
  .pn-rows { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-4); font-size:var(--font-size-small); }
  .pn-rows li { display:flex; justify-content:space-between; align-items:baseline; gap:var(--space-8); }
  .pn-rows li > span:first-child { min-width:0; overflow-wrap:anywhere; }
  .pn-r { flex:none; color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  .pn-you { color:var(--color-ink); }
  .pn-none { color:var(--color-ink-secondary); }
  /* Phase 9 (conversation-missed-05) — a door in the panel: in ink, its chevron set off from its words. */
  .pn-door { display:inline-flex; align-items:center; gap:var(--space-4); color:var(--color-ink); font-size:var(--font-size-small); }
  /* Phase 9 (V1-257) — the open conversation, when the tab does not list it: first, under its own heading. */
  .listpane .lp-current { margin-top:0; }
  @media (min-width: 1100px) {
    main.wide { max-width:100%; padding:0; }
    .panes { display:grid; grid-template-columns:300px minmax(0, 1fr); align-items:start; min-height:100vh; }
    .panes > .listpane { display:block; position:sticky; top:0; height:100vh; overflow-y:auto; padding:var(--space-16) 0;
      background:var(--color-paper); border-inline-end:1px solid var(--color-border); }
    .panes > .conv { background:var(--color-surface); padding:var(--space-24); min-height:100vh; }
    /* The fix wave (w4-whole-13) — one door to "About this customer": here it opens the panel, in the file door's place. */
    .conv .panel-open { display:flex; }
    .conv .file-door { display:none; }
    /* Folded away until its door is used; then over the page, with a way to close it. */
    .panes > .panel:target { display:block; position:fixed; inset-block:0; inset-inline-end:0; width:320px; z-index:5;
      overflow-y:auto; padding:var(--space-16); background:var(--color-surface); box-shadow:var(--shadow-lift2); }
    .panes > .panel:target .panel-close { display:inline-flex; margin-bottom:var(--space-12); font-size:var(--font-size-small); }
    /* Phase 9 (V1-241) — opened, the panel takes a column of its own beside the conversation rather
       than lying over the customer's words and the reply box, with Send still pressable beside it. */
    .panes:has(> .panel:target) { grid-template-columns:300px minmax(0, 1fr) 300px; }
    .panes:has(> .panel:target) > .panel { position:sticky; top:0; height:100vh; width:auto; z-index:auto; box-shadow:none;
      border-inline-start:1px solid var(--color-border); }
    .panes:has(> .panel:target) .panel-open { display:none; }
  }
  @media (min-width: 1440px) {
    .panes { grid-template-columns:300px minmax(560px, 1fr) 300px; }
    .panes > .panel, .panes > .panel:target { display:block; position:sticky; top:0; height:100vh; width:auto; overflow-y:auto; z-index:auto;
      padding:var(--space-16); background:var(--color-paper); box-shadow:none; border-inline-start:1px solid var(--color-border); }
    .conv .panel-open, .panes > .panel:target .panel-close, .conv .file-door { display:none; }
  }
  /* The reply waiting for review. */
  .review-intro { margin:0 0 var(--space-12); }
  .draft .held-why { margin:0 0 var(--space-12); font-size:var(--font-size-small); color:var(--color-needs); }
  .draft .held-then { display:flex; flex-direction:column; gap:var(--space-4); margin:0 0 var(--space-12); font-size:var(--font-size-small); }
  .draft .held-then b { font-weight:600; }
  .revoke-note { margin:var(--space-8) 0 0; }
  .draft .editform { margin-top:var(--space-16); }
  /* Who holds it, and handing it on. The card a person holds is a column; its pill stays a pill. */
  .takeover.owner > .pill { align-self:flex-start; }
  .why, .lastact { flex-basis:100%; font-size:var(--font-size-caption); }
  .handto, .photosend { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-8); align-self:stretch;
    margin:0; font-size:var(--font-size-small); }
  /* The name, the list of people and the button on one line where they fit: a select at the full width pushed its own button under it. */
  .handto select, .photosend select, .as-hand select { width:auto; flex:1 1 12em; min-width:0; max-width:var(--measure-form); }
  /* M22 — a refusal is information, not an alarm: amber, like a disconnected
     channel. Something needs the owner, and nothing is broken. 0052 — a send
     nobody can account for is the same amber, with the words and two answers. */
  /* The design pass — no longer a washed box: the state line says it. */
  .card.refused, .card.unsure { background:var(--color-surface); }
  .card.refused .rf-h, .card.unsure .rf-h { margin:0 0 var(--space-8); }
  .rf-h { font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); margin:0 0 var(--space-12); }
  .rf { padding:var(--space-12) 0; border-top:1px solid var(--color-border); }
  .rf:first-of-type { border-top:0; padding-top:0; }
  .rf-w { font-size:var(--font-size-small); color:var(--color-ink); font-weight:600; }
  .rf-y { font-size:var(--font-size-caption); margin-top:var(--space-4); line-height:1.55; max-width:var(--measure-prose); }
  .rf-d { font-size:var(--font-size-small); color:var(--color-ink); margin-top:var(--space-8); }
  .rf-t { font-size:var(--font-size-caption); margin-top:var(--space-4); }
  .unsure-q { margin:var(--space-8) 0 0; padding:var(--space-8) var(--space-12);
    border-inline-start:2px solid var(--color-ink-secondary); background:var(--color-surface);
    font-size:var(--font-size-small); color:var(--color-ink); max-width:var(--measure-prose); white-space:pre-wrap; }
  .unsure-a { display:flex; gap:var(--space-8); margin-top:var(--space-12); flex-wrap:wrap; }
  /* M34 — a heard message says so. The label and the superseded reading are
     the product speaking about the speech, so they stay sans; the words keep
     the voice serif of the bubble. The bubble keeps a buyer's own line breaks;
     a voiced one holds several elements, so it opts out and the words opt in. */
  .bubble.voiced { white-space:normal; }
  .bubble.voiced .said { white-space:pre-wrap; }
  /* The advisor's answer: a sentence, or the facts as a short list, and advice under its own label; every
     answer the same block, the reading measure wide, however short. */
  .bubble.adv { white-space:normal; }
  .adv-line .msg.inbound { max-width:var(--measure-prose); inline-size:100%; }
  .bubble.adv p { margin:0; white-space:pre-wrap; }
  .bubble.adv > * + * { margin-top:var(--space-8); }
  .adv-facts { margin:0; padding-inline-start:1.2em; }
  .adv-facts li + li { margin-top:var(--space-4); }
  .adv-label { font-family:var(--font-family); font-size:var(--font-size-caption); font-weight:600; }
  /* The advisor's page (the redesign, 2026-10-08): a lit field, the orb in it, a greeting, and a bar at the
     foot. The field is a canvas behind everything the page holds; the one script draws it, and the orb. */
  .adv-page { position:relative; isolation:isolate; display:flex; flex-direction:column; min-block-size:calc(100svh - 2 * var(--space-32)); }
  .adv-page > :not(.adv-field):not(.adv-bar) { position:relative; z-index:1; }
  /* The field reaches past the page's own margin to the screen's: the light never stops at a column's edge. */
  .adv-field { position:absolute; inset-block-start:0; inset-inline-start:calc(-1 * var(--space-32)); inline-size:calc(100% + 2 * var(--space-32)); block-size:100%;
    z-index:0; pointer-events:none; }
  .adv-top { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:var(--space-16); min-block-size:var(--space-24); }
  .adv-link { font-size:var(--font-size-small); color:var(--color-ink-secondary); text-decoration:none; }
  .adv-link:hover, .adv-link:focus-visible { color:var(--color-ink); }
  .adv-hero { flex:1 1 auto; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:var(--space-32); padding-block:var(--space-24); }
  .adv-hello { margin:0; font-size:var(--font-size-display); font-weight:600; text-align:center; text-wrap:balance; }
  .adv-page[data-adv="rest"] .adv-line { display:none; }
  .adv-page[data-adv="chat"] .adv-hero { display:none; }
  .adv-line { flex:1 1 auto; padding-block-end:var(--space-24); }
  /* The bar: pinned at the foot, on clean paper; the orb's place beside it is empty, and takes no room, at rest. */
  .adv-bar { position:sticky; z-index:2; bottom:0; display:flex; align-items:center; gap:var(--space-24); margin-block-start:auto;
    padding-block:var(--space-16) var(--space-24); background:linear-gradient(to bottom, transparent, var(--color-paper) var(--space-16)); }
  .adv-page[data-gliding] .adv-bar { background:none; }
  .adv-box { flex:1 1 auto; min-width:0; display:flex; align-items:flex-end; gap:var(--space-8); padding:var(--space-8); padding-inline-start:var(--space-16);
    background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); }
  .adv-box textarea { flex:1 1 auto; min-width:0; border:0; background:transparent; resize:none; padding:var(--space-8) 0; margin:0;
    font-size:var(--font-size-base); field-sizing:content; min-block-size:1lh; max-block-size:8lh; box-shadow:none; }
  .adv-box textarea:focus, .adv-box textarea:focus-visible { outline:none; }
  .adv-box .btn.send { flex:none; border-radius:var(--radius-chip); }
  .adv-slot { position:relative; flex:none; inline-size:64px; block-size:64px; }
  .adv-page[data-adv="rest"] .adv-slot { inline-size:0; margin-inline-end:calc(-1 * var(--space-24)); }
  .adv-page[data-adv="rest"] .adv-slot canvas { visibility:hidden; }
  /* Each orb canvas is half as large again as its orb; the margin it draws in (the halo) takes no room. */
  .adv-slot canvas.orb { position:absolute; inset-inline-start:calc(-1 * var(--space-16)); inset-block-start:calc(-1 * var(--space-16)); inline-size:96px; block-size:96px; }
  .adv-pool { position:absolute; inset-inline-start:calc(-1 * var(--space-32)); inset-block-start:calc(-1 * var(--space-32)); inline-size:128px; block-size:128px; pointer-events:none; }
  .orb-rest-row { display:flex; justify-content:center; }
  canvas.orb-rest { inline-size:288px; block-size:288px; margin:calc(-1 * var(--space-48)); display:block; }
  @media (max-width: 720px) {
    canvas.orb-rest { inline-size:216px; block-size:216px; margin:calc(-1 * (var(--space-24) + var(--space-12))); }
    .adv-page { min-block-size:calc(100svh - 2 * var(--space-16) - 5.5rem); }
    .adv-field { inset-inline-start:calc(-1 * var(--space-16)); inline-size:calc(100% + 2 * var(--space-16)); }
    .adv-hello { font-size:var(--font-size-title); }
    .adv-bar { gap:var(--space-16); padding-block:var(--space-12) var(--space-16); padding-block-end:calc(var(--space-16) + env(safe-area-inset-bottom)); }
    .adv-page[data-adv="rest"] .adv-slot { margin-inline-end:calc(-1 * var(--space-16)); }
  }
  @media (scripting: none) { .orb-rest-row, .adv-field, .adv-slot { display:none; } }
  .orb-line { margin:0; font-size:var(--font-size-small); }
  /* D6 — the card that asks to keep history: quietly in the conversation, after the first answer. */
  .adv-consent { margin-block:var(--space-16); padding:var(--space-16); max-width:var(--measure-prose);
    background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); }
  .adv-consent h2 { margin:0 0 var(--space-8); font-size:var(--font-size-base); }
  .adv-consent p { margin:0 0 var(--space-8); }
  .heard-label { font-family:var(--font-family); font-size:var(--font-size-caption); margin-bottom:var(--space-8); }
  .unheard-line { font-family:var(--font-family); font-size:var(--font-size-small); }
  .orig { font-size:var(--font-size-caption); margin-top:var(--space-8);
    border-inline-start:2px solid var(--color-border); padding-inline-start:10px; }
  .fixheard { margin-top:var(--space-12); font-family:var(--font-family); }
  .fixheard summary { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .fixheard form { display:flex; flex-direction:column; gap:var(--space-8); margin-top:var(--space-8); }
  .voiceplay { display:block; margin:var(--space-8) 0; }
  .answernow { margin-top:var(--space-8); }
  /* What the assistant leaned on, and the deal: a provenance list and a sunk box. */
  .knewlist { list-style:none; margin:0; padding:0; max-width:var(--measure-prose); }
  .knewlist li { padding:var(--space-8) 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .knewlist li:last-child { border-bottom:0; }
  .ctx { display:flex; flex-direction:column; gap:var(--space-4); background:var(--color-sand);
    border:0; border-radius:var(--radius-card); padding:var(--space-12) var(--space-16);
    margin-bottom:var(--space-16); font-size:var(--font-size-small); }
  .proofrow { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-8);
    margin-top:var(--space-12); font-size:var(--font-size-small); }
  .prooflink { overflow-wrap:anywhere; color:var(--color-ink-secondary); }
  /* Phase 9 (V1-247) — the sentence before the button ends on more than a lone word: "…怎么来 / 的。". */
  .proofrow > .muted { text-wrap:pretty; }
  /* A quiet button on the sunk box would be the box's own colour: it lifts to the surface. */
  .ctx .btn:not(.send):not(.danger) { background:var(--color-surface); box-shadow:var(--shadow-lift1); }
  .ctx .btn:not(.send):not(.danger):hover { background:var(--color-border); }
  /* Three actions stay on one row: the destructive one belongs beside its alternatives. */
  @media (max-width:560px) { .acts .btn { padding-inline:12px; } }

  /* ── conversations.ts — the buyer's own page; moved in at the V1 close-out. */
  .pill.muted { background:var(--color-sand); color:var(--color-ink-secondary); }
  .need-card { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-12); font-size:var(--font-size-small); }
  .name-form { max-width:var(--measure-form); margin-bottom:var(--space-12); padding-bottom:var(--space-12); border-bottom:1px solid var(--color-border); }
  .name-form label { display:block; font-size:var(--font-size-caption); color:var(--color-ink-secondary); margin-bottom:var(--space-4); }
  .name-row { display:flex; gap:var(--space-8); align-items:center; }
  .name-row input { flex:1; min-width:0; }
  .name-form .hint { font-size:var(--font-size-caption); margin-top:var(--space-4); }
  /* A label and its value stay together at desktop: the prose measure, like every row. */
  /* Phase 9 (V1-280) — one layout for every label and its value on this page: the value beside its
     label in a column of its own. The first block pushed its values to the far edge, the second did not. */
  .prow, .cx { max-width:var(--measure-prose); border-bottom:1px solid var(--color-border); font-size:var(--font-size-small);
    display:grid; grid-template-columns:minmax(0, 11em) minmax(0, 1fr); gap:var(--space-4) var(--space-12);
    align-items:baseline; padding:var(--space-8) 0; }
  @media (max-width: 560px) { .prow, .cx { grid-template-columns:minmax(0, 8em) minmax(0, 1fr); } }
  .prow:last-child, .cx:last-child { border-bottom:0; }
  /* A reference with no break in it (an order number written outside Nomi's own) wraps inside its row; it never widens the page. */
  .cx { overflow-wrap:break-word; }
  .cx-l { color:var(--color-ink-secondary); }
  /* The history: a line down the reading edge, each kind told by its mark, not by a colour. */
  .tl { list-style:none; padding:0; margin:0; max-width:var(--measure-prose); }
  .tl li { display:flex; gap:var(--space-12); position:relative; padding:10px 0; padding-inline-start:16px;
    margin-inline-start:var(--space-8); border-inline-start:2px solid var(--color-border); }
  .tl li .ic { position:absolute; inset-inline-start:-11px; top:9px; background:var(--color-paper); border-radius:var(--radius-chip);
    display:inline-flex; justify-content:center; width:20px; font-size:var(--font-size-small); line-height:1; }
  .tl .tx { font-size:var(--font-size-small); }
  /* Phase 9 (V1-276) — what someone said, on its own line in its own direction. */
  .tl .said { display:block; }
  /* Phase 9 (conversation-new-08) — the customer's mark is a dot you can see; each line names its speaker in words. */
  .tl li.tl-buyer .ic, .tl li.tl-event .ic { font-size:var(--font-size-title); }

  /* ── sequences.ts — moved here whole in step four: page-specific names, defined once. */
  .sqs { list-style:none; margin:var(--space-12) 0; padding:0; }
  .sq { padding:var(--space-12) 0; border-bottom:1px solid var(--color-border); }
  .sq:last-child { border-bottom:0; }
  .sq.gone { opacity:.55; }
  .sq-h { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .sq-name { font-weight:600; }
  .sq-b { font-size:var(--font-size-small); margin-top:var(--space-4); }
  .sqform { display:grid; gap:var(--space-12); margin-top:var(--space-12); }
  .sts, .ens { list-style:none; margin:var(--space-12) 0 0; padding:0; }
  .st, .en { padding:var(--space-12) 0; border-bottom:1px solid var(--color-border); }
  .st:last-child, .en:last-child { border-bottom:0; }
  .st-h, .en-h { display:flex; align-items:baseline; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .st-n { font-weight:600; }
  .st-w { font-size:var(--font-size-small); }
  .st-s { font-weight:600; margin-top:var(--space-8); }
  .st-b { white-space:pre-wrap; margin-top:var(--space-4); }
  .en.gone { opacity:.7; }
  .en .id { color:var(--color-ink-secondary); margin-inline-start:var(--space-8); }
  .en-a { display:flex; gap:var(--space-12); align-items:center; flex-wrap:wrap; margin-top:var(--space-8); }
  .sqform { display:grid; gap:var(--space-12); margin-top:var(--space-12); }
  .sqform textarea { width:100%; }
  .pill.wait { background:var(--color-sand); color:var(--color-ink-secondary); }

  /* ── sandbox.ts — moved here whole in step four: page-specific names, defined once. */
  .pcount { font-size:var(--font-size-display); font-weight:600; color:var(--color-ink); font-variant-numeric:tabular-nums; margin:var(--space-4) 0 var(--space-12); }
  /* The fix wave (w4-conversation-24) — the chevron on the heading's first line, however the heading wraps. */
  .pchecks > summary { cursor:pointer; align-items:baseline; }
  .pchecks > summary h2 { display:inline; margin:0; flex:1 1 auto; min-width:0; }
  .pchecks > summary .pcount { font-size:inherit; margin:0; }
  .pcases { list-style:none; margin:0; padding:0; }
  .pcase { display:flex; gap:var(--space-8); padding:7px 0; border-bottom:1px solid var(--color-border); font-size:var(--font-size-small); }
  .pcase:last-child { border-bottom:0; }
  .pcase.ok .pmark { color:var(--color-ok); }
  .pcase.bad .pmark { color:var(--color-warn); }
  .ptitle { color:var(--color-ink-secondary); }
  .pproves { margin:var(--space-12) 0 0; max-width:var(--measure-prose); line-height:1.6; }
  .sbx-banner { background:var(--color-sand); color:var(--color-ink); border:1px solid var(--color-border); border-radius:var(--radius-card); padding:12px 16px; font-weight:600; font-size:var(--font-size-small); margin:var(--space-8) 0 var(--space-12); }
  .sbx-compose { display:flex; flex-direction:column; gap:var(--space-12); }
  .sbx-mode { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-8); }
  /* Phase 9 (conversation-missed-15) — the card's gap is its only space: a heading's and a paragraph's own margins left a 35 px band. */
  .sbx-mode > h2, .sbx-mode > p { margin:0; }
  /* Phase 9 (V1-291) — Start over sits with the conversation it erases, a button among buttons. */
  .sbx-log-h h2 { margin:0; }
  .modebar { display:flex; align-items:center; gap:var(--space-12); flex-wrap:wrap; font-size:var(--font-size-small); }
  .radio { display:inline-flex; align-items:center; gap:var(--space-4); cursor:pointer; }
  .radio.off { opacity:.5; cursor:not-allowed; }
  .scenariobar { display:flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; }
  select { max-width:100%; }
  .msgbar { display:flex; flex-direction:column; gap:var(--space-8); }
  /* The fix wave (w4-conversation-22) — the total's label, its field and the hint under it, one group. */
  .sbx-total { display:flex; flex-direction:column; gap:var(--space-4); }
  .sbx-total input { max-width:var(--measure-form); }
  .sbx-total p { margin:0; font-size:var(--font-size-caption); }
  .msgacts { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); flex-wrap:wrap; }
  textarea { width:100%; resize:none; }
  .sbx-trust { border-color:var(--color-border); }
  .sbx-trust.pass { border-color:var(--color-ok-line); }
  .sbx-trust.fail { border-color:var(--color-warn-line); }
  /* Phase 9 (V1-294) — the verdict in the heading is a word, not the general verdict box (padding, border, radius, centred). */
  .sbx-trust .verdict { font-weight:700; text-transform:none; letter-spacing:0; margin:0; padding:0; border:0; border-radius:0;
    background:none; text-align:start; }
  .sbx-trust.pass .verdict { color:var(--color-ok); }
  .sbx-trust.fail .verdict { color:var(--color-warn); }
  .chip.auto { background:var(--color-ok-wash); color:var(--color-ok); border-color:var(--color-ok-line); }
  .chip.draft { background:var(--color-needs-wash); color:var(--color-needs); border-color:var(--color-border); }
  .chip.warn { background:var(--color-warn-wash); color:var(--color-warn); }
  .chip.badge { background:var(--color-sand); color:var(--color-ink); font-weight:600; }
  .checks { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); }
  .chk { display:grid; grid-template-columns:auto 1fr; gap:var(--space-4) var(--space-8); align-items:start; }
  .chk .mk { font-weight:700; }
  .chk.ok .mk { color:var(--color-ok); }
  .chk.bad .mk { color:var(--color-warn); }
  .chk .lbl { font-size:var(--font-size-small); }
  .chk .dt { grid-column:2; font-size:var(--font-size-caption); word-break:break-word; }
  .sbx-try .chk.try { grid-template-columns:auto minmax(0, 1fr) auto; align-items:center; }
  .sbx-try .sbx-pack { font-size:var(--font-size-small); margin:var(--space-16) 0 var(--space-8); }
  .card.draft { border-color:var(--color-border); }
  /* .timeline/.msg/.bubble/.ts/.proposed are the shell's — the speech components live in one place so the two voices cannot fork per page. */
  .takeover.owner { flex-direction:column; align-items:stretch; }

`;

/**
 * V1 close-out (2026-09-28) — THE STYLESHEETS ARE FILES.
 *
 * Every page used to carry the whole stylesheet inside itself: an owner page
 * was about sixty kilobytes of markup of which half was the same rules, sent
 * again on every tap, on a phone. Each stylesheet is now served once, at an
 * address named by its content (`/assets/app.<hash>.css`), and kept by the
 * browser for good: a change to a rule is a new hash, so a new address, so
 * nobody is ever served yesterday's rules under today's page. No page carries
 * a stylesheet of its own; the count the one-stylesheet test keeps is zero.
 *
 * TWO SHEETS, the same split as before: the shell's (the base rules and
 * every page's section) and the door's (the base rules and the door's own —
 * the login, sign-up, code and error pages). The public document below keeps
 * its rules inside itself, on purpose; it says why.
 *
 * An address from an EARLIER build (a page drawn before a deploy, its sheet
 * not yet fetched) is answered with this build's rules, but not kept: only
 * the exact address is kept for good.
 */
export type Stylesheet = { readonly name: string; readonly href: string };

/**
 * CC-26 — and ONE SCRIPT, by the same mechanism: `/assets/live.<hash>.js`,
 * named by its content, kept for good at its exact address, never inline and
 * never per page (`liveScript.ts` says what it does). An asset is its name and
 * its kind; the kinds are the two a browser is sent.
 */
const ASSET_TYPES = { css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8' } as const;
const FONT_TYPE = 'font/woff2';
type AssetKind = keyof typeof ASSET_TYPES;

const ASSETS = new Map<string, { readonly body: string; readonly hash: string }>();

/** Register an asset under its name and kind; its address carries the hash of its text. */
function asset(name: string, kind: AssetKind, body: string): string {
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 16);
  ASSETS.set(`${name}.${kind}`, { body, hash });
  return `/assets/${name}.${hash}.${kind}`;
}

/** Register a stylesheet under its name; its address carries the hash of its rules. */
function sheet(name: string, css: string): Stylesheet {
  return { name, href: asset(name, 'css', css) };
}

/** The asset of this kind an address names, and whether it is this build's own address. */
function lookup(file: string, kind: AssetKind): { readonly body: string; readonly current: boolean } | null {
  const m = /^([a-z]+)\.([0-9a-f]{16})\.([a-z]+)$/.exec(file);
  const a = m && m[3] === kind ? ASSETS.get(`${m[1]!}.${kind}`) : undefined;
  return m && a ? { body: a.body, current: a.hash === m[2] } : null;
}

/**
 * The rules a stylesheet address names: `current` when it is this build's own
 * address, which may then be kept for good. The tests read the sheets through
 * this, the way the browser does (`tests/parity/linked-css.ts`).
 */
export function stylesheetAt(file: string): { readonly css: string; readonly current: boolean } | null {
  const a = lookup(file, 'css');
  return a ? { css: a.body, current: a.current } : null;
}

/**
 * What an address under `/assets/` names, for the route that serves it: a
 * stylesheet or the script, with its type. An address from an earlier build
 * gets this build's text, not kept; anything else is nothing.
 */
export function assetAt(file: string): { readonly body: string | Buffer; readonly type: string; readonly current: boolean } | null {
  const css = stylesheetAt(file);
  if (css) return { body: css.css, type: ASSET_TYPES.css, current: css.current };
  const js = lookup(file, 'js');
  if (js) return { body: js.body, type: ASSET_TYPES.js, current: js.current };
  // A font: named by its content when it was vendored, so its address is
  // always its own and it may always be kept (`type.ts`).
  const font = fontAt(file);
  return font ? { body: font, type: FONT_TYPE, current: true } : null;
}

/**
 * The page is painted whole (2026-11-27). The browser keeps the page being left on the screen until the next one can
 * be drawn; without this, a slow device drew the next one in pieces as it read it — the bars first, the page body a
 * few frames later (the tester's finding once the cross-page transition, which had held the paint, was removed). The
 * head asks the browser to wait for the mark at the document's end; a browser that does not know the request paints
 * as it always did, and the wait ends by itself when the document has been read.
 */
const WHOLE_PAGE = '<link rel="expect" href="#page-end" blocking="render">';
const PAGE_END = '<i id="page-end" hidden></i>';

/**
 * Rule 156 (the owner, 2026-12-09: moving between pages "should be smoother … it has some delays") — THE NEXT PAGE IS
 * READY BEFORE THE CLICK. Resting the pointer on the way to another page (the rail, an area's sidebar, the phone's
 * More, the profile pop-up, the Settings menu) asks the browser to prepare that page out of sight, so the click shows
 * it at once. Only those ways are prepared: they open lists and settings, which a look changes nothing in. A
 * conversation (opening it marks it read and tells the team who is in it), a card that opens over the page, a
 * download and Log out are never prepared. A browser that does not know these rules loads on the click, as before.
 * This is not the page-to-page animation the owner had removed on 2026-11-27 (page-transitions): nothing is drawn
 * between the two pages and no click is held.
 */
const READY_WAYS = '.side a.navlink, .sect a, .nav-more-menu a, .me-pop a.mp-row, .area-chooser a, .settings-area a';
// Every "/" is written "\/" (the same JSON): no address in the rules reads as a link the page draws, and no "</" can end the script.
export const SPECULATION = `<script type="speculationrules">${JSON.stringify({
  prerender: [{
    source: 'document',
    where: { and: [
      { href_matches: '/app/*' },
      { selector_matches: READY_WAYS },
      { not: { selector_matches: '[data-card], [download], [target]' } },
      { not: { href_matches: '/app/inbox/*' } },
      { not: { href_matches: '/app/conversations/*' } },
      { not: { href_matches: '/*.csv' } },
      { not: { href_matches: '/*/callback' } },
    ] },
    eagerness: 'moderate',
  }],
}).replace(/\//g, '\\/')}</script>`;

const linkTo = (s: Stylesheet): string => `<link rel="stylesheet" href="${s.href}">`;

/** The public document's base rules: the same tokens, a reading page on paper. */
const PUBLIC_STYLE = `
${cssVariables(PUBLIC_TOKENS)}
  * { box-sizing:border-box; }
  body { margin:0; background:var(--color-paper); color:var(--color-ink);
         font: var(--font-size-base)/var(--line-height) var(--font-family); letter-spacing:var(--tracking-body);
         font-optical-sizing:auto; -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility;
         -webkit-text-size-adjust:100%; }
  main { max-width:var(--measure-prose); margin:0 auto; padding:var(--space-48) var(--space-16); }
  h1 { font-size:var(--font-size-hero); line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); margin:0 0 var(--space-24); font-weight:700; }
  h2 { font-size:var(--font-size-title); line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); font-weight:600; margin:var(--space-32) 0 var(--space-8); }
  @media (max-width: 560px) { h1 { font-size:var(--font-size-display); } }
  p, li { margin:0 0 var(--space-12); color:var(--color-ink-secondary); }
  p, li { text-wrap:pretty; }
  h1, h2 { text-wrap:balance; }
  ul, ol { margin:0 0 var(--space-12); padding-inline-start:var(--space-24); }
  a { color:var(--color-ink); text-decoration-color:var(--color-brand); text-underline-offset:0.2em; }
  a:focus-visible, button:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  ::selection { background:var(--color-brand); color:var(--color-surface); }
  main { overflow-wrap:anywhere; }
  .updated { margin-top:var(--space-48); }
  button { font:inherit; padding:var(--space-12) var(--space-24); border:0;
           border-radius:var(--radius-control); background:var(--color-ink);
           color:var(--color-surface); cursor:pointer; min-height:44px; }
`;

/**
 * V1 step four — the ONE public document: the legal pages, the unsubscribe
 * page, the proof page and the site stand outside the owner's shell (no nav,
 * no session). Same tokens, one stylesheet, a page's own rules passed in — so
 * a second hand-rolled palette cannot drift.
 *
 * V1 close-out — THE ONE PAGE FAMILY THAT KEEPS ITS RULES INSIDE ITSELF, on
 * purpose. A stranger opens these from an e-mail, a Page or a forwarded link,
 * often after a mail scanner or a platform's crawler has fetched the address
 * and nothing else; each must arrive complete, with nothing more to fetch
 * before it can be read — no script, no stylesheet (legal-pages.test.ts and
 * m40-unsubscribe.test.ts hold it). A cached file saves an owner who opens
 * sixty pages a day; it saves nothing for someone who opens one page once.
 *
 * THE TYPE PASS (2026-10-04) — and in the product's own type. These pages
 * named Noto first and loaded none of it, so the first page a stranger saw was
 * set in whatever the device had (SF Pro on a Mac, Roboto, Segoe UI), and one
 * click on "Sign in" changed the font (TYPE-ICONS-TRUTH §1.2). The rules for
 * exactly the faces this page's characters need are written into the page
 * (`facesFor`). The files they name are an ENHANCEMENT, not a dependency: the
 * page is complete and readable at once in the device's font (every stack
 * ends there, and `font-display:swap` never hides the words), and the Noto
 * files replace it as they arrive. A crawler that fetches the address alone
 * still has the whole page.
 */
export function publicDocument(input: {
  readonly locale: Locale; readonly title: string; readonly body: string;
  readonly noindex?: boolean; readonly extraCss?: string; readonly mainClass?: string;
  /** Phase 5 — the site: a search-result line, and the mark in the tab. */
  readonly description?: string; readonly icon?: boolean;
}): string {
  return documentWith(PUBLIC_STYLE, (input.extraCss ?? '').includes('--font-voice'), '', input);
}

/** The one writer of a self-contained public page: its rules inside it, its faces named, nothing linked. */
const documentWith = (style: string, voice: boolean, bodyAttrs: string, input: {
  readonly locale: Locale; readonly title: string; readonly body: string;
  readonly noindex?: boolean; readonly extraCss?: string; readonly mainClass?: string;
  readonly description?: string; readonly icon?: boolean;
}): string => `<!doctype html>
<html lang="${esc(input.locale)}" dir="${esc(dirOf(input.locale))}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${input.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<title>${esc(input.title)}</title>
${input.description ? `<meta name="description" content="${esc(input.description)}">\n` : ''}${input.icon ? `<link rel="icon" href="${faviconDataUri()}">\n` : ''}<style>${style}${input.extraCss ?? ''}
${facesFor(`${input.title}${input.body}${input.extraCss ?? ''}`, voice, input.locale)}
</style>
</head><body${bodyAttrs}><main${input.mainClass ? ` class="${esc(input.mainClass)}"` : ''}>${input.body}</main></body></html>`;

/**
 * UI correction Block 8 (audit F42) — THE PUBLIC FRAME: the same promise as `publicDocument` (everything inside the
 * page, nothing to fetch: no script, no stylesheet link), drawn from the signed-in app's palette (DESIGN_TOKENS, Block
 * 1) instead of the 84cb4580 values the site keeps. Every public page but the site uses it: the legal pages, the closed
 * workspace, the unsubscribe pages, the link-not-working pages, the price page, the proforma, the payment return and
 * the web chat. As on the door and the signed-in pages: a link's line, the focus ring and a selection are INK; the
 * accent is the seal's alone; ONE sans, as on the signed-in pages (Block 1 retired the serif there), with one
 * exception: a legal document's title keeps the serif the owner approved for it (type.test.ts) — it marks the page as a
 * document to read rather than a page to act on, and only that one line; every word of the policy itself is sans.
 */
const FRAME_STYLE = `
${cssVariables(DESIGN_TOKENS)}
  * { box-sizing:border-box; }
  body { margin:0; background:var(--color-paper); color:var(--color-ink);
         font: var(--font-size-base)/var(--line-height) var(--font-family); letter-spacing:var(--tracking-body);
         font-optical-sizing:auto; -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility;
         -webkit-text-size-adjust:100%; }
  body.pub { --color-brand:var(--color-ink); caret-color:var(--color-ink); }
  body.pub .mark { --color-brand:var(--color-cue); }
  main { max-width:var(--measure-prose); margin:0 auto; padding:var(--space-24) var(--space-16) var(--space-48); }
  h1 { font-size:var(--font-size-hero); line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); margin:0 0 var(--space-16); font-weight:700; }
  h2 { font-size:var(--font-size-title); line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); font-weight:600; margin:var(--space-32) 0 var(--space-8); }
  @media (max-width: 560px) { h1 { font-size:var(--font-size-display); } }
  p, li { margin:0 0 var(--space-12); color:var(--color-ink-secondary); }
  p, li { text-wrap:pretty; }
  h1, h2 { text-wrap:balance; }
  ul, ol { margin:0 0 var(--space-12); padding-inline-start:var(--space-24); }
  a { color:var(--color-ink); text-decoration-color:var(--color-ink-secondary); text-underline-offset:0.2em; }
  a:hover { text-decoration-color:var(--color-ink); }
  :focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  ::selection { background:var(--color-ink); color:var(--color-surface); }
  main { overflow-wrap:break-word; }
  .solo a { display:inline-flex; align-items:center; min-height:44px; min-width:44px; }
  .updated { margin-top:var(--space-48); }
  input, select, button, textarea { font-family:inherit; }
  button { font:inherit; font-weight:600; padding:var(--space-12) var(--space-24); border:0;
           border-radius:var(--radius-control); background:var(--color-ink);
           color:var(--color-surface); cursor:pointer; min-height:44px; }
`;

export function publicFrame(input: {
  readonly locale: Locale; readonly title: string; readonly body: string;
  readonly noindex?: boolean; readonly extraCss?: string; readonly mainClass?: string;
}): string {
  return documentWith(FRAME_STYLE, (input.extraCss ?? '').includes('--font-voice'), ' class="pub"', input);
}

/**
 * Phase 9 (V1-058, V1-066, V1-073, V1-086) — a public page opens the way the site
 * does: the mark and the name, which lead to the site, and the language switch
 * (`path`, where it returns; none on a page whose address is a one-time link).
 * All of it arrives in the page — the mark is drawn inline, nothing is fetched.
 */
export const publicTop = (locale: Locale, home: string, path: string | null): string =>
  `<header class="pub-top"><a class="pub-brand" href="${esc(home)}">${markSmall(32, null)}<span>Nomi</span></a>`
  + `${path ? langMenu(locale, path) : ''}</header>`;
/** Block 8 (F42) — the top line: the mark and the name at the start, the language menu at the end, a hairline under. */
export const PUBLIC_TOP_CSS = `${LANGSW_CSS}${LANGMENU_CSS}
  .pub-top { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8) var(--space-16);
    padding-block-end:var(--space-12); border-block-end:1px solid var(--color-border); margin:0 0 var(--space-32); }
  .pub-brand { display:inline-flex; align-items:center; gap:var(--space-8); min-height:44px; font-weight:700;
    font-size:var(--font-size-base); color:var(--color-ink); text-decoration:none; }
  .pub-brand .mark { flex:none; }
`;
/** The alignment audit (K2, 2026-12-09) — a short public page (a link that does not work, unsubscribe) is drawn like
 * the sign-in door: the top line and one card under it, the door's width, so every small page outside the app is one shape. */
export const PUB_SHEET_CSS = `
  main.pub-sheet { max-width:var(--measure-form); margin:0 auto var(--space-48); padding:0 var(--space-16); box-sizing:content-box; }
  main.pub-sheet .pub-top { padding-block:var(--space-16) var(--space-12); margin:0 0 var(--space-32); }
  main.pub-sheet .sheet { padding:var(--space-8) 0 0; }
  main.pub-sheet .sheet > h1 { font-size:var(--font-size-display); margin-bottom:var(--space-12); }
  main.pub-sheet .sheet > :last-child { margin-bottom:0; }
  @media (min-width: 40rem) {
    main.pub-sheet .sheet { padding:var(--space-32); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); }
    main.pub-sheet .sheet, main.pub-sheet .pub-top { margin-inline:calc(-1 * var(--space-32)); }
  }
`;

/** The shell's sheet: the base rules and every page's section. */
const APP_SHEET = sheet('app', STYLE + STYLE_PAGES);
/** The Split Today preview's sheet: linked by the one page drawn with `split`, after the app's own. */
const SPLIT_SHEET = sheet('split', SPLIT_CSS + INBOX_LIST_CSS + CONVERSATION_CSS + CUSTOMERS_CSS + CUSTOMER_TOOLS_CSS + PRODUCT_IMPORT_CSS + PRODUCTS_CSS + WA_CATALOGUE_CSS + BOOKS_AREA_CSS + BOOKS_INVOICE_CSS + BOOKS_SPENDING_CSS + ASSISTANT_AREA_CSS + SETTINGS_AREA_CSS + MONTH_REPORT_CSS + SETUP_MINUTES_CSS + FOLLOW_UP_CSS + FILTER_BAR_CSS + LISTS_CSS + EDIT_FOLD_CSS + STATE_CSS + SECTIONS_CSS + CONTROLS_CSS + CONVERSATION_LOOK_CSS + POLISH_CSS + CONVERSATION_DESK_CSS + COMPOSER_CSS + SWITCHBOARD_CSS + PATTERNS_CSS + ALIGN_CSS + WIDTH_CSS + LIFT_CSS + TODAY_FACE_CSS + EMOJI_CSS + INSTALL_CSS + GLASS_CSS + PHONE_CSS + FIT_CSS);

/**
 * The type (the design pass, 2026-09-29): the faces a page's language needs,
 * linked by the shell and the door after their own sheet. The public
 * documents do not link it — they arrive complete — and their stacks name the
 * device's own fonts after Noto.
 */
const TYPE_SHEETS = { base: sheet('type', TYPE_CSS), zh: sheet('typezh', TYPE_ZH_CSS) } as const;
/**
 * The type pass (2026-10-04) — the sheet is chosen by the page's own characters (`typeSetFor`), so it is linked
 * last: the page is written with this mark where the link goes, and the mark replaced once every word is in.
 */
const TYPE_SLOT = '<!--type-->';
const withType = (locale: Locale, html: string): string => html.replace(TYPE_SLOT, linkTo(TYPE_SHEETS[typeSetFor(locale, html)]));

/**
 * CC-26 — the one script, linked by the shell on every owner page and by
 * nothing else: not the door, not a public document (those arrive complete,
 * with nothing to run). Deferred, so it runs once the page is read, and a page
 * that declares no watch gives it nothing to do but keep a half-typed reply.
 */
const LIVE_JS = asset('live', 'js', LIVE_SCRIPT);

/**
 * THE ADVISOR'S ORB (2026-10-07) — the drawing core of `thinking-orbs` 0.3.2 (MIT, Jakub Antalik), vendored
 * byte for byte in assets/vendor/thinking-orbs/0.3.2/ (its README: where it came from, its digests, and why
 * the package itself is not a dependency — its React wrapper, and React, never reach the app). Plain canvas
 * geometry; it imports nothing. Served like the script, at an address named by its content, and linked by NO
 * page: the one script imports it on the advisor's page only (advisor.ts names it on the form), once that page
 * has loaded. tests/parity/advisor-orb.test.ts.
 */
const ORB_DIR = new URL('../../../assets/vendor/thinking-orbs/0.3.2/', import.meta.url);
/** Every copy carries the library's notice (its MIT licence asks it): the licence, then the core, unchanged. */
const ORB_JS = asset('orb', 'js', `/*! thinking-orbs 0.3.2 — its drawing core, unchanged below this note.\n${
  readFileSync(new URL('LICENSE', ORB_DIR), 'utf8')}*/\n${readFileSync(new URL('index-B8WsUNf5.js', ORB_DIR), 'utf8')}`);
/**
 * THE PICTURE OF AN ANSWER (2026-11-26) — the file that joins a picture's boxes with ribbons and moves them
 * (askPictureScript.ts). Served like the orb, at an address named by its content, and linked by NO page: the one
 * script asks for it on a page that drew a picture (askPicture.ts names it there). tests/parity/ask-picture.test.ts.
 */
export const ASK_PICTURE_JS = asset('picture', 'js', ASK_PICTURE_SCRIPT);
/**
 * THE TYPING BOX'S TOOLS (0247) — the file that makes the reply box's and Copilot's tools work (composerScript.ts).
 * Served like the picture's, at an address named by its content, and linked by NO page: the one script asks for it
 * where a page names it (composer.ts). tests/parity/composer-tools.test.ts.
 */
export const COMPOSER_JS = asset('composer', 'js', COMPOSER_SCRIPT);
/** Rule 191 — the phone's tab bar: the highlight that slides to the tab pressed (tabsScript.ts). */
export const TABS_JS = asset('tabs', 'js', TABS_SCRIPT);
/**
 * THE PUBLIC SITE'S SCRIPT (2026-12-04) — the site's micro motions and its screens of Nomi (`src/api/site/siteScript.ts`).
 * Linked by the site's pages alone, deferred; every page is complete without it.
 */
export const SITE_JS = asset('site', 'js', SITE_SCRIPT);
const scriptTo = (href: string): string => `<script src="${href}" defer></script>`;

/**
 * A7 — WHICH of the four is lit, for a page that is not one of the four.
 *
 * THE MAP WAS ALREADY WRITTEN DOWN. `CONTEXTUAL_ROUTES_BY_HUB` above says which
 * hub every contextual route is reached from, two tests read it, and the
 * integration walk asserts the link is really there. `shell()` never looked at
 * it: it compared `active` against the four nav ids, and pages pass eleven
 * different values — `products`, `settings`, `knowledge`, `channels`,
 * `sandbox`, `onboarding`, `conversations`, `contacts` among them. Seven of
 * the eleven matched nothing, so on roughly twenty pages the sidebar showed no
 * "you are here" at all.
 *
 * The PATH decides, because the path is the thing the map is keyed on and the
 * thing a page cannot get wrong. `active` stays as the fallback for the four
 * hubs themselves, and for anything the map has not been told about yet —
 * which is better than lighting nothing.
 *
 * Longest match wins: `/app` is a prefix of every route, so a plain
 * `startsWith` would light Today on all of them.
 *
 * AND THE MAP CHAINS. `/app/sequences` is reached from `/app/contacts`, which
 * is reached from `/app/inbox` — only that last one is in the nav. So the
 * lookup FOLLOWS the chain rather than stopping at the first hop, which would
 * light nothing twice over.
 */
export function hubFor(path: string, active: string): string {
  path = settingsHref(path);
  const url = (path.split(/[?#]/)[0] ?? path).replace(/\/+$/, '') || '/app';
  // Transitional addresses stay in the destination that will own their content.
  const belongs: readonly [string, readonly string[]][] = [
    // Rule 158: the sent replies to check are reached from Today, which counts them.
    ['home', ['/app/calendar', '/app/assistant/review']],
    // The navigation block (2026-11-25): each area owns what its sidebar lists, wherever its address happens to be.
    ['reports', ['/app/results', '/app/analytics', '/app/assistant/permissions/month']],
    ['team', ['/app/team']],
    ['inbox', ['/app/channels/instagram/comments', '/app/inbox/replies', '/app/replies']],
    ['customers', ['/app/customers', '/app/conversations', '/app/orders', '/app/contacts', '/app/prospects', '/app/sequences', '/app/labels', '/app/surveys']],
    ['products', ['/app/products', '/app/business/prices']],
    // Jury fix E8: payment links are getting paid, Books' own (Products keeps a door).
    ['books', ['/app/payments/stripe']],
    ['ask', ['/app/assistant/ask', '/app/advisor']],
    // Jury fix E5–E7: the rail's three utilities.
    ['search', ['/app/search']], ['alerts', ['/app/alerts']], ['help', ['/app/help']],
    // The settings overhaul (rule 104): every setting is in the Settings area, the assistant's and the books' too.
    // What stays lit under Assistant at an address under /app/assistant/permissions is what is not a setting: Going
    // live (a checklist), and the older addresses of Review and Activity.
    // The jury fixes (Q8, 2026-12-01): the assistant's own settings are in its area again, wherever their address is.
    // Rule 158 (2026-12-10): ...and since then they are in the Settings window, with the rest of the assistant's setup.
    ['settings', ['/app/assistant', '/app/knowledge', '/app/sandbox', '/app/assistant/permissions', '/app/assistant/selling',
      '/app/settings/business/terms', '/app/settings/business/samples',
      '/app/get-started', '/app/guide', '/app/onboarding', '/app/ready']],
    ['settings', ['/app/settings']],
    ['books', ['/app/books']],
  ];
  for (const [area, routes] of belongs) if (routes.some((r) => url === r || url.startsWith(`${r}/`))) return area;

  /**
   * Where a url belongs: the nav entry it IS or sits under, else the hub the
   * map says it is reached from. One pass over both, longest match wins —
   * `/app/inbox/<id>` must find Buyers and not Today, and `/app` is a prefix of
   * every address in the product.
   */
  const under = (u: string): { nav?: string; hub?: string } => {
    let best: { len: number; nav?: string; hub?: string } | null = null;
    const consider = (route: string, found: { nav?: string; hub?: string }, exactOnly = false) => {
      const hit = exactOnly ? u === route : (u === route || u.startsWith(`${route}/`));
      if (hit && (best === null || route.length > best.len)) best = { len: route.length, ...found };
    };
    // `/app` is Today AND the prefix of every address in the product, so it
    // matches only itself. Prefix-matching it would light Today on every page
    // the map has not been told about — which is louder than lighting nothing
    // and wrong in a way nobody would question. The other three own what sits
    // beneath them: `/app/inbox/<id>` really is Buyers.
    for (const n of NAV) consider(n.href, { nav: n.id }, n.href === '/app');
    for (const g of CONTEXTUAL_ROUTES_BY_HUB) for (const r of g.routes) consider(r, { hub: g.hub });
    // A — the buyer's pages sit under the address Customers had; they are Buyers'.
    consider(MERGED_INTO_BUYERS, { hub: '/app/inbox' });
    // Phase 9 (V1-191) — an order is one customer's, opened from their conversation: Customers' too.
    consider('/app/orders', { hub: '/app/inbox' });
    // THE WARMTH RUN — a customer's profile card is one of the customers'.
    consider('/app/customers', { hub: '/app/inbox' });
    return best ?? {};
  };

  let at: string | null = url;
  // The map is small and hand-written; the bound guards against somebody one
  // day writing a cycle into it, not an expected depth.
  for (let hop = 0; at !== null && hop < 8; hop++) {
    const found = under(at);
    if (found.nav !== undefined) return found.nav;
    at = found.hub ?? null;
  }
  return active;
}

/**
 * Phase 9 (V1-012, V1-110, V1-151) — the way back to the page a page is
 * reached from, for the pages that drew none: the settings pages reached from
 * My business, the assistant's or Setup, and setting up's own pages. Every
 * other page reached from a hub already starts with its "‹". The shell adds
 * it only where the page has none, so a page that draws its own keeps it.
 */
// The navigation block (2026-11-25): a page that is one of its area's own entries needs no "‹ back" — the section
// sidebar (and the chooser on a phone) is the way, so those entries left this list (`isSectionPage`). What is left is a
// page reached from one entry and listed nowhere itself.
export const BACK_TO: Readonly<Record<string, { readonly href: string; readonly label: MessageKey }>> = {
  '/app/settings/channels/technical': { href: '/app/settings/channels', label: 'settingsArea.channels' },
  // Rule 104: a person's Copilot history is reached from Copilot, not from the Settings menu.
  '/app/settings/personal/advisor-history': { href: '/app/assistant/ask', label: 'assistantArea.ask' },
  '/app/onboarding/practice': { href: '/app/assistant/practice', label: 'assistantArea.practice' },
  '/app/onboarding/activity': { href: '/app/results', label: 'nav.reports' },
};
/**
 * The text pass (2026-11-26) — a page that is one of its area's own entries carries no link above its title: the
 * sidebar (the chooser on a phone) already says where it is, and such a link read as a second, often wrong, title
 * ("My business" over a channel's page). Pages still draw theirs, for the places they are shown outside the shell;
 * the shell takes it off here. Only a link that stands before the page's title and leads to ANOTHER page goes: a
 * calendar's or a report's "previous month" leads to the page itself and stays.
 */
export const withoutLeadingBack = (path: string, body: string): string => {
  const at = body.search(/<a class="back"/);
  const title = body.search(/<h1\b/);
  if (at < 0 || at > (title < 0 ? 400 : title)) return body;
  const link = /^<a class="back" href="([^"]*)"[^>]*>[\s\S]*?<\/a>/.exec(body.slice(at));
  if (!link) return body;
  const own = (p: string): string => (settingsHref(p).split(/[?#]/)[0] ?? p).replace(/\/+$/, '');
  if (own(link[1] ?? '') === own(path)) return body;
  return body.slice(0, at) + body.slice(at + link[0].length);
};
const wayBack = (locale: Locale, path: string, body: string): string => {
  const to = BACK_TO[(settingsHref(path).split(/[?#]/)[0] ?? path).replace(/\/+$/, '')] ?? BACK_TO[path];
  return to && !body.includes('class="back"') ? back(to.href, t(locale, to.label)) : '';
};

/**
 * Phase 9 (V1-158–V1-162) — a mistyped /app address for an owner who is
 * signed in: the page inside the workspace (its rail, its name, its tab), what
 * is missing, and the door to Today. The door page (`errorPage`) is for
 * whoever is not signed in.
 */
export const notFoundInside = (locale: Locale): string =>
  // Phase 9 (w4-today-setup-30) — a calm line and its door, not the dashed box the run retired.
  // Jury fix E6 (DESIGN-40): the door names the area it opens, Today, and the page offers the workspace's search.
  `<section class="state" data-state="unavailable"><h1 class="page state-h">${esc(t(locale, 'error.notfound.title'))}</h1><p class="state-p">${esc(t(locale, 'error.notfound.body'))}</p><p class="state-next">${deeper('/app', t(locale, 'error.today'))}</p>`
  + `<form class="search-form" method="get" action="/app/search" role="search"><label for="nf-q">${esc(t(locale, 'error.search'))}</label><div class="search-row"><span class="search-field">${solarSvg('search-ic', 'magnifier', 20)}<input id="nf-q" name="q" type="search" maxlength="80" autocomplete="off" dir="auto" enterkeyhint="search" /></span><button class="btn" type="submit">${esc(t(locale, 'search.go'))}</button></div></form></section>`;

/**
 * D4 (the owner's decision, 2026-10-12) — FROZEN ON LAPSE, said on every page:
 * what frozen means, and the two ways on (start the subscription again; take a
 * copy). Nothing when the workspace is not frozen.
 */
export function frozenBanner(locale: Locale): string {
  if (!workspaceFrozen()) return '';
  // 4.1 (0240) — a trial that ended with no card is frozen the same way, said in its own true words.
  const at = workspaceFrozenWhy() === 'trial_over' ? 'frozen.trialOver' : 'frozen.banner';
  return `<div class="held-all" role="status" id="frozen">
    <p class="fwarn">${esc(t(locale, `${at}.title`))}</p>
    <p class="muted">${esc(t(locale, `${at}.body`))}</p>
    <div class="doors">${deeper('/app/settings/billing', t(locale, `${at}.billing`))}${deeper('/app/settings/data', t(locale, 'frozen.banner.data'))}</div>
  </div>`;
}

export function shell(input: {
  readonly title: string;
  readonly active: string;
  readonly locale: Locale;
  readonly path: string;
  /** Ignored since V1 step three: the assistant is named, never drawn. Kept so callers need not change. */
  readonly avatar?: string;
  readonly bodyHtml: string;
  /**
   * CC-26 — the page's live region (`liveRegion` in flash.ts): what it watches
   * and the line it shows when that changes. Placed at the foot of the column,
   * after everything the page draws. Absent, the page watches nothing.
   */
  readonly live?: string;
  /** The design pass — a page drawn as panes (a conversation) takes the whole width, not the reading column. */
  readonly wide?: boolean;
  /** The Split Today preview (`SPLIT_TODAY=on`), only ever on Today: its sheet, its rail, and who is signed in at the rail's foot. */
  readonly split?: { readonly me: string };
  /** Who is signed in, at the rail's foot — on every page (the owner, 2026-11-25), not only the Split ones. */
  readonly me?: string;
}): string {
  const { locale } = input;
  const here = hubFor(input.path, input.active);
  const role = viewerRole();
  const entry = (id: string, href: string, key: MessageKey, shape: RailIcon | null, extra = '', attrs = '') => {
    const label = t(locale, key);
    const on = id === here || (id === 'account' && role === 'accountant' && !isBooksPath(input.path));
    // Rule 178 — Team counts what waits from the team: mentions not seen and messages not read.
    const waiting = id === 'inbox' ? needsYouCount() : id === 'team' ? teamNewCount() : null;
    const badge = waiting ? `<span class="navcount" aria-hidden="true">${esc(railFigure(locale, waiting))}</span>` : '';
    const aria = waiting ? ` aria-label="${esc(label)}, ${esc(tn(locale, id === 'team' ? 'talk.new.aria' : 'nav.needsYou', waiting))}"` : '';
    return `<a href="${href}" class="navlink${extra}${on ? ' active' : ''}" data-nav="${id}"${attrs}${on ? ' aria-current="page"' : ''}${aria}>${shape ? railIcon(shape) : navGlyph(id)}<span class="nl-body"><span class="nl-text">${wordsHtml(locale, key)}</span>${badge}</span></a>`;
  };
  if (role === 'accountant') {
    const books = entry('books', '/app/books', 'nav.books', 'notebook-minimalistic');
    const account = entry('account', '/app/settings/personal/account', 'account.title', 'key');
    const logout = `<form method="post" action="/logout" class="navout"><button class="navlink" type="submit" data-nav="logout">${railIcon('logout')}<span class="nl-body"><span class="nl-text">${esc(t(locale, 'header.logout'))}</span></span></button></form>`;
    // The alignment audit (L2): the accountant's rail ends with the same face as the owner's and staff's, its menu holding
    // Log out; the button stays for the phone bar, where no face is drawn.
    const me = input.me ?? input.split?.me ?? '';
    return shellWith(input, `<div class="navgroup">${books}${account}</div><div class="navfoot${me ? ' has-me' : ''}">${me}${logout}</div>`);
  }
  const visible = NAV.filter((n) => (n.id !== 'books' || (role === 'owner' && booksShown())));
  const labelFor = (id: string): MessageKey => id === 'home' ? 'split.title' : id === 'ask' ? 'assistantArea.ask' : `nav.${id}` as MessageKey;
  // Jury fix E4 (Q2): on a phone the bar is Today, Inbox, Customers and Products (rule 158: Customers took the
  // Assistant's place); the rest is under More, which ends with the person's own entry (their account), since the face
  // at the rail's foot is not drawn on a phone.
  const behindMore = ['books', 'reports', 'team', 'search', 'alerts', 'help', 'ask', 'settings'];
  const foot = ['search', 'alerts', 'help', 'ask', 'settings'];
  // H5 (jury fix, approved pattern) — away from its own page, Copilot's character opens it as a side panel over the page
  // (the shell's sheet, as Help's "?" does), knowing the page it was opened from; without the script, the panel is a page.
  const from = pageFrom(input.path);
  const side = (n: typeof NAV[number]) => n.id === 'ask' && here !== 'ask'
    ? { href: `/app/assistant/ask/panel${from ? `?from=${esc(from)}` : ''}`, attrs: ' data-card' } : { href: n.href, attrs: '' };
  const draw = (n: typeof NAV[number]) => entry(n.id, side(n).href, labelFor(n.id), null, behindMore.includes(n.id) ? ' nav-desktop' : '', side(n).attrs);
  const moreLinks = visible.filter((n) => behindMore.includes(n.id));
  // Rule 191 — on a phone, where there is no profile pop-up, More holds the way to install Nomi (gone once installed).
  const install = `<a href="/app/install" class="mp-install"${(input.path.split(/[?#]/)[0] ?? '') === '/app/install' ? ' aria-current="page"' : ''}>${solarSvg('ni', 'download-minimalistic', 20)}${wordsHtml(locale, 'install.menu')}</a>`;
  const you = `<a href="/app/settings/personal/account" class="nav-you"${(input.path.split(/[?#]/)[0] ?? '') === '/app/settings/personal/account' ? ' aria-current="page"' : ''}>${railIcon('user')}${wordsHtml(locale, 'nav.you')}</a>`;
  const more = `<details class="nav-more"><summary class="navlink${behindMore.includes(here) ? ' active' : ''}" data-nav="more">${railIcon('list')}<span class="nl-text">${wordsHtml(locale, 'nav.more')}</span></summary><div class="nav-more-menu">${moreLinks.map((n) => `<a href="${n.href}"${n.id === here ? ' aria-current="page"' : ''}>${navGlyph(n.id)}${wordsHtml(locale, labelFor(n.id))}</a>`).join('')}${install}${you}</div></details>`;
  // The owner, 2026-12-09 (rule 156): Help is in the profile pop-up, beside Settings, not on the rail. Where no face is
  // drawn (a fragment, a phone's bar) it stays reachable: the phone's More menu still lists it.
  const me = input.me ?? input.split?.me ?? '';
  const onRail = (n: typeof NAV[number]) => foot.includes(n.id) && !(n.id === 'help' && me.includes('data-profile-menu'));
  return shellWith(input, `<div class="navgroup">${visible.filter((n) => !foot.includes(n.id)).map(draw).join('')}</div><div class="navfoot">${visible.filter(onRail).map(draw).join('')}${me}</div>${more}<span hidden data-ap-src="${TABS_JS}"></span>`);

}

/** The navigation block — the area a rail entry opens, when it has a section sidebar (sections.ts). */
const areaOfHub = (hub: string): AreaId | null => hub === 'account' ? 'settings' : hub in AREAS ? hub as AreaId : null;

/** A6 — is this address the books' mode? */
export const isBooksPath = (path: string): boolean => {
  const url = (path.split('?')[0] ?? path).replace(/\/+$/, '');
  return url === '/app/books' || url.startsWith('/app/books/');
};

/** The shell around a page, given its rail. (The body of `shell`, split out for A6's two modes.) */
function shellWith(input: Parameters<typeof shell>[0], nav: string): string {
  const { locale } = input;
  const name = assistantName(locale);
  const here = hubFor(input.path, input.active);
  // The navigation block (2026-11-25) — the second layer: the area's section sidebar beside the page (a chooser on a phone).
  const area = areaOfHub(here);
  const sidebar = area ? sectionSidebar(locale, area, input.path) : '';
  const chooser = area ? sectionChooser(locale, area, input.path, input.bodyHtml) : '';
  /**
   * CC-14 — whose workspace this is, in the owner's own words. It read
   * "Nomi · Lily's workspace" to everyone, and a new owner never saw the name
   * they had typed two minutes earlier. The business leads; the product is the
   * line under it. Outside a workspace (a fragment in a test, a failed
   * look-up) the block says what it always said.
   *
   * On a phone the brand is the small mark alone (option A: the nav row is the
   * whole chrome, 80–87 px at rest), so the name is not squeezed into that row:
   * it heads Today instead — the page every visit starts on — as one line that
   * scrolls away with the page and is not drawn where the sidebar shows it.
   */
  const business = businessName();
  const brandname = business
    ? `<span class="brandname"><bdi>${esc(business)}</bdi><small>Nomi</small></span>`
    : `<span class="brandname">Nomi<small>${esc(t(locale, 'app.tagline', { name }))}</small></span>`;
  // Phase 9 (V1-105) — on a phone every page says whose workspace it is, not Today alone.
  const heading = business ? `<p class="business-name"><bdi>${esc(business)}</bdi></p>` : '';
  // Phase 9 (V1-003) — the tab names the PAGE: its own heading when it has one
  // (an account page, a closure list, an order, a product), the area's name
  // only where the page has none. Every Setup page was "Setup · …".
  // The home run — a greeting is a page's first words, not its name: Home's tab says "Home".
  // UI Block 9 — a state block's heading is `class="page state-h"`: it names the tab too (a missing record, a
  // missing product, a mistyped address), as its plain `class="page"` heading did before. A heading that is a switch
  // (`data-switch`, Today's Today / Month, rule 166) names no tab: its words are choices, and the page's title stands.
  const ownHeading = /<h1 class="page(?: [^"]*)?"(?![^>]*\bdata-(?:greeting|switch)\b)[^>]*>([\s\S]*?)<\/h1>/.exec(input.bodyHtml)?.[1];
  /**
   * THE WARMTH RUN (2026-10-03), phase 8 — every page in a workspace asks the
   * rail's question (`railAnswer`, live.ts) from the number it was drawn with,
   * and this is where the answer surfaces: the one small card, in a polite
   * live region present and empty from the start. Outside a workspace (a
   * fragment, a page whose count could not be read) nothing asks.
   */
  const waiting = needsYouCount();
  const toasts = waiting === null ? ''
    : `<div class="toasts" role="status" aria-live="polite" data-rail="/app/live/rail?since=${waiting}.${needsYouSince()}"></div>`;
  const tabTitle = (ownHeading ? unescapeHtml(ownHeading.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim() : '') || input.title;
  // CC-20 — the first stop for a keyboard or a screen reader: past the five
  // nav entries, straight to the page. Out of sight until it has focus.
  return withType(locale, `<!doctype html>
<html lang="${locale}" dir="${dirOf(locale)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(tabTitle)} · ${esc(business ?? 'Nomi')}</title>
<link rel="icon" href="${faviconDataUri()}">
${INSTALL_LINKS}
${WHOLE_PAGE}
${linkTo(APP_SHEET)}
${TYPE_SLOT}\n${linkTo(SPLIT_SHEET)}
${scriptTo(LIVE_JS)}
${SPECULATION}</head>
<body class="owner-shell${input.split ? ' split' : ''}"><a class="skip" href="#main">${esc(t(locale, 'shell.skip'))}</a><div class="layout">
  <nav class="side">
    <div class="brand"><span class="mark-detail">${markDetail(40, null)}</span><span class="mark-small">${markSmall(32, null)}</span>${brandname}</div>
    ${nav}
  </nav>${sidebar}
  <div class="content">
    ${chooser}
    ${/* The owner, 2026-11-29: a page that draws its own "?" in its head (the conversation) gets no second one.
       The owner, 2026-12-09 (rule 156): the Settings window has no "?" at all; Help is in the profile pop-up. */ ''}${input.bodyHtml.includes('data-help-here') || here === 'settings' ? '' : helpDoor(locale, input.path)}
    <main id="main"${input.wide ? ' class="wide"' : ''}>${heading}${frozenBanner(locale)}${area && isSectionPage(area, input.path) ? '' : wayBack(locale, input.path, input.bodyHtml)}${placeLive(area && isSectionPage(area, input.path) ? withoutLeadingBack(input.path, input.bodyHtml) : input.bodyHtml, input.live ?? '')}</main>
  </div>
</div>${toasts}<template id="note-x"><button type="button" class="note-x" data-note-x title="${esc(t(locale, 'composer.notice.dismiss'))}" aria-label="${esc(t(locale, 'composer.notice.dismiss'))}"></button></template>${askDialog(locale)}${cardSheet(locale)}${PAGE_END}</body></html>`);
}


/**
 * Block 6.1 — the "?" on every owner page: a door to that page's help (helpPanel.ts), carrying the page's own
 * path, which the help page reads only through `pageFrom`. With the page's one script it opens in the sheet
 * (`data-card`, the profile card's way); without it, it is the help page. Not drawn on the help page itself.
 */
export const helpDoor = (locale: Locale, path: string, here = false): string => {
  const from = pageFrom(path);
  if (from === '/app/help' || from?.startsWith('/app/help/')) return '';
  // `pageFrom` admits plain path characters only, so the address needs no escaping beyond the attribute's.
  return `<a class="help-door"${here ? ' data-help-here' : ''} href="/app/help/page${from ? `?from=${esc(from)}` : ''}" data-card title="${esc(t(locale, 'help.door'))}" aria-label="${esc(t(locale, 'help.door'))}">${icon('question', 'hdi')}</a>`;
};

/**
 * PHASE 5 OF THE UI REBUILD (2026-10-02) — the product's own way of asking
 * first, in place of the browser's grey box. Every button that asks (CC-29's
 * idiom: its question in `data-confirm`) opens this, with the button's own
 * word on the button that goes ahead and Cancel focused. The page's script
 * fills it and opens it (liveScript.ts); with no script, or a browser without
 * dialogs, the button still asks the old way. Closed, it is not there.
 */
const askDialog = (locale: Locale): string =>
  `<dialog class="ask" aria-labelledby="ask-q" data-ask data-leave-q="${esc(t(locale, 'leave.q'))}" data-leave-go="${esc(t(locale, 'leave.go'))}" data-leave-stay="${esc(t(locale, 'leave.stay'))}"><p class="ask-q" id="ask-q" data-ask-q></p><div class="ask-acts">`
  // Its fill (or its red) is set when it opens, from the button that asked: closed, it is no page's primary act.
  + `<button type="button" class="btn" data-ask-yes>${esc(t(locale, 'common.goAhead'))}</button>`
  + `<button type="button" class="btn" data-ask-no autofocus>${esc(t(locale, 'common.cancel'))}</button></div></dialog>`;

/**
 * THE WARMTH RUN (2026-10-03), phase 3 — the sheet the profile card springs up
 * in. Empty and closed until a face is pressed; the page's script fetches the
 * card's own page and puts its card here (liveScript.ts). Closing is the
 * dialog's own: its button, Escape, or a press outside the card.
 */
const cardSheet = (locale: Locale): string =>
  `<dialog class="sheet" aria-labelledby="pc-name" data-sheet><form method="dialog" class="sheet-bar">`
  + `<button type="submit" class="sheet-x" aria-label="${esc(t(locale, 'pcard.close'))}">${icon('close', 'xi')}</button></form><div data-sheet-body></div></dialog>`;

/**
 * A1 — the two pages a stranger may see: the door, and how to get a key.
 *
 * They share one frame because they are one decision ("do I have a workspace
 * yet?") and each links to the other. Neither names a tenant, and neither says
 * whether an e-mail address has an account.
 */
const DOOR_STYLE = `
  /* Block 8 (F42) — the door's theme is the signed-in app's: a link's line, the focus ring, the chosen language and a
     selection in ink; the accent is the seal's alone. */
  body.door { --color-brand:var(--color-ink); caret-color:var(--color-ink); }
  body.door .mark { --color-brand:var(--color-cue); }
  body.door ::selection { background:var(--color-ink); color:var(--color-surface); }
  body.door summary:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
  .login { max-width: var(--measure-form); margin: 0 auto var(--space-48); padding: 0 var(--space-16); box-sizing:content-box; }
  /* Block 8 (F42) — one quiet top line: whose door (the mark, the name, what it is) and the language menu. */
  .login .door-top { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12);
    padding:var(--space-16) 0 var(--space-12); border-block-end:1px solid var(--color-border); margin-bottom:var(--space-32); }
  .login .card { padding:var(--space-8) 0 0; border:0; background:transparent; box-shadow:none; }
  @media (min-width: 40rem) {
    .login .card { padding:var(--space-32); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel);
      margin-inline:calc(-1 * var(--space-32)); width:auto; }
    .login .door-top { margin-inline:calc(-1 * var(--space-32)); }
  }
  .login .brand { display:grid; grid-template-columns:auto minmax(0, 1fr); column-gap:var(--space-8); align-items:center;
    font-weight:700; font-size:var(--font-size-base); margin:0; padding:0; min-width:0; }
  /* The mark spans the name and the line under it. */
  .login .brand .mark { grid-row:span 2; }
  .login .brand small { grid-column:2; margin-top:0; font-weight:400; line-height:1.3; }
  .login h1 { font-size:var(--font-size-display); font-weight:700; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); margin:0 0 var(--space-8); }
  .login h1 { text-wrap:balance; text-align:center; margin-bottom:var(--space-24); }
  .login .lead { color:var(--color-ink-secondary); font-size:var(--font-size-caption); margin:0 0 var(--space-16); }
  /* No word or character left alone on a line (V1-056): a short lead in even lines, the rest pretty. */
  .login .lead { text-wrap:balance; font-size:var(--font-size-base); }
  .login .hint, .login .err, .login .fld-err { text-wrap:pretty; }
  /* K4 (2026-12-09): a card's sentences fill the card; only a lead over a form stays balanced. */
  .login main.card > .lead:last-of-type:not(:has(+ form)) { text-wrap:pretty; }
  /* K5: on a phone the mark stands level with the name, not with the middle of the line under it; the link under the
     sign-in button stands on the card's middle, as the doors under the card do; a ticked box sits on its label's first line. */
  @media (max-width:600px) { .login .brand .mark { align-self:start; } }
  .login .forgot { display:flex; justify-content:center; }
  label.check.terms { align-items:flex-start; }
  label.check.terms input { margin-block-start:0.2em; }
  select:not([multiple]) { appearance:none; -webkit-appearance:none; padding-inline-end:calc(14px + 16px + var(--space-12));
    background-image:${iconImage('pick', 16, 1.5)}; background-repeat:no-repeat; background-size:16px 16px; background-position:right 14px center; }
  [dir="rtl"] select:not([multiple]) { background-position:left 14px center; }
  /* V1-031, V1-045, V1-049 — a field, a list and a button are drawn in the page's face,
     not the browser's own. */
  input, select, button, textarea { font-family:inherit; }
  /* V1-034, V1-050 — a link on the door looks like one. */
  .login .card a, .login .other a, .login .foot a { color:var(--color-ink); text-decoration:underline;
    text-decoration-color:var(--color-brand); text-underline-offset:0.2em; }
  /* w4-public-04 — a field, a list and a button are controls: a control's corner, as inside the app. */
  input { width:100%; padding:12px 14px; border-radius:var(--radius-control);
    border:1px solid var(--color-control-line); background:var(--color-surface);
    color:var(--color-ink); font-size:var(--font-size-base); margin:var(--space-8) 0 var(--space-16); }
  /* M49 — as wide as its word, like every other button in the product. */
  button { min-height:44px; padding:12px var(--space-24); border:0; border-radius:var(--radius-control);
    background:var(--color-ink); color:var(--color-surface); font-weight:600;
    font-size:var(--font-size-small); cursor:pointer; }
  button:hover { background:var(--color-ink); box-shadow:none; }
  select { width:100%; min-height:44px; padding:10px 14px; border-radius:var(--radius-control);
    border:1px solid var(--color-control-line); background:var(--color-surface);
    color:var(--color-ink); font-size:var(--font-size-base); margin:var(--space-8) 0 var(--space-16); }
  .login h2 { font-size:var(--font-size-small); color:var(--color-ink-secondary); margin:var(--space-24) 0 var(--space-8); font-weight:600; }
  .login form > h2:first-child { margin-top:0; }
  fieldset.checks { border:0; padding:0; margin:0 0 var(--space-16); }
  fieldset.checks legend { color:var(--color-ink-secondary); font-size:var(--font-size-caption); padding:0; margin-bottom:var(--space-8); }
  label.check { display:inline-flex; align-items:center; gap:var(--space-8); min-height:44px; margin-inline-end:var(--space-16); color:var(--color-ink); }
  label.check input { width:auto; margin:0; }
  /* V1-053 — the terms box keeps the form's own gap above the button. */
  label.check.terms { display:flex; margin-bottom:var(--space-16); }
  .err { color:var(--color-warn); font-size:var(--font-size-caption); margin-bottom:var(--space-8); }
  .err ul { margin:var(--space-4) 0 0; padding-inline-start:var(--space-24); }
  .err li { margin:0; }
  .fld-err { color:var(--color-warn); font-size:var(--font-size-caption); margin:calc(-1 * var(--space-8)) 0 var(--space-16); }
  /* public-missed-13 — the field refused is marked at its own edge (the terms box's
     refusal keeps the gap its margin leaves). */
  .err-field { border-color:var(--color-warn); }
  label.check .err-field { outline:2px solid var(--color-warn); outline-offset:2px; }
${markBefore('failed', ['.err', '.fld-err'])}
  .hint { color:var(--color-ink-secondary); font-size:var(--font-size-caption); margin:calc(-1 * var(--space-8)) 0 var(--space-16); }
  label { color:var(--color-ink); font-size:var(--font-size-base); display:block; }
  details { margin-top:var(--space-24); border-top:1px solid var(--color-border); padding-top:var(--space-16); }
  summary { cursor:pointer; color:var(--color-ink-secondary); font-size:var(--font-size-caption); min-height:44px; display:flex; align-items:center; }
  details form { margin-top:var(--space-8); }
  .login button[type=submit] { width:100%; }
  .login .hint,.login .err { background:transparent; border:0; padding-inline:0; }
  .login .other { text-align:center; margin:var(--space-16) 0 0; font-size:var(--font-size-caption); }
  .login .other.small { margin-top:var(--space-8); }
  /* V1-038, V1-039 — the door's foot is where to read more, not a slogan. */
  .login .foot { display:flex; justify-content:center; flex-wrap:wrap; gap:0 var(--space-16);
    margin-top:var(--space-24); font-size:var(--font-size-caption); }
  .login .foot a { display:inline-flex; align-items:center; min-height:44px; min-width:44px; color:var(--color-ink-secondary); }
  .forgot { margin:var(--space-8) 0 0; font-size:var(--font-size-caption); }
  /* A door link is a target a thumb can hit (44 px), as everywhere else. */
  .login .other a, .forgot a, .login .solo a, .login .err li a { display:inline-flex; align-items:center; min-height:44px;
    min-width:44px; }
${LANGMENU_CSS}`;

/**
 * Sign-up's country follow-ups, shown the moment the country is chosen, with no script (the door runs none, CC-26):
 * the live test, 2026-12-07, found Canada's time zone and currency appearing only after a failed first submit, which
 * cleared the password. Each country with several zones has its own zone box; the currency box shows for every
 * country whose money is not on the list. A browser without :has gets the server's boxes (`on`) and, as before, the
 * question after the first try.
 */
const FOLLOW_CSS = (() => {
  const codes = countryOptions('en').map((c) => c.code);
  const chosen = (c: string): string => `form:has(#su-country option[value="${c}"]:checked)`;
  return `
  .su-follow { display:none; }
  @supports not selector(:has(*)) { .su-follow.on { display:block; } }
  ${codes.filter((c) => zoneChoices(c).length > 1).map((c) => `${chosen(c)} .su-zone[data-c="${c}"]`).join(',\n  ')} { display:block; }
  form:has(#su-country option:checked:not([value=""])) #su-currency-box { display:block; }
  ${codes.filter((c) => !asksCurrency(c)).map((c) => `${chosen(c)} #su-currency-box`).join(',\n  ')} { display:none; }`;
})();

/** The door's sheet: the base rules and the door's own — never the pages' sections. */
const DOOR_SHEET = sheet('door', STYLE + DOOR_STYLE + FOLLOW_CSS + DOOR_LIFT_CSS);

/**
 * CC-20 — every door page has one heading, in its card: the task it asks
 * (Phase 9, V1-032 — the sign-in page's was the brand line).
 *
 * Phase 9 — the brand is the site's: its mark beside the name (public-missed-10).
 * The foot is three doors a stranger may want — the site, the privacy page and
 * the terms (V1-038, V1-039, V1-051). `site` is where the site is read: `/site`
 * on the app's own host, the default.
 *
 * The door runs no script (CC-26): it holds the password and the code fields,
 * and nothing on it needs one (public-new-11 was decided that way).
 */
/** `state`: UI Block 9 (F47), a door page that IS a state (the error page) names its kind on the card, as the app's
 * state block does; the door's own sheet draws it, since the page may reach someone with no session. */
type DoorOptions = { readonly site?: string; readonly state?: 'error' | 'unavailable' };

/**
 * w4-public-05, -06 — the space between a sentence and what follows it: none after a
 * full-width stop, question mark, exclamation mark or colon (。？！：), which carries its own.
 */
export const gapAfter = (sentence: string): string => (/[\u3002\uFF1F\uFF01\uFF1A]$/.test(sentence) ? '' : ' ');

const doorFrame = (locale: Locale, path: string, title: string, card: string, other: string, o: DoorOptions = {}): string => withType(locale, `<!doctype html>
<html lang="${locale}" dir="${dirOf(locale)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Nomi</title>
<link rel="icon" href="${faviconDataUri()}">
${INSTALL_LINKS}
${linkTo(DOOR_SHEET)}
${TYPE_SLOT}</head>
<body class="door"><div class="login">
  <header class="door-top"><div class="brand">${markSmall(32, null)}<span>Nomi</span><small class="muted">${esc(t(locale, 'login.brandTagline'))}</small></div>${langMenu(locale, path)}</header>
  <main class="card"${o.state ? ` data-state="${o.state}"` : ''}>${card}</main>
  ${other}
  <nav class="foot" aria-label="Nomi"><a href="${esc(o.site ?? '/site')}">${esc(t(locale, 'door.site'))}</a><a href="/privacy">${esc(t(locale, 'legal.privacyLink'))}</a><a href="/terms">${esc(t(locale, 'legal.termsLink'))}</a></nav>
</div></body></html>`);

export type LoginProblem = 'code' | 'password' | 'locked' | 'slow' | 'email_missing' | 'password_missing';

/**
 * Where a page's header wants the live line (UI-PASS 6): the list's title row,
 * the conversation's head. A page that marks no place gets it under its title.
 */
export const LIVE_SLOT = '<!--live-->';
const placeLive = (body: string, live: string): string =>
  body.includes(LIVE_SLOT) ? body.replace(LIVE_SLOT, live) : `${live}${body}`;

export function loginPage(input: {
  readonly locale: Locale; readonly path: string;
  /** Kept for the callers that only know "it failed": the access-code sentence. */
  readonly error?: boolean; readonly problem?: LoginProblem;
  readonly email?: string; readonly signupOpen?: boolean;
  /**
   * Phase 9 (V1-033) — how sign-up is open, so the door's link says it: "New
   * here?" only where anyone may; "Have an invitation?" where a code is needed.
   */
  readonly signupMode?: 'open' | 'invite' | 'closed';
  /** 0078 — said once, above the form: "your password is saved, sign in with it". */
  readonly notice?: string | null;
  /** PWR — the door can e-mail a link (the installation sends system mail). */
  readonly recoveryOn?: boolean;
  /** The design pass (UI-PASS 10) — the access-code form, reached by its small door. */
  readonly withCode?: boolean;
}): string {
  const { locale } = input;
  const problem: LoginProblem | null = input.problem ?? (input.error ? 'code' : null);
  const codeMode = input.withCode === true || problem === 'code';
  const sentence = problem === 'password' ? t(locale, 'login.errorPassword')
    : problem === 'locked' ? t(locale, 'login.locked')
    : problem === 'slow' ? t(locale, 'login.slow')
    : problem === 'code' ? t(locale, 'login.error') : null;
  // Phase 9 (V1-037, V1-042) — a refusal that is about one field is said under
  // it and tied to it; the sign-in form asks the page, not the browser, so an
  // empty field is answered in the page's language.
  const missing = problem === 'email_missing' ? 'email' : problem === 'password_missing' ? 'password' : null;
  const tied = (id: string, on: boolean): string => (on ? ` class="err-field" aria-invalid="true" aria-describedby="${id}-err"` : '');
  const under = (id: string, words: string): string => `<div class="fld-err" id="${id}-err" role="alert">${esc(words)}</div>`;
  // THE DESIGN PASS (UI-PASS 10): the door leads with the e-mail. The access
  // code is for the pilot's owner and staff codes; most owners never need it,
  // so it is no longer a question on the page but a small door at its foot,
  // to a card of its own — and a door back.
  // Phase 9 (V1-041, V1-043) — the card says what the code is and where it comes
  // from. The code is shown as it is typed: it is made to be read out and copied
  // off a message (no O/0, no I/l/1), like the e-mailed code on /verify. It
  // posts to the address it is on, so a wrong code comes back to this card.
  const codeCard = `
    <h1>${esc(t(locale, 'login.code.title'))}</h1>
    <p class="lead">${esc(t(locale, 'login.code.lead'))}</p>
    <form method="post" action="/login?with=code">
      <label for="login-code">${esc(t(locale, 'login.passwordLabel'))}</label>
      <input id="login-code" type="text" name="code" required autocomplete="off" autocapitalize="characters"
        spellcheck="false" autofocus${tied('login-code', problem === 'code')} />
      ${problem === 'code' ? under('login-code', sentence ?? '') : ''}
      <button type="submit">${esc(t(locale, 'login.submit'))}</button>
    </form>`;
  const card = codeMode ? codeCard : `
    <h1>${esc(t(locale, 'login.title'))}</h1>
    ${input.notice ? `<div class="hint" role="status">${esc(input.notice)}</div>` : ''}
    ${sentence ? `<div class="err" role="alert">${esc(sentence)}</div>` : ''}
    <form method="post" action="/login" novalidate>
      <label for="login-email">${esc(t(locale, 'login.emailLabel'))}</label>
      <input id="login-email" type="email" name="email" value="${esc(input.email ?? '')}" required
        autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"${missing === 'password' ? '' : ' autofocus'}${tied('login-email', missing === 'email')} />
      ${missing === 'email' ? under('login-email', t(locale, 'login.problem.email_missing')) : ''}
      <label for="login-password">${esc(t(locale, 'login.secretLabel'))}</label>
      <input id="login-password" type="password" name="password" required autocomplete="current-password"${missing === 'password' ? ' autofocus' : ''}${tied('login-password', missing === 'password')} />
      ${missing === 'password' ? under('login-password', t(locale, 'login.problem.password_missing')) : ''}
      <button type="submit">${esc(t(locale, 'login.submit'))}</button>
    </form>
    ${input.recoveryOn ? `<p class="forgot"><a href="/login/forgot">${esc(t(locale, 'login.forgot'))}</a></p>` : ''}`;
  const toSignup = input.signupMode === 'invite' ? 'login.toSignup.invite' : 'login.toSignup';
  const other = [
    input.signupOpen === false || input.signupMode === 'closed' || codeMode ? '' : `<p class="other"><a href="/signup">${esc(t(locale, toSignup))}</a></p>`,
    // Jury fix J2 (SELLER-36, DESK-24) — one door: e-mail and password. A code still works at /login?with=code for
    // whoever holds one, but the page no longer offers it; a teammate is invited by e-mail (Team › Invite).
    codeMode ? `<p class="other"><a href="/login">${esc(t(locale, 'login.withEmail'))}</a></p>` : '',
  ].join('');
  return doorFrame(locale, input.path, codeMode ? t(locale, 'login.code.title') : t(locale, 'login.title'), card, other);
}

export type SignupPageInput = {
  readonly locale: Locale; readonly path: string;
  readonly mode: 'open' | 'invite' | 'closed';
  readonly passwordMin: number;
  readonly contact?: string | null;
  readonly values?: {
    readonly factory?: string; readonly name?: string; readonly email?: string; readonly invite?: string;
    readonly kind?: string; readonly sells?: string; readonly country?: string; readonly website?: string;
    readonly teamSize?: string; readonly channels?: readonly string[]; readonly zone?: string;
    readonly currency?: string; readonly terms?: boolean; readonly adult?: boolean;
  };
  /** Sentences, already chosen by the route: one per field, plus one for the whole form. */
  readonly problems?: Partial<Record<'factory' | 'name' | 'email' | 'password' | 'invite'
    | 'kind' | 'country' | 'zone' | 'currency' | 'terms' | 'adult', string>>;
  readonly error?: string | null;
  /**
   * Phase 1 (0148) — the sign-up scored high: refused, said plainly, and the way to a person who can open the
   * workspace by hand. Never a silent block, and never which mark it was.
   */
  readonly riskRefused?: boolean;
  /** A business in the EU, the EEA or the UK, held until counsel's checklist line is cleared (core/legal/transfer.ts). */
  readonly transferHeld?: boolean;
  /**
   * BOT — the provider's widget, drawn just above the button with its own
   * script; the token it makes arrives in `field`. Absent: no check.
   */
  readonly botCheck?: { readonly script: string; readonly className: string; readonly siteKey: string } | null;
};

export function signupPage(input: SignupPageInput): string {
  const { locale } = input;
  const v = input.values ?? {};
  const p = input.problems ?? {};
  const other = `<p class="other"><a href="/login">${esc(t(locale, 'signup.toLogin'))}</a></p>`;
  if (input.riskRefused) {
    const contact = input.contact
      ? `<p class="lead">${esc(t(locale, 'signup.riskRefused.contact', { email: '\u0000' })).replace('\u0000',
        `<a href="mailto:${esc(input.contact)}">${esc(input.contact)}</a>`)}</p>` : '';
    return doorFrame(locale, input.path, t(locale, 'signup.title'),
      `<h1>${esc(t(locale, 'signup.title'))}</h1><p class="lead" role="alert">${esc(t(locale, 'signup.riskRefused'))}</p>${contact}`, other);
  }
  if (input.transferHeld) {
    const contact = input.contact
      ? `<p class="lead">${esc(t(locale, 'signup.transferHeld.contact', { email: '\u0000' })).replace('\u0000',
        `<a href="mailto:${esc(input.contact)}">${esc(input.contact)}</a>`)}</p>` : '';
    return doorFrame(locale, input.path, t(locale, 'signup.title'),
      `<h1>${esc(t(locale, 'signup.title'))}</h1><p class="lead" role="alert">${esc(t(locale, 'signup.transferHeld'))}</p>${contact}`, other);
  }
  if (input.mode === 'closed') {
    const contact = input.contact
      ? `<p class="lead">${esc(t(locale, 'signup.closedContact', { email: input.contact }))}</p>` : '';
    return doorFrame(locale, input.path, t(locale, 'signup.title'),
      `<h1>${esc(t(locale, 'signup.title'))}</h1><p class="lead">${esc(t(locale, 'signup.closed'))}</p>${contact}`, other);
  }
  // Phase 9 (public-missed-12, public-missed-13) — a refused field is marked at
  // its edge and tied to its sentence; the first one refused takes the cursor,
  // and a line at the top lists each, as a door to it.
  const FIELD_ID: Readonly<Record<keyof typeof p, string>> = {
    invite: 'su-invite', factory: 'su-factory', kind: 'su-kind', country: 'su-country',
    zone: 'su-zone', currency: 'su-currency', name: 'su-name',
    email: 'su-email', password: 'su-password', terms: 'su-terms', adult: 'su-adult',
  };
  const FIELD_LABEL: Readonly<Record<keyof typeof p, MessageKey>> = {
    invite: 'signup.invite', factory: 'signup.factory', kind: 'signup.kind', country: 'signup.country',
    zone: 'signup.zone', currency: 'signup.currency', name: 'signup.name',
    email: 'signup.email', password: 'signup.password', terms: 'signup.termsLink', adult: 'signup.adult',
  };
  // Jury fix J1 (2026-12-07; SELLER-16, STRAT-29) — six things and two ticks, nothing else: the business's name, its
  // kind (which says what it changes), its country (which sets the time zone and the currency, asked only where the
  // country leaves them open, and holds the EU and the UK), an e-mail, a password, "18 or older" and the terms. What
  // it sells, its website, its team and its channels are asked in context later (Business profile); the owner's own
  // name where people see it (Team).
  const ORDER: readonly (keyof typeof p)[] = [...(input.mode === 'invite' ? ['invite' as const] : []),
    'factory', 'kind', 'country', 'zone', 'currency', 'email', 'password', 'adult', 'terms'];
  const refused = ORDER.filter((k) => p[k]);
  const cameBack = refused.length > 0 || Boolean(input.error);
  // Where the cursor starts: the first refusal; else the invitation while it is empty; else the business's name.
  const first: keyof typeof p = refused[0] ?? (input.mode === 'invite' && !v.invite ? 'invite' : 'factory');
  const at = (k: keyof typeof p): string =>
    `${p[k] ? ` class="err-field" aria-invalid="true" aria-describedby="${FIELD_ID[k]}-err"` : ''}${k === first ? ' autofocus' : ''}`;
  const fieldErr = (k: keyof typeof p): string => (p[k] ? `<div class="fld-err" id="${FIELD_ID[k]}-err" role="alert">${esc(p[k]!)}</div>` : '');
  const summary = refused.length ? `<div class="err" role="alert">${esc(t(locale, 'signup.problem.summary'))}<ul>${refused.map((k) =>
    `<li><a href="#${FIELD_ID[k]}">${esc(t(locale, FIELD_LABEL[k]))}</a></li>`).join('')}</ul></div>` : '';
  // J1 (SELLER-16) — an invitation is asked for on the site's request form, never by writing to the privacy address.
  const askForInvite = `<a href="/request">${esc(t(locale, 'signup.inviteAsk.link'))}</a>`;
  // Phase 9 (V1-047) — in invite mode the code comes first: nothing else can be
  // sent without it. It says where it is, and how to ask for one.
  const invite = input.mode === 'invite' ? `
      <label for="su-invite">${esc(t(locale, 'signup.invite'))}</label>
      <input id="su-invite" type="text" name="invite" value="${esc(v.invite ?? '')}" required autocomplete="off" autocapitalize="none" spellcheck="false"${at('invite')} />
      ${fieldErr('invite') || `<div class="hint">${esc(t(locale, 'signup.inviteHint'))}${gapAfter(t(locale, 'signup.inviteHint'))}${askForInvite}</div>`}` : '';
  // A2 — about the business. Every answer but two is a choice from a list.
  const option = (value: string, label: string, chosen: string | undefined): string =>
    `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`;
  const pick = `<option value="">${esc(t(locale, 'signup.pick'))}</option>`;
  const about = `
      <label for="su-factory">${esc(t(locale, 'signup.factory'))}</label>
      <input id="su-factory" type="text" name="factory" value="${esc(v.factory ?? '')}" required maxlength="120" autocomplete="organization"${at('factory')} />
      ${fieldErr('factory')}
      <label for="su-kind">${esc(t(locale, 'signup.kind'))}</label>
      <select id="su-kind" name="kind" required${p.kind ? '' : ' aria-describedby="su-kind-hint"'}${at('kind')}>${pick}${BUSINESS_KINDS.map((k) =>
        option(k, t(locale, `business.kind.${k}` as MessageKey), v.kind)).join('')}</select>
      ${/* J1 (SELLER-M11) — what the choice changes, said before it is made. */
        fieldErr('kind')}<div class="hint" id="su-kind-hint">${esc(t(locale, 'signup.kind.hint'))}</div>
      <label for="su-country">${esc(t(locale, 'signup.country'))}</label>
      <select id="su-country" name="country" required autocomplete="country"${at('country')}>${pick}${countryOptions(locale).map((c) =>
        option(c.code, c.name, v.country)).join('')}</select>
      ${fieldErr('country')}
      ${/* The owner (2026-10-30): said always, error or not — while EU_UK_SIGNUP holds those sign-ups (core/legal/transfer.ts). */ ''}<div class="hint">${esc(t(locale, 'signup.country.hint'))}</div>
      ${/* TZ — asked only where the country has several zones; a country with one gets it. Every such country has its
          own box, named zone_<country>, shown as soon as it is chosen (FOLLOW_CSS); the one the server knows is `on`,
          and carries the error. Nothing here is required by the browser: a hidden box must not block the form. */
        // A country the zone table does not know (Bouvet Island) is offered every zone: its box is drawn only once the
        // server knows the country, or the page would carry every zone for each of them.
        ((known) => ((listed) => [...listed, ...(known && !listed.includes(known) && zoneChoices(known).length > 1 ? [known] : [])])(
          countryOptions(locale).map((c) => c.code).filter((c) => zonesOf(c).length > 1)))((v.country ?? '').trim().toUpperCase()).map((code) => {
          const c = { code };
          const zs = zoneChoices(c.code);
          const mine = c.code === (v.country ?? '').trim().toUpperCase();
          const id = mine ? 'su-zone' : `su-zone-${c.code.toLowerCase()}`;
          return `
      <div class="su-follow su-zone${mine ? ' on' : ''}" data-c="${esc(c.code)}">
      <label for="${id}">${esc(t(locale, 'signup.zone'))}</label>
      <select id="${id}" name="zone_${esc(c.code)}"${mine ? at('zone') : ''}>${pick}${zs.map((z) =>
        option(z, zoneLabelsAmong(locale, zs)(z), mine ? v.zone : undefined)).join('')}</select>
      ${mine ? fieldErr('zone') : ''}</div>`;
        }).join('')}
      ${/* CUR — asked only where the country's own money is not on the list; a country whose is sells in it. */ `
      <div class="su-follow${asksCurrency(v.country) ? ' on' : ''}" id="su-currency-box">
      <label for="su-currency">${esc(t(locale, 'signup.currency'))}</label>
      <select id="su-currency" name="currency"${at('currency')}>${pick}${CURRENCY_CHOICES.map((c) =>
        option(c, currencyLabel(locale, c), v.currency)).join('')}</select>
      <div class="hint">${esc(t(locale, 'currency.locks'))}</div>
      ${fieldErr('currency')}</div>`}`;
  const card = `
    <h1>${esc(t(locale, 'signup.title'))}</h1>
    <p class="lead">${esc(t(locale, 'signup.lead'))}</p>
    ${input.error ? `<div class="err" role="alert">${esc(input.error)}</div>` : ''}
    ${summary}
    <form method="post" action="/signup">
      ${invite}
      ${about}
      <label for="su-email">${esc(t(locale, 'signup.email'))}</label>
      <input id="su-email" type="email" name="email" value="${esc(v.email ?? '')}" required maxlength="254"
        autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"${at('email')} />
      ${fieldErr('email')}
      <label for="su-password">${esc(t(locale, 'signup.password'))}</label>
      <input id="su-password" type="password" name="password" required minlength="${input.passwordMin}" autocomplete="new-password"${at('password')} />
      ${/* A typed password is never sent back; a page that came back says so (public-missed-12). */
        fieldErr('password') || `<div class="hint">${esc(t(locale, 'signup.passwordHint', { n: input.passwordMin }))}${cameBack ? ` ${esc(t(locale, 'signup.passwordAgain'))}` : ''}</div>`}
      <label class="check terms"><input id="su-adult" type="checkbox" name="adult" required${v.adult ? ' checked' : ''}${at('adult')} />
        <span>${esc(t(locale, 'signup.adult'))}</span></label>
      ${fieldErr('adult')}
      <label class="check terms"><input id="su-terms" type="checkbox" name="terms" required${v.terms ? ' checked' : ''}${at('terms')} />
        <span>${esc(t(locale, 'signup.terms', { terms: '\u0000' })).replace('\u0000', `<a href="/terms" target="_blank" rel="noopener">${esc(t(locale, 'signup.termsLink'))}</a>`)}</span></label>
      ${fieldErr('terms')}
      ${/* D7 — the one script from another host any page draws, and only where the allow-list (thirdParty.ts) names its
           host for this page. A provider off the list draws nothing, so sign-up refuses as with no answer (fails closed). */
        input.botCheck && mayLoad(input.botCheck.script, '/signup') ? `<div class="${esc(input.botCheck.className)}" data-sitekey="${esc(input.botCheck.siteKey)}"></div>
      <noscript><div class="hint">${esc(t(locale, 'signup.botcheck.noscript'))}</div></noscript>
      <script src="${esc(input.botCheck.script)}" async defer></script>` : ''}
      <button type="submit">${esc(t(locale, 'signup.submit'))}</button>
    </form>`;
  return doorFrame(locale, input.path, t(locale, 'signup.title'), card, other);
}

/**
 * A3 — "enter the code we sent you". The third page a stranger may see.
 *
 * It shows the address only masked: whoever is looking at this screen should
 * recognise it as theirs, not read it off someone else's.
 */
/**
 * 0078 — CHOOSE YOUR PASSWORD, from the one-time link tools/add-login.mjs
 * prints. The operator gives a workspace that exists a login; the owner picks
 * the password here, so it never passes through a command line or a chat.
 *
 * Opening the page spends nothing — a messenger that fetches the link to draw
 * a preview must not use it up; only saving does. A link that is not good says
 * one thing whatever the reason (used, lapsed, never made), so the page does
 * not tell a stranger which it was. The token rides in a hidden field, never
 * in anything the page links to.
 */
export type SetPasswordProblem = 'short' | 'long' | 'mismatch' | 'is_email';

/**
 * PWR2 — a door sentence with an e-mail address in it: the address in its own
 * `<bdi>` (every language); the sentence's figures are isolated by `t` itself
 * where the page runs right to left (say.ts). Escaped.
 */
function withAddress(locale: Locale, key: MessageKey, email: string | null, params: Record<string, string | number> = {}): string {
  const said = esc(t(locale, key, { ...params, ...(email === null ? {} : { email: '\u0000' }) }));
  return email === null ? said : said.replace('\u0000', `<bdi>${esc(email)}</bdi>`);
}

export function setPasswordPage(input: {
  readonly locale: Locale; readonly path: string; readonly passwordMin: number; readonly passwordMax: number;
  /** Null: the link is not good (used, lapsed or unknown). */
  readonly link: { readonly token: string; readonly email: string } | null;
  readonly problem?: SetPasswordProblem | null;
  /** Phase 9 (V1-079) — the door can e-mail a new link (the installation sends system mail). */
  readonly recoveryOn?: boolean;
  /** …and where Nomi's team is written to, when it cannot. */
  readonly contact?: string | null;
}): string {
  const { locale } = input;
  const other = `<p class="other"><a href="/login">${esc(t(locale, 'setpw.toLogin'))}</a></p>`;
  if (!input.link) {
    // Phase 9 (V1-078–V1-080) — the heading says what happened, and the way on is
    // one that works for someone with no password: a new link to the address
    // they sign in with, or Nomi's team, who made the first one. Signing in is
    // for whoever already chose a password with it.
    const gone = t(locale, 'setpw.gone.title');
    const how = input.recoveryOn
      ? `<p class="lead">${esc(t(locale, 'setpw.gone.ask'))}</p><p class="solo"><a href="/login/forgot">${esc(t(locale, 'setpw.gone.newLink'))}</a></p>`
      : input.contact
        ? `<p class="lead">${esc(t(locale, 'setpw.gone.write', { email: '\u0000' })).replace('\u0000', `<a href="mailto:${esc(input.contact)}">${esc(input.contact)}</a>`)}</p>`
        : '';
    return doorFrame(locale, input.path, gone,
      `<h1>${esc(gone)}</h1><p class="lead">${esc(t(locale, 'setpw.gone'))}</p>${how}`,
      `<p class="other"><a href="/login">${esc(t(locale, 'setpw.gone.signIn'))}</a></p>`);
  }
  const problem = input.problem
    ? t(locale, `setpw.problem.${input.problem}` as MessageKey, { n: input.problem === 'long' ? input.passwordMax : input.passwordMin })
    : null;
  // PWR2 — the page, not the browser, says what is wrong (`novalidate`): the
  // browser's own bubble is in the browser's language, not the page's. The
  // sentence sits under the field it is about, tied to it, and that field
  // takes the cursor.
  const onRepeat = input.problem === 'mismatch';
  const tied = (id: string, on: boolean): string => (problem && on ? ` class="err-field" aria-invalid="true" aria-describedby="${id}-err"` : '');
  const under = (id: string, on: boolean): string => (problem && on ? `<div class="fld-err" id="${id}-err" role="alert">${esc(problem)}</div>` : '');
  // PWR2 — the address is isolated inside the sentence (not the sentence as a
  // whole), so in Arabic it keeps its own order and the sentence its direction.
  const card = `
    <h1>${esc(t(locale, 'setpw.title'))}</h1>
    <p class="lead">${withAddress(locale, 'setpw.lead', input.link.email)}</p>
    <form method="post" action="/login/set-password" novalidate>
      <input type="hidden" name="t" value="${esc(input.link.token)}" />
      <input type="email" name="email" value="${esc(input.link.email)}" autocomplete="username" hidden readonly />
      <label for="setpw-password">${esc(t(locale, 'setpw.password'))}</label>
      <input id="setpw-password" type="password" name="password" required minlength="${input.passwordMin}"
        maxlength="${input.passwordMax}" autocomplete="new-password"${onRepeat ? '' : ' autofocus'}${tied('setpw-password', !onRepeat)} />
      ${under('setpw-password', !onRepeat) || `<div class="hint">${esc(t(locale, 'signup.passwordHint', { n: input.passwordMin }))}</div>`}
      <label for="setpw-repeat">${esc(t(locale, 'setpw.repeat'))}</label>
      <input id="setpw-repeat" type="password" name="repeat" required minlength="${input.passwordMin}"
        maxlength="${input.passwordMax}" autocomplete="new-password"${onRepeat ? ' autofocus' : ''}${tied('setpw-repeat', onRepeat)} />
      ${under('setpw-repeat', onRepeat)}
      <button type="submit">${esc(t(locale, 'setpw.submit'))}</button>
    </form>`;
  return doorFrame(locale, input.path, t(locale, 'setpw.title'), card, other);
}

/**
 * PWR — "E-MAIL ME A LINK". The owner who forgot the password types the
 * address; a one-time link to choose a new one (0078's page) goes there.
 *
 * The page says the same thing whether or not the address signs in here, and
 * the route answers before any mail leaves — neither the words nor the time
 * tell a stranger which addresses have a login.
 */
export type ForgotProblem = 'email' | 'slow';

export function forgotPasswordPage(input: {
  readonly locale: Locale; readonly path: string; readonly minutes: number;
  readonly email?: string; readonly problem?: ForgotProblem | null;
  /** The address it was asked for: the page now says a link is on its way — if it signs in here. */
  readonly sent?: string | null;
  /**
   * PWR2 — this installation sends no system mail, so no link can be mailed:
   * the page says who sets a new password instead (Nomi's team, at `contact`
   * when there is one) and asks for nothing.
   */
  readonly mailOff?: boolean;
  readonly contact?: string | null;
}): string {
  const { locale } = input;
  const other = `<p class="other"><a href="/login">${esc(t(locale, 'setpw.toLogin'))}</a></p>`;
  // PWR2 — an address or a figure inside a sentence is isolated: in Arabic it
  // keeps its own order, and the sentence keeps its direction.
  const said = (key: MessageKey, email?: string): string => withAddress(locale, key, email ?? null, { minutes: input.minutes });
  // PWR2 — an access code is not a password and is never mailed: who gives a new one.
  const codes = `<p class="caption muted">${esc(t(locale, 'forgot.codes'))}</p>`;
  if (input.mailOff) {
    const how = input.contact
      ? esc(t(locale, 'forgot.off.write', { email: '\u0000' })).replace('\u0000', `<a href="mailto:${esc(input.contact)}"><bdi>${esc(input.contact)}</bdi></a>`)
      : esc(t(locale, 'forgot.off.ask'));
    return doorFrame(locale, input.path, t(locale, 'forgot.title'),
      `<h1>${esc(t(locale, 'forgot.title'))}</h1>
      <p class="lead">${how}</p>
      ${codes}`, other);
  }
  if (input.sent) {
    // PWR2 — the page says what to do now (the heading), and how to ask again.
    return doorFrame(locale, input.path, t(locale, 'forgot.sent.title'),
      `<h1>${esc(t(locale, 'forgot.sent.title'))}</h1>
      <p class="lead" role="status">${said('forgot.sent', input.sent)}</p>
      <p class="solo"><a href="/login/forgot">${esc(t(locale, 'forgot.again'))}</a></p>
      ${codes}`, other);
  }
  // PWR2 — the page, not the browser, says an address is not one (`novalidate`),
  // in the page's language, under the field and tied to it.
  const bad = input.problem === 'email';
  const card = `
    <h1>${esc(t(locale, 'forgot.title'))}</h1>
    <p class="lead">${said('forgot.lead')}</p>
    ${input.problem === 'slow' ? `<div class="err" role="alert">${esc(t(locale, 'login.slow'))}</div>` : ''}
    <form method="post" action="/login/forgot" novalidate>
      <label for="forgot-email">${esc(t(locale, 'login.emailLabel'))}</label>
      <input id="forgot-email" type="email" name="email" value="${esc(input.email ?? '')}" required maxlength="254"
        autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" autofocus${bad ? ' class="err-field" aria-invalid="true" aria-describedby="forgot-email-err"' : ''} />
      ${bad ? `<div class="fld-err" id="forgot-email-err" role="alert">${esc(t(locale, 'signup.problem.email_invalid'))}</div>` : ''}
      <button type="submit">${esc(t(locale, 'forgot.submit'))}</button>
    </form>
    ${codes}`;
  return doorFrame(locale, input.path, t(locale, 'forgot.title'), card, other);
}

export function verifyPage(input: {
  readonly locale: Locale; readonly path: string; readonly maskedEmail: string;
  readonly purpose: 'signup' | 'device'; readonly error?: string | null; readonly notice?: string | null;
}): string {
  const { locale } = input;
  const card = `
    <h1>${esc(t(locale, 'verify.title'))}</h1>
    <p class="lead"><bdi>${esc(t(locale, input.purpose === 'device' ? 'verify.lead.device' : 'verify.lead', { email: input.maskedEmail }))}</bdi></p>
    ${input.notice ? `<div class="hint" role="status">${esc(input.notice)}</div>` : ''}
    ${input.error ? `<div class="err" role="alert">${esc(input.error)}</div>` : ''}
    <form method="post" action="/verify">
      <label for="otp-code">${esc(t(locale, 'verify.code'))}</label>
      <input id="otp-code" type="text" name="code" required autofocus inputmode="numeric" pattern="[0-9 ]{6,8}"
        maxlength="8" autocomplete="one-time-code" />
      <button type="submit">${esc(t(locale, 'verify.submit'))}</button>
    </form>
    <details>
      <summary>${esc(t(locale, 'verify.resend'))}</summary>
      <form method="post" action="/verify/resend"><button type="submit">${esc(t(locale, 'verify.resend'))}</button></form>
    </details>`;
  const other = `<p class="other"><a href="${input.purpose === 'device' ? '/login' : '/signup'}">${esc(t(locale, 'verify.back'))}</a></p>`;
  return doorFrame(locale, input.path, t(locale, 'verify.title'), card, other);
}

/**
 * CC-19 / A13 — the two pages nobody designed, which every product shows anyway.
 *
 * Until now a mistyped address answered `{"message":"Route GET:/app/nope not
 * found","error":"Not Found","statusCode":404}` — Fastify's own voice, in
 * English, to an owner reading an Arabic product. A thrown route answered the
 * same way with a 500. Both are the product speaking a language it does not
 * speak anywhere else, and the second one can leak an internal message.
 *
 * They use the door's frame, not the shell: an error may reach someone with no
 * session, and a navigation rail whose links might also 404 is not a comfort.
 * The only way out is offered as a LINK to a place that exists, never "go
 * back", because the thing she just did is what produced this.
 *
 * `crash` says nothing about what broke. The reason goes to the log with a
 * reference she can quote; the page carries the reference and no more.
 */
export function errorPage(input: {
  readonly locale: Locale; readonly path: string;
  readonly kind: 'notfound' | 'crash';
  /** Shown only for `crash`, so a report can be tied to one log line. */
  readonly reference?: string | null;
  /**
   * Phase 9 (V1-075, V1-076) — whether the reader has a workspace to go back to.
   * Signed out, the page speaks of no workspace, and offers the site and the door.
   */
  readonly signedIn?: boolean;
  /** Where the site is read from this host: `/` on the site's own, `/site` elsewhere. */
  readonly site?: string;
}): string {
  const { locale, kind } = input;
  const title = t(locale, kind === 'notfound' ? 'error.notfound.title' : 'error.crash.title');
  const body = kind === 'crash' ? 'error.crash.body' : input.signedIn ? 'error.notfound.body' : 'error.notfound.public';
  const card = `
    <h1>${esc(title)}</h1>
    <p class="lead">${esc(t(locale, body))}</p>
    ${kind === 'crash' && input.reference
      ? `<p class="hint">${esc(t(locale, 'error.reference', { ref: input.reference }))}</p>` : ''}`;
  const other = input.signedIn
    ? `<p class="other"><a href="/app">${esc(t(locale, 'error.home'))}</a></p>`
    : `<p class="other"><a href="${esc(input.site ?? '/site')}">${esc(t(locale, 'error.toSite'))}</a></p>`
      + `<p class="other small"><a href="/login">${esc(t(locale, 'login.title'))}</a></p>`;
  // F47 — a crash is `error` (it did not work; the reference is what was kept); an address that leads nowhere is
  // `unavailable` (nothing is pretended, and the one way out is a place that exists).
  const state = kind === 'crash' ? 'error' as const : 'unavailable' as const;
  return doorFrame(locale, input.path, title, card, other, input.site ? { site: input.site, state } : { state });
}
