import { AsyncLocalStorage } from 'node:async_hooks';
import { t as sayPlain, tn as countedPlain, ASSISTANT_FALLBACK, type MessageKey } from '../../core/owner/i18n/messages.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { SetupProgress } from '../../db/setup.js';
import { rtl, isolate, hasFigure, isolateFigures } from './values.js';
import { withZone, withCountry } from './zone.js';

/**
 * A5.2 — her name, for THIS request. D — and the two other facts every page
 * draws from before it says anything.
 *
 * Every sentence that says `{name}` used to be filled from one constant per
 * language. A business now names its own assistants, so the name is a fact
 * about the request: the main assistant's on a page about the whole business,
 * the conversation's own on a page about one conversation. Whether the
 * outreach area exists for this workspace, and how far its setup has come, are
 * facts of the same kind, fetched by the same look-up (`workspaceFacts`), so
 * they ride in the same scope — a second scope would be a second thing to
 * forget to open.
 *
 * The catalogue stays pure — it cannot know about requests — so the web layer
 * wraps it. Outside a scope (a test rendering a page directly, a public page)
 * there is no name, no outreach area and no setup to report.
 */
export type RequestScope = {
  readonly name: string | null;
  /** More than one assistant: the nav says "Team" instead of a name. */
  readonly several: boolean;
  /** The outreach area (sequences, prospects, writing first) is shown here. */
  readonly outreach: boolean;
  /** Null outside a workspace — a public page, a test rendering a fragment. */
  readonly setup: SetupProgress | null;
  /**
   * CC-14 — the business's own name, as the owner typed it at sign-up or last
   * saved it. The shell leads with it; absent (outside a workspace, or a
   * look-up that failed), the shell says what it always said.
   */
  readonly business?: string | null;
  /**
   * The design pass — how many customers need the owner now (Buyers' "Needs
   * you"), for the rail's one number. Read fresh on every page, never cached:
   * a count that lags is a count that lies. Absent: the rail shows none.
   */
  readonly needsYou?: number | null;
  /**
   * The warmth run (w4-whole-03) — the second the latest customer began to
   * wait for this reader, drawn into the rail's mark with the count, so the
   * page's script is told of a NEWCOMER, not of a number that moved.
   */
  readonly needsYouAt?: number | null;
  /** TZ — the workspace's time zone; every date and time on its pages is said in it. */
  readonly zone?: string;
  /** Phase 9 (V1-009) — the workspace's country, for how an amount is written on its pages. */
  readonly country?: string | null;
  /** D4 (2026-10-12) — the subscription lapsed: the workspace is frozen, and every page says so. */
  readonly frozen?: boolean;
  /** 4.1 (0240) — why it is frozen: the subscription lapsed, or the trial ended with no card. */
  readonly frozenWhy?: 'lapsed' | 'trial_over' | null;
  /** A6 (0176) — the books are switched on for this workspace. */
  readonly books?: boolean;
  readonly exportTrade?: boolean;
  /** A6 — who is looking, for which mode's switch the shell offers: the owner, the team, or the accountant. */
  readonly viewerRole?: 'owner' | 'team' | 'lead' | 'accountant';
  /** The navigation block — this installation can read a Meta ad account, so Reports offers Ad spend. */
  readonly ads?: boolean;
  /**
   * The settings overhaul (rule 104, the owner's condition 3) — which of web chat, Telegram and TikTok this installation
   * can connect today. Each has a page and a menu item only while it can; otherwise it is a row on Channels that says
   * "Not set up here yet". The same facts the channel screens read (`served`).
   */
  readonly channelsHere?: { readonly chat: boolean; readonly telegram: boolean; readonly tiktok: boolean; readonly tiktokShop?: boolean };
  /** Jury fix E11: payment links are listed only where they run live (Stripe Connect in live mode). */
  readonly paymentLinks?: boolean;
  /**
   * Jury fix E15 — how replies go out right now, for the one sending mark (`sendingStatus.ts`). Read fresh for the
   * pages that show it (Today, the Inbox, a conversation), from `aloneNow`; absent elsewhere.
   */
  readonly messagingEnabled?: boolean;
  readonly sending?: SendingState;
  /**
   * Jury fix IA-M7 — how many things wait on a section sidebar's own pages, by the item's address (Books' overdue
   * invoices, unmatched bank lines, receipts to check). Read only on the area's own pages; absent elsewhere.
   */
  readonly sideCounts?: Readonly<Record<string, number>>;
  /**
   * Jury fix DESK-43 — how many conversations a person on the team holds, for the Inbox sidebar's "With your team",
   * listed where the Inbox's own tab is: when someone holds one. Read with the rail's count.
   */
  readonly teamHolds?: number;
  /** Rule 178 — what waits for this person from the team (mentions not seen, messages not read), for Team on the rail. */
  readonly teamNew?: number;
};
/** Jury fix E15 — the three states of the one sending mark: replies go out alone, wait for the owner, or are stopped. */
export type SendingState = 'alone' | 'waits' | 'stopped';

