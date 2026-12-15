import { PgBoss } from 'pg-boss';
import { loggableLine } from '../security/loggable.js';

/**
 * Queue topology. (ADR-0004)
 *
 * pg-boss = queues in Postgres: retries with backoff, DLQ via dead-letter
 * queues, transactional enqueue. No Redis, nothing new to operate.
 *
 * WHAT PREVENTS DUPLICATES — and what does not (the isolation sweep, 2026-10-15).
 * Every queue here runs pg-boss 12's `standard` policy, under which a
 * `singletonKey` is enforced only together with `singletonSeconds` (a time
 * window: deletion_due, meta_errors, signup_digest, the morning summary,
 * app_error). A key with no window enforces nothing: two jobs with the same key
 * are both queued and both run. The keys on inbound, outbound, echo and alert
 * jobs are labels. What actually stops a duplicate:
 *
 *   · the database claims — a message's fragment row is keyed on its id and
 *     marked `processed_in` by the turn that answers it, so a retried or
 *     repeated job finds nothing left to answer (`db/fragments.ts`); a
 *     webhook event is one `channel_events` row per dedup key; an employee
 *     reply identical to one queued in the last ten minutes is not queued
 *     again (`db/channels.ts`); and money gets its own invariant, the
 *     `orders_one_open_per_conversation` unique index;
 *   · the per-conversation lock (`lockConversation`, an advisory lock held for
 *     the transaction), which serialises two jobs of one conversation;
 *   · inbound's per-workspace group (`inboundGroup`), one job per workspace
 *     per worker at a time — fairness, not deduplication.
 */

/**
 * Queues that no longer run, kept by name only so a boot can take their
 * schedules out of pg-boss's own table. RET (0116) erased never-connected
 * workspaces after 90 days; 0126 retired it.
 */
export const RETIRED_QUEUES = { retention: 'ops.retention' } as const;

/** Every boot: a retired queue's schedule, if anything wrote it back, goes. */
export async function unscheduleRetired(boss: { unschedule(name: string): Promise<void> }): Promise<void> {
  for (const name of Object.values(RETIRED_QUEUES)) await boss.unschedule(name).catch(() => undefined);
}

