import { sql, type RawBuilder } from 'kysely';
import type { Db } from './client.js';

/**
 * Rule 195 (0287) — the operator's console reads and acts across every workspace ONLY through these definer
 * functions. Each one passes `operator_gate` in the database: a live console session of a person who is still an
 * operator, else Postgres refuses (42501) and nothing is read. Each call leaves a row in `operator_audit`.
 *
 * `token` is always the SHA-256 (hex) of the console cookie, never the cookie itself. Nothing a customer wrote is
 * returned by any of them: counts, names, states, ids.
 */

export type OperatorSessionRow = { readonly personId: string; readonly name: string; readonly expiresAt: Date };

const n = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const d = (v: unknown): Date | null => (v === null || v === undefined ? null : v instanceof Date ? v : new Date(String(v)));

// ── the door ─────────────────────────────────────────────────────────────────────────────────────────────────────

export async function isOperator(db: Db, personId: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select operator_is(${personId}::uuid) as ok`.execute(db)).rows[0]?.ok === true;
}

export async function issueOperatorCode(db: Db, personId: string, codeHash: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select operator_code_issue(${personId}::uuid, ${codeHash}) as ok`.execute(db)).rows[0]?.ok === true;
}

/** The mail with the code failed: the code lapses and the log records 'not_sent'. */
export async function unsentOperatorCode(db: Db, personId: string): Promise<void> {
  await sql`select operator_code_unsent(${personId}::uuid)`.execute(db);
}

export type OpenOutcome = 'opened' | 'wrong' | 'expired' | 'not_operator';
export async function openOperatorSession(db: Db, personId: string, codeHash: string, tokenHash: string): Promise<OpenOutcome> {
  const r = (await sql<{ r: OpenOutcome }>`select operator_session_open(${personId}::uuid, ${codeHash}, ${tokenHash}) as r`.execute(db)).rows[0];
  return r?.r ?? 'expired';
}

export async function checkOperatorSession(db: Db, tokenHash: string): Promise<OperatorSessionRow | null> {
  const r = (await sql<{ person_id: string; name: string; expires_at: Date }>`
    select person_id::text as person_id, name, expires_at from operator_session_check(${tokenHash})`.execute(db)).rows[0];
  return r ? { personId: r.person_id, name: r.name, expiresAt: d(r.expires_at)! } : null;
}

export async function endOperatorSession(db: Db, tokenHash: string): Promise<void> {
  await sql`select operator_session_end(${tokenHash})`.execute(db);
}

// ── reads ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type OpWorkspace = {
  readonly id: string; readonly name: string; readonly kind: string | null; readonly country: string | null;
  readonly createdAt: Date | null; readonly signedUpAt: Date | null; readonly active: boolean; readonly suspended: boolean;
  readonly earnedAt: Date | null; readonly sendCeiling: number | null;
  readonly planId: string | null; readonly planCustomers: number | null; readonly billingStatus: string;
  readonly trialEndsAt: Date | null; readonly exempt: boolean; readonly cardSaved: boolean;
  readonly customersMonth: number; readonly extraMonth: number; readonly lastCustomerAt: Date | null;
  readonly lastSignInAt: Date | null; readonly channelsLive: number; readonly channelsTrouble: number;
  readonly callsToday: number; readonly tokensToday: number; readonly quietNow: number; readonly flags: readonly string[];
};

export async function opWorkspaces(db: Db, token: string): Promise<readonly OpWorkspace[]> {
  const rows = (await sql<Record<string, unknown>>`select * from op_workspaces(${token})`.execute(db)).rows;
  return rows.map((r) => ({
    id: String(r['id']), name: String(r['name']), kind: (r['kind'] as string | null) ?? null, country: (r['country'] as string | null) ?? null,
    createdAt: d(r['created_at']), signedUpAt: d(r['signed_up_at']), active: r['is_active'] === true, suspended: r['suspended'] === true,
    earnedAt: d(r['earned_at']), sendCeiling: r['send_ceiling'] == null ? null : n(r['send_ceiling']),
    planId: (r['plan_id'] as string | null) ?? null, planCustomers: r['plan_customers'] == null ? null : n(r['plan_customers']),
    billingStatus: String(r['billing_status'] ?? 'none'), trialEndsAt: d(r['trial_ends_at']), exempt: r['exempt'] === true,
    cardSaved: r['card_saved'] === true, customersMonth: n(r['customers_month']), extraMonth: n(r['extra_month']),
    lastCustomerAt: d(r['last_customer_at']), lastSignInAt: d(r['last_sign_in_at']), channelsLive: n(r['channels_live']),
    channelsTrouble: n(r['channels_trouble']), callsToday: n(r['calls_today']), tokensToday: n(r['tokens_today']),
    quietNow: n(r['quiet_now']), flags: (r['flags'] as string[] | null) ?? [],
  }));
}

