import { clearRungFor } from '../db/ramp.js';
import { sql } from 'kysely';
import { isLevelCapability, modesFor, type AutonomyLevel } from '../core/conversation/autonomyLevel.js';
import { withTenantTx, type Db, type Tx } from '../db/client.js';
import { parseBusinessId } from '../core/types/ids.js';
import type { Capability } from '../core/conversation/autonomy.js';
import type { CapabilityEvidence, DemotionAction, DemotionDecision } from '../core/trust/evidence.js';

/**
 * M9.6 — the ONE capability-authority service, reusing the existing tables
 * (autonomy_policy + capability_events). Promote/revoke are the M5 model
 * "autonomy is granted, never taken" finally wired to an owner action — not
 * a second trust system. The same insert pattern as applyOwnerCommand's 收回.
 *
 * loadCapabilityEvidence derives CapabilityEvidence from existing rows
 * (drafts + spot_checks) so promotionDecision can gate the "增加职责" offer —
 * no invented metrics.
 */

/**
 * M34.9 — FRESH EVIDENCE ONLY.
 *
 * After an automatic demotion, re-promotion must be earned again from scratch:
 * every count below is filtered to work done SINCE the most recent demotion of
 * that capability. The stricter of the two defensible readings — the other was
 * to reset only the spot-check counters — because a capability demoted for
 * inventing a number should not be re-promoted on the strength of the fifteen
 * approvals that preceded the invention. `evidence.ts` already says it: "a
 * policy violation zeroes the case — trust restarts from evidence, not apology".
 *
 * Nothing is deleted to achieve it. The demotion row in `capability_events` is
 * the watermark, so the history stays intact and the rule is a WHERE clause —
 * which also means the app role never needs a DELETE it does not have.
 */
export async function demotedSince(tx: Tx, capability: string): Promise<Date | null> {
  // R1 (fix 4) — only the SYSTEM's demotions reset the window. The owner's
  // step-downs and revokes wrote 'pause' too, and a revoke wrote it even on a
  // capability already in draft: stepping down reset the evidence, stepping up
  // never did. R1 (fix 6) — and the business is named, not left to row security.
  const r = await sql<{ at: Date | null }>`
    select max(at) as at from capability_events
     where business_id = current_business_id() and capability = ${capability}
       and action in ('pause', 'return_to_learning', 'withdraw')
       and actor = 'system_self_demoted'`.execute(tx);
  return r.rows[0]?.at ?? null;
}

export async function loadCapabilityEvidence(tx: Tx, capability: string): Promise<CapabilityEvidence> {
  // THE RUSH (2026-12-11) — one round trip instead of five: Today asks this once per capability, and the five
  // separate queries were 30 of the page's ~240. The same counts, each from the same watermark: the last time the
  // capability demoted itself (`demotedSince`), or the beginning of time when it never did.
  //
  // Guard violations: was hardcoded 0, which meant demotionDecision could never see the one thing it treats as fatal.
  // R1 (fix 3) — only a trip on the FINAL reply: a reply caught and rewritten clean was the guard working, not
  // evidence against her. An event from before R1 carries no `final` and is counted, as it always was.
  const r = (await sql<{
    handled: number; approved: number; edited: number; recent: number;
    passed: number; failed: number; serious: number; days: number; violations: number;
  }>`
    with w as (
      select coalesce((select max(at) from capability_events
                        where business_id = current_business_id() and capability = ${capability}
                          and action in ('pause', 'return_to_learning', 'withdraw')
                          and actor = 'system_self_demoted'), 'epoch'::timestamptz) as since
    )
    select d.handled, d.approved, d.edited, d.recent, s.passed, s.failed, s.serious, a.days, v.violations
      from w
      cross join lateral (
        select count(*) filter (where status in ('approved','edited'))::int as handled,
               count(*) filter (where status = 'approved')::int as approved,
               count(*) filter (where status = 'edited')::int as edited,
               count(*) filter (where status = 'edited' and decided_at >= now() - interval '7 days')::int as recent
          from drafts where business_id = current_business_id() and capability = ${capability} and decided_at >= w.since) d
      cross join lateral (
        select count(*) filter (where verdict = 'correct')::int as passed,
               count(*) filter (where verdict = 'needs_improvement')::int as failed,
               count(*) filter (where verdict = 'serious')::int as serious
          from spot_checks where business_id = current_business_id() and capability = ${capability} and answered_at >= w.since) s
      cross join lateral (
        select coalesce(floor(extract(epoch from now() - min(created_at)) / 86400), 0)::int as days
          from drafts where business_id = current_business_id() and capability = ${capability} and created_at >= w.since) a
      cross join lateral (
        select count(*)::int as violations from conversation_events
         where business_id = current_business_id()
           and type = 'guard_violation' and payload->>'capability' = ${capability}
           and coalesce(payload->>'final', 'true') = 'true'
           and created_at >= w.since) v`.execute(tx)).rows[0]!;

  return {
    capability: capability as Capability,
    handled: r.handled, approvedNoEdit: r.approved, edited: r.edited,
    spotChecksPassed: r.passed, spotChecksFailed: r.failed, spotChecksSerious: r.serious,
    policyViolations: r.violations, hallucinationAttempts: 0,
    daysSupervised: r.days, recentCorrections: r.recent, trainingExamples: r.edited,
  };
}

