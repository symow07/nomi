import { SOLAR, SOLAR_BOLD } from './solar.js';

/**
 * THE ICONS — ONE FAMILY, SOLAR'S LINEAR SET (the Solar run, 2026-10-05). The owner: "Move EVERY
 * remaining icon in the app from Phosphor to Solar Linear, so the whole app speaks one visual language —
 * same family, same weight, same roundness as the nav … Scale sensibly per context — an inline icon in a
 * row shouldn't be 28px — but the LINE WEIGHT must look visually equal to the nav's at whatever size it's
 * drawn. Optical consistency over identical numbers." The nav moved first (the Solar nav, PR 228); every
 * other icon follows here. (Before: Phosphor, the icons run of 2026-10-04; before that, lines drawn by hand.)
 *
 * The drawings are solar.ts, copied unchanged from the package by tools/icons.mjs (Solar by 480 Design,
 * CC BY 4.0, credited in NOTICE). Nothing is fetched and no font draws an icon: each is its drawing
 * inlined, a line in the colour its place gives it, and silent to a screen reader (the word beside it is
 * what is read). No emoji: V1 removed them because they drew differently on every device.
 *
 * THE LINE. Every Solar icon carries the class `sl`; the stylesheet draws its line at a fixed width on
 * screen whatever the icon's size (`vector-effect: non-scaling-stroke`), lighter as the icon gets smaller
 * so it reads at the nav's weight: 1.75 px from 23 px up (the nav's), 1.65 at 20 to 22, 1.6 at 18 to 19.5,
 * 1.5 at 17 and under — measured side by side with the nav's 28 px icons. Each place's size is its own rule.
 *
 * ONE MEANING, ONE SHAPE. Each id here is one meaning; two ids share a drawing only when they mean the
 * same thing (a sample is the gift in My business and on the calendar).
 *
 * THE SEVEN GAPS — meanings Solar had no clean drawing for were held in Phosphor's until the owner chose
 * among Solar's candidates (2026-10-05); nothing loosely related stood in meanwhile. The owner's choices
 * are below, and Phosphor is gone: no drawing in the product comes from any other family.
 *
 * `FLIPS` — an icon that points (Log out's arrow, a reply's) is mirrored on a right-to-left page, as the
 * doors' carets are.
 */
export type SolarName = keyof typeof SOLAR;

const ICON = {
  // The assistant's menu: what it can talk about, what it was taught, what it still needs, the words it never
  // uses, its name, each kind of reply, one kind at a time, checking its work, Practice, this month, what
  // comes next, what changed.
  talk: 'chat-square-line', knowledge: 'notebook-minimalistic', question: 'question-circle', nope: 'forbidden-circle',
  name: 'user-id', kinds: 'list', sliders: 'tuning-2', check: 'check-circle', practice: 'play-circle', month: 'chart-2',
  next: 'flag', history: 'history',
  // My business: the business, how it sells, its products, what it promises, what it does, where customers
  // reach it (and each way: WhatsApp — the round bubble with its lines, since the empty one is the advisor's
  // (2026-10-09) — Instagram and Messenger, e-mail), going live, its price limits, the
  // alerts, its terms, samples, closed days, the exchange rate.
  business: 'shop', sell: 'hand-money', products: 'box', promise: 'shield-check', kind: 'case', reach: 'dialog',
  whatsapp: 'chat-round-line', meta: 'chat-square', email: 'letter', live: 'power', prices: 'banknote', alerts: 'bell',
  terms: 'file-text', samples: 'gift', closures: 'calendar-mark', rate: 'transfer-horizontal',
  // UI Block 7 (F34) — the other places a customer writes, each with its own shape so every channel row has one,
  // and the chat page's Copy.
  'ch-chat': 'chat-round-dots', 'ch-telegram': 'send-square', 'ch-tiktok': 'music-note', copy: 'copy',
  // Setup and Settings: getting started (the guide's videos), the checklist, the language, the people, the
  // sign-in, billing, your data, logging out.
  guide: 'video-frame-play-horizontal', setup: 'checklist', language: 'global', people: 'users-group-two-rounded',
  account: 'key', billing: 'card', data: 'folder', logout: 'logout',
  // The pages: a file saved, a customer who keeps coming back, an empty calendar, a customer with no name yet,
  // what a customer sent that is not words (a file, a voice note, a photo), a door, the way back, closing.
  download: 'download-minimalistic', regular: 'repeat', calendar: 'calendar-minimalistic', person: 'user',
  file: 'paperclip', voice: 'microphone', photo: 'gallery', go: 'alt-arrow-right', back: 'alt-arrow-left', close: 'close',
  search: 'magnifier', pick: 'alt-arrow-down',
  // Rule 197 — the website chat's round send button.
  send: 'arrow-up',
  // The reply box's and Copilot's tools (0247): an emoji, stopping a recording, discarding it. The paperclip and the
  // microphone are `file` and `voice`, above: the same meanings on the way out as on the way in.
  emoji: 'smile-circle', stop: 'stop', discard: 'trash-bin-minimalistic',
  // A door that opens another site, in a new tab.
  external: 'arrow-right-up',
  // The conversation's head (the owner, 2026-12-11): where the customer is, and how long their channel takes replies.
  place: 'map-point', 'reply-window': 'clock-circle',
  // The list beside a conversation (the owner, 2026-12-11): the order it is in.
  sort: 'sort-vertical',
  call: 'phone-calling-rounded',
  // The calendar's kinds of date: a sample (the same gift as My business's samples), an order on its way, a
  // price, a reply owed, a follow-up, a closure (the same closed day as My business's), a conversation put
  // away, the owner's own date, a promise.
  'date-sample': 'gift', 'date-order': 'delivery', 'date-price': 'tag', 'date-reply': 'reply', 'date-followup': 'restart',
  'date-closure': 'calendar-mark', 'date-closed': 'archive', 'date-own': 'pin', 'date-promise': 'quote',
} as const satisfies Readonly<Record<string, SolarName>>;