export const QUEUES = {
  instagramComments: 'instagram.comments',
  instagramCommentPublic: 'instagram.comment_public',
  igCommentSweep: 'instagram.comment_sweep',
  /** one job per inbound message; serialized per conversation */
  inbound: 'message.inbound',
  /** delivery of a reply back to the channel */
  outbound: 'message.outbound',
  /** telegram/slack alerts: hot lead, handoff, delivery-failure */
  notify: 'notify.team',
  /**
   * C4.b — the once-a-minute look at which follow-ups are due. A cron tick, not
   * a job per step: the schedule lives in `sequence_enrollments.next_due_at`,
   * where a lost job cannot lose a follow-up (src/outbound/sequences.ts).
   */
  sequences: 'outreach.sequences',
  /**
   * The once-a-day look at `backup_runs`: has the scheduled backup completed
   * lately? Not the backup itself — that runs as a Railway cron service
   * outside this process (backup/run.sh) — only the question of whether it
   * did, and the owner alert when it did not (src/core/ops/backups.ts).
   */
  backups: 'ops.backups',
  /**
   * B5 (0180) — once a day: every connected system (Google Sheets, Odoo) is read into the books, as the owner's
   * "Read it in" does (src/books/readIn.ts). Entries arrive as drafts; a system that stops answering is said on the
   * books' page.
   */
  booksRead: 'books.read',
  // D10 (0211) — every hour, Avis 24's periods kept on each Moroccan workspace's locks
  booksPeriods: 'books.periods',
  /** 0227 — every morning, the recurring costs due are PROPOSED (never posted) for the owner's tick. */
  spendingProposals: 'books.spending_proposals',
  /** 0238 — once a day: each connected ad account's spend read from Meta (pipeline/adSpendRead.ts). Never posts. */
  adSpend: 'ads.spend_read',
  /** Rule 166 (0276) — every 30 minutes: each connected Shopify store's sales by day and place (pipeline/shopifySalesRead.ts). Never writes to Shopify. */
  shopifySales: 'shopify.sales_read',
  /** Rule 175 (0280) — every day: each site due its weekly look; a changed page is read again, for the owner's ticks (pipeline/siteReread.ts). */
  siteReread: 'knowledge.site_reread',
  /** Rule 179 (0283) — a few minutes after a reply on the website chat: mailed from the shop's mailbox if the customer left (pipeline/webChatMail.ts). */
  webChatMail: 'webchat.mail_later',
  /** Rule 182 (0284) — a website-chat hand-off mailed to the shop's outside helpdesk (pipeline/helpdesk.ts). */
  helpdesk: 'webchat.helpdesk',
  /** 0230 — one job per check: the saved cases run against a staged change before it goes live (pipeline/caseChecks.ts). */
  caseChecks: 'assistant.case_checks',
  booksStaleGrants: 'books.stale-grants',
  /**
   * CC-02a — the once-a-day look at deletion requests: is any open one within
   * seven days of its thirty, or past them? Only the question and the
   * operator alert; the deletion itself is carried out by hand
   * (docs/operations/DATA-DELETION-RUNBOOK.md).
   */
  deletions: 'ops.deletions',
  /**
   * D4 (0147) — once a day: a deletion request nobody answered is chased — the
   * owner reminded at 7 and 30 days, the app flagging it at 60 — never carried out.
   */
  deletionChase: 'ops.deletion_chase',
  morningSummary: 'ops.morning_summary',
  /**
   * 0249 (jury fix C4) — every five minutes: the desk's batched alerts (replies waiting for the OK, a channel's window
   * about to close, messages that did not go), claimed once each outside the owner's quiet hours (`claim_desk_alerts`).
   */
  deskAlerts: 'ops.desk_alerts',
  /**
   * Block 4.3 (0231) — every fifteen minutes, while MONTH_REPORT_MAIL=on: each workspace whose 1st has reached 08:00 is
   * claimed once for the month just ended and its owner e-mailed "what Nomi did for you" (src/pipeline/monthMail.ts).
   */
  monthReports: 'ops.month_reports',
  /**
   * CC-10 — every five minutes: the error alert the hourly limit held back,
   * once the hour has room for it (src/db/appErrors.ts). Errors are recorded
   * where they happen; this only makes sure a held one is not forgotten when
   * the flood that held it has stopped.
   */
  errors: 'ops.errors',
  /**
   * CEIL — every hour: has any workspace's error rate on Meta's channels
   * crossed the line (src/core/ops/metaErrors.ts)? Only the question and the
   * operator alert; what to do about it is the operator's.
   */
  metaErrors: 'ops.meta_errors',
  /**
   * 0167 — every ten minutes: is production running the head of main? An hour behind is the operator's alarm
   * (src/pipeline/deployWatch.ts).
   */
  deployWatch: 'ops.deploy_watch',
  /**
   * CC-10 — the uptime heartbeat: every five minutes the app checks itself and
   * pings HEALTH_PING_URL (src/worker/heartbeat.ts). Scheduled only when that
   * is set, and only once the server listens.
   */
  heartbeat: 'ops.heartbeat',
  /**
   * P6 — once a day: every copy's practice conversations quiet for thirty days
   * are erased (0089, `practice_expire`). Practice is not kept.
   */
  practiceExpiry: 'ops.practice_expiry',
  /**
   * THE ADVISOR'S MEMORY (0130; D5) — once a day: every advisor conversation not opened for twelve months is
   * deleted (`advisor_expire`), with its ledger line.
   */
  advisorExpiry: 'ops.advisor_expiry',
  /**
   * Block 4.4 (0232) — every hour: a file of customers still waiting for Add or Discard is erased once it is seven
   * days old (`expire_contact_imports`). Reads stop at seven days; this takes the rows themselves within the hour.
   */
  contactImportExpiry: 'ops.contact_import_expiry',
  /**
   * D1 (0137) — once a day: a sign-up never finished keeps neither its form nor
   * its address past an hour after its code expired (`login_codes_forget`);
   * D2 (0138) — and the sign-up guard's hashed callers go after two days
   * (`signup_throttles_forget`).
   */
  signupExpiry: 'ops.signup_expiry',
  /**
   * D12 (0141) — every fifteen minutes: the erasure ledger's lines the operator
   * was not yet mailed (`erasure_ledger_unmailed`), mailed and noted.
   */
  erasureMail: 'ops.erasure_mail',
  /**
   * CH3 — a message the business's own account sent, come back from Meta. Held
   * a little before it is read (`ECHO_SETTLE_SECONDS`), so Nomi's own send has
   * recorded the id Meta gave it and is recognised as ours (src/pipeline/echo.ts).
   */
  echo: 'message.echo',
  /**
   * G5b — every ten minutes: a reply waiting past the day its channel allows
   * an answer is marked expired (0098, `expire_waiting_drafts`).
   */
  draftExpiry: 'ops.draft_expiry',
  /** 0226 — every hour: an invoice still open three or ten days after it went is reminded once, or drafted for the owner. */
  invoiceReminders: 'books.invoice_reminders',
  stripePayments: 'books.stripe_payments',
  /** Owner-written follow-ups become drafts only; independent of outreach. */
  followUpDrafts: 'conversation.follow_up_drafts',
  /** G1 — once a day: the operator's list of the last day's sign-ups. */
  signupDigest: 'ops.signup_digest',
  // G3 — every five minutes: who crossed 80% or 100% of today's allowance.
  // R5 — and whose assistant stepped back on its own since the last look.
  allowance: 'ops.allowance',
  /** R5 — once a day: spot checks offered on work that went out alone. */
  spotChecks: 'trust.spot_checks',
  /** 0217 — every hour: each operator alert or account letter that reached nobody, tried again (seven days). */
  alertRetry: 'ops.alert_retry',
  /**
   * THE WARMTH RUN (0123) — every ten minutes: the photos of Instagram and
   * Messenger customers who are due a look (`faces_due`), fetched and kept
   * (src/worker/faces.ts). No page ever waits on this.
   */
  faces: 'ops.faces',
  /**
   * Block P (0244) — every five minutes: customer rows never looked at (or with an order since), linked to the rows
   * an exact phone or e-mail proves are the same person, and suggestions for the rest (src/db/persons.ts).
   */
  samePerson: 'ops.same_person',
  /** Block G (0255) — one job per message to the bot in a team's own group (src/teamGroups/handle.ts). Never retried: a
   *  group's question answered twice is worse than one that waits for being asked again. */
  teamGroups: 'team.groups',
  /** Block G — every minute: notes sessions past their three hours recapped, reminders whose time came said. */
  teamGroupsSweep: 'team.groups_sweep',
  /**
   * BILLING RESILIENCE (0128) — every five minutes: while the model provider
   * refuses for billing, one small call asks whether it answers again, the
   * operator's escalating alert goes when it is due, and the "it answers
   * again" notice once it does (src/pipeline/providerWatch.ts).
   */
  provider: 'ops.provider',
  /** …and every hour, where the provider has a balance to read (DeepSeek): the low-balance steps. */
  providerBalance: 'ops.provider_balance',
  /** B2 (0268) — every five minutes: the meanings of products and taught facts whose words changed (src/retrieval/meanings.ts). */
  meanings: 'search.meanings',
} as const;

