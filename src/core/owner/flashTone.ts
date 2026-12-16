/**
 * D5 — which notices are refusals, decided once, for the whole product.
 *
 * Every notice after a POST was painted in the jade of a success: "Only the
 * owner can do that", "That number does not look right" and "Sent" all arrived
 * in the same green banner. At a glance there was nothing to tell a thing that
 * happened from a thing that did not.
 *
 * SO THE DECISION LIVES HERE, NOT AT THE CALL SITE. Sixty-nine routes end in a
 * notice, and several pick their key from a result code at run time; a tone
 * chosen route by route would be right in most places and quietly wrong in the
 * rest. The tone belongs to the SENTENCE, so it is a property of the key.
 *
 * A REFUSAL is: what she asked for did not happen. Not "it happened and there
 * is a caveat" — `prices.flash.unchanged` ("No change — those were already
 * your answers") is not a refusal, and neither is a partial import that asks
 * her for a price. But "Saved. Messaging is not switched on yet, so nothing
 * went to the buyer" IS one, because the part she cared about did not happen.
 *
 * EVERY FLASH KEY IS IN EXACTLY ONE OF THESE LISTS, and a test holds that
 * true — so a new sentence cannot ship without someone deciding how it looks.
 */

import type { MessageKey } from './i18n/messages.js';