/** confirm_order is permanently the owner's — never promotable. */
export const NON_PROMOTABLE: readonly string[] = ['confirm_order'];

/** Neutral result code (ADR-0008); the route localizes the flash. */
export type CapabilityFlash = 'promoted' | 'revoked' | 'confirm_order_blocked' | 'failed';

async function changeMode(
  db: Db, businessIdRaw: string, capability: string,
  toMode: 'auto' | 'draft', action: string, reason: string, actor: string,
): Promise<{ ok: boolean; code: CapabilityFlash }> {
  if (NON_PROMOTABLE.includes(capability) && toMode === 'auto') {
    return { ok: false, code: 'confirm_order_blocked' };
  }
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, code: 'failed' };
  await withTenantTx(db, bid.value, async (tx) => {
    const cur = (await sql<{ mode: string }>`
      select mode from autonomy_policy where business_id = ${bid.value} and capability = ${capability}`.execute(tx)).rows[0];
    const fromMode = cur?.mode === 'auto' ? 'auto' : 'draft';
    await sql`
      insert into autonomy_policy (business_id, capability, mode) values (${bid.value}, ${capability}, ${toMode})
      on conflict (business_id, capability) do update set mode = ${toMode}, updated_at = now()`.execute(tx);
    await sql`
      insert into capability_events (business_id, capability, action, from_mode, to_mode, reasons, actor)
      values (${bid.value}, ${capability}, ${action}, ${fromMode}, ${toMode}, array[${reason}], ${actor})`.execute(tx);
    // 0163 — the owner granting it is the owner deciding: a withdrawal in one language goes with the grant.
    if (toMode === 'auto') await liftWithdrawals(tx, bid.value, [capability], actor);
  });
  return { ok: true, code: toMode === 'auto' ? 'promoted' : 'revoked' };
}

/**
 * T1 — the owner chose a LEVEL. Every capability is moved to the mode that
 * level means, in one transaction, and only the ones that actually change are
 * written to the record — with their own reason, so the history can tell "she
 * earned it" from "he decided it". `confirm_order` is never touched.
 */
export async function chooseAutonomyLevel(
  db: Db, businessIdRaw: string, level: AutonomyLevel, actor: string,
): Promise<{ ok: boolean; changed: number }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, changed: 0 };
  // B12 — `order_status` is switched on its own: a level neither grants nor takes it.
  const want = Object.fromEntries(Object.entries(modesFor(level)).filter(([c]) => isLevelCapability(c)));
  const changed = await withTenantTx(db, bid.value, async (tx) => {
    const rows = (await sql<{ capability: string; mode: string }>`
      select capability, mode from autonomy_policy where business_id = ${bid.value}`.execute(tx)).rows;
    const now = new Map(rows.map((r) => [r.capability, r.mode === 'auto' ? 'auto' as const : 'draft' as const]));
    let n = 0;
    for (const [capability, toMode] of Object.entries(want)) {
      if (NON_PROMOTABLE.includes(capability)) continue;
      const fromMode = now.get(capability) ?? 'draft';
      if (fromMode === toMode) continue;
      await sql`
        insert into autonomy_policy (business_id, capability, mode) values (${bid.value}, ${capability}, ${toMode})
        on conflict (business_id, capability) do update set mode = ${toMode}, updated_at = now()`.execute(tx);
      await sql`
        insert into capability_events (business_id, capability, action, from_mode, to_mode, reasons, actor)
        values (${bid.value}, ${capability}, ${toMode === 'auto' ? 'promote' : 'pause'}, ${fromMode}, ${toMode},
                array[${`owner_chose_${level}`}], ${actor})`.execute(tx);
      n++;
    }
    // 0163 — choosing a level, even the one already chosen, is the owner deciding again: a capability the
    // level lets go alone goes alone again in the languages it was withdrawn from.
    await liftWithdrawals(tx, bid.value,
      Object.entries(want).filter(([c, m]) => m === 'auto' && !NON_PROMOTABLE.includes(c)).map(([c]) => c), actor);
    // R5 (0109) — the level itself, so the page can name it beside what is in
    // force when the system's own demotions have moved things since.
    await sql`update businesses set autonomy_level_chosen = ${level}, autonomy_level_chosen_at = now()
               where id = ${bid.value}`.execute(tx);
    return n;
  });
  return { ok: true, changed };
}

export const promoteCapability = (db: Db, biz: string, cap: string, actor: string) =>
  changeMode(db, biz, cap, 'auto', 'promote', 'owner_granted', actor);
export const revokeCapability = (db: Db, biz: string, cap: string, actor: string) =>
  changeMode(db, biz, cap, 'draft', 'pause', 'owner_revoked', actor);

