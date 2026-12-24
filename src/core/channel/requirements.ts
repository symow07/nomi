import { mayUseDomain } from '../outreach/domain.js';
import type { DomainCheck } from '../outreach/domain.js';
import type { Requirement } from './registry.js';
import type { TemplateState } from './window.js';

/** C4.a — moved here from `api/web/channels.ts`, unchanged. */
export type DomainState = { readonly check: DomainCheck | null; readonly checkedAt: Date | null };

/** which of the registry's named requirements are actually true here. */
export function satisfiedRequirements(
  templateState: TemplateState, domain: DomainState | null, now: Date,
): ReadonlySet<Requirement> {
  const s = new Set<Requirement>();
  if (templateState === 'approved') s.add('approved_template');
  // the SAME predicate the send path uses, TTL and all.
  if (mayUseDomain({ check: domain?.check ?? null, checkedAt: domain?.checkedAt ?? null }, now).ok) {
    s.add('verified_sending_domain');
  }
  return s;
}