const scope = new AsyncLocalStorage<RequestScope>();

/** Run `fn` with these facts in force — the preHandler's call, once per request. */
export const withWorkspace = <T>(facts: RequestScope, fn: () => T): T =>
  scope.run(facts, () => withZone(facts.zone ?? 'UTC', () => withCountry(facts.country ?? null, fn)));

/**
 * Run `fn` with this name in force. A blank name leaves things as they were.
 * Nested inside a request (a page about one conversation narrowing to that
 * conversation's assistant) it keeps the request's other facts.
 */
export const withAssistantName = <T>(
  name: string | null | undefined, fn: () => T, several = false,
): T => {
  if (!name) return fn();
  const outer = scope.getStore();
  return scope.run({
    ...outer, name, several, outreach: outer?.outreach ?? false, setup: outer?.setup ?? null, business: outer?.business ?? null,
    needsYou: outer?.needsYou ?? null, needsYouAt: outer?.needsYouAt ?? null, frozen: outer?.frozen ?? false, frozenWhy: outer?.frozenWhy ?? null,
    books: outer?.books ?? false, ...(outer?.viewerRole ? { viewerRole: outer.viewerRole } : {}),
  }, fn);
};

/**
 * Phase 9 of the warmth run (w4-settings-a-24) — the rail's count for a page
 * drawn where the request's own look-up does not read it: a form sent back
 * from a POST. Inside a request it keeps the request's other facts; outside
 * one there is no rail to count for.
 */
export const withNeedsYou = <T>(needsYou: number | null, fn: () => T): T => {
  const outer = scope.getStore();
  return outer ? scope.run({ ...outer, needsYou }, fn) : fn();
};

/** D4 — is this workspace frozen (its subscription lapsed)? Outside a scope: no. */
export const workspaceFrozen = (): boolean => scope.getStore()?.frozen ?? false;
/** 4.1 — why: 'trial_over' when the trial ended with no card saved; else the lapse D4 was written for. */
export const workspaceFrozenWhy = (): 'lapsed' | 'trial_over' => scope.getStore()?.frozenWhy === 'trial_over' ? 'trial_over' : 'lapsed';

/** A6 — are the books switched on for this workspace? Outside a scope: no. */
export const exportSettingsShown = (): boolean => scope.getStore()?.exportTrade ?? true;
export const booksShown = (): boolean => scope.getStore()?.books ?? false;
/** A6 — who is looking. Outside a scope (a fragment drawn in a test): the owner, as every page was before roles. */
export const viewerRole = (): 'owner' | 'team' | 'lead' | 'accountant' => scope.getStore()?.viewerRole ?? 'owner';

/** Is the outreach area shown for this workspace? Outside a scope: no. */
export const adsShown = (): boolean => scope.getStore()?.ads ?? false;
export const outreachShown = (): boolean => scope.getStore()?.outreach ?? false;
/**
 * Rule 104 — can this installation connect the channel today? False outside a workspace and wherever the host has not
 * set it up: the reason the channel's own screen prints "Not set up here yet". One function per channel, read by the
 * Settings menu and by the Channels table.
 */
export const webChatConnectable = (): boolean => scope.getStore()?.channelsHere?.chat ?? false;
export const telegramConnectable = (): boolean => scope.getStore()?.channelsHere?.telegram ?? false;
export const tiktokConnectable = (): boolean => scope.getStore()?.channelsHere?.tiktok ?? false;
/** Rule 201 — TikTok Shop, where this installation has the Partner Center app. */
export const tiktokShopConnectable = (): boolean => scope.getStore()?.channelsHere?.tiktokShop ?? false;
/** Jury fix E11 — a page whose whole content is "not yet" is not listed: payment links appear once they run live. */
export const paymentLinksShown = (): boolean => scope.getStore()?.paymentLinks ?? false;
/** Jury fix E15 — the sending state read for this page, or null where the page does not show it. */
export const messagingOff = (): boolean => scope.getStore()?.messagingEnabled === false;
export const sendingNow = (): SendingState | null => scope.getStore()?.sending ?? null;

/** CC-14 — the business's name for this request, or null outside a workspace. Never blank. */
export const businessName = (): string | null => {
  const n = scope.getStore()?.business?.trim();
  return n ? n : null;
};

