/**
 * Jury fix F4 — English a page shows on purpose, in every language: Shopify's own label, quoted exactly so the seller
 * finds the same words on Shopify's screen; a file's column names, which the import reads as they are written; and
 * Morocco's two business identifiers, named in French as the tax office names them (not English, but the same on every
 * page); and a record's reference, whose random hex can spell three "words" (PR 548's shard 5, 2026-12-08). Read by
 * the A3 "english" check (build-checks.test.ts) and by its walk over real rows (tests/integration/surface-walk.test.ts).
 */
export const ENGLISH_ON_PURPOSE: readonly RegExp[] = [/^Admin API access token$/, /^name,phone,language,notes\b/, /^name,phone,email,instagram,country,labels,language,notes\b/, /^(ICE|IF) \((Identifiant|identifiant) /,
  // a record's reference (an order's "PI-f5cce3af"): letters and hex, a code and not words, read the same in every language
  /^[A-Z]{1,4}-[0-9a-f]{6,}$/];

/** Product and channel names a page may show in any language. */
export const BRANDS = /^(WhatsApp|Instagram|Messenger|Facebook|Shopify|Stripe|TikTok|Telegram|Meta|Nomi|Lily|Google|Gmail|Outlook|PDF|CSV|USD|EUR)$/;
