import { sourceSection } from './source-section.js';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sameWords } from '../../src/db/ownerWords.js';

/**
 * R1 — the ramp's evidence, counted right. Over Postgres: tests/integration/r1-evidence.test.ts.
 */
const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('R1 · counted right', () => {
  it('1 · "as written" is after whitespace normalisation', () => {
    expect(sameWords('Which size  would\nyou like? ', 'Which size would you like?')).toBe(true);
    expect(sameWords('Which size?', 'Which colour?')).toBe(false);
  });
  // CHANGED BY DESIGN (the owner, on PR 346: "a genuine violation that was NOT cleanly rewritten must still withdraw
  // the capability"): the kept reply also failed when it could not be written without a gender and became a
  // hand-over (0158) — the event says so, and the same flag decides the demotion.
  it('3 · the guard event says whether the KEPT reply tripped — twice over, or gendered twice', () => {
    const turn = src('src/pipeline/turn.ts');
    expect(turn).toContain("const keptReplyFailed = r.hold === 'guards_failed_twice' || r.addressUnwritten;");
    expect(turn).toContain('final: keptReplyFailed,');
    expect(turn).toContain("if (policyMode === 'auto' && keptReplyFailed) {");
  });
  it('6 · every evidence query names the business, and the watermark is the system\'s demotion only', () => {
    const cap = src('src/pipeline/capability.ts');
    const body = sourceSection(cap, 'export async function demotedSince', 'export const NON_PROMOTABLE');
    // demotedSince, and the evidence's one query (2026-12-11: five round trips made one): its watermark and four counts.
    expect(body.match(/business_id = current_business_id\(\)/g)).toHaveLength(6);
    expect(body.match(/from (capability_events|drafts|spot_checks|conversation_events)\b/g)).toHaveLength(6);
    expect(body).toContain("and actor = 'system_self_demoted'");
  });
});
