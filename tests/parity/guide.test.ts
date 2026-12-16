import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { captionKeys, CAPTIONS_PER_STEP } from '../../src/api/web/guide.js';
import { LESSON_IDS, lessonTitle, rangeOf } from '../../src/api/web/helpLessons.js';
import { renderHelpHome } from '../../src/api/web/helpPanel.js';
import { SETUP_STEPS } from '../../src/db/setup.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * THE GUIDED PATH — the five setup steps in order, each with where it stands,
 * its door while it is not done, and how it is done in three lines of text, in
 * the owner's language. Its old videos were taken out on 2026-12-16; the eight lessons on the Help home are the only
 * recordings (rule 81).
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('Guide · the page', () => {
  it('every step says how it is done, in every language', () => {
    for (const l of LOCALES) for (const step of SETUP_STEPS) {
      expect(captionKeys(step)).toHaveLength(CAPTIONS_PER_STEP);
      for (const k of captionKeys(step)) expect(messages[l][k], `${l} ${k}`).toBeTruthy();
    }
  });
});

// The eight lessons are the only recordings (the owner, 2026-12-16: "Replace everything else with these 8"; rule 81).
describe('Guide · the eight lessons, and no other recording', () => {
  it('the old folder is gone, and only the Help home draws a video', () => {
    expect(existsSync(new URL('../../assets/guide/', import.meta.url))).toBe(false);
    for (const f of ['app.ts', 'routesSettings.ts', 'guide.ts', 'goLive.ts', 'helpPanel.ts', 'layout.ts']) {
      expect(src(`src/api/web/${f}`), f).not.toMatch(/assets\/guide|<video|guide-video|help-video/);
    }
    expect(readdirSync(new URL('../../assets/help/lessons/', import.meta.url)).sort())
      .toEqual(LESSON_IDS.flatMap((id) => [`${id}.en.jpg`, `${id}.en.mp4`]).sort());
  });
  it('the Help home plays all eight, in order, each under its number and name; a search shows the guides alone', () => {
    const home = renderHelpHome('en', { q: '', asks: true });
    expect([...home.matchAll(/<video [^>]*src="\/assets\/help\/([a-z-]+)\.en\.mp4"/g)].map((m) => m[1])).toEqual([...LESSON_IDS]);
    expect(home).toContain('1. Welcome to Nomi');
    expect(home).toContain('8. Bring in your team');
    expect(home).toMatch(/<video controls preload="none" playsinline/);   // nothing loads until one is played
    expect(home).not.toContain('In English');
    expect(renderHelpHome('en', { q: 'whatsapp', asks: true })).not.toContain('<video');
  });
  it('every lesson is named in every language, and a page in another language says the lesson is spoken in English', () => {
    for (const l of LOCALES) for (const id of LESSON_IDS) expect(messages[l][lessonTitle(id)], `${l} ${id}`).toBeTruthy();
    expect(renderHelpHome('fr', { q: '', asks: true })).toContain('En anglais');
  });
  it('a part of a file is what was asked for, and nothing outside it', () => {
    expect(rangeOf(undefined, 100)).toBe('whole');
    expect(rangeOf('bytes=0-', 100)).toEqual({ start: 0, end: 99 });
    expect(rangeOf('bytes=10-19', 100)).toEqual({ start: 10, end: 19 });
    expect(rangeOf('bytes=90-500', 100)).toEqual({ start: 90, end: 99 });
    expect(rangeOf('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
    expect(rangeOf('bytes=100-', 100)).toBeNull();
    expect(rangeOf('bytes=20-10', 100)).toBeNull();
  });
});

describe('Guide · where it is reached', () => {
  it('Today\'s "finish setting up" line', () => {
    expect(src('src/api/web/operations.ts')).toContain('goLiveDoor(locale)');   // D1: one door to the one list
  });
});
