/**
 * 0247 — the emoji the reply box and Copilot's box offer (the owner, 2026-12-01). They are WORDS A PERSON PUTS IN A
 * MESSAGE, not drawings of the interface: the interface's own marks stay Solar (icons.ts), and no page draws one of
 * these as an icon. Kept here, apart from the renderers, so the rule that no renderer draws an emoji still reads true.
 */

/** The emoji a person reaches for when selling: five short rows, no search, nothing fetched. */
export const EMOJI_ROWS: readonly (readonly [string, readonly string[]])[] = [
  ['smileys', ['😀', '😄', '😁', '😊', '🙂', '😉', '😍', '🥰', '😘', '😎', '🤩', '🤗', '🤔', '😅', '😂', '🤣', '🥲', '😢', '😭', '😮', '😇', '🙃', '😌', '😴']],
  ['gestures', ['👍', '👎', '👌', '🙏', '👏', '🙌', '👋', '🤝', '💪', '✌️', '🤞', '👉', '👈', '👆', '👇', '✋', '🫶', '🤙']],
  ['hearts', ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💖', '💗', '💝']],
  ['things', ['🎉', '🎁', '🛍️', '🛒', '📦', '🚚', '💳', '💰', '🏷️', '🧾', '📷', '📱', '💄', '👗', '👟', '👜', '⌚', '☕', '🌸', '⭐', '🔥', '✨']],
  ['signs', ['✅', '❌', '⚠️', '❓', '❗', '💬', '⏰', '📅', '📍', '🔔', '➡️', '⬅️', '🆕', '🆗', '💯']],
];

/**
 * Rule 185 — THE SPOTS' EMOJI (the owner, 2026-12-14: emoji "to make it much better for our clients to set up
 * everything and use our platform easily", one professional set; then his pick on the card, "Device's own emoji").
 * Each is a plain character, drawn by the reader's own device (Apple's on a Mac or an iPhone, Microsoft's on Windows,
 * Google's on Android): nothing is hosted, nothing is fetched. One per spot, never more; never on the rail, a button,
 * a tab, a status pill, a Settings row, a page title, a figure, Books or anything a customer reads. The renderers name
 * a spot by its key (`emojiMark` in src/api/web/emojiMark.ts); the characters live here, apart from them.
 */
export const SPOT_EMOJI = {
  // Going live, one per step, and the moment every step is done
  'setup.profile': '🏪', 'setup.products': '🛍️', 'setup.prices': '🏷️', 'setup.knowledge': '📚', 'setup.claims': '📋',
  'setup.channel': '📱', 'setup.practice': '🧪', 'setup.outside': '🔍', 'setup.start': '🤝', 'setup.done': '🎉',
  // Today's first-step card for a new workspace
  'today.welcome': '👋',
  // Help, one per guide (the guide's id, helpTopics.ts)
  'help.setup': '🧭', 'help.profile': '🏪', 'help.channels': '📱', 'help.whatsapp': '📲', 'help.approve': '⏰',
  'help.inbox': '📭', 'help.products': '🛍️', 'help.away': '🌙', 'help.alone': '🤝', 'help.name': '👋',
  'help.disclosure': '🙋', 'help.data': '🔒', 'help.practice': '🧪', 'help.knowledge': '📚', 'help.customers': '👥',
  'help.calendar': '🗓️', 'help.books': '📒', 'help.team': '🧑‍💼', 'help.billing': '💳', 'help.booksStart': '🏁',
  'help.booksAccounts': '🗂️', 'help.booksInvoices': '🧾', 'help.shopify': '🛒',
  // Reports › Support › What customers asked, one per topic
  'topic.problem': '📦', 'topic.question': '💬', 'topic.choosing': '🛍️', 'topic.price': '🏷️', 'topic.ordering': '🛒',
  'topic.other': '💭',
  // Empty and done moments
  'empty.inbox': '📭', 'empty.calm': '☕', 'empty.customers': '👋', 'empty.products': '🛍️', 'empty.replies': '💬',
  'empty.labels': '🏷️', 'empty.reports': '📈', 'empty.calendar': '🗓️', 'empty.talk': '✍️', 'empty.copilot': '💬',
  'empty.numbers': '📱',
} as const;

export type SpotEmoji = keyof typeof SPOT_EMOJI;