/** How many customers need the owner now, for the rail; null outside a workspace or when it could not be read. */
export const needsYouCount = (): number | null => scope.getStore()?.needsYou ?? null;
/** Jury fix IA-M7 — the section sidebar's counts for this request (`RequestScope.sideCounts`). */
export const sideCounts = (): Readonly<Record<string, number>> => scope.getStore()?.sideCounts ?? {};
/** Jury fix DESK-43 — conversations a person on the team holds (`RequestScope.teamHolds`); 0 when not read. */
export const teamHolds = (): number => scope.getStore()?.teamHolds ?? 0;
/** Rule 178 — what waits from the team for this person (`RequestScope.teamNew`); 0 when not read. */
export const teamNewCount = (): number => scope.getStore()?.teamNew ?? 0;
/** When the latest customer began to wait (seconds), for the rail's mark; 0 when nobody does or it could not be read. */
export const needsYouSince = (): number => scope.getStore()?.needsYouAt ?? 0;

/** How far setup has come, for the badge and the Today card. Outside a scope: nothing to say. */
export const setupState = (): SetupProgress | null => scope.getStore()?.setup ?? null;

/**
 * The name in force here, else "Your assistant" — capitalised, because a caller
 * that prints this on its own prints a label. Passed into `t` as `{name}`, the
 * catalogue sets the case for where it lands in the sentence.
 */
export const assistantName = (locale: Locale): string => {
  const fallback = ASSISTANT_FALLBACK[locale];
  return scope.getStore()?.name ?? fallback.charAt(0).toLocaleUpperCase() + fallback.slice(1);
};


/**
 * The design pass §9 — a figure inside a sentence is a value like any other:
 * on a right-to-left page each parameter that carries a digit or a currency
 * sign goes in isolated (`values.ts`), so "{n} رسائل" and "{price}" keep their
 * order whatever surrounds them. Words stay as they are.
 */
const isolated = (locale: Locale, params: Record<string, string | number> | undefined): Record<string, string | number> | undefined => {
  if (!params || !rtl(locale)) return params;
  const out: Record<string, string | number> = {};
  // A text that carries a figure goes in whole ("Tote 38x40cm", "1.95 US$");
  // a bare number is left to the sentence, so "{done}/{total}" reads as one.
  for (const [k, v] of Object.entries(params)) out[k] = typeof v === 'string' && hasFigure(v) ? isolate(locale, v) : v;
  return out;
};

/** `t`, with `{name}` filled from the request — and, right to left, every figure isolated. An explicit `name` still wins. */
export const t = (locale: Locale, key: MessageKey, params?: Record<string, string | number>): string =>
  isolateFigures(locale, sayPlain(locale, key, { ...(scope.getStore()?.name ? { name: scope.getStore()!.name! } : {}), ...isolated(locale, params) }));

/**
 * A counted sentence (`tn` in the catalogue): the form the language gives the
 * count, `{n}` the count as the language writes it — isolated on a
 * right-to-left page, like every figure — and `{name}` from the request.
 */
export const tn = (locale: Locale, base: string, n: number, params?: Record<string, string | number>): string =>
  isolateFigures(locale, countedPlain(locale, base, n, { ...(scope.getStore()?.name ? { name: scope.getStore()!.name! } : {}), ...isolated(locale, params) }));

/**
 * The facts per business, remembered for a minute so a page costs no extra
 * look-up, and forgotten the moment any of them changes — a rename, a
 * confirmed name, a step of setup completed. `null` is a real answer ("no row
 * yet") and is remembered too.
 */
export type WhoAnswers = { readonly name: string | null; readonly several: boolean };

export type NameCache<T extends object = WhoAnswers> = {
  get(businessId: string, now: number): T | undefined;
  set(businessId: string, who: T, now: number): void;
  evict(businessId: string): void;
};

export function makeNameCache<T extends object = WhoAnswers>(ttlMs = 60_000, maxKeys = 5000): NameCache<T> {
  const held = new Map<string, { readonly who: T; readonly at: number }>();
  return {
    get(businessId, now) {
      const hit = held.get(businessId);
      if (!hit) return undefined;
      if (now - hit.at >= ttlMs) { held.delete(businessId); return undefined; }
      return hit.who;
    },
    set(businessId, who, now) {
      held.set(businessId, { who, at: now });
      if (held.size > maxKeys) {
        const first = held.keys().next().value;
        if (first !== undefined) held.delete(first);
      }
    },
    evict(businessId) { held.delete(businessId); },
  };
}
