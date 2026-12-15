/**
 * Rule 195 — the operator's console: the pure parts. What the overview says needs the operator first, the switches
 * and outcomes in words. Nothing here reads the database (src/db/operatorConsole.ts)
 * or draws a page (src/api/web/operatorConsole.ts).
 */

export const OPERATOR_COOKIE = 'yf_op';
/** The console's address: everything it serves is under it, and its cookie is sent nowhere else. */
export const OPERATOR_BASE = '/operator';

/** The UTC days from `from` to `to`, both included, as YYYY-MM-DD. */
export function utcDays(to: Date, count: number): string[] {
  const out: string[] = [];
  const end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  for (let i = count - 1; i >= 0; i--) out.push(new Date(end - i * 86_400_000).toISOString().slice(0, 10));
  return out;
}

// ── what needs the operator ──────────────────────────────────────────────────────────────────────────────────────

/** The backup alert's own limit (rule 10, src/core/ops/backups.ts): older than this, the backup is late. */
export const BACKUP_LATE_HOURS = 36;

export type AttentionInput = {
  readonly now: Date;
  readonly connectionAsksWaiting: number;
  readonly errors24h: number;
  readonly failedSends24h: number;
  readonly channelsTrouble: number;
  readonly lastBackupAt: Date | null;
  readonly lastBackupDrillPassed: boolean | null;
  readonly spendShare: number | null;
  readonly providerRefusing: boolean;
  readonly schemaStale: boolean;
  readonly untoldSiteRequests: number;
  readonly pastDue: number;
  readonly suspended: number;
  readonly globalFlags: readonly string[];
};

export type Attention = { readonly level: 'act' | 'watch'; readonly text: string; readonly href: string };

/** What the overview lists first: things to act on, then things to watch. An empty list means all is well. */
export function attentionOf(a: AttentionInput): readonly Attention[] {
  const out: Attention[] = [];
  const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
  if (a.providerRefusing) out.push({ level: 'act', text: 'The model provider is refusing calls (billing). Customers are waiting.', href: `${OPERATOR_BASE}/trouble#provider` });
  if (a.schemaStale) out.push({ level: 'act', text: 'The database is behind this build. Run the migrations.', href: `${OPERATOR_BASE}/installation` });
  const backupAgeH = a.lastBackupAt ? (a.now.getTime() - a.lastBackupAt.getTime()) / 3_600_000 : null;
  if (backupAgeH === null) out.push({ level: 'act', text: 'No backup has been recorded.', href: `${OPERATOR_BASE}/installation#backups` });
  else if (backupAgeH > BACKUP_LATE_HOURS) out.push({ level: 'act', text: `The last backup is ${Math.floor(backupAgeH)} hours old.`, href: `${OPERATOR_BASE}/installation#backups` });
  else if (a.lastBackupDrillPassed === false) out.push({ level: 'act', text: 'The last backup failed its restore check.', href: `${OPERATOR_BASE}/installation#backups` });
  if (a.connectionAsksWaiting > 0) out.push({ level: 'act', text: `${plural(a.connectionAsksWaiting, 'workspace waits', 'workspaces wait')} for your approval to connect a channel.`, href: `${OPERATOR_BASE}/doors#approvals` });
  if (a.spendShare !== null && a.spendShare >= 1) out.push({ level: 'act', text: 'Today\'s model use is past the daily ceiling: self-serve workspaces are held.', href: `${OPERATOR_BASE}/money#ceiling` });
  else if (a.spendShare !== null && a.spendShare >= 0.8) out.push({ level: 'watch', text: `Today's model use is at ${Math.floor(a.spendShare * 100)}% of the daily ceiling.`, href: `${OPERATOR_BASE}/money#ceiling` });
  if (a.failedSends24h > 0) out.push({ level: 'act', text: `${plural(a.failedSends24h, 'send', 'sends')} failed in the last 24 hours.`, href: `${OPERATOR_BASE}/trouble#sends` });
  if (a.channelsTrouble > 0) out.push({ level: 'act', text: `${plural(a.channelsTrouble, 'channel needs', 'channels need')} attention.`, href: `${OPERATOR_BASE}/trouble#channels` });
  if (a.errors24h > 0) out.push({ level: 'watch', text: `${plural(a.errors24h, 'kind of error', 'kinds of error')} seen in the last 24 hours.`, href: `${OPERATOR_BASE}/trouble#errors` });
  if (a.untoldSiteRequests > 0) out.push({ level: 'watch', text: `${plural(a.untoldSiteRequests, 'trial request', 'trial requests')} from the site never reached your mail.`, href: `${OPERATOR_BASE}/doors#requests` });
  if (a.pastDue > 0) out.push({ level: 'watch', text: `${plural(a.pastDue, 'workspace has', 'workspaces have')} a payment past due.`, href: `${OPERATOR_BASE}/workspaces?show=billing` });
  for (const f of a.globalFlags) out.push({ level: 'watch', text: `The switch "${FLAG_WORDS[f]?.name ?? f}" is on for everyone.`, href: `${OPERATOR_BASE}/installation#switches` });
  if (a.suspended > 0) out.push({ level: 'watch', text: `${plural(a.suspended, 'workspace is', 'workspaces are')} suspended.`, href: `${OPERATOR_BASE}/workspaces?show=suspended` });
  return [...out.filter((x) => x.level === 'act'), ...out.filter((x) => x.level === 'watch')];
}

