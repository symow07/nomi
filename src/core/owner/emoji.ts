/**
 * 0246 — the emoji the reply box and Copilot's box offer (the owner, 2026-12-01). They are WORDS A PERSON PUTS IN A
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
