import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import { readFileSync } from 'node:fs';
import { renderOwnerAlert } from '../../src/pipeline/notify.js';
// @ts-expect-error — the operator tool, plain JS on purpose (tools/ is not type-checked).
import { FORCE_DRAFT_CAPABILITIES, OPERATOR_FLAGS } from '../../tools/lib/operator.mjs';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * G7 — the operator's controls. Over Postgres, production's composition and
 * a recorded Graph: tests/integration/g7-operator.test.ts.
 */

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('G7 · stop new connections (KS6\'s flag)', () => {
  it('every step of connecting asks it first: Meta\'s start, its callback, the Page choice, and WhatsApp', () => {
    const app = webAppSource();
    // KS6 (0115) — the same question now also asks for the operator's approval of a first connection.
    // WA (0120) — and her own WhatsApp number's three steps: start, callback, the number chosen.
    expect(app.match(/const refused = await connectionRefusal\(s\.businessId\);\n    if \(refused\) return channelsFlash\(reply, refused\);/g)).toHaveLength(6);
    // Phase 9 — a refused connection lands on the channels' home, where the approval card is.
    // 4.1 fix D3 — and the mailbox's start and callback, the chat page and Telegram on, WhatsApp's reconnect: 2 + 5.
    // Every door is walked by tests/parity/connect-doors.test.ts.
    expect(app.match(/if \(refused\) return flashTo\(reply, CHANNELS_HOME, refused\);/g)).toHaveLength(7);
    expect(app).toContain("return gate === 'stopped' ? 'connect.flash.paused'");
  });
  for (const l of LOCALES) {
    it(`${l} · the refusal says nothing was connected and that what is connected keeps working`, () => {
      expect(t(l, 'connect.flash.paused')).not.toBe('connect.flash.paused');
    });
  }
});

describe('G7 · suspend (KS2, KS3)', () => {
  it('marks the Page refused and never archives it — an archived Page falls back to the installation\'s own', () => {
    const op = src('tools/lib/operator.mjs');
    const suspend = op.slice(op.indexOf('export async function suspendWorkspace'), op.indexOf('export async function restoreWorkspace'));
    expect(suspend).toContain("set needs_attention_at = now(), last_error = 'refused'");
    expect(suspend).not.toMatch(/archived_at\s*=/);
    expect(src('src/main.ts')).toContain('if (account.needsAttention) return {};');
  });
  it('the installation\'s own workspace and practice copies are never suspended', () => {
    const op = src('tools/lib/operator.mjs');
    expect(op).toContain("if (w.practiceOf) return { ok: false, why: 'practice_copy' };");
    expect(op).toContain("if (input.installationId && w.id === input.installationId) return { ok: false, why: 'installation' };");
  });
});

describe('G7 · the flags (KS4)', () => {
  it('force_draft is one row per capability but confirm_order, which always drafts', () => {
    expect([...(FORCE_DRAFT_CAPABILITIES as string[])].sort()).toEqual(['follow_up', 'greet', 'negotiate', 'qualify', 'quote', 'recommend']);
    // RET's `retention` is retired (0126): tests/parity/ret-retention.test.ts.
    expect(OPERATOR_FLAGS).toEqual(['global_silence', 'force_draft', 'connections_off', 'practice_off', 'approve_connections', 'billing_required', 'disclose_first']);
  });
  for (const l of LOCALES) {
    it(`${l} · the daily list says which switch is still on, for whom, since when`, () => {
      const text = renderOwnerAlert(l, 'signup_digest', null, {
        signups: [], flags: [{ flag: 'connections_off', business: null, since: new Date('2026-10-01T06:00:00Z') }],
      });
      expect(text.split('\n')).toHaveLength(2);
      expect(text).toContain('connections_off');
      expect(text).toContain(t(l, 'notify.signup_digest.everyone'));
    });
  }
});

describe('G7 · the tools', () => {
  it('each needs the admin URL from the environment, refuses a role row security filters, and is a dry run until --yes', () => {
    for (const tool of ['suspend-workspace.mjs', 'ops-flags.mjs', 'workspaces.mjs']) {
      const s = src(`tools/${tool}`);
      expect(s, tool).toContain("process.env['MIGRATE_DATABASE_URL']");
      expect(s, tool).toContain('await requireAdmin(client);');
      expect(s, tool).toContain("has('--yes')");
    }
  });
});