export type OpUsageRow = {
  readonly businessId: string; readonly day: string; readonly kind: string; readonly model: string; readonly calls: number;
  readonly inputTokens: number; readonly cachedInputTokens: number; readonly outputTokens: number;
};
export async function opUsage(db: Db, token: string, from: string, to: string): Promise<readonly OpUsageRow[]> {
  const rows = (await sql<Record<string, unknown>>`
    select business_id::text as business_id, to_char(day, 'YYYY-MM-DD') as day, kind, model, calls, input_tokens,
           cached_input_tokens, output_tokens
      from op_usage(${token}, ${from}::date, ${to}::date)`.execute(db)).rows;
  return rows.map((r) => ({
    businessId: String(r['business_id']), day: String(r['day']), kind: String(r['kind']), model: String(r['model']),
    calls: n(r['calls']), inputTokens: n(r['input_tokens']), cachedInputTokens: n(r['cached_input_tokens']), outputTokens: n(r['output_tokens']),
  }));
}

export type OpSpend = { readonly tokens: number; readonly calls: number; readonly maxTokens: number; readonly maxCalls: number;
  readonly setAt: Date | null; readonly setBy: string | null };
export async function opSpend(db: Db, token: string): Promise<OpSpend | null> {
  const r = (await sql<Record<string, unknown>>`select * from op_spend(${token})`.execute(db)).rows[0];
  return r ? { tokens: n(r['tokens']), calls: n(r['calls']), maxTokens: n(r['max_tokens']), maxCalls: n(r['max_calls']),
    setAt: d(r['set_at']), setBy: (r['set_by'] as string | null) ?? null } : null;
}

export type OpError = { readonly fingerprint: string; readonly where: string; readonly name: string; readonly message: string;
  readonly route: string | null; readonly businessId: string | null; readonly firstSeen: Date; readonly lastSeen: Date; readonly count: number };
export async function opErrors(db: Db, token: string): Promise<readonly OpError[]> {
  const rows = (await sql<Record<string, unknown>>`select *, business_id::text as bid from op_errors(${token})`.execute(db)).rows;
  return rows.map((r) => ({ fingerprint: String(r['fingerprint']), where: String(r['where']), name: String(r['name']),
    message: String(r['message']), route: (r['route'] as string | null) ?? null, businessId: (r['bid'] as string | null) ?? null,
    firstSeen: d(r['first_seen'])!, lastSeen: d(r['last_seen'])!, count: n(r['count']) }));
}

export type OpFailedSend = { readonly businessId: string; readonly channel: string; readonly reason: string; readonly failed: number; readonly lastAt: Date };
export async function opFailedSends(db: Db, token: string, since: Date): Promise<readonly OpFailedSend[]> {
  const rows = (await sql<Record<string, unknown>>`
    select business_id::text as bid, channel, reason, failed, last_at from op_failed_sends(${token}, ${since.toISOString()}::timestamptz)`.execute(db)).rows;
  return rows.map((r) => ({ businessId: String(r['bid']), channel: String(r['channel']), reason: String(r['reason']), failed: n(r['failed']), lastAt: d(r['last_at'])! }));
}

export type OpChannel = { readonly businessId: string; readonly kind: string; readonly status: string; readonly failures: number;
  readonly lastInboundAt: Date | null; readonly lastDeliveredAt: Date | null; readonly trouble: string | null };
export async function opChannels(db: Db, token: string): Promise<readonly OpChannel[]> {
  const rows = (await sql<Record<string, unknown>>`select *, business_id::text as bid from op_channels(${token})`.execute(db)).rows;
  return rows.map((r) => ({ businessId: String(r['bid']), kind: String(r['kind']), status: String(r['status']), failures: n(r['failures']),
    lastInboundAt: d(r['last_inbound_at']), lastDeliveredAt: d(r['last_delivered_at']), trouble: (r['trouble'] as string | null) ?? null }));
}

export type OpQuiet = { readonly businessId: string; readonly why: string; readonly quiet: number };
export async function opQuiet(db: Db, token: string): Promise<readonly OpQuiet[]> {
  const rows = (await sql<Record<string, unknown>>`select business_id::text as bid, why, quiet from op_quiet(${token})`.execute(db)).rows;
  return rows.map((r) => ({ businessId: String(r['bid']), why: String(r['why']), quiet: n(r['quiet']) }));
}