/** CH3 — an echo, as the webhook carried it. Dates as ISO strings. */
export type EchoJob = {
  businessId: string;
  channel: 'instagram' | 'messenger' | 'tiktok';
  mid: string;
  customer: string;
  account: string;
  text: string | null;
  received: string;
  appId: string | null;
  occurredAt: string;
};

export type SequenceSweepJob = { businessId: string };
export type BackupWatchJob = { businessId: string };
/** The business whose owner runs this installation — the alert goes to them. */
export type DeletionWatchJob = { businessId: string };
export type ErrorSweepJob = { businessId: string };
export type MetaErrorWatchJob = { businessId: string };
export type DeployWatchJob = { businessId: string };
export type HeartbeatJob = Record<string, never>;
export type PracticeExpiryJob = Record<string, never>;

/** `app_error` only: the error the alert is about, as recorded — redacted, cut. Dates as ISO strings. */
export type AppErrorAlertJob = {
  fingerprint: string;
  where: string;
  name: string;
  message: string;
  frame: string | null;
  route: string | null;
  count: number;
  firstSeen: string;
  lastSeen: string;
  /** Other errors the hourly limit held back, counted in this alert. */
  more: number;
};

/**
 * THE SPLIT (2026-12-11) — which part of Nomi this process runs, from `NOMI_ROLE`:
 *
 *   · `all` (the default, and what one process has always been): the pages and every queue's worker;
 *   · `web`: the pages only. It queues jobs and never takes one: no worker, no cron, no queue upkeep. Any number of
 *     these can run side by side behind the platform's load balancer, because a page keeps nothing in the process
 *     that the next request needs (sessions are signed cookies, state is in Postgres);
 *   · `worker`: everything, as `all` does; the pages it serves are only for its health check. Run ONE alongside the
 *     `web` processes, so a burst of customers' messages never slows a page and a burst of page loads never delays
 *     a reply.
 */
