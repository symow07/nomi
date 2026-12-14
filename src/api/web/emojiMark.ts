import { SPOT_EMOJI, type SpotEmoji } from '../../core/owner/emoji.js';
import { DESIGN_TOKENS } from '../../core/owner/tokens.js';

/**
 * Rule 185 — one emoji at a spot that helps a person set up or use Nomi (the list is `SPOT_EMOJI`). It is a plain
 * character the reader's own device draws, hidden from a screen reader (the words beside it say everything), and it
 * never stands alone: it sits before the words of its heading or line. The page's own drawings stay Solar.
 */
export const emojiMark = (spot: SpotEmoji): string => `<span class="em" data-em="${spot}" aria-hidden="true">${SPOT_EMOJI[spot]}</span>`;

/** The device's own colour emoji, in the order the three families' systems name them; then the page's own face. */
export const EMOJI_CSS = `.em{font-family:${DESIGN_TOKENS.font.emoji};font-style:normal;font-weight:400;line-height:1;flex:none;display:inline-block;margin-inline-end:0.4em;}
.state[data-em] .state-h::before,.il-empty[data-em]::before,.il-empty[data-em] h3::before{content:none;display:none;}
.state-h > .em,.il-empty h3 > .em{font-size:var(--font-size-display);margin:0;}
.gs-h > .em,.help-guide h2 > .em{font-size:1.1em;}
`;