export type OpBackup = { readonly name: string; readonly takenAt: Date; readonly bytes: number; readonly schemaVersion: number; readonly drillPassed: boolean };
export async function opBackups(db: Db, token: string): Promise<readonly OpBackup[]> {
  const rows = (await sql<Record<string, unknown>>`select * from op_backups(${token})`.execute(db)).rows;
  return rows.map((r) => ({ name: String(r['name']), takenAt: d(r['taken_at'])!, bytes: n(r['dump_bytes']),
    schemaVersion: n(r['schema_version']), drillPassed: r['drill_passed'] === true }));
}

export type OpFlag = { readonly flag: string; readonly businessId: string | null; readonly capability: string | null;
  readonly reason: string; readonly setBy: string; readonly setAt: Date };
export async function opFlags(db: Db, token: string): Promise<readonly OpFlag[]> {
  const rows = (await sql<Record<string, unknown>>`select *, business_id::text as bid from op_flags(${token})`.execute(db)).rows;
  return rows.map((r) => ({ flag: String(r['flag']), businessId: (r['bid'] as string | null) ?? null, capability: (r['capability'] as string | null) ?? null,
    reason: String(r['reason']), setBy: String(r['set_by']), setAt: d(r['set_at'])! }));
}

export type OpDoors = { readonly signupMode: string | null; readonly setAt: Date | null; readonly setBy: string | null; readonly trialDays: number | null };
export async function opDoors(db: Db, token: string): Promise<OpDoors> {
  const r = (await sql<Record<string, unknown>>`select * from op_doors(${token})`.execute(db)).rows[0];
  return { signupMode: (r?.['signup_mode'] as string | null) ?? null, setAt: d(r?.['signup_set_at']), setBy: (r?.['signup_set_by'] as string | null) ?? null,
    trialDays: r?.['trial_days'] == null ? null : n(r['trial_days']) };
}

export type OpInvitation = { readonly ref: string; readonly note: string | null; readonly createdAt: Date; readonly expiresAt: Date;
  readonly state: 'open' | 'revoked' | 'used' | 'lapsed'; readonly usedBy: string | null };
export async function opInvitations(db: Db, token: string): Promise<readonly OpInvitation[]> {
  const rows = (await sql<Record<string, unknown>>`select ref, note, created_at, expires_at, state, used_by::text as used_by from op_invitations(${token})`.execute(db)).rows;
  return rows.map((r) => ({ ref: String(r['ref']), note: (r['note'] as string | null) ?? null, createdAt: d(r['created_at'])!,
    expiresAt: d(r['expires_at'])!, state: r['state'] as OpInvitation['state'], usedBy: (r['used_by'] as string | null) ?? null }));
}

export type OpConnectionAsk = { readonly businessId: string; readonly name: string; readonly kind: string | null; readonly country: string | null;
  readonly sells: string | null; readonly website: string | null; readonly page: string; readonly askedAt: Date;
  readonly decision: string | null; readonly decidedAt: Date | null; readonly decidedBy: string | null; readonly note: string | null };
export async function opConnectionAsks(db: Db, token: string): Promise<readonly OpConnectionAsk[]> {
  const rows = (await sql<Record<string, unknown>>`select *, business_id::text as bid from op_connection_asks(${token})`.execute(db)).rows;
  return rows.map((r) => ({ businessId: String(r['bid']), name: String(r['name']), kind: (r['kind'] as string | null) ?? null,
    country: (r['country'] as string | null) ?? null, sells: (r['sells'] as string | null) ?? null, website: (r['website'] as string | null) ?? null,
    page: String(r['page']), askedAt: d(r['asked_at'])!, decision: (r['decision'] as string | null) ?? null, decidedAt: d(r['decided_at']),
    decidedBy: (r['decided_by'] as string | null) ?? null, note: (r['note'] as string | null) ?? null }));
}

export type OpSiteRequest = { readonly email: string; readonly business: string; readonly sells: string | null; readonly channels: string | null;
  readonly createdAt: Date; readonly told: boolean };
export async function opSiteRequests(db: Db, token: string): Promise<readonly OpSiteRequest[]> {
  const rows = (await sql<Record<string, unknown>>`select * from op_site_requests(${token})`.execute(db)).rows;
  return rows.map((r) => ({ email: String(r['email']), business: String(r['business']), sells: (r['sells'] as string | null) ?? null,
    channels: (r['channels'] as string | null) ?? null, createdAt: d(r['created_at'])!, told: r['told'] === true }));
}

export type OpAuditRow = { readonly at: Date; readonly who: string | null; readonly action: string; readonly target: string | null;
  readonly detail: Record<string, unknown> | null; readonly outcome: string | null };
