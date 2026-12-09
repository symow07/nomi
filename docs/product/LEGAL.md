# The legal pages, and what they oblige the operator to do

Three public pages live at `/privacy`, `/data-deletion` and `/terms`
(`src/api/web/legal.ts`, strings under `legal.*` in the catalogue, five
locales: en, zh, ar, es, fr). The terms are the BUSINESS's — what it accepts by using the product,
which is who Meta's "Terms of Service URL" is about — and say in their first
paragraph that the people who write in are covered by the privacy page instead. They exist because Meta reads both before an app may leave
development mode — and Instagram messages are delivered only to a published
app — and because a person who writes to a business through this product is
owed a plain answer to "what do you keep about me, and how do I make you stop".

They speak to **the people who write in** (buyers), not to the business that
runs the product. The draft terms for the business itself are in
`docs/legal/` (Chinese, pilot-era; it still names Supabase, which
`docs/history/SUPABASE-EXIT-AUDIT.md` records leaving) and are not served anywhere.

## What the pages promise

- What is kept: the message, attachments, the sender's display name and
  platform identifier, the time; for e-mail, the address and the thread; for
  an Instagram or Messenger customer, their profile photo as the platform
  shows it (0123 `client_faces`, looked at again every 30 days), so the
  business sees their face.
- The books (A6, 2026-10-28), in the business's section and on the deletion page: what they hold and that only
  the owner and an accountant the owner adds see them; the shop's own Odoo, read from and written to with the
  owner's key (named for D18); a receipt, invoice or bill the owner asks Nomi to read goes to the replies' own
  provider, and nothing posts without the owner; closure requires the owner's copy, then keeps the books and papers,
  switched off, for as long as the business's country's law requires, counted from the end of the last financial
  year with a posted entry, then erases them — six years in the United Kingdom (FA 1998 Sch. 18 para. 21, VATA 1994
  Sch. 11 para. 6), ten in France (L123-22), Morocco (CGI art. 211), Spain (LGT art. 66 bis) and everywhere else
  (0218; the page's list is `src/core/legal/booksRetention.ts`, held equal to `books_retention`); a paper the owner
  asks Nomi to read "is processed there", like the messages; imported history kept whole. A customer's deletion
  leaves the entries that name them (an invoice made out to them), and the shop's own copies are the shop's.
- Who sees it: the business; Meta (carriage); the configured model provider
  (drafting, and phrasing the advisor's answers), named from `LLM_BASE_URL` by
  `aiProcessor` (DeepSeek in production); Railway (hosting); Google or
  Microsoft when a mailbox is connected; the transcriber (OpenAI by default)
  only when `TRANSCRIBE_API_KEY` is set (`transcriberProcessor`); the sign-up
  bot check (Cloudflare Turnstile or hCaptcha) only when `BOT_CHECK_*` is set.
  Nobody else.
- The advisor's history (2026-10-07, `docs/architecture/ADVISOR-MEMORY.md` §9.3): kept only
  for a person who allows it; consent the basis; withdrawing or deleting
  deletes it from Nomi at once; encrypted backups keep it at most 180 days; 12
  months unopened and it is deleted; each question still goes to the provider,
  whose own line says what it keeps (`providerLineKey`: DeepSeek, OpenAI; no
  line for any other, Anthropic included, until its terms are checked); nobody
  at Nomi reads it, a commitment backed by safeguards, not a technical
  impossibility; a customer's deletion reaches the conversations that name
  them. `advisorHistory: false` in the legal facts (no working `ADVISOR_KEY`)
  draws none of it; absent, the page describes it.
- Cookies (D7, §9.4): every cookie is first-party and strictly necessary, so
  there is no banner. The table is drawn from the registry the code is checked
  against (`COOKIES` in `src/api/web/thirdParty.ts`); the bot check's own
  cookie, on the sign-up page only, is said when one runs. The browser loads
  nothing from another host except the bot check's script and frames on
  `/signup` (`THIRD_PARTY_HOSTS`, each entry with its reason);
  `tests/parity/third-party-gate.test.ts` and the D7 walk in
  `tests/integration/surface-walk.test.ts` fail on anything off that list. An
  optional cookie or request needs a consent banner first.
- The terms (§9.5): if the business turns on the advisor's history, Nomi, as
  its processor, keeps the advisor conversations of the people who allow it
  (`legal.terms.service.advisor`, part of `TERMS_KEYS`, so `TERMS_VERSION`
  moved with it).
- How long (0126, the owner's direction of 2026-10-04; D4, 2026-10-12): for as
  long as the workspace exists, with no set end and no timer; deleted when the
  person asks the business, or when the business closes its workspace, which
  erases everything in it. Never "after 90 days": RET (0116) is retired.
- A lapsed subscription FREEZES the workspace (D4, the owner's decision of
  2026-10-12), never erases it: nothing is sent from any source (the owner's
  own replies included), what arrives is acknowledged and dropped (nothing
  stored), channels stay connected; the dashboard is read-only, and the owner
  can still read, take a copy (`/app/settings/data`) and close the workspace.
  Renewing restores it exactly (`billing_held()`, the send gate's `frozen`,
  `tests/integration/freeze.test.ts`). Said on `legal.privacy.howLong.body`,
  `legal.privacy.owner.howLong`, `legal.deletion.closed` and
  `legal.terms.fees.body`.
- Sign-up abuse check (Phase 1, 0148, the owner's roadmap of 2026-10-13): every sign-up is scored on four marks,
  each kept only as the app's keyed SHA-256 — a first-party sign-up cookie (`yf_signup`, 180 days, sent to the
  form only), a browser fingerprint made from request headers (user agent, languages, platform) with the network,
  the network (/24 or /48), and the e-mail as a mailbox — and on a day's attempts. Low gets the installation's
  free trial, medium a card first and no trial, high is refused with the legal contact to reach a person; an
  invitation vouches. Marks hold no business, outlive a closed workspace (so a second trial is seen), and are
  forgotten after 180 days (an attempt's after two). Named on the privacy page (`legal.privacy.owner.signupCheck`,
  the owner's "How long") and in the cookie table; the cookie is strictly necessary for the sign-up's security, so
  there is still no banner, and the cookie paragraph no longer says none of them tracks you. A refusal is counted
  for the operator's daily list with its points and reasons only (`signup_refusals`, 0149), kept 30 days.
- A deletion request that waits is chased (0147): the owner is reminded at 7
  and 30 days (e-mail always), and it is flagged in the app at 60; every chase
  is recorded in `deletion_chases`. Nomi still deletes nothing on its own: the
  business is the controller (`legal.deletion.chased`).
- Deletion (0126): the person asks the business — a message from the account
  they used — or writes to `LEGAL_CONTACT_EMAIL`, and **the operator passes it
  on to that business**. **The business deletes it, at once and for good**:
  "Delete this customer's data now" on the customer's page or Your data
  records the request and erases in one transaction (`erase_customer`). There
  is no public form, and the page says why: only the business knows which
  conversation is the asker's, and a form anyone could fill in could erase
  someone else. The product sends the person nothing, and the page says so.
  A request recorded before 0126 and still open is carried out the same way
  by the owner, or by the operator (`tools/erase-buyer.mjs`).
- What is deleted: their identities on every channel; their profile photo;
  every message to or
  from them; drafts, quotes and sample requests written for them; notes and
  signals about their conversations; the conversations, except what an order
  needs. What is kept: their orders (items, prices, status history) detached
  from contact details and messages; a do-not-contact note if they asked not
  to be written to; the record that they asked and when it was done; Meta's
  own copies; anything the business keeps outside Nomi (its mailbox, files it
  exported); and copies inside backups until those backups are deleted (the
  owner's sentence, public-missed-21, unchanged). And: if the service is ever
  restored from a backup, every deletion made since is carried out again
  before it runs (`erasure_ledger`, `tools/replay-erasures.mjs`,
  `docs/operations/BACKUP-RESTORE.md` "Restore" step 5).
- A closed workspace (0126): the owner types its name on Your data; everything
  in it is erased at once (`close_workspace`) and everyone is signed out; an
  ids-only line in `erasure_ledger` is all that is left.

`tests/parity/deletion-page.test.ts` holds every item above in all five
locales, and holds the old promises out ("the same channel", a confirmation,
an automatic deletion, an operator by hand within 30 days). The 30 days are now
only the operator's safety net for a request still open (`DELETION_DAYS`,
migration 0073), never a promise on any page.

### The deadline, and who hears of it

- Each erasure the owner carries out mails its ledger line to
  `LEGAL_CONTACT_EMAIL` (ids only — never the note, never the buyer's name):
  keep those mails, they are a copy of the ledger outside the database.
- The installation's own workspace asking to be erased: a notice goes to
  `LEGAL_CONTACT_EMAIL` the day it is asked (ids and dates only).
- Every morning at 07:00 UTC the app asks `deletion_requests_due()` (0073, a
  definer function: business name, scope, asked-at, nothing else) for every
  open request within 7 days of its 30, or past them, across all businesses,
  and sends ONE `deletion_due` operator alert — by e-mail to the pilot owner's
  sign-in address always, by WhatsApp too where a channel is live. It repeats
  daily until each request is closed.

## Keeping the deletion promise

Since 0126 the product keeps it itself, and the app role still holds no
`DELETE` on any product table (G20): the owner's two buttons call two definer
functions (`erase_customer`, `close_workspace`) that take the workspace from
the transaction, check that the person is its owner, and carry out exactly the
contract the operator's tools carry out — the tools call the same functions.
What goes and what stays, table by table, is `tools/erase-buyer.mjs`'s RULES,
which the database states as `customer_erasure_contract()`; a table nobody
classified stops every erasure by name (`customer_erasure_problems()`).
`docs/operations/DATA-DELETION-RUNBOOK.md` is the operator's part: a request still open
from before 0126, the installation's own workspace, and the replay after a
restore.

## Publishing the app (Meta)

`App settings → Basic` needs: Privacy policy URL `https://app.nomidoes.com/privacy`,
Data deletion instructions URL `https://app.nomidoes.com/data-deletion`, a
category, and an icon. Then App Mode → Live. In Live mode with standard
access, only people with a role on the app can message it until App Review
grants `instagram_manage_messages` / `pages_messaging` for everyone.
