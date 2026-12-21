/**
 * CH4 — WHERE NOMI STANDS WITH META, said the same to every workspace.
 *
 * Before Meta approves Nomi's app, a connected Page or Instagram account
 * receives messages only from people added to the app on Meta's side; after
 * it, from anyone. A connection looks the same either way, so the Channels
 * page says which it is — set by the operator, once, in one variable:
 *
 *   META_APP_REVIEW=approved:2026-11-20     Meta approved Nomi on that day
 *   META_APP_REVIEW=submitted:2026-11-02    Nomi asked Meta on that day; Meta is reviewing
 *   (unset, or anything else)               Nomi has not asked Meta yet
 *
 * Jury fix S4 (STRAT-5, 2026-12-04): "unset" used to read as "Meta is reviewing", which told every owner that a
 * review was under way when nothing had been submitted. Not asked is its own state now, said plainly.
 *
 * Review status affects the default owner alert channel, not customer messages.
 * ownerWhatsAppDefault requires approval and a reachable number. The owner
 * can explicitly choose a reachable WhatsApp number before approval.
 */
export type MetaReview =
  | { readonly state: 'approved'; readonly on: Date }
  | { readonly state: 'reviewing' }
  | { readonly state: 'not_submitted' };

/** A day of the calendar from `YYYY-MM-DD`, or null (2026-13-01 and 2026-02-30 are not days). */
function day(y: string, m: string, d: string): Date | null {
  const on = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return on.getUTCFullYear() === Number(y) && on.getUTCMonth() === Number(m) - 1 && on.getUTCDate() === Number(d) ? on : null;
}

export function metaReviewFrom(env: Record<string, string | undefined>): MetaReview {
  const m = /^(approved|submitted):(\d{4})-(\d{2})-(\d{2})$/.exec(env['META_APP_REVIEW']?.trim() ?? '');
  const on = m ? day(m[2]!, m[3]!, m[4]!) : null;
  if (!m || !on) return { state: 'not_submitted' };
  return m[1] === 'approved' ? { state: 'approved', on } : { state: 'reviewing' };
}