/** What she asked for did not happen. Drawn in the warning tone, announced as an alert. */
export const FLASH_REFUSALS: ReadonlySet<string> = new Set<MessageKey>([
  // Rule 172 — a seat's profile or photo that did not save.
  'seat.flash.title_too_long', 'seat.flash.languages_too_long', 'seat.flash.failed',
  'seat.photo.flash.not_a_photo', 'seat.photo.flash.too_large', 'seat.photo.flash.empty', 'seat.photo.flash.failed',
  'seat.move.flash.failed', 'seat.move.flash.not_allowed', 'seat.take.flash.failed',
  // Rules 177, 178 — a customer someone else took first; a team message that did not go.
  'desk.take.flash.gone', 'talk.flash.empty', 'talk.flash.too_long', 'talk.flash.no_room', 'talk.flash.no_customer',
  // Rule 173 — the site could not be opened, or the line is not on it yet.
  'ws.flash.unreachable', 'ws.flash.missing',
  // Rule 175 — every ticked line disagreed with what she taught; or the two lines no longer disagree.
  'site.flash.allHeld', 'site.flash.gone',
  // 0275 — the invoice logo: not a picture an invoice can print, too large, no file, or the upload broke.
  'invoiceLook.logo.flash.not_a_logo', 'invoiceLook.logo.flash.too_large', 'invoiceLook.logo.flash.empty', 'invoiceLook.logo.flash.failed',
  // Block P (0244) — a link past the 20-record limit, and a change the database refused.
  'samePerson.flash.limit', 'samePerson.flash.refused',
  'contactImport.flash.none', 'contactImport.flash.gone',
  'paymentLinks.flash.refused',
  'followUp.flash.changed',
  'waCatalog.flash.refused', 'waCatalog.flash.changed', 'waCatalog.flash.connection', 'waCatalog.flash.noCatalogue',
  'waCatalog.flash.unknown', 'waCatalog.flash.imageAddress', 'waCatalog.flash.tooLarge', 'waCatalog.flash.failed', 'waCatalog.flash.changedCatalogue',
  // Part B (5.3) — a product card that could not be queued.
  'card.flash.not_sendable', 'card.flash.card_unsupported', 'card.flash.window',
  // 0225 (Block 2 PR 1) — the country page: a country kept because entries are posted, one the packs do not cover, a year
  // or a start the database refused, a state that is not one or already has its code, no sales-tax account yet.
  'books.flash.countryPosted', 'books.flash.countryNotYet', 'books.flash.countryRefused', 'books.flash.stateExists', 'books.flash.stateBad', 'books.flash.stateNoAccount',
  // jury fix I1
  'booksTax.flash.tooEarly', 'booksTax.flash.used', 'booksTax.flash.bad',
  // Bundle 2 (rule 142): a customer or supplier not added, not changed or not merged; an invoice with no e-mail to go to.
  'booksParty.flash.refused', 'booksParty.flash.fromSalesRefused', 'booksParty.flash.notChanged', 'booksParty.flash.notMerged',
  'booksSend.flash.noEmail', 'booksSend.flash.noPdf',
  'booksOn.flash.ownerOnly',
  'booksStart.flash.bad',
  // 0212 — a stale grant not yet given back, and one that ended the live connection with it: the owner has to act or wait
  'books.flash.staleNotYet', 'books.flash.staleEndedConnectAgain',
  // 0226 — an invoice that did not go, and a switch only the owner may touch.
  'invoice.flash.ownerOnly', 'invoice.flash.window', 'invoice.flash.not_found', 'invoice.flash.not_issued', 'invoice.flash.no_conversation',
  'igComments.flash.refused',
  'igComments.flash.reply.not_found', 'igComments.flash.reply.account', 'igComments.flash.reply.off', 'igComments.flash.reply.not_asking',
  'igComments.flash.reply.used', 'igComments.flash.reply.age_unknown', 'igComments.flash.reply.expired', 'igComments.flash.reply.empty',
  'igComments.flash.reply.too_long',
  'invoice.flash.no_address', 'invoice.flash.no_proforma', 'invoice.flash.no_channel', 'invoice.flash.off',
  // 0215 — TikTok's connect refusals
  'connect.tiktok.flash.scopes_missing', 'connect.tiktok.flash.account_taken', 'connect.tiktok.flash.unavailable', 'connect.tiktok.flash.not_configured',
  // Rule 201 — TikTok Shop's connect refusals
  'connect.tiktok_shop.flash.scopes_missing', 'connect.tiktok_shop.flash.no_shop', 'connect.tiktok_shop.flash.shop_taken',
  'connect.tiktok_shop.flash.unavailable', 'connect.tiktok_shop.flash.not_configured',
  // HS — saved with no line ticked: nothing was written. D8 — saved, but the answer makes a promise that is off, so
  // it is not sent (like `inbox.flash.sentNotLive`: recorded, nothing goes).
  'hs.flash.noneTicked', 'hs.flash.savedHeld', 'pr.d16.flash.tooLong', 'pr.b12.flash.badDays',
  // Jury fix D5 — a cut that would leave nothing, take a price with it, or find its words gone.
  'card.d5.flash.gone', 'card.d5.flash.empty', 'card.d5.flash.notClean', 'd7c.flash.gone',
  // Phase 2a — quiet hours that are not a window: nothing was saved.
  'alerts.flash.morningBad',
  // G5b — a phone that could not be added, or a test no phone received.
  'alerts.flash.bad', 'alerts.flash.testNone',
  // The warmth run, phase 8 — a way that cannot be chosen here: nothing was saved.
  'alerts.flash.wayBad',
  // Rule 104 (Currency) — the currency changed in the same Save a rate was typed for the old one: the rate was not set.
  'ws.flash.rateAgain',
  'account.flash.failed', 'account.flash.short', 'account.flash.wrong', 'allowlist.flash.invalid',
  // 0080 — the order still waits, or was already decided; and like
  // `inbox.flash.sentNotLive`, recorded but nothing sent.
  'order.flash.not_found', 'order.flash.already_decided', 'order.flash.incomplete',
  // A conversation that already holds an open order: the proposal waits (found by the authorization walk, 2026-11-12).
  'order.flash.order_open',
  'order.flash.assistant_stopped', 'order.flash.assistant_silenced', 'order.flash.confirmedNotLive',
  // G3 — the day's allowance is used: the order still waits.
  'order.flash.allowance_used', 'order.flash.billing_lapsed', 'order.flash.billing_trial_over',
  // On PR 345 — nothing was prepared from "may be saying yes".
  'order.flash.prepare.no_maybe', 'order.flash.prepare.already_waiting', 'order.flash.prepare.bad_email',
  'order.flash.prepare.bad_quantity', 'order.flash.prepare.no_product', 'order.flash.prepare.not_priceable',
  'data.export.flash.tooMany', 'data.flash.already_open', 'data.flash.failed',
  'data.flash.name_wrong', 'data.flash.not_open',
  // 0126 — nothing was deleted or closed: the old form, the installation's own workspace, a paid plan, a reply in hand, a refusal.
  'data.flash.moved', 'data.flash.protected', 'data.flash.paid', 'data.flash.booksFirst', 'books.flash.postIsOwners', 'staff.booksNotYours', 'books.flash.onlyBooks', 'books.flash.notWorkbook', 'books.flash.sheetsNotOffered', 'books.flash.sheetsNotConnected', 'books.flash.connectAgain', 'books.flash.notReachable', 'books.flash.odooRefused', 'books.flash.odooNotRead', 'books.flash.chinaRefused', 'books.flash.chinaNotRead', 'books.flash.chinaNotOffered', 'books.flash.taxStartBad', 'books.flash.taxStartUsed', 'books.flash.entryRefused', 'books.entry.refused.not_a_draft', 'books.entry.problem.date', 'books.orders.setFirst', 'books.orders.alreadyIn', 'books.orders.taxNotFound', 'books.flash.invoiceRefused', 'books.flash.partyRefused', 'books.flash.partyRegistryRefused', 'books.flash.partyRegistryCheck', 'books.flash.fecFilenameRefused', 'data.flash.papersFirst', 'data.flash.papersFailed', 'knowledge.given.flash.already', 'knowledge.given.flash.invalid', 'savedReplies.flash.notInserted', 'turn.flash.notSaved', 'labels.flash.notOn', 'labels.flash.refused', 'labels.flash.notRestored', 'savedReplies.flash.refused', 'savedReplies.flash.notRestored', 'books.flash.partyFieldRefused', 'books.flash.xeroNotConnected', 'books.flash.xeroNotRead', 'books.flash.xeroNotOffered', 'books.xero.missing', 'books.flash.quickbooksNotConnected', 'books.flash.quickbooksNotRead', 'books.flash.quickbooksNotOffered', 'books.quickbooks.missing', 'books.fields.problem.required', 'books.fields.problem.value', 'books.flash.fieldRefused', 'books.fields.taken', 'books.problem.required_not_party', 'books.problem.bad_field',
  'books.invoice.tooMuch', 'books.invoice.notIssued', 'books.entry.problem.ambiguous', 'books.entry.problem.amount',
  'books.flash.statementUnreadable', 'books.flash.statementProblems', 'books.flash.columnsRefused', 'books.flash.matchRefused', 'books.flash.notWritten', 'books.flash.paperRefused', 'books.flash.paperNotRead', 'books.papers.noReader', 'books.papers.allowance', 'books.papers.pdfNotRead', 'books.flash.paperReadProblems', 'books.flash.paperNotDrafted', 'books.flash.closeRefused', 'data.flash.busy', 'data.flash.eraseRefused',
  // D4 (2026-10-12) — a change refused while the workspace is frozen.
  'frozen.refused', 'frozen.refused.trialOver',
  // 0130 — an advisor history switch or deletion that did not go through: nothing changed.
  'advisor.flash.failed',
  'conv.deletion.flash.moved',
  // CC-02a — a customer's deletion that was not carried out: how they asked is missing, or too long.
  'conv.deletion.flash.note_missing', 'conv.deletion.flash.note_long',
  // 0076 — a noted request that was already decided: nothing changed.
  'conv.deletion.flash.not_waiting',
  // 0135 — lifting or recording a stop that was not there to change.
  'conv.optOut.flash.none',
  // P5 — a practice message Practice would not take: the day's are used, or the operator paused it.
  'practice.flash.daily_limit', 'practice.flash.switched_off', 'd11.site.flash.failed', 'd11.site.flash.none',
  // TZ — a zone this build does not know: nothing changed.
  'settings.flash.zoneInvalid',
  // CUR — a currency not on the list, or one fixed by prices already set: nothing changed.
  'settings.flash.currencyInvalid', 'settings.flash.currencyFixed',
  'assistants.flash.channel_taken', 'assistants.flash.is_default', 'assistants.flash.name_long',
  'assistants.flash.note_long', 'assistants.flash.note_injection', 'assistants.flash.voice_invalid',
  'procedures.flash.refused.title_missing', 'procedures.flash.refused.title_long', 'procedures.flash.refused.steps_missing', 'procedures.flash.refused.steps_many',
  'procedures.flash.refused.step_long', 'procedures.flash.refused.money', 'procedures.flash.refused.price', 'procedures.flash.refused.promise',
  'procedures.flash.refused.injection', 'procedures.flash.refused.after_handoff',
  'procedures.flash.refused.branch_first', 'procedures.flash.refused.otherwise_alone',
  // 5.5 — a switch or disconnect asked of a workspace with no store connected.
  'shopifyOrders.flash.nothing',
  'cases.flash.notDone', 'cases.flash.gone', 'cases.flash.failed',
  // Block 6.1 — Write to us: nothing typed, not set up here, too many in a while, the mail did not leave.
  'help.write.empty', 'help.write.cannot', 'help.write.limit', 'help.write.failed',
  'copilot.flash.notSuggested.nothing_to_answer', 'copilot.flash.notSuggested.deletion', 'copilot.flash.notSuggested.allowance',
  'copilot.flash.notSuggested.no_reply', 'copilot.flash.notSuggested.unavailable',
  'copilot.flash.rewrite.empty', 'copilot.flash.rewrite.language', 'copilot.flash.rewrite.refused', 'copilot.flash.rewrite.failed', 'copilot.flash.rewrite.allowance',
  // Block 4.3 — the month page's two owner-only forms: minutes refused, a colleague's post.
  'monthMail.flash.minutesInvalid', 'monthMail.flash.ownerOnly',
  'assistants.flash.name_missing', 'channel.flash.already_connected', 'channel.flash.failed',
  'channel.flash.no_credential', 'channel.flash.not_configured', 'channel.flash.nothing_to_connect',
  'channel.flash.number_taken', 'channel.flash.test_not_connected', 'closures.flash.ends_before_starts',
  'calendar.flash.title', 'calendar.flash.day', 'calendar.flash.time', 'calendar.flash.order', 'calendar.flash.notFound',
  // B13 — a promise that could not be marked kept.
  'calendar.flash.notKept',
  'closures.flash.failed', 'closures.flash.from_missing', 'closures.flash.label_missing',
  'closures.flash.not_a_date', 'closures.flash.to_missing', 'connect.flash.app_refused',
  'connect.flash.denied', 'connect.flash.expired', 'connect.flash.missing_scope',
  'connect.flash.no_address', 'connect.flash.no_refresh_token', 'connect.flash.not_configured',
  // G7 — the operator stopped new connections.
  'connect.flash.paused',
  // EXT — the closer reading found nothing more, could not run, or the allowance is used.
  'pageFacts.flash.noneTicked',
  'import.flash.extractNone', 'import.flash.extractFailed', 'import.flash.extractAllowance',
  // BILL — no card yet; the plan's seats or assistants used; Billing refused or unreachable.
  'connect.flash.card', 'people.flash.seat_limit', 'assistants.flash.assistant_limit',
  // J2 — an invitation refused: not an address, the address taken, already signed in, or another address on record.
  'invite.flash.email', 'invite.flash.taken', 'invite.flash.signedIn', 'invite.flash.otherEmail', 'j3.flash.ceilingBad', 'j4.flash.none',
  // Rule 192 — the workspace's own key refused: its shape, the company's answer, the plan that needs it, none here.
  'ownKey.flash.shape', 'ownKey.flash.refused', 'ownKey.flash.no_credit', 'ownKey.flash.limited', 'ownKey.flash.other',
  'ownKey.flash.unreachable', 'ownKey.flash.planNeedsKey', 'ownKey.flash.unavailable',
  'billing.flash.notConfigured', 'billing.flash.failed', 'billing.flash.noPlan', 'billing.flash.notBilled',
  // KS6 — the first connection waits for the operator; an address that is not one; an ask that did not go.
  'connect.flash.approval', 'approval.flash.bad_page', 'approval.flash.failed', 'channel.connect.flash.failed', 'product.add.empty',
  'connect.flash.rejected', 'connect.flash.unavailable', 'connect.meta.flash.no_pages',
  'connect.meta.flash.page_taken', 'connect.meta.flash.subscribe_failed', 'connect.meta.flash.unavailable',
  // WA — the own number did not connect, or WhatsApp is not live to open.
  'connect.wa.flash.no_account', 'connect.wa.flash.no_number', 'connect.wa.flash.number_taken',
  // 0164 — the mailbox is live in another workspace: nothing changed.
  'connect.flash.address_taken',
  'connect.wa.flash.refused', 'connect.wa.flash.unavailable', 'pilot.flash.not_active',
  'channel.wa.template.flash.unavailable', 'channel.wa.template.flash.nothing',
  'contacts.flash.empty', 'contacts.flash.failed', 'contacts.flash.missing', 'contacts.flash.no_channel',
  'contacts.flash.notLive', 'contacts.flash.not_a_phone', 'contacts.flash.not_an_email',
  'contacts.lookup.flash.not_an_email', 'contacts.lookup.flash.not_found',
  'contacts.lookup.flash.personal', 'conv.assistant.flash.same', 'conv.flash.nameInvalid',
  'domain.flash.failed', 'domain.flash.invalid', 'employee.flash.confirm_order_blocked',
  'employee.flash.failed', 'forbidden.flash.duplicate', 'forbidden.flash.empty', 'forbidden.flash.failed',
  'inbox.flash.already_resolved', 'inbox.flash.not_found', 'inbox.flash.sentNotLive',
  'inbox.flash.unknown', 'inbox.flash.empty', 'knowledge.flash.invalid', 'knowledge.flash.notRestored', 'order.flash.failed', 'order.flash.unknown_state',
  // Jury fix G1 — a product with this name is already here: nothing was added.
  'juryG.add.flash.exists',
  'juryG.order.flash.lineRefused',
  'juryG.customer.flash.exists', 'juryG.customer.flash.gone', 'juryG.customers.saved.flash.refused',
  'juryG.wa.flash.none', 'juryG.wa.flash.empty',
  'outreach.flash.failed', 'tgPage.flash.notSaved', 'people.flash.failed', 'people.flash.name_missing',
  // Not a failure of hers — the product is not ready to offer it yet. Still
  // a refusal in tone: she asked for something and did not get it.
  'autonomy.flash.notReleased',
  // G4 — a workspace that signed itself up has not earned sending alone yet.
  'autonomy.flash.notEarned',
  'booksSpending.flash.billRefused', 'booksSpending.flash.categoryRefused', 'booksSpending.flash.recurringRefused', 'booksSpending.flash.proposalGone', 'booksSpending.flash.lineMatched', 'booksSpending.flash.lineChanged',
  // 0238 — ad spend: what did not connect, and a month and placement already recorded as a cost.
  'adSpend.flash.notConfigured', 'adSpend.flash.noAccounts', 'adSpend.flash.expired', 'adSpend.flash.denied', 'adSpend.flash.unavailable', 'adSpend.flash.recordRefused',
  'people.flash.name_too_long', 'product.flash.refused', 'product.alias.notRemoved', 'product.tier.notRemoved', 'practice.flash.media_refused', 'proof.owner.flash.failed',
  // Found 2026-10-13 by the walk of every key a route hands a notice (pr3-errors-countries-flash): named no `.flash.`.
  // Rule 121 — a page opened by someone it is not for: where they were sent, and why.
  'staff.pageIsOwners', 'books.flash.accountantPage',
  'staff.notAllowed', 'product.add.nothingRead', 'business.kind.invalid', 'pi.owner.flash.failed',
  'product.photo.flash.not_a_photo', 'product.photo.flash.too_large', 'product.photo.flash.empty', 'product.photo.flash.failed',
  'photo.flash.no_photo', 'photo.flash.no_address', 'photo.flash.photo_unsupported', 'photo.flash.window',
  // 0247 — a file or a voice message that did not go.
  'attach.flash.empty', 'attach.flash.failed', 'attach.flash.too_large', 'attach.flash.not_a_file', 'attach.flash.not_a_voice', 'attach.flash.voice_format',
  'attach.flash.file_unsupported', 'attach.flash.no_address', 'attach.flash.window',
  'prospects.flash.exists', 'prospects.flash.failed', 'prospects.flash.invalid',
  'prospects.flash.not_found', 'rate.flash.failed', 'rate.flash.missing', 'rate.flash.not_a_number', 'rate.flash.ambiguous',
  'rate.flash.not_positive', 'rate.flash.same_currency',
  // CUR — the workspace sells in its country's own currency: nothing to convert.
  'rate.flash.none', 'reach.inbound.flash.already',
  'reach.inbound.flash.notConfigured', 'reach.inbound.flash.taken', 'samples.flash.failed',
  'samples.flash.negative', 'samples.flash.not_a_number', 'samples.flash.ambiguous', 'samples.flash.price_missing',
  'seq.flash.already', 'seq.flash.changed', 'seq.flash.empty', 'seq.flash.failed', 'seq.flash.full',
  'seq.flash.invalid', 'seq.flash.notApproved', 'seq.flash.notDraft', 'seq.flash.notLive',
  'seq.flash.notWaiting', 'settings.flash.invalid', 'settings.flash.profileFix',
  'settings.flash.profileInvalid', 'spotcheck.flash.gone', 'takeover.flash.ai_owned',
  'takeover.flash.empty', 'takeover.flash.invalid_state', 'takeover.flash.must_take_over',
  'takeover.flash.no_channel', 'takeover.flash.not_found', 'takeover.flash.unknown_person',
  // 0070 — stopped on every channel: the owner asked for something Stop refuses.
  'takeover.flash.assistant_stopped', 'inbox.flash.assistant_stopped',
  'takeover.flash.assistant_silenced', 'inbox.flash.assistant_silenced',
  // G3 — the day's allowance is used: refused the same way.
  'takeover.flash.allowance_used', 'inbox.flash.allowance_used',
  // BILL — the payment lapsed: the same refusals, under their own name.
  'takeover.flash.billing_lapsed', 'inbox.flash.billing_lapsed', 'takeover.flash.billing_trial_over', 'inbox.flash.billing_trial_over',
  // G10 — a translation that did not happen.
  'inbox.flash.translate.gone', 'inbox.flash.translate.unavailable', 'inbox.flash.translate.allowance', 'inbox.flash.translate.failed',
  'terms.flash.failed', 'terms.flash.incoterm_invalid', 'terms.flash.payment_missing',
  'terms.flash.payment_too_long', 'unsure.flash.gone',
]);

