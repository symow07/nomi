import { zoneForSignup } from './zones.js';
import { currencyForSignup } from './currencies.js';
import type { Currency } from '../types/money.js';
import {
  isBusinessKind, isTeamSize, isChannelUsed, isCountryCode, canonicalCountry, normalizeWebsite,
  type BusinessKind, type TeamSize, type ChannelUsed,
} from './business.js';

/**
 * A1 — what a business types to become a tenant, and whether it may.
 *
 * Pure: no database, no clock, no hashing. The route hashes and provisions;
 * this decides only whether the four things she typed are usable, and says
 * WHICH one is not, so the page can put the sentence beside the field.
 */

export type SignupMode = 'open' | 'invite' | 'closed';

/**
 * Who may create a tenant on this installation.
 *
 *   open    anyone who reaches the page
 *   invite  only someone holding a ticket the operator made (the default)
 *   closed  nobody; the page says so
 *
 * Unset or unrecognised is `invite`: an installation that has not decided is
 * one that has not agreed to pay for strangers' practice runs.
 */
export function signupModeFrom(raw: string | undefined): SignupMode {
  const v = (raw ?? '').trim().toLowerCase();
  return v === 'open' || v === 'closed' ? v : 'invite';
}

/**
 * BOT (0114) — the mode in force on this request. The operator's switch in the
 * database (`signup_settings`, null when unset) wins over the deployment's
 * SIGNUP_MODE. Open needs two things the installation may lack: its own sender
 * for the code (G1 — without one, closed) and a bot check before any code is
 * sent (BOT — without one, invite: only someone holding an invitation can make
 * Nomi mail a code).
 */
export function signupModeInForce(
  set: SignupMode | null, deployment: SignupMode, has: { readonly mail: boolean; readonly botCheck: boolean },
): SignupMode {
  const mode = set ?? deployment;
  if (mode !== 'open') return mode;
  if (!has.mail) return 'closed';
  return has.botCheck ? 'open' : 'invite';
}

