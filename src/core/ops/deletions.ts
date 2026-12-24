/** CC-02a — the deadline a deletion request carries. /data-deletion states it to every buyer: Nomi's operator
 * carries a deletion out within 30 days of the business recording the request. */
export const DELETION_DAYS = 30;

const DAY_MS = 86_400_000;

/** The day a request asked at `askedAt` must be carried out by. */
export const deletionDueBy = (askedAt: Date): Date => new Date(askedAt.getTime() + DELETION_DAYS * DAY_MS);

/** Past its deadline at `now` — the operator's alert says so of each one. */
export const deletionOverdue = (askedAt: Date, now: Date): boolean =>
  deletionDueBy(askedAt).getTime() < now.getTime();
