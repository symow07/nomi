import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { renderGuide, guideFileAt, captionKeys, CAPTIONS_PER_STEP } from '../../src/api/web/guide.js';
import { SETUP_STEPS, type SetupStep } from '../../src/db/setup.js';
import { STEP_LINK } from '../../src/api/web/onboarding.js';
import { messages, t } from '../../src/core/owner/i18n/messages.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * THE GUIDED PATH — the five setup steps in order, each with where it stands,
 * its door while it is not done, and its video with captions in the owner's
 * language — and the same words as text, so nothing is lost without the video.
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const half = { steps: SETUP_STEPS.map((step, i) => ({ step, done: i < 2 })), next: SETUP_STEPS[2]! };

describe('Guide · the page', () => {
  it('every step in order, with its state; a door only where it is not done; the next one marked', () => {
    const html = renderGuide(half, 'en', 'your assistant', () => false);
    let at = 0;
    for (const step of SETUP_STEPS) {
      const i = html.indexOf(`id="${step}"`, at);
      expect(i, step).toBeGreaterThan(at - 1);
      at = i;
    }
    expect(html.match(/class="pill ok"/g)).toHaveLength(2);
    expect(html).not.toContain(`href="${STEP_LINK.profile}"`);
    expect(html).toContain(`href="${STEP_LINK.name}"`);
    expect(html).toMatch(/class="guide-step next" id="name"/);
  });
  it('keeps textual instructions and never promotes an outdated recording', () => {
    for (const available of [() => false, () => true]) {
      const html = renderGuide(half, 'es', 'tu asistente', available);
      expect(html).not.toContain('<video');
      expect(html).not.toContain('/assets/guide/');
      // The text audit (2026-11-26): the words are under a step still to do; a finished step is its heading and its tick.
      expect(html).toContain(esc(t('es', 'guide.name.cap.2')));
      expect(html).not.toContain(esc(t('es', 'guide.products.cap.2')));
      expect(html.match(/<details class="gs-help"/g)).toHaveLength(3);
      expect(html).toContain('<details class="gs-help" open>');
      expect(html).toContain(`href="${STEP_LINK.name}"`);
    }
  });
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
  it('Setup\'s first row, and Today\'s "finish setting up" line', () => {
    // Phase 7 — a menu row now: the guide is Setup's first, with where setting up stands.
    expect(src('src/api/web/settings.ts')).toContain("menuRow({ href: '/app/get-started', icon: 'guide', label: t(locale, 'guide.title'),");
    expect(src('src/api/web/operations.ts')).toContain("deeper(`/app/get-started#${setup.next === 'name' ? 'step-name' : setup.next}`, t(locale, 'area1.setup.help'))");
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