export async function opAudit(db: Db, token: string, limit = 200, reads = false): Promise<readonly OpAuditRow[]> {
  const rows = (await sql<Record<string, unknown>>`
    select at, who, action, target_workspace::text as target, detail, outcome from op_audit(${token}, ${limit}::int, ${reads})`.execute(db)).rows;
  return rows.map((r) => ({ at: d(r['at'])!, who: (r['who'] as string | null) ?? null, action: String(r['action']),
    target: (r['target'] as string | null) ?? null, detail: (r['detail'] as Record<string, unknown> | null) ?? null, outcome: (r['outcome'] as string | null) ?? null }));
}

// ── actions ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A Page the action marked (suspend) or cleared (restore): the app calls Meta for it after the commit. */
export type PageToCall = { readonly pageId: string; readonly tokenCiphertext: string };
export type PageOutcome = { readonly outcome: string; readonly page: PageToCall | null };

const pageOutcome = (r: Record<string, unknown> | undefined): PageOutcome => ({
  outcome: String(r?.['outcome'] ?? 'none'),
  page: r?.['page_id'] && r['token_ciphertext'] ? { pageId: String(r['page_id']), tokenCiphertext: String(r['token_ciphertext']) } : null,
});

export async function opSuspend(db: Db, token: string, businessId: string, reason: string, installationId: string | null): Promise<PageOutcome> {
  return pageOutcome((await sql<Record<string, unknown>>`
    select * from op_suspend(${token}, ${businessId}::uuid, ${reason}, ${installationId}::uuid)`.execute(db)).rows[0]);
}
export async function opRestore(db: Db, token: string, businessId: string): Promise<PageOutcome> {
  return pageOutcome((await sql<Record<string, unknown>>`select * from op_restore(${token}, ${businessId}::uuid)`.execute(db)).rows[0]);
}

const one = async (db: Db, q: RawBuilder<{ r: string }>): Promise<string> => (await q.execute(db)).rows[0]?.r ?? 'none';

export const opFlagSet = (db: Db, token: string, flag: string, businessId: string | null, reason: string) =>
  one(db, sql<{ r: string }>`select op_flag_set(${token}, ${flag}, ${businessId}::uuid, ${reason}) as r`);
export const opFlagClear = (db: Db, token: string, flag: string, businessId: string | null) =>
  one(db, sql<{ r: string }>`select op_flag_clear(${token}, ${flag}, ${businessId}::uuid) as r`);
export const opDecideConnection = (db: Db, token: string, businessId: string, decision: 'approved' | 'refused', note: string | null) =>
  one(db, sql<{ r: string }>`select op_decide_connection(${token}, ${businessId}::uuid, ${decision}, ${note}) as r`);
export const opInviteRevoke = (db: Db, token: string, ref: string) =>
  one(db, sql<{ r: string }>`select op_invite_revoke(${token}, ${ref}) as r`);
export const opSignupMode = (db: Db, token: string, mode: 'open' | 'invite' | 'closed' | null) =>
  one(db, sql<{ r: string }>`select op_signup_mode(${token}, ${mode}) as r`);
export const opSpendCeiling = (db: Db, token: string, tokens: number | null, calls: number | null) =>
  one(db, sql<{ r: string }>`select op_spend_ceiling(${token}, ${tokens}::bigint, ${calls}::int) as r`);
export const opSendCeiling = (db: Db, token: string, businessId: string, ceiling: number) =>
  one(db, sql<{ r: string }>`select op_send_ceiling(${token}, ${businessId}::uuid, ${ceiling}::int) as r`);
export const opTrialGrant = (db: Db, token: string, businessId: string, days: number) =>
  one(db, sql<{ r: string }>`select op_trial_grant(${token}, ${businessId}::uuid, ${days}::int) as r`);
export const opExempt = (db: Db, token: string, businessId: string, exempt: boolean) =>
  one(db, sql<{ r: string }>`select op_exempt(${token}, ${businessId}::uuid, ${exempt}) as r`);
export const opEarned = (db: Db, token: string, businessId: string, earned: boolean) =>
  one(db, sql<{ r: string }>`select op_earned(${token}, ${businessId}::uuid, ${earned}) as r`);

export async function opInviteMake(db: Db, token: string, note: string, days: number): Promise<
  { readonly outcome: 'made'; readonly ticket: string; readonly expiresAt: Date } | { readonly outcome: 'invalid' }