export type IconId = keyof typeof ICON;
export type DateIconId = Extract<IconId, `date-${string}`>;

const FLIPS: ReadonlySet<IconId> = new Set<IconId>(['logout', 'date-reply']);

/** A Solar drawing, inline: the place's class and `sl` (the line rule), a box `size` square. */
export const solarSvg = (className: string, name: SolarName, size = 24): string =>
  `<svg class="${className} sl" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false">${SOLAR[name]}</svg>`;

/**
 * An icon in its place. `className` is the place (the menus' is `ni`; a date's kind is `kind-icon`), and
 * the place's stylesheet gives the size and, through it, the line.
 */
export function icon(id: IconId, className = 'ni'): string {
  return solarSvg(`${className}${FLIPS.has(id) ? ' flips' : ''}`, ICON[id]);
}

/**
 * THE RAIL'S ICONS (the Solar nav, PR 228). One drawing per entry, the same at rest and where you are, in the
 * ink; the entry you are on is the white tile. Since 2026-12-11 (the owner, after Intercom's rail: "some
 * highlighting in black, not everything should be see-through", then: one solid, the others not) each entry
 * carries two drawings of the same Solar icon: the Linear one at rest, the Bold one, solid, where you are. CSS
 * (sectionsStyle) shows one of the two; every other icon in the product stays a line. Copilot's is its character.
 */
export type RailIcon = 'home-2' | 'inbox' | 'calendar' | 'settings' | 'users-group-rounded' | 'chat-round'
  // A6 — the books' mode: its entry, the switch between the two, and the accountant's way out.
  | 'notebook-minimalistic' | 'transfer-horizontal' | 'logout'
  // B18 — the accountant's own sign-in, on their rail (Setup's sign-in row draws the same).
  | 'key' | 'box' | 'list'
  // The navigation block — Reports and Copilot, each its own area on the rail.
  | 'chart-2' | 'chat-round-dots' | 'chat-square-line'
  // Jury fixes E1, E4–E7: the rail's three utilities, and the phone's own entry under More (Copilot is its character, navGlyph).
  | 'magnifier' | 'bell' | 'question-circle' | 'user'
  // Rule 172 — the Team page.
  | 'users-group-two-rounded';
export const railIcon = (name: RailIcon): string =>
  `<svg class="ni ni-solid" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"><g class="ni-rest">${SOLAR[name]}</g><g class="ni-here">${SOLAR_BOLD[name]}</g></svg>`;

/*
 * THE ADVISOR'S MARK — Solar's round bubble, empty (`chat-round`, unchanged): a plain rail icon like every other
 * (the owner, 2026-10-11: "Remove the magenta glow … Plain icon like every other nav entry"), ink, 1.75 px, the
 * white pill and the deep magenta where you are. One meaning, one shape: no other meaning draws `chat-round`
 * (WhatsApp moved to `chat-round-line` for it, 2026-10-09).
 */

/**
 * A door's caret and the way back's, in the brand like the door's words. One shape: `.go` mirrors it on a
 * right-to-left page, so › points onward and ‹ back in either direction.
 */
export const GO = `<span class="go" aria-hidden="true">${icon('go', 'gi')}</span>`;
export const BACK = `<span class="go" aria-hidden="true">${icon('back', 'gi')}</span>`;
/** A door to another site (it opens in a new tab): the arrow that leaves, where `↗` was a character. */
export const AWAY = `<span class="go ext" aria-hidden="true">${icon('external', 'gi')}</span>`;

/**
 * An icon as a stylesheet image, for a mark the stylesheet draws itself (the fold's caret): the drawing,
 * cut out of a box painted in the text's colour. A mask is an image, so its line is set in the drawing's
 * own units for the box it fills: `line` px at `size` px. Written out, not percent-encoded (the owner
 * surface bans the percent sign), as marks.ts writes its shapes.
 */
export const iconMask = (id: IconId, size: number, line: number): string => {
  const units = Number((line * 24 / size).toFixed(3));
  const body = SOLAR[ICON[id]].replace(/"/g, "'").replace(/stroke='currentColor'/g, "stroke='black'")
    .replace("stroke-width='1.5'", `stroke-width='${units}'`);
  const url = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none'>${body}</svg>")`;
  return `-webkit-mask-image:${url}; mask-image:${url}; -webkit-mask-size:contain; mask-size:contain; `
    + '-webkit-mask-repeat:no-repeat; mask-repeat:no-repeat; -webkit-mask-position:center; mask-position:center;';
};

/**
 * An icon as a background, for a control that cannot hold a drawn mark of its own (a select's arrow): the same
 * drawing in a fixed grey, `line` px at `size` px. Written out, not percent-encoded, like iconMask.
 */
export const iconImage = (id: IconId, size: number, line: number): string => {
  const units = Number((line * 24 / size).toFixed(3));
  const body = SOLAR[ICON[id]].replace(/"/g, "'").replace(/stroke='currentColor'/g, "stroke='black' stroke-opacity='0.6'")
    .replace("stroke-width='1.5'", `stroke-width='${units}'`);
  return `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none'>${body}</svg>")`;
};
