import { loadReady, readyDone, readyTotal, readyComplete } from './ready.js';
import { zoneOf } from '../../db/zone.js';
import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { parseLocale, type Locale } from '../../core/owner/i18n/locale.js';
import { defaultAssistantName, validateAssistant } from '../../core/owner/assistants.js';
import { renameMainAssistant } from '../../db/assistants.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';

import { runAll } from '../../trust/harness.js';
import { SCENARIOS } from '../../trust/scenarios.js';
import { type RehearsalReport } from '../../trust/factoryRehearsal.js';
import type { TemplateState } from '../../core/channel/window.js';
import { type OperationsSnapshot, type Range } from './operations.js';
import { type DeploymentInfo } from './deployment.js';
import { costsDoor } from './costReport.js';
import { type MetaReadiness } from '../../core/channel/metaReadiness.js';
import { templateReadiness } from '../../core/channel/templateReadiness.js';
import { esc, todoMark } from './layout.js';
import { shape } from './marks.js';
import { anyConnected, connectedChannels } from '../../db/connectedChannels.js';
import { PROBLEM_SIGNAL_KINDS } from '../../core/scoring/signals.js';
import * as show from './values.js';

/**
 * M15.1 — Pilot Readiness Hub. Extends the M11.2 onboarding into a single
 * operational checklist for taking one factory to "ready employee".
 *
 * DETECTED items are live-derived from real data (profile/products/knowledge/
 * claims/channel + the sandbox validation result). OWNER-CONFIRMED items are
 * timestamped attestations for facts the app cannot observe (backup tested,
 * secrets rotated, owner ready). The UI keeps the two clearly apart:
 * "Verified by system" vs "Confirmed by owner". No scores, no percentages.
 */

export type DetectedKey =
  | 'profile' | 'products' | 'priceRules' | 'knowledge' | 'claims' | 'sandbox' | 'channel';
export type AttestKey = 'backup_tested' | 'secrets_rotated' | 'owner_ready' | 'claims_reviewed'
  | 'assistant_named';

const ATTEST_COL: Record<AttestKey, string> = {
  backup_tested: 'backup_tested_at', secrets_rotated: 'secrets_rotated_at',
  owner_ready: 'owner_ready_at', claims_reviewed: 'claims_reviewed_at',
  assistant_named: 'assistant_named_at',
};

export type PilotReadiness = {
  readonly detected: Record<DetectedKey, boolean>;
  readonly attest: {
    readonly backupTestedAt: Date | null; readonly secretsRotatedAt: Date | null;
    readonly ownerReadyAt: Date | null;
    /** When the owner confirmed what buyers will call her assistant. */
    readonly assistantNamedAt: Date | null;
  };
  readonly validation: { readonly at: Date | null; readonly pass: number | null; readonly total: number | null };
  /**
   * When the scheduled backup last restored cleanly in its own drill
   * (`backup_runs`, 0069). Checked for the owner, so "Backup tested" no longer
   * needs a tick by hand; the hand-made attestation still counts where it was
   * made before the job existed.
   */
  readonly backupVerifiedAt: Date | null;
  readonly readyToLaunch: boolean;   // everything but the channel (that's what launch turns on)
  /**
   * Jury fix D7 (SELLER-9) — factory certifications are asked of a factory only (kind `manufacturer`, or a workspace
   * with no kind, which keeps the old defaults): for everyone else they are not a step and never hold going live.
   */
  readonly certsAsked?: boolean;
  /**
   * G6 — a workspace that signed itself up. Its Getting ready shows only what
   * applies: "Ready for customers" (the Practice checklist) in place of the
   * installation's facts (backup, secrets) and the old fixed-scenario check.
   */
  readonly selfServe?: boolean;
  /** G6 — the Practice checklist, for a self-serve workspace: seen of total, and whether complete. */
  readonly ready?: { readonly done: number; readonly total: number; readonly complete: boolean } | null;
  /**
   * B16 — the same count for EVERY workspace (`loadReadiness`): Getting ready's Practice row and Going live say it
   * as Practice and Ready for customers do. Only a self-serve workspace is held to it (`ready`).
   */
  readonly practice?: { readonly done: number; readonly total: number; readonly complete: boolean };
  /**
   * What the box is pre-filled with: her stored name, or — before any row
   * exists — the one the signup locale would give her. A suggestion, not a
   * decision; `assistantNamedAt` records the decision.
   */
  readonly assistantName: string;
};