/** It happened. The jade banner, announced as a passing status. */
export const FLASH_CONFIRMATIONS: ReadonlySet<string> = new Set<MessageKey>([
  // Rule 172 — a seat's profile and photo.
  'seat.flash.saved', 'seat.photo.flash.saved', 'seat.photo.flash.removed',
  'seat.move.flash.done', 'seat.move.flash.none', 'seat.take.flash.none', 'seat.take.flash.taken',
  // Rule 178 — a team message sent.
  'talk.flash.sent',
  'ws.flash.saved', 'ws.flash.found',
  // Rule 175 — lines learned (some held back, said so), and a disagreement settled.
  'site.flash.someHeld', 'site.flash.kept',
  // 0275 — the invoice logo, saved or taken off.
  'invoiceLook.logo.flash.saved', 'invoiceLook.logo.flash.removed',
  // Block P (0244) — the same person: linked, unlinked, a new main record, not the same person, a link code.
  'samePerson.flash.linked', 'samePerson.flash.unlinked', 'samePerson.flash.main', 'samePerson.flash.dismissed', 'samePerson.flash.code',
  'contactImport.flash.added.one', 'contactImport.flash.added.other', 'contactImport.flash.discarded',
  'paymentLinks.flash.connected', 'paymentLinks.flash.saved', 'paymentLinks.flash.made', 'paymentLinks.flash.queued',
  'paymentLinks.flash.expired', 'paymentLinks.flash.disconnected', 'paymentLinks.flash.posted', 'paymentLinks.flash.checked',
  'followUp.flash.saved', 'followUp.flash.skipped',
  // Rule 104 — a settings page's one Save, on Connections and You.
  'set.flash.saved',
  'waCatalog.flash.saved', 'waCatalog.flash.pending', 'waCatalog.flash.submitted.one', 'waCatalog.flash.submitted.other', 'waCatalog.flash.finished', 'waCatalog.flash.empty',
  'card.flash.sent',
  // 0225 (Block 2 PR 1) — the country saved and its pack loaded, a state's rate added, the money accounts ticked.
  'books.flash.countrySaved', 'books.flash.stateAdded', 'books.flash.moneySaved',
  // jury fix I1
  'booksTax.flash.changed', 'booksTax.flash.localAdded',
  'booksParty.flash.fromSales', 'booksParty.flash.saved', 'booksParty.flash.archived', 'booksParty.flash.restored',
  'booksParty.flash.merged', 'booksSend.flash.settingsSaved',
  'booksOn.flash.on', 'booksOn.flash.off',
  'booksStart.flash.posted', 'booksStart.flash.none',
  // B2 — a workbook read in.
  'books.flash.workbookRead', 'books.flash.sheetsConnected', 'books.flash.sheetsDisconnected', 'books.flash.odooConnected', 'books.flash.odooDisconnected', 'books.flash.chinaConnected', 'books.flash.chinaDisconnected', 'books.flash.taxStartSaved',
  'books.flash.entryPosted', 'books.flash.entryDiscarded', 'books.flash.entryReversed', 'books.flash.orderDrafted', 'books.flash.accountsSaved',
  'books.flash.invoiceIssued', 'books.flash.invoiceDiscarded', 'books.flash.paymentRecorded', 'books.flash.partyAdded', 'books.flash.creditDrafted', 'books.flash.draftSaved', 'books.flash.columnsSaved', 'books.flash.creditIssued', 'books.flash.creditDiscarded', 'books.flash.refundRecorded', 'books.flash.chartApplied', 'books.flash.paperKept', 'books.flash.paperRead', 'books.flash.paperDrafted', 'booksSpending.flash.billPosted', 'booksSpending.flash.billMatched', 'booksSpending.flash.billMatchedNoRef', 'booksSpending.flash.billPostedNoRef', 'booksSpending.flash.paid', 'booksSpending.flash.categoryAdded', 'booksSpending.flash.categoryRemoved', 'booksSpending.flash.recurringAdded', 'booksSpending.flash.recurringStopped', 'booksSpending.flash.skipped', 'books.flash.locked', 'books.flash.reopened', 'books.flash.yearOpened', 'books.flash.yearClosed', 'books.flash.journalAdded',
  'settings.flash.identifiersSaved',
  // 0226 — an invoice on its way, and the switch saved either way.
  'invoice.flash.switchedOn', 'invoice.flash.switchedOff', 'invoice.flash.sentPdf', 'invoice.flash.sentLink',
  'books.flash.booksStarted',
  'books.flash.fecFilenameSaved',
  'books.flash.workbookReadHistory',
  'books.flash.readLeftThere', 'channels.chat.flash.on', 'channels.chat.flash.off', 'channels.telegram.flash.on', 'channels.telegram.flash.off', 'connect.tiktok_shop.flash.connected', 'connect.tiktok_shop.flash.disconnected', 'surveys.flash.on', 'surveys.flash.off', 'surveys.flash.closedOn', 'surveys.flash.closedOff', 'knowledge.given.flash.taught', 'knowledge.given.flash.dismissed', 'savedReplies.flash.inserted', 'turn.flash.on', 'turn.flash.off', 'sees.flash.on', 'sees.flash.off', 'turn.flash.saved', 'ws.flash.saved', 'labels.flash.put', 'labels.flash.already', 'labels.flash.off', 'labels.flash.renamed', 'labels.flash.archived', 'labels.flash.restored', 'savedReplies.flash.added', 'savedReplies.flash.saved', 'savedReplies.flash.archived', 'savedReplies.flash.restored', 'books.flash.xeroConnected', 'books.flash.xeroDisconnected', 'books.flash.quickbooksConnected', 'books.flash.quickbooksDisconnected', 'books.flash.quickbooksDisconnectedThere', 'books.flash.connectedStale', 'books.flash.sheetsConnectedStale', 'connect.tiktok.flash.connected', 'connect.tiktok.flash.disconnected', 'connect.tiktok.flash.disconnectedHere', 'books.flash.disconnectedStale', 'books.flash.staleEnded', 'books.flash.fieldAdded', 'books.flash.fieldRetired', 'books.flash.fieldInUse',
  'books.flash.statementRead', 'books.flash.matched', 'books.flash.unmatched', 'books.flash.written',
  // EXT — lines read more closely.
  'import.flash.extracted',
  'pageFacts.flash.written',
  // B19 — the page was read already: its reading again, nothing read twice.
  'pageFacts.flash.again',
  'pageFacts.flash.reread',
  'pageFacts.flash.readBefore',
  'pageFacts.flash.replaced',
  // BILL — a plan saved.
  'billing.flash.plan',
  // KS6 — asked; asked before; or nothing to ask.
  'approval.flash.asked', 'approval.flash.already', 'approval.flash.not_needed', 'channel.connect.flash.sent',
  // R2 — a conversation marked as the owner testing, or as a real customer again.
  'igComments.flash.on', 'igComments.flash.off', 'igComments.flash.deleted', 'igComments.flash.replyQueued',
  'conv.testing.flash.on', 'conv.testing.flash.off',
  // 0082 — a date of the owner's own, put on the calendar or taken off it.
  'calendar.flash.added', 'calendar.flash.removed', 'calendar.flash.restored',
  // B13 — a promise marked kept.
  'calendar.flash.kept',
  'order.flash.confirmed', 'order.flash.set_aside', 'order.flash.prepare.prepared',
  // 2026-11-30 — the second sentence of a confirmation that also drafted the order's invoice.
  'order.flash.invoiceDrafted',
  // Block 4.3 — the month page: the minutes saved or removed, the monthly e-mail stopped or started.
  'monthMail.flash.minutesSaved', 'monthMail.flash.minutesCleared', 'monthMail.flash.mailOff', 'monthMail.flash.mailOn',
  'account.flash.changed', 'activation.flash.activated', 'activation.flash.deactivated',
  'allowlist.flash.added', 'allowlist.flash.removed', 'assistants.flash.added', 'procedures.flash.added', 'procedures.flash.archived', 'd9.topics.flash.added', 'd9.topics.flash.removed', 'copilot.flash.suggested', 'copilot.flash.rewrite.done', 'cases.flash.started', 'cases.flash.kept', 'cases.flash.reverted', 'adSpend.flash.connected', 'adSpend.flash.disconnected', 'adSpend.flash.recorded', 'help.write.sent',
  // 5.5 — Shopify order questions: connected, switched on or off, disconnected.
  'shopifyOrders.flash.connected', 'shopifyOrders.flash.on', 'shopifyOrders.flash.off', 'shopifyOrders.flash.disconnected',
  'assistants.flash.archived', 'assistants.flash.saved', 'autonomy.flash.saved', 'autonomy.flash.savedHeld', 'channel.flash.connected',
  'channel.flash.disconnected', 'channel.flash.reconnected', 'channel.flash.test_degraded',
  'channel.flash.test_ok', 'closures.flash.added', 'closures.flash.removed', 'closures.flash.restored', 'connect.flash.connected',
  'connect.flash.disconnected', 'connect.meta.flash.connected', 'connect.meta.flash.connectedNoIg',
  'connect.meta.flash.disconnected', 'contacts.flash.added', 'contacts.flash.archived',
  // WA — the own number connected or let go; pilot mode ended or back.
  'connect.wa.flash.connected', 'connect.wa.flash.connectedNamePending', 'connect.wa.flash.disconnected',
  'pilot.flash.ended', 'pilot.flash.resumed',
  // WA-S — asked of Meta, Meta's answers read, a reply reopening the window.
  'channel.wa.template.flash.submitted', 'channel.wa.template.flash.checked', 'inbox.flash.reopening',
  'data.flash.asked', 'data.flash.withdrawn',
  // 0130 — the advisor's history: kept from now, not kept, allowed or switched off for the workspace, deleted.
  'advisor.flash.on', 'advisor.flash.notNow', 'advisor.flash.workspaceOn', 'advisor.flash.workspaceOff',
  'advisor.flash.deleted', 'advisor.flash.threadDeleted', 'advisor.flash.ownerDeleted',
  // 0126 — deleted, and what stayed.
  'data.flash.erased', 'data.flash.erasedOrders', 'data.flash.erasedSamePerson', 'data.flash.erasedDoNotContact', 'data.flash.erasedRecord',
  // 0076 — a noted request recorded, or set aside as not one: both happened.
  'conv.deletion.flash.dismissed',
  // 0135 — a stop lifted because the buyer asked, or recorded by the owner: both happened.
  'conv.optOut.flash.lifted', 'conv.optOut.flash.recorded',
  'contacts.flash.attested', 'contacts.flash.queued', 'contacts.flash.suppressed',
  'contacts.lookup.flash.found', 'contacts.lookup.flash.reused', 'conv.assistant.flash.changed',
  'conv.flash.nameCleared', 'conv.flash.nameSaved', 'domain.flash.checked', 'domain.flash.saved',
  'employee.flash.promoted', 'employee.flash.revoked', 'forbidden.flash.added', 'forbidden.flash.removed', 'forbidden.flash.restored',
  'inbox.flash.edited_sent', 'inbox.flash.revoked', 'inbox.flash.sent', 'inbox.flash.skipped',
  'knowledge.flash.archived', 'knowledge.flash.restored', 'knowledge.flash.cert', 'knowledge.flash.corrected',
  'knowledge.flash.taught', 'order.flash.recorded', 'outreach.flash.cap', 'outreach.flash.off',
  // Jury fix G1 — one product added.
  'juryG.add.flash.added',
  'juryG.customer.flash.added', 'juryG.customer.flash.saved', 'juryG.customers.saved.flash.saved', 'juryG.customers.saved.flash.removed', 'juryG.fields.flash.added', 'juryG.fields.flash.removed',
  'juryG.wa.flash.shared.one', 'juryG.wa.flash.shared.other',
  'juryG.order.flash.payment', 'juryG.order.flash.address', 'juryG.order.flash.lineAdded', 'juryG.order.flash.lineRemoved',
  'outreach.flash.on', 'tgPage.flash.saved', 'tgPage.flash.unlinked', 'people.flash.added', 'people.flash.removed', 'people.flash.renamed', 'pilot.flash.attested', 'invite.flash.invited', 'j3.flash.ceilingSaved', 'ownKey.flash.saved', 'ownKey.flash.removed', 'j4.flash.saved', 'j7.flash.changed', 'j7.flash.same',
  'pilot.flash.validated', 'prices.flash.saved', 'prices.flash.savedActivated',
  'prices.flash.savedAndLive', 'prices.flash.unchanged', 'prices.flash.volumeAdded',
  'prices.flash.volumeRemoved', 'product.edit.flash.saved', 'product.edit.flash.unchanged',
  'product.flash.addedNeedPrice', 'product.flash.addedNeedRules', 'product.flash.addedReady',
  // K1/K2 — a list's floors written with it; a list set aside, as she asked.
  'import.flash.floorsSet', 'import.flash.dropped',
  // K5 — prices go to the owner, or back to the list: both what she asked.
  'product.pricesToMe.flash.on', 'product.pricesToMe.flash.off',
  // HS — an answer's ticked lines saved, or the question left for later.
  'hs.flash.saved', 'hs.flash.skipped',
  'card.d5.flash.removed', 'card.d5.flash.vouched', 'card.d5.flash.vouchedProduct', 'card.d10.flash.taught', 'card.d10.flash.taughtNotLive', 'card.d10.flash.already', 'card.d10.flash.alreadyNotLive', 'prices.d13.flash.aligned', 'd11.site.flash.read', 'perm.d6.flash.unchanged', 'as.d15.flash.confirmed', 'd7c.flash.saved',
  // G5b — alerts turned on, stopped, or a test sent.
  'alerts.flash.on', 'alerts.flash.removed', 'alerts.flash.tested', 'alerts.flash.way',
  // Phase 2a — the morning summary's switch and quiet hours saved.
  'alerts.flash.morning',
  'product.flash.alreadyHere', 'product.flash.updated', 'product.alias.removed', 'product.tier.removed', 'practice.flash.media_sent', 'proof.owner.flash.issued',
  // Found 2026-10-13 the same way, and drawn as refusals until now: the sign-up welcome (the first thing a new owner
  // reads) and the business kind saved.
  'signup.welcome', 'signup.welcome.card', 'business.kind.saved', 'pi.owner.flash.made', 'pi.owner.flash.off',
  'product.photo.flash.saved', 'product.photo.flash.removed', 'photo.flash.sent',
  'attach.flash.sent', 'attach.flash.voiceSent',
  'proof.owner.flash.revoked', 'prospects.flash.added', 'prospects.flash.removed', 'prospects.flash.saved',
  'rate.flash.set', 'reach.inbound.flash.connected', 'samples.flash.address', 'samples.flash.done',
  'samples.flash.saved', 'seq.flash.added', 'seq.flash.approved', 'seq.flash.archived',
  'seq.flash.confirmed', 'seq.flash.created', 'seq.flash.enrolled', 'seq.flash.saved', 'seq.flash.stopped',
  'settings.flash.cleared', 'settings.flash.profileSaved', 'settings.flash.saved', 'spotcheck.flash.fixed',
  // 0070 — the owner's own Stop and Start, and a second press of either.
  'assistant.stop.flash.stopped', 'assistant.stop.flash.started',
  'assistant.stop.flash.already', 'assistant.stop.flash.alreadyStarted',
  'spotcheck.flash.ok', 'spotcheck.flash.problem', 'takeover.flash.handed', 'takeover.flash.resumed',
  'takeover.flash.sent', 'takeover.flash.sentBack', 'conv.notCustomer.flash.marked', 'conv.notCustomer.flash.back', 'takeover.flash.taken_over', 'terms.flash.saved', 'unsure.flash.again',
  'unsure.flash.left', 'voice.flash.answering', 'voice.flash.corrected',
  // Practice cleared, the old one archived: it happened. Outside the `.flash.`
  // family, so it went unclassified and was painted as a refusal — unseen at
  // the bottom of the page until CC-25 landed the owner on it after Reset.
  'sandbox.reset.done',
  // P3 — the practice message is on its way; the reply comes by the live line.
  'practice.sent',
  // P4 — Practice's two switches, done.
  'practice.flash.alone', 'practice.flash.levels', 'practice.flash.stopped', 'practice.flash.started',
]);

/**
 * How a notice looks.
 *
 * A key in NEITHER list is drawn as a refusal, and that default is the whole
 * reason both lists are written out. Sentences reach this from outside the
 * `*.flash.*` family — `staff.notAllowed`, `activation.blocker.*`,
 * `refused.why.*`, `prospects.failure.*` — and every one of those is a refusal.
 * A new one that nobody classified is far likelier to be a refusal too, and the
 * cost of guessing wrong this way is a confirmation that looks stern, rather
 * than a refusal that looks like success. That is the trade D5 exists to make.
 */
export const flashTone = (key: MessageKey): 'ok' | 'bad' =>
  FLASH_REFUSALS.has(key) ? 'bad' : FLASH_CONFIRMATIONS.has(key) ? 'ok' : 'bad';
