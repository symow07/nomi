import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { captionKeys, CAPTIONS_PER_STEP } from '../../src/api/web/guide.js';
import { SETUP_STEPS } from '../../src/db/setup.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * THE GUIDED PATH — the five setup steps in order, each with where it stands,
 * its door while it is not done, and how it is done in three lines of text, in
 * the owner's language. Its videos were taken out on 2026-12-16 (rule 81).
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

// The old recordings are deleted and new ones are to be made (the owner, 2026-12-16; rule 81). This changes with them.
describe('Guide · no recordings until new ones are made', () => {
  it('the folder is gone, no route serves it, and no signed-in page draws a video', () => {
    expect(existsSync(new URL('../../assets/guide/', import.meta.url))).toBe(false);
    for (const f of ['app.ts', 'routesSettings.ts', 'guide.ts', 'goLive.ts', 'helpPanel.ts', 'layout.ts']) {
      expect(src(`src/api/web/${f}`), f).not.toMatch(/assets\/guide|<video|guide-video|help-video/);
    }
  });
});

describe('Guide · where it is reached', () => {
  it('Today\'s "finish setting up" line', () => {
    expect(src('src/api/web/operations.ts')).toContain('goLiveDoor(locale)');   // D1: one door to the one list
  });
});
