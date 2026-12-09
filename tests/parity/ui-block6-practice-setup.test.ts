// UI Block 6 · F38 — Practice and Getting started. Practice: the customer's box goes on with the conversation; the
// "Try this" sits above it (D12; the golden situations are CI's, not listed); the trust evidence (the newest turn's
// checks) is ONE short disclosure beside the box; Start over stays where it was, the same form and
// the same confirmation, drawn as a quiet secondary button. Getting started: progress is said once (how many of the
// five are done, the set-up times one press away), the next step is the one framed card with its instructions open,
// and the other steps are compact rows. Nothing a button does, and no confirmation, moved.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { renderSandbox, type SandboxView } from '../../src/api/web/sandbox.js';
import { esc } from '../../src/api/web/layout.js';
import { withoutIsolates } from './isolates.js';

const area = readFileSync(new URL('../../src/api/web/assistantAreaStyle.ts', import.meta.url), 'utf8');
const view = (over: Partial<SandboxView> = {}): SandboxView => ({
  hasConversation: true, conversationId: 'pc-1',
  messages: [{ direction: 'inbound', text: 'Do you have the rose lip oil?', isImage: false }],
  transcript: { earlier: null, older: false }, lastTurn: null, ownership: 'AI', ...over,
});
const TRY = { items: ['retail_price', 'discount_held', 'bot_answered', 'person_handoff', 'handed_over'] as const, seen: new Set<never>(), left: 50, limit: 50 };
const at = (h: string, s: string) => h.indexOf(s);

describe('UI Block 6 · F38 — Practice', () => {
  it('the box goes on with the conversation; D12 — "Try this" above it, and no list of the golden situations', () => {
    for (const l of LOCALES) {
      const html = renderSandbox(view(), l, { flash: null, tryThis: TRY });
      const compose = html.slice(at(html, 'id="compose"'), at(html, 'class="practice-trust"'));
      expect(at(html, 'class="timeline"'), l).toBeLessThan(at(html, 'id="try"'));
      expect(at(html, 'id="try"'), l).toBeLessThan(at(html, 'id="compose"'));
      expect(compose, l).toContain('action="/app/sandbox/message"');
      expect(html, l).not.toContain('action="/app/sandbox/scenario"');
      expect(at(compose, 'action="/app/sandbox/message"'), l).toBeLessThan(at(compose, 'class="practice-media"'));
      expect(html, l).not.toContain('practice-scenarios');
    }
  });

  it('the trust evidence is ONE disclosure beside the box: the newest turn only; the 41 fixed cases are not there (D12)', () => {
    for (const l of LOCALES) {
      const html = withoutIsolates(renderSandbox(view(), l, { flash: null }));
      expect(html, l).toContain(`<div class="sbx-pair">`);
      expect(html.match(/<details class="practice-trust">/g), l).toHaveLength(1);
      expect(html, l).toContain(`<details class="practice-trust"><summary>${esc(t(l, 'sandbox.trust.title'))}</summary>`);
      expect(html, l).toContain('class="card sbx-trust');
      expect(html, l).not.toContain('<ul class="pcases">');
      expect(html, l).not.toContain(esc(t(l, 'practice.scripted.title')));
      expect(html, l).not.toContain('class="card pchecks"');
    }
    const older = renderSandbox(view({ transcript: { earlier: null, older: true } }), 'en', { flash: null });
    expect(older).not.toContain('pchecks');
    expect(older).not.toContain('id="compose"');
    // The alignment audit (2026-12-09, F4): the disclosure sits under the box on every width, not alone in a right column.
    expect(area).not.toContain('grid-template-columns:minmax(0,2fr) minmax(0,1fr)');
    expect(area).toContain('.assistant-practice summary:focus-visible{outline:2px solid transparent;outline-offset:2px;box-shadow:0 0 12px 1px var(--color-focus-edge) !important;}');
  });

  it('Start over: the same form and confirmation where it was, drawn as a quiet secondary button; the situation is outlined', () => {
    for (const l of LOCALES) {
      const html = renderSandbox(view(), l, { flash: null });
      expect(html, l).toContain(`<div class="dhead spread sbx-log-h"><h2>${esc(t(l, 'inbox.detail.log'))}</h2><form method="post" action="/app/sandbox/reset" class="inline"><button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"`);
      expect(html, l).toContain(`data-confirm="${esc(t(l, 'sandbox.reset.confirm'))}"`);
      expect(html.split('class="btn send"').length - 1, l).toBe(1);
    }
    expect(area).toContain('.assistant-practice .sbx-log-h .btn.danger{border-color:var(--color-control-line);border-width:1px;font-weight:400;}');
    expect(area).not.toContain('.sbx-log-h .btn.danger{border-color:var(--color-ink);border-width:2px;}');
    expect(area).toContain('.assistant-practice .scenariobar .btn,.assistant-practice .mediabar .btn{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}');
  });
});

describe('UI Block 6 · F38 — Getting started', () => {

  it('every new label is in all five catalogues, the French its own', () => {
    for (const k of ['guide.progress', 'guide.progress.times'] as MessageKey[]) {
      for (const l of LOCALES) expect(t(l, k), `${l} ${k}`).not.toBe('');
      expect(t('fr', k)).not.toBe(t('en', k));
    }
  });
});
