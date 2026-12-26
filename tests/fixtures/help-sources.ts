import type { GuideId } from '../../src/api/web/helpTopics.js';

/** Every docs/product/kb article: the guides it became, or why it was left out (listed for the owner). */
export const KB_SOURCES: Readonly<Record<string, readonly GuideId[] | { readonly dropped: string }>> = {
  '01-first-ten-minutes.md': ['setup', 'practice'],
  '02-connect-whatsapp.md': ['channels', 'whatsapp'],
  '03-approve-edit-skip.md': ['approve'],
  '04-catalog-import.md': ['products'],
  '05-night-shift.md': ['away'],
  '06-promotion-revoke.md': ['alone'],
  '07-mistakes-repair.md': { dropped: 'describes a repair flow (auto-replies stopped, a correction draft, a training record) that is not built' },
  '08-pricing-billing.md': { dropped: 'about Nomi\'s own prices, which are not published; the Billing guide is written from the page instead' },
  '09-data-export.md': ['data'],
  '10-buyer-privacy.md': ['disclosure'],
};