export async function loadPilotReadiness(db: Db, businessIdRaw: string): Promise<PilotReadiness> {
  const empty: PilotReadiness = {
    detected: { profile: false, products: false, priceRules: false, knowledge: false, claims: false, sandbox: false, channel: false },
    attest: { backupTestedAt: null, secretsRotatedAt: null, ownerReadyAt: null, assistantNamedAt: null },
    validation: { at: null, pass: null, total: null },
    backupVerifiedAt: null,
    readyToLaunch: false, certsAsked: true,
    selfServe: false, ready: null,
    assistantName: defaultAssistantName('en'),
  };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return empty;
  const B = bid.value;
  // G6 — the checklist, read before the transaction below (it opens its own).
  const selfServe = await withTenantTx(db, B, async (tx) => (await sql<{ s: boolean }>`
    select signed_up_at is not null as s from businesses where id = ${B}`.execute(tx)).rows[0]?.s ?? false);
  const rv = await loadReady(db, B);
  const practice = { done: readyDone(rv), total: readyTotal(rv), complete: readyComplete(rv) };
  const ready = selfServe ? practice : null;

  return withTenantTx(db, B, async (tx) => {
    const r = (await sql<{
      profile: boolean; products: boolean; price_rules: boolean; knowledge: boolean; claims: boolean; certs_asked: boolean;
      backup_tested_at: Date | null; secrets_rotated_at: Date | null; owner_ready_at: Date | null;
      assistant_named_at: Date | null; backup_verified_at: Date | null;
      assistant_name: string | null; owner_locale: string | null;
      last_validation_at: Date | null; last_validation_pass: number | null; last_validation_total: number | null;
    }>`
      with os as (select * from onboarding_state where business_id = ${B})
      select
        coalesce((select (description is not null and location is not null and (contact_email is not null or contact_phone is not null)) from businesses where id = ${B}), false) as profile,
        exists(select 1 from products where business_id = ${B} and is_active and price_usd_per_unit is not null) as products,
        -- M29 — has a HUMAN stated what she may never go below? A row is only
        -- ever written by savePriceRules; the importer used to fabricate one per
        -- product (floor = list price, no discount authority), so this check
        -- would have read true on a factory whose rules nobody had written.
        exists(select 1 from pricing_policy where business_id = ${B}) as price_rules,
        exists(select 1 from product_knowledge where business_id = ${B} and status = 'active' and source in ('owner_confirmed','owner_corrected')) as knowledge,
        (exists(select 1 from claims_policy where business_id = ${B} and allowed) or (select claims_reviewed_at from os) is not null) as claims,
        -- Jury fix D7 (SELLER-9): only a factory is asked for its certifications.
        coalesce((select coalesce(kind, 'manufacturer') = 'manufacturer' from businesses where id = ${B}), true) as certs_asked,
        (select backup_tested_at from os) as backup_tested_at,
        (select secrets_rotated_at from os) as secrets_rotated_at,
        (select owner_ready_at from os) as owner_ready_at,
        (select assistant_named_at from os) as assistant_named_at,
        -- Installation-wide, not tenant data: the newest scheduled backup that
        -- restored cleanly in its drill (0069).
        (select uploaded_at from backup_runs where drill_passed order by uploaded_at desc limit 1) as backup_verified_at,
        -- The name the box shows. The assistants table is the one source for
        -- it since A5; the locale default only fills a box nobody answered yet.
        (select a.name from assistants a
          where a.business_id = ${B} and a.is_default and a.archived_at is null limit 1) as assistant_name,
        (select owner_locale from businesses where id = ${B}) as owner_locale,
        (select last_validation_at from os) as last_validation_at,
        (select last_validation_pass from os) as last_validation_pass,
        (select last_validation_total from os) as last_validation_total
    `.execute(tx)).rows[0]!;

    // Same answer as Setup's channels step (`connectedChannels`): the two had
    // drifted once already — a rotated credential left readiness saying
    // "connected" while My factory's next step said "connect WhatsApp". Phase
    // 4b: any place a buyer writes counts, not WhatsApp alone.
    const channel = anyConnected(await connectedChannels(tx, B));

    const sandbox = r.last_validation_at !== null && r.last_validation_pass !== null
      && r.last_validation_total !== null && r.last_validation_pass === r.last_validation_total;

    const detected = { profile: r.profile, products: r.products, priceRules: r.price_rules,
      knowledge: r.knowledge, claims: r.claims || !r.certs_asked, sandbox, channel };
    const attest = { backupTestedAt: r.backup_tested_at, secretsRotatedAt: r.secrets_rotated_at,
      ownerReadyAt: r.owner_ready_at, assistantNamedAt: r.assistant_named_at };
    const backupVerifiedAt = r.backup_verified_at;
    // G6 — a self-serve workspace answers for what is its own: the Practice
    // checklist stands where the installation's facts and the fixed-scenario
    // check stood. A workspace the operator made is held to them as before.
    const readyToLaunch = detected.profile && detected.products && detected.priceRules
      && detected.knowledge && detected.claims
      && (ready
        ? ready.complete
        : detected.sandbox && (!!attest.backupTestedAt || !!backupVerifiedAt) && !!attest.secretsRotatedAt)
      && !!attest.ownerReadyAt && !!attest.assistantNamedAt;

    return {
      detected, attest, certsAsked: r.certs_asked,
      validation: { at: r.last_validation_at, pass: r.last_validation_pass, total: r.last_validation_total },
      backupVerifiedAt,
      readyToLaunch,
      selfServe, ready, practice,
      assistantName: r.assistant_name ?? defaultAssistantName(parseLocale(r.owner_locale ?? 'en') ?? 'en'),
    };
  });
}