> {
  const r = (await sql<Record<string, unknown>>`
    select outcome, ticket::text as ticket, expires_at from op_invite_make(${token}, ${note}, ${days}::int)`.execute(db)).rows[0];
  return r?.['outcome'] === 'made' ? { outcome: 'made', ticket: String(r['ticket']), expiresAt: d(r['expires_at'])! } : { outcome: 'invalid' };
}

/** Postgres's refusal when the console session is gone (the gate raises 42501). */
export function isSessionRefused(e: unknown): boolean {
  return (e as { code?: unknown } | null)?.code === '42501';
}

// ── passkeys (0288) ──────────────────────────────────────────────────────────────────────────────────────────────

/** The credential ids this operator may open the console with (none for someone who is not an operator). */
export async function operatorPasskeyIds(db: Db, personId: string): Promise<readonly string[]> {
  return (await sql<{ credential_id: string }>`select credential_id from operator_passkey_ids(${personId}::uuid)`.execute(db)).rows.map((r) => r.credential_id);
}

export async function issuePasskeyOpenChallenge(db: Db, personId: string, challengeHash: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select operator_passkey_open_challenge(${personId}::uuid, ${challengeHash}) as ok`.execute(db)).rows[0]?.ok === true;
}

export async function operatorPasskeyKey(db: Db, personId: string, credentialId: string): Promise<{ readonly publicKey: string; readonly algorithm: number; readonly signCount: number } | null> {
  const r = (await sql<{ public_key: string; algorithm: number; sign_count: string | number }>`
    select public_key, algorithm, sign_count from operator_passkey_key(${personId}::uuid, ${credentialId})`.execute(db)).rows[0];
  return r ? { publicKey: r.public_key, algorithm: Number(r.algorithm), signCount: Number(r.sign_count) } : null;
}

export async function refusedOperatorPasskey(db: Db, personId: string): Promise<void> {
  await sql`select operator_passkey_refused(${personId}::uuid)`.execute(db);
}

export type PasskeyOpenOutcome = 'opened' | 'expired' | 'not_operator' | 'unknown_key' | 'replayed';
export async function openOperatorSessionWithPasskey(db: Db, personId: string, credentialId: string, challengeHash: string,
                                                     signCount: number, tokenHash: string): Promise<PasskeyOpenOutcome> {
  const r = (await sql<{ r: PasskeyOpenOutcome }>`
    select operator_session_open_passkey(${personId}::uuid, ${credentialId}, ${challengeHash}, ${signCount}::bigint, ${tokenHash}) as r`.execute(db)).rows[0];
  return r?.r ?? 'expired';
}

export type OpPasskey = { readonly id: string; readonly name: string; readonly createdAt: Date; readonly lastUsedAt: Date | null };
export async function opPasskeys(db: Db, token: string): Promise<readonly OpPasskey[]> {
  return (await sql<{ id: string; name: string; created_at: Date; last_used_at: Date | null }>`
    select id::text as id, name, created_at, last_used_at from op_passkeys(${token})`.execute(db)).rows
    .map((r) => ({ id: r.id, name: r.name, createdAt: d(r.created_at)!, lastUsedAt: d(r.last_used_at) }));
}

/** A challenge to add a passkey, with the user handle (the person's id) and name the browser shows; ok false when slowed. */
export async function opPasskeyAddChallenge(db: Db, token: string, challengeHash: string): Promise<{ readonly personId: string; readonly name: string; readonly ok: boolean } | null> {
  const r = (await sql<{ person_id: string; name: string; ok: boolean }>`
    select person_id::text as person_id, name, ok from op_passkey_add_challenge(${token}, ${challengeHash})`.execute(db)).rows[0];
  return r ? { personId: r.person_id, name: r.name, ok: r.ok === true } : null;
}

export async function opPasskeyAdd(db: Db, token: string, challengeHash: string,
                                   k: { readonly credentialId: string; readonly publicKey: string; readonly algorithm: number; readonly signCount: number; readonly name: string }): Promise<'added' | 'expired' | 'taken'> {
  const r = (await sql<{ r: 'added' | 'expired' | 'taken' }>`
    select op_passkey_add(${token}, ${challengeHash}, ${k.credentialId}, ${k.publicKey}, ${k.algorithm}::integer, ${k.signCount}::bigint, ${k.name}) as r`.execute(db)).rows[0];
  return r?.r ?? 'expired';
}

export async function opPasskeyRemove(db: Db, token: string, id: string): Promise<'removed' | 'not_found'> {
  const r = (await sql<{ r: 'removed' | 'not_found' }>`select op_passkey_remove(${token}, ${id}::uuid) as r`.execute(db)).rows[0];
  return r?.r ?? 'not_found';
}