/** G1 — `SIGNUP_CAP`: how many self-serve workspaces may exist; a whole number above zero, else no cap. */
export function signupCapFrom(raw: string | undefined): number | null {
  const n = Number((raw ?? '').trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

export type SignupInput = {
  readonly factory: string; readonly name: string; readonly email: string;
  readonly password: string; readonly invite: string;
  /** A2 — about the business. `channels` is what the form posted: one value, several, or none. */
  readonly kind: string; readonly sells: string; readonly country: string;
  readonly website: string; readonly teamSize: string; readonly channels: readonly string[];
  /** TZ — the zone picked, where the country has several; empty otherwise. */
  readonly zone?: string;
  /** CUR — the currency picked, where the country's own is not on the list; empty otherwise. */
  readonly currency?: string;
  /** G1 — the terms box: 'on' when she agreed. */
  readonly terms?: string;
  /**
   * AGE — jury fix J1 (2026-12-07; SELLER-16, STRAT-29): "I am 18 or older", one tick. The number asked before was
   * personal data with no reason given; the terms already require an adult, and only whether it was confirmed is kept.
   */
  readonly adult?: string;
};

export type SignupField = 'factory' | 'name' | 'email' | 'password' | 'invite'
  | 'kind' | 'sells' | 'country' | 'website' | 'teamSize' | 'zone' | 'currency' | 'terms' | 'adult';
export type SignupProblem =
  | 'factory_missing' | 'name_missing' | 'email_invalid'
  | 'password_short' | 'password_long' | 'password_is_email' | 'invite_missing'
  | 'kind_missing' | 'sells_missing' | 'country_missing' | 'website_invalid' | 'team_size_missing'
  | 'zone_missing' | 'currency_missing' | 'terms_missing'
  /** AGE — the "18 or older" box was not ticked: refused by name, and nothing is sent. */
  | 'adult_missing';

/*
 * AGE (docs/PRE-LAUNCH.md item 1, 2026-10-08) — the youngest who may sign a business up is 18: signing up agrees to
 * terms for a business, so the age is an adult's, which also keeps every child under COPPA's thirteen out. Since jury
 * fix J1 it is one tick that names the age ("I am 18 or older", `signup.adult`); only that it was ticked is kept
 * (`businesses.owner_adult_at`).
 */

/** What sign-up learned about the business, in the shape `provision_workspace` takes. */
export type BusinessProfile = {
  /**
   * Jury fix J1 — sign-up asks the kind, the country and nothing else about the business. What it sells, its website,
   * its team size and its channels are asked in context later (Business profile), so they may be empty here.
   */
  readonly kind: BusinessKind; readonly sells: string | null; readonly country: string;
  readonly website: string | null; readonly teamSize: TeamSize | null; readonly channels: readonly ChannelUsed[];
  /** TZ — the workspace's own time zone: the country's only one, or the one picked. */
  readonly zone: string;
  /** CUR — the workspace's one currency: the country's own, or the one picked. */
  readonly currency: Currency;
};

export type ValidSignup = {
  readonly factory: string; readonly name: string; readonly email: string;
  readonly password: string; readonly invite: string | null;
  readonly profile: BusinessProfile;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Deliberately loose: the only proof an address works is a mail that arrives.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (raw: string): string => raw.trim().toLowerCase();
/** PWR — the same loose shape sign-up asks of an address, for the door's "e-mail me a link". The length first: anyone can post this. */
export const isEmailShape = (email: string): boolean => email.length <= 254 && EMAIL.test(email);

export function validateSignup(
  input: SignupInput, opts: { readonly mode: SignupMode; readonly passwordMin: number; readonly passwordMax: number },
): { ok: true; value: ValidSignup } | { ok: false; problems: Partial<Record<SignupField, SignupProblem>> } {
  const factory = input.factory.trim().slice(0, 120);
  const name = input.name.trim().slice(0, 80);
  const email = normalizeEmail(input.email);
  const invite = input.invite.trim();
  const problems: Partial<Record<SignupField, SignupProblem>> = {};

  if (!factory) problems.factory = 'factory_missing';
  // J1 — the owner's own name is asked later, where people see it (Team asks whoever is called by the business's
  // name); until then the owner is called by the business's name, as before a name was given.
  const ownerName = name || factory.slice(0, 80);
  if (email.length > 254 || !EMAIL.test(email)) problems.email = 'email_invalid';
  if (input.password.length < opts.passwordMin) problems.password = 'password_short';
  else if (input.password.length > opts.passwordMax) problems.password = 'password_long';
  else if (email && input.password.trim().toLowerCase() === email) problems.password = 'password_is_email';
  if (opts.mode === 'invite' && !UUID.test(invite)) problems.invite = 'invite_missing';
  // G1 — the terms, agreed in so many words: a box she ticks, never a default.
  if (input.terms !== 'on') problems.terms = 'terms_missing';
  // AGE — one tick that names the age (J1); never a default.
  if (input.adult !== 'on') problems.adult = 'adult_missing';

  // A2 — about the business. Since J1 only the kind and the country are asked here (the country decides the time
  // zone, the currency and the EU/UK hold); the rest is optional and, when a form still sends it, kept if usable.
  const kind = input.kind.trim();
  const sells = input.sells.trim().replace(/\s+/g, ' ').slice(0, 300);
  const country = input.country.trim().toUpperCase();
  const teamSize = input.teamSize.trim();
  const website = normalizeWebsite(input.website);
  if (!isBusinessKind(kind)) problems.kind = 'kind_missing';
  if (!isCountryCode(country)) problems.country = 'country_missing';
  // TZ — a country with one zone gets it; one with several is asked which, the
  // form coming back with the question like any answer still missing.
  const zone = isCountryCode(country) ? zoneForSignup(canonicalCountry(country), (input.zone ?? '').trim()) : null;
  if (isCountryCode(country) && !zone) problems.zone = 'zone_missing';
  // CUR — a country whose money is on the list sells in it; any other is
  // asked which of the list, the form coming back with the question.
  const currency = isCountryCode(country) ? currencyForSignup(canonicalCountry(country), input.currency) : null;
  if (isCountryCode(country) && !currency) problems.currency = 'currency_missing';
  // Channels are optional and cannot be wrong: what is not on the list is dropped.
  const channels = [...new Set(input.channels.map((c) => c.trim()).filter(isChannelUsed))];

  if (Object.keys(problems).length > 0 || !isBusinessKind(kind) || !zone || !currency) return { ok: false, problems };
  return {
    ok: true,
    value: {
      factory, name: ownerName, email, password: input.password, invite: UUID.test(invite) ? invite.toLowerCase() : null,
      profile: {
        kind, sells: sells || null, country: canonicalCountry(country), website: website.ok ? website.value : null,
        teamSize: isTeamSize(teamSize) ? teamSize : null, channels, zone, currency,
      },
    },
  };
}
