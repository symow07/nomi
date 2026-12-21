import type { TemplateState } from './window.js';

/**
 * Outside the WhatsApp reply window, eligibility depends on both provider
 * credentials and approved templates. Credentials alone prove no approval.
 * TEMPLATE_ENTRY_POINT records where the send path reads this state.
 */

export type TemplateReadiness = {
  /** What the send path will be told, derived from the installation. */
  readonly state: TemplateState;
  /** Can a conversation be re-opened after the 24-hour window closes? */
  readonly canReopenWindow: boolean;
  /**
   * True while the ONLY thing standing between the product and re-engagement is
   * an approval nobody in this repository can grant. Being explicit about this
   * is the point: it is not a bug, not a missing feature, and not something a
   * deploy fixes.
   */
  readonly awaitingExternalApproval: boolean;
};

export function templateReadiness(state: TemplateState): TemplateReadiness {
  return {
    state,
    canReopenWindow: state === 'approved',
    awaitingExternalApproval: state !== 'approved',
  };
}

/**
 * M25 — the state itself, DERIVED. This is what replaced the hardcoded literal
 * `channelStore.load` used to put into every `ConversationSendContext`.
 *
 * WHERE THE TRUTH LIVES. A template is approved by Meta, not by us, and the
 * product must not call Meta to find out. So it is told, the same way every
 * other Meta fact is: the operator records it beside the credentials.
 *
 * WHAT THIS DOES NOT CLAIM. Not that a template will send — nothing here calls
 * anything, and the worker still hands the conversation back to the owner. It
 * decides only what is TRUE of this installation, so the refusal the owner
 * reads is derived rather than assumed.
 *
 * Fail closed, as everywhere else: anything unresolved is 'none', the state
 * that keeps a message with the owner.
 */
export type TemplateFacts = {
  /** A messaging provider is wired (WHATSAPP_PROVIDER is not 'disabled'). */
  readonly providerConfigured: boolean;
  /** Templates the operator has recorded as APPROVED by the provider. */
  readonly approvedTemplates: readonly string[];
};

export function templateState(f: TemplateFacts): TemplateState {
  // No provider means no template can leave whatever is approved — reporting
  // 'approved' here would be readiness the installation does not have.
  if (!f.providerConfigured) return 'none';
  return f.approvedTemplates.some((t) => t.trim() !== '') ? 'approved' : 'none';
}

/**
 * Parse the operator's list. Forgiving about spacing and empty entries, and
 * deliberately unforgiving about everything else: this is the only thing
 * between "a template exists" and "we told the owner one does".
 *
 * `'rejected'` is never derived. A rejected template is simply not approved,
 * and from outside Meta the two are indistinguishable; inventing the
 * distinction would be a status we cannot substantiate. The value stays in
 * `TemplateState` because `sendPlan` handles it and a future status sync can
 * produce it honestly.
 */
export function parseApprovedTemplates(raw: string | undefined): readonly string[] {
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter((s) => s !== '');
}

/**
 * The single place an approved template enters the send path.
 *
 * M25 replaced the literal with `templateState(...)`, resolved once at the
 * composition root and threaded into `channelStore`. `sendPlan` returns
 * `send_template` the moment that state is 'approved', `gateOutbound` reports
 * `viaTemplate`, and `window_needs_owner` becomes reachable — gate unchanged,
 * nothing else to edit.
 *
 * Returned as data rather than written only in a comment so a test can pin it:
 * if the entry point moves, the test fails instead of the documentation
 * quietly going stale.
 */
export const TEMPLATE_ENTRY_POINT = {
  file: 'src/db/channels.ts',
  symbol: 'channelStore.load',
  field: 'template',
  /** No longer a literal — resolved from META_TEMPLATE_NAMES + provider state. */
  source: 'templateState(TemplateFacts)',
} as const;
