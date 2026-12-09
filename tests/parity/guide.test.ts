import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { guideFileAt, captionKeys, CAPTIONS_PER_STEP } from '../../src/api/web/guide.js';
import { SETUP_STEPS, type SetupStep } from '../../src/db/setup.js';
import { messages, t } from '../../src/core/owner/i18n/messages.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';

/**
 * THE GUIDED PATH — the five setup steps in order, each with where it stands,
 * its door while it is not done, and its video with captions in the owner's
 * language — and the same words as text, so nothing is lost without the video.
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('Guide · the page', () => {
  it('every step has its captions in every language', () => {
    for (const l of LOCALES) for (const step of SETUP_STEPS) {
      expect(captionKeys(step)).toHaveLength(CAPTIONS_PER_STEP);
      for (const k of captionKeys(step)) expect(messages[l][k], `${l} ${k}`).toBeTruthy();
    }
  });
});

describe('Guide · the files', () => {
  it('only a name of the one shape that the folder holds — never a path built from the request', () => {
    for (const bad of ['../package.json', 'profile.en.webm/../../x', 'profile.xx.webm', '.gitignore', 'profile.en.mp4', '']) {
      expect(guideFileAt(bad), bad).toBeNull();
    }
  });
  it('every recorded video has its captions beside it, in the same language', () => {
    let files: string[] = [];
    try { files = readdirSync(new URL('../../assets/guide/', import.meta.url)); } catch { /* no recordings yet */ }
    for (const f of files.filter((x) => x.endsWith('.webm'))) {
      expect(files, f).toContain(f.replace(/\.webm$/, '.vtt'));
      expect(guideFileAt(f)?.type).toBe('video/webm');
      const vtt = readFileSync(new URL(`../../assets/guide/${f.replace(/\.webm$/, '.vtt')}`, import.meta.url), 'utf8');
      expect(vtt.startsWith('WEBVTT'), f).toBe(true);
      // The captions say exactly what the catalogue says (the page prints the same words): a
      // changed line means a re-recording (tools/record-guide.mjs), never two versions.
      const [step, locale] = f.split('.') as [SetupStep, Locale];
      const cues = vtt.split('\n\n').slice(1).map((b) => b.trim().split('\n').slice(2).join('\n')).filter(Boolean);
      expect(cues, f).toEqual(captionKeys(step).map((k) => t(locale, k)));
    }
  });
});

describe('Guide · where it is reached', () => {
  it('Today\'s "finish setting up" line', () => {
    expect(src('src/api/web/operations.ts')).toContain('goLiveDoor(locale)');   // D1: one door to the one list
    expect(src('src/api/web/operations.ts')).not.toContain("t(locale, 'guide.watch')");
  });
});

describe('Phase 9 (today-onboarding-new-09, new-08) · every step recorded in five languages, at two widths', () => {
  it('each step has its desktop and phone recordings, captions and stills, in every language', () => {
    for (const l of LOCALES) for (const step of SETUP_STEPS) for (const n of [`${step}.${l}`, `${step}.${l}.phone`]) {
      for (const ext of ['webm', 'vtt', 'jpg']) expect(guideFileAt(`${n}.${ext}`), `${n}.${ext}`).not.toBeNull();
    }
  });
  it('a phone plays its own recording; a wide screen the other', () => {
    const css = src('src/api/web/layout.ts');
    expect(css).toContain('.guide-video.narrow { display:none; }');
    expect(css).toContain('@media (max-width: 560px) { .guide-video.wide { display:none; } .guide-video.narrow { display:block; } }');
  });
});
