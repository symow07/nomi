import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEP_LINK } from '../../src/api/web/onboarding.js';
import { renderGuide, captionKeys, WRITTEN_PATH_STEPS } from '../../src/api/web/guide.js';
import { SETTINGS_MOVES } from '../../src/api/web/settingsNavigation.js';
import { SETUP_STEPS } from '../../src/db/setup.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Jury fix D2 (SELLER-1, SELLER-10, DESIGN-4, AGENT-37): every setup step opens its own form directly, at an address
 * that answers itself (none of the app's permanent moves), and no step is explained by a written menu path.
 */
const app = readFileSync(new URL('../../src/api/web/app.ts', import.meta.url), 'utf8');
const MOVED: ReadonlySet<string> = new Set([
  ...[...app.matchAll(/app\.get\('([^'*:]+)',\s*movedPage\(/g)].map((m) => m[1]!),
  ...Object.keys(SETTINGS_MOVES),
]);

const SOURCES = ['guide.ts', 'onboarding.ts', 'pilot.ts', 'factory.ts', 'ready.ts', 'billing.ts']
  .map((f) => [f, readFileSync(new URL(`../../src/api/web/${f}`, import.meta.url), 'utf8')] as const);

describe('D2 · each setup step opens its own form', () => {
  it('the moved-address list is read (the guard is not empty)', () => {
    for (const a of ['/app/onboarding', '/app/knowledge', '/app/sandbox', '/app/settings/setup']) expect(MOVED.has(a), a).toBe(true);
  });
  it('every step\'s door is an address that is not a permanent move', () => {
    for (const s of SETUP_STEPS) expect(MOVED.has(STEP_LINK[s].split(/[?#]/)[0]!), `${s} → ${STEP_LINK[s]}`).toBe(false);
    expect(STEP_LINK.products).toBe('/app/products/add');
    expect(STEP_LINK.name).toBe('/app/settings/assistant/name');
  });
  it('the setup pages name no moved address as a link', () => {
    for (const [file, src] of SOURCES) {
      for (const m of src.matchAll(/(?:deeper\(|href="|stateNext\(|:\s*)'?(\/app\/[a-z0-9/_-]*)['"#?]/g)) {
        expect(MOVED.has(m[1]!), `${file}: ${m[1]}`).toBe(false);
      }
    }
  });
  it('no written menu path on Getting started, in any language', () => {
    for (const l of LOCALES) {
      const html = renderGuide({ steps: [], next: 'profile' }, l, 'Lily');
      for (const step of WRITTEN_PATH_STEPS) expect(html, `${l} ${step}`).not.toContain(esc(t(l, captionKeys(step)[0]!, { name: 'Lily' })));
      expect(html, l).toContain(`data-first-step href="${STEP_LINK.profile}"`);
    }
  });
});
