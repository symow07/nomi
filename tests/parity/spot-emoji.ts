import { SPOT_EMOJI, type SpotEmoji } from '../../src/core/owner/emoji.js';

/**
 * Rule 185 — a page's own emoji at a spot (`emojiMark`), taken out before a test that holds "no picture here" looks:
 * only a span that is exactly a spot's mark, its character the one the list gives that spot. Anything else stays and
 * is still caught.
 */
export const withoutSpotEmoji = (html: string): string =>
  html.replace(/<span class="em" data-em="([a-zA-Z.]+)" aria-hidden="true">([^<]*)<\/span>/g, (all, key: string, ch: string) =>
    (SPOT_EMOJI as Record<string, string>)[key] === ch ? '' : all);

export const isSpot = (key: string): key is SpotEmoji => key in SPOT_EMOJI;