export type ProcessRole = 'all' | 'web' | 'worker';
export const PROCESS_ROLES: readonly ProcessRole[] = ['all', 'web', 'worker'];
export function processRoleFrom(env: Readonly<Record<string, string | undefined>>): ProcessRole {
  const v = (env['NOMI_ROLE'] ?? '').trim().toLowerCase();
  if (v === '') return 'all';
  if ((PROCESS_ROLES as readonly string[]).includes(v)) return v as ProcessRole;
  throw new Error(`NOMI_ROLE: "${v}" is not one of ${PROCESS_ROLES.join(', ')}`);
}
/** Does this process take jobs off the queues (and keep them, and fire the cron)? */
export const takesJobs = (role: ProcessRole): boolean => role !== 'web';

/**
 * QUIET QUEUES (2026-12-11) — each worker asks Postgres for a job every 2 s by default. ~90 workers (45 queues and
 * their dead letters) did that around the clock: the largest share of all database work (pg_stat_statements,
 * 2026-12-11). A queue fed only by its own timer (every minute at the most) loses nothing by asking every 30 s, so these
 * do. Left at 2 s: every queue something sends to the moment it happens (a customer's message, a reply, an alert, a
 * Stripe kick), and the timed queues that are also sent to by hand (faces, the comment sweep, sequences).
 */
export const QUIET_POLL_SECONDS = 30;
export const QUIET_QUEUES: readonly string[] = ([
  'adSpend', 'advisorExpiry', 'alertRetry', 'allowance', 'backups', 'booksPeriods', 'booksRead', 'booksStaleGrants',
  'contactImportExpiry', 'deletionChase', 'deletions', 'deployWatch', 'deskAlerts', 'draftExpiry', 'erasureMail',
  'errors', 'followUpDrafts', 'heartbeat', 'invoiceReminders', 'meanings', 'metaErrors', 'monthReports',
  'morningSummary', 'practiceExpiry', 'provider', 'providerBalance', 'samePerson', 'signupDigest', 'signupExpiry',
  'shopifySales', 'spendingProposals', 'spotChecks', 'teamGroupsSweep',
] as const).map((k) => QUEUES[k]);
/**
 * A finished job is kept two days instead of pg-boss's seven: nothing reads one back but the next sweep, and the timed
 * queues add a row every few minutes each (~98,000 rows on 2026-12-11). Dead-letter queues keep the default.
 */
