import { describe, it, expect } from 'vitest';
import {
  renderPilotTechnical,
} from '../../src/api/web/pilot.js';
import { readDeployment } from '../../src/api/web/deployment.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';

describe('M16.2d · pilot operations runbook (localized renderer)', () => {

  it('M17.1 deployment section: real facts when reported, honest blank when not', () => {
    const info = readDeployment(
      { RAILWAY_GIT_COMMIT_SHA: 'abcdef1234567890', RAILWAY_GIT_BRANCH: 'main',
        RAILWAY_ENVIRONMENT_NAME: 'production', WHATSAPP_PROVIDER: 'disabled' } as NodeJS.ProcessEnv,
      new Date('2026-08-01T10:00:00Z'), 3600,
    );
    expect(info.commit).toBe('abcdef1');                 // short, not the full sha
    expect(info.startedAt.toISOString()).toBe('2026-08-01T09:00:00.000Z');

    // Phase 4b (F2/F4) — the build is the machine room's, one door from Getting ready.
    const html = renderPilotTechnical('en', { deployment: info });
    expect(html).toContain(t('en', 'runbook.deploy.title'));
    expect(html).toContain('abcdef1 · main');
    expect(html).toContain('production');
    expect(html).toContain(t('en', 'runbook.deploy.providerDisabled'));   // honest: messaging off

    // nothing reported by the host → "Not reported", never a guess
    const bare = readDeployment({} as NodeJS.ProcessEnv, new Date(), 0);
    expect(bare.commit).toBeNull();
    expect(bare.environment).toBe('local');
    expect(renderPilotTechnical('en', { deployment: bare })).toContain(t('en', 'runbook.deploy.unknown'));
  });
});

describe('Phase 9 · the runbook counts say what they count (V1-011, V1-120, V1-122)', () => {
  it('hand-offs and replies to review are two lines that add up to Today\'s "need you"; the window is named; no pilot talk', () => {
    for (const l of LOCALES) {
      expect(t(l, 'ops.card.waiting'), l).not.toBe(t(l, 'inbox.filter.pending'));
    }
    expect(t('en', 'runbook.during.title')).not.toMatch(/pilot/i);
    expect(t('en', 'runbook.during.quiet')).not.toMatch(/conversations have come in/);
    expect(t('en', 'runbook.during.activity', { name: 'Lily' })).toMatch(/this week/);
    expect(t('en', 'connect.mail.notHere')).not.toMatch(/installation|app\b/);
  });
});