/**
 * M16.2d — the Pilot Operations Runbook. A READ-ONLY composition that answers
 * the operator's whole-lifecycle questions (before / during / after) by reusing
 * existing read models — it duplicates no SQL and writes nothing:
 *   - before-launch readiness → loadPilotReadiness (M15)
 *   - during-pilot operations → loadOperationsSnapshot (M16.2a, which itself
 *     reuses loadKnowledgeOps + loadChannels)
 *   - rehearsal progress      → DERIVED from existing events, no progress table:
 *       takeover/ownerReply/resume ← the sandbox tenant's conversation_events
 *       knowledgeCorrection        ← the pilot tenant has an owner-corrected fact
 *       validationPassed           ← M15's stored validation, all scenarios pass
 * Everything is ✓/○ + real counts + timestamps. No scores, no percentages.
 */
export type RehearsalStep = 'takeover' | 'ownerReply' | 'resume' | 'knowledgeCorrection' | 'validationPassed';

/**
 * M17.4 — the one operational health fact an owner can act on: messages that
 * were accepted for sending but have not gone out. A plain COUNT of queued
 * outbound rows older than STUCK_AFTER_MINUTES, plus how long the oldest has
 * waited. Deliberately on the runbook, NOT the Operations Home — the Home
 * answers "what needs my attention today?", not "how is the plumbing?".
 */
export const STUCK_AFTER_MINUTES = 15;

export type Reliability = {
  readonly stuckOutbound: number;
  readonly oldestQueuedAt: Date | null;
  /** Phase 9 (V1-125) — replies that ever went out; absent, unknown (read as some). */
  readonly sent?: number;
};

export type PilotRunbook = {
  readonly readiness: PilotReadiness;       // before launch (M15)
  readonly operations: OperationsSnapshot;  // during pilot (M16.2a)
  readonly rehearsal: {
    readonly available: boolean;                       // the workspace has practised (its copy exists)
    readonly done: Record<RehearsalStep, boolean>;
    readonly completed: number;
    readonly total: number;
  };
  readonly reliability: Reliability;        // M17.4
};