export const FINISHED_KEPT = { deleteAfterSeconds: 2 * 24 * 3600 } as const;
/**
 * Rule 197 — a customer waits on these two: their message (inbound) and the reply going out (outbound). Each wakes its
 * workers the moment a job is written (Postgres NOTIFY, in the job's own transaction), instead of up to one poll later.
 * Polling stays as it was underneath, at the same interval, for when the listener is down.
 */
export const WOKEN_QUEUES: readonly string[] = [QUEUES.inbound, QUEUES.outbound];
/** The outbound worker's polling: every 2 s as before, also while NOTIFY wakes it (pg-boss would otherwise relax to 30 s). */
export const OUTBOUND_POLL = { pollingIntervalSeconds: 2, notifyPollingIntervalSeconds: 2 } as const;
const queueSettings = (name: string) => ({ ...FINISHED_KEPT, notify: WOKEN_QUEUES.includes(name) });

export async function startBoss(connectionString: string, role: ProcessRole = 'all'): Promise<PgBoss> {
  const boss = new PgBoss({
    connectionString,
    schema: 'pgboss',
    // Rule 197 — the process that takes jobs listens, so a woken queue's job starts at once.
    useListenNotify: takesJobs(role),
    // migrations run as the app role's owner; pg-boss manages its own schema
    // THE SPLIT — a web process sends jobs only: the cron and the queues' upkeep belong to the worker.
    ...(takesJobs(role) ? {} : { supervise: false, schedule: false }),
  });
  if (!takesJobs(role)) {
    // Every `work` call across the app registers nothing here: the worker process takes those jobs.
    (boss as { work: unknown }).work = async () => '';
  } else {
    // QUIET QUEUES — a timed queue is fetched every 30 s instead of every 2 s, unless its caller says otherwise.
    const work = boss.work.bind(boss) as (...a: unknown[]) => Promise<string>;
    (boss as { work: unknown }).work = (name: string, ...rest: unknown[]) => {
      if (!QUIET_QUEUES.includes(name)) return work(name, ...rest);
      const [first, ...more] = rest;
      return typeof first === 'function'
        ? work(name, { pollingIntervalSeconds: QUIET_POLL_SECONDS }, first, ...more)
        : work(name, { pollingIntervalSeconds: QUIET_POLL_SECONDS, ...(first as object) }, ...more);
    };
  }
  // D2 — the error's kind, code and frames; a database error's `detail` holds the row.
  boss.on('error', (err: Error) => console.error('[pg-boss]', loggableLine(err)));
  await boss.start();

  // Dead queues FIRST: pg-boss v12 validates the deadLetter target exists at
  // createQueue time (found by the production boot-and-probe — this function
  // had never run against a real database before).
  for (const name of Object.values(QUEUES)) {
    await boss.createQueue(`${name}.dead`, {});
  }
  for (const name of Object.values(QUEUES)) {
    await boss.createQueue(name, {
      retryLimit: 5,
      retryBackoff: true,
      retryDelay: 10,               // seconds, doubled per attempt
      deadLetter: `${name}.dead`,   // exhausted jobs land here and alert
      ...queueSettings(name),
    });
  }
  // A queue made by an older build keeps its old settings (createQueue changes nothing that exists), so the process
  // that takes jobs brings each one up to date at every boot.
  if (takesJobs(role)) {
    for (const name of Object.values(QUEUES)) await boss.updateQueue(name, queueSettings(name));
  }
  return boss;
}

