/** CH4 — WHERE NOMI STANDS WITH META, said the same to every workspace. */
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