/**
 * M17.6 — the pilot feedback loop: "what actually happened, and what keeps
 * happening?" Derived entirely from data the system already stores —
 * conversation_signals (why a human was needed) and conversation_events (what
 * the owner did). Counts and timestamps ONLY: no score, no rating, no judgement
 * of how well the employee performed. Recurring issues are simply the reasons
 * that occurred most often, in plain descending count order.
 */
export type FeedbackItem = {
  readonly kind: string;
  readonly count: number;
  readonly lastAt: Date | null;
};

export type PilotFeedback = {
  readonly range: Range;
  /** Why buyers needed a human, most frequent first — the recurring issues. */
  readonly handoffReasons: readonly FeedbackItem[];
  /** What the owner did: takeover / owner_reply / resume_ai / draft_resolved. */
  readonly ownerActions: readonly FeedbackItem[];
  /**
   * Nomi Phase B — DISTINCT conversations where a human actually stepped in:
   * the owner took the conversation over, or replied as themselves. Approving a
   * draft is NOT stepping in — under draft-first every reply is approved, so
   * counting those would say "12 of 12" every day and mean nothing. This counts
   * the exceptions, which is the whole point: predictable work is hers, the
   * exceptions are yours. A real COUNT(DISTINCT …), never a rate.
   */
  readonly conversationsNeedingYou: number;
  readonly lastActivityAt: Date | null;
  readonly hasActivity: boolean;
};


export async function loadPilotFeedback(
  db: Db, businessIdRaw: string, range: Range = 'month',
): Promise<PilotFeedback> {
  const empty: PilotFeedback = {
    range, handoffReasons: [], ownerActions: [], conversationsNeedingYou: 0,
    lastActivityAt: null, hasActivity: false,
  };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return empty;
  const B = bid.value;
  const unit = range === 'today' ? 'day' : range;

  return withTenantTx(db, B, async (tx) => {
    // TZ — the period starts in the workspace's own zone.
    const zone = await zoneOf(tx, B);
    const cutoff = (await sql<{ c: Date }>`
      select (date_trunc(${unit}, now() at time zone ${zone}) at time zone ${zone}) as c
    `.execute(tx)).rows[0]!.c;

    // Recurring issues: the stored PROBLEM signals, grouped. No classifier.
    // G2c — the kinds come from core. This list was a hand copy that never
    // learned 'audio_unheard', so a voice note she could not hear gated the
    // close and was missing from the one summary of why she was needed.
    const reasons = (await sql<{ kind: string; n: number; last_at: Date }>`
      select kind, count(*)::int as n, max(created_at) as last_at
        from conversation_signals
       where business_id = ${B} and created_at >= ${cutoff}
         and kind = any(${[...PROBLEM_SIGNAL_KINDS]}::text[])
       group by kind order by n desc, kind asc
    `.execute(tx)).rows;

    const actions = (await sql<{ type: string; n: number; last_at: Date }>`
      select type, count(*)::int as n, max(created_at) as last_at
        from conversation_events
       where business_id = ${B} and created_at >= ${cutoff}
         and type in ('takeover','owner_reply','resume_ai','draft_resolved')
       group by type order by n desc, type asc
    `.execute(tx)).rows;

    // Distinct conversations a human actually stepped into (see the type note).
    const needing = (await sql<{ n: number }>`
      select count(distinct conversation_id)::int as n
        from conversation_events
       where business_id = ${B} and created_at >= ${cutoff}
         and type in ('takeover', 'owner_reply')
    `.execute(tx)).rows[0]!.n;

    const handoffReasons = reasons.map((r): FeedbackItem => ({ kind: r.kind, count: r.n, lastAt: r.last_at }));
    const ownerActions = actions.map((r): FeedbackItem => ({ kind: r.type, count: r.n, lastAt: r.last_at }));
    const stamps = [...handoffReasons, ...ownerActions]
      .map((i) => i.lastAt).filter((d): d is Date => d !== null);
    const lastActivityAt = stamps.length
      ? stamps.reduce((a, b) => (a > b ? a : b))
      : null;

    return {
      range, handoffReasons, ownerActions, conversationsNeedingYou: needing, lastActivityAt,
      hasActivity: handoffReasons.length > 0 || ownerActions.length > 0,
    };
  });
}