export type InboundJob = {
  businessId: string;
  conversationId: string;
  messageId: string;
  text: string;
  /**
   * M34 — what the buyer actually sent. Optional so jobs queued by an older
   * build (which never set it) deserialize as text, which is what they were.
   * 'audio' routes through transcription before the turn; an untranscribable
   * note is REFUSED (audio_unheard), never treated as empty text.
   */
  messageType?: 'text' | 'image' | 'audio' | 'unsupported';
  /**
   * G2c — the provider's own type ('document', 'sticker', …), so an
   * unreadable message reaches a person by name instead of running a turn on
   * empty text. Optional for the same reason as `messageType`.
   */
  received?: string;
  /** CH7a — the shared post's or story's link, when the provider gave one. */
  ref?: string;
  /** CH7 — the shop's own post, reel or story it is about, by Meta's media id. */
  postId?: string;
  /** 5.4 — the provider's id of the message this answers (Meta's `reply_to.mid`). */
  replyToMid?: string;
  /** Provider media id for audio/image — short-lived, fetch promptly. */
  mediaId?: string | null;
  /**
   * G13 — a person typed what the buyer said and asked for an answer. The turn
   * runs on THOSE words: no fragment, no second message on the timeline (the
   * corrected note is already there), and no batching to wait out. Everything
   * after that is the ordinary turn — same guards, same price rules, same gate.
   */
  answerOnly?: boolean;
};

export type OutboundJob = {
  /** 0224 — the quote whose figure the reply carries, if any. */
  quoteId?: string | null;
  businessId: string;
  conversationId: string;
  reply: string;
  channel: string;
};

