import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SPOT_EMOJI } from '../../src/core/owner/emoji.js';
import { DESIGN_TOKENS } from '../../src/core/owner/tokens.js';
import { emojiMark, EMOJI_CSS } from '../../src/api/web/emojiMark.js';
import { stateBlock } from '../../src/api/web/stateBlock.js';
import { GO_LIVE_STEPS } from '../../src/db/goLive.js';
import { GUIDES } from '../../src/api/web/helpTopics.js';
import { SUPPORT_TOPICS } from '../../src/core/report/support.js';
import { withoutSpotEmoji } from './spot-emoji.js';

/**
 * Rule 185 — emoji at the spots that help a person set up and use Nomi, drawn by the reader's own device (the owner,
 * 2026-12-14, "Device's own emoji"). One per spot; nothing hosted; never the page's chrome.
 */
const segments = (s: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)];

describe('rule 185 · one emoji per spot, the device draws it', () => {
  it('every spot is one emoji, one character as the reader sees it', () => {
    for (const [k, ch] of Object.entries(SPOT_EMOJI)) {
      expect(segments(ch), k).toHaveLength(1);
      expect(ch, k).toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('the mark is hidden from a screen reader and names its spot', () => {
    expect(emojiMark('setup.done')).toBe(`<span class="em" data-em="setup.done" aria-hidden="true">${SPOT_EMOJI['setup.done']}</span>`);
    expect(withoutSpotEmoji(`a${emojiMark('empty.inbox')}b`)).toBe('ab');
    // a span that claims a spot but carries another character is not taken out
    expect(withoutSpotEmoji('<span class="em" data-em="empty.inbox" aria-hidden="true">🔥</span>')).toContain('🔥');
  });

  it('the device draws it: the colour emoji of Apple, Microsoft and Google, and nothing fetched', () => {
    expect(DESIGN_TOKENS.font.emoji).toBe('"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif');
    expect(EMOJI_CSS).toContain(`font-family:${DESIGN_TOKENS.font.emoji}`);
    expect(EMOJI_CSS).not.toMatch(/url\(|@font-face/);
  });

  it('an empty page draws its emoji in place of the tile', () => {
    expect(stateBlock('empty', { heading: 'H', body: 'W', emoji: 'empty.labels' }, { level: 3 })).toBe(
      `<section class="state" data-state="empty" data-em="empty.labels"><h3 class="state-h">${emojiMark('empty.labels')}H</h3><p class="state-p">W</p></section>`);
    expect(EMOJI_CSS).toContain('.state[data-em] .state-h::before');
  });

  it('every Going live step, every Help guide and every support topic has its emoji; a step and its guide agree', () => {
    for (const k of GO_LIVE_STEPS) expect(SPOT_EMOJI, k).toHaveProperty([`setup.${k}`]);
    for (const id of Object.keys(GUIDES)) expect(SPOT_EMOJI, id).toHaveProperty([`help.${id}`]);
    for (const tp of SUPPORT_TOPICS) expect(SPOT_EMOJI, tp).toHaveProperty([`topic.${tp}`]);
    const s = SPOT_EMOJI as Record<string, string>;
    for (const [step, guide] of [['profile', 'profile'], ['products', 'products'], ['knowledge', 'knowledge'], ['channel', 'channels'], ['practice', 'practice']]) {
      expect(s[`setup.${step}`], step).toBe(s[`help.${guide}`]);
    }
  });

  it('the characters live in one file; the renderers name a spot, never write an emoji', () => {
    const src = readFileSync('src/api/web/emojiMark.ts', 'utf8');
    expect(src).not.toMatch(/\p{Extended_Pictographic}/u);
    for (const f of ['goLive.ts', 'helpPanel.ts', 'splitInbox.ts', 'reports.ts', 'calendar.ts', 'alertsList.ts', 'operations.ts', 'teamTalk.ts', 'factory.ts']) {
      expect(readFileSync(`src/api/web/${f}`, 'utf8'), f).toContain('emojiMark(');
    }
  });
});