/** The operator's switches (ops_flags), in words. `scope` says where each may be set. */
export const FLAG_WORDS: Readonly<Record<string, { readonly name: string; readonly does: string; readonly scope: 'both' | 'installation' }>> = {
  global_silence: { name: 'Silence', does: 'No model is asked and nothing is sent by the assistant; every customer goes to a person.', scope: 'both' },
  force_draft: { name: 'Drafts only', does: 'The assistant writes drafts; a person approves every reply.', scope: 'both' },
  connections_off: { name: 'No new connections', does: 'No new channel can be connected.', scope: 'both' },
  practice_off: { name: 'Practice off', does: 'Practice asks no model.', scope: 'both' },
  disclose_first: { name: 'Say it is an assistant first', does: 'The first reply to a new customer says it is the shop\'s assistant.', scope: 'both' },
  approve_connections: { name: 'Approve first connections', does: 'A self-serve workspace waits for your approval before its first channel connects.', scope: 'installation' },
  billing_required: { name: 'Billing required', does: 'A self-serve workspace needs a saved card before it can go live.', scope: 'installation' },
};

/** What an action's outcome says, on the page after it. */
export const OUTCOME_WORDS: Readonly<Record<string, string>> = {
  suspended: 'Suspended. Nobody there can sign in and nothing is sent.',
  restored: 'Restored, exactly as it was before the suspension.',
  already_suspended: 'Already suspended. Nothing changed.',
  not_suspended: 'Not suspended. Nothing changed.',
  installation: 'That is the installation\'s own workspace: it cannot be suspended here.',
  practice_copy: 'That is a practice copy. Nothing changed.',
  not_a_workspace: 'No such workspace. Nothing changed.',
  no_reason: 'Write a reason first. Nothing changed.',
  on: 'Switched on.', already_on: 'Already on. Nothing changed.',
  off: 'Switched off.', already_off: 'Already off. Nothing changed.',
  installation_only: 'That switch is for everyone, never one workspace.',
  approved: 'Approved. The owner hears by e-mail within five minutes.',
  refused: 'Refused. The owner hears by e-mail within five minutes; your note stays here.',
  unchanged: 'That decision was already taken. Nothing changed.',
  no_ask: 'That workspace has not asked. Nothing changed.',
  practice: 'That is a practice copy: it never connects.',
  revoked: 'Taken back. The link no longer works.',
  not_open: 'That invitation is no longer open. Nothing changed.',
  ambiguous: 'More than one invitation starts like that. Give more characters.',
  set: 'Saved.',
  granted: 'Trial granted. It starts when they save a card.',
  subscribed: 'They already subscribe: a trial can no longer be granted.',
  not_self_serve: 'Only a workspace that signed itself up has this.',
  exempt: 'Kept off billing.', billed: 'Back on billing.',
  earned: 'May now send alone.', unearned: 'Back to drafts until it earns sending again.',
  none: 'No such workspace. Nothing changed.',
  invalid: 'That was not a valid value. Nothing changed.',
  added: 'Passkey added. Next time, open the console with it.',
  removed: 'Passkey removed. It no longer opens the console.',
};
