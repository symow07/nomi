import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { readUnsubscribe, type UnsubscribeClaim } from '../../outbound/unsubscribe.js';
import { suppress } from '../../db/contacts.js';
import { recordAddressStop } from '../../db/optOuts.js';
import { t } from './say.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { publicFrame, publicTop, PUBLIC_TOP_CSS, PUB_SHEET_CSS, esc } from './layout.js';

/**
 * M40.2 — the second buyer-facing surface this product has, after M35's proof
 * link, and it is built to the same rules.
 *
 *   404 NEVER 403. A bad token, a forged signature, a business that no longer
 *     exists — every failure is "not found". A page that distinguished them
 *     would be a way to probe for valid links.
 *   IT NAMES NOBODY. Not the factory, not the buyer, not what he was sent. He
 *     arrived here to leave; the page's whole job is to let him, quickly.
 *   NO SCRIPT, NO STYLESHEET, NO FONT. It renders in a mail client's browser
 *     on a phone in an airport.
 */

const SHELL = (locale: Locale, title: string, body: string): string =>
  publicFrame({ locale, title: title, body: `${publicTop(locale, '/site', null)}<section class="sheet">${body}</section>`, noindex: true, mainClass: 'pub-sheet', extraCss: PUBLIC_TOP_CSS + PUB_SHEET_CSS });

export function renderUnsubscribe(claim: UnsubscribeClaim, token: string): string {
  const l = claim.locale;
  return SHELL(l, t(l, 'unsub.title'), `
    <h1>${esc(t(l, 'unsub.title'))}</h1>
    <p>${esc(t(l, 'unsub.body'))}</p>
    <form method="post" action="/u?t=${encodeURIComponent(token)}">
      <button type="submit">${esc(t(l, 'unsub.button'))}</button>
    </form>`);
}

export function renderUnsubscribed(locale: Locale): string {
  return SHELL(locale, t(locale, 'unsub.done.title'), `
    <h1>${esc(t(locale, 'unsub.done.title'))}</h1>
    <p>${esc(t(locale, 'unsub.done.body'))}</p>`);
}

/**
 * Write the suppression — and, since D9, the stop (`recordAddressStop`): the
 * page says nothing more will be sent to this address until they write to the
 * business again, and that is every kind of message, not only first e-mails
 * and follow-ups. One transaction: both or neither.
 *
 * IDEMPOTENT AND UNCONDITIONAL. It does not check whether he is already
 * suppressed, whether a contact row exists, or whether he ever consented —
 * `suppress` is `on conflict do nothing`, a standing stop is counted again, and
 * a person asking to be left alone must never meet a branch that could decide
 * not to record it.
 */
export async function applyUnsubscribe(db: Db, claim: UnsubscribeClaim): Promise<boolean> {
  const bid = parseBusinessId(claim.businessId);
  if (!bid.ok) return false;
  try {
    await withTenantTx(db, bid.value, async (tx) => {
      await suppress(tx, bid.value, { channel: claim.channel, identity: claim.identity, reason: 'unsubscribed', detail: 'link' });
      await recordAddressStop(tx, bid.value, { channel: claim.channel, identity: claim.identity, now: new Date() });
    });
    return true;
  } catch {
    // A business that no longer exists, or a database that is down. He is told
    // nothing either way: the page cannot be a probe for which tenants exist.
    return false;
  }
}

/** Every caller passes the installation's session secret; the unsubscribe key
 *  is derived from it inside `readUnsubscribe` (G14), never held by a caller. */
export const claimFrom = (sessionSecret: string, token: string): UnsubscribeClaim | null =>
  token.length > 16 ? readUnsubscribe(sessionSecret, token) : null;
