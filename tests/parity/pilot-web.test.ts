import { describe, it, expect } from 'vitest';
import {
  renderPilotReadiness, renderPilotRunbook, renderPilotScreen, renderPilotTechnical,
  type PilotReadiness, type PilotRunbook, type PilotFeedback,
} from '../../src/api/web/pilot.js';
import { type OperationsSnapshot } from '../../src/api/web/operations.js';
import { readDeployment } from '../../src/api/web/deployment.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';

const NOW = new Date('2026-08-01T10:00:00Z');

const pr = (over: Partial<PilotReadiness> = {}): PilotReadiness => ({
  detected: { profile: true, products: true, priceRules: true, knowledge: true, claims: false, sandbox: false, channel: false },
  attest: { backupTestedAt: null, secretsRotatedAt: null, ownerReadyAt: null, assistantNamedAt: null },
  assistantName: 'Lily',
  validation: { at: null, pass: null, total: null },
  backupVerifiedAt: null,
  readyToLaunch: false,
  ...over,
});

describe('M15.1 · pilot readiness hub (localized renderer)', () => {
  it('detected items: ✓ badged "Verified by system"; ○ shows a blocker + deep link, in en/zh/ar', () => {
    for (const l of LOCALES) {
      const html = renderPilotReadiness(pr(), l, null);
      expect(html).toContain(t(l, 'pilot.title'));
      expect(html).toContain(t(l, 'pilot.verifiedBySystem'));   // profile/products/knowledge are ✓
      expect(html).toContain(t(l, 'pilot.item.profile'));
      // claims is ○ → blocker + the surface link + "we have none" attest
      expect(html).toContain(t(l, 'pilot.blocker.claims'));
      // D2 (jury fix, SELLER-10) — the certifications row opens the question that holds them.
      expect(html).toContain('href="/app/settings/business/selling/certifications"');
      expect(html).toContain('value="claims_reviewed"');
    }
  });

  it('owner attestations: ○ offers Confirm; ✓ shows "Confirmed by you"', () => {
    const none = renderPilotReadiness(pr(), 'en', null);
    expect(none).toContain('action="/app/onboarding/attest"');
    expect(none).toContain('value="owner_ready"');
    expect(none).toContain(t('en', 'pilot.attest.confirm'));

    const done = renderPilotReadiness(pr({ attest: { backupTestedAt: NOW, secretsRotatedAt: NOW, ownerReadyAt: NOW, assistantNamedAt: NOW } }), 'en', null);
    expect(done).toContain(t('en', 'pilot.confirmedByOwner'));   // "Confirmed by you"
    expect(done).not.toContain('value="owner_ready"');            // no confirm button once done
  });

  it('phase 9 · backups and keys are Nomi\'s: one row, no button, "checked" once both are stamped', () => {
    for (const l of LOCALES) {
      const none = renderPilotReadiness(pr(), l, null);
      expect(none, l).toContain(t(l, 'pilot.nomiChecks'));
      expect(none, l).toContain(t(l, 'pilot.nomiChecks.todo'));
      expect(none, l).not.toMatch(/value="(backup_tested|secrets_rotated)"/);
    }
    const half = renderPilotReadiness(pr({ attest: { backupTestedAt: NOW, secretsRotatedAt: null, ownerReadyAt: null, assistantNamedAt: null } }), 'en', null);
    expect(half).toContain(t('en', 'pilot.nomiChecks.todo'));
    // a scheduled backup's passed drill counts as tested
    const both = renderPilotReadiness(pr({ backupVerifiedAt: NOW, attest: { backupTestedAt: null, secretsRotatedAt: NOW, ownerReadyAt: null, assistantNamedAt: null } }), 'en', null);
    expect(both).not.toContain(t('en', 'pilot.nomiChecks.todo'));
    expect(both).toContain(t('en', 'pilot.verifiedBySystem'));
  });

  it('sandbox validation: run button + result, and it drives the Sandbox ✓', () => {
    const never = renderPilotReadiness(pr(), 'en', null);
    expect(never).toContain('action="/app/onboarding/validate"');
    expect(never).toContain(t('en', 'pilot.validate.never'));

    const ran = renderPilotReadiness(pr({ detected: { profile: true, products: true, priceRules: true, knowledge: true, claims: true, sandbox: true, channel: false }, validation: { at: NOW, pass: 23, total: 23 } }), 'en', null);
    expect(ran).toContain('23/23');
    expect(ran).toContain(t('en', 'pilot.verifiedBySystem'));   // sandbox now ✓
  });

  it('verdict: ready vs not-ready; channel stays honest; never a percentage', () => {
    const notReady = renderPilotReadiness(pr(), 'en', null);
    // The text audit (2026-11-26): what is left is named, each open item of the owner's, and Nomi's own checks are not among them.
    const line = /<p class="verdict">[\s\S]*?<\/p>/.exec(notReady)![0];
    expect(line).toContain('Left before going live: ');
    for (const k of ['pilot.item.claims', 'pilot.item.channel', 'pilot.item.sandbox', 'pilot.attest.assistant_named', 'pilot.attest.owner_ready'] as const) expect(line, k).toContain(t('en', k));
    expect(line).not.toContain(t('en', 'pilot.item.profile'));
    expect(line).not.toContain(t('en', 'pilot.nomiChecks'));
    expect(notReady).not.toContain(t('en', 'pilot.notReady'));
    expect(notReady).toContain(t('en', 'pilot.blocker.channel'));   // Phase 4b: any channel buyers write to

    const ready = renderPilotReadiness(pr({
      detected: { profile: true, products: true, priceRules: true, knowledge: true, claims: true, sandbox: true, channel: false },
      attest: { backupTestedAt: NOW, secretsRotatedAt: NOW, ownerReadyAt: NOW, assistantNamedAt: NOW },
      readyToLaunch: true,
    }), 'en', null);
    expect(ready).toContain(t('en', 'pilot.allReady'));

    for (const l of LOCALES) expect(renderPilotReadiness(pr(), l, null)).not.toMatch(/\d+\s*%/);
  });
});

