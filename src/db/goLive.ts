import { withTenantTx, type Db } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { setupProgress } from './setup.js';
import { loadPilotReadiness } from '../api/web/pilot.js';
import { activeAllowlistCount } from '../channels/allowlist.js';

/**
 * Jury fix D1 (SELLER-2, IA-3, IA-M3, AGENT-7, DESIGN-31, SELLER-M2) — THE ONE READINESS LIST.
 *
 * "Am I ready to go live?" had seven answers with seven counts (Getting started's five steps and its checklist, Going
 * live's "Not yet", Practice's eight, How you sell's nine, Books' five, Today's card). This is the one list every page
 * reads: each step is the SAME fact the gate reads (`loadPilotReadiness().readyToLaunch`, `setupProgress`), so it can
 * never say "Done" for a step another page still treats as blocking. Every page other than Go live links here and
 * repeats no number.
 *
 * A step is the owner's (`todo` until done) or someone else's (`waiting`: the operator's checks — the owner can only
 * ask). Minutes are an honest estimate of the owner's own time, said per step and in total; a waiting step costs the
 * owner none.
 */
export type GoLiveStepKey =
  | 'profile' | 'products' | 'prices' | 'knowledge' | 'claims' | 'name' | 'channel' | 'practice' | 'outside' | 'start';
export const GO_LIVE_STEPS: readonly GoLiveStepKey[] =
  ['profile', 'products', 'prices', 'knowledge', 'claims', 'name', 'channel', 'practice', 'outside', 'start'];

/** The owner's own time per step, in minutes (an estimate shown as one; the operator's checks take none of it). */
export const GO_LIVE_MINUTES: Readonly<Record<GoLiveStepKey, number>> = {
  profile: 3, products: 10, prices: 3, knowledge: 5, claims: 2, name: 1, channel: 10, practice: 10, outside: 0, start: 1,
};

/** Jury fix D3 — Go live, the one page: the list, Start, Stop and what waits on others (the Assistant-area map). */
export const GO_LIVE_PATH = '/app/assistant/go-live';

/** Where each step is done: its own form, at an address that answers itself (D2). */
export const GO_LIVE_HREF: Readonly<Record<GoLiveStepKey, string>> = {
  profile: '/app/settings/business/profile', products: '/app/products/add', prices: '/app/products/price-limits',
  knowledge: '/app/assistant/knowledge', claims: '/app/settings/assistant/promises#certs',
  name: '/app/settings/assistant/name', channel: '/app/settings/channels', practice: '/app/assistant/practice',
  outside: `${GO_LIVE_PATH}#step-outside`, start: `${GO_LIVE_PATH}#step-start`,
};

export type GoLiveStepState = 'done' | 'todo' | 'waiting';
export type GoLiveStep = { readonly key: GoLiveStepKey; readonly state: GoLiveStepState; readonly minutes: number; readonly href: string };

export type GoLiveFacts = Readonly<Record<Exclude<GoLiveStepKey, 'outside'>, boolean>> & {
  /** The operator's own checks (a backup that restored, the keys changed): never the owner's to do. */
  readonly outside: boolean;
  /**
   * PR 507 review — no number may be messaged yet: Start refuses (`no_allowlist`), so the Start step is not done, opens
   * the page where the first number is added, and the list is never "All ready".
   */
  readonly numbersNeeded?: boolean;
  /** Jury fix D7 (SELLER-9) — factory certifications are a step only for a factory. Absent: asked. */
  readonly certsAsked?: boolean;
};

/** Where the first number the assistant may message is added (activation's `no_allowlist`). */
export const TEST_NUMBERS_HREF = '/app/settings/channels/whatsapp/test-numbers';

export type GoLiveList = {
  readonly steps: readonly GoLiveStep[];
  /** THE count: steps done, of every step. */
  readonly done: number;
  readonly total: number;
  /** The first of the owner's steps still to do, else null. */
  readonly next: GoLiveStepKey | null;
  /** The owner's minutes left, summed over their open steps. */
  readonly minutesLeft: number;
  readonly complete: boolean;
  /** A workspace that signed itself up practises with its checklist; one the operator made, with the fixed run. */
  readonly selfServe: boolean;
};

export function goLiveFrom(f: GoLiveFacts, selfServe = true): GoLiveList {
  // The operator's checks apply only to a workspace the operator made (G6): a self-serve one is never shown them.
  const steps = GO_LIVE_STEPS.filter((key) => !(selfServe && key === 'outside') && !(key === 'claims' && f.certsAsked === false)).map((key): GoLiveStep => ({
    key, href: key === 'start' && f.numbersNeeded ? TEST_NUMBERS_HREF : GO_LIVE_HREF[key], minutes: GO_LIVE_MINUTES[key],
    state: f[key] && !(key === 'start' && f.numbersNeeded) ? 'done' : key === 'outside' ? 'waiting' : 'todo',
  }));
  const done = steps.filter((s) => s.state === 'done').length;
  return {
    steps, done, total: steps.length,
    next: steps.find((s) => s.state === 'todo')?.key ?? null,
    minutesLeft: steps.filter((s) => s.state === 'todo').reduce((n, s) => n + s.minutes, 0),
    complete: done === steps.length,
    selfServe,
  };
}

export async function loadGoLiveList(db: Db, businessId: BusinessId): Promise<GoLiveList> {
  const pr = await loadPilotReadiness(db, businessId);
  const setup = await withTenantTx(db, businessId, (tx) => setupProgress(tx, businessId));
  const step = (s: string) => setup.steps.find((x) => x.step === s)?.done ?? false;
  // The same allowlist Start reads (activationPreconditions): with none, the list never says "All ready".
  const numbers = await activeAllowlistCount(db, businessId);
  // The same practice answer the gate holds a workspace to: its checklist if it signed itself up, else the fixed run.
  const practice = pr.ready ? pr.ready.complete : pr.detected.sandbox;
  const outside = pr.selfServe === true
    || ((!!pr.backupVerifiedAt || !!pr.attest.backupTestedAt) && !!pr.attest.secretsRotatedAt);
  return goLiveFrom({
    profile: pr.detected.profile && step('profile'),
    products: pr.detected.products && step('products'),
    prices: pr.detected.priceRules,
    knowledge: pr.detected.knowledge,
    claims: pr.detected.claims,
    name: !!pr.attest.assistantNamedAt,
    channel: pr.detected.channel,
    numbersNeeded: numbers < 1,
    practice,
    outside,
    start: !!pr.attest.ownerReadyAt,
    certsAsked: pr.certsAsked !== false,
  }, pr.selfServe === true);
}