export type NotifyJob = {
  businessId: string;
  // Language-NEUTRAL event code (P3): the notify consumer localizes via t().
  kind: 'hot_lead' | 'handoff' | 'draft_waiting' | 'signup_digest' | 'allowance_warn' | 'allowance_reached' | 'deletion_requested' | 'deletion_reminder' | 'morning_summary' | 'order_proposed' | 'delivery_failed' | 'dead_letter' | 'backup_stale' | 'deletion_due' | 'app_error' | 'meta_errors' | 'self_demoted' | 'spend_breaker' | 'connection_approved' | 'connection_refused'
    | 'billing_trial_ending' | 'billing_payment_failed' | 'billing_lapsed' | 'plan_limit' | 'billing_trial_over'
    | 'plan_nearing' | 'plan_extra'
    | 'provider_refusing' | 'provider_answering' | 'provider_balance'
    | 'deploy_behind' | 'deploy_caught_up' | 'deploy_unseen' | 'deploy_seen_again'
    | 'backup_failed' | 'mailbox_disconnected' | 'comment_asking' | 'own_key_failing'
    | 'payment_paid_over'
    | 'site_changed'
    | 'replies_waiting' | 'window_closing';   // 0249 — jury fix C4: the desk's batched alerts (with `delivery_failed`)
   // rule 192 (0285) — own_key_failing: the workspace's own OpenAI or Anthropic key started failing
   // 0280 (rule 175) — site_changed: pages of the business's site changed and were read again; the new lines wait
   // payment links — a link paid more than the invoice still owed; the owner refunds, if anyone does   // 0167 — production an hour behind main, and caught up again; 0217 — a scheduled backup failed, a mailbox's grant died
  conversationId: string | null;
  /** 0249 — the desk's batched alerts (`DESK_KINDS`): how many things this one alert tells of. */
  count?: number;
  commentId?: string;
  /** `backup_stale` only: when the last completed backup was uploaded, ISO; null = never. */
  lastBackupAt?: string | null;
  /**
   * `deletion_due` only: the open requests within seven days of their thirty,
   * or past them — whose, which kind, asked when (ISO), and whether already
   * late when the check ran. Never the buyer and never the note.
   */
  deletionsDue?: { business: string; scope: 'workspace' | 'buyer'; askedAt: string; overdue: boolean }[];
  /** `app_error` only (CC-10): what went wrong, as `app_errors` holds it. */
  appError?: AppErrorAlertJob;
  /**
   * `meta_errors` only (CEIL): the workspaces over the line, the worst first —
   * the name, the day's counts and the provider's own words. Never a customer.
   */
  metaErrors?: { business: string; attempted: number; failed: number; errors: string[] }[];
  /** 0217 — `backup_failed`: which run, when (ISO), the step it was on and the job's own words. */
  backupFailure?: { name: string; at: string; step: string; reason: string };
  /** 0217 — `mailbox_disconnected`: the mailbox, and since when (ISO) it cannot send. */
  /** Rule 192 — `own_key_failing`: whose account (openai | anthropic), why, and since when (ISO). */
  ownKey?: { provider: 'openai' | 'anthropic'; failure: 'refused' | 'no_credit' | 'limited' | 'other'; since: string };
  mailbox?: { address: string; since: string };
  /** 0167 — `deploy_behind` / `deploy_caught_up`: what production runs, main's head, minutes waited, its first line. */
  deploy?: { running: string; main: string; minutes: number; title: string };
  /**
   * 2026-10-29 — `deploy_unseen` / `deploy_seen_again`: what production runs, how many minutes main was out of sight,
   * and (unseen only) GitHub's reason (`UNSEEN_WHYS` in src/pipeline/deployWatch.ts).
   */
  deployUnseen?: { running: string; minutes: number; why?: 'not_found' | 'refused' | 'limited' | 'other' };
  /** `signup_digest` only (G1): who signed up in the last day. Dates as ISO strings. */
  signups?: { business: string; kind: string | null; country: string | null; at: string }[];
  /** `signup_digest` (G7, KS4): every operator switch still on — which, for whom (null: everyone), since when (ISO). */
  flags?: { flag: string; business: string | null; since: string }[];
  /** `signup_digest` (G9): the day's sign-up forms, and how many came back with their code. Counts only. */
  forms?: { forms: number; codesUsed: number };
  /** `signup_digest` (G9): the workspaces that signed themselves up — how many, how many finished Practice, how many sent a first reply. */
  cohort?: { workspaces: number; practised: number; replied: number };
  /** `signup_digest` (MAIL): the last UTC day's codes and alerts, sent and held back by the daily caps. Counts only. */
  mail?: { codes: number; alerts: number; refused: number };
  /** `signup_digest` (KS6): asks to connect a first channel waiting for the operator. */
  approvals?: number;
  /** `morning_summary` (Phase 2a, 0150): whose summary, and which of their local days it is for. */
  personId?: string;
  summaryDay?: string;
  /** `signup_digest` (Phase 1, 0149): the sign-up check's day — asked for a card first, refused, and why. */
  check?: { cards: number; refused: number; why: { outcome: 'card' | 'refused'; reason: string; n: number }[] };
  /** BILL: the trial's end (`billing_trial_ending`), ISO. */
  billingAt?: string;
  /** `plan_nearing` / `plan_extra` / `plan_limit` (0246): the plan's customers a month, and what a further one costs where it is charged. */
  plan?: { customers: number; extraMinor?: number; currency?: string };
  /** `spend_breaker` (KS5): the installation's day so far, and its ceiling. */
  spend?: { tokens: number; calls: number; maxTokens: number; maxCalls: number };
  /** `self_demoted` (R5): which capabilities stepped back on their own, and why (`DemotionReason` codes). */
  demoted?: { capabilities: string[]; reasons: string[]; narrowed?: string[]; everywhere?: string[] };
  /** `allowance_warn` / `allowance_reached` (G3): how much is used, and when it renews (ISO). */
  allowancePct?: number;
  renewsAt?: string;
  /**
   * `provider_refusing` / `provider_answering` (0128): the model provider's
   * billing refusal — who (the provider's name), since when (ISO), which step
   * of the escalation (0 = the first), its own words; and for the end, until
   * when. The operator's only: never sent to an owner.
   */
  providerRefusal?: { provider: string; since: string; step: number; words: string; until?: string };
  /**
   * `provider_balance` (0128): the step, the paying currency's figures, the
   * floor and the days left at the recent spend. The operator's only.
   */
  providerBalance?: { provider: string; step: string; currency: string; total: number; floor: number | null; daysLeft: number | null; available: boolean };
};