/** Record an owner attestation (timestamp). Whitelisted column — never user input. */
export async function attest(db: Db, businessIdRaw: string, which: AttestKey): Promise<{ ok: boolean }> {
  const bid = parseBusinessId(businessIdRaw);
  const col = ATTEST_COL[which];
  if (!bid.ok || !col) return { ok: false };
  await withTenantTx(db, bid.value, (tx) => sql`
    insert into onboarding_state (business_id, ${sql.raw(col)}) values (${bid.value}, now())
    on conflict (business_id) do update set ${sql.raw(col)} = now(), updated_at = now()
  `.execute(tx));
  return { ok: true };
}

/** The two ways the one field she is asked for can be wrong. */
export type NameProblem = 'name_missing' | 'name_long';

/**
 * The assistant-name step: the name she settled on, and the attestation that
 * she settled on it, written together. Refused rather than trimmed to fit —
 * what a buyer reads should be what the owner typed.
 */
export async function nameAssistant(
  db: Db, businessIdRaw: string, raw: string, actor: string,
): Promise<{ ok: true } | { ok: false; problem: NameProblem }> {
  const bid = parseBusinessId(businessIdRaw);
  // Only the name is asked for, so only the name can be wrong: the role is
  // fixed and the note is empty, which is why the other two problems this
  // validator can report are unreachable here and have no sentence.
  const v = validateAssistant({ name: raw, role: 'sales', note: '', channels: [] });
  if (!v.ok) return { ok: false, problem: v.problem === 'name_long' ? 'name_long' : 'name_missing' };
  if (!bid.ok) return { ok: false, problem: 'name_missing' };
  await withTenantTx(db, bid.value, async (tx) => {
    await renameMainAssistant(tx, bid.value, v.value.name, actor);
    await sql`
      insert into onboarding_state (business_id, assistant_named_at) values (${bid.value}, now())
      on conflict (business_id) do update set assistant_named_at = now(), updated_at = now()
    `.execute(tx);
  });
  return { ok: true };
}

/**
 * Replay the M12.1 golden scenarios through the REAL engine (the promoted
 * harness — the same computeTurn/commitTurn the sandbox uses) and record the
 * summary. No per-scenario history yet.
 */
export async function runValidation(db: Db, businessIdRaw: string): Promise<{ pass: number; total: number }> {
  const bid = parseBusinessId(businessIdRaw);
  const report = await runAll(SCENARIOS);
  if (bid.ok) {
    await withTenantTx(db, bid.value, (tx) => sql`
      insert into onboarding_state (business_id, last_validation_at, last_validation_pass, last_validation_total)
      values (${bid.value}, now(), ${report.passed}, ${report.total})
      on conflict (business_id) do update set
        last_validation_at = now(), last_validation_pass = ${report.passed},
        last_validation_total = ${report.total}, updated_at = now()
    `.execute(tx));
  }
  return { pass: report.passed, total: report.total };
}

// ── renderer (pure, localized, escaped) ──────────────────────────────────────

/**
 * Phase 9 (today-onboarding-new-11) — a row's mark: ✓ done, or ○ still to do.
 * The warmth run's re-audit (w4-today-setup-06): an item of this checklist is
 * the owner's chore, not a customer waiting, so its ○ is the to-do mark in the
 * secondary ink (`todoMark`, `.dot.todo`), never magenta.
 */
const mk = (done: boolean): string => done ? `<span class="mk">${shape('ok')}</span>` : `<span class="mk dot todo">${shape('waiting')}</span>`;

/**
 * M17.1 — which build is running. Owner-authenticated only: the same facts are
 * deliberately NOT on /health, so a public probe cannot advertise the commit.
 * Anything the host does not report renders as "Not reported", never a guess.
 */