/**
 * M34.9 — she demotes HERSELF.
 *
 * TRUST-PLAYBOOK.md described this and nothing implemented it: "any guard fires
 * in auto mode → that capability drops to draft", announced. Until M34.7 it was
 * harmless, because nothing could be promoted and so nothing could need
 * demoting. Promotion works now, and a ladder that only goes up is not
 * reversible autonomy — it is autonomy with the brakes described in a document.
 *
 * MONOTONE IN THE SAFE DIRECTION, structurally: `toMode` is the literal
 * 'draft'. There is no branch, no parameter and no evidence value that lets this
 * function grant authority. That is the same shape as `effectiveMode`, and it is
 * why demotion can run automatically while promotion still waits for the owner.
 *
 * Runs INSIDE the caller's transaction: the demotion and the thing that caused
 * it commit together or not at all. A guard violation recorded without the
 * demotion it triggered would be the worst of both.
 */
export async function autoDemote(
  tx: Tx,
  businessId: string,
  capability: string,
  decision: DemotionDecision,
  evidence: CapabilityEvidence,
  /** 0163 — the language the failure happened in: the step back is narrowed to it (`withdrawLanguage`). */
  language: string | null = null,
): Promise<{ demoted: boolean; action: DemotionAction }> {
  if (language) return withdrawLanguage(tx, businessId, capability, language, decision, evidence);
  if (decision.action === 'none') return { demoted: false, action: 'none' };

  // Only a capability currently in auto can be demoted. A draft capability is
  // already at the floor, and writing an event that changes nothing would put
  // noise in the one timeline the owner reads to understand her.
  const cur = (await sql<{ mode: string }>`
    select mode from autonomy_policy
     where business_id = ${businessId}::uuid and capability = ${capability}`.execute(tx)).rows[0];
  if (cur?.mode !== 'auto') return { demoted: false, action: 'none' };

  await sql`
    update autonomy_policy set mode = 'draft', updated_at = now()
     where business_id = ${businessId}::uuid and capability = ${capability}`.execute(tx);
  await sql`
    insert into capability_events (business_id, capability, action, from_mode, to_mode, reasons, evidence, actor)
    values (${businessId}::uuid, ${capability}, ${decision.action}, 'auto', 'draft',
            ${sql.raw(`array[${decision.reasons.map((r) => `'${r}'`).join(',') || `''`}]::text[]`)},
            ${JSON.stringify(evidence)}::jsonb, 'system_self_demoted')`.execute(tx);
  // R2 (0106) — the rung this capability belongs to is earned again, from
  // fresh evidence, on a workspace that signed itself up.
  await clearRungFor(tx, businessId, capability);
  return { demoted: true, action: decision.action };
}

/**
 * 0163 — the same step back, NARROWED TO ONE LANGUAGE (the owner, 2026-10-15:
 * "Narrow it to the language it happened in"). A reply kept in Arabic that
 * failed its guards withdraws the capability for Arabic only: `autonomy_policy`
 * stays as the owner set it, and the send decision reads the withdrawal
 * (`withdrawnIn`). Monotone like `autoDemote`: it only ever takes authority
 * away, and only from a capability the owner put in auto.
 *
 * A second failure in a language already withdrawn writes nothing (one open
 * row per capability and language). The rung is cleared as before — the
 * owner: "leave the earned-rung part alone for now".
 */
async function withdrawLanguage(
  tx: Tx,
  businessId: string,
  capability: string,
  language: string,
  decision: DemotionDecision,
  evidence: CapabilityEvidence,
): Promise<{ demoted: boolean; action: DemotionAction }> {
  if (decision.action === 'none') return { demoted: false, action: 'none' };
  const cur = (await sql<{ mode: string }>`
    select mode from autonomy_policy
     where business_id = ${businessId}::uuid and capability = ${capability}`.execute(tx)).rows[0];
  if (cur?.mode !== 'auto') return { demoted: false, action: 'none' };

  const opened = (await sql<{ id: string }>`
    insert into language_withdrawals (business_id, capability, language, reasons)
    values (${businessId}::uuid, ${capability}, ${language},
            ${[...decision.reasons]}::text[])
    on conflict (business_id, capability, language) where lifted_at is null do nothing
    returning id::text as id`.execute(tx)).rows[0];
  if (!opened) return { demoted: false, action: 'none' };

  await sql`
    insert into capability_events (business_id, capability, action, from_mode, to_mode, reasons, evidence, actor, language)
    values (${businessId}::uuid, ${capability}, ${decision.action}, 'auto', 'draft',
            ${[...decision.reasons]}::text[],
            ${JSON.stringify(evidence)}::jsonb, 'system_self_demoted', ${language})`.execute(tx);
  await clearRungFor(tx, businessId, capability);
  return { demoted: true, action: decision.action };
}

/** 0163 — the owner chose again: each open withdrawal of these capabilities is lifted, by them. */
export async function liftWithdrawals(tx: Tx, businessId: string, capabilities: readonly string[], actor: string): Promise<number> {
  if (capabilities.length === 0) return 0;
  const r = await sql`
    update language_withdrawals set lifted_at = now(), lifted_by = ${actor}
     where business_id = ${businessId}::uuid and lifted_at is null
       and capability = any(${[...capabilities]}::text[])`.execute(tx);
  return Number(r.numAffectedRows ?? 0);
}