/**
 * FAIR (the one-month build order, 2026-09-30) — one inbound queue, shared
 * fairly between workspaces.
 *
 * Every inbound job carries its workspace as its pg-boss GROUP, and the worker
 * runs `INBOUND_WORK.localConcurrency` jobs at once, at most
 * `localGroupConcurrency` of them for any one workspace. One workspace's
 * backlog then holds one worker and
 * every other workspace is answered by the rest — before, one worker took one
 * job per poll for everybody, and a dozen of one tenant's messages held
 * another's for 24 seconds (found in the integration run for #130).
 *
 * One at a time per workspace also means one at a time per conversation: the
 * advisory lock in the worker stays the belt to this brace.
 */
//
// The IN-PROCESS count, not pg-boss's database one: the database count races —
// three workers that poll in the same millisecond each see nobody running and
// each take one of the same workspace's jobs (tests/integration/fair-queue.test.ts
// caught it). The in-process count is settled synchronously after each fetch
// and puts any excess job back. pg-boss takes one or the other; production runs
// ONE replica, so this is the installation's limit. With more replicas it
// becomes one per workspace per replica.
//
// And THREE WORKERS WHOSE POLLS ARE A THIRD OF AN INTERVAL APART, not one
// registration of three: three workers that poll in the same instant are each
// handed one of the three OLDEST jobs, and when those are all one workspace's,
// two are put back — one job per poll for everybody, the backlog first, which
// is the unfairness this exists to end (the fairness test caught it). Apart,
// each fetch sees the workspace already running and passes over it.
export const INBOUND_WORK = { workers: 3, pollSeconds: 2, localGroupConcurrency: 1 } as const;
/**
 * THE RUSH (2026-12-11) — how many customers' turns one worker process runs at once: `INBOUND_WORKERS`; unset, the pool's
 * size less two, between 3 and 8 (8 on the default pool of 10). At most 24. Each worker holds one turn (and one database connection while it writes), so this is the process's
 * ceiling: with a model that takes ~3 s a turn, three workers answer about one customer a second. A busy installation
 * raises it, or runs a second worker process; one workspace still has one turn at a time in each.
 */
export function inboundWorkers(env: Readonly<Record<string, string | undefined>> = process.env): number {
  // Unset: as many as the pool leaves room for beside two connections for everything else, between 3 and 8.
  const pool = Number((env['DATABASE_POOL_MAX'] ?? '').trim() || 10);
  const fallback = Number.isInteger(pool) ? Math.max(INBOUND_WORK.workers, Math.min(8, pool - 2)) : INBOUND_WORK.workers;
  const n = Number((env['INBOUND_WORKERS'] ?? '').trim() || fallback);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, 24) : fallback;
}
export const inboundGroup = (businessId: string): { readonly id: string } => ({ id: businessId });

/**
 * Enqueue an inbound message. The `singletonKey` enforces nothing on this queue
 * (standard policy, no window — see the top of this file). Two messages of one
 * conversation never race because the worker takes the per-conversation lock
 * (`lockConversation`) before it reads the batch; one message is never answered
 * twice because its fragment row is marked `processed_in` by the turn that
 * answers it. The group runs one job per workspace per worker.
 */
export async function enqueueInbound(
  boss: PgBoss, job: InboundJob,
  /** Audit batch 1 (A2) — a transaction to queue it in: the job commits with the message's row, or neither does. */
  db?: { executeSql(text: string, values?: unknown[]): Promise<{ rows: unknown[] }> },
): Promise<void> {
  await boss.send(QUEUES.inbound, job, {
    singletonKey: job.conversationId,
    retryLimit: 3,
    group: inboundGroup(job.businessId),
    ...(db ? { db } : {}),
  });
}