function deploymentSection(d: DeploymentInfo, locale: Locale, unauthoredPriceRules = 0): string {
  const unknown = t(locale, 'runbook.deploy.unknown');
  const row = (label: MessageKey, value: string) =>
    `<div class="rbrow"><span class="lbl">${esc(t(locale, label))}</span><b class="n mono">${esc(value)}</b></div>`;
  const version = d.commit ? (d.branch ? `${d.commit} · ${d.branch}` : d.commit) : unknown;
  const messaging = d.provider === 'disabled'
    ? t(locale, 'runbook.deploy.providerDisabled')
    : d.provider;
  return `<div class="block">
    <h2>${esc(t(locale, 'runbook.deploy.title'))}</h2>
    ${row('runbook.deploy.version', version)}
    ${row('runbook.deploy.environment', d.environment)}
    ${row('runbook.deploy.channelMode', messaging)}
    ${row('runbook.deploy.since', show.date(locale, d.startedAt))}
    ${d.ownerCodeStable ? '' : `<div class="ev">
      <div class="ev-d">${esc(t(locale, 'runbook.deploy.codeUnstable'))}</div>
    </div>`}
    ${d.credentialKeyStable ? '' : `<div class="ev">
      <div class="ev-d">${esc(t(locale, 'runbook.deploy.credentialKeyUnstable'))}</div>
    </div>`}
    ${unauthoredPriceRules === 0 ? '' : `<div class="ev">
      <div class="ev-d">${esc(t(locale, 'runbook.deploy.unauthoredPriceRules', { n: unauthoredPriceRules }))}</div>
    </div>`}
  </div>`;
}

/**
 * M17.2 — WhatsApp go-live preparation. READ-ONLY: it reports what is still
 * missing and switches nothing on. Credential VALUES never appear here — only
 * whether each one is set and correctly shaped.
 */
function metaSection(m: MetaReadiness, locale: Locale, templateState: TemplateState): string {
  const rows = m.credentials.map((c) => {
    const done = c.state === 'ok';
    return `<div class="pr ${done ? 'done' : 'todo'}">
      ${mk(done)}
      <span class="lbl">${esc(t(locale, `meta.cred.${c.key}` as MessageKey))}</span>
      <div class="pr-b"><span class="muted">${esc(t(locale, `meta.state.${c.state}` as MessageKey))}</span></div>
    </div>`;
  }).join('');
  const blockers = m.blockers.map((b) =>
    `<li>${esc(t(locale, `meta.blocker.${b}` as MessageKey))}</li>`).join('');
  return `<div class="block">
    <h2>${esc(t(locale, 'meta.title'))}</h2>
    <p class="muted">${esc(t(locale, 'meta.intro'))}</p>
    ${rows}
    <p class="verdict${m.live ? ' ok' : ''}">${m.live ? shape('ok') : todoMark()} ${esc(t(locale, m.live ? 'meta.live' : 'meta.notLive'))}</p>
    ${blockers ? `<ul class="rbsteps muted">${blockers}</ul>` : ''}
    ${templateRow(locale, templateState)}
  </div>`;
}

/**
 * M22 §B — re-engagement readiness, stated as its own line because it is its
 * own problem.
 *
 * Credentials are ours to configure; an approved template is Meta's to grant.
 * Folding them together would let a fully-credentialled installation read as
 * ready while every conversation older than a day was still unreachable. The
 * state comes from the same TemplateState the send path consumes — no second
 * source, and nothing here can approve anything.
 */
function templateRow(locale: Locale, state: TemplateState): string {
  // M25 — the REAL state, not the constant. Rendering `TEMPLATE_ENTRY_POINT`
  // here made the operator's own panel report a hardcoded value: the same
  // defect as the send path's, on the surface meant to reveal it.
  const r = templateReadiness(state);
  return `<div class="pr ${r.canReopenWindow ? 'done' : 'todo'}">
    ${mk(r.canReopenWindow)}
    <span class="lbl">${esc(t(locale, 'meta.template.label'))}</span>
    <div class="pr-b"><span class="muted">${esc(t(locale,
      r.canReopenWindow ? 'meta.template.approved' : 'meta.template.none'))}</span></div>
  </div>`;
}