// ── M16.2d — the full operations runbook (before / during / practice / after) ─
const snap = (over: Partial<OperationsSnapshot> = {}): OperationsSnapshot => ({
  range: 'week',
  attention: { pendingApprovals: 2, handoffs: 1, ownerHandling: 0, blockedMessages: 0 },
  activity: { handled: 4, draftsCreated: 3, corrections: 1 },
  knowledge: { openGaps: 2, recentCorrections: 1, recentlyTaught: 3 },
  budget: null,
  channel: { status: 'not_connected', provider: 'disabled' },
  hasAttention: true,
  ...over,
});
const rb = (over: Partial<PilotRunbook> = {}): PilotRunbook => ({
  readiness: pr(),
  operations: snap(),
  rehearsal: {
    available: true,
    done: { takeover: true, ownerReply: false, resume: false, knowledgeCorrection: true, validationPassed: false },
    completed: 2, total: 5,
  },
  reliability: { stuckOutbound: 0, oldestQueuedAt: null },
  ...over,
});

describe('M16.2d · pilot operations runbook (localized renderer)', () => {
  // The warmth run, phase 9 (w4-today-setup-15) — the checklist, and the two screens a tap under it.
  const all = (r: PilotRunbook, l: Locale, f?: PilotFeedback): string =>
    renderPilotRunbook(r, l, null, f) + renderPilotScreen('practice', r, l) + renderPilotScreen('activity', r, l, f);
  it('renders all four phases (before / during / practice / after) in en/zh/ar', () => {
    for (const l of LOCALES) {
      const html = all(rb(), l);
      expect(html).toContain(t(l, 'pilot.title'));            // before launch (M15, reused)
      expect(html).toContain(t(l, 'runbook.during.title'));
      expect(html).toContain(t(l, 'runbook.practice.title'));
      expect(html).toContain(t(l, 'runbook.after.title'));
    }
  });

  it('during pilot: real counts + deep links into the owning surfaces', () => {
    const html = all(rb(), 'en');
    for (const href of ['/app/inbox', '/app/inbox?filter=pending', '/app/assistant/knowledge', '/app/analytics']) {
      expect(html).toContain(`href="${href}"`);
    }
    for (const n of ['>2<', '>1<', '>3<', '>4<']) expect(html).toContain(n);
  });

  it('during pilot: honest quiet state when the factory has no activity', () => {
    const quiet = snap({
      attention: { pendingApprovals: 0, handoffs: 0, ownerHandling: 0, blockedMessages: 0 },
      activity: { handled: 0, draftsCreated: 0, corrections: 0 },
      knowledge: { openGaps: 0, recentCorrections: 0, recentlyTaught: 0 },
      hasAttention: false,
    });
    const html = all(rb({ operations: quiet }), 'en');
    expect(html).toContain(t('en', 'runbook.during.quiet'));
    expect(html).not.toContain(t('en', 'ops.card.waiting'));   // no count rows in the quiet state
  });

  it('rehearsal progress: ✓ for practiced, ○ for not, under their own heading — no second n/total beside the nav\'s — and the sandbox link', () => {
    const html = all(rb(), 'en');
    // Phase 9 (w4-today-setup-17) — each item is a task, ✓ once Practice has seen it.
    expect(html).toContain(`<div class="pr done"><span class="mk"><span class="shape s-ok" aria-hidden="true"></span></span> <span class="lbl">${t('en', 'runbook.step.takeover')}</span>`);
    expect(html).toContain(`<div class="pr todo"><span class="mk dot todo"><span class="shape s-waiting" aria-hidden="true"></span></span> <span class="lbl">${t('en', 'runbook.step.reply')}</span>`);
    // Phase 9 (V1-124) — no "2/5" that means something else than the nav's count.
    expect(html).not.toContain('2/5');
    // P5 — every workspace practises on its own copy: the door is always there
    expect(html).toContain('href="/app/assistant/practice"');
  });

  it('after pilot: read-only review links, no new POST actions', () => {
    const html = all(rb(), 'en');
    expect(html).toContain(t('en', 'runbook.after.promotion'));
    expect(html).toContain(t('en', 'runbook.after.gaps'));
    expect(html).toContain('href="/app/settings/assistant"');
    // the after section adds only anchors — no <form> of its own
    const afterIdx = html.indexOf(t('en', 'runbook.after.title'));
    expect(html.slice(afterIdx)).not.toContain('<form');
  });

  it('no percentages anywhere', () => {
    for (const l of LOCALES) expect(all(rb(), l)).not.toMatch(/\d+\s*%/);
  });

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

  it('M17.1 deployment section is omitted entirely when not supplied — and never on Getting ready', () => {
    expect(renderPilotTechnical('en')).not.toContain(t('en', 'runbook.deploy.title'));
    expect(all(rb(), 'en')).not.toContain(t('en', 'runbook.deploy.title'));
  });

  it('M17.4 delivery health: honest all-clear when nothing is stuck', () => {
    for (const l of LOCALES) {
      const html = all(rb(), l);
      expect(html).toContain(t(l, 'ops.health.title'));
      expect(html).toContain(t(l, 'ops.health.ok'));
      expect(html).not.toContain(t(l, 'ops.health.stuck'));
    }
  });

  it('M17.4 delivery health: a real count + timestamp + the one action to take', () => {
    const stuck = rb({ reliability: { stuckOutbound: 3, oldestQueuedAt: NOW } });
    const html = all(stuck, 'en');
    expect(html).toContain(t('en', 'ops.health.stuck'));
    expect(html).toContain('>3<');                              // a real count
    expect(html).toContain(t('en', 'ops.health.oldest'));
    expect(html).toContain('href="/app/channels"');             // where to act
    expect(html).toContain(t('en', 'ops.health.whatToDo'));
    expect(html).not.toContain(t('en', 'ops.health.ok'));
    expect(html).not.toMatch(/\d+\s*%/);                        // never a percentage
  });

  it('M17.6 feedback: honest empty state before any buyer has talked', () => {
    const none: PilotFeedback = {
      range: 'month', handoffReasons: [], ownerActions: [], conversationsNeedingYou: 0,
      lastActivityAt: null, hasActivity: false,
    };
    for (const l of LOCALES) {
      const html = all(rb(), l, none);
      expect(html).toContain(t(l, 'feedback.title'));
      expect(html).toContain(t(l, 'feedback.none'));
    }
  });

  it('M17.6 feedback: recurring issues + owner actions as counts and dates only', () => {
    const f: PilotFeedback = {
      range: 'month',
      handoffReasons: [
        { kind: 'human_requested', count: 5, lastAt: NOW },
        { kind: 'complaint', count: 2, lastAt: NOW },
      ],
      ownerActions: [
        { kind: 'takeover', count: 7, lastAt: NOW },
        { kind: 'owner_reply', count: 4, lastAt: NOW },
      ],
      conversationsNeedingYou: 6, lastActivityAt: NOW, hasActivity: true,
    };
    const html = all(rb(), 'en', f);
    expect(html).toContain(t('en', 'feedback.reasons'));
    expect(html).toContain(t('en', 'takeover.reason.human_requested'));  // M16.1 wording reused
    expect(html).toContain('>5<'); expect(html).toContain('>2<');
    expect(html).toContain(t('en', 'feedback.actions'));
    expect(html).toContain(t('en', 'feedback.action.takeover'));
    expect(html).toContain('>7<');
    expect(html).not.toContain(t('en', 'feedback.none'));
    // counts and dates ONLY — never a judgement of how well the employee did
    expect(html).not.toMatch(/\d+\s*%/);
    for (const banned of ['score', 'rating', 'quality', 'performance', 'grade']) {
      expect(html.toLowerCase().includes(banned), banned).toBe(false);
    }
  });

  it('M17.6 feedback section is omitted when not supplied', () => {
    expect(all(rb(), 'en')).not.toContain(t('en', 'feedback.title'));
  });

  it('no score / grade / technical vocabulary — any locale', () => {
    for (const l of LOCALES) {
      const html = all(rb(), l).toLowerCase();
      for (const banned of ['confidence', 'score', 'grade', 'percentage', 'ranking', 'rating', 'model', 'webhook']) {
        expect(html.includes(banned), `${l}:${banned}`).toBe(false);
      }
      expect(new RegExp('\\bai\\b').test(html), `${l}:ai`).toBe(false);
    }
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