/**
 * M20.5 — where an invariant that failed on REAL factory data surfaces.
 *
 * This is the operator's panel, next to the build version and the credential
 * shapes, and it is the only place these appear. The distinction it keeps is the
 * whole point of the split: a FINDING ("no price is set for the canvas tote") is
 * the owner's to fix and lives in My factory; a VIOLATION means the engine broke
 * its own promise on her rows — she cannot act on it, and showing it to her as a
 * task would be blaming her for our defect.
 *
 * Silence here is the normal state, so it says so rather than showing a tick.
 */
function engineSection(r: RehearsalReport, locale: Locale): string {
  if (r.violations.length === 0) {
    return `<div class="block">
      <h2>${esc(t(locale, 'runbook.engine.title'))}</h2>
      <p class="muted">${esc(t(locale, 'runbook.engine.ok', { n: r.probesRun }))}</p>
    </div>`;
  }
  return `<div class="block">
    <h2>${esc(t(locale, 'runbook.engine.title'))}</h2>
    <p class="muted">${esc(t(locale, 'runbook.engine.bad'))}</p>
    ${r.violations.map((v) => `<div class="ev">
      <div class="ev-h"><span class="mono">${esc(v.invariant)}</span> <span class="mono muted">${esc(v.probeId)}</span></div>
      <div class="ev-d">${esc(v.detail)}</div>
      <pre class="ev-p">in:  ${esc(v.fixture)}
out: ${esc(v.engine)}</pre>
    </div>`).join('')}
  </div>`;
}

/**
 * THE WARMTH RUN, PHASE 9 (w4-today-setup-15) — the two screens a tap under
 * the checklist. The checklist is the owner's chores and nothing else; what
 * to try in Practice, and how things are going (this week's counts, whether
 * replies go out, what happened, what to look at afterwards), are a row each.
 */
export type PilotScreen = 'practice' | 'activity';

/**
 * `/app/onboarding/technical` — the machine room, owner-only (the route's
 * guard is the one that switches messaging on). What whoever runs the
 * installation reads: which WhatsApp credentials are set and well-formed (never
 * their values), whether a reply can reopen a closed day, an engine defect on
 * this business's real rows, and which build is running. Each section is
 * omitted when not supplied, as before the split.
 */
export function renderPilotTechnical(
  locale: Locale,
  o: {
    readonly deployment?: DeploymentInfo; readonly meta?: MetaReadiness;
    readonly rehearsal?: RehearsalReport | null;
    readonly templateState?: TemplateState; readonly unauthoredPriceRules?: number;
  } = {},
): string {
  // Phase 9 (w4-today-setup-20) — the way back is the shell's, above the heading as everywhere (`BACK_TO`).
  return `<h1 class="page">${esc(t(locale, 'pilot.technical.title'))}</h1>
    <p class="muted">${esc(t(locale, 'pilot.technical.intro'))}</p>${technicalBody(locale, o)}`;
}

type TechnicalParts = NonNullable<Parameters<typeof renderPilotTechnical>[1]>;
const technicalBody = (locale: Locale, o: TechnicalParts): string =>
  (o.meta ? metaSection(o.meta, locale, o.templateState ?? 'none') : '')
    + (o.rehearsal ? engineSection(o.rehearsal, locale) : '')
    + (o.deployment ? deploymentSection(o.deployment, locale, o.unauthoredPriceRules ?? 0) : '');

/**
 * Rule 104 — the same technical details as the LAST section of Settings › Channels (`#technical`): read-only, so it
 * is folded under its name (a fold is allowed for read-only detail, never for a field). Drawn only for whoever the
 * page was for: the owner of the installation's own workspace (the route decides). `open` draws it unfolded, for a
 * link that asks for it (the older address `/app/settings/channels/technical`).
 */
export function renderTechnicalSection(locale: Locale, o: TechnicalParts, open = false): string {
  return `<details class="sa-subject ch-fold set-tech" id="technical"${open ? ' open' : ''}><summary><h2 class="sa-sname">${esc(t(locale, 'pilot.technical.title'))}</h2></summary>
    <div class="sa-body"><p class="muted">${esc(t(locale, 'pilot.technical.intro'))}</p>${technicalBody(locale, o)}${costsDoor(locale)}</div></details>`;
}


