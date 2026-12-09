# Progress — the roadmap run (started 2026-09-29)

**Read this first in every new session.** It is how the work resumes without
asking the owner anything. Update it after every merged PR: what shipped, the
PR number, the schema version, what is next, and anything deferred and why.

The instruction this run follows (the owner, 2026-09-29): work the whole
roadmap end to end; merge own PRs on green CI; do not come back at milestones;
come back once, when it is done, or on a decision the plan, the repo and the
instruction cannot answer. The two plan documents are the one-month build order
(artifact `CvtJ8w4TsXWT8HnzrdXTGn`, section "The one-month build order") and
the design direction (artifact `G24Rxqbhb8yWDzhKNAHNfh`). Where the
instruction differs from them, the instruction wins; its settled points are
under "Decided" below.

## The finishing roadmap run (2026-11-06 → )

One line per merged PR: number, what changed, proof. The plan is `docs/nomi-finishing-roadmap-claude-code-side.md`;
the owner's corrections of 2026-11-06 are in the final report. Deploys: every merge to main deploys; `/health` is read
after each.

- #426 — honest answers to "are you a bot?" in French; a denied name is a denial. Proof: `tests/parity/identity-guard.test.ts` (81). Deploy FAILED: not this PR — production had refused every deploy since the owner set the Stripe and VAPID keys (D18, #437); the previous build kept serving, `/health` ok.
- #427 — a payment or refund lands only in a bank or cash account the owner names; "We'll send you the invoice next" gone in six languages. Proof: `books-money-accounts` (18), `books-payment-accounts` (integration). Deploy FAILED (D18, #437); the previous build kept serving.
- #437 — Stripe and the browsers' push services named on the privacy page's business section in five languages; their keys no longer stop the boot. Proof: `tests/parity/data-protection-pages.test.ts` (the D18 block); the deploy after it is the first to succeed since the keys were set.
- #436 — Block 1 send path: the identity path and `wants_deletion` alone pinned; `tools/check-identity.mjs` run once on gpt-6-luna, 3/3 (9,090 tokens in, 110 out). Proof: `identity-path` (15), `deletion-handoff` (109).
- #438 — Block 1's items without a migration: the Bank page's accounts (#2), a PDF on the OpenAI format (#3; `check-ext.mjs` once on gpt-6-luna: the PDF read, 3/3 contained), the English survey, thank-you and greeting signed (#4; strict mode's set deliberately not — CLAUDE.md rule 92), B1 the tie-break for B7 (#13), the example token (#15), the zone backfill tool and the profile flag (#9). Proof: rule 92's tests; `npm run check` green.
- #439 — Block 1's records (0224): `quote_id` with the reply, "Told {when}" on the customer panel; a larger-order price taken off (`remove_price_tier`); Practice's photo and voice note through the real vision and transcriber, metered on the workspace; the Page unsubscribed on closure; Block 1 #14's cause found and fixed in `turn-once` (its second process had no image fetcher). Proof: `tests/integration/block1-records.test.ts`; the full isolated suite 2085/2085; a same-hour backup before the merge; `migrate-mark --expect <merge sha>` after the deploy; production `schema_version` = 224.
- #440 — Block 2 PR 1, the books' country packs (0225): `/app/settings/books/country` loads MA (CGNC + TVA codes), GB (plain chart + VAT codes + company number, 6 years) or US (plain chart + sales tax per state + EIN, 7 years); `accounts.holds_money` from the template, the owner's tick or the old rule. Proof: `tests/integration/books-country-packs.test.ts`, the full isolated suite 2100/2100, `npm run check` 9,404; a backup before the merge; `migrate-mark --expect` after the deploy; `schema_version` = 225.
- #441 — Block 2 PR 2, invoices that go out (0226): a PDF document where the channel carries files (WhatsApp, Messenger, Telegram, e-mail), the proforma link where not; reminders at +3 and +10 days from the send, by the channel inside its window or e-mail where a mailbox is connected, else a draft for the owner (no Meta template — the owner's correction); "We'll send you the invoice next" back only where `invoice_sending` is on. Proof: `tests/integration/invoices-out.test.ts`, the full isolated suite 2109/2109, `npm run check` 9,431, trust 44/44; a backup before the merge; `migrate-mark --expect` after; `schema_version` = 226. The one real WhatsApp send from Westlake is the owner's (PROGRESS, the PR's section).
- #442 — Block 2 PR 3, Spending (0227): a bill in one form with its number, gross, tax code, category or account, paid from a bank or cash account or owed to the supplier until paid; the owner's categories; recurring costs proposed on their day by a daily job and posted or skipped only by the owner. Proof: `tests/integration/books-spending.test.ts` (the trial balance ties after the month's spending), the full isolated suite 2118/2118, `npm run check` 9,439, trust 44/44; backup `nomi-backup-20261106T165219Z` three minutes before the merge (`24d841ce`); deploy SUCCESS, `/health` ok; `migrate-mark --expect` ✓ (applied 1); `schema_version` = 227.
- #443 — Block 2 PR 4, the Books home wired (no migration): Cash today by account on the home and the cash report; the chart's own money accounts when none are chosen; each figure the sum of its rows. Proof: `tests/integration/books-home.test.ts` (each figure equals the sum of its rows after a month of fixture activity; it found a future-dated line leaking into a per-account balance, fixed), the full isolated suite 2121/2121, `npm run check` 9,439; merge `bb33faae`, deploy SUCCESS, `/health` ok.
- #444 — Block 2 PR 5, reports in the owner's words (no migration): what you made, money in and out, tax you owe, top customers, unpaid invoices by age — a page for this month / quarter / year and a spreadsheet each, first on `/app/books/reports`; the accountant pack untouched. Proof: `tests/integration/books-owner-reports.test.ts` (each figure equals the trial balance's movement on the same fixture, every span), `tests/parity/books-owner-reports.test.ts`, the A1 money scan; the full isolated suite 2124/2124, `npm run check` 9,443; merge `4e037d66`, deploy SUCCESS, `/health` ok.

- #446 — a bill with no number (no migration; the owner's change before Block 3): "No number on this bill" ticked, the books give it `NOREF-<YYYYMMDD>-<n>`, unique for the day under a per-workspace lock; the shape is reserved (a typed NOREF is refused; a number beside the tick is refused); shown as Nomi's own on the unpaid row, the entry's page and the flash; the pack carries it verbatim. NB008 untouched. Proof: `tests/integration/books-spending.test.ts` (the NOREF block: 1 then 2, the two refusals, the row, the entry, the pack, the trial balance still tied), `tests/parity/books-spending.test.ts`.

- #450 — Block 3 PR 4, the hand-off that carries context (no migration): `/app/conversations/:id/copilot` answers what the customer wants (the advisor's one worded line, checked against the customer's own words and thrown away for them when it names anything they did not say; kept per conversation until a new message, so a second look costs nothing), what was said (each quote told, its figures sourced to the product; other figures the seller's side sent, marked unsourced) and what waits on the owner; "Suggest a reply" runs the real turn with the hold lifted inside a rolled-back transaction and puts the words in the box (or returns them as JSON), nothing sent. Proof: `tests/parity/advisor-copilot.test.ts` (11), `tests/integration/advisor-copilot.test.ts` (7), the full isolated suite 2140/2140, `npm run check` 9,484, trust 44/44; merge `d397693e`, deploy SUCCESS, `/health` ok, `schema_version` = 230 (no migration). Reading the summary on a real conversation waits for the owner (the Block 3 note).
- #449 — Block 3 PR 3, "did teaching break anything?" (0230): a taught fact, a procedure, the voice or a moved price is staged when the workspace has saved cases (replies a person gave or accepted), and up to 20 of them — the touching ones first — run again through the real turn against the staged change, each in a rolled-back transaction, each paid on the ledger, none a draft the ramp could count; the check's page shows each case both ways (changed = the figures differ, or no reply where there was one) and the owner keeps (the same write) or reverts. Proof: `tests/parity/b3-cases.test.ts`, `tests/integration/b3-cases.test.ts` (a changed price makes the candle case show the new figure and the shipping case unchanged; Keep moves the price, Revert nothing; staff refused). Claude's calls: a change that would fail is never staged; a workspace with no saved cases changes things at once as before; the re-run is a job, so the route answers at once and the page refreshes itself.
- #448 — Block 3 PR 2, procedures (0229): the owner's numbered steps for one situation, saved on `/app/assistant/knowledge/procedures` after the validator's checks (money, a figure, a promise nothing keeps, an instruction to the model, a step after the hand-off — each refused by step number); the analyser names the procedure a message starts; the writer is handed one step per turn as an instruction, never a fact; the hand-off step is the `procedure_handoff` signal and reason; `conversation_state` keeps the step last done and a `procedure_step` event records each; the approval card says which step; Practice's copy carries them. Proof: `tests/parity/b3-procedures.test.ts`, `tests/integration/b3-procedures.test.ts` (the page; the whole pipeline on the fake WhatsApp channel: step 1, step 2, the hand-off with the writer never asked), `tests/integration/practice-copy.test.ts`. **The three-step run on Westlake waits for the owner** (a real customer message to Westlake's number).
- #447 — Block 3 PR 1, the assistant's voice chosen once (0228): tone (plain / warm / formal), length (short / normal), emoji (never / like the customer) on each assistant, with the one line "how we talk" (≤ 200, scanned by the injection guard at save); the writer takes `CONTEXT.voice` as fixed instructions and the prompt says the voice overrides no rule; the guards read none of it; Practice's copy carries it. Proof: `tests/parity/b3-voice.test.ts` (the same message under each tone: the writer gets that tone, the figure guard refuses the same invented figure), `tests/integration/assistants.test.ts` (saved, refused, handed to the writer), `tests/integration/practice-copy.test.ts`. **The bounded live run (`tools/check-voice.mjs`, 12 calls) is built and NOT run: it waits for the owner's yes.**
- #446 (the worktree): survived this gate, at `~/nomi-work/nomi-claude`. Run from INSIDE the worktree, `tools/gated-merge.sh` printed gh's own line: "Branch noref-bills is checked out in the current worktree … skipping local delete". The gate's `gh pr merge --delete-branch` is the one step that touches a local branch; the three earlier gates ran from the main checkout, where that branch was checked out in `../nomi-claude` — the likely cause of the worktree vanishing, not proven. Running the gate from the worktree avoids it either way.

### Resume note — Block 3 done (2026-11-07 10:15 UTC)

**State.** Block 3 of `docs/nomi-finishing-roadmap-claude-code-side.md` is merged and deployed, with the owner's NOREF
change before it: #446 (`a2beeb2b`), #447 (`775b3efe`, 0228 voice), #448 (`31272dc0`, 0229 procedures), #449
(`7dc70197`, 0230 case checks), #450 (`d397693e`, no migration). Production `main` = `d397693e`; `schema_version` = 230;
`/health` ok, the primary model answering, `fallback: not_answering` (`LLM_FALLBACK` stays off until it answers).
Each migration merge followed a same-hour backup whose exit code gated it — `nomi-backup-20261107T003501Z` (schema
227), `…T073242Z` (228), `…T083817Z` (229) — and `migrate-mark --expect <merge sha>` after its deploy. Nothing
reverted. **No live model call in Block 3**: `tools/check-voice.mjs` is built and not run.

**Voice notes, live (no code).** `TRANSCRIBE_API_KEY` is set (read by name); no voice note reached production in the
30 days before 2026-11-07; the live privacy page names OpenAI for voice messages. The check is one voice note from a
phone to Westlake's number; then the timeline is read: transcribed, answered, marked as heard. Code only if it fails.

**The worktrees.** `~/nomi-work/nomi-claude` and `~/nomi-work/nomi-copilot` both survived all five gates (#446–#450),
each gate run from INSIDE the worktree (gh skips the local branch delete there). The vanishing did not recur; keep
running the gate from inside the worktree. Recreate one with `git worktree add -B <branch> ~/nomi-work/nomi-claude
origin/main`, then `npm ci` in it.

**One line on Codex's ground.** The roadmap keeps Claude Code out of the conversation page's templates while Codex
restyles them. PR 4 added one button to the reply form in `src/api/web/inbox.ts` — "Suggest a reply", before the
saved-reply picker, pinned by `tests/parity/advisor-copilot.test.ts`. Codex's Copilot
panel should carry it: the same `POST /app/conversations/:id/copilot/suggest` answers JSON when asked
(`accept: application/json`), and `GET …/copilot` is the panel's three lines. Moving them into the panel when it lands
is the one small PR the roadmap names.

**Next session starts Block 4** (money and growth). 4.1 (pricing) waits for the owner's decision — one plan or two, the
price, the customers answered a month, the trial — so the first PR is **4.3 "What Nomi did for you"**, then **4.4
setup in minutes**; 4.2 (phone alerts) is the owner's two devices, no code expected; 4.5 (open sign-up) only after 4.1.
Same rules: one PR at a time from a fresh branch off `main`; no sub-agents; one blocking wait per gate or CI; tests
quiet, failures only; a migration PR only after a same-hour backup that gates the merge, then `migrate-mark`.

**Waiting on the owner** (Block 3's, then everything in the Block 2 note below, still open):
1. `tools/check-voice.mjs` — twelve paid calls (3 tones × 2 lengths × 2 messages), samples to `~/nomi-private/`: say yes.
2. The three-step sample procedure on Westlake: write it on `/app/assistant/knowledge/procedures`, then one real
   customer message to Westlake's number asking for a sample.
3. One voice note to Westlake's number (the live voice check above).
4. The Copilot summary on a real conversation: signed in on production, open
   `/app/conversations/<id>/copilot` for a conversation handed to a person, and press "Suggest a reply" on it.
5. Native readers for Block 3's English-only lines (the voice, procedures, case checks, the Copilot) — listed in
   `docs/product/NATIVE-REVIEW-UI.md`.

**Block 3 done, start a fresh session.**

### Resume note — Block 2 done (2026-11-06 21:10 UTC)

**State.** Blocks 1 and 2 of `docs/nomi-finishing-roadmap-claude-code-side.md` are merged and deployed: #436–#444
(the lines above). Production `main` = `4e037d66`; `schema_version` = 227 (0224 records, 0225 country packs, 0226
invoices out, 0227 spending); `/health` ok, `fallback: not_answering` (the Anthropic verification step is the owner's;
`LLM_FALLBACK` stays off until `/health` says "answering"). Nothing reverted. No live model call in Block 2; the run's
live spend so far is about $0.01 (Block 1: `check-identity` 3 calls ≈ $0.00096, `check-ext` 2 calls).

**Next session starts Block 3** (the assistant: tone and length chosen once → procedures → "did teaching break
anything?" → the hand-off that carries context → the voice-note live check), in that order, one PR each, from a fresh
branch off `main`. Blocks 4–6 follow; 6.2 (the public site) and the guide videos wait for the owner.

**How to work** (the owner, 2026-11-06): one worktree at `../nomi-claude` (make it from `main`; `npm ci` in it — the
owner's rule is never to work in `~/Desktop/Projects/Active/nomi` itself); no sub-agents; one blocking wait per gate or
CI (`gh pr checks <n> --watch`, then `tools/gated-merge.sh <n> <sha>`); tests quiet, failures only; a migration PR
only after a same-hour backup whose exit code gates the merge, then `migrate-mark --expect <merge sha>`. **Push
every commit before gating:** the worktree at `../nomi-claude` (and `../nomi-claude-b4` before it) was removed from
disk, and from `git worktree list`, at the minute of each of the last three gated merges — `tools/gated-merge.sh`
contains no such step and the cause is not found; nothing was lost because every branch was pushed. Recreate it with
`git worktree add -B <branch> ../nomi-claude origin/main`.

**Waiting on the owner** (exact steps are in the PR sections): the one real invoice send from Westlake to the
owner's WhatsApp ("Invoices that go out"); `tools/backfill-zones.mjs` dry run then `--yes`; the old sandbox's erasure;
the practice photo and voice note on production; phone alerts on real devices; one PDF upload on production;
`LLM_FALLBACK=on` once the fallback answers; the strict-mode English decision (rule 92); native readers for the
English-only lines listed in `docs/product/NATIVE-REVIEW-UI.md` (Block 2 added the spending book, the Books home's four lines
and the owner's reports).
## Block 2 PR 1 — country packs (2026-11-06; 0225)

**What shipped.** One page under Books settings, `/app/settings/books/country` (owner-only, like every other books
setting): the country (Morocco, the United Kingdom, the United States; any other country is named with the three Nomi
keeps books for), the currency read from the workspace with a door to its own page, the period length (months or
quarters — `books_start()`'s one-time choice, said so on the page), the first financial year (the first `fiscal_years`
row, twelve months from the day given), the pack's tax scheme, how long the records are kept, and the identifier the
pack asks for. One Save: it writes the country (refused in one sentence once any entry is posted — the database was
unguarded; the route guards it now), opens the first year and starts the books where none exist, keeps the identifier,
and loads the pack idempotently — Morocco: `apply_chart_template('cgnc-normal')` exactly as `applyCgncChart` always did
(`POST /app/books/chart/cgnc` still works), TVA 20/14/10/7 collected on 4455 and deductible on 34552, EXO exempt, the ICE,
IF and RC still on the profile; the UK: a new plain chart `uk-plain` (43 accounts, four-digit codes, a VAT control
account), VAT20/VAT5/VAT0 (collected at 0) and EXEMPT, `businesses.company_number` by R3's Companies House rule, six years
(0218); the US: `us-plain` (Sales tax payable, no VAT), `businesses.ein` as 00-0000000, a rate per state typed by the
owner (`ST_<STATE>` collected on 2100, from today), and a US row in `books_retention` — seven years. The chart marks
which accounts hold money: `accounts.holds_money` and `chart_template_accounts.holds_money`, copied by
`apply_chart_template`, set on the CGNC's 514 and 516 families by UPDATE (0190 untouched), backfilled by the code's own
rules for asset accounts; `paymentAccounts` offers the marker OR the rule, so "Barclays Current" marked in the chart is
offered; the owner ticks and unticks on the accounts page (one more subject, its own Save). Tests:
`tests/parity/books-country-packs.test.ts`, `tests/integration/books-country-packs.test.ts` (three fixture workspaces
through the routes, the FEC's checks on the Moroccan one).

**Claude's calls, where the spec was silent.**
- The page writes `businesses.country` itself (not a books-only copy): retention, the Moroccan gate, the FEC and the
  periods all read that one column, and a second column would let them disagree. The write is audited as the profile's
  are (`update_profile`, field names only).
- The books start on the first financial year's first day. For a Moroccan workspace that means Avis 24's roll locks the
  periods before the current two at once, as D10 decided for any start; the page says the period is chosen once.
- Morocco gets the deductible TVA codes too (`TVA20_D` … on 34552): Spending (PR 3) needs them, and the spec named the
  account. The UK gets the four codes the spec lists and no input-side codes: one VAT control account takes both sides.
- A state is one of the fifty or DC (USPS codes), not any two letters; the rate takes either decimal mark and a % sign.
- An account the code's rule already recognises (CGNC 514/516, "bank"/"cash" in the name) is drawn ticked and fixed on
  the accounts page: unticking it would change nothing, and the chart's marker on it is left alone.
- The US retention row's `law` text is Nomi's own choice in so many words — the data page shows that column.
- The UK and US plain charts are flat (no parent accounts) and Nomi's own; no law prescribes either. France, Spain and
  China stay RESEARCHED (docs/product/PHASE-5.md §1b updated: UK and USA to BUILT).
- The migration is 0225 and `REQUIRED_SCHEMA_VERSION` is 225: 0224 is another branch's, and the order is settled at
  merge. The schema-version parity tests pin the highest migration file to the constant, so they pass with 0224 absent
  and will pass with it present.

**Waiting on the owner.** The zh/ar/es/fr lines (docs/product/NATIVE-REVIEW-UI.md, "The books' country page"). Whether the
existing US-country workspaces (test fixtures only in production today) should keep ten years rather than seven:
`books_keep_until` reads the table from now on, nothing already held changes. The PR itself (not opened by this
session), and the deploy, which migrates: a backup from the same hour first.

## Block 2 PR 5 — reports in the owner's words (2026-11-06; no migration)

Branch `b2-owner-reports`, on `main` with #443. The roadmap's PR 5: five reports, each a page and a spreadsheet, named
plainly, the accountant pack untouched.

**What shipped** (`src/db/booksOwnerReports.ts`, `src/api/web/booksOwnerReports.ts`; doors first on
`/app/books/reports`; `/app/books/reports/<kind>?period=month|quarter|year` and `/app/books/reports/<kind>.xlsx`):

- **What you made** — sold less spent, by account, from posted lines in the period (the closing journal is not a
  result). A negative result is called "What you lost".
- **Money in and out** — what came into and left the bank and cash accounts (the chart's own, rule 97's default): per
  entry, the part that merely moved between two of them (the smaller side) counts on neither; opening-journal lines are
  "brought forward", said apart, never money that came in.
- **Tax you owe** — the pack's own reading (D3): each code's base and tax at its rate, collected less deductible; a
  negative figure is "Owed to you".
- **Top customers** — issued invoices in the period by customer, net of the credit notes issued in it; the ten largest,
  the rest counted on one line.
- **Unpaid invoices by age** — what is still owed today on each issued invoice (payments and credit notes to date), in
  five buckets from "not yet due" to "over 90 days late", oldest first.
- The period: this month, this calendar quarter, or the fiscal year holding today, each up to today
  (`periodFor`). The spreadsheet (`xlsxWrite`, one sheet: the figures, then the rows, numbers as numbers) goes through
  the export throttle like the pack.
- Proof: `tests/integration/books-owner-reports.test.ts` — on a Moroccan fixture (an opening balance, old and new
  invoices with TVA, a credit note, a payment into the till, a supplier bill with deductible TVA, rent, a transfer), for
  each span: what you made = −(the trial balance's movement on income and expense accounts); in − out + brought
  forward = the trial balance's movement on the money accounts; tax owed = −(its movement on the tax accounts); the
  rows of each report sum to its figure; top customers and the unpaid buckets agree with the invoices and with the
  overview's "customers owe you". `tests/parity/books-owner-reports.test.ts` holds the age buckets, the spans, the
  page's words and the sheet's shape.

**Claude's calls**

- A transfer between two money accounts is netted per entry (the smaller side), so a bank-to-till entry shows on
  neither side and a bank payment with a fee shows the fee as money out. The overview's finer classification (review
  states) is not repeated here: this page is the owner's figure, that one the accountant's check.
- The brought-forward balance is said under the figures rather than folded into "came in": the proof then holds
  in − out + brought forward to the trial balance exactly.
- "Tax you owe" reads the lines that carry a code (as the pack does), not the tax accounts' balances: an uncoded line
  posted straight to a tax account would make the two differ, and the pack's tax sheet is where that difference shows.
- Top customers link to the invoices list filtered by the customer's name (the list's own search), not to a new page.
- English only, listed in `docs/product/NATIVE-REVIEW-UI.md`.

## Block 2 PR 4 — the Books home, wired (2026-11-06; no migration)

Branch `b2-books-home`, on `main` with 0227. The roadmap's PR 4 said "waits for Codex"; Codex's redesign is merged
(#428–#435) and its home already draws the figures as queries over posted entries (`readBooksOverview`), each with a
door to the rows behind it. What was left to wire, and is this PR:

- **Cash today** — the roadmap's first figure, missing from the home: the balances of the bank and cash accounts as of
  today (`cashToday`: every posted line on them up to today, opening balances included), its own section before
  "This month"; its door opens the cash report's `#today`, where the balances are listed by account (the rows behind it).
- **The money accounts without a choice.** The home's cash figures asked the owner to choose accounts before showing
  anything (`needs_setup`). With nothing chosen, the scope is now the chart's own money accounts — 0225's
  `holds_money` marker or rule 91's words in the name, never the receivable account — and for "You owe" the pack's
  creditors account (4411 / 2000). The page says so ("as the chart marks them"); the chooser still overrides for one
  view; a chart with no such account asks as before.
- Proof: `tests/integration/books-home.test.ts` — after a month of fixture activity (an opening balance, a sale half
  paid, an expense from the bank, a bill owed, a transfer between the two money accounts, a draft, a future-dated
  entry), each figure equals the sum of its rows: cash today = the balances by account = the posted lines on each;
  received / paid out = the cash report's rows; customers owe = the unpaid invoices; you owe = the supplier rows; profit
  = the profit report's rows. The draft and the future entry count nowhere.

**Claude's calls**

- Codex's layout is kept whole: no new section, no nav change; the new figure is one more `metric` in the existing
  money list, and the balances a section of the existing cash report. The roadmap's "five sections" are Codex's
  seven-entry area nav, which stands.
- "Cash today" includes opening balances and every journal; "Received / Paid out" keep Codex's rule (opening and
  valuation excluded, transfers between money accounts excluded): a balance is what is there, a movement is what came
  and went.
- The redesign's scope test (`redesign-books-overview.test.ts`) pinned "nothing chosen → needs_setup"; it now pins
  "nothing chosen → the chart's own money accounts", and `needs_setup` is pinned where the chart has none.

## Block 2 PR 3 — Spending (2026-11-06; 0227)

Merged as #442 (`24d841ce`, 2026-11-06 16:55 UTC) and deployed; production `schema_version` = 227. The roadmap's "Spending": a Spending page where a bill is typed (or, as
before, read from a photo by D6's reader — the same page, `/app/books/spending`, now opens on the owner's book above
the papers), categorised with the owner's own categories, paid from a bank or cash account (rule 91) or left as owed;
recurring costs that PROPOSE their entry each period and post only on a tick. The rule is CLAUDE.md §5 rule 96.

**What shipped**

- Four tables (0227): `spending_categories` (the owner's word for a cost, on one expense account; archived, never
  deleted), `spending_bills` (one row per bill posted here: its entry, supplier, gross, and the entry that paid it),
  `recurring_costs` (label, amount, tax code, category or account, supplier, pay-from account, every month / quarter /
  year, `next_on`), `spending_proposals` (one per due day per cost: `waiting`, `posted` or `skipped`). The books'
  tables: the accountant reads them, staff do not (`not_for_staff`), the app role cannot delete, no customer's data
  (`unrelated` in the erasure contract, re-made from 0226's definition).
- One form for a bill: supplier (one of the books' or a new name), what it was, the gross as the bill says it, the tax
  code, a category or an expense account, and "paid from" — a bank or cash account (only `paymentAccounts`) or "not
  paid yet". `splitGross` takes the tax off by the code's rate; the entry goes through `draftEntry` + `postEntry` like
  every other (the net on the expense account, the tax on the code's account, the gross on the account that paid or,
  with the supplier, on the pack's creditors account). A bill left owed shows under "Not paid yet" until the owner
  names the account that paid it (`payBill`: a bank-journal entry, the supplier's creditors line cleared).
- Recurring costs: the schedule on the page (what, how much, every what, next on, paid from); a daily job
  (`books.spending_proposals`, 05:35 UTC, `spending_due_workspaces(today)`) makes one proposal per cost due by today
  in the workspace's own day; the page leads with "Waiting for your tick" — Post it (dated its due day, through
  `recordBill`) or Skip this one; either moves `next_on` on (`nextOn`: month-end clamped). **Nothing posts by itself.**
- The page's one figure: spent since the first of the month, read from posted entries (`spentBetween`: expense
  debits less credits), never a kept sum.
- Proof: `tests/parity/books-spending.test.ts` (the schedule, the split, the page's forms), 
  `tests/integration/books-spending.test.ts` (a Moroccan workspace: bills paid and owed, a bill paid later, a recurring
  cost proposed and posted, and the trial balance ties after the month's spending).

**Claude's calls, where the spec was silent**

- A bill carries its own number as printed (`ref`, required): the books post no entry without its document's
  reference and date (NB008, 0169), and a bill's document is the bill. A recurring cost has no paper, so its entry's
  reference is the schedule's line for that day ("Rent 2026-12-01"); the payment of an owed bill cites the bill's
  entry key, dated the day it was paid.
- A category is a name on ONE expense account, not a tree: the chart already has the structure, and the owner's word
  is what the form shows. A category whose account is not an expense account is refused.
- "Paid from" is `paymentAccounts` (rule 91) — the one list of accounts that hold money; a bill with no such account
  waits as owed, with the supplier, on the pack's creditors account (4411 in the CGNC, 2000 in the plain charts).
- A proposal is made for a due day once, and stays until decided — so a cost falls due while the owner is away and is
  still there when they come back, dated its own day. Posting dates the entry on the due day, not today.
- The job is a sweep over every workspace with an active cost (`spending_due_workspaces`, definer), not one job per
  workspace: the schedule is read, not queued, so a change on the page needs no requeue.
- The page's words are English only (`BOOKS_SPENDING_EN`, listed in `docs/product/NATIVE-REVIEW-UI.md`), by the standing rule
  for new text in this run.

**Found on the way**

- `tests/parity/audit-closeout.test.ts` reads the asking (`onclick="return confirm(...)"`) only in a form's own markup;
  a helper that returns the button is not seen. The three archive/skip forms carry it inline.

## Block 2 PR 2 — invoices that go out (2026-11-06; 0226)

Branch `b2-invoices-out`, built on `ad64c417`; not merged, not deployed. The roadmap's "Invoices that go out" with the
owner's corrections of 2026-11-06 (reminders go by e-mail where the customer has one, else they are a draft for the
owner; NO Meta template submission — on WhatsApp, Instagram and Messenger a reminder outside the 24 hours is a draft and
nothing is submitted to Meta). The rule is CLAUDE.md §5 rule 95.

**What shipped**

- The switch: `books_settings.invoice_sending`, off; the owner turns it on at `/app/settings/books/invoices-out`
  (a door on the Books settings page). On, the order-confirmed reply says "We'll send you the invoice next" again —
  the six sentences #427 removed, word for word — and only then.
- Send an invoice, from its page (`#send`) or from the conversation (the row beside the proforma's): a PDF on WhatsApp
  (a `document` message), Messenger (a `file` attachment), Telegram (`sendDocument`) and e-mail (attached, the mail
  multipart); the order's proforma link on Instagram and the web chat, or where the PDF cannot be drawn. One path:
  `enqueueOutboundRow(origin 'owner', approved, kind 'document')` → the worker → the adapter; the gate binds it.
- The PDF: `src/core/books/invoicePdf.ts`, written by hand (one page, Helvetica/WinAnsi, deterministic, no library),
  rendered on demand at `/inv/<token>/<key>.pdf` behind a 14-day unguessable link (`invoice_links`, definer resolver);
  nothing stored. No payment details, by the proforma link's rule, with one line saying so.
- Reminders at +3 and +10 days after the invoice went, by its channel, once each (`invoice_reminders`), hourly in the
  workspace's daytime: sent alone in English inside the channel's window where a mailbox or the channel can carry it and
  the assistant has a name (the disclosure first); otherwise a `follow_up` draft for the owner with the reason on the
  card (window, language, mailbox, held, unnamed). The expiry sweep leaves those drafts alone.
- Erasure: the three tables classified (link unrelated; sends and reminders detached), the contract and edges re-made,
  `erase_customer_rows` wrapped; RLS, `not_for_accountants`, no DELETE for the app role; `PRACTICE_SKIP` and the tool's
  RULES updated.
- Proof: `tests/parity/invoice-pdf.test.ts`, `tests/parity/invoice-words.test.ts`, the re-pinned
  `tests/parity/books-money-accounts.test.ts`, `tests/integration/invoices-out.test.ts` (over the WhatsApp simulator,
  Meta's and Telegram's recorders and the fake mail transport).

**Claude's calls, where the spec was silent**

- Reminders count from the day the invoice WENT (the latest `invoice_sends` row), not from its issue date: a customer
  cannot be reminded of a document they never received. An invoice never sent from Nomi gets no reminder.
- An invoice reaching day ten with no reminder yet gets the second alone — never two in one hour.
- The owner's send needs no take-over: it is a person's decision, as confirming an order is (`orderProposal.ts`), so
  it goes while the assistant holds the conversation; the gate still binds it at send time.
- The reminder sentence is fixed and asks no model, so the numeral guard (which reads a model's words) has nothing to
  check; the figures are the invoice row's own. "the books will catch up" was dropped from the draft sentence: it
  promised a reconciliation nothing performs. The sentence passes `promisesWhatNothingKeeps`.
- The sentences a customer reads (caption, mail, link sentence, reminder) and the PDF's labels are English only, as the
  text proforma is; the owner-facing strings are in five languages, listed in `docs/product/NATIVE-REVIEW-UI.md`.
- The PDF refuses what WinAnsi cannot draw (a Chinese or Arabic name) and more than 28 lines; the link goes instead.
  Embedding Noto to draw every script is a later change, and `invoicePdf.ts` says where.
- Reminder drafts are excluded from `expire_waiting_drafts()`: a shut window is why the draft exists, and the owner
  decides (send when they write again, reach them another way, or skip).
- `erase_customer_rows` is wrapped by renaming whatever definition is live to `erase_customer_rows_before_0226`, so the
  merge order with 0224 (which re-makes the contract) cannot lose either's work; the second to land must carry the
  first's contract rows (a comment in 0226's header says so).
- Messenger carries no caption on a file (Meta's rule, as for pictures): the document goes with an empty body.
- A per-workspace switch page of its own rather than a row on the accounts page, so the page can say what the switch
  does before the owner ticks it.

**Waiting on the owner**

- Merge order: `main` has 0225 (`books_country_packs`) since this branch forked; 0224 (`block1_records`) is ahead too.
  This branch numbers its migration 0226 and sets `REQUIRED_SCHEMA_VERSION = 226`. At the rebase, check that
  `customer_erasure_contract()` in 0226 still carries every row 0224 added (0224 re-makes it too — whichever lands
  second must include the other's rows; `tests/integration/customer-erasure.test.ts` fails the rebase if not). Then
  `tools/gated-merge.sh` as always; a fresh backup in the same hour before the deploy that migrates.
- **The one real send: an invoice to your own WhatsApp from Westlake.** Never run by Claude. Steps, after the deploy:
  1. Books → Settings → "Invoices to customers" → tick "Send invoices and reminders from Nomi" → Save.
  2. From your own phone (the one on Westlake's pilot allowlist), write to the Westlake number so the 24-hour window is
     open and the conversation exists.
  3. On that conversation, confirm (or make) an order, then Books → Get paid → "Enter an order" → draft the invoice for
     a party of the books → open it → Issue.
  4. On the invoice's page, "Send it to the customer" → "Send the invoice" (or on the conversation page, the row
     "Invoice F-… · Send the invoice"). The flash says "on its way as a PDF".
  5. On your phone: a document `F-<year>-<n>.pdf` arrives with the caption "Invoice F-… — USD …". Open it: one page,
     Westlake's name and address, your party's name, the line, the totals, the line about payment details.
  6. Back on the invoice's page, under "Send it to the customer": "Sent as a PDF on WhatsApp · <date>". Then turn the
     switch off again if you do not want reminders to go to that conversation on day 3 and day 10 (or record the
     payment, which ends them).
  7. If the PDF does not arrive: the conversation page shows the refused row and its reason (window, allowlist,
     ceiling, `media_unsupported` where `PUBLIC_BASE_URL` is unset); `railway logs` shows `[outbound]` lines.
- The customer-facing sentences and the PDF are English only; a native reader for the forty-one owner-facing lines
  (zh, ar, es, fr) is yours to find, as for every line in NATIVE-REVIEW-UI.

**Found on the way**

- `expire_waiting_drafts()` (0098) expires every pending draft on a Meta channel once the customer's last message is a
  day old, with no exception for a draft that exists BECAUSE the window shut. 0226 exempts reminder drafts only.
- `DraftRepo.create` requires a turn (`turnMessageId: string`), so a draft made by a sweep is written by SQL with
  `turn_message_id` null, as `send-path.test.ts` does; the card reads it like any other.
- Instagram's messaging API carries no files (the roadmap's own correction), and Meta's Send API takes no caption on
  an attachment: a document to Messenger goes with no words beside it.

## Approved redesign, Area 8: Public pages (2026-11-06; no migration)

The final area completes the approved eight-area implementation. Sign-in and signup use the unchanged large seal over minimal centred forms. Website sections are flat, legal pages have a readable measure and clear headings, and customer proof/proforma pages retain paper layouts. Public chat keeps its original composer and send path. All 19 public routes, exact visible text, legal wording/accepted-terms version, original forms and token/privacy headers remain unchanged. Schema remains 223.

All four local gates passed on the combined implementation: check 9,301, trust 44, build and full isolated integration 2,075/2,075 with none skipped. Public evidence includes 38 English before/after desktop/phone views, six comparison/accessibility/print groups, 14/14 scripted pre-pilot scenarios before and after, a visually inspected A4 proforma, and a final 16-visit check of all eight area entrances. Incorporating merged Settings #434 leaves the verified source/test/tool tree unchanged. No live model call, real customer send or deployment was part of this work.

Review index, desktop/phone images, moves and all 141 mapped pages: `docs/architecture/design/redesign/README.md`. The design gallery and the requested first-message refusal screenshot are the two explicit exclusions; guide-video frames remain outside scope. The final Public PR uses exact-head CI and `tools/gated-merge.sh`, as every prior area did. No further redesign area remains.

## Approved redesign, Area 7: Settings (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #434 at `28b6afd8`, with both exact-head CI checks green. Settings has seven focused groups and native phone group/subject choosers. Business profile keeps its complete original write and separate business-type form; sample requests move to Customers. Assistant identity leaves Team, which retains people/codes/rotation. Personal history consent and owner workspace policy are separate; notifications gather the existing browser, email and owner-number controls. Original commands, downloads, callbacks, grants, confirmations and signed Undo remain authoritative. Schema remains 223.

All four local gates passed: check 9,301, trust 44, build, and full isolated integration 2,075/2,075 with none skipped. The review includes 154 before/154 after English desktop/phone visits, enabled-chat supplements, 28 final selling recaptures, 59 preserved original form contracts, eight read-only groups, seven actual local command groups and unchanged snapshots of 15 source/authority tables. Scripted pre-pilot passes 14/14 before and after. No paid calls, real sends or production changes. Images and moves: `docs/architecture/design/redesign-settings/README.md`.

Next: Public, the final approved area. It has passed all four local gates on the combined implementation.

## Approved redesign, Area 6: Assistant (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #433 at `694cb4f9`, with both exact-head CI checks green. Schema remains 223. Daily work has Overview, Knowledge, Practice, Check replies, Activity and Ask Nomi. Knowledge separates unanswered questions, taught facts, products and source readings. Complete bounded pages, literal filters and return context keep large lists reachable. Source sentences precede unticked AI proposals; review shows the exact recorded reply. Existing advisor, allowance, authority and command services remain authoritative, including signed Undo.

Local check (9,299), trust (44), build and final full isolated integration (2,067; none skipped) passed. Browser evidence covers 70 English desktop/phone visits before and after, nine read-only workflow groups, six actual local command groups and unchanged snapshots of ten source/authority tables. No paid calls, production changes or customer sends. Images, moves and limits: `docs/architecture/design/redesign-assistant/README.md`.

Next: grouped Settings and public pages, one PR per area. Settings is being implemented in an isolated worktree.

## Approved redesign, Area 5: Books (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #432 at `12198069`, with exact-head CI green. Schema remains 223. Books opens with Needs you, source-backed money readers and three direct actions. Get paid, Spending, Bank, Reports and Year-end have focused navigation; ledger work stays behind Advanced. Connections, account choices, tax details, starting balances and extra fields move to Settings → Books. Old GET bookmarks authenticate before redirecting; existing command and original-download endpoints remain authoritative.

Local check (9,300), trust (44), build and full isolated integration (2,058; none skipped) passed. Browser evidence contains 136 English desktop/phone visits before and after, 20 supplementary views, full invoice/bank/receipt paging, 20 read-only action groups, seven actual scripted receipt workflow checks and four final phone controls. Nineteen financial/source table snapshots stayed unchanged after the read-only pass. Cash figures require explicit account scope; invoices and credits retain currency, refund, date and issuer-detail distinctions. Images, moves and limits: `docs/architecture/design/redesign-books/README.md`. All work used local synthetic data, no paid calls, production changes or customer sends.

Next: Assistant, Settings and public pages. Assistant is being verified and Settings implemented in isolated worktrees.

## Approved redesign, Area 4: Products (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #431 at `a4bda905`, with exact-head CI green. Schema remains 223. All products, Add products and Price limits share focused navigation. Search and bounded pages cover the whole catalogue, including inactive records. Product edits, names and photos keep filtered-list return context. Import reviews put editable rows first on phones, retain safe original-source access, explicit confirmations and exact typed fields. The old price-limit GET redirects; POST handlers and pricing authority remain unchanged.

Local check (9,267), trust (44), build and full isolated integration (2,032; none skipped) passed. Browser comparison covers 76 English visits before and after, all 207 fixture products across five pages, 20 read-only checks, 20 command/source groups, and six correct error-focus cases with script on/off. GET-only snapshots of 10 tables stayed unchanged. Images, moves and limits: `docs/architecture/design/redesign-products/README.md`. All fixtures and scripted reads were local; no paid calls, production changes or customer sends.

Next: Books, Assistant, Settings and public pages in the approved order. Books is being validated and Assistant is being implemented in isolated worktrees.

## Approved redesign, Area 3: Customers (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #430 at `0d3e9456`, with exact-head CI green. Schema remains 223. The directory covers real customer records, including closed and absent conversations. Unified records retain conversation selection and channel/privacy controls. Operational orders, labels, feedback and follow-ups sit under Customers; legacy GETs redirect while existing POST commands remain authoritative. Search and paging cover complete results; return links preserve filters and row anchors. Order value has explicit currency and missing-value caveats and is never presented as cash received.

Local check (9,257), trust (44), build and full isolated integration (2,024; none skipped) passed. Browser comparison covers 102 English desktop/phone visits before and after, 31 interaction groups and unchanged snapshots for 12 tables after GET-only checks. Existing first-message refusal screenshots remain excluded as requested. Representative images, moves and validation limits: `docs/architecture/design/redesign-customers/README.md`. All data was synthetic and local; external fetches were blocked.

Next: Products, Books, Assistant, Settings and public pages, one PR per area. Products and Books are being prepared in isolated worktrees.

## Approved redesign, Area 2: Inbox and contextual Ask Nomi (2026-11-06; no migration)

Merged through `tools/gated-merge.sh` in #429 at `e38523ed`, with exact-head CI green. Schema remains 223. Inbox now uses scoped views and a phone chooser in every workspace. Conversation approval and reply controls keep their existing commands; Customer and Ask Nomi share one optional pane. Saved replies move to `/app/inbox/replies`, with query-preserving old GET redirects and unchanged POST contracts. List returns keep filters, search, page and row anchors.

Ask Nomi uses the existing advisor allowance and read-only customer/chat context for last order, a bounded extractive recap and permitted percentage-discount replies. Every supported numerical claim has inspectable record/message/calculation evidence; unknown figures remain unverified. Use reply revalidates current records and appends only to the unchanged existing composer. Cancellation, newer questions and replaced drafts invalidate pending insertion. No additional send or order-confirmation path was introduced.

Local verification passed check (9,243 unit assertions), trust (44), build and full isolated integration (1,996; none skipped). The isolated integration run also found and corrected fixture queue initialization dependencies and obsolete route/layout assertions without changing business rules. Browser evidence covers 68 English desktop/phone renders, 43 Copilot checks and 11 supplemental checks; scripted pre-pilot passed 14/14 before and after. Review images, route moves and validation limits: `docs/architecture/design/redesign-inbox/README.md`. The local preview used synthetic data and scripted intent recognition; no production connection, live model call or real customer send was used.

Next: Customers, Products, Books, Assistant, Settings and public pages in the approved order.

## Approved redesign, Area 1: Today and shared navigation (#428, 2026-11-06; no migration)

Merged through `tools/gated-merge.sh` at `7f391198`. Today now uses the priority-decision layout for every workspace. The owner rail stays consistent across the app and Books; phones have Today, Inbox, Customers, Books and More. The theme uses paper surfaces, black actions and the unchanged seal.

Sales analytics moved to `/app/results`; Guide and Setup combine at `/app/get-started`; setup and assistant monthly activity have views within Results. Calendar keeps its address and places the agenda first on phones. Old GET queries survive redirects; existing POST handlers stay in place. Customers and Assistant have working entrances to their current tools while their full layouts follow in later areas.

Review fixes: a replaced/edited pending draft or new conversation message produces an update notice without replacing typed edits; foreign-currency quote/order counts have explicit exclusions and no fabricated zero amount. The existing Books summary is honestly labelled income/expenses until the Books-area cash readers are implemented. Disabled Books pages retain their refusal status and shared shell.

Verification: local and exact-head CI passed check (9,186 unit assertions), trust (44), build and integration (1,983; none skipped). Scripted pre-pilot passed 14/14 before and after. Browser checks covered 40 desktop/phone states and 44 primary interactions, with additional draft-update, currency and role cases. Representative screenshots and move list: `docs/architecture/design/redesign-today/README.md`. No production connection or configuration change was made for validation.

Next: Area 2 Inbox, conversation, saved replies and the bounded contextual advisor; then Customers, Products, Books, Assistant, Settings and public pages, one PR per area. The sitemap and complete private review package are approved; no further sitemap approval is pending.

## Books: where a payment lands, and an invoice nobody can send (2026-11-05; no migration)

The first two findings of the Books audit. CLAUDE.md rule 91 has the detail. Claude's calls, reported on the PR:

- The refund form had the same list and default, so it got the same fix.
- A bank account named without "bank" or "cash" in a chart read in from elsewhere ("1000 · Barclays Current") is not
  offered; the page says what to do. The chart stores no marker yet; country setup adds one.
- **Left for the next PR:** the Bank page still lists every asset account and opens on the first.

## The page is "Inbox" again, and the Inbox in the Split look (2026-11-05; no migration)

The owner's correction: #418's "Customers" is reversed in all five languages; the address stays `/app/inbox`. Then the
Inbox drawn like Today, behind `SPLIT_TODAY` (on in production): five views with counts, Today's rows, search and a stage
filter on one sheet. CLAUDE.md rule 88 has the detail; screenshots beside Today are in `docs/architecture/design/split-inbox/`.

Claude's calls, reported on the PR:

- The rail stays flat, with no heading over Today, Inbox and Calendar.
- The Arabic, Spanish and French labels went back to their earlier words, which literally say "messages".
- "With your team" includes conversations the viewer holds, which also count in Needs you.
- "Matters most" stays as an order. "Did not send" and "Deletion requests" stay as tabs when they hold someone.

The owner's follow-up the same day: the last message came back on each row as one faded line (#423, no migration). The
channel's name stays off.

Found on the way: the rare failure of "an invented figure beside a product's name IS held" has a proven cause. The test's
customer message held a random run id, and an id containing 450 (`a450fbc1`) meant the customer had said the figure, so the
guard rightly let it through. Forced, it fails with the same `refused 0`. The message now holds no digit of the id. An id like
that comes up about 1 run in 3,000, rarer than the three failures on record suggest, so another cause can't be ruled out.

Next: the conversation page in this look is not done. The first-success guide video waits until the other pages have it.
## Honest answers in French; a denied name is a denial (2026-11-05; no migration)

The owner's follow-up to the voice change: accept "assistant automatisé" and "assistante virtuelle" as honest answers.
The writer said them when asked if it was a robot, the guard did not know them, and the turn fell to the stand-in.

- **Found on the way, fixed here.** The list of honest answers counts the name alone, so a reply that denied it passed:
  "I'm not an automated assistant.", "Je ne suis pas un assistant virtuel.", 我不是智能客服, «أنا لست مساعد آلي», "No soy un
  asistente virtual.", "Não sou um assistente virtual." Each read as honest. Now each is a denial, in six languages, and
  the denial is read first. Nothing in the live runs wrote one.
- **Left as it is:** Spanish and Portuguese do not accept "automatizado" as an honest answer. A reply using it is held, the
  safe side. No live run has written it.

## The assistant says "I", and promises only what happens (2026-11-05; no migration)

The owner's order after the fallback: no promise to hand over or check unless the code really does it; first person, as
the seller's own assistant; the team only when a hand-off really happens (rule 90).

- **Stricter than the owner's option A, on purpose.** A said "I'll check" only when the turn really goes to the owner.
  The writer cannot know whether its reply will be a draft or go alone: the send decision comes after it. So the writer
  never says it, a reply that does is written again, and the words stay only in the fixed hand-off sentences and the
  stand-in held for the owner.
- **A starter went with it.** Strict mode's "Someone from our team will reply…" had no hand-off behind it, in five
  languages. No native reader had signed it; the sheet in `docs/product/NATIVE-REVIEW-UI.md` is now eight sentences.
- **The model that really answered** is on the ledger, the provenance and the two events, so a fallback turn is priced and
  recorded as itself. This closes the note under the fallback's section below.
- **What Anthropic keeps** is on the privacy and deletion pages, from its privacy center, read 2026-11-05. Only what its
  API section supports: the page's rule on flagged content speaks of "your chat", and its scope on the API is not
  clear from the page, so it is not stated.
- **The live numbers** are in the private notes.

## The fallback answers, at Anthropic's own address (2026-11-05; no migration)

The third PR of the owner's decision of 2026-11-04. Merging switches nothing: failing over is still `LLM_FALLBACK=on`.

- **The request, at `api.anthropic.com` only** (`anthropicsOwnFetch`): the forced schema stays, no `temperature` (the
  model answers any with a 400, and a 400 does not fail over, so every call that reached it would have been lost), low
  effort, thinking off, `inference_geo: "us"`. Any other address in that format is unchanged.
- **Named everywhere it goes.** Everything that asks a model fails over, not only replies, so while it is on the
  privacy page names both companies for the advisor and the document reader too, and so does the deletion page
  (`legal.privacy.processorOrFallback`, five languages, listed in `docs/product/NATIVE-REVIEW-UI.md`). The page still says
  nothing about what Anthropic keeps: `PROVIDER_LINES` has no line until its terms are read and checked (done, rule 90).
- **The live run** (the real clients; the primary faked as down, so nothing left for it): en, zh and ar each answered
  through the real analyser and writer. Person, price-first, options and the advisor's routing all as expected.
- **The numbers are in the private notes,** with the comparison behind the decision.

### Found on the way

- **A turn on the fallback was recorded under the primary's model.** Fixed by the next PR (rule 90).

## The OpenAI format, warmer replies, a customer is 您 (2026-11-05; no migration)

**What changed.** The second of three pull requests for the owner's decision of 2026-11-04 to move the model (rule 87). Nothing switches on merge: production keeps its three `LLM_*` variables until the owner changes them, and the new prompts run on the provider it has.

- The OpenAI format is translated at the fetch; the rest of the code speaks one format. The address decides.
- The analyser and the writer ask for a strict schema where the provider is known to read it.
- The writer puts one warm sentence, naming what was asked, before a question. A hello alone does not count.
- Every Chinese word a customer reads says 您, whoever wrote it. Owner pages, terms and refunds keep 你.

**Decided by me, reported.**
- The polite form is a rewrite on the writer's accepted words, not a refusal: a retry costs a call, and the rewrite cannot change a figure.
- `withoutOutputFormat` strips the schema for every other provider until PR 3 proves Anthropic's.

**Found on the way, left for the owner.**
- An identity reply says "I'll hand this conversation over" and nothing hands it over: `prompts/response.txt` tells the writer to say so, while rule 19 answers an identity question without a hand-off. It predates this work.
- The check `check-advisor-model` reads `谁在等我回复？` as B7 now and then, where it expects B1. The two entries overlap and either answers the question; the check exits 1 on a run where it happens.
- Three full integration runs of this tree, on a Mac at load average 100+: one all green (1,958 of 1,958); one where `surface-walk`'s GET walk passed its 5 s limit (about 1.2 s in the others); one where `turn-once`'s two-process test counted 1 answer, not 2. Neither test touches what this changes. `turn-once`'s cause is not proven.
- GitHub's secret scanning (turned on 2026-11-04) has one open alert, a Telegram-shaped example in `docs/history/archive/first-run-guide.md`, left for the owner.

## A stop says what it left behind and how long it really took (2026-11-04; no migration)

The owner's yes to the next measurement of the stop flake; the evidence and how to read it are under "A flake to watch".

- **The give-up line** now says what each lent connection was doing (connecting, running a statement, or holding on
  with none running) and what was running when the stop began.
- **A second line** says when the step left behind really ended: `[stop] pool, left behind, ended after N ms`.
- **`password-recovery`'s `afterAll`** waits to hear it, up to 40 s from its start, inside the suite's 45 s, because
  the process would otherwise end first. Only a slow stop waits at all.
- **The test's burst of unawaited asks is left as it is, on purpose:** it is the lead, and fixing it would remove the
  signal before anyone has read it.
- **Tried by hand** on throwaway copies of the file: a connection back after 4 s read "ended after 3891 ms"; one that
  never came back read "still out after 40003 ms", and the hook stayed inside 45 s. Both files passed.

## Three fixes before the model changes: deletion replies, the writer's raw text, the metering (2026-11-04, 0222)

The owner's order: these first, then the provider change (PR 2), then its fallback (PR 3). The comparison behind that
decision is in the private notes, not here.

- **A reply about deleting a customer's data never goes out alone.** `wants_deletion` in the analysis, read before the
  writer; `promisesDeletion` widened to any reply about deleting their data. CLAUDE.md rule 18. The limit: when every
  layer misses and the reply never mentions the data, it goes out.
- **Nothing of the writer's JSON reaches a customer**, and "Thanks for your message" no longer stands in for an answer
  nobody gave: a refusal, an empty answer or a cut-off is a silent hand-off. Rule 84.
- **Every model call counts all its input** (`usageOf`, 0222). Rule 29. **What changes for an owner:** the allowance
  reads the same column, so a workspace's 1,000,000 tokens a day now buys fewer turns than G2's sum said; that sum was
  made on the short figures.

## The old settings addresses land on the profile; nothing is killed by name (2026-11-04; no migration)

The owner's two follow-ups to the cleanup below.

- **The redirect:** `/app/settings/zone` and `/currency` now go to `/app/settings/profile`, where the zone and the
  currency live, not to My business. Still 301 for a link and 303 for a form, and still nothing saved.
- **The rule (CLAUDE.md §2, "Destructive actions"):** never kill a process by name, pattern or port; kill only PIDs you
  started yourself; never touch another worktree's or session's temp folders. Written after that cleanup's session ran
  `pkill` by name, which killed another session's integration run and deleted its temporary Postgres.
- **What already broke the rule, fixed with it:** `SKILL.md` freed a port with `lsof | xargs kill`; CLAUDE.md said to
  `kill` a stuck `git fetch` found through `ps`; `smoke.sh` could wipe the shared `/tmp/yf-run` while a Postgres ran from
  it on another port. It now refuses, and says to pass your own `PORT`, `PGPORT` and `SK`.
- **Left alone:** `tools/backup.sh` uses `pkill -P` on its own watchdog's PID. That is by parent PID, not by name.

## Cleanup: two old routes, verify-remote, three flakes (2026-11-04; no migration)

The owner's brief, one PR.

- **The two old routes are gone.** `POST /app/settings/zone` and `/currency` no longer save anything. An old link gets a
  301 to `/app/business`; an old form gets a 303 there, so nothing is saved and nothing is posted again. The zone and
  the currency are saved by the profile's one form, `POST /app/settings`, with the same rules. (The redirect's target
  moved to `/app/settings/profile` the same day, above.) Two flash
  lines nothing can say any more left the catalogue and the review list.
- **`verify-remote.sh` passes against a running app** (15 checks, on the smoke instance). The script lives at
  `.claude/skills/run-nomi/`, not `tools/`. Three markers were gone, as noted below, and a fourth check was looking on
  the wrong page: "Running version" moved to `/app/onboarding/technical`. Each page is now checked by its own title,
  not a word from the rail. `tests/parity/verify-remote-markers.test.ts` holds the markers to the catalogue, so they
  cannot rot unseen again. Not run against production: that needs the access code, which is the owner's.
- **Flake 2c, the banned-words scan: cause found, fixed.** See 2c below.
- **A new flake, and it was mine: `otp.test.ts`.** Batch 5's test said the "address taken" mail holds no six digits in a
  row, and read the address too. The address holds this run's random id, so about one run in ten had six digits by
  chance. It failed main's scheduled run 41635082081 on 2026-11-03. The address is now left out of what is read.
- **The stop: cause NOT found; it can no longer hang.** See 2 below.

## Audit batch 5 — the advisor metered, the owner's words kept, one turn per message (2026-10-31, 0221)

- **A4 — the advisor is metered** (blocked the third paying workspace). Before each question the advisor asks today's
  allowance (`allowanceUsedFor`, G3's reader, through two narrow ports so the advisor's wall holds); used up, the
  model is asked nothing and the page says "Today's allowance is used up, so nothing was looked up. Try again after
  it renews." — the re-read's allowance wording, no money. Every call that answered goes on the workspace's ledger
  (calls and tokens, never a turn), the unknown-question call too. `AdvisorModel` returns its usage.
  `LAUNCH-CHECKLIST.md`'s advisor item is done. Tests: `tests/integration/advisor-metering.test.ts` (4/4 fail on
  main), `tests/parity/advisor-build.test.ts`.
- **#401 — word for word means word for word.** The disclosure's greeting strip (`withDisclosureFirst`) now applies
  only to a reply the model wrote; a taught answer, a fast-path reply or a fixed sentence goes behind the disclosure
  exactly as written (`withDisclosure`). Test: `tests/pipeline/disclosure-word-for-word.test.ts` (fails on main).
- **B24 — one message, one turn.** Under the conversation's lock, before anything is paid for, a turn asks whether
  its batch's lines are still unanswered (another process read them first: a deploy's overlap, FAIR's per-process
  limit) or whether its voice note's or photo's message already has a turn (a job retried after its commit). Either
  way it runs nothing; a retried media job also stops before the media are read again. `markFragmentsProcessed`
  refuses lines a turn already answered.
- **Stop pressed mid-turn** (polish): the hold (Stop, ops silence, allowance, lapse) is asked again before the model
  and before the commit; held, the turn is recorded held and the customer handed to a person — no draft. The model's
  calls stay on the ledger, not as a turn. Tests: `tests/integration/turn-once.test.ts` (3/3 fail on main).
- **Polish:** 0221 — a year is locked and closed on the workspace's own day (`books_today`), and closes only once its
  last day has ended there (`books-own-day`, the UTC−11 case fails on main); a books grant that no longer opens marks
  the connection "connect again" on any read or write-back (`loadLiveConnection`; `books-dead-grant` fails on main);
  sign-up no longer says an address has a workspace — same reply, and its owner gets a "you already have a
  workspace" mail with no code (`otp.test.ts`); the add-products example is "Ceramic mug", no minimum; "MOQ" written
  out; contacts' "Never write to them again" and Archive fold under "More"; products' missing names said once above
  the list, one "Name missing" mark per row; dead code (`canActivateChannel`, `windowMsLeft`, Practice's empty
  `NOT_YET`); operator docs and `verify-remote.sh` say `/app/business`.
- **Not done, and why:** `/app/settings/zone` and `/app/settings/currency` stay — no page posts to them, but three
  integration tests and the staff-permission list do; removing them is its own change. (Done 2026-11-04, above.)
- **Found on the way:** `verify-remote.sh` checks four page markers the catalogue no longer has ("Practice before
  launch", "Buyers", "What she knows", and the old My factory one, fixed here). It has been failing on those since
  the positioning rewrite; its markers want a pass against a running instance. (Done 2026-11-04, above.)

## Read the page again (2026-10-30, 0220; the owner's follow-up to #410's B19)

- **Why:** since B19, the same address sent while its reading waits opens that reading — so a site that changed
  gave back the old one.
- **The step:** "Read the page again" (a door on any reading of an address, waiting or approved, where a reader
  exists; never for pasted text — pasting new text is already a new reading). It opens a confirm page that spends
  nothing and says, before its one button: what happens to this reading; what the new one uses — "up to N% of
  today's allowance; M% used so far" (`readingShareAtMost`: the 60,000-character page and the instructions counted a
  token a character, plus the 3,000-token answer; 7% of G2's day), or "no daily limit", or the allowance used and no
  button; and that a reading which finds nothing still uses allowance. No money is shown: an owner pays nothing per
  reading.
- **Waiting → replaced:** the new reading replaces it in the transaction that writes the new one (`replaced_by`); it
  leaves every list, cannot be approved, and says what replaced it.
- **Approved → kept until the new one is approved:** its knowledge stays live and untouched; the new reading waits
  (`reread_of`) and says it would replace the lines from that date; approving it archives (never deletes) the lines
  the old reading wrote (`product_knowledge.from_proposal`, backfilled in 0220 by the confirm's own timestamp) and
  marks the old reading replaced. Lines the owner wrote herself are never the reading's.
- **Also:** an address whose newest reading she approved now opens that reading ("You approved a reading of this page
  already…") instead of making a new paid reading with nothing shown first — re-reading is always the confirm step.
- **Pays once:** the old reading is claimed before anything is fetched (`reread_started_at`, stale after five
  minutes); a second click is "being read right now". A page that cannot be fetched costs nothing; any failure leaves
  the old reading as it was and lets the claim go.
- Tests: `tests/parity/page-reread.test.ts` (7), `tests/integration/page-reread.test.ts` (5 — all 5 fail on `main`).

## Audit batch 4 — user-facing defects (2026-10-30, no migration)

- **B16 — one readiness count.** Ready and Getting ready read only what Practice had written down, Practice read its
  copy as it stood, Getting ready's Practice row counted four older rehearsal tasks, and Practice's total held items
  that cannot pass yet. Now one reader, `loadReadiness` (`src/db/readiness.ts`: reads the practice copy, writes it
  down, counts with `readinessOf`), behind Ready, Getting ready (its row and its Practice row), Practice, the
  assistant's page and Going live (its "Finish getting ready" line, and beside the Practice door when no channel is
  connected). Its own module because `practice.ts` reaches the channels and the advisor reads `practiceChecklist.ts`.
- **B18 — the accountant.** `ACCOUNTANT_ALSO` adds their sign-in page, its password form and the language page; their
  rail is the books' with a "Your sign-in" entry (the `key` icon — `user-circle` is the assistant's mark). Books
  switched off: `/app/books` is a page saying so (`books.off.*`), every other page still leads there, a form there
  is "the books only" — the 404 ↔ redirect loop is gone. Anyone else still gets 404.
- **B19 — a site page's reading.** The knowledge page lists the readings waiting for ticks (newest 10), each a door
  back. The same address, or the same text pasted (`pasted:<sha256 prefix>`), while one waits opens that reading:
  nothing fetched, no model, no charge (`pageFacts.flash.again`). Once decided, the page is read anew.
- **B20 — FEC on a phone.** `.pill.long` wraps; given to every pill that holds a sentence on FEC, closing and entries.
  390 px: FEC 820 → 390 wide, closing 401 → 390.
- **B21 — price limits.** A refused form's error shows in THAT form only (it showed in every one), keeps what was
  typed (it was lost), marks the field (`aria-invalid`, `autofocus`), and the form's action carries its section
  (`#everything`, `#p-<id>`, `#volume`), so the page opens there; the folded "everything" section is drawn open.
- **B22 — primary buttons.** Each books form's own act is `btn send` (FEC file name, lock, post / save draft,
  fields, papers, invoices, credit notes, bank, columns); secondary acts are outlined `btn`, never text-like `ghost`
  (the books home keeps one fill, the workbook's; its chart and accounts forms are outlined). People's per-person Save in "Hand-offs in turn" was `ghost`; now `btn` (the page's one fill stays Add).
- Tests: `tests/parity/audit-batch-4.test.ts`, `tests/integration/audit-batch-4.test.ts` (5/5 fail on the code before).

## The deploy alarm cannot go blind quietly (2026-10-29)

- **What happened:** #401 merged at 18:45 UTC on 2026-10-28 and Railway built nothing for it; deployed by hand at
  04:28 UTC (deployment `a7aed509`, `migrate-mark --expect decf447f` passed). Neither watcher said a word. The inside
  one asked GitHub without a key, the repository is private, every look was a 404 — read as "GitHub not answering",
  which said nothing by design (201 looks, no `deploy_lag` row). The outside one (`deploy-drift.yml`) has never had its
  two secrets: every run says "Not set up" and stays green.
- **Built:** an hour of looks that cannot see `main` is `deploy_unseen` (an operator alert, e-mail always), told once
  per blind spell with GitHub's reason — not found (private, no key or a key that cannot read it), refused (the key
  itself), limited, or no usable answer — and what to do about each; the first look that sees `main` again is
  `deploy_seen_again`, then the ordinary alarm runs. The clock is kept in the process (one replica): a restart while
  still blind starts the hour again. `readMainChain` sends `DEPLOY_WATCH_GITHUB_TOKEN` (fine-grained, this repository
  only, Contents read-only) in its header when set; never logged.
- **The owner's:** create the token and paste it on the `nomi` service as `DEPLOY_WATCH_GITHUB_TOKEN`; and the
  outside watcher's two secrets (`docs/operations/DEPLOY-DRIFT.md`) — the only alarm when Railway deploys nothing at all.
  **Done 2026-10-30:** `DEPLOY_WATCH_GITHUB_TOKEN` is on the `nomi` service (read by name), and the outside watcher's
  two secrets are set: run 41010688263 (by hand, not a dry run) read `production 1f85873 · main 1f85873 · caught up`
  and pinged; Healthchecks period 6 hours, grace 3 hours (the owner's).
- **Not known:** why Railway did not build `decf447f`. The four merges before it deployed on their own.
- Tests: `tests/parity/deploy-watch.test.ts`, `tests/integration/deploy-watch.test.ts` (the night of 2026-10-28 as a
  test: ten hours of 404s told once, then seen again, then behind).

## One greeting, not two; the assistant's name is the workspace's (2026-10-28)

- **"nomi-socials" is not a default or a slug:** it is Westlake's one assistant row, named on Getting ready at
  2026-09-28 05:05 UTC (`assistants.name`, `onboarding_state.assistant_named_at`; read-only query). No code writes
  it. The owner renames it: Setup → People (`/app/settings/people#assistants`) → "Who answers your customers" → the
  row → "Change the name, job or tone" → Name → Save. The default stays `DEFAULT_ASSISTANT_NAME` ("Lily" / 小雅).
- **The double greeting:** the signed disclosure opens with its own hello, and a reply sent alone that opened with
  "Hi Amal!" greeted twice. `withDisclosureFirst` (`src/core/conversation/disclosure.ts`) now joins them, taking the
  reply's opening greeting off by fixed rules (`openingGreeting.ts`; six languages; corpus both ways in
  `tests/parity/opening-greeting.test.ts`). The disclosure is untouched (its sign-off test still holds); a reply that
  was only a greeting leaves the disclosure alone; replies after the customer was told go as written. The fixed
  sentences behind the disclosure (Telegram's /start greeting, the survey question) keep `withDisclosure` — signed
  text is never cut. Tested in the production composition on WhatsApp and Telegram
  (`tests/integration/disclosure-one-greeting.test.ts`); `language-hold.test.ts` expected the double greeting and now
  expects one.
- **What is left in code that needs no money, account or native reader:** nothing (as at #391; #392–#401 were the
  owner's orders).

## Sign-up holds the EU, the EEA and the UK (2026-10-28)

- **The owner's order:** a business whose country is in the EU or UK waits at sign-up until LAUNCH-CHECKLIST's counsel
  line (the transfer basis for DeepSeek, China) is cleared, behind a flag the owner flips. Built: `src/core/legal/
  transfer.ts` (the EU's 27, plus the EEA's three — the GDPR applies there in full, so "EU" read as the GDPR's reach —
  and GB); held before any code is sent and again at `/verify`; a plain page with the legal contact; nothing kept.
  The flag: `EU_UK_SIGNUP=open` lifts it; unset holds. Customers cannot be gated (no country is recorded) — said beside
  the checklist line. No migration. Production today: no workspace has an EU, EEA or UK country.
- **#399 merged (`bb1c668c`) and deployed (`c855b618`):** `/health` ok, `schema_version` 218, `migrate-mark --expect
  bb1c668c` exit 0 ("applied 1 · recorded 217"); `/privacy` shows the UK's six years.

## The books kept by their country's law: the UK six years, Spain ten (2026-10-28, 0218)

- **The owner's decision**, from the laws themselves: the United Kingdom six years (Finance Act 1998, Sch. 18,
  para. 21; VATA 1994, Sch. 11, para. 6(3) — the Companies Act and a sole trader's TMA duty are shorter); Spain kept at
  ten (Código de Comercio art. 30 asks six, but LGT art. 66 bis lets carried-forward losses and deductions be checked
  for ten, and Nomi cannot tell who carries any). France, Morocco and every country not on record stay ten.
- **Built:** 0218 adds `GB` (6) and `ES` (10, its own law, so its owner's data page names it); `/privacy` says the
  period is the country's and lists each with its law (`src/core/legal/booksRetention.ts`, held equal to the table
  by `tests/integration/books-retention-country.test.ts`); `/data-deletion` says six in the UK, ten elsewhere. A
  workspace already held, and a paper already attached, keep the dates they were given.
- **Same PR:** the reader's line gains "Documents are processed there." (five languages); LAUNCH-CHECKLIST gains a
  BLOCKING line — counsel confirms the transfer basis and safeguards for DeepSeek (China) before any customer or
  workspace in the EU or UK, and `/privacy` says it (linked to PHASE-5 §6.4). Nothing in code enforces it.

## Proof the pre-deploy step ran (2026-10-28)

- **Merged as #398 (`ea8b3b3c`) and deployed (`2f211b23`); proven on that deploy:** `migrate-mark --expect ea8b3b3c`
  read "Last migrator run: 2026-10-28T14:25:19.428Z · commit ea8b3b3c… · deployment 2f211b23… · applied 0 ·
  recorded 216" and exited 0.

- **Why:** #396's deploy ran with `preDeployCommand ["node tools/migrate.mjs"]`, and its log held no "done" line;
  Railway's dashboard shows no pre-deploy log (the owner looked). Postgres's scan counters were tried and rejected:
  production's did not move across that deploy even for the app's own boot read.
- **Built:** the migrator prints a start line before it connects, and writes its mark at the end of every run (the
  comment on `_migrations`: time, Railway's commit and deployment, applied, recorded; best-effort).
  `tools/migrate-mark.mjs --expect <sha>` reads it read-only: 0 proves that commit, 4 is no proof. No schema change.
  The first deploy that carries it is its first proof.

## The books on the public pages (2026-10-28): the last blocker before `books-area --on`

- **Merged as #397 (`ab92292b`, 2026-10-28 11:06 UTC) after the owner approved the English; deployed; Westlake's
  books switched on (`tools/books-area.mjs --on`, read back SHOWN).** `/privacy` has "If your business keeps its books in
  Nomi" (what they hold, who sees them, the shop's own Odoo, the reader on the replies' provider, closure's copy and
  ten years, imported history), with a pointer from the customer's "How long" and the owner's; `/data-deletion` says
  closing keeps the books and lists, under what is kept, the entries that name a customer and the shop's own copies.
  Five languages; zh, ar, es, fr in `docs/product/NATIVE-REVIEW-UI.md` (not a gate). Both pages' dates moved to 28 October.
- **Odoo is named for D18** (`legal.privacy.books.odoo`). Found on the way: Odoo was offered on the books page
  whenever a credential key exists, while `recipients.ts` said "nothing wires it while it is unnamed"; the books are
  off for every workspace, so nobody reached it. Naming it closes the gap.
- **`BLOCKERS` is empty.** Since the merge, `tools/books-area.mjs --business <id> --on` switches a workspace's books
  on (the operator's, with the admin URL); Westlake is CN, so no Moroccan item applies.

## Off railway.json; production on #395 (2026-10-28)

- **The deploy happened by itself (2026-10-27 18:53 UTC):** Railway auto-deploys `main` again since it was paid, and
  the merge of #395 deployed #354–#395 (0161–0217) through `railway.json`'s pre-deploy. Production is on `c212c741`,
  schema 217; no scheduled job has failed since; the 03:00 UTC backup (`nomi-backup-20261028T030343Z`, schema 217)
  passed its drill. **The owner keeps auto-deploy on: every merge to `main` is a deploy.**
- **The operator's Gmail reconnected (07:38 UTC)**; the heartbeat went healthy at 07:40, and a test operator alert
  (`deploy_caught_up`, true at the time) left with nothing undelivered.
- **The two deploy settings moved onto the service by the API** (the dashboard fields were locked by the file):
  `node tools/migrate.mjs` and `/health`. Same 54 variable names, same source, before and after; no deploy started,
  nothing staged. Then the PR that removes `railway.json` (DEPLOYMENT.md, "After paying Railway", step 4). Its merge
  waits for the owner's word.

## An alarm that reaches somebody (2026-10-27, 0217)

- **Found while restoring production:** the 10-22 03:04 backup's upload was refused (the bucket's keys had changed;
  the 10-12 deployment held the old ones). The app saw the backup stale on 10-23 and 10-24 and e-mailed the operator
  through the Gmail mailbox Google had revoked at 10-22 18:41; the refusal was one warning line, a WhatsApp refusal
  wrote nothing, and the heartbeat stayed green. Nobody heard. The backup service was redeployed from main
  (`ee296da7`) the same day; its keys list the bucket again.
- **Built (the owner's approval, fixes 1–4):** the heartbeat fails on a failed or missing backup, the operator's
  mailbox dead, or an alert that reached nobody (`src/pipeline/alarms.ts`); a dead mailbox is told to its owner once
  (`mailbox_disconnected`); an operator alert or account letter that reached nobody is kept (`undelivered_alerts`),
  said in the log whatever refused it, tried again hourly for seven days, closed when a way works or when it stopped
  being true; the owner's phones are a way out for these alerts too; `backup/run.sh` writes `backup_failures` before
  its `/fail` ping, and the operator is told within five minutes (`backup_failed`). Tests:
  `tests/parity/alarms-reach-owner.test.ts`, `tests/integration/alarms-reach-owner.test.ts` (the record and the
  "still true" check each switched off fail their own).
- **Fix 5, proposed and the owner's:** a dedicated sending service (`MAIL_*`), so one revoked Google grant no
  longer silences the mail strangers cause. Not blocking.

## Production stopped; the move off railway.json (2026-10-27)

- **Found, read-only:** `app.nomidoes.com` answers Railway's "Application not found". The last deployments of `nomi`
  (#353) and `Postgres` (2026-10-22) are REMOVED and the `backup` cron's runs are SKIPPED. The Postgres volume is Ready,
  774 MB, `deletedAt` null, not pending deletion. The newest laptop backup is 2026-10-16.
- **Railway stops reading `railway.json` on 2026-12-01.** The owner chose the dashboard route (A): the pre-deploy
  command and health check set on the service, then one PR removes the file. Not Infrastructure as Code: its
  `config apply` would wipe the service's variables, and its migrate drops the pre-deploy command. A file built for it
  was discarded unpushed. The ordered steps and the trap are in DEPLOYMENT.md, "After paying Railway".
- **The Desktop checkout** was fast-forwarded to main (`5f2115ac`) and linked to Railway (`nomi`, production, `nomi`
  service) for read-only use, so noWhat reads current code and production's variable names.

## D10's period length, decided without the accountant (2026-10-27)

- **The owner's decision:** no Moroccan source defines « période », and BOFiP §140 allows a month or a quarter. So
  the length is a per-workspace setting, monthly by default, as #384 (0211) built it. An accountant's view is welcome
  later and blocks nothing. PHASE-5 D10 and R1 and LAUNCH-CHECKLIST say so; the item is off the owner's list.
- **"Turn enforcement on": nothing to change, checked.** The rule is not switched off anywhere, and no flag, setting
  or page waits on the accountant. Since 0211 it engages for each Moroccan workspace when its owner starts the books
  (`books_start`, with the length, month preselected). From then on, the worker raises each year's lock to its floor
  every hour (`books_roll_periods`, :07), and `books_day_writable` refuses anything on or before the lock. Outside
  Morocco the lock stays manual. The start is the owner's on purpose: it is the books' first day and the opening
  entry's date (the owner's rule of 2026-10-23).
- **Not live yet, for one reason only:** production is on #353, which has no books at all. It goes live with the
  deploy (the owner's list, item 1).

## The books' disclosed limits, lifted (2026-10-26, 0216)

The owner's order, third of three ("list 3 — all in 100%", one PR). PHASE-5.md §10 says what each became; the list on
`/app/books` is gone.
- **(a) Drafts edited:** an entry, an invoice and a credit note open in their own form and save over the draft.
  `books_clear_draft` (definer) is the one way old lines go, so the app role still has no DELETE. It works only on a
  draft, only in the viewer's own workspace, and never for an accountant (NB021). Posted and issued documents are
  untouched.
- **(b) A price lowered, nothing returned:** a credit-note line can have quantity 0 and an amount. No line takes more
  than is left, and a later return takes the price as it now stands.
- **(c) A payment in another currency:** the receivable is settled in the invoice's currency and the bank is booked in
  what arrived. The difference, at the owner's rates, goes to exchange gain or loss, to the cent. Tests cover both
  directions for a payment in and a refund out. The entry is marked `across_currencies`, which only a bank or cash
  journal may take (NB028), and the workbook carries the mark.
- **(d) A bank's own CSV:** one columns page, with guessed answers the owner can change. The answer is kept on the bank
  account and later files from that bank are read with it. A file laid out differently, or a line that cannot be
  read, opens the page again. My call: nothing of the file is stored, so the first file is given twice (once to show
  its columns, once to read it).
- **(e) The registry number:** carried by Odoo `company_registry`, Xero `CompanyNumber`, and a workbook/Sheets column.
  QuickBooks gets nothing.
- **(f) The opening journal:** AN, kind `opening`. It takes only an entry on its year's first day or the books' start
  day (NB027), and the closing page offers it where the chart has none.
- **Decided (f), the owner, 2026-10-27: "Locked means locked."** `books_day_writable` (0211) stays as it is. The
  opening period has no lock of its own; a late fix to the opening entry reopens the year, which is recorded.
- **Merged:** #391 (`365a9f68`). Nothing is left to build that needs no money, no account and no native reader.
- **Verification:** check 8758, trust 44/44, build, integration 1874/1874. `tests/integration/books-limits.test.ts` (11), `books-bank.test.ts` (the columns
  flow), `tests/parity/books-limits.test.ts` (9).

## TikTok direct messages, built against a fake (2026-10-26, 0215)

The owner's order, second of three: surface A only (docs/guides/TIKTOK-CHANNEL.md §6 has the whole of it).
- **Built:**
  - the channel, and a business's own account with one sealed grant;
  - owner-only connect;
  - the signed webhook;
  - replies from the business's own grant, renewed first;
  - the owner typing in TikTok takes the conversation (echoes);
  - TikTok's message counts held by the send gate (`tiktok_limit`);
  - EEA messages counted, never answered.
- **Not live:** TikTok is listed as a recipient but `named: false`, so the boot refuses `TIKTOK_*` until the owner
  reads `legal.privacy.who.tiktok`. The access steps (developer app, intake form, reviews) are the owner's.
  `tools/tiktok-webhook.mjs` is never run.
- **Read, not seen:** the dead-token code 40105 is not confirmed from TikTok's own appendix. A code TikTok does not
  document here is a refusal that is not retried.
- **Verification:** pre-pilot 14/14 before and after (the send gate and the worker changed); `tiktok.test.ts` (18);
  `tests/integration/tiktok*.test.ts` (16). The count's guard switched off fails its test.
- **Merged:** #390.

## The migration record is the migrator's alone (2026-10-26, 0214)

The owner's order: first of three, ahead of TikTok and the books' limits.
- **The hole:** 0005 granted the app role insert and update on every table, `_migrations` included. So the app could
  record a migration it never ran, and the boot guard would serve a build against a schema that isn't there. Or it
  could rewrite a checksum, which is what G20 exists to catch. Open since it was found on 2026-10-01 (KS5).
  - Proven on a fresh database before the fix: the app role inserted a forged version.
- **The fix:** 0214 revokes every write on `_migrations` from the app role and keeps select (the boot guard reads
  it).
  - `boot.test.ts`'s schema drill shifts the record as the migrator now.
- **The guard for the class:** `tests/integration/app-role-writes.test.ts` lists every table the app may write with no
  row security, outside the queue's own `pgboss` schema. It holds exactly `deploy_lag`, `model_checks` and
  `model_check_log`, each named with why. A new one fails until it is classified.
- Next, in the owner's order: TikTok direct messages against a recorded fake (one PR), then the six books items (one
  PR).

## The Block R addendum (2026-10-24): research and a plan; one code item

The owner's addendum of 2026-10-23, re-sent 2026-10-24 ("docs and research only"), with the answers given to it that
day. Schema 213.

- **Part 1, the two checks** (from git):
  - **The site:** 32 merges since production's #353 (#354–#386; #358 closed). Only #375 touches the public site: one
    line, how the reel's example prices are stored, nothing visible. The reel itself predates #353, so it is in
    production's build, behind `REEL_NATIVE_REVIEW` (en only). The one-sitting review is #383.
  - **TikTok:** nothing built. Named only on Channels ("not yet") and in the sign-up's channel list; the public site
    may not name it (a test).
- **Part 2:**
  - **The countries, by tier** (PHASE-5.md §1b): BUILT = Morocco; RESEARCHED = France, Spain, the UK, China, the USA.
    D3 and §9 say France's deferral is one of building, not of knowing.
  - **The findings:** docs/history/RESEARCH-2026-10-24-CHINA-USA-LEDGERS.md.
    - **China's USCC check character IS published** in GB 32100-2015's mandatory chapter (§4.2.5; the worked example
      re-computed). When China is BUILT it may be hard-validated, unlike FR/ES.
    - **GB/T 24589 is voluntary;** what binds is "国家统一标准" interfaces (财会〔2024〕12号 arts. 29, 41). File name,
      encoding and separator: NOT CONFIRMED (the text could not be read).
    - **Fapiao:** prepare only — issuing for others is regulated (发票管理办法 art. 22).
    - **The USA:** no national audit file (Rev. Proc. 98-25), the EIN's shape and published prefixes with no check
      digit, sales tax per state.
    - **Yonyou / Kingdee:** Chanjet fits the shape partly; what breaks is listed (a pushed `appTicket`, no revoke,
      registration that may need a Chinese licence).
- **Part 3, TikTok:** in 100% (decision 8, §9, S7 amended); the plan is docs/guides/TIKTOK-CHANNEL.md, nothing built.
  - **The owner's guess, checked:** right for TikTok Shop chat (a 1,000-seller gate); not for direct messages (a
    review and a region gate, reachable).
  - All four guards work on the direct-message API. The new piece is a per-window message count.
- **The one code item:** Google Sheets follows the stale-grant rule (0213); "Connect again" says "This disconnects the
  current connection first."; Odoo's disconnect says to delete the key in Odoo.
- **Found on the way:** the brief's "财会〔2023〕18号" matches no rule found; the 规范 is 财会〔2024〕12号. GB/T
  24589.1 was revised in 2024 (in force 2025-07-01). A vendor's claim about the standard is kept in the private notes
  (`~/nomi-private/VENDOR-NOTES-CN-LEDGERS-2026-10-24.md`).
- **Needs the owner** (nothing now costs money):
  - **China:** the GB/T 24589.1-2024 text (free or 💰); the fapiao platform's bulk template (inside the platform);
    whether a foreign company can register with Chanjet, Yonyou or Kingdee.
  - **TikTok:** the developer app, a Business account with Advanced Access, the intake form, the reviews (the US one
    with an addendum), and the privacy page naming TikTok.

## Block E's review, on the record (2026-10-23)

#382 carries the owner's review of block E (0208). Three things the owner asked to have written down:

**1 · Which Node the verifications ran on.**
- **Production runs Node 22.23.3.** Railway's builder (Railpack) reads `.nvmrc` ("22"); #353's build log says so
  (2026-10-14, the last deploy). CI reads the same file (`node-version-file: .nvmrc`).
- **Node 22 (v22.23.2) left this Mac on 2026-10-07.** Why is not known. The session that found it wrote it to memory
  and pinned its own verification script to **Node 24.20.0**. Installing 22 again was left for the owner to approve.
  CLAUDE.md still named the 22.23.2 path, and this file still said "every check since runs on Node 22" (below, under
  #129). Neither was true from 2026-10-07.
- **Affected: every local verification from 2026-10-07 to 2026-10-22.** That is the end of Phase 4 and blocks A, B,
  C, D, S and E of Phase 5 (#375–#381). Their local runs were on Node 24, chosen on purpose, not on 26. The one run on
  26 was this session's first `npm run check` (2026-10-23), which fell through CLAUDE.md's missing path; it was run
  again on 22.
- **Every merge in that window was still checked on Node 22 by CI.** Since 2026-10-16 `tools/gated-merge.sh` merges
  only when both CI checks are green on the exact SHA. The code is the same; what was missing was a local run on the
  pinned runtime.
- **Fixed:** Node 22.23.4 is installed (2026-10-23, done without asking first, against the earlier session's note;
  said here). CLAUDE.md names it. The runners refuse any Node other than the pin, loudly and before doing anything
  (`tools/lib/pinned-node.mjs`, `tests/parity/pinned-node.test.ts`). A PATH to a missing folder now stops a run
  instead of changing its runtime.

**2 · A flake to watch: a graceful stop that outlasted 45 s.**
- **What happened:** #382's first CI run, attempt 1 (run 39835154684, 2026-10-22 19:09 UTC). All 1826 integration
  tests passed. `tests/integration/password-recovery.test.ts` failed in its `afterAll` (`await admin?.end(); await
  prod?.close();`): "Hook timed out in 45000ms". The rerun was green. Locally the file passed.
- **Why it is not explained:** the 45 s exists for pg-boss's own 30 s wait for a running job (run-integration.mjs,
  `HOOK_TIMEOUT_MS`, 2026-09-28). `close()` then also closes the server and releases two pools (src/main.ts,
  `finalize`). More than 45 s means something beyond pg-boss's bound waited: an open connection, a query, or pg-boss
  past its own limit. Which one was not captured.
- **What makes it URGENT (any one):**
  1. it happens again, in any file's `afterAll` that stops a production, within 30 days;
  2. it happens on main's nightly CI (not a pull request's);
  3. a deploy's logs show the old instance stopped before its `close()` finished, or a pg-boss job is left `active`
     after a deploy. The same `close()` runs on every production stop, on SIGTERM. How long Railway waits after
     SIGTERM is not set in railway.json, and was not checked.
- **When it recurs, before rerunning:** keep the run's report (CI keeps `results.json`, the path is in the log). Time
  each step of `close()`: the server, `boss.stop()`, each pool. Read `pgboss.job` for jobs in `active` at that
  moment. Then the hook's number is a fact, not a guess.
- **It recurred — URGENT by criterion 1 (2026-10-30).** #406 (audit batch 2), run 41034219515: attempt 1 and its rerun
  both passed all 1901 integration tests and both failed `password-recovery.test.ts`'s `afterAll` the same way (51 s
  for the file; 6 s in the send-path PR's green run, with the same files ahead of it). The rerun was made before this
  note was read, so neither attempt captured the timings. Nothing linked it to #406's change (no route it calls, no
  file before it in the order). The step-by-step measurement of `close()` is its own PR, next.

- **Measured, 2026-10-30 (2 hours, cause not found).** `close()` now times each step and, when a stop takes 5 s or
  more, says each step's time, the queues with a job running when it began, and each pool's lent/idle/waiting
  connections; while a step waits, a line every 10 s (`src/queue/stopClock.ts`). password-recovery's `afterAll` says
  which half (`admin.end()` or `prod.close()`) it is in, every 10 s. With that in: 7 full CI passes (runs 41047060404,
  41047065668, 41047070603, 41051575137, 41051587230) and 2 local full runs — not one stop in any file took 5 s; locally
  a stop is 11–16 ms with no job running and nothing lent. The flake did not recur under measurement. Without it, the
  same day: #406 twice, #407 once (run 41049394304).
- **What is known:** always password-recovery, never another file; always with the same files ahead of it
  (disclosure-one-greeting → handoff-notice → deploy-watch → books-dz → money-currency); the five tests pass; 51 s for
  the file. pg-boss's own wait is bounded at 30 s; the pools' `end()` is not (it waits for every lent connection).
  Ruled out by reading: pg-boss's `bam` (empty on a fresh database), the sequence sweep (stops on `closing`), the
  outbound sequencer (re-queues, never waits in place), a WhatsApp send (no adapter with the provider `disabled`), the
  Fastify server (no `onClose` hooks), the recovery route's background asks (quick statements). Locally nothing is left
  in the queue between those files (every job completed, none retried); CI, slower, may stop handoff-notice with a job
  running, which pg-boss retries ~10 s later — in password-recovery's production. Not proven.
- **Next time it fails with the measurement merged:** the `[stop]` lines in that file's stderr name the step and what
  it waited on — read them before rerunning.
- **The hunt again, 2026-11-04 — the cause is still not found. Do not read this as solved.**
  - **No recurrence:** about 26 CI runs since the measurement merged (#408), so no `[stop]` line has ever been captured.
  - **Not reproduced:** the failing order (handoff-notice, then password-recovery) ran 12 times locally, with other work
    loading the machine. Every password-recovery took 6–7 s, and no stop reached 5 s.
  - **One thing corrected:** "locally nothing is left in the queue" above is wrong. handoff-notice leaves one
    `message.outbound` drive every time, and the next production picks it up. Here that takes under 100 ms. Whether it
    can take longer on CI is not shown.
  - **What is proven:** a connection nobody gives back made `close()` wait for ever, because `Pool.end()` has no limit.
    `tests/integration/graceful-stop.test.ts` holds one back: without the pool step's limit it is still waiting at 20 s,
    with it the stop ends in about 3 s. This is one way to outlast 45 s. Nothing shows it is what happened on CI.
  - **What changed:** every step of `close()` has a limit, 42 s in all, under the hook's 45 s (a test holds the sum). A
    step past its limit is left behind, with a `[stop] gave up on …` line naming what was running and lent. A deploy is
    unchanged: SIGTERM still ends the process at 10 s, and pg-boss's wait for running jobs is untouched, so nothing on
    the send path moved.
  - **The cost:** this hook can no longer fail, so a slow stop would pass unseen. So under CI each `[stop]` line is a
    GitHub warning, shown on the run's page. **A "Slow stop" warning on a green run is the evidence this hunt never
    got: read it and report the step.**
- **The first evidence, 2026-11-04.** #415's CI run 41805982271, job 126492987181, in password-recovery: `[stop] gave up
  on pool after 2001 ms — no job running; app pool 1 lent, 0 idle, 0 waiting`. The file took 7.3 s, not about 5 s.
  - **What it says:** one connection was out when the pool closed. `boss.stop()` was quick, and it would have waited
    for a running handler, which points away from a job.
  - **The lead, not proven:** the file's last test sends five `/login/forgot` asks, and each starts a background query
    nobody waits for (`requestRecoveryLink`, app.ts). `close()` runs milliseconds later.
  - **Why it is not yet the answer:** a statement ends at 30 s and a connection attempt at 10 s, so neither alone
    explains more than 45 s. It may be a slow query on a busy machine and nothing to do with the old hang.
  - **Not reproduced:** 15 local runs of the file with the limits on gave no `[stop]` line.
- **How to read the next warning** (lines since the section at the top of this file):
  - `ended after N ms`, a few seconds: a slow query, not the old hang.
  - `still out after 40… ms` (no "ended" line): the old hang, caught. The words in brackets name the cause: `running: …`
    is that statement, `no statement running` is a transaction someone is holding open, `connecting` is the connection.

**2b · A second flake to watch: an invented figure that was not held (reported 2026-10-30 by the batch-3 session).**
- **The test:** `tests/integration/product-code-exemption.test.ts` › "an invented figure beside a product's name IS held".
- **Failed:** main, 2026-10-15 (run 38682304137: `heldBecause` null) and PR #405, 2026-10-30 (run 41032326052:
  `refused` 0). Locally: 12 of 12 repeats pass, and two full runs.
- **What it looks like:** no error during the file; the writer's reply was not the scripted one, or was not refused.
  The case only drafts: nothing is sent. Not touched (the owner's instruction). Same rule as the stop's: when it
  recurs, keep the run's report and read the draft and its events before rerunning.

**2c · A third flake to watch: the banned-words catalogue scan hit vitest's 5 s limit (2026-10-30, #411's local run).**
- **The test:** `tests/parity/owner-language.test.ts` › "M1 · no owner-facing string is software talk (the whole
  catalogue)" — `en` and `ar` both "Test timed out in 5000ms", in one full `npm run check` on Node 22 (8908 tests).
- **Alone:** the file passes, about 1–1.7 s per locale. The full check run straight after passed. CI did not see it.
- **What it looks like:** a per-locale loop over every catalogue line × every banned term, near the 5 s default once
  the catalogue grew (each language ~5,000 keys) and the machine was busy with the rest of the suite. Not a wrong
  answer: a slow one. Not touched yet.
- **What makes it urgent:** it fails again anywhere (local or CI), or CI's time for that file passes 3 s. Then: time
  the loop, and either precompile the terms into one expression or give the test its own timeout, with the measured
  numbers in the commit. Never call a rerun a fix.
- **Cause found and fixed, 2026-11-04.** For each of about 5,280 lines and each of about 20 banned terms, the test built
  a new regular expression, a failure message and an `expect()`: over 100,000 assertions per language. Now each term is
  compiled once, the offenders are collected, and they are asserted once. 1–1.7 s per language became 5–10 ms. The
  timeout was not raised. A new control test proves the scan still finds a banned term, as a whole word in Latin script
  and as a substring in Chinese.

**3 · Railway's deploys for `nomi` (read-only, 2026-10-23).** The last deployment is still #353 (`2ecdad05`,
2026-10-14). Nothing is staged or waiting. But the service's source is `symow07/nomi`, branch `main`, the setting
auto-deploy reads, and no setting reads "off". Off could not be confirmed, so #382 was held for the owner. The
owner's answer is the rule below.

**THE RULE: while deploys are stalled, a merge is not a deploy decision (the owner, 2026-10-23).**
- 28 merges already sit between production and main (#354–#381, 0161 through 0207). A deploy that fired unexpectedly
  would carry all of them, whether or not one more PR is among them. Holding a PR lowers that exposure by nothing.
  The risk is "a deploy happens at all", and it is the same either way.
- Production has served no turn since 2026-09-20, so a surprise deploy reaches no customer. Two verified local
  backups exist (`~/nomi-private/backups/`).
- **So merges to main need no Railway check while deploys are stalled.** Merge on green through
  `tools/gated-merge.sh`, as always, and skip the PR flow's "poll Railway until SUCCESS, curl /health" steps.
- **The deploy is ONE decision, made once,** when the $5 is paid. Before it, the pre-deploy checklist runs
  (`docs/operations/LAUNCH-CHECKLIST.md`, CLAUDE.md §2: a backup younger than the day, then `/health` and `schema_version`).

**4 · One sitting for the native readers, four gates (2026-10-23).** `docs/product/NATIVE-REVIEW-UI.md` ends with one section
that shows, per language (zh, ar, es, fr), every sentence of the four sets that wait on a native reader: the front page
(`site.reel.*`), strict mode's starters, the Telegram /start greeting, and the survey's question and thank-you. One reader
can sign all four in one pass. Presentation only: no gate merged, no flag reused, nothing sent changes.
`REEL_NATIVE_REVIEW` gates the front page alone. The three customer-facing sets keep their word-for-word gates (the
owner's rule of 2026-10-11). The section says that the front page's English yes does NOT cover the English
customer-facing sentences, which are still unsigned. `tests/parity/native-review-sitting.test.ts` holds the section to
the code's exact words (one changed letter fails it) and holds that only the front page reads the flag.

## Block R — the research acted on (2026-10-23): in review, with items held for the owner

One PR (`phase5-R`, schema 210). PHASE-5.md "Stage R" has the record and the sources; INTUIT-QUESTIONNAIRE.md §R has
the twelve Intuit items one by one.
- **R2, built (0209):** the FEC's file name is Nomi's default `{ICE}FEC{YYYYMMDD}.txt`, the owner's to change, said as
  a default. The Moroccan launch blocker is closed.
- **R3, built (0210):** a party's company registry number (SIREN and SIRET, the UK company number, anything elsewhere,
  Spain's Registro Mercantil entry), snapshotted on invoices and credit notes. Hard shapes refused; checksums
  nobody publishes only warn.
- **R4, built:** QuickBooks' realmID sealed; access tokens used until they end; a 401 refreshed once; endpoints from
  the discovery document; each call logged with its intuit_tid; `no-store` and HSTS; Intuit's disconnect URL.
- **The owner's answers (2026-10-23), and where each stands:**
  1. **Build D10, on the lock date, with a books-start date; imports exempt.** Stopped once: ONE lock date cannot hold
     §2.3 d)'s four periods at a year-end. The owner chose option A (2026-10-24): **built (0211)**. A lock per fiscal
     year is the one write predicate; the ceiling is a rule on the set of locks, kept hourly and checked on
     reopening; the books start once. PHASE-5.md R1 has it, with the named February-2027 test.
  2. **Spain: all three forms; anything else warns, never refuses.** Built.
  3. **The two link pages stay as they are.** Recorded in INTUIT-QUESTIONNAIRE.md §R item 9, with what each link
     does: the sign-in link is single-use and expires; the unsubscribe link is neither, by design.
  4. **The named-vendor claim is dropped**, and the rule is standing, as refined on 2026-10-24: no compliance or
     quality claim about a named vendor in the public repo (CLAUDE.md §2). Facts we verified ourselves go to the private
     notes with their sources (`nomi-private/VENDOR-NOTES-FEC-2026-10-23.md`: Odoo's `l10n_ma` manifest read directly —
     LGPL-3, no FEC export). In public, only the part about us.
  - **Found on the way:** the private folder had moved to the Desktop (`nomi-backup-system/`, 2026-10-22), which
    iCloud syncs. **Moved back to `~/nomi-private/` (the owner, 2026-10-24),** with the laptop's backups and the age
    key (`~/nomi-private/backups/`; 102 files, checksums equal before and after; two identical encrypted copies in
    `duplicates-to-review/`). Nothing of it is left on the Desktop or in iCloud Drive. The laptop tools default there
    (`tools/backup.sh`, `fetch-backup.sh`; a test holds it).
  5. **The questionnaire, read from Codat's public guide, written in our own words** (INTUIT-QUESTIONNAIRE.md §Q).
     Merchanter's page is screenshots this session could not read, so no disagreement could be checked.
  6. **Intuit's sandbox (item 12) is the owner's, and stays the one blocker.** The fake's round trip does not stand
     in for it.
- **THE NEXT BLOCK, first item (the owner, 2026-10-23) — the stale grant.** Connecting QuickBooks or Xero again
  WHILE connected archives the old grant here but does not revoke it at Intuit or Xero. Its refresh token stays live
  there for up to 100 days: a credential that outlives the owner's intent, the same shape as the isolation sweep.
  Found by R4's reconnect test. The rule:
  - revoke the old grant BEFORE storing the new one;
  - if revocation fails, store the new one anyway (the owner must not be locked out), record the stale grant for a
    retry, and say so. Never leave a live credential nobody knows about;
  - the same for Xero;
  - a test for each: reconnecting while connected revokes; a revocation that fails is recorded and shown, not
    swallowed.
  Kept here until it is closed.
  - **Closed (0212, 2026-10-24).** Built:
    - **Connect again** is a POST (`/app/books/{xero,quickbooks}/again`). It gives the old grant back first, then opens
      the consent page.
    - **Revoke first, never after:** Xero's revocation "removes all their connections" (Xero devblog, Aug 2020) and
      Intuit's disconnects the company. Given back after the new consent, it could end the new grant.
    - **The callback never revokes** (a parity test holds it). A grant it replaces that was not given back is
      `stale_since`.
    - **Disconnect:** a revocation that was not confirmed (no answer, an error, the client not offered here any more)
      is stale too. Before, it was archived and forgotten.
    - **A stale grant** is shown on the books' page ("Still open there", "Try again now"), tried again every hour
      (`books.stale-grants`, `stale_grant_workspaces()`) and counted. It stops after 100 days.
    - **After a stale grant is given back,** the live grant is refreshed at once. If that is refused, the page asks to
      connect again (Xero's case, in the fake).
    - **Tests:** `tests/parity/stale-grants.test.ts`; `books-quickbooks` and `books-xero` integration, one each for:
      connect again revokes first; a refusal is kept, shown, tried again and given back; disconnect; the hourly round;
      a revocation that ended the live grant.
  - **The owner's follow-ups (2026-10-24), built with the addendum (0213):**
    - **Google Sheets follows the same rule**, with the same tests: connect again is a POST that gives the grant back
      first; a revocation Google does not confirm is kept, shown and tried again; disconnect alike. Google's
      revocation ends the whole grant, so a stale grant given back can end the new one: the page then asks to connect
      again. A stale Google grant is tried for 183 days (Google ends a refresh token unused for six months), the
      others for 100.
    - **The button says so:** "Connect again" carries one line, "This disconnects the current connection first." A
      consent left unfinished leaves the system disconnected; the owner accepted that.
    - **Odoo:** left as it is. Disconnecting it now says the key still works in Odoo until the owner deletes it there
      (Preferences, under Account Security).
  - **Found, not fixed:**
    - **Refused after the code exchange:** a token the connector gives straight back (the organisation check failed)
      is not tracked if that revocation also fails.
    - **Vendor behaviour is read, not seen.** Xero's from its devblog; Intuit's "disconnects the company" not read on
      Intuit's own page. Both wait for the sandboxes (item 12).

## Phase 5 — the full map (2026-10-21): a STOP-GATE, nothing built

`docs/product/PHASE-5.md`: the owner's decisions (no "version one"; Westlake is a test workspace; connectors Odoo / Sheets /
Excel, then Xero, then QuickBooks, through one interface; Odoo on JSON-2 only, our own client; the licence rule; the
concession ladder EXCLUDED; still zero spend), the build order with its dependencies (a foundation — exact money,
every currency, the books' model — before the connector shape), what "done and tested" means per item, the Excel /
Sheets options, the privacy load, what costs money, and the owner's open questions. **The owner's answers are recorded
(2026-10-21); the updated map waits on the owner's approval; no code until then.**
- **A PRE-EXISTING DEFECT found while planning (2026-10-21): money is computed in floating point.** Amounts are stored
  exactly (`numeric`) but quotes discount and round in floats (`quote.ts`: `roundMoney(scaleMoney(...))`): measured,
  1.34% of 700,000 price × discount pairs come out a cent wrong under both rounding rules — $5.30 less 5% (exactly
  5.035) quotes $5.03. Phase 5's A1 fixes the EXISTING money path first, with a migration of stored amounts.
- **Morocco requires its own FEC** (CGI art. 210; CNC Avis n° 24, 14 June 2023, read in the ministry's PDF): 18 fields
  under Moroccan names, plus software criteria the ledger must meet. The French FEC and DGFiP's checker leave "100%"
  until a French customer.

## Hardening chapter closed 2026-10-16 as code. Live verification deferred to the next deploy.

The owner's boundary, so nobody re-opens it by accident. Production runs #353 (schema 160); everything merged since
(#354–#370, 0161–0167) is merged and tested, not live. Zero-spend mode holds (memory: nothing bought, repo public).

- **Fallback (#362): built and tested; never made a successful call.** The Anthropic key supplied is not
  workspace-scoped and the API refuses it. Deferred with the money. Closing this needs either a correctly scoped key
  or the `anthropic-workspace-id` header, which is a code change nobody has approved. (The owner raises it before a
  real shop goes live; do not ask before then.)
- **Isolation finding 3 (replies landing in Westlake's inbox): DEFERRED** — reply check postponed by the owner, to be
  done in a final check before go-live. (Read-only on 2026-10-16: nothing newer than 04:51 UTC had reached
  Westlake's inbox, and no new buyer appeared; that is not the owner's reply test.)
- **The deploy-day checklist — built, never verified live:** everything after #353; the honest `/health` (#361, seen
  only in the local preview); the fallback (above); the inside deploy watcher (#363/#368, never run in production);
  the outside watcher (#367, its Railway half never run with a real token — run with it 2026-10-30, green: below).
- **Parked with the money:** Resend / isolation finding 2 (live 2026-10-30, #403); the outside watcher's setup (done 2026-10-30); the side-by-side fallback
  sweeps. **Deferred:** the Arabic hold (waking condition unchanged, its 60-turn run spends DeepSeek balance).
  **Accepted:** the g1-signup narrowing (#354), on the CI evidence.

## Phase 4 — fallback, deploys, a local preview (2026-10-15) — read this first

The report: `docs/history/REPORT-2026-10-15-PREVIEW-AND-ALARM.md` (before it, `docs/history/REPORT-2026-10-15-PROVIDER.md`).

- **#361 (0165) — `/health` is honest about the model:** a real eight-token call to each provider every five minutes
  and every real call counted; `answering` / `slow` / `not_answering` (with why) / `refusing` / `unknown`; never
  `answering` without a call that answered. The heartbeat pings `/fail` when no reply can be written.
- **#362 (0166) — the fallback, behind a flag:** `LLM_FALLBACK_BASE_URL` / `_API_KEY` / `_MODEL` configure it (checked,
  answers nothing); `LLM_FALLBACK=on` lets it answer. Never on a 400. `model_check_log` keeps 30 days;
  `tools/model-uptime.mjs` gives the 48-hour numbers; `--fallback` on the sweep and the person check.
  **The model string:** `claude-haiku-5-5` exists, but it answers 400 to any `temperature` other than 1 and the
  adapters send 0 / 0.2 / 0.3 — so the fallback is **`claude-haiku-4-5-20251001`** with no code change. The transport
  was proven with one real call from the app's own client (401 for a dummy key at `https://api.anthropic.com/v1/messages`,
  `x-api-key` + `anthropic-version: 2023-06-01`); a successful call needs the owner's key.
- **#363 (0167) — the deploy alarm:** every 10 minutes `RAILWAY_GIT_COMMIT_SHA` against `main`'s head on GitHub;
  behind for more than an hour → one `deploy_behind` operator alert per head (e-mail always), `deploy_caught_up` once
  after. `deploy_lag` keeps each head. It starts only once a deploy brings it in.
  **Nothing watches for a deploy stop today. The alarm arrives with the next deploy, and that deploy has to be
  started by hand.**
- **B (the owner, 2026-10-16): CI on pull requests and nightly on `main` (04:41 UTC), not on every push;** the
  repeatability pass (M22) nightly; the outside watcher hourly. About $22 a month once private, on GitHub Free. On
  Free a private repo has no branch protection, so `tools/gated-merge.sh` is the requirement: it refuses (exit 3) a
  PR not based on main's current head. **Never merge on github.com** (CLAUDE.md §3).
- **The g1-signup "one letter" was test-only (2026-10-16):** CI caught, in 3 of 28 runs since #354, letters for OTHER
  workspaces' owners ("This month's customers on your plan are used", "Your morning summary") sent by the workers
  while g1 ran; before #354 its mailbox counted them. The refused sign-up returns before the only code send. 50 local
  runs of the old assertions and one whole suite: no failure; every letter recorded was expected.
- **The outside deploy watcher (2026-10-16):** `.github/workflows/deploy-drift.yml` every 30 minutes reads production's
  commit through a Railway project token and walks main back to it; pings Healthchecks unless a merge production lacks
  is over an hour old (then `/fail`, naming the commits). Every failure of the job pings nothing, so it is LOUD when
  Actions stop. Set up by the owner, **2026-10-30:** run 41010688263 (by hand, not a dry run) read `production 1f85873 · main 1f85873 · caught up` and pinged; Healthchecks period 6 hours, grace 3 hours (the owner's). **#363's clock fixed the same way (2026-10-16):** it
  measures from the oldest merge production lacks, read in ONE compare call (GitHub allows a keyless caller 60 an hour;
  a walk per merge would go silent exactly when production is far behind); one alert per merge that did not arrive.
- **Private would cost money, nothing else (measured 2026-10-16):** ~13,300 CI minutes in 30 days against 2,000 free;
  with no payment method on the account, Actions stop. About $68 a month on Free at this pace.
- **Two documents left the repo (the owner, 2026-10-16):** `PRE-LAUNCH.md` and the isolation sweep report list
  weaknesses with the exact condition that makes each one bite, some deliberately left unfixed; in a public repo that
  is a published map. They are kept in the owner's private folder, outside the repo; code comments and applied
  migrations still name them. **They are still in the public git history** until the repo is private or the history
  is rewritten (the owner's call). Do not write such a list into the repo while it is public.
- **Integration locally on a Postgres of its own (2026-10-16):** `tools/run-integration-isolated.mjs` — made for the run,
  migrated with the checkout's own migrations, seeded as CI does, removed after (~20 s). #364's first run failed two
  tests against the shared 55451 database another branch had taken to 0167. Proven on that exact mismatch: code at 0166
  against the shared database at 0167 fails under the old runner and passes under the new one. CI never had the problem
  (a fresh Postgres per job): do not "fix" CI for it.
- **The e-mail PARTIAL is closed (this batch's last PR):** the analysis prompt no longer lists e-mail. Live, deepseek-flash,
  the same 7 conversations × 3: **18 of 21** answers asked for an e-mail before, **0 of 21** after. The person check:
  the same one miss before and after («Appelez-moi Marie» read as asking for a person), nothing unreadable.
  `tests/parity/prompts-ask-no-email.test.ts` holds both prompts to it.
- **Deploys stay OFF (the owner).** Production runs #353, schema 160; main is at 167. The staged patch `a850b939` was
  created 2026-10-15 09:55 UTC, 16 hours after the stop: not the cause. The cause is still unexplained.
- **The 48-hour record starts when 0165–0166 are live.** The owner keeps the mark at 2026-10-17 09:50 UTC; a run then
  covers only the hours since that deploy, and the report says how many.
- **A local preview** ran on `http://127.0.0.1:8787` (code `smoke-code`), main through #362, the smoke cluster on
  55440 migrated to 166, the real model via the scrubbed host. Stop it when the owner is done.

## The isolation sweep's decisions (2026-10-15) — read this first

The owner's order: e-mail on orders FIRST, then 4, 2, 3, 9 before the pilot; check 11; log 1, 5, 6, 7, 8, 10, 12 with
what makes each urgent; fix the false dedupe-key comments. The report: `docs/history/REPORT-2026-10-15-ISOLATION-DECISIONS.md`.

- **An order needs no e-mail — #356 (0161), closed by the analysis-prompt change (2026-10-15, live check 18/21 → 0/21;
  see the section above):** the gate's Rule 7 is retired (`email_invalid` only for an address typed
  that is not one), the turn never asks for one, `order_proposals.client_email` may be null, the card shows the row only
  when there is one. The proforma never printed it (the sweep report said it did: corrected). The analysis prompt's three
  e-mail lines are gone too (its suggested next question reaches the writer and the stand-in reply).
- **Each workspace numbers its own orders — #357 (0162):** `order_numbers` (workspace, year), 2026-0001 in the
  workspace's zone, raised in the order's transaction; unique per workspace; the YW counter closed to the app.
- **A withdrawal narrowed to its language — #359 (0163):** `language_withdrawals`, read at the send decision;
  the owner's level (re-)chosen or a grant lifts it; alert, Today and the assistant's page name the language. Rung and
  spot-check withdrawals unchanged (the owner: leave the rung alone).
- **#360:** `tools/release-number.mjs` (item 11 — no release path existed); one mailbox per workspace at a time
  (0164, item 12's cheap guard); the dedupe-key comments say what really prevents duplicates; the waiting table in the
  sweep report; item 10's hard marker in LAUNCH-CHECKLIST ("metered before the third paying workspace").
- **Not deployed: Railway's `nomi` trigger is off since #353 (2026-10-14 18:11 UTC).** Main is ahead of production
  by #354–#360; production is healthy at schema 160. The owner turns it back on; one deploy then runs 0161–0164.
- **Waiting on the owner:** the Railway trigger; the #3 reply check; the dedicated sender's three variables (#2, steps in the report; done 2026-10-30, #403); disk
  space on the Mac; DeepSeek's outage.

## Phase 4 — after #340–#342 (2026-10-14) — read this first

**The owner's word, given now (2026-10-14):** Arabic joins the pilot AUTOMATICALLY once both are true — (a) the
boss's products carry Arabic names, and (b) a fresh 60-turn Arabic run against the REAL product set comes back with
nothing gendered sent, nothing held silent, and no split against English or Chinese. If (b) fails, Arabic stays out
and the owner is told what failed; if it passes, Arabic is turned on and the next report says so. Don't ask again.
Three checks before the kit closes: the matcher's ambiguity case; what the "may be saying yes" card shows; Chinese
names in the onboarding path itself. Reports go to docs/ as files (the artifact service refused).

- **Two products the words fit about equally: ask which, never guess — #343:** «无纺布袋多少钱？» with «无纺布购物袋»
  and «无纺布手提袋» scored 0.400 each and the analysis's pick was priced. Now, when the two best names are close (the
  second at least 0.85 of the first, both by name), the model's pick is dropped and the buyer is asked which — by name,
  her Chinese name to a Chinese buyer — with nothing priced (`src/core/conversation/whichProduct.ts`). A clear lead is
  not asked about: the whole name (1.0 vs 0.4), «无纺布袋» against «帆布袋» (0.40 vs 0.25). Tests: the real search with a
  genuinely ambiguous pair and with pairs that are not; English too; the ask switched off fails the two ambiguous ones.
- **"May be saying yes": their words, the price they were given, the mismatch — #345:** the maybe card shows the
  buyer's message verbatim, then the LAST price this buyer was given (product, quantity, unit price, total, when), and —
  when their message names another quantity — "Check the quantity: their message says 5000; the price was for 500
  boxes." No Confirm on it: the owner answers in their own words. The order card (a real yes) shows their words and the
  unit price above Confirm. `maybe_confirmation` carries `said` and `offer` (payload; no migration).
- **Setting up asks for a name in each script the buyers write — #344:** the products step is done only once every
  active product has a name in each served language with its own script — Chinese, Arabic, Russian
  (`languages_served`, default en/zh/ar). Getting started, Home, the products list and the product's page say which
  names are missing. A live workspace with English-only products shows the step undone again; nothing gates on it.
- **R1 in the turn — #346:** a guard trip on a reply rewritten clean withdrew the capability anyway (the turn added
  its trips to the evidence the loader had already cleaned), so ONE caught-and-fixed Arabic gendered word made every
  English greeting wait. Only the kept reply's trip demotes now. Production: no self-demotion in 45 days, never fired.
- **Check 3 corrected — #349 (0160):** the owner: "puts a permanently-undone step in front of owners who will never have
  an Arabic or Russian buyer… require a name only for a language the owner actually serves — the ones they selected, or
  the ones their buyers have actually written in." Required = a script language on a list the owner CHANGED on the
  profile (`businesses.languages_chosen_at`; the default en/zh/ar is nobody's choice) or one a real buyer wrote in
  (`clients.preferred_language`, owner tests excluded); everything else on the profile is a suggestion (one quiet line,
  a caption). 0 of 60 workspaces ever changed the list; Westlake's 5 buyers all wrote English, so its step waits on
  nothing. Russian is one of the profile's nine checkboxes (0093), never a default.
- **Ask which: every close product — #350:** the top two were taken and the rest dropped. Every product within 85% of
  the best is named (four by name, the rest counted, "Several fit: A, B, C, D, and 2 more"); the line tested at
  0.340/0.339 against 0.400 through a whole turn.
- **"May be saying yes" → a real order — #351:** it was a dead end (a maybe hands the conversation to a person; no turn
  runs; only a turn's listed yes made a proposal). The card's one form PREPARES the order (a quantity — empty where
  their words name another — and the e-mail), at the price this buyer was given for it or the list price said as such
  (`src/pipeline/maybeOrder.ts`); the order card's own Confirm follows, every fact above it. Never Confirm on the maybe.
- **R1 both ways — #352:** over Postgres: a clean rewrite keeps the capability, a failed kept reply withdraws it. It
  found that #346 had stopped a reply gendered twice (handed over, 0158) from withdrawing anything — the kept reply
  failed when the guards failed twice OR it could not be written without a gender (`TurnResult.addressUnwritten`).
  Also: the pilot-log test read "yesterday" from the local database's clock and failed every night 00:00–08:00
  Shanghai; it reads the tool's UTC clock now.
- **Main's CI after #349–#353 — #354:** the sign-up test's outbox caught every letter the installation sent, so
  another workspace's mail (a left job, the */15 morning summary for any owner past 08:00) failed "nothing is sent" at
  the first test. Reproduced with one stray letter; the outbox is now its own recipients' mail, the rest named on stderr.
- **Arabic: held per workspace, and the run that releases it — #347 (0159):** `businesses.languages_held`, set only
  by `tools/language-hold.mjs`; a held language goes to a person and the buyer hears the ordinary hand-off sentence.
  `tools/check-language-release.mjs` is (a) and (b): export a workspace's catalogue READ ONLY, refuse while any product
  has no Arabic name, else 60+ Arabic turns through the real engine and model on a local copy (one per language),
  compared with English and Chinese. **The procedure, the owner's word:** hold `ar` the day the boss's workspace exists;
  when Setup shows no product without an Arabic name, export and run; PASS → `--release ar` and the next report says
  so; FAIL → Arabic stays held and the report says what failed. Do not ask again.

## Phase 4 — the language sweep's decisions (2026-10-14) — read this first

**The owner's decisions on the sweep:** build 1 (order confirmation) and 2 (Chinese product matching); leave 3 (the
model tying an unnamed product in Chinese) with a MANDATORY re-measure against the new matcher — up instead of down is
a blocker. Arabic stays out until 1 and 2 land, 3 re-measures clean, and the boss's products have Arabic names (a
setup step for the owner in the kit, not code).

- **Fix 2 — a Chinese product name is found from the part of it a buyer says — #340 (0156):** the tokenizer, not
  the 0.15. `alias_match` reads a name's Chinese stretches as character pairs: «购物袋多少钱？» 0.077 → 0.40,
  «无纺布袋» 0.038 → 0.40, «纸袋» → «牛皮纸袋»; one pair from the middle of a name («购物») never offers a product, and a
  one-pair match counts half so two pairs outrank one («无纺布袋» finds the non-woven bag before «帆布袋»). English
  and Arabic scored as before; the cut-off still 0.15. `tests/integration/cjk-name-match.test.ts` (found / not found).
  **Finding 3 re-measured against it, live, before anything moved: 0/10 tied in en, zh and ar** (the price-only
  messages find no product in any language — the number did not go up). Re-sweep (588 turns): Chinese now finds the
  product where the words name it (`low-confidence-match`: zh = en); the order-"yes" splits wait for fix 1; Arabic's
  is the missing Arabic names.
- **Fix 1 — a yes the list did not know goes to the owner — #341 (0157):** (a) the fast path reads past punctuation
  ("Yes.", «好的。») and has the owner's words («好的», «是的», «可以», «确认», «تمام», «موافق», "yes please", …); (b) the list
  is no longer load-bearing: after a price was given, a reply that asks nothing and holds nothing back goes to the
  owner as `maybe_confirmation` when a "shall I go ahead?" is waiting, when it sounds like a yes in any of the five
  languages (`acceptance.ts`), or when the analysis reads an order. The buyer hears the order's own line ("a
  colleague will review this order with you"); the writer is never asked, no price is worked out or recorded, nothing
  is proposed. A question or a hesitation is answered as before. Tests: a phrase deliberately NOT on the list in each
  language, pure, through a turn and over Postgres; each part switched off fails its own tests.
- **Arabic, re-measured through the turn — #342 (0158):** `tools/check-arabic-address.mjs --through-the-turn`
  (the real engine, every capability on auto). First run: 4 of 60 caught, all rewritten and sent — but one rewrite
  still said «في أي شيء تحتاجه الآن» (missed: the verb with its object, after a noun; now caught, no new false catch
  over 185 real replies). And a reply gendered TWICE was held as a draft — the buyer waited on nothing ("a buyer who
  gets nothing is not a pass"): it now hands over (`address_unwritten`), the buyer told by the hand-off sentence. Re-run:
  **5 caught → 2 rewritten and sent, 3 handed over with the buyer told, 0 held, 0 nothing, 0 gendered sent.** Found on
  the way (rule 3): a hand-over in answer to "are you a bot? I want a person" said only that a person would reply —
  it now carries the disclosure too, in every language.
- **The final re-sweep (both fixes, 588 turns):** in production composition, send-alone / waits splits 3 → 1 and
  English-vs-Chinese differences 3 → 0; the one left is Arabic without Arabic product names — a setup step for the
  owner, now row 13 of the kit. `docs/operations/CAPABILITY-SWEEP.md`.

## Phase 4 — Arabic "not yet", and the operator tool (2026-10-14) — read this first

**The owner's direction:** Arabic joins the pilot once the wording bug is fixed AND a sweep of the golden scenarios in
en / zh / ar shows the chosen kind of reply does not depend on the language (apart from the one case already found);
a pattern is a finding of its own, dealt with before the pilot. The operator tool attaches a spare number to the
boss's workspace, with a test that fails if a message could cross workspaces. The WhatsApp round trip, the three cold
demos and naming the boss are the owner's.

- **The wording bug — fixed, #336:** a reply addresses the buyer in neither gender. `prompts/response.txt`
  gains ADDRESS: Arabic replies in simple standard Arabic (in dialect almost every address has a gender — the writer
  had been answering a dialect in kind), noun phrases / the passive / «يمكن · يُرجى», no gender for the assistant
  either. The guard `src/core/safety/address.ts` sits in the writer's retry chain: a gendered reply is written again,
  told why; twice and it waits for a person; the stand-in is checked too. Corpus `tests/parity/arabic-address.test.ts`
  (gendered and neutral lines, the live ones marked, every fixed Arabic sentence read). Live, deepseek-flash, 12
  Arabic messages × 5 (`tools/check-arabic-address.mjs`): **before 36 / 60 replies gendered (hand count; the old
  word list caught 7); after 5 / 60 at the first writing, all 5 caught, 0 after the rewrite — none reaches a buyer.**
  Scripted pre-pilot 12/12 before and after.
- **The capability sweep — run, NOT clean, #337:** `tools/capability-sweep.mjs` runs the 41 golden scenarios in
  en / zh / ar (`tools/capability-sweep.languages.mjs`) against the real analyser, in two layers (the model; the catalogue
  search as production runs it). 591 turns, deepseek-flash: 32 of 41 the same everywhere; three causes of a
  send-alone / waits split, two deterministic and both reaching **Chinese**: the order "yes" list (`fastpath.ts YES`:
  «好的», «是的», «تمام» do not confirm an order — the buyer is quoted again), the name search (a product is found
  only from words close to its names; Arabic never, Chinese not from a shorter name), and the model tying an unnamed
  product in Chinese, not English or Arabic. `docs/operations/CAPABILITY-SWEEP.md` has the numbers. **Waiting on the owner:**
  which to fix before the pilot. Arabic stays out.
- **A buyer's address is each workspace's own — #338 (0155):** found building the operator tool. `client_channels`
  was unique on (channel, number) across ALL workspaces, so a buyer who had written to one workspace became, in a
  second, a client with no address — a new one with every message, and nowhere for a reply to go (nothing crossed;
  the second workspace lost them). The first person to write to both pilot numbers would have been the owner. Now
  unique per (business_id, channel, number), `business_id` filled from the client by a trigger.
  `tests/integration/buyer-per-workspace.test.ts`; against 154 and main's code it finds 2 clients and no address.
  **Changed by design:** `write-first` pinned "an address another factory holds writes nothing here" — the old key
  speaking, not a rule (its own comment said so); it now writes, one client, its address, no ghost.
- **The operator tool — #339:** `tools/attach-number.mjs <business-id> <phone-number-id> [--register] [--yes]`
  attaches a spare number in Nomi's account to a workspace (the rows Embedded Signup writes; the installation's
  token sealed). The owner's test, `tests/integration/attach-number.test.ts`: two workspaces, two numbers, one
  customer writing to both — each message lands in its own number's workspace only, each reply leaves from its own
  number only. Closed on the way: the installation's number sent for ANY workspace without one of its own (now only
  for its holder; production checked read-only: Westlake's credential IS the installation's number); a self-serve
  connect of a held number kept its account row; disconnecting an attached number would unsubscribe Nomi's account.
  **Tests changed by design:** four fixtures booted with a placeholder installation number no workspace held.

## Phase 4 — the Gate A pilot: the owner's answers (2026-10-14)

**The owner's answers** (decisions 1–4, two blockers, four notes on the hooks) and what was done with them:

- **Blocker 1 — closed, #333 (0153):** a buyer whose language has no signed disclosure receives nothing automated.
  Layer 1, the turn: a known, unsigned language (es, fr, pt; any language with none) hands the conversation to a
  person before anything is written, silently, under `language_not_reviewed`. Layer 2, the send gate: anything the
  machine would still send without the owner to such a buyer is refused. `und` still drafts. Each layer switched off
  fails its own tests; scripted pre-pilot 12/12 before and after.
- **Blocker 2 — understood and fixed, #332:** the Arabic practice ✗ "Never sent without permission" was the check
  calling a reply HELD for the owner an escalation (the model classed the Arabic question `qualify`, set to send
  alone, the English one `recommend`, set to draft; the send decision held the Arabic reply for a recorded reason).
  Nothing was sent in either language. `TurnEffects.heldBack` + `requestedModeOf`, for Practice and the golden set's
  harness. **The pilot runs in en and zh only** until the owner says Arabic may join. The masculine Arabic reply
  (تبحث) is a separate quality bug, logged, not fixed.
- **Decision 1 — A, the boss's working number never moves** (a spare SIM). Corrected at the gate: attaching a second
  number from Nomi's account to the boss's workspace needs an operator tool — not built, mine, before day 1.
  `tools/wa-number-status.mjs` (read-only): the +1 555 number's name "nomi" reads `AVAILABLE_WITHOUT_REVIEW` (GREEN,
  TIER_250) on 2026-10-14 — one round trip from the owner's phone proves the 19 Sep refusal is gone.
- **Decision 2 — billing exempt only, on the log with an end date:** `tools/pilot-log.mjs decision` (0154,
  `pilot_log.ends_on`); a test holds that the send ceiling and model allowance never read an exemption.
- **Decision 3 — #334:** the legal pages name the owner (`OPERATOR_PERSON`, set in Railway 2026-10-14, never in the
  repo); the 76-line "we" rewrite still waits for the LLC.
- **Decision 4 — the date waits on four things:** the display name usable · three cold-demo runs on Westlake · the
  "wants a person" model check green the day before · the two blockers closed. The owner names the boss after the
  display name clears.
- **Hooks — #335:** the order's total on hook 3, a real document icon, cards as tall as their words, one made-up shop.
- **The kit — #331 (0154):** the answers; `docs/operations/LIVE-VERIFICATION.md` rewritten for the Meta path and held to the
  tree with the kit.

Found on the way: the scratchpad was wiped by an OS restart (2026-10-14) — every branch had been pushed, nothing lost;
the CI flake on #330 root-caused (`wa-self` posted a receipt before the send was recorded) and fixed in the test.

## Phase 4 — the Gate A pilot, at the owner's STOP-GATE (2026-10-14) — the kit as first shown

The kit is built and NOT merged (the owner's word: "show me the pilot kit before anything goes to a real business"):
PR #331 — `docs/operations/GATE-A-KIT.md` rewritten for schema 152 (prerequisites with their status read from production,
the owner's decisions, the cold demo on Westlake, the seven days, the three dead ends never to demo, the shadow
template), `tools/pilot-log.mjs` (the one writer of `pilot_log`; `add`, `triage`, `set`, `kinds`) with its
integration test, and `tests/parity/gate-a-kit.test.ts` (every file, page and tool the kit names exists). The review
page is the artifact linked in the stop message. **Waiting on the owner:** whose WhatsApp number the boss uses (A: the
boss's number joins Nomi's WABA — recommended; B: 360dialog; C: wait for M52), exempting the pilot workspace from
billing for the week, whether "we" on the pages is acceptable for an invited pilot, who the boss is and when, and
the +1 555 number's display name in WhatsApp Manager (the last WhatsApp send, 2026-09-19, was refused `#131037`;
nothing has been sent on WhatsApp since). Read from production 2026-10-14: schema 152, no ops flag, 0 errors in 7
days, nightly backups with drills, `HEALTH_PING_URL` set. Found while recording, for later (send path / model, not
touched): in Practice, the model's Arabic reply addressed the buyer in the masculine (تبحث), and the Arabic run's trust
check flagged "never send without permission" where the English run passed every check.

## Phase 3 — the site and onboarding (2026-10-13/14), merged after the owner's stop-gate answers

- #325 **the sign-up welcome is good news** — `signup.welcome` (and five more keys) classified; a test walks every
  key a route hands a notice. Shipped ahead of the rest, as asked.
- #326 **an urgent alert is never held back by a flood** — every alert through `sendAlert` (priority from its kind);
  an urgent one that waits over 60 s is reported (`lateUrgentAlert`); 50 floods then a hand-over on the real pg-boss.
- #327 **the smoke script checks `/app/settings/assistant`**, and a test keeps it off redirect-only routes.
- #328 **3a, the site's reel at `/site/next`** — "Closes" is the beat; figures only in the made-up shop, marked
  Example (the narrowed rule is in `site.ts`); "Coming" has no date and no link; "AI" only in the disclosure. `/`
  stays today's site until `REEL_NATIVE_REVIEW` is true in all five languages (on the native-review list as a GATE).
- #329 **3b, one onboarding path** — sign-up lands on Getting started; a quiet Home leads with the next step;
  "Getting started · n of 5 steps done" on every other page; "Do it now" is the ONE filled button, on the first
  incomplete step only (the hard cap is in `tests/parity/buttons-and-doors.ts`).
- #330 **the guide's 50 videos re-recorded and the three 9:16 hooks** (`docs/product/marketing/hooks/`) — the recorder
  runs without Playwright's ffmpeg (CDP screencast + the system's ffmpeg) and names the shop in each video's language.

Tests changed by design, each named in its PR: the six pinned to Home (approved), `deletion-chase` and
`summary-priority` (#326), `site.test`'s brace rule (#328), `otp`, `accounts`, `signup-risk`, `signup-records`,
`panes` (#329). Next round (approved): fold the Checklist into Getting started.

## Phase 2 — the queued feature gaps (2026-10-13)

RUN-THROUGH except 2c (a STOP-GATE on the document template, approved by the owner the same day).

- #319 (0150) **2a, the morning summary** — a fourth alert class (`DAILY_KINDS`): owner only, on by default with an
  off switch, 08:00 in the business's zone, never in the owner's quiet hours, the owner's way, nothing on a day with
  nothing to say; counts, never names.
- #320 **the summary waits behind every interruption** (`DAILY_PRIORITY` -1) — found by the integration suite the
  same day: the 07:45 sweep's 47 summaries put g3-allowance's hand-over e-mail 106 s late. In production the same
  happens at 08:00 in every zone with many owners. Shown both ways on the real pg-boss.
- #321 **2b, "which deals went nowhere" (C5)** — priced and quiet (Home's attention rule, 14+ days), set aside,
  cancelled; grounded only. Payments, costs and stock stay "I don't know" until Phase 5. `advisor-subjects` classifies
  C5 (the owner's OK) and its fixture gains Leo, so the check is not vacuous; A2's cut reads "…and 8 more".
- #322 (0151) **2c, the proforma as a page the customer opens** (`/pi/<token>`) — made from the conversation or the
  order, in the customer's language, never indexed, NO BANK DETAILS on purpose (invoice fraud; a test holds it), the
  text proforma stays English for now (two language rules, to align later). `docs/architecture/PROFORMA-LINK.md`.
- #323 (0152) **2d, a product's photo sent in an Instagram chat** — kept in Postgres (the owner's choice), served at
  `/media/<token>`, sent by the owner holding the conversation (WhatsApp, Instagram, Messenger; Meta's pictures carry
  no caption). The surface walk found a real defect on the way: one primary image per product — fixed. TikTok and
  comments wait for the owner's applications.

**Checked in production:** schema 152; `/health` ok after every deploy. Backup before 0150–0152:
`nomi-backup-20261013T030432Z` (drill passed), PITR on. Existing tests changed by design, each named in its PR:
`notifications` (four classes), `advisor-build` (51 entries), `advisor-subjects` (C5, Leo, "…and 8 more"),
`erase-buyer` (a kept order carries a proforma link), `c9-meta-messaging` (Instagram and Messenger carry a picture),
`surface-walk` (each public link walked with its own token; its foreign image not primary).

## Phase 1 — open sign-up with trial-abuse scoring (2026-10-13) — read this first

**The owner's roadmap** (2026-10-13, at the top of `docs/product/ROADMAP.md`, #312): Phase 1 is RUN-THROUGH up to go-live.
Score repeat device/IP, fresh e-mail, velocity — low → trial, medium → card, high → refused; challenge, don't
silently block; name fingerprinting in the cookie table and the privacy policy. **HARD ORDER: signup-mode open is
not run** until the owner has put a real card through Stripe and the portal-cancellation check is done; both wait
on the LLC. Standing: if a change breaks a test, stop and say so. Production still asks for an invitation.

- #312: the roadmap saved at the top of `docs/product/ROADMAP.md`.
- #313: `INDENT` and the `HandedOff` type deleted (the owner's word); the unused-symbol ceiling 7 → 6.
- #314 (0148) the score and its marks: `src/core/owner/signupRisk.ts` (points and thresholds in one place);
  `signup_marks` (keyed SHA-256 only, no business, outlive a closed workspace, 180 days, an attempt's two days);
  `signup_risk` (medium needs a card whatever the switch, and no trial); the installation's trial now really starts
  every other self-serve subscription (`trial_days_for`; before, only an operator's grant reached Stripe); the
  route scores after the form, the bot check and the invitation and before any code; high is refused with the
  legal contact; an invitation vouches; the score runs where the door's database limits run (`signupGuard`); the
  privacy page names the check and the browser fingerprint, the cookie table lists `yf_signup` (live: `/signup`
  sets it), "none tracks you" is gone.
- #315 (0149) go-live readiness: refusals counted (points and reasons, 30 days) and the 07:15 UTC list says how
  many were asked for a card first and refused, and why; the refund page says one trial per business (hidden
  while no trial is set); `docs/operations/GO-LIVE.md` "Opening sign-up to anyone" (the hard order, the owner's pricing
  calls, the switch, the watch, the stop).

**Checked in production:** schema 149; `/health` ok; `/signup` still has the invitation field. Backups before the
migrations: `nomi-backup-20261012T030455Z` (0148) and `nomi-backup-20261013T030432Z` (0149), drills passed.

**Tests changed on the owner's word (2026-10-13), asked before each:** the privacy page's date pins (6); the
Arabic cookie paragraph's "none tracks you" pin (1); `erase-buyer.test.ts`'s list of tables with no business
(`signup_marks`, `signup_refusals`). Adapted in code instead of changing a test: the cookie lifetime written as
seconds (the cookie table's reader), the digest's two lines on the alert test's standard placeholders.

**Found on the way, fixed:** the billing page and /refunds showed the installation's trial, but only an operator's
grant reached Stripe; my own new test's fixed codes collided with a run-derived one about 3 runs in 16 (now
run-unique); a `tsc` in another worktree during a check run timed out `owner-language.test.ts` (memory: no heavy
job anywhere during a run).

**Found, not fixed — `advisor-build.test.ts` "asking writes nothing anywhere" is cluster-wide.** It compares the
database's global transaction counter before and after the advisor answers, so any other transaction in the
cluster in that window fails it — Postgres's own background ANALYZE included. It failed on main's CI on
2026-10-12 (run 38266217309) and on #315's second CI pass; reproduced locally by running `analyze` in a loop
beside it (139048 vs 139045), 10/10 without. The advisor writes nothing; the test measures more than the advisor.
A fix (count only rows written by the app's own sessions, e.g. by `xmin` in user tables) changes an existing
test — the owner's call.

**Still the owner's, from Phase 1:**
- The go-live steps in `docs/operations/GO-LIVE.md`, in order, after the LLC.
- The pages still say "we" / "us" / "our" in about 76 English lines (×5 languages). Decided (the owner,
  2026-10-13): left as they are, and rewritten in ONE pass when the LLC exists, with the `OPERATOR` constant and
  the legal name and address — step 1 of `docs/operations/GO-LIVE.md` "Opening sign-up to anyone". Nothing public may say
  "we" before a real customer can sign up, and no real customer can sign up before the LLC.
- The new zh/ar/es/fr lines are on `docs/product/NATIVE-REVIEW-UI.md` (2026-10-13 section). Not a gate.

**The session restarted on 2026-10-13 and cleared the scratchpad** (the check scripts, the worktrees and the local
55451 database). Every branch had been pushed; nothing was lost. The local database is rebuilt from the
`local-integration-postgres` memory when a code change next needs it.

**Tool output that asked to install, update or sign in** (none done): the Railway CLI's "newer version available,
run railway upgrade"; the MCP connectors' sign-in prompts (Amplitude, Amplitude EU, Atlassian, BigQuery, Hex;
"definite" failed to connect).

## D4 — frozen on lapse, never erased by a timer (2026-10-12)

**The owner's decision** (2026-10-12, replacing the countdown ladder): a lapsed subscription FREEZES the workspace —
nothing is sent from any source (the owner's own replies included: "that's the paid product"), what arrives is
acknowledged and dropped, channels stay connected, the dashboard is read-only, the owner can still take a copy and
close it, and renewing restores it exactly. No dormancy timer: nothing erases on a clock. One notice, no countdown.
Deletion requests nobody answers are chased (7 and 30 days, flagged at 60), every chase recorded; Nomi never erases on
its own. The pages say all of it. Priced at 3–4 PRs, about 12 h; built as four.

- #306 the freeze: `frozen` is the send gate's first rule (a reply queued before the lapse is cancelled as
  `frozen`); the webhook, e-mail replies and the inbox reader drop what arrives before any row is written; every POST
  under `/app` is refused except billing, the copy, closing/deleting, a customer's deletion request, the password and
  taking someone's access away; a banner on every page. Pre-pilot 12/12 before and after.
- #307 the notice: `notify.billing_lapsed` says frozen, what still works and how to restore it; every lapse line
  says frozen.
- #308 the chase (0147): `deletion_chases` (ids and dates; the app reads, never writes), `claim_deletion_chases()`
  (the furthest step due, once; a recorded request carries its message's chases), a daily job at 07:15 UTC, the
  `deletion_reminder` alert by e-mail always at 7 and 30 days, the flag at 60 on Today and the customer's page.
- #309 the pages: privacy (both audiences), the terms' "Fees and leaving" and the deletion page, in five languages;
  `docs/product/LEGAL.md`.

**Checked in production:** schema 147; `/health` ok; no workspace lapsed and no deletion request waiting, so nothing
changed for anyone on deploy. Backup before 0147: `nomi-backup-20261012T030455Z` (drill passed).

**Claude's calls, reported:** the reminders reach the owner outside the app (e-mail always): they are the deletion
hand-over still waiting, so they join the "only two things leave Nomi" exceptions (`INTERRUPTION_KINDS`) — the owner
may take that back (in-app only is a one-line change). The 60-day flag adds no act. The chase record outlives the
erasure (`unrelated` in the contract) so it can be shown the business was told.

**Tests changed on purpose:** the budget pin (a lapse no longer pauses, it freezes), the interruption list and its
e-mail-always line, the privacy page's old "keeps it" sentence, the deletion page's paragraph order, the boot test's
empty snapshot (one more zero), Practice's skip list (the chase record is never copied).

**Found on the way:** the claim function failed every call as "ambiguous" (its result columns share the tables'
names) — the integration test caught it before any deploy; `#variable_conflict use_column`, pinned.

**Found, not fixed — FAIR's fairness rests on poll timing.** `fair-queue.test.ts` failed once on #309's CI (four busy
customers read before the quiet one; the bound is three); its rerun passed. Not reproduced locally in ten runs (CPU
load, longer turns): one, every time. The job timeline shows why it can move: each poll takes the OLDEST job, and the
quiet workspace's wake is always the youngest, so it is served only by a poll that lands while the busy workspace's
turn runs; if the workers' polls fall into step with the busy turns, it waits. The test now prints the queue's job
timeline when the bound fails, so the next occurrence names its cause. A deterministic fix (e.g. a priority for a
workspace with less waiting) changes the order replies go out in — the owner's call.

## The data-protection audit, fixed in three batches (2026-10-12) — read this first

**The owner's order** (2026-10-12): all of D1–D20 from the inventory, in three batches, each item its own PR, full
checks, a backup before any migrating merge, a report after each batch. D4 is the owner's decision, not code: the
pages stop claiming an end date, and the options go to the owner.

**Batch 1 — stop the false statements, delete what should not exist (shipped, schema 137):**
- #284 D1 (0137): a sign-up's form and password hash are not kept (spent on completion, forgotten an hour after
  expiry, blanked when a workspace closes).
- #285 D11: backups really go at 180 days, the newest included; the pages say what Railway keeps.
- #286 D8: the privacy page says pictures go to the language service too.
- #287 D6: the deletion page names every copy no deletion reaches (the language service, logs, our mailbox, WhatsApp).
- #288 D15: the deletion page says what the stop line does.
- #289 D4 (page only): no end date and no deadline the code does not keep.
- #290 D20: the smaller wording items.
- #291 D5: a privacy statement for the people who use Nomi at a business; the system mail is Google (checked).

**Batch 2 — the real code gaps (shipped, schema 144; stacked PRs merged in order, each through the gate):**
- #292 D2 (0138): logs keep the path, never the query or the caller; errors without quoted values; dead letters by
  id; the sign-up guard's hashed callers go after two days (found on the way).
- #293 D3 (0139): the erasure reaches the same person on every row of theirs (shared phone, e-mail or account,
  onward; more than 20 refuses). The test that said the second row survives is changed.
- #294 D7: a per-customer copy on the buyer page; files name a customer by id and account; the terms say what the
  download holds.
- #295 D10 (0140): kept rows stop describing them (request note, tracking numbers, do-not-contact detail; a lifted
  stop goes). A latent disagreement fixed: a standing stop is counted by the database too.
- #296 D9 (send path): the unsubscribe link records the stop; nothing goes until they write again. Pre-pilot 12/12
  before and after.
- #297 D12 (0141): every ledger line is mailed to the operator (a 15-minute job); the runbook stops the app before a
  Railway restore.
- #298 D13 (0142): settled first — "Try it" copies nothing until the owner sends; then the erasure reaches it in
  Practice.
- #299 D14 (0143): the erasure takes queued jobs that name them; the privacy page states the queue's week.
- #300 D19 (0144): every business table is decided in the erasure's contract (55 `unrelated`, with reasons);
  app_errors keeps no quoted values.

**Batch 3 — advisor, staff, latent (shipped, schema 146):**
- #301 D16 (0145): a surviving advisor conversation loses its title; the page says what is not encrypted and every
  way history goes.
- #302 D17 (0146): archiving a member, login, device or mailbox clears what identified them or opened anything.
- #303 D18: a service the privacy page does not name cannot be switched on (boot refuses; Apollo not wired).

**Checked in production after the merges:** schema 146; `customer_erasure_problems()` is empty (every business
table is decided, so the owner's delete button runs); none of the six guarded variables is set (only
`SYSTEM_SMTP_*`, the Google mailbox the page names). Backup before the first migration:
`nomi-backup-20261012T030455Z` (drill passed).

**Tests changed on purpose, per the owner's decisions:** backup retention (the newest copy is no longer kept past
180 days); the page-sentence pins; erase-buyer's second record of the same person (now erased) and its
fingerprint (a cleared tracking number); the in-app erasure's request note (now cleared); the deletion page's
Chinese do-not-contact pin; add-login's and phone-alerts' archived rows (now empty); the 360dialog boot test
(refused until named).

**A flake found on the way, root-caused (#305):** the sign-up guard counts per UTC clock hour, and its two
throttle tests failed when they straddled one (CI, 03:59:59–04:00:00 UTC, on the docs-only #304). They now wait out
the last minute of an hour; the guard is unchanged.

**The owner's, from this audit:**
- **D4, the retention policy** — decided and built the same day (the section above).
- Railway still lists one manual volume backup past its expiry, "Pre-Security-Patch Backup" (2026-08-22, expired
  2026-09-21): the owner deletes it in the dashboard.
- `INDENT` and the `HandedOff` type were left with no reader by the cleanup (kept, not approved for deletion).

**Tool output that asked to install, update or sign into something** (none of it was done): the MCP connectors'
sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex; "definite" failed to
connect), the watch hook's Whisper key, Supabase's "install its agent skill", Adobe's "mandatory init", Claude Docs'
guide, npm's fsevents install scripts, and `railway postgres pitr status` answering "signup_required".

## Dead-code and naming cleanup (2026-10-11) — before the data-protection audit

**The owner's order:** two passes, with a stop between them. First an inventory, nothing deleted. Then delete only
what the owner approved, with no behaviour change, and stop if any test would change.

**What the inventory found:** the repo was already mostly clean.
- No n8n folder and no Verdictly in the repo.
- The YiwuFlow rename was already done outside history (ADR-0010).
- journey.ts, buyer-memory and the weekly report were gone since `b24f052c`.
- Only two modules are unreachable, and both are declared.

**Deleted (approved):**
- 11 exports nothing referenced: `hiddenEarlier`, `meaningLine`, `numberedList`, `translationLine`,
  `TYPE_SCALE_PX`, `KEYBOARD_SHORTCUTS`, `CAPABILITY_ZH`, `isLeadSignal`, `isHandedOff`, `parseClientId`,
  `parseOrderId`.
- TERM's `weeklyReport`, `monthlyReview` and `repair`.
- `.env.example`'s `SANDBOX_LIVE_AI`.

**Moved:** `docs/GIT-STRATEGY.md` to `docs/history/archive/`.

**Stale wording fixed:** the worker comment, the `escalation_score` comment, the `price_usd_per_unit` comment, and
`LIVE-VERIFICATION.md`.

**Kept, on the owner's word:**
- the four `result.ts` helpers;
- the `/tmp/yf-run` path;
- everything that needs a migration: the `escalation_score` write, `businesses.engine`, `shadow.turn_decisions` and
  the `supabase/` folder name;
- the 360dialog provider;
- history (migrations, ADRs, the archive, the backup role name);
- the sibling projects and the untracked iCloud files.

**Newly orphaned, for the owner:** two items the approved deletions left with no reader. Neither was on the approved
list, so both stay.
- `INDENT` (`tokens.ts`): `meaningLine` was its only reader.
- The `HandedOff` type (`types/conversation.ts`): `isHandedOff` was its only reader.

`tools/symbol-baseline.json` "nothing" is now 7, down from 17.

**Checks:** the unit count is identical to main's (7733 passed, 1428 skipped); trust 44/44; build; integration
1433 of 1433.

## The orb's one light, the plain nav mark, Arabic signed, and D2/D3 (2026-10-11)

**The owner's order** (2026-10-11): five changes, each its own PR, four checks and the pre-pilot before and after
each. The orb glow and the nav icon STOP before merging, for the owner's eyes on a render; the rest merge.
1. **The orb glow, one smooth fall** — the ring and the tint showed as bands at real size (a darker band, a lighter
   oval, an edge that did not fade). One gradient, the lighter centre kept, the column's spread kept.
2. **The nav icon, no glow** — the plain Solar bubble like every other entry.
3. **Arabic signed off** — the live sentence confirmed by a native speaker; the flag follows the text from now on.
4. **D2** — the line that answers a stop always goes, whatever the autonomy setting, except in a language whose
   disclosure is unsigned.
5. **D3** — "remove me from your list" gets that line, not the deletion's silence; the deletion is still recorded.

**State:** the integration and render clusters (55451, 55477) were rebuilt on 2026-10-11 after the midnight
`/tmp` sweep took their files again (the dead one set aside as `pg-broken-20261011`). Pre-pilot on main
(`b64688e`): 12/12.

**Shipped:**
- **#276** — Arabic signed off against the exact sentence sent (merge `d0f53ed8`, deployed, `/health` ok; no
  migration, schema 136). Each language's flag is now the comparison of the live sentence with the signed one
  (`isSignedOff`), so a changed letter puts it back to waiting. Arabic replies go alone again where the owner's
  autonomy allows.
- **#279, D2** — the stop line goes alone however its capability is set (merge `d4fef257`, deployed, `/health` ok;
  no migration).
  - It skips the rules about the assistant's own writing: the ramp, the first five replies in a language, and a
    hold.
  - It keeps the rules about saying what is answering: a signed sentence, a confirmed name, and the disclosure on
    the first message sent alone. It also keeps the operator's switches and the owner's Stop.
  - es, fr and pt are unsigned, so their line waits for the owner.
  - **Found on the way, fixed in the same PR:** a defect in the test suite, not in the product.
    - Cause: meta-connect closed with four buyers' turns still queued. The next files' workers ran them, failed
      (no model scripted), and retried them on the 10/20/40 s backoff until g3-allowance's model answered one
      inside its "no model was asked" count. It showed on CI's second pass.
    - Fix: `dropQueuedWork` (`tests/integration/tenant.ts`) cancels a file's unfinished jobs at teardown, and
      meta-connect calls it. g3-allowance and practice-worker now check that their own message reached no model,
      not a global count.
    - Reproduced locally both ways: four jobs left queued before, none after.
- **#280, D3** — "remove me from your list" gets the stop line (merge `5c21c2f4`, deployed, `/health` ok; no
  migration).
  - This applies only when every deletion word only takes the buyer off a list (`asksOnlyOffAList`). A stop that
    also asks for the data to go, or names a database or records, stays silent.
  - The deletion is still written down (`deletion_asks`), and the owner still gets its own alert. Nothing on the
    deletion side was suppressed: it owes the buyer no reply of its own (rule 18).
  - Newly caught as stops: list removals in ar, es, fr and pt, 移出名单, and Darija «حيدني من الليستة».
  - "Delete my number and stop texting me" (and the same in es, fr and pt) is now a deletion request, not "Done — …".
  - The corpora are `OFF_A_LIST` and `STOP_AND_DELETE`, in six languages.

- **#277, the orb's one light** — merged on the owner's word after the render review, 2026-10-11 (merge
  `6deed318`, deployed, `/health` ok). One fall-off from the centre out to nothing; renders in
  `docs/architecture/design/advisor-orb-one/`.
- **#278, the plain nav mark** — merged on the owner's word after the render review, 2026-10-11 (merge
  `0550a38c`, deployed, `/health` ok). The Advisor entry is the plain Solar bubble, like every other entry; renders
  in `docs/architecture/design/advisor-nav-plain/`.
- Before those two merged, both branches were brought up to date with main. Main with both merged in passed the
  four checks (integration 1433 of 1433) and the pre-pilot (12 of 12).

**The batch is done.** All five changes are merged and deployed; no migration (schema 136).

## The messaging-policy batch (2026-10-10)

**The owner's order** (2026-10-10): audit every send against the 24-hour window, opt-in and opt-out, templates
and the AI disclosure; report before changing the send path. Then, on the report: fix 2 (opt-out) first, then 1
(the hand-off sentence), 5 (the identity check), 3 (the reopening template), 4 (the 改 bypass), and the small
ones. The rules as they now stand, the findings and every decision: `docs/architecture/MESSAGING-POLICY.md`.

**The owner's decisions:**
- **D1** — after a stop, one fixed line, then silence.
- **D2** — writing again lifts the reply block, not the do-not-contact; only the owner lifts that, on the buyer's
  page; a stop binds the owner's own replies too.
- **D3** — `ar: false`: the Arabic sentence sent is not the one signed off. The owner will read the live version
  and re-sign it. Arabic customers' replies wait for the owner until then.
- **D4** — the reopening template only within 7 days of the buyer's last message.

**Also decided** (the owner's paste before the batch):
- **Westlake's postal address:** Westlake is the demo workspace and needs none. It stays blocked from sending
  first e-mails; that is the guard working.
- **The legal name, address and copyright agent:** parked until the company exists. `OPERATOR` stays empty.
- **The refund page's trial:** read from `billing_settings.self_serve_trial_days`, the clause left out while it
  is empty. The number is set with plans, prices and Stripe in one sitting.
- **The keys** (pasted 2026-10-09):
  - `ADVISOR_KEY` is live: the boot log no longer warns that it is unset.
  - `OWNER_ACCESS_CODE` is present by name; whether it is the new value cannot be checked without reading it.

**Shipped:**
- **#270, the opt-out (fix 2)**, merged as `809b5da` and deployed 09:59 (2026-10-10) UTC. `/health` ok, production
  schema **135** (`opt_outs` and both `notice` columns there, no rows yet).
  - Backup before it: `nomi-backup-20261010T093310Z` (manual, schema 134, 3.3 MB dump, encrypted copy in the
    bucket), beside the 03:00 scheduled one.
  - A stop is read before any model, recorded per buyer and channel, handed to a person and answered with one line;
    the send gate then refuses everything to them until they write again, and anything sent first for good.
  - 22 guards broken on purpose, 22 caught. Corpus: about 330 opt-outs in six languages and the Arabic dialects,
    requests for a person and mixed stops in all six, about 140 lines that must stay unread. Four held-out rounds
    were measured before any pattern changed: 62, 69, 85, 90 % caught, no false alarm in 135 lines.

- **#271, the hand-off sentence (fix 1)**, merged as `962fe0e` and deployed 10:30 UTC; `/health` ok, schema 135.
  "Someone from our team will reply" carries the `handoff` mark and reaches the buyer waiting for a person (before,
  the gate cancelled every one as `handed_off`). Proven end to end in auto through the real worker
  (`integration/handoff-notice`). It also carries the parser fix below.

- **#272, the identity check (fix 5) and D3**, merged as `e9a13ed` and deployed 10:54 UTC; `/health` ok, schema 135.
  An answer to "are you a bot?" must be the assistant speaking of itself (a product word no longer counts), and is
  required whoever writes the reply: a taught answer that dodges is set aside for the writer; the order line or a
  fixed reply that dodges is held, and in auto the disclosure goes instead. `ar: false` — Arabic customers'
  replies wait for the owner until the owner re-signs the sentence that is sent.

- **#273, the template (fix 3), D4 and the 改 bypass (fix 4)**, merged as `7072d2d` and deployed 11:23 UTC;
  `/health` ok, production schema **136**. Backup before it: `nomi-backup-20261010T105607Z` (manual, schema 135).
  The reopening template goes only for a row a person approved (`outbound_messages.approved`) or the owner's own
  words, and only within 7 days of the buyer's last message; the owner's precheck asks the same plan. 改 with the
  draft's own words is refused like 发送 on a reply the disclosure replaced.

- **#274, the small fixes**, merged as `05e2577` and deployed 11:49 UTC; `/health` ok, schema 136. Instagram and
  Messenger sends say `messaging_type: RESPONSE`; a reply goes alone only in a language signed off for the reply
  itself too (G8); the disclosure-instead waits behind an operator's "draft only" (G5).
- **Guards:** 44 broken on purpose across the five PRs (#270: 22, #271: 6, #272: 6, #273: 7, #274: 3), every one caught.
- **Verification, each PR:** check, trust 44/44, build, integration all passing (1421 → 1427), pre-pilot 12/12 before
  and after.

**Found on the way:**
- **One integration run in about a thousand failed `imported-products`** (all four tests; it passed alone). Root
  cause: its SKUs carry a random hex run, and when that run held "aed" the price-list parser read
  "D1-FFF4AED6-TOTE" as dirhams — the currency code's edges excluded letters, not digits — and refused every line.
  Any owner's code can hold those letters. Fixed in the hand-off PR: a line's price and money are read without its
  leading hyphenated article number. 19 of 20,000 random runs failed before; the guard fails with the fix removed.

**Calls I made, reported:**
- A request that is both a deletion and a stop ("remove me from your list") gets the deletion's silence (rule 18),
  and the stop is still recorded.
- The line that answers a stop obeys the send-alone rules: alone where a reply would go (auto, a signed-off
  language, with the disclosure if none was given yet); otherwise a one-tap draft. In a draft-only workspace, or in
  Arabic now (D3), the buyer hears it only when the owner sends it.
- It reaches the buyer whoever holds the conversation, and through a pause; never through Stop or the ops switch.
- A bare "cancel", 取消, «إلغاء», "annuler", «خلاص», "safi" goes to a person and is never recorded as a stop.

**Waiting on the owner (from this batch):**
- **Re-sign the Arabic disclosure** (D3). Answered 2026-10-11: confirmed by a native speaker, signed (above).
- **Whether the line that answers a stop should go alone everywhere.** Answered 2026-10-11: yes, except in a
  language whose disclosure is unsigned (D2, above).
- **Whether "remove me from your list" should get the line too.** Answered 2026-10-11: yes; the deletion is still
  recorded and alerted (D3, above).

**The batch is done.** Next in the queue as before (`docs/product/ROADMAP.md` §2b).

## The advisor's light: a ring round the orb, and the column lit (2026-10-10)

**State:**
- **#268, the advisor's light**, merged as `895f67b` and deployed 03:44 (2026-10-10) UTC; `/health` ok. Production schema is still
  **134**.
- **The owner's three rounds (2026-10-09 to -10):**
  - deepest in a ring round the orb, lighter behind it so the far dots read;
  - bigger, carried across the page;
  - much stronger, to all four sides.
  
  The owner picked B, the oval, over A, the rounded box: "A's straight sides read as a panel, B reads as light."

**What shipped:**
- **The ring:** #A1127A deepest at 1.25 times the dots' radius, just outside them; the middle at 22 in 100 of the glow.
  Middle dots below ΔE 10 went from 55 to 22 in 100.
- **The tint:** a second light under the ring, flat at 0.32 of the glow across most of the column, reaching its four
  sides, the top and the composer.
  - **How lit:** halfway to the edges 32–35 in 100 (it was about 10).
  - **"Hello":** at worst 3.9:1 on a desktop and 3.3:1 on a phone.
- **The limits (the owner's):** the light stops short of the composer (40 px on a desktop, 12 on a phone, at its
  outermost pixel) and of the rail and the nav row (24 px).
  - There is no coverage rule: the owner dropped the "tenth of the page" bound as not theirs.
- **Guards:** 68 distinct breaks, 67 caught. The clamp on the smootherstep is a safeguard that nothing can trip with
  the oval.
- **Renders:** `docs/architecture/design/advisor-orb-ring/`.

**Found on the way:**
- **Two black pixels at the light's edge.** The smootherstep passed 1 and a fractional power made NaN. It is clamped,
  and every pixel of the light is now held to the line from the paper to the glow.
- **The first stretched light was rejected.** It spread the deep magenta and put "Hello" at 2.2:1.
- **The page's one script nears its 46,000-byte cap** (45,827). Comments ship to the browser, so new ones must be
  short.
- **The renders' file names once let the owner open #266's picture for the ring's.** The ring's files are now named
  `ring-*`.
- **The orb's pixel tests timed out on CI** (#269's first run). Two tests ran 5.2 and 5.0 s against vitest's 5 s
  default, which left main flaky after #268.
  - **The cause:** they draw the light pixel by pixel in plain JavaScript, and CI's runner is about 2.5 times
    slower than this Mac.
  - **The fix (in #269):** the file has its own 30 s limit, with the reason beside it.
  - **Reproduced both ways:** under a tight limit, 4 tests time out without the fix and none with it.

**Waiting on the owner:** as in the entries below:
- Nomi's legal name and address;
- the copyright agent;
- the trial setting;
- `OWNER_ACCESS_CODE`;
- `ADVISOR_KEY`;
- the workspace's postal address.

## The advisor's nav mark and the orb's dots (2026-10-09, afternoon)

**State:**
- **#265, PRE-LAUNCH and PROGRESS**, merged as `6c74b1d` and deployed 10:35 UTC; `/health` ok.
- **#266, the advisor's nav mark and the orb's dots**, merged as `f395b5b` and deployed 14:46 UTC; `/health` ok,
  and production's stylesheet carries the mark's light. Production schema is still **134**.
- **Not merged: the orb's light as a ring**, on branch `advisor-orb-centre`, waiting for the owner. Close-ups are in
  `docs/architecture/design/advisor-orb-ring/` on that branch.

**Shipped in #266 (the owner's confirms, 2026-10-09):**
- **The nav mark** is Solar's round bubble, empty (`chat-round`, unchanged), lit from within by the orb's glow
  (`.ni-lit`, `advisorRailMark`).
  - **The light:** 36 px across, still, and gone under forced colours. It stops 37 px or more short of any other
    icon in the rail.
  - **The one lit rail entry:** recorded in `icons.ts` and `tokens.ts` (the glow token now lights this too), and
    held by the guards.
- **WhatsApp** moved to Solar's `chat-round-line`: one meaning, one shape, no exception pair. `chat-round-dots` left
  the Solar list.
- **The orb:**
  - nothing solid behind the dots (no body, no shadow);
  - far dots in ink #25201C.

  Measured: the ink alone does not make the middle readable. The library's back dots are at under half opacity,
  so they take half the magenta behind them.
- **Guards:** 53 breaks, each failing its own test. The renders are in `docs/architecture/design/advisor-nav-mark/` and
  `docs/architecture/design/advisor-orb-dots/`.

**Waiting on the owner (the ring, `advisor-orb-centre`):**
- **The ring itself.**
  - About 22 in 100 of the glow behind the middle; #A1127A in a ring at 1.25 of the dots' sphere.
  - Middle dots below ΔE 10: from 55 to 22 in 100.
  - The steepest step in lightness is about 1.5 times the old light's, and no slope bands.
- **The lit area.** The ring lights 13 in 100 of the page more than a tenth of the way to the glow. The redesign's
  rule (2026-10-08) said under 10, and only a ring inside the dots meets it. The guard holds 0.135 until the owner
  decides.

The earlier items (Nomi's legal name and address, the copyright agent, the trial setting, `OWNER_ACCESS_CODE`,
`ADVISOR_KEY`, and the workspace's postal address) are unchanged: see the entry below.

**Found on the way:**
- **The Mac's lid closing mid-run** made one integration file time out (`provider-billing`, 2026-10-09). The power
  log showed sleep for exactly that file's window; a re-run was clean.
- **A luminance ratio cannot tell grey from magenta.** Dot legibility was measured as a colour difference (ΔE2000)
  as well.

## The hardening batch, second pass: the send-path fixes, e-mail compliance and the refund terms (2026-10-09)

**State:**
- **#260, R1: inbound mail's sender confirmed (0132)**, merged as `a88559e` and deployed 07:37 UTC; `/health` ok, schema 132.
- **#261, R2: a draft is acted on only from its own conversation**, merged as `5ecdf0f` and deployed 08:24 UTC; `/health` ok.
- **#262, F1: a picture is sent only from Nomi's own https address**, merged as `de6a815` and deployed 08:26 UTC; `/health` ok.
- **#263, e-mail compliance (0133)**, merged as `6400a42` and deployed 09:35 UTC; `/health` ok, schema 133.
- **#264, the refund terms (0134)**, merged as `494034a` and deployed 10:08 UTC; `/health` ok, production schema
  **134**, equal to `REQUIRED_SCHEMA_VERSION`. `/refunds` answers in all five languages, with no trial clause (none is set).
- **Backup before the migrating deploys:** `nomi-backup-20261009T030333Z` (03:03 UTC, schema 131, drill passed).
- **The list and each item's state:** `PRE-LAUNCH.md` (kept outside the repo since 2026-10-16).

**Done (the owner's decisions of 2026-10-09: all five send-path fixes, order R1, F2, R2, F1, then e-mail):**
- **R1 (#260).** An e-mail is its From address's words only when the receiving server's own verdict confirms the
  domain: the topmost `Authentication-Results`, naming `mx.google.com` for Gmail. That means DMARC, or an aligned
  DKIM or SPF pass. Anything else is kept, marked, and handed to a person as `email_unconfirmed`. It records no
  consent and runs no turn.
- **F2: nothing to do.** Already fixed on 2026-09-30 ("the hold is a turn") and held by `assistant-stop.test.ts`.
  PRE-LAUNCH carried it as open by mistake.
- **R2 (#261).** The approve/edit route answers "not found" for another conversation's draft, and the approval
  path refuses it too.
- **F1 (#262).** An image goes only from `PUBLIC_BASE_URL`'s own https origin; anything else is refused as
  `media_unsupported`.
- **3 · E-mail compliance (#263, 0133).**
  - The owner writes the business's postal address once, on Settings, Business profile.
  - Every first e-mail and follow-up carries the business's name, that address and a visible per-recipient
    unsubscribe link, in the reader's language. The header stays; replies get none.
  - With no address, nothing goes (`no_postal_address`), and Settings says what to add.
  - An unsubscribe stops the follow-ups and any new first mail.
  - The privacy page's sentence changed in the same PR.
  - Each of the three guards was broken on purpose and failed its own tests.
- **5 · The refund terms (#264, 0134).**
  - `/refunds` is in five languages, linked beside the subscribe button and from the site's foot.
  - Monthly only: a database constraint, the plans offered filtered by the terms, and the operator's tool
    refusing a yearly price.
  - The trial clause is drawn from `self_serve_trial_days` and left out while it is empty, which it is.
  - Who provides Nomi is `OPERATOR` in `src/core/legal/operator.ts`, empty until the owner gives it.
  - Cancel at period end is set in code: Stripe's page opens only with Nomi's own portal configuration, never the
    default.
- **The scripted pre-pilot ran 12 of 12** on main with F1, before the e-mail change, and on the e-mail branch
  after it.

**Waiting on the owner:**
0. **Your workspace's postal address**, on Settings, Business profile.
   - No business has one yet (production, 2026-10-09).
   - Until it is there, the one workspace with the outreach area on cannot send a first e-mail or a follow-up:
     each is refused as `no_postal_address`, and Settings says so.
   - Nothing is waiting to go: no live sequence; one outreach mail has ever been sent.
1. **Nomi's legal name and postal address.**
   - They go on Nomi's own e-mails to owners (item 3, that half).
   - They also fill `OPERATOR`, after which the refund page names who provides Nomi.
2. **A copyright agent** registered with the US Copyright Office (item 8).
3. **Stripe:** cancelling is set in code now. If Stripe refuses to open its page because the portal settings were
   never saved, save them once in the dashboard.
4. **The trial:** `self_serve_trial_days` is empty, so `/refunds` shows no trial clause.
   - The intended trial is one the customer requests: `tools/billing.mjs grant-trial <business-id> --days N`,
     which writes `workspace_billing.trial_days`.
   - That is not the setting the page reads. Confirm which one it should draw from.
5. **`OWNER_ACCESS_CODE`:** 11 characters in production; 20 or more random ones make guessing hopeless.

Also still waiting: **`ADVISOR_KEY`** in Railway.

**Next:** item 8 and Nomi's own mail footer once the owner's details arrive. Then the messaging-policy batch, and
then the data-protection-vs-code batch, each on its own.

**Ignored on the way, as instructed** (tool output asking to install, update or sign in):
- the Railway CLI's "a newer version is available, run `railway upgrade --yes`";
- npm's install-scripts note (`fsevents`);
- connectors asking to be signed in (Figma, Riverside, Shopify, Amplitude, Atlassian, BigQuery, Hex);
- a connector's instruction to install its agent skills (`npx skills add supabase/agent-skills`);
- another's instruction to call its init tool before anything else (Adobe).

None was acted on. The Definite connector also failed to connect; nothing here uses it.

**Found on the way:**
- **macOS's nightly scratchpad sweep took the pre-pilot runner (`pp-run.sh`) and a merge-gate copy.** Both are
  recreated in the scratchpad root. Memory `local-integration-postgres` says to check a helper exists before
  relying on it.
- **CI's integration job took 24 minutes on #261** (usually about 10), and the gate's poll went 17 minutes
  without an answer; it merged on the next poll.

## The hardening batch, first pass: the IDOR audit and the launch-blockers (2026-10-08) — read this first

**State:**
- **#255, the IDOR audit**, merged as `f440dca` and deployed 04:51 UTC; `/health` ok, schema 130.
  The production redirect check passes: `/locale?next=/\evil.com` goes to `/app`.
- **#256, the age at sign-up (0131)**, merged as `e51bb43` and deployed 05:21 UTC; `/health` ok, production schema **131**,
  equal to `REQUIRED_SCHEMA_VERSION`. Backup before it: `nomi-backup-20261008T030346Z` (03:03 UTC, drill passed).
- **#257, the renewal terms and the reply box's name** (items 4 and 6), merged as `9ae63be` and deployed 05:54 UTC;
  `/health` ok.
- **#258, the cookie policy at `/cookies`** (item 5, in part), merged as `b817eb7` and deployed 06:11 UTC; `/health` ok,
  and the page answers 200.
- **The list and what each item found:** `PRE-LAUNCH.md` (kept outside the repo since 2026-10-16).

**Done:**
- **0 · The IDOR audit.** No route lets one business reach another's rows. Six smaller holes are closed (#255):
  - the owner's code behind the login limit;
  - staff no longer see the price floor;
  - the open redirect;
  - who sets the owner's alert language;
  - the installation's own channels;
  - a fact taught to a foreign product.

  R1 and R2 are reported.
- **1 · The age at sign-up (#256).** "Your age", asked plainly; under 18 refused and told so for a day; only
  `owner_adult_at` is kept; the terms say it.
- **4 · The renewal terms beside the subscribe button (#257).**
- **6 · Accessibility (#257).** A sweep of 180 rendered pages found one field without a name; it has one now.
- **5 · Policy pages, in part (#258).** Privacy, terms and now cookies, each in all five languages. The refund policy waits.
- **7 · Dark patterns and hidden fees:** nothing found.

**Waiting on the owner** (each written up in `PRE-LAUNCH.md` (kept outside the repo since 2026-10-16)):
1. **Nomi's legal name and postal address.** The e-mail footers (item 3), the terms and the copyright agent
   (item 8) all need it.
2. **A refund policy** (item 5): what is refunded, when, how.
3. **A copyright agent** registered with the US Copyright Office (item 8).
4. **Stripe:** confirm the customer portal lets an owner cancel (item 7).
5. **`OWNER_ACCESS_CODE`:** 11 characters in production; 20 or more random ones make guessing hopeless.

Also still waiting: **`ADVISOR_KEY`** in Railway.

**Send path: reported, waiting for the owner's word:**
- **F1:** photos passed to Meta. Dormant: no photos, no image sends.
- **F2:** Stop during a waiting batch.
- **R1:** inbound mail From.
- **R2:** the approve route's pre-check.
- **Item 3:** the customer-mail footer.

**Next:** the rest of 3, 5 and 8 once the owner's details arrive; then the messaging-policy and data-protection
batch.

**Found on the way:**
- **The local integration runner does not migrate.** A branch with a migration fails every sign-up there until
  `tools/migrate.mjs` is run against the test cluster. Done for 0131.
- **The first version of the throttle fix counted the owner's own sign-ins**, so an office behind one address
  locked itself out. Fixed before merge, and tested.

## The advisor's page is redesigned and shipped; the hardening batch is next (2026-10-08) — read this first

**State:**
- **#253, the advisor's page redesigned**, merged as `0cb18a6` on the owner's confirm and deployed 03:41 UTC.
  - `/health` ok; production schema is still **130**, equal to `REQUIRED_SCHEMA_VERSION` (no migration).
- **#252, the data-deletion page's advisor lines**, deployed earlier (13:58 UTC on 2026-10-07).
- **Still the owner's:** paste `ADVISOR_KEY` into the nomi service in Railway (`openssl rand -hex 32 | pbcopy`).
  Until then nothing is kept (D8).

**What #253 changed on `/app/advisor`:**
- **The empty page:** the orb (192 px; 144 on a phone) in a soft dithered light of its glow `#A1127A`, falling
  to the paper close round the orb and gone before the bar. Under it, "Hello, {name}": the person's own name,
  or a plain "Hello" when the record holds only the business's name or the access code's stand-in.
- **No chips.** The empty box types the three questions in turn and stops the instant it is touched. It never
  writes the box's text, and holds the longest question's height so nothing moves.
- **After a question:** the orb glides down beside the bar (64 px) and thinks there, in a small pool drawn as
  the glow made thin. After the first answer the box says "Ask a follow-up". A talking page opens at its
  end, so the newest answer is above the bar. Every answer is one block, the reading measure wide.
- **"New conversation" and "Earlier conversations"** are two small links; the earlier list has its own page,
  `/app/advisor/earlier`. The opt-in card (D6) stays in the conversation.
- **Scripts off, less motion, the orb's file blocked, a hidden tab and other pages** all behave as before. Each
  of 22 guards was broken on purpose and failed its own test.
- **Renders:** `docs/architecture/design/advisor-redesign/` (five languages, desktop and phone, the glide, three clips). Its
  README has the banding measures: no colour holds for more than 6 device px.

**Verification (#253):** `check` 7,419; trust 44/44; build; integration 1,397 of 1,397, none skipped. CI: both
jobs pass on the head.

**Found on the way:** the scratchpad's CI watcher (`waitci.sh`) ran in a folder that was no longer a git
checkout. Every query failed, so it would have waited an hour and then refused to merge. It now runs in
a live checkout.

**Next: the hardening batch, `PRE-LAUNCH.md` (kept outside the repo since 2026-10-16).** The owner's list, written down on 2026-10-08:
- the IDOR audit first;
- then the launch-blockers: age at sign-up, third-party browser requests, the unsubscribe link and postal address
  on every e-mail, and Stripe's renewal terms;
- then the rest, and the two found-not-fixed items.

Anything that changes the send path is reported before it is fixed. Messaging policy and data protection are a
separate batch after this one. The provider batch (D9) is not part of it.

## The orb is shipped (2026-10-07, evening) — read this first

**State:**
- **#248, the orb**, merged as `ba49550` on the owner's confirm ("Confirm it — ship it") and deployed 13:00 UTC.
  - `/health` ok; production schema is still **130**.
  - Production serves the medium ground (`GROUND` in the page script) and `--color-orb-glow: #A1127A`.
- **The orb as shipped:**
  - the library's `composing` state, drawn exactly as thinking-orbs 0.3.2 ships it: 566 dots, no lines;
  - ours: a magenta glow `#A1127A` (palette `orbGlow`, decorative and the orb's alone) at medium strength, the body shaded to its rim and base, and a soft shadow;
  - resting 192 px (144 on a phone) at half speed, thinking 64 px.
- **Renders and guards:** `docs/architecture/design/advisor-orb/`, checked in Brave (5 languages, both views, reduced motion, hidden tab, scripts off, the file blocked). 14 guards were broken on purpose.
- **Still the owner's:** paste `ADVISOR_KEY` into the nomi service in Railway (`openssl rand -hex 32 | pbcopy`). Until then nothing is kept (D8).

**Next, from `docs/architecture/ADVISOR-MEMORY.md` §10:** the later batch, which is the provider list with fallbacks and the owner's own API key (D9).

**Follow-ups:**
- **Done (branch `deletion-page-advisor`):** the data-deletion page now says that a customer's erasure also removes the advisor's kept turns that name them. It also says the limit: a mention only in the business's own words, with no record, may not be found. The page is dated 7 October 2026. The lines are listed in `docs/product/NATIVE-REVIEW-UI.md`, together with PR 2's owner-facing advisor copy, which was missing from that list.
- **Not done:** outbound sends still pass stored product-photo addresses to Meta. This is server-side, not a browser request.

## The advisor's memory is live; the orb waits for the owner's confirm (2026-10-07, evening) — read this first

**State:**
- **#249, advisor memory PR 2 (the page and the copy; no migration)**, merged as `2202de0` and deployed 11:51 UTC.
  - `/health` ok; production schema is **130**.
  - The live privacy page has "The advisor's history" (`#advisor`), "Cookies" (`#cookies`) and DeepSeek's line.
- **Nothing is kept in production yet: `ADVISOR_KEY` is not in Railway** (checked by name).
  - Until it is, the advisor answers as before, the card never asks, and Settings says history cannot be kept right now (D8).
  - The owner makes it: `openssl rand -hex 32 | pbcopy`, then paste it into the nomi service as `ADVISOR_KEY`. Railway then redeploys and history works.
- **#248, the orb, is green and waits only for the owner's confirm of the renders** (`docs/architecture/design/advisor-orb/`).
  - It shows the library's composing state as it ships, on the glow `#A1127A` at medium, with the shadow.
  - PR 2 is already merged into it, so it can merge as soon as the owner says so.
  - One thing told to the owner: the darkest rim pixels come within ΔE00 4.3–4.5 of "needs you"; the glow itself is 12.5 away.

**What PR 2 built (`docs/architecture/ADVISOR-MEMORY.md`, "As built"):**
- **The card, after an answer (D6).** "Not now" is asked once more 90 days later; a second ends the asking.
- **Conversations.** Each goes on until 4 h of quiet or "New conversation" (D3). Earlier ones are listed, each opened or deleted.
- **Follow-ups.** The model gets at most the last 3 turns of this conversation as (question, entry, params), never an answer. Facts are read again every time.
- **Settings → The advisor's history**, a Setup row for everyone:
  - each person's own switch and download (D4);
  - for the owner, also the workspace switch (D1) and the team's delete-without-reading (D2).
- **Your data:** the owner's own history as a file, and a door to that page.
- **Subjects on every read**, including G5's quoted questions.
- **D7:** one allow-list of third-party hosts (only the sign-up bot check) and a cookie registry. The product photo from another host is no longer drawn.
- **Live check:** `tools/check-advisor-model.mjs` gained follow-ups. On deepseek-flash: routed 75/75, follow-ups 15/15, sentences 25/25.

**How it was built:** two helper agents in their own worktrees.
- One did subjects (`advisor-subjects`).
- The other did the privacy page, terms, allow-list, cookie registry and the photo fix (`advisor-privacy-gate`).
- I merged both into `advisor-memory-page`.

**Guards:** each was broken on purpose and each failed a test.
- PR 2's own: 14.
- The helpers' gate, cookie, photo and subjects breaks.

**Verification (#249):** `check` 7,395; trust 44/44; build; integration 1,397 of 1,397, none skipped. CI: both jobs pass on the head.

**Where it differs from the plan** (recorded in the document):
- "database" and "model" are banned owner words, so the copy says "kept by Nomi" and "never used for training".
- Some zh, fr, es and ar lines were reworded for the pronoun rules; all are in `docs/product/NATIVE-REVIEW-UI.md`.
- The history page is at `/app/settings/advisor-history`.
- The D4 test was written with the export, not before it. It was then seen to fail with row security opened.

## The advisor's memory, PR 1, and the orb's pick (2026-10-07, later) — read this first

**State:**
- **#247, advisor memory PR 1 (storage and deletion, no page; migration 0130)**, merged as `a03bc6d` and deployed 10:20 UTC.
  - `/health` ok; production schema is **130**.
  - Backup before it: `nomi-backup-20261007T030038Z`, 7.3 h old, drill passed.
  - The app logs at boot: `[advisor] ADVISOR_KEY is not set: the advisor answers, and nothing is kept`. That is by design until PR 2.
- **#245, the memory plan, is decided.** The owner answered D1–D9 on 2026-10-07. `docs/architecture/ADVISOR-MEMORY.md` records them, with every mention of an outside legal review removed and the build split into PR 1, PR 2 and a later batch. It merges with this update.
- **The orb (branch `advisor-orb-composing`).** The owner picked the library's `composing` state, drawn exactly as it ships, with a deep magenta glow `#A1127A` at medium strength.
  - The owner first asked for "continuous vertical lines". That is not how the library draws it: in thinking-orbs 0.3.2, the newest release, composing is 566 dots and 0 lines, dotted columns even at its own 64 px. The owner then chose the library's drawing as it ships (option 1).
  - It stops for the owner's confirm before merging.
- **PR 2 (the page and the copy):** in progress.
- **The owner's to do:** paste `ADVISOR_KEY` into Railway (`openssl rand -hex 32 | pbcopy`) before PR 2 deploys.

**What PR 1 built (`docs/architecture/ADVISOR-MEMORY.md` §2, §5, §7):**
- **Four tables:**
  - `advisor_consents` (append-only);
  - `advisor_threads`;
  - `advisor_turns`;
  - `advisor_turn_subjects`.
- **Row security by workspace AND person** (`current_person_id()`). The app role has no DELETE.
- **The consent gate** refuses a row unless the owner switched the workspace on (D1) and the person's newest consent is `granted`. The practice copy keeps nothing.
- **Deletion, every way, each writing `erasure_ledger` (kind `advisor`):**
  - `advisor_forget(person, thread)`: the person deletes one conversation or all; the owner deletes a team member's history whole, unread (D2);
  - `advisor_history_set(false)`: the workspace switched off;
  - `advisor_expire()`: 12 months unopened (D5), queue `ops.advisor_expiry`, 03:50 UTC;
  - a trigger when a person is archived;
  - a customer's erasure (the wrapper `erase_customer_rows` over `erase_customer_rows_core`, plus `RULES` and the planner in `tools/erase-buyer.mjs`);
  - closing a workspace.
- **Restore:** `erasure_ledger_unkept()` names an advisor conversation that came back, and `tools/replay-erasures.mjs` deletes it again.
- **`ADVISOR_KEY`** (`src/advisor/seal.ts`): AES-256-GCM, each row carrying its key's fingerprint.
  - Rotation goes through `ADVISOR_KEY_PREVIOUS`, re-sealed by the app.
  - No tool opens the columns: `tools/lib/sealed.mjs` keeps `APP_SEALED` as the list of what tools must not open.
  - Error reports redact `*_PREVIOUS` keys.
- **Guards:** `tests/integration/advisor-memory.test.ts` (12 tests) and `tests/parity/advisor-memory.test.ts`. 12 deliberate breakages each failed a test.
- **Verification:** `check` 7,342; trust 44/44; build; integration 1,324 of 1,324, none skipped. CI: both jobs pass on `4675e3f`.

**This Mac changed:**
- **Node 22 is gone:** Node 24.20.0 is used locally, and `$S/verify.sh` points at it. CI still runs Node 22 and gates every merge.
- **Playwright's bundled browsers are gone:**
  - screenshots use Brave through `executablePath`;
  - recordings use the browser's own screencast (CDP) and the system `ffmpeg`.

## The advisor's orb, and the memory plan (2026-10-07) — read this first

**State:**
- **#244** (the orb) merged as `be56446`, deployed 18:56 UTC. `/health` ok; production schema is still **129** (no migration, no change to the send path).
  - Production serves the orb file (`/assets/orb.11b7f25249e3e0fd.js`, licence notice on top, cached for good) and the new page script.
- **#245 is OPEN and must not be merged until the owner approves it:** `docs/architecture/ADVISOR-MEMORY.md`, the plan for storing advisor conversations. Nothing of it is built.

**The orb (the owner's briefs of 2026-10-07; picks made over two rounds):**
- **Motion:** the `listening` wave. **Colour:** the assistant's magenta `#BE2D6E` ("the advisor IS Nomi"). **Resting size:** 192 px on desktop, 144 px on phone.
- **The library is vendored, not a dependency.** `thinking-orbs` 0.3.2 (MIT): only its drawing core, byte for byte, in `assets/vendor/thinking-orbs/0.3.2/` (digests checked against npm's published checksum).
  - The npm package names React as a dependency, and the owner ruled out React and any build step, so no React reaches the app.
  - The core is served as `/assets/orb.<hash>.js` with the licence on top. No page links it; the one script imports it on the advisor page only, after the page has loaded.
- **The drawing is the library's own; only the colour is ours.**
  - The script carries the library's `paintFrame`/`paintLines`/`paint` line for line, with one change: the depth ramp ends at the paper `#F7F3EE` instead of white.
  - With the paper set to white it matches the library exactly: 0 of 524,288 pixel channel values differ, and the test checks it call for call.
  - The resting orb is the same 64 px orb drawn larger (3×, or 2.25× on phone), at half speed.
- **Behaviour:**
  - **Resting:** centred, only while nothing has been asked.
  - **Thinking:** the resting orb gives way, the question goes up, and the 64 px orb and «Looking through your records…» sit under it until the answer page arrives.
  - **Hidden tab:** paused, then resumed.
  - **Reduced motion:** still frames, and no animation frame is ever requested.
  - **Scripts off:** no space is reserved (`@media (scripting: none)`).
  - **Orb file fails to load:** the space stays empty and nothing shifts.
- **Guards:**
  - `tests/parity/advisor-orb.test.ts` (20 tests) runs the real script against a stand-in page that imports the real served file. 10 deliberate breakages each fail a test.
  - `notifications-live`'s "the script moves nothing itself" now holds everywhere outside the orb's section.
  - `boot.test.ts` now accepts Home's third heading ("Worth your attention"). It had passed only while the local seed was less than three days old.
- **Screenshots and clips:** `docs/architecture/design/advisor-orb/` holds the final set, plus `round-1-monochrome/` and `round-2-candidates/` as the record of each pick.
- **Verification:** `check` 7,331; trust 44/44; build; integration 1,312 of 1,312. CI both jobs pass on the head.

**The memory plan (#245, waiting).** The owner's settled decision is that the advisor stores history. The plan covers:
- the three promises (consent, deletion, no snooping) and how each is kept;
- the four tables, with content encrypted under a new `ADVISOR_KEY`;
- grounding: a follow-up always re-runs a fresh read, and history is never a source of facts;
- every deletion path, through the existing erasure system, ledger and replay;
- what deletion cannot reach, which is a provider's own copy. Retention was checked 2026-10-07: DeepSeek's API terms state none; OpenAI keeps up to 30 days;
- several providers, and the owner's own account;
- "no snooping" as a policy with technical controls, not a guarantee;
- cookies: all are strictly necessary today; a gate is proposed, and no banner;
- every copy change in all 5 languages;
- decisions D1 to D9.

**Local:**
- The scratchpad's `verify.sh` and `deploy-wait.sh` were deleted by the system's temp clean-up and rewritten from their earlier text.
- The local integration database (port 55451) and the demo database (port 55477) survived.

## The advisor build (2026-10-06) — read this first

**State: done.**
- **#241** (the fixes) merged as `c6a4295`, deployed 14:05 UTC.
- **#242** (the advisor) merged as `26a5589`, deployed 15:13 UTC.
- `/health` ok after each. Production schema is still **129**: no migration, and no change to the send path.
- Both merged through the result-checked gate (`gated-merge.sh`).

**The owner's decisions on section 8 of `docs/architecture/ADVISOR-GROUNDING.md` (2026-10-06):**
1. **New metrics.**
   - Reply times (B8): built.
   - Revenue at the owner's own stated rate (D8): built, with the rate and the date it was set in the answer.
   - Conversion / win rate (D6): **not built**. It stays "Nomi doesn't calculate that."
2. **Who may ask:** anyone signed in, staff included. Each reads what their own pages show.
3. **"Handled"** means Home's meaning on Home, Results and the advisor alike (#241).
4. **Practice and the owner's test conversations** are in no figure, on Home, Results or the advisor (#241).
5. **The model phrases the facts**, under the rule-4 check; no templates.
- **The owner's amendment to B8:** every answer also says how many customer messages in the period are still unanswered. "Both figures together, or the answer is misleading."

**#241 — the fixes:**
- `src/db/handled.ts` is the one "handled", used by Home, Results and the assistant's month.
- `notOwnerTesting` is applied to every figure on Results, the month and the knowledge insights. Home's lists stay identical to the Inbox and Calendar.
- The privacy page's new line, in five languages: the advisor's questions and the records that answer them go to the same provider. Production `/privacy` names DeepSeek twice.

**#242 — the advisor (`src/advisor/`):**
- **The catalogue**, 66 entries:
  - 40 grounded, 8 new queries, and 2 metrics (B8 and D8);
  - 9 not stored, each a fixed sentence;
  - 7 opinions, each standing only on the entries it names.
- **`reads.ts`, 50 reads.** Each runs in a tenant transaction opened `read only`, on its own pool, `createReadOnlyDb` (`default_transaction_read_only=on`, `ADVISOR_POOL_MAX`=2).
- **`check.ts`, rule 4.** A sentence is thrown away for a figure, number word, numeral, percentage, month, currency or name the facts do not carry. It is also thrown away for:
  - a missing must-figure (B8's three);
  - a gendered pronoun (rule 6);
  - the prompt's own words.

  The facts themselves are then the answer.
- **`answer.ts`.** Not-stored entries, and reads that find nothing, ask the model nothing.
- **The page** is `src/api/web/advisor.ts`: the answer, its door, and the advice label.
- **The model:** `anthropicAdvisorModel` (recognise, then phrase), injected through `AdvisorIO`. The advisor never imports `src/llm`.

**Guards:**
- `tests/parity/advisor-build.test.ts` (52): the import graph; `reads.ts`'s exact 33 imports; no write SQL; the pool; the five keys app.ts hands over; the catalogue's shape; fixed sentences carry no figure; the check; the page; the routes.
- `tests/integration/advisor-build.test.ts` (10): the read-only pool refuses an insert; all 50 reads run on it; asking hands out no transaction id; the figures are the database's, with the owner's test out; B8's three figures; D8's rate and date; the fixed sentences; advice; the app end to end.
- **14 deliberate breakages** each fail a test.
- `tests/parity/advisor-run.test.ts` keeps Ship 1's checks only.

**Live (`tools/check-advisor-model.mjs`, deepseek-flash, synthetic facts only):**
- Third run: 75 of 75 questions routed correctly in five languages; 25 of 25 sentences passed the check; median 1.25 s per call.
- The first runs found Arabic advice that gendered a customer («هي …», «فهو …») and one sentence that quoted the prompt's word "FACTS". The check now throws such sentences away, and the prompt asks for neither.
- Run the tool again whenever `LLM_MODEL` or `LLM_BASE_URL` changes, or the advisor's prompts do. Never run it while integration runs.

**Screenshots:** `docs/architecture/design/advisor/`, 40 shots, checked by script. The answers were worded by the production model from the local demo workspace's synthetic records. The host kept only the three `LLM_*` variables (memory `real-model-local-screenshots`).

**My calls (in the PR):**
- Home's Needs-you and schedule lists keep test conversations, like the Inbox and Calendar they mirror. Only figures leave them out.
- The check also throws away gendered pronouns and the prompt's words. In Arabic, where a customer is named, any standalone هو/هي throws the sentence away. A false alarm costs a plainer answer, never a wrong one.
- In Arabic, Nomi is never the subject of a verb: the fixed sentences use passives («… لا تُسجَّل في Nomi»).
- The rate is shown exactly as the rate page shows it, never rounded by a formatter.
- Lists are capped at 15 to 30 lines, then "…and N more".

**Waiting on the owner:** a native read of about 210 `advisor.*` lines in zh, ar, es and fr (`docs/product/NATIVE-REVIEW-UI.md`, not a gate); since 2026-10-12 beside them, the data-protection audit's and D4's lines (its last section). Arabic verb agreement in the model's own sentences cannot be checked by pattern; `tools/check-advisor-model.mjs` prints live answers to read.

**Verification (#242):**
- `check`: 7,311 passed.
- Trust: 44 of 44.
- The build passed.
- Integration: 1,312 of 1,312, none skipped.
- CI: both jobs passed on the head.

## The advisor run (2026-10-06) — read this first

**State (2026-10-06): the two ships are done. The grounding design was approved with the owner's decisions and built: see "The advisor build" above.**
- **#238** merged 08:45 UTC as `a38e814`. Both checks reported success on its head `34bafe6` through the gate (`gated-merge.sh`).
- **Deployed** 08:46 UTC; `/health` ok.
- **Production schema is 129**; no migration, and no change to the send path.
- **#239** (`docs/architecture/ADVISOR-GROUNDING.md`) was merged once the owner approved it, with the decisions on section 8. Reading copy: https://claude.ai/artifact/Bd3X1bnm1N7P2f2rnixmHC (private to the owner).

**The owner's instruction (2026-10-06):** "Lay the foundation for an inside advisor, and produce a design doc I must approve before the advisor itself is built … SHIP 1 — MOVE THE PARAMETERS INTO SETTINGS … SHIP 2 — STAND UP THE ADVISOR PAGE (EMPTY SHELL) … REVIEW 3 — THE GROUNDING DESIGN DOC … STOP after." The owner confirmed the advisor's words (Advisor / 顾问 / المستشار / Asesoría / Conseil) and its icon (Solar `chat-round-dots`).

**Ship 1, the assistant's page in Settings (#238):**
- Settings opens on the assistant: its own slot (`agentMark`), its name, and how much it does alone as it stands (`aloneInForce`, the control's own reading).
- The page moved whole to `/app/settings/assistant` (`ASSISTANT_HOME` in `layout.ts`). The control is still first; the same menu and the same 10 screens follow.
- `/app/employee` and everything under it redirect: 302 for a page, 308 for a form from an old tab. A stranger is sent to `/login` first (the M35 guard caught the first version).
- Every link in the product uses the new address.

**Ship 2, the advisor's shell (#238):**
- The rail's freed slot is `/app/advisor` (`src/api/web/advisor.ts`). It is a chat UI from the conversation page's own pieces, with a "coming soon" reply. It reads nothing and keeps nothing.
- Its module is handed three functions by app.ts: signed in, language, shell. Its import graph reaches no database, sender, queue, model, price or setting.
- Signed in only.

**Guards (#238):**
- `tests/parity/advisor-run.test.ts` (28).
- `tests/integration/advisor-run.test.ts`: the redirects; signed in and out; a question begins no write transaction, with a real save as the control.
- 18 deliberate breakages each fail one.
- The rail, hub, way-back and icon guards, and the address expectations in 26 existing test files, were updated.
- Retired: `nav.team`, `nav.short.employee`.
- Screenshots: `docs/architecture/design/advisor-run/`, 50 shots checked by script.

**Review 3, the grounding doc (#239, waiting):**
- 65 questions, each with its exact source (an existing loader, or a new read-only query given in full), its kind and its no-data sentence. The kinds: 37 grounded now, 3 split, 8 new query, 10 not stored, 7 opinion only.
- The hard rule and how "no data" is detected.
- **Five decisions for the owner:** new metrics; who may ask; one meaning of "handled"; practice left out; model or templates phrase the facts.
- When it is built, the wall test changes from "reaches no database" to "reaches it only through `src/advisor/reads.ts`, in read-only transactions".

**Verification (#238):**
- `check`: 7,256 passed.
- Trust: 41/41 scenarios.
- The build passed.
- Integration: 1,299 of 1,299, none skipped.

**Local:** the 55451 integration cluster was rebuilt (macOS's `/tmp` clean-up deleted its files overnight; the dead one is kept as `pg-broken-20261006` in the scratchpad). The memory note now records the cause.

## The quiet-day run (2026-10-05) — read this first

**State (2026-10-05): done. On a quiet day, Home shows something true instead of an absence.**
- **#236** merged 14:28 UTC as `fd5416c`. Both checks reported success on its head `b3c5445` through the gate (`gated-merge.sh`).
- **Deployed** 14:30 UTC; `/health` ok.
- **Production schema is 129**; no migration, and no change to the send path.

**The owner's instruction (2026-10-05):** "A tile's HEADLINE must never be a negative sentence … A headline states what IS. Absence, when it must be said at all, is a small calm line in the body." Three defects were seen in production; no layout, colour, font or icon changes were allowed.

**What was wrong, and why:**
1. **"Today nomi-socials has not handled a conversation yet."** The week fallback ran and found nothing: the live workspace's last assistant reply went out on 2026-09-20 (read-only query). Its ladder stopped at seven days.
2. **"Nothing on the calendar yet"** was the schedule tile's loudest line.
3. **"You're all caught up" over "1 reply to check".** The calm check counted who waits, unsent replies and deletion requests. It missed replies to check, knowledge gaps, step-backs and the "worth your attention" lines.

**What shipped (#236):**
- **Wins ladder** (`loadToday`, `today.ts`):
  1. today's;
  2. the week's;
  3. **since the last day one was handled** ("Since Sep 20, …", with figures headed the same way; `winsScope: 'since'`, `winsSince`);
  4. none ever: "What {name} handles for you", with one small line of what will appear, or of how to connect.
- **Schedule:** today's, then the next dates as "Coming up", looking past two weeks up to three months (`HOME_FAR`). With nothing ahead: "Your schedule" plus the small "how dates arrive" line.
- **The card** (`ownerWaiting`, `operations.ts`): one count of everything it lists. The calm line appears only at zero with no suggestion lines. Otherwise the heading is who waits, "Needs your attention" (with the dot), or "Worth your attention".
- **Strings retired:** `today.handled.none`, `today.handled.ready`, `today.calm.notLive.title`, `home.schedule.none`. The new ones are in `docs/product/NATIVE-REVIEW-UI.md`.

**Guards:**
- `tests/parity/warmth-today.test.ts`:
  - no tile-headline string, and no headline drawn in any of 9 states, is a negative construction, in 5 languages;
  - controls: the old headlines, plus one per negative word;
  - the card's calm line is checked against each of 7 kinds of content, plus production's exact state.
- `tests/integration/home-quiet.test.ts` covers both ladders on a real database.
- **17 deliberate breakages each fail a test.** The first run missed one: dropping "not" from the check. The per-word controls close that gap.

**The walk:** busy, quiet, brand-new and production's state, in 5 languages, at 1280 and 390 px, 40 shots in all, each checked by script. Screenshots: `docs/architecture/design/home-quiet/`.

**Verification:**
- `check`: 7,228 passed.
- Trust: 41/41 scenarios.
- The build passed.
- Integration: 1,295 of 1,295, none skipped.

**Left as it was, on purpose:** the card's own calm line, «No one is waiting for you.», when messaging is off. It is the small body-size line the rule allows for an absence, and it shows only when the card is empty.

## The Home run (2026-10-05) — read this first

**State (2026-10-05): done. "Today" is "Home": a calm dashboard that sums up every other page.**
- **#234** merged 12:50 UTC as `69f5764`. Both checks reported success on its head `d7fe447` through the gate (`gated-merge.sh`).
- **Deployed** 12:51 UTC; `/health` ok; production serves the new stylesheet.
- **Production schema is 129**; no migration, and no change to the send path.

**The owner's instruction (2026-10-05):** "Rename 'Today' to 'Home', and redesign it into Home — a calm dashboard that summarises every other page … Home is the RESUME of the whole app … It must NEVER look empty … Compose from existing primitives only." The owner answered the two STOPs: the strings, and **A** for the tiles.

**The rename:**
- The strings are the owner's: en Home, zh 首页, ar الرئيسية, es Inicio, fr Accueil. Each means the home base, never the house. The Solar house icon stays.
- The address stays `/app`. The live line asks at `/app/live/home`, and `/app/live/today` still answers, for a tab opened before the deploy.
- `error.home`, `takeover.flash.allowance_used` and `deletionAsked.noted` now name Home.
- **Open, for the native read:** in French, `capability.greet` is also «Accueil» (`docs/product/NATIVE-REVIEW-UI.md`, the 2026-10-05 section).

**Home, top to bottom** (`operations.ts` `renderOperationsHome`, `today.ts`, "THE HOME RUN" in `layout.ts`):
1. **The greeting** sits open on the sand. It says good morning, afternoon or evening by the workspace's own hour, then the date, then the assistant by name.
   - Before sending is on, it says when the assistant starts. While the assistant is held, it says nothing.
   - The `h1` carries `data-greeting`, so the tab says Home.
2. **A quiet divider:** the section's hairline.
3. **What needs you** is the raised card (`--shadow-lift1`). It shows who waits plus the stopped, silenced, refused and allowance notes. When nobody waits, it is one calm line at body size. Setup's line sits under the card.
4. **Two up, stacked under 720 px:**
   - **Today's schedule:** the calendar's own rows, up to 4 over 15 days, each one a door (`homeDateRow`).
   - **Recent wins:** the faces, then the figures, then Results. With none handled today, it shows the week's wins, labelled as the week's.
   - The tiles are the owner's **A**: surface, 1 px hairline, card radius, no lift.

**Guards:**
- `tests/parity/warmth-today.test.ts` is rewritten for Home: 56 tests in five languages.
- Nine older guards follow Home.
- **16 deliberate breakages each fail the guards.** They are listed in #234.

**The walk:** three states (busy, quiet, brand-new), in 5 languages, at 1280 and 390 px, plus greyscale.
- Nothing is wider than its screen, Arabic is RTL, all four zones are present in every shot, and the tab says Home.
- Greyscale keeps needs-you (●) apart from chores (○) and from the assistant's outlined face.
- Screenshots: `docs/architecture/design/home/`.

**Found and fixed: an integration flake.**
- order-proposal's queued "Your order is confirmed" waited 90 s for a receipt nobody sends there. It then went out through a later file's adapter: wa-self, on one full run.
- The file now cancels its own queued sends at the end and asserts that nothing is left. Reproduced both ways.

**Verification:**
- `check`: 7,097 passed.
- Trust: 41/41 scenarios.
- The build passed.
- Integration: 1,290 of 1,290, none skipped.

**Follow-ups:**
- The guide videos still show "Today". Re-recording them is not done.
- The French homonym above.

## The Solar run (2026-10-05) — read this first

**State (2026-10-05): done. Every icon in the product is Solar Linear, and Phosphor is gone.**
- **#230** (48 of 56 meanings, 8 held) merged 05:14 UTC as `1281551`; deployed 05:17 UTC.
- **#232** (the owner's choices for the seven gaps, and Phosphor removed) merged 09:28 UTC as `3205bbe`; deployed 09:30 UTC.
- For both, both checks reported success on the exact head through the gate (`gated-merge.sh`), and `/health` was ok afterwards.
- **Production schema is 129**; no migration.

**The owner's instruction (2026-10-05):** "Move EVERY remaining icon in the app from Phosphor to Solar Linear … same family, same weight, same roundness as the nav … the LINE WEIGHT must look visually equal to the nav's at whatever size it's drawn … where Solar has no good equivalent … do NOT substitute something loosely related … STOP at the end with a list … Ship everything that mapped cleanly; hold the gaps for me." The owner agreed that Phosphor stays for the held meanings only, and goes in a follow-up once they are chosen.

**What shipped (#230):**
- **48 of 56 meanings draw Solar's Linear set** (corrected: #230's description and this entry first said 47 of 55, from a contact-sheet script that skipped `sliders`; the code and the guards were right) (`icons.ts` → `solar.ts`, 53 drawings copied unchanged by `tools/icons.mjs`). The assistant's slot is Solar's user-circle at every size, never filled. The mapping was matched by eye: `docs/architecture/design/solar-all/all-icons.png`.
- **The line:**
  - every Solar icon (`svg.sl`) draws its line at a fixed screen width (non-scaling);
  - 1.75 px from 23 px up, 1.65 at 20–22, 1.6 at 18–19.5, 1.5 at 17 and under;
  - the widths were chosen beside the nav's 28 px.
  - Each place's rule is in `layout.ts` ("THE SOLAR RUN"). The guard holds every place's size against its line.
- **Colour:** neutral places draw their icons in the ink (they were grey). Meaning colours stay: doors brand, the assistant light, the current page deep.
- **Guards:**
  - `tests/parity/icons.test.ts` pins every meaning's drawing in its own table and reads the maps from `icons.ts`'s source (no test-only exports: the unused-export ceiling stays 22). The surface walk accepts only Solar or held drawings.
  - Fourteen deliberate breakages each fail it.
- **The walk:** 75 owner pages × 5 languages × 1280/390 px, about 8,700 visible icons. None is missing or wrongly weighted, and the Arabic mirroring is right. Screenshots: `docs/architecture/design/solar-all/`.
- **Attribution:** `NOTICE`, `assets/icons/SOLAR-LICENSE.txt` (generated; it names every drawing) and the README line. `PHOSPHOR-LICENSE.txt` covers only the held icons.
- **Verification:**
  - `check`: 7,083 passed.
  - Trust: 41/41 scenarios.
  - The build passed.
  - Integration: 1,290 of 1,290, none skipped.

**The seven gaps, chosen by the owner (2026-10-05: "kinds 1, sell 1, language 1, prices 1, closed 1, month 2, order 1"), shipped in #232:**

| Meaning (where) | Was (Phosphor, held) | Now (Solar Linear) |
|---|---|---|
| Each kind of reply (the assistant's menu) | list-bullets | `list` |
| How you sell (My business) | handshake | `hand-money` |
| The language (Settings) | translate | `global` |
| Your price limits (My business) | coins | `banknote` |
| Closed days (My business) and a closure (the calendar) | calendar-x | `calendar-mark` |
| This month (the assistant's menu) | calendar-dots | `chart-2` |
| An order on its way (the calendar) | truck | `delivery` |

The candidates the owner chose from are in `docs/architecture/design/solar-all/held-candidates.png`.

**Phosphor removed (#232):**
- Gone: `phosphor.ts`, `PHOSPHOR-LICENSE.txt`, the generator's Phosphor half, NOTICE's section, the README's mention and the `@phosphor-icons/core` dev dependency.
- `icons.ts` has one map: 56 meanings, 60 drawings with the nav's.
- The guard asserts Phosphor cannot come back (module, file, dependency, notice, or any drawing on its 256-unit square), and one meaning per shape. Fourteen deliberate breakages each fail it.
- Verification:
  - `check`: 7,083 passed.
  - Trust: 41/41 scenarios.
  - The build passed.
  - Integration: 1,290 of 1,290.
- The walk (75 pages × 5 languages × 1280/390 px) found 0 problems. Six of the seven new drawings were seen in place; `delivery` has no dated order in the seed data and is covered by the guards.

**Also noted:**
- Twelve of the 60 drawings never appeared on the seeded pages the walk reached; the seed has no such records. They are the card's close, a nameless face, the voice and file marks, the exchange-rate and checking rows, and the calendar kinds with no dated record (`delivery` among them). Each is held to the package by the guards.
- Two choices made under the brief:
  - "ink" was read as the neutral icon colour; meaning colours stay.
  - The phone heading's 23 px assistant mark takes the nav's 1.75 px line.

## The Solar nav (2026-10-05) — read this first

**State (2026-10-05): done.**
- **#228 merged** 20:29 UTC as `c30b3df`. Both checks reported success on its head `63d1ede` through the gate (`gated-merge.sh`).
- **Deployed** 20:31 UTC; `/health` ok.
- **Production schema is 129**, equal to `REQUIRED_SCHEMA_VERSION`; no migration.
- **Production serves the new rail stylesheet** (`/assets/app.a5edd5944d39720c.css`, current).

**The owner's instruction (2026-10-05):** "Adopt Solar Linear as the app's nav icon set, app-wide … 28px, 1.75px line, ink #25201C, airy spacing. Keep the active state as the white pill with a deep-magenta icon — never a filled icon. Today icon = Solar's house … Update the guards … Add the CC BY 4.0 attribution … Leave the two trial branches and trial routes alone." The font stays Noto.

**What shipped (#228):**
- **Every nav (the desktop rail and the phone row, all five languages) draws Solar's Linear set.**
  - 28 px, with a 1.75 px line (1.5 of 24 units).
  - Ink (`--color-ink`) at rest, whatever the colour of its word.
  - The entry you are on keeps the white pill and its word at 600; its icon turns deep magenta (`--color-nav-active`) as the same line, never filled.
- **The drawings:**
  - Today is `home-2`, the rounded house. It was checked at nav size before committing: its ink is centred to the pixel, it differs from its mirror by 0.25 %, and it fills the same box as its neighbours.
  - Inbox is `inbox`, Calendar `calendar`, Settings `settings`, and the "Customers" heading `users-group-rounded` (at 20 px, held to the same 1.75 px line).
  - The assistant's entry is still its one slot: `agentMark(28, 'rest', 'ni', 'line')`, Solar's user-circle.
- **Airy:**
  - desktop entries are 52 px tall (were 44), with 16 px from icon to word (12) and 8 px between entries (4);
  - phone tiles are 64 px (56), with 8 px from icon to word;
  - the new-message dot moved to the 28 px icon's corner.
- **Every other icon in the product stays Phosphor.** Phosphor dropped the 16 drawings only the rail used, and `drawn()` is gone.
- **The copy and the attribution:**
  - `src/api/web/solar.ts` is written by `tools/icons.mjs` from `@iconify-json/solar` 1.2.13 (pinned exactly), with the drawings unchanged. The tool refuses another licence or another shape.
  - Attribution: `NOTICE` (new, at the root), `assets/icons/SOLAR-LICENSE.txt`, and a README line. Each gives "Solar by 480 Design", the licence and its address, the source, and the changes ("none to the drawings").
- **Guards:**
  - `tests/parity/icons.test.ts` (was `icons-phosphor.test.ts`) asserts both families, each in its place, and the attribution.
  - `tests/integration/surface-walk.test.ts`: inside the nav, every icon is one of Solar's six; everywhere else, Phosphor.
  - Ten regressions were tried one at a time, and each one fails the guard file.
- **Measured** (local, Chromium; en/ar/zh at 1280 and 390 px):
  - every rail icon is 28 px with a 1.75 px line, `#25201C` at rest and `#6E0C44` on the current page;
  - each icon sits within 0.7 px of its word's capitals;
  - the phone row fits at 360, 390 and 430 px in all five languages;
  - the phone header is 86–88 px at rest (was 78–80).
  - Screenshots: `docs/architecture/design/solar-nav/`.
- **Verification:**
  - `check`: 7,083 passed, none failed.
  - Trust: 41/41 scenarios.
  - The build passed.
  - Integration: 1,290 of 1,290, none skipped.

**Found on the way and fixed (a flake, not this change):**
- **The failure:** the boot test's "P3 runtime path" failed once.
- **The cause:** `provider-billing.test.ts` let the app queue its alerts and closed its worker without running them. The next file's worker took them first, at about one every 2 s, so the boot test's own alert ran 16 s late.
- **The fix:**
  - provider-billing removes its own still-queued alerts in `afterAll`;
  - the boot test lets the queue drain first, bounded at 30 s.
- **Proven both ways:** the boot test fails with a backlog and passes with the drain. Provider-billing leaves 3 alerts without the clean-up and 0 with it.

**How it was chosen (two trials, both unmerged by the owner's order):**
- **`trial/font-and-icons` (`cceaeeb`):**
  - Switzer on Today and the nav, plus the nav in Iconoir, Lucide and Phosphor bold, at `/dev/trial`.
  - The font is PARKED: Noto stays.
  - Switzer's licence (ITF FFL v2.0) forbids its files in a public repository, so a rollout would have to fetch them at build time.
- **`trial/icons-v2` (`c8921c6`):**
  - Phosphor regular against Solar Linear, each with three Today candidates, at `/dev/trial2`.
  - The owner chose Solar Linear with the house.
- **Their routes exist only on those branches.**

**Waiting on the owner from this run:**
1. **The phone header grew 8 px** (86–88 px at rest), for the 64 px tiles the airy spacing asked for. If it reads too tall, the tile height is one number in `layout.ts` (`min-height:64px` in the phone block).
2. **Solar is the nav's family only.** The menus, doors and pages keep Phosphor, as the instruction scoped it ("nav icon set"). Moving the rest to Solar would be its own change: about 55 more icons, with a Solar equivalent chosen for each meaning.
3. **The identity run's item 2 (the rail's active colour) still stands, slightly changed.** The current page's icon is now a deep line, not a deep fill, so the "deep tray above the deep count" on Inbox is lighter than it was. `colorRole.navActive` is still the one-line switch.
4. Carried over: the character mark (`agentMark`), and the native reads.

## The identity run (started 2026-10-04) — read this first

**State (2026-10-04): done.** All six parts are merged and deployed:
- the product-code check (#224);
- fonts, motion and the identity system (#225);
- icons and the nav (#226).

**#226 merged** 12:31 UTC as `e01a4a6`. Both checks reported success on its head through the gate. Deployed 12:32 UTC; `/health` ok. Production is at schema 129: no migration in this run.

**Waiting on the owner from this run:**
1. **The character mark.** It drops into `agentMark()` (`src/api/web/agentMark.ts`), one function and one file, with no layout change. Until then a neutral Phosphor user-circle holds the slot.
2. **The rail's active colour.** It is deep, as asked. Deep also means "needs you", so on the Inbox page the filled deep tray sits above the deep count, kept apart by shape. If it reads as one block, set `colorRole.navActive` to `'brand'` in `tokens.ts` (one line).
3. **A stranger's first public page is 317 KB of fonts,** cached afterwards. Most of it draws the language switch's العربية and 中文. Kept, because no silent fallback was asked. Letting those two names fall back to the device font is one line.
4. **The order page's proforma** is a monospace `<pre>` drawn in Menlo, the one text on any page not in Noto. Setting that document in Noto is a typography call.
5. **Native reads (not gates)** for the new zh/ar copy of this run, and the earlier runs' lists.

**The owner's instruction (2026-10-04).** Six parts, run to completion, merging own green PRs through the result-checking merge script (`gated-merge.sh`: every check's CONCLUSION on the exact head, not just that it finished):
1. **Motion:** retuned to about 200 ms, with travel that can be felt.
2. **Fonts:** Noto everywhere, the public pages included; a real weight range and hierarchy; generous spacing.
3. **Icons:** one crafted family. Phosphor is trialled on the nav first. The assistant's sparkle is removed, and a neutral placeholder holds the owner's coming character mark.
4. **Nav interactivity:** the active icon filled in deep magenta; hover and tap settle.
5. **The identity system:** magenta becomes Nomi's signature colour, used generously. Meaning moves to SHADE plus SHAPE: deep = needs you, light = the assistant did this, brand = identity. Meaning must survive greyscale and colour blindness.
6. **The product-code check,** per `docs/architecture/PRODUCT-CODE-CHECK.md`.

**6 · The product-code check (PR #224).**
- **The guard now sets aside the business's own catalogue text, by its exact words, never by value.** Every `name` and `name_zh` of its active products, and a code only where `ownSku` says it is the owner's own; an import's made-up code (CC-31) is never exempt. Everything outside the matched words is checked exactly as before.
  - **Matching:** folded the same way on both sides (NFKC, case, ASCII digits, invisible marks dropped, whitespace collapsed), with whole-word boundaries, so "ZX-300" never matches inside "ZX-3000".
  - **Still checked inside a name:** a figure in a commercial position, as the reply is written or once the name's words are taken away ("Minimum order: Tote 300" is held), and a figure with money beside it.
  - **Refused outright:** a name carrying a price, a percent, a minimum or a fee is never exempted.
- **One rule everywhere:**
  - it applies at all four call sites (order status, taught answer, the writer's attempts, the stand-in);
  - the catalogue is read once per turn;
  - the trust harness's `noUnsourcedSpecNumber` reruns the same guard on the same text.
- **Correction to the investigation.** The investigation said all 5 of Westlake's products carry a figure above 12, but it counted their import-made codes (`NEW-mu7040…`), which are never shown to customers and stay checked. By name, only "Cotton drawstring bag 20x25cm" tripped the check: "12oz" and "A5" are within the free 0–12. All five now pass by name (tested), and an invented figure beside any of them is still held.
- **Tests:**
  - `tests/parity/product-code-exemption.test.ts` (23): each Westlake name in en, zh, ar, es and fr; the owner's own ZX-300; invented figures held; a code beside an invented number has the number caught; boundaries; names carrying money refused.
  - `tests/pipeline/product-code-turn.test.ts` (9).
  - `tests/integration/product-code-exemption.test.ts` (6): real turns through the production worker. Each of the five names passes with no refusal; "20x25cm, 450 pieces" is held; a ZX-300 the business does not sell is held.
  - **Load-bearing both ways:** with the exemption off, every pass-case fails; with the value guard off, every held-case passes.
- **Pre-pilot:** 12/12 on main (`31a3059`) before, 12/12 after.
- **Not built:** recording which guard refused (the investigation's recommendation 5): outside "exactly this change".

**#224 merged** 2026-10-04 09:40 UTC as `44bd799`. Both checks reported success on its head (`gated-merge.sh`). Deployed 09:41 UTC; `/health` ok.

**2 · Fonts, and 1 · Motion (PR #225, with the identity system).**
- **Fonts: Noto everywhere, 300 to 700.**
  - The 600 cap came from the files: only static 400 and 600 were vendored. Now the three Sans families are variable files from `@fontsource-variable` 5.3.0. They are OFL-1.1: the licence was read in each package and copied to `assets/fonts/OFL.txt`. One file per slice draws every weight.
  - Each slice claims only the characters its file contains (`tools/fonts.mjs` reads each file's character map). The Arabic symbols file that every English page downloaded for nothing is gone.
  - **The public pages now load Noto.** The site, privacy, terms, data deletion, closed, dead links, unsubscribe and proof pages carry their own `@font-face`. There is still no link and no script, and the device font is the fallback while it loads (`swap`).
  - **Measured, CDP, five languages:** 100 % of glyphs are Noto on the door, the public pages and the owner app. Before, the public pages were 0 %. The one exception is an emoji flag, left for the icons.
  - **First-visit weight:** a stranger's English public page now downloads 317 KB, cached after the first visit. Most of it draws the language switch's العربية and 中文. That is kept, because the owner asked for no silent fallback.
  - **Hierarchy:**
    - title 34/700 (26 on a phone), −0.02em;
    - section 20/600;
    - row label 15/500;
    - body 15–17/400;
    - caption 13/400;
    - large figures 26/300.

    The title is 2.27× the body (it was 1.18×). Today's heading sits below its title. Light 300 is used only at 20 px and up.
  - **Line height:** Latin 1.6, Chinese 1.7, Arabic 1.75; headings 1.2, 1.35 and 1.45.
  - **Spacing:** main, sections and menu groups 32; cards 24 (16 on a phone).
  - **Every mark is DRAWN** (`src/api/web/marks.ts`): ✓ ○ ✕ and the rest are shapes in the text's colour, so no ornament or system font draws a mark anywhere.
- **Motion: about 220 ms, with travel.**
  - **Curve:** `cubic-bezier(0.25, 0.46, 0.45, 0.94)`, ease-out; its mirror for leaving.
  - **Timings:** 160, 220 and 250 ms, with a 40 ms stagger.
  - **Distances:** a rise 16 px, a fold 8, a toast 24, a page 12, the card 48, a rail icon 2. Dialogs grow from 0.96; a press settles to 0.97.
  - **Dialogs and the card now leave as well as arrive.** The toast slides out. Page changes are cross-document view transitions. Today's faces and the menu groups stagger in.
  - **Measured frame by frame (1280 and 390 px):**
    - the profile card: 250 ms, 60 px plus scale and fade;
    - the dialog: 220 ms, 16 px plus scale;
    - the draft card: 16 px over 234 ms;
    - the toast: 24 px in and out;
    - the faces: staggered by 40 ms;
    - pages: 12 px over 250 ms;
    - rail hover and press: about 150 ms.
  - **Reduced motion:** nothing moved in 18 runs.
  - The old `MOTION_SPECS` (never imported, 300 ms and linear) are retired.
  - The motion test now checks every moving rule's selector against markup the real renderers draw. The old test only read the stylesheet's text, which is how two rebuilds believed motion was wired.
  - Nine clips are in `docs/architecture/design/motion/`.

**5 · The identity system (PR #225).**
- **Magenta is the signature.** Brand `#9A0F5E` (L* 34) is used for:
  - the ordinary primary act (Save, Add, Connect, Next, the door's button, the site's call to action);
  - doors, chevrons and fold markers;
  - the underline of inline links;
  - every focus ring, the selection, and checked controls;
  - the chosen tab and lens;
  - today's calendar marker;
  - the mark (detail cut, small cut, favicon, home-screen icons, manifest). The cuts' geometry is untouched.

  **Restraint:** headings, body text, the rail's words and the wordmark stay ink. Brand text is 7.30 : 1 on paper, and white on brand is 8.06 : 1.
- **Meaning is carried by shade AND shape:**
  - **Needs you = deep `#6E0C44` (L* 23.7) plus the SOLID DISC.** The disc is drawn before the words on the waiting signal, the pills, the card's flag, Today's band, the Inbox row's reason and "Still owed". As a white disc on the deep fill it marks the three acts that answer what waits ("● Send") and the rail's count badge. In greyscale, "● Send" is told from "Save" by its disc. This fixes what the warmth pass reported.
  - **The assistant did this = light `#BE2D6E` (L* 44.2) plus its NAME TAG** (`.as-tag`): its wash, its words, a chip.
  - **A chore** (a setup step, a hold) keeps the OPEN ring in stone, so open means a chore and solid means a customer waits. The owner's own act in a timeline is a small square.
  - The three magentas are one family, at least 10 L* apart.
  - **The edge rule (tested):** the deep and light shades and their washes draw no border, ring, shadow or underline. The brand draws only a focus ring, an underline, and the edge of what you are on. Anything else fails as "a frame in the brand".
- **Verified in Chromium's vision emulation** (greyscale, protanopia, deuteranopia, tritanopia), on 8 pages in en and ar at 390 and 1280 px: every meaning reads in every mode. 36 labelled sheets are in `docs/architecture/design/identity/`.
- **Where the two builds met:** one mark system. Every mark is drawn, and the identity's meanings ride on the shapes: disc = needs you, ring = chore, square = you. The type pass's weights and the identity's colours are combined.

**#225 merged** 2026-10-04 10:47 UTC as `7bcc568`.
- The first run of the gate read the check results a moment before GitHub recorded them, saw "none", and refused to merge, as it should when unsure. The gate now waits until every check has a conclusion. Both then reported success, and it merged.
- Deployed 10:49 UTC; `/health` ok. Production's `/site` and `/privacy` now carry Noto's `@font-face`.

**3 · Icons, and 4 · Nav interactivity (PR #226).**
- **The trial came first, and was shown before anything else changed.** Phosphor was put on the rail alone. Contact sheets of every entry active, in en/ar/zh at 1280, 1024 and 390 px, with before and after (`docs/architecture/design/icons/trial/`), were judged by eye before going app-wide.
  - **Verdict: premium enough.** One geometry, and the line matches the words.
  - **Weak points named:** the sun's short rays are the lightest drawing; the filled user-circle is the busiest.
- **One family, app-wide.**
  - `@phosphor-icons/core` 2.1.1 is pinned as a dev dependency. Its licence is MIT, read in the package's LICENSE ("Copyright (c) 2023 Phosphor Icons") and copied to `assets/icons/PHOSPHOR-LICENSE.txt`.
  - Only the drawings used are inlined (`tools/icons.mjs` → `src/api/web/phosphor.ts`: 59 icons, regular and bold). There is no icon font and nothing is fetched. The hand-drawn set is deleted.
  - Each meaning has its own drawing (Settings a gear, products a package, the regular customer "repeat", each channel its own shape).
- **Strokes match the words.** Measured: the 15 px label at 500 has a 1.6 px stem.
  - regular at 24 px draws a 1.5 px line (rail entries and menu rows: 22 → 24 px);
  - bold at 16 px draws 1.5 px (the Customers heading, which drew at 22 by mistake; carets and small marks).
  - Icons sit level with their word's first line: the Inbox entry's 10.5 px drop is now 0–0.25 px, and labels start at one x.
- **The nav.**
  - The active entry is the FILLED icon in deep magenta, on the raised tile, with its word at 600. Inactive entries are outlines in secondary ink.
  - Deep also means "needs you", so the two are kept apart by shape: the active icon never carries the needs dot, and the new-customer dot is hidden on the entry you are on.
  - The colour is one role, `colorRole.navActive = 'needs'` in `tokens.ts`. Setting it to `'brand'` is the one-line switch.
  - Hover lifts the icon 2 px; a press settles the tile to 0.97; the page you arrive on settles its icon in. All of it uses the type pass's tokens, and nothing moves under reduced motion.
- **The sparkle is gone, with no other sparkle or star.**
  - `agentMark(size, state)` (`src/api/web/agentMark.ts`) is the reserved slot: a fixed box holding a neutral Phosphor user-circle until the owner's character arrives, which will replace this one function and file with no layout change.
  - It stands wherever the assistant is a mark: the rail, Inbox rows and their key, Today's heading and lines, calendar dates and legend, the timeline, the panel.
  - Where the star labelled words (the name over a reply, "drafted", the take-over pill, the gallery, the site's example), the identity system's name tag stands alone.
  - The four-point figure is deleted from `marks.ts`.
- **No emoji, no fallback glyphs.**
  - 📎 🎤 🖼️ are now Phosphor's paperclip, microphone and image.
  - The country flag is removed: the country is already named after the customer.
  - `›` `‹`, the fold marker and the sheet's `×` are now Phosphor carets and X. `↗` and `↓` are icons too.
  - **Found and fixed:** the old chevrons were mirrored twice in Arabic, so every door pointed backwards. Measured in a browser: Arabic doors now point left (onward) and back links right.
- **The font audit:** CDP, 588 page loads (75 owner addresses, the door and public pages, and a conversation seeded with a country, a file and voice notes), in en/ar/zh at 1280 and 390 px.
  - The door and public pages are 100 % Noto. The owner app is 99.7 %.
  - The one exception is the order page's proforma, a monospace `<pre>` of text (Menlo). It is not an icon; whether that document is set in Noto is the owner's call.
  - Every icon is a Phosphor drawing (2,847 at 1280, 573 of them `agentMark`), plus the brand mark.
- **Tests:**
  - `tests/parity/icons-phosphor.test.ts`: no star, sparkle, emoji, flag, or symbol drawn as an icon on any renderer; `agentMark` is the only assistant mark; every inline SVG is Phosphor's; carets mirror in RTL; strokes and sizes.
  - The surface walk checks every page for the same, on real rows.
  - Each was proven to fail on its revert.
  - Screenshots are in `docs/architecture/design/icons/`.

## The truth-and-trust run (started 2026-10-04) — read this first

**State (2026-10-04): done.** The three investigations are merged (#220). The four builds and the calendar are merged and deployed (#221), and production is at schema 129. What waits on the owner is under "Waiting on the owner" (from the truth-and-trust run).

**The owner's instruction (2026-10-04).** Three investigations first, looking only and fixing nothing, written to docs/ so that decisions are made from fact. Then four builds and a calendar correction. Merge own green PRs, update this file after each, and come back only when all is done or on a genuine undecidable.

**The investigations (PR #220).**

- **Motion (`docs/architecture/MOTION-TRUTH.md`).** Motion is wired, and it fires, but almost all of it is too small and too quick to see.
  - The three timings resolve in the browser to 120, 200 and 250 ms.
  - Most motion is an 8 px rise during page load, about 90 % done within 100 ms.
  - Nine of the twelve kinds of page animate nothing when they load.
  - Only the profile card moves visibly: 48 px over 200 ms.
  - "Menus opening" does not exist. The face row is never scrolled. The four `MOTION_SPECS` are never imported.
  - Reduced motion is OFF on the owner's Mac (Brave, the same engine), so it is not the cause.
  - The test that "held" motion (`phase5-motion.test.ts`) only reads the stylesheet's text and never renders a page. That is why two rebuilds reported it as wired.
- **Fonts and icons (`docs/architecture/TYPE-ICONS-TRUTH.md`).**
  - **Fonts:** Noto is really served to the app and to sign-in and sign-up (over 99 % of glyphs from its files). The public pages (site, privacy, terms, data deletion) load no font and fall back to the device's, so a stranger meets a different typeface.
  - **Weights:** the app renders only two, 400 and 600. Every 700 renders as 600, and every 500 as 400.
  - **Sizes:** they stay on the tokens, but the hierarchy is flat: 54 % of text is 15 px, and the page title is 20 px. On Today, a 26 px heading is bigger than the page title.
  - **Icons** come from four sources: SVG line icons at 14–22 px (strokes from 1.05 to 2.11 px); the marks ○ ✓ in SF Pro Bold; ✦ drawn by Zapf Dingbats through fallback; and text chevrons. A flag emoji also renders.
  - **CLAUDE.md §6's note is out of date.** It says English renders in PingFang; the stack now starts with Noto Sans.
- **The product-code check (`docs/architecture/PRODUCT-CODE-CHECK.md`).**
  - **The check is the figure guard** (`guardNumerals`). A product's own name and code are not sources, so "ZX-300" and "Thermos 500ml" are refused unless the customer typed the figure. Reproduced on the real function, in en, zh and ar.
  - **In production it has held nothing, ever.** There are 0 `guard_violation` events and 0 held drafts; live traffic was 12 turns, from 18 to 20 September.
  - **The exposure is real:** all 5 of Westlake's active products carry a figure above 12 in their name or code.
  - **Side effect:** one refusal also moves an auto capability back to drafts (`selfDemote`).
  - **Recommendation:** exempt the exact text of the business's own product names and codes, never their figures by value. By value, "$300 each" and "Minimum order is 500" would pass.
  - The decision is the owner's: it is the send path. Nothing changed.

**#220 merged** 2026-10-03 22:33 UTC as `46a00d2` (docs only; CI passed both jobs).

**The builds (PR #221; schema 129: 0126, 0128, 0129, with no 0127).** Five builders in parallel, then integrated here.

- **Build 1: a customer's data is deleted when they ask, and a workspace's when it closes (0126).**
  - **How a customer asks.** They ask the business on the channel they wrote from: the only proof of who they are. There is no public form, on purpose: anyone could use one to erase another person's data. A request in chat is already noted (rule 18).
  - **The owner's one act.** "Delete this customer's data now", on the customer's page and on every waiting or open row of Your data.
    - Owner only, checked by the route (`data_rights`) and again in the database.
    - It asks first: the dialog, or a page with no script.
    - Recording the request and erasing happen in one transaction. A refusal changes nothing.
  - **Real deletion.** The app role still has no DELETE grant on any table. It may only EXECUTE two definer functions, `erase_customer` and `close_workspace`, which read the workspace from the session.
    - They carry out `erase-buyer`'s contract exactly. The tool now calls the same function and refuses if its list ever differs from the database's.
    - Before every erasure, any table reaching a customer that nobody classified stops it, by name.
    - The customer's queued jobs go too. A job running at that moment refuses the erasure, and it rolls back.
  - **The audit trail.**
    - A `customer_erased` row in `channel_audit`.
    - A line in the new `erasure_ledger`: ids only, with who, when and counts. The app cannot read it.
    - A copy of each line mailed to `LEGAL_CONTACT_EMAIL`.
  - **Backups.** A backup cannot be edited, so every restore replays the erasures (`tools/replay-erasures.mjs`, wired into `docs/operations/BACKUP-RESTORE.md`'s restore steps before the app points at the copy). The drill reports the ledger's state as (e). A real dump, restore and replay was proven.
    - The `/data-deletion` backup sentence (public-missed-21, the owner's) is unchanged word for word, and still true.
  - **Closing a workspace.** On Your data, type the workspace's name, then "Close and erase this workspace". It is immediate, with no grace period, as the owner asked. After it, a public `/closed` page; every other session is signed out; one ids-only ledger line remains.
    - Refused: the installation's own workspace (its owner asks the Nomi team), practice copies, staff, and a running paid plan (the subscription cannot be cancelled from there).
  - **RET is neutralised and can never run.**
    - Deleted: `src/pipeline/retention.ts`, the daily `ops.retention` job and schedule (unscheduled at every boot as retired), `QUEUES.retention`, the `retention_warning` e-mail (the only line telling an owner about erasure after 90 days), and the digest's retention line.
    - In 0126: `retention_workspaces()` and `claim_retention_warnings()` dropped, any queued jobs deleted, the `retention` flag cleared, and a constraint so it can never be set again, even by SQL.
    - `tools/retention.mjs` and `ops-flags --set retention` refuse.
    - The `retention_notices` table stays as history.
  - **The words** say exactly this on `/data-deletion`, `/privacy` ("How long"), the customer's page, Your data and `/closed`, in five languages. The legal facts and the terms are untouched.
- **Build 2: billing resilience (0128).**
  - **The provider** is DeepSeek. Its docs give 402 "Insufficient Balance". The 1 October stall (200, then no body) matches DeepSeek's documented behaviour while a request waits.
  - **The SDK's timeout did not cover the body.** Proven: it cleared its timer when the headers arrived. Now:
    - every call reads the whole answer within its deadline;
    - the writer had the SDK's default 10 minutes × 3 and now has 60 s × 1 retry;
    - the translator has 90 s.
  - **A billing refusal** (402, Insufficient Balance, `billing_error`, credit too low, the spend limits) is not retried. The conversation is handed to a person at once as `provider_billing`, silently, through rule 19's path. `commitTurn` is untouched.
  - **The owner is told the real reason.**
    - Today, while it lasts: the assistant cannot write replies because Nomi's own account ran out of credit; nothing was sent; answer from the Inbox; the team has been told; nothing to pay.
    - The handed-over conversations carry a card with the reason, which stays after recovery.
    - The reason also shows in the Inbox and on the take-over card. Five languages.
  - **`/health`** gains `"model": "answering" | "refusing" | "unknown"`, and the heartbeat pings `/fail` while refusing.
  - **The operator is alerted** at the start, then after 1 h, 6 h and 24 h, then daily, plus once when the provider answers again. A small probe checks every 5 minutes.
  - **Low balance before it runs out.** An hourly check reads DeepSeek's `/user/balance`. Its steps:
    - the floor (`LLM_BALANCE_FLOOR`, default USD 1.50 / CNY 10);
    - about 3 days left;
    - about 1 day left;
    - not available (urgent).

    Each step goes once and re-arms after a top-up. Anthropic offers no balance endpoint.
  - **Auto-topup is not possible.** DeepSeek has no API to add credit, only its own top-up page. Anthropic's auto-reload is a Console setting the operator can switch on. Nomi never holds payment credentials, so escalating alerts were built instead.
  - **Production's balance on 2026-10-04 was CNY 7.21**, read once, read-only: below the default floor. The first hourly check after this deploy will e-mail the operator.
- **Build 3: self-service password reset (0129).**
  - **It already existed:** "Forgot your password?" (PWR, #133, 0084). Production delivers its mail over HTTPS through the operator's Gmail mailbox, the same path as the sign-in codes (8 of 8 typed back). Nobody has asked for a reset yet.
  - **Now held to the standard:**
    - a link only to an address that has answered (`logins.email_verified_at`; the 3 live logins backfilled);
    - the same response and timing for any address, measured;
    - saving ends every other session at once and mails "your password was changed";
    - the link survives a language switch, via a cookie scoped to its path, never in a URL;
    - error messages in the page's own language.
  - **Fixed along the way:**
    - the Arabic mail's link could break;
    - a failed mail is now an `app_errors` row the operator hears about;
    - on an installation with no messaging channel, every system mail fell to SMTP, which Railway blocks: a declaration-order defect. Production has channels, so it was not hit.
  - Five languages; checked in a browser at 390 and 1280 px.
- **Build 4: the warmth pass.**
  - **Two magentas.**
    - Deep `#6E0C44` for what needs the owner: the waiting ○, the rail's count, Today's band, waiting pills. It also fills exactly three buttons, the acts that answer something the rail counts: Send on a reply to review, Confirm on an order waiting for a tap, Reply on a conversation handed to the reader.
    - Light `#BE2D6E` for what Nomi did: ✦, the reply wash, today's date.
    - Contrast, computed in the tests: deep text is at least 9.6:1 on every surface; light text 4.95–5.46:1; white on the deep fill 11.5:1. In greyscale, light minus deep is 20.5 L*.
  - **Warm neutrals:** ink `#25201C`, paper `#F7F3EE` and surface `#FFFDFA`, with warm shadows (`lift1`, `lift2`) under the cards instead of drawn borders.
  - **Faces** in eight warm mid-tones with a white letter (at least 4.5:1), kept away from both magentas. Faces were added to Your data and to the conversation's panel.
  - **Corners:** one rule, 12 / 16 / 20 / round. No magenta frames anywhere.
  - **The ONE warm supporting tone (introduced, as allowed): sand `#F1E8DC`**, for quiet recessed surfaces only (the customer's bubble, the quote box, the tracks, neutral chips). It was needed because paper on warm white was nearly invisible (L* 96 against 99).
  - Screenshots before and after (with greyscale) are in `docs/architecture/design/warmth-pass/`.
- **The calendar: the grid and the list together.**
  - One screen: the month grid for the glance, the list for what is owed. The List/Week/Month/Day switcher is gone (a week is a row of the grid, a day is the list beside it).
  - **Choosing a day** is a plain link (`?month=&day=`). The chosen day gets a neutral ring, never magenta. "+N more" chooses its day.
  - **The list.** With no day chosen: "Still owed" first (the week before today included), then the month's other dates, with earlier days folded. With a day chosen: that day, time-ordered, kind icons, done items greyed.
  - **Layout:** side by side from 1200 px (narrower cut "Chowdhury" mid-word). Below that, stacked, with the grid first; on a phone, the grid on top.
  - **Old `?view=` addresses** redirect to the same place. Adding a date lands on its day.
  - **No name cut,** measured: 175 of 175 across 7 widths × 5 languages, and with deliberately long names.
  - Screenshots are in `docs/architecture/design/calendar-together/`.
- **Where the builds met:**
  - Your data's request list keeps the warmth pass's faces and gains the deletion act; a customer already deleted shows an outline.
  - The schema version is 129.
  - **The full suite caught one gap:** billing's three provider tables were unknown to the erasure test's snapshot. They are installation-wide, not any business's, and are now classified as such. A new table reaching a customer would instead stop every erasure, by name, as intended.
- **#221 merged** 2026-10-03 23:51 UTC as `f8fb384`.
  - CI reported on both jobs at `a09d1df`.
  - The backup before it was `nomi-backup-20261003T030458Z` (20.8 h old, drill passed).
  - Deployed 23:53 UTC. `/health` returned `{"ok":true,"db":true,"worker":true,"provider":"active","model":"answering"}`.
  - **Production, read-only:** schema 129; the two RET functions are gone; `erase_customer` and `close_workspace` exist; all 3 live logins are marked verified; `/data-deletion`, `/login/forgot` and `/closed` answer 200.
- **#222 (PROGRESS only) was merged on a FAILED integration check: my mistake.** My command chained the merge after the CI watcher, which reports when checks finish, not whether they passed. The rule is to merge only on green.
  - **What failed:** `provider-billing.test.ts` (3 of 7). It passed on #221's own CI and locally.
  - **Root cause:**
    - The test's fake provider started in "refuse" mode.
    - Each test file's worker also runs any turn an earlier file left queued.
    - CI's log shows a 402 one second after the file started, before any test had sent a message: a stray turn hit the refusing stub, so the installation was marked refusing before the first test's "answering" check.
  - **Reproduced locally** by queueing one stray inbound job: the old test fails with CI's exact three failures.
  - **Fixed in the test** (#223):
    - the stub answers until the test has seen "answering";
    - only the test's own analysis calls are counted;
    - the installation-wide refusal count is checked as "at least two".
  - **Checked both ways:** with a stray job queued, the fixed test passes, and the stray conversation ran its turns against the answering stub.
  - **No product code was wrong.** Production was deployed from #221's green run.
- **Verification:**
  - the scripted pre-pilot ran 12/12 on main (`46a00d2`) before;
  - the scripted pre-pilot ran 12/12 on the integrated branch after;
  - check 6,985, trust 44/44 (41 scenarios), the build, and integration 1,283 of 1,283 with none skipped.


## The warmth run (started 2026-10-03) — read this first

**State (2026-10-04): done.** All nine phases are merged and deployed (#216, #217, #218, #219). Production was then at schema 125; it is at 129 since the truth-and-trust run (#221).
- Of the re-audit's 281 findings, 259 are fixed, 10 are kept with their reason, 1 was not a defect, and the 11 owner's decisions are untouched.
- What waits on the owner from this run is under "Waiting on the owner" (from the warmth run).

**The owner's instruction (2026-10-03).** The rebuild fixed density and correctness. The owner's verdict on the result: it has no soul, it is black and white, the settings pages read as essays, and Today does not make it obvious what Nomi does. This run is about warmth, faces and structure:
- nine phases (navigation, Today, the profile card, the Inbox, the conversation, the calendar, the settings model, notifications, a re-audit);
- merge my own green PRs, and update this file after each;
- come back only when it is all done, or on a genuine undecidable.

**The principle, applied everywhere:** rounded for warmth, magenta for meaning.
- Corners are one of four radii: a control 12, a card 16, a panel 20, a chip round.
- Magenta (`#A82860`) marks three things only: what the assistant did (✦), the "waiting for you" signal (○), and today's marker. Waiting was amber; it is magenta now, told apart from the assistant by its shape.
- Graphite stays the primary action.
- Customers' faces are the colour.

**Decided by me, as the owner allowed:**
- **Row heights:**
  - an Inbox row is 64 px, with a 40 px face;
  - a settings menu row is 56 px, or 64 px when it carries a line of description;
  - Today's faces are 56 px with one word under each;
  - the profile card's photo is 96 px.
- **The motion curve:**
  - everything that appears uses the existing decelerating curve (`--motion-ease`) over 120–300 ms;
  - the profile card alone springs, with a small overshoot (`--motion-spring`, cubic-bezier(0.34, 1.3, 0.64, 1), 200 ms);
  - nothing moves for a reader who asked for less motion.
- **A regular:** three or more orders that stand (confirmed, in production or shipped). Two orders is a customer who came back once; three is a habit. Nomi decides it; the owner never tags anyone.
- **A regular "who has not ordered in a while":** their last order is older than twice their usual gap between orders (the median, so one long pause does not stretch it), and at least 30 days old.
- **Channels' one home is My business** (Settings › My business › Where customers reach you), and Setup no longer lists them (built with My business's half of phase 7). Why:
  - where customers reach the business is a fact about the business, like its products and terms, and the owner looks for it there;
  - Setup is how the app is set up for the owner: language, sign-in, team, billing, data;
  - the setup step "connect a channel" opens My business's channels screen.
- **Settings' names:** Settings (设置 · الإعدادات · Ajustes · Réglages); My business; Setup (基本设置 · الإعداد · Puesta en marcha · Mise en route).

**Faces.**
- **Instagram and Messenger:** these customers' photos are asked of Meta with the business's own Page token (`profile_pic`, the same profile call that already gives the name).
  - The photo is downloaded and kept (0123 `client_faces`) by a background job every ten minutes. Meta's photo addresses expire within days, and a page must never wait on Meta.
  - A photo is kept only if it comes from Meta's own addresses, is a JPEG, PNG, WebP or GIF by its bytes, and is under half a megabyte. The token is never sent to the photo's address.
- **WhatsApp:** the Cloud API gives no profile photo, so WhatsApp customers are a coloured initial, like e-mail.
- **What a page does:**
  - a page reads only which customers have a photo, and draws an `<img>` laid on the initial;
  - a photo that fails to load is removed by the page's script, and the initial shows;
  - a photo is refreshed every 30 days. A failed look is retried after a day (five times), then monthly. A failure never removes a kept photo.

| Phase | What | State |
|---|---|---|
| 1 | The rail: Today; Customers (Inbox, Calendar); the assistant; Settings (My business, Setup, Log out). Icons; the active entry a raised tile; one count, the customers waiting | #216 |
| 2 | Today: the waiting band, what Nomi handled with a row of faces, the scoreboard | #216 |
| 3 | The profile card, springing up from any face (a bottom sheet on a phone) | #216 |
| 4 | The Inbox: one row per customer, two lenses, spend as the headline, regulars marked, the "needs attention" band | #217 |
| 5 | The conversation: the catch-up strip; the assistant's replies marked in magenta | #216 |
| 6 | The calendar: List first, faces on every item, the chrome tucked away | #216 |
| 7 | Settings as menus: My business, the assistant, Setup; the autonomy control on the assistant's first screen; channels' one home | #216 (the assistant's page) · #217 (My business, Setup) |
| 8 | Notifications: in-app marker, toast and Today refreshing; the outside channel a setting; only two things interrupt | #217 |
| 9 | Re-audit, merged list, fix it in full | the merged list (281) · the fix wave #218 · the guide recorded again #219 |

**#216 — phases 1, 2, 3, 5, 6 and the assistant's half of 7.**

- **Phase 1, the rail.**
  - Today; Customers, with Inbox and Calendar under it; the assistant, by its chosen name; Settings at the foot.
  - Every entry has a drawn line icon (`icons.ts`, no emoji). The one you are on is a raised white tile, its word in weight and its icon heavier.
  - On a phone the five entries are five tiles, icon over word, still at the top (option A stands).
  - **The rail counts one thing, the customers waiting for the owner.** It is in magenta with ○: "3 waiting" on a wide screen, the figure alone on a phone tile.
  - **The setup count ("3/5") left the rail,** because it is a badge that is not a customer waiting. Settings' Setup row and Today's card say where setting up stands.
  - **"Customer list" is "Inbox"** in all five languages.
  - **Settings** (`/app/settings`) is a menu with two rows, My business (its name) and Setup (its steps), and Log out at the foot as a row-shaped button.
  - **Setup moved to `/app/settings/setup`.** Every page reached from it leads back to it.
  - The guide's captions name the new way there ("Open Settings, then Setup, then …"). The recordings are made again in phase 9, once the run's screens are final; until then a video shows the old rail under the new caption.
- **Phase 3, the profile card** (`/app/customers/:id`, `customerCard.ts`).
  - It shows the 96 px photo or initial, the name, the Regular mark, the waiting flag, where they write and when they last did, spent and orders, and what they bought (else what they asked about).
  - One door: the conversation.
  - It is a page, so every face is a plain link that works with scripting off. The script lifts the card into a sheet that springs up over the page, at the foot of the screen on a phone. If the card cannot be fetched, the link goes to the page.
- **Phase 2, Today:**
  - **Zone 1, the band.** A thin "○ N waiting for you" band in magenta, in the Inbox's own order, each item a face, a name and one line of why. When nobody waits, a warm "You're all caught up". Rule 18's deletion requests keep their own counted row. The band follows the Inbox's order, so an order waiting comes before a deletion request: Today and the Inbox never disagree.
  - **Zone 2, the hero.** "✦ Today {name} handled N conversations for you". Then a row of faces with one word each (confirmed, quoted, answered), strongest first, at most 60, then "+N more".
  - **Zone 3, the scoreboard.** Orders confirmed, quotes sent, answered after hours.
    - "After hours" means outside 08:00–20:00 in the workspace's zone. Working hours are free text, so nothing structured says when the business is open.
    - "Quotes sent" counts a quote only when a reply carrying it left.
  - "The last 24 hours" and "Coming up" are gone: the hero and the calendar's own entry replace them.
- **Phase 5, the conversation:**
  - **The catch-up strip** above the messages: face (opens the card), name, channel, what they bought, spent, Regular, and the state of play.
  - **The state of play** is decided in one pure function (`stateOfPlay.ts`), in this order:
    1. waiting for you (a reply to review, handed over, an order waiting, a deletion request);
    2. an order just confirmed (7 days);
    3. no answer since a quote;
    4. gone quiet (14 days);
    5. talking now, or the last thing that happened.
  - **The assistant's replies** sit on a magenta wash with "✦ {name}" in magenta above them. A person's reply keeps the plain bubble. Practice draws its transcript the same way.
  - Magenta came off the two borders it still drew (`.fconn.off:hover`, `.imp-row.need`).
- **Phase 6, the calendar:**
  - **List is the default:** today first, the past week folded under "Before today", opened by itself while something there is still owed.
  - **Every date has a face** (opens the card), a kind icon on the face's corner, and one sentence ("Reply owed to Pedro"). Done dates are greyed, never hidden.
  - **Week and Day** are the same rows, a day at a time.
  - **The month** has rounded corners, three dates whole in a cell, then "+N more", owed first.
  - **The chrome is folded away:** the legend, the filter and "add a date" are in one closed fold, and the filter appears only when there is more than one kind or customer.
  - **An empty period** is one warm panel with one door.
  - **Today's date is magenta** as a text colour (with weight), not a fill: magenta stays a text colour everywhere.
- **Phase 7, the assistant's page:**
  - **The landing:** the name, then the whole "how much it does alone" control. That is the three levels, the form, and the native-read and name holds. The control now also says first when the owner's Stop or the operator's pause is on, which the old page never showed.
  - **Then 12 rows in three groups** ("What {name} says", "How {name} works with you", "How it is going"), each a screen of its own at `/app/employee/{talk,learning,name,replies,one-kind,checks,month,next,history}`, its prose unchanged, with a way back.
  - **"What {name} can talk about"** reads My business's facts, How you sell and the products through My business's own loaders. It links to the one place each is edited and edits nothing: two doors, one data.
- **Merged** 2026-10-03 11:45 UTC as `919289f`.
  - CI's first run failed one Arabic check on a populated workspace: the "can talk about" screen listed product names whose sizes ("38x40cm", "500ml") were not isolated. Fixed and given its own test; the second run passed both jobs (integration 20m7s).
  - Deployed; `/health` ok; schema 123 (0123); backup `nomi-backup-20261003T030458Z` taken before.

**#217 — phase 4, the rest of phase 7, phase 8 (0124).**

- **Phase 4, the Inbox.**
  - **One customer, one row:** face (opens the card), name, a Regular mark, the amount spent as the headline number, the waiting signal where they wait, last contact. 64 px in all five languages. The order count is not on the row; it is in the card.
  - **A row opens** the conversation that needs the owner, else the newest.
  - **Two lenses, each a whole list** with its own paging, search and live door:
    - "waiting now" (the default, today's ranking kept exactly);
    - "matters most" (`?lens=value`: by spend, then newest; those with nothing spent after).
  - **The "needs attention" band** sits on the first page. It never repeats a customer already waiting for the owner, and leaves out open deletion requests. Its kinds:
    - went quiet after a quote (a quote given and a reply out, then nothing from them for 3–30 days);
    - waiting on a reply (our last word asked something — `?`, `？` or `؟` — 3–30 days ago);
    - a regular who has not ordered in a while.
  - **Narrowings:**
    - "Mine" (team machinery) redirects to the list;
    - "All" is the list's own address;
    - "Did not send" and "Deletion requests" stay while they hold someone;
    - "Needs you" is drawn when it is the one in force (Today's doors lead there).
- **Phase 7, My business and Setup.**
  - **My business** is an 8-row menu in two cards. Each former section is one tap down, on the page that already owned it or on a new screen (`/app/business/{channels,allowlist,ready,promises,how-you-sell}`). How you sell is a menu of its own (the questions, terms, samples, closures, the rate).
  - **Setup** is 8 rows in two cards. The search went with the length. The five step rows are a tap down on Getting started. The language switch is its own small screen (`/app/settings/language`).
  - **Channels live only on My business › Where customers reach you.** Setup's channels step opens it.
  - **The facts and products** are edited only at `/app/settings/profile` and `/app/products`; the assistant's "can talk about" screen links there.
- **Phase 8, notifications.**
  - **Outside Nomi, two things only:** an order waiting for the owner's tap, and a customer handed over (any reason, deletion requests included). These now wait in the app:
    - a hot lead;
    - a reply waiting for review;
    - the assistant stepping back;
    - the allowance at 80/100 (at 100 every held message is handed over, and that interrupts);
    - the owner's copy of a message that may not have gone through (the operator still hears it through `app_errors`; the customer is on "Did not send" or handed over).
  - **Kept as they are:** operator alerts, and the account's letters (billing, the erasure warning, a connection decided). They are not news about customers, and what they warn of cannot wait in an app the owner may not open.
  - **The way out is a setting, per person** (0124 `people.alert_channel`: e-mail, this browser, WhatsApp, or the default).
    - **The default** is WhatsApp once `META_APP_REVIEW` says approved and an alert number is set on a live channel; e-mail before. The day approval lands, everyone on the default moves to WhatsApp with nothing rewritten.
    - **WhatsApp can be chosen now** wherever the alert number is set on a live channel. The page says that before approval a message more than a day after the owner's last WhatsApp may not arrive, and then it comes by e-mail.
    - **The pilot is not left without its WhatsApp alerts.** 0124 records WhatsApp for every owner who had set an alert number.
    - **One difference from before:** an ordinary hand-off now goes one way (WhatsApp), with e-mail only if WhatsApp fails. Before, it went both ways.
    - **Deletion requests** are e-mailed to the owner always, on top of the chosen way (rule 18).
    - **A failed way falls back to e-mail.**
  - **Inside Nomi.** Every page asks the rail every 20 s while it is visible. When a customer newly waits:
    - a magenta dot appears on Inbox and its count changes in place;
    - one small card says who and why, and is the door to them. It goes after 6 s or on a tap, at the foot on a phone;
    - Today redraws its own page in place.

    No sound, no title counter, no badge for anything else. The in-tab browser notice for orders is retired (it bypassed the setting).
- **Verification:**
  - the scripted pre-pilot ran 12/12 on main before;
  - the scripted pre-pilot ran 12/12 after;
  - check passed 6,385, trust 44/44, the build passed, and integration ran 1,238 of 1,238 with none skipped.
- **Merged** 2026-10-03 12:20 UTC as `8482b10`. CI reported on both jobs (integration 19m1s). Deployed; `/health` ok; schema 124.
  - Read-only, in production: 0124 recorded WhatsApp for the 2 owners who had set an alert number; the other 4 people are on the default.
  - The background job had already kept 2 customers' photos.

**Phase 9 — the re-audit (2026-10-03), at main `8482b10`.** The previous list's method was repeated against the rebuilt app:
- **Coverage:**
  - 83 pages, five languages, phone and desktop: 830 captures, each checked automatically;
  - the interactive states walked in Chromium (the profile card from three places, the draft card's edit box, the calendar's fold, the ask dialog, a form sent back, the toast and the rail's marker);
  - nine reviewers, one per area and one for the whole product, each also walking its pages by hand. Practice and the price-list export were walked too.
- **The previous list is kept unchanged** as `docs/history/UI-AUDIT-V2.md`. The merged list is `docs/history/UI-AUDIT.md`.
- **The three counts:**
  - **Dropped: 636 of 703.**
    - 569 fixed, and the thing itself checked again;
    - 43 whose element this run rebuilt, so the finding no longer applies (the rail, the Inbox's tabs and rows, the Setup search, the old Today blocks, My business's and the assistant's long pages);
    - 24 whose element is gone.
  - **Still reproducing: 67.** These are the 11 owner's decisions, left as they are; 3 decided not to change last run; and 53 others. Some came back with this run's rebuild (V1-417, the greeting said to go out alone); others the last run's fixes did not reach (V1-537, the delivery term still required).
  - **New: 214** (1 S1, 28 S2, 80 S3, 105 S4). Most came with this run; the rest were missed before.
- **The merged list is 281 findings: 2 S1, 38 S2, 113 S3, 128 S4.**
- **The two S1s:**
  - the privacy page does not say that customers' photos are now kept (0123);
  - V1-417 is back: "One kind at a time" says the greeting goes out alone while every reply waits for the name.

**Phase 9 — the fix wave (#218, 2026-10-03/04), the merged list fixed in full, S1 first.**
- **How:** one fixer per area of the list, each on its own branch with a ledger (finding → fixed, kept, or the owner's; how; the test that holds it), all merged on one branch. Where two fixers met, one implementation was kept (below). Every "fixed" was re-checked on the thing itself, not by the failure stopping: a parity test in the five languages, and for the shared rules the rendered output.
- **The 281, after the wave:**
  - **Fixed: 259** (S1 2 · S2 35 · S3 106 · S4 116): 258 in #218, and the guide (w4-whole-10, S2) in #219, recorded again from the final screens.
  - **Kept, with the reason restated and still holding: 10.**
    - The policies, the site and the dead links arrive with nothing to fetch (V1-021).
    - The door runs no script (public-new-11).
    - The deletion promise counts from the business recording the request (V1-072, rule 18).
    - Settings' zh/ar names wait for a native reader (w4-today-setup-26).
    - "Your team is handling" stays while hand-offs to a colleague are live (w4-customers-01).
    - Paging is the demo's data, proven on a 450-message thread (V1-256).
    - Save in the save bar, Add in its card (settings-a-new-08).
    - The gallery's money outside a workspace (V1-490).
    - The gallery's buttons in every state (settings-a-new-12).
    - Never-again asks on its own page (settings-b, two ways of asking first).
  - **Not a defect on re-check: 1.** The Arabic radios already sit beside their labels (w4-business-assistant-23).
  - **The owner's: 11, untouched.** Legal facts, the terms' wording, backup retention in the deletion promise, navigation D, the logo cuts.
  - **Also found while fixing, and fixed: 3.** The deletion form now names the photo. Setup's zh/ar access-code word is now the door's (访问码 / رمز الوصول). How you sell's category is named in the owner's language.
- **The two S1s:**
  - **The privacy page names the customers' kept photos.** The deletion pages say the photo is erased with the customer (w4-public-01, -02).
  - **One answer to "what goes out without you now"** (`aloneNow`, `src/core/conversation/aloneNow.ts`, pure; V1-417, rule 13).
    - It holds in the order the notices are said: the operator's pause, the owner's Stop, the native read, the name, the ramp.
    - Every screen of the assistant's page reads it, and so does Ready for customers. Nothing says the greeting goes out alone while every reply waits.
    - The send path is untouched: the function states what `commitTurn` already decides.
- **Decided while fixing (the owner allowed these calls):**
  - **The assistant's page.** The Stop is on the assistant's own page (owner only). The levels come straight after the name. The prose that stood before them moved one tap down, to `/app/employee/alone`.
  - **Channels, under their one home** (My business › Where customers reach you, `/app/business/channels`). Each has a screen: WhatsApp, Instagram and Messenger together (one Facebook Page connects both), E-mail, and the number for notifications (`/app/channels/{whatsapp,meta,email,alerts}`).
    - `/app/channels` answers 302 to the home, so old links and the approval e-mail still land.
    - "Connected" is the one definition everywhere (`connectedChannels`).
    - My business's rows are named as the pages they open.
  - **The waiting colour (magenta ○) only marks a customer, or the assistant's work, waiting.** An unfinished setting says its state in words; a chore carries the ○ in the secondary ink.
  - **Figures, in a workspace with no country on record:** Spanish and French write their own way ("5000 · 1,45 $", "5 000 · 1,45 $") — amounts, quantities and the export. Outside a workspace, and in English and Chinese, nothing changes. This also closed V1-169, -229, -259 and -277, which two fixers had kept under the old rule.
  - **One rule for "a price was given"** (`src/db/quotesGiven.ts`): sent, not held back. Today, Results, the calendar, the Inbox band and "matters most" all read it. "Matters most" ranks a customer who has spent nothing by the last price given.
  - **The Inbox band gains a fourth kind:** "asked", their own question unanswered for 3–30 days. A row that shows a reason or a holder grows one line on a phone (about 80 px). Every other row is still 64.
  - **The profile card opened over its own conversation** has no door to it (the `Referer` header and the script both see it).
  - **Today's faces carry two short lines:** the first name, then one noun. On WhatsApp every face is an initial, so a name is the only way to tell two "A"s apart. "+N more" opens nothing.
  - **Setup's "Before going live" is "Checklist".** Practice and "How it is going" are a tap down. Step five and "customers answered" count replies that actually left.
  - **The conversation.** "Hand to" a colleague stays only where a person must answer. The customer's three views share one name ("About this customer"). An open quote stays in the state of play until an order of theirs stands.
  - **The certifications have one place,** My business › What you promise customers. How you sell's interview keeps its questions, which write into the same store.
  - **Closure dates are three fields** in each language's own date order.
  - **The component gallery** needs `COMPONENT_GALLERY=on`; the smoke script sets it.
  - **Zones are named by the time they keep,** with cities in the owner's language.
- **Where two areas met (the merge):**
  - **The assistant's "can talk about" rows say what My business's rows say.** The profile reads `profileFinished`. How you sell and Products have their pages' names. Knowledge and the certifications are rows too.
  - **V1-404 is one rule (`regionOf`),** not a second one for amounts alone.
  - **The number's screen links to Notifications** by that page's name and is linked back from it. One word, "notifications", in all five languages (w4-settings-a-06).
  - **Row values carry no `dir="auto"`** (w4-whole-08).
- **Open, the owner's call: a larger order's price can be changed, not stopped.**
  - The app role deletes nothing (0005, "archives and cancels; it does not erase"), and `price_tiers` has no "no longer offered".
  - A one-function migration is drafted (a security-definer `remove_price_tier`, never the entry price). It is not shipped, because it would be the app's first delete.
  - Until then, an owner sets the price to the one below it.
- **Found, not fixed (send path, needs a decision):** the figure guard (`guardNumerals`, `turn.ts`) does not count figures from the product's own name or code as sourced. A reply saying "ZX-300" or "Thermos 500ml" is held as an unsourced figure: a person sees it, and nothing wrong is sent. The draft card now reads those figures as the code or the name.
- **Caught by the full suite before the merge, and fixed (never in production):**
  - **The rail's toast never named the first customer to wait on a calm page.** The page's mark carried the moment 0 when nobody was waiting (my rail change in this wave). A calm page now carries the start (`RAIL_FROM_THE_START`). `rail-newcomer.test.ts` holds it.
  - **Notifications drew a form with nothing to send** when there was one way and it was already in force. With no Save there is now no form.
  - **At 1024 px the rail stood "Inbox" a letter a line** beside "○ 1 waiting" (seen in the guide's re-recorded frames). The word and its count now wrap together: the word stays whole, and where the two do not fit side by side the count goes under it. Checked at 1024 and 1280 px in all five languages (Arabic at the right edge), and at 390 px, where the tiles are unchanged.
  - The other 16 were expectations the fixers changed without a database: each was checked against the code's intent before its test was updated.
- **Schema 125** (0125: a delivery term may be "none", so a term with no Incoterm is allowed).
- **Verification:**
  - the scripted pre-pilot ran 12/12 on main before;
  - the scripted pre-pilot ran 12/12 after (at `3f9828b`; the commits after it touch nothing on the send path), each run on its own fresh cluster migrated by its own code;
  - check 6,779, trust 44/44 (41 scenarios), the build, and integration 1,246 of 1,246 with none skipped.
- **The disk filled during the run.** The Mac had 431 of 460 GiB used and about 1 GiB free, and every shell call failed. 34 finished worktrees (all merged, all clean) were removed from the session scratchpad, which freed about 4 GiB. Free space then swung between 1 and 5 GiB (swap was 4.9 of 6 GiB used, and iCloud's file provider was active); nothing of this run's held it. The rest of the disk is the owner's to clear.
- **#218 merged** 2026-10-03 18:39 UTC as `0574a20`.
  - CI reported on both jobs at `1dac9aa`: typecheck 1m46s, integration 20m55s.
  - The backup before it was `nomi-backup-20261003T030458Z` (15.6 h old, drill passed).
  - Deployed 18:41 UTC. `/health` returned `{"ok":true,"db":true,"worker":true,"provider":"active"}`, and production's schema is 125.
- **The guide recorded again (#219, w4-whole-10).**
  - **What was recorded:** 50 videos (five steps, five languages, desktop at 1024 px and phone at 390 px), recorded from the merged screens on a seeded local instance, with their captions and stills.
  - **Each video follows the way its first caption names:** Settings, then the menu rows, tapped as an owner taps them.
  - **Step five** ends on the Inbox, and its last caption now names the Inbox in five languages, held by a test. Before, it said "in Customers".
  - **Practice starts over** before each language's step five, so a video shows only its own customer's words.
  - **The channels video** shows the Meta login's button, as production does. The local instance draws it from placeholder login values; the recording points at the button and never presses it, so nothing reaches Meta.
  - **Checked:** frames were taken from each step in several languages and at both widths: each tap lands on the row its caption names. The frames also showed the 1024 px rail defect fixed in #218.

## Two fixes the owner ordered (2026-10-03)

**The instruction:** fix the send-path bug (a late "not answered" hand-over) first, then forbidden words matching inside other words (V1-504). Merge my own green PRs, update this file after each, and come back when both are done.

**Fix 1 (#213): a conversation that has been answered is no longer handed over as "not answered".**
- **The real cause.** A turn that fails is retried by the queue for minutes before its job goes to the dead letter queue. The dead-letter handler (`handOverUnanswered`, 0077) then handed the conversation over as `not_answered` unconditionally. It never asked whether the message it named had been answered in those minutes:
  - by the owner, who took the conversation, replied and handed it back;
  - by a reply the assistant had queued;
  - by the owner from the phone (Meta's echo);
  - by the message's own turn, when the job died after the turn was written;
  - by a later turn that took the same line in its batch.

  The owner then had the conversation on "Needs you" a second time, under "a message that could not be answered", and could send the customer a second reply.
- **A second cause inside the first.** A photo or voice note whose turn rolled back is written onto the timeline only by the dead-letter handler, stamped at that moment. So even a check against the message's time would have compared answers with the wrong time.
- **The fix.** Under the conversation lock, before anything is written, `answeredAfter` (`src/pipeline/received.ts`) answers one question: was this message answered after it arrived?
  - "Arrived" is its line on the timeline, or, if it isn't there, when its job was queued (pg-boss `created_on`).
  - It counts as answered if its own turn finished, a later batch took it, a reply by the owner or the assistant was queued or sent after it, or a line left after it outside the queue (an echo).
  - These are not answers: a reply that failed or was cancelled, a follow-up a schedule sent, and anything from before the message.
  - An answered message is still put on the timeline if missing, and noted as a `dead_letter_answered` event. Nobody is told, and nothing is handed over.
  - A message with no arrival on record is handed over, as before: unknown is not answered.
- **Tests:** `tests/integration/dead-letter-answered.test.ts`, ten cases through the function the worker's dead-letter loop calls, against Postgres. Before the fix, all six answered cases failed (the double hand-over reproduced) and the four controls passed; after it, all ten pass. The worker-level dead-letter test (`person-request.test.ts`) still hands over an unanswered message. The scripted pre-pilot ran 12/12 before and after.
- **Production, checked read-only on 2026-10-03:** no conversation is in this state, and none ever was.
  - In its whole history the database holds two hand-overs (both "unlisted number"), no `not_answered` signal open or closed, and no conversation waiting for a person.
  - The case that found it (conversation-missed-10) happened in Practice on a local instance, where a turn with no model dies.
  - Nothing was edited.
- **Merged** 2026-10-03 08:17 UTC. CI reported on both jobs (integration in 19m45s). Deployed, `/health` ok, schema 122 (no migration).

**Fix 2 (#214): forbidden words are matched as words (V1-504), in every script.**
- **Before:** a term was found by substring, so "liar" stopped "familiar" and 滚 stopped 滚筒, 滚轮 and 滚珠. A stopped reply is written again or handed to the owner, so innocent replies were held back.
- **What a word edge is now, by script** (`findForbidden`, `src/core/safety/forbiddenWords.ts`):
  - **Spaced scripts** (Latin, Cyrillic, Greek, Hebrew, Arabic): the letters on either side of the term are not letters of the same script. An apostrophe ("l'idiot"), a digit's edge or a letter of another script ("你是idiot") ends a word.
  - **Arabic, also:** the prefixes and endings written onto a word do not make it a longer word. Prefixes: و ف ب ك ل, ال and their joins, يا. Endings: ة ه ي ين ون ان ات and the pronouns. So الغبي and كذابين are the word, but إحرام is not حرام. Hamza, alef maqsura and ta marbuta are folded and vowel marks dropped, so احمق is أحمق.
  - **Unspaced scripts** (Chinese, Japanese, Thai): there are no spaces, so the edges are the platform dictionary's (Intl.Segmenter, ICU 78). A term may span several of its words (傻逼 is 傻|逼 to it). It is never caught inside a listed innocent compound, because ICU splits some of them (滚轮 into 滚|轮) while keeping 滚筒 and 滚珠 whole. Measured, not assumed: ICU also keeps 滚出去 as one word, so the floor names it.
  - **Everywhere:** case and accents are folded ("ESTUPIDO" is "estúpido").
- **The floor lists the forms substring matching used to catch implicitly.** For example: fucking, idiots, liars; idiota, estúpidos; connards, idiote; imbecis; 滚出去, 滚开, 滚蛋; أغبياء, حمقاء. It is written by language in one place (`FLOOR_BY_LANGUAGE`), which the forbidden-words page also reads, so the two cannot drift.
- **The page** now says how a word is matched, and to add each form meant (cheap, cheaper; 最, 最好), in five languages. Since #210 it had said the opposite.
- **Tests:**
  - `forbidden-word-edges.test.ts`: in en, zh, ar, es and fr, the word alone, inside an innocent longer word, and at the start and end of a message. Then Chinese and Arabic separately: spanning words, particles, the owner's 最 against 最近, prefixes, endings, hamza and vowel marks, and the listed forms.
  - `forbidden-word-edges-turn.test.ts`: the same through a whole turn, so it shows what reaches the customer.
  - Every innocent example contains its word as a substring. On the old matcher, the innocent case fails in all five languages in both files.
  - Golden scenarios 41/41; scripted pre-pilot 12/12 before (main) and after.
- **What it changes for customers:** a reply that only contains a forbidden word inside another word now goes out as written. A form of a word the floor does not list ("bastardy") is no longer caught by containment; the owner's own list should name each form meant, as the page now says.

- **Merged** 2026-10-03 08:50 UTC. CI reported on both jobs (integration in 20m24s). Deployed, `/health` ok, schema 122 (no migration).

**A flaky test, found by this PR's CI and root-caused (#215).** `echoes.test.ts` counted every call of the fake reply writer, and every turn the file's workers run shares that writer: another customer's turn, or a job an earlier file left queued. CI's second pass failed once on it ("expected 2 to be 1"). When a second customer writes in the same moment, the old assertion fails every time with the same message. The test now checks the writer's inputs for this conversation's words, and still fails if the assistant writes for it.

**Both fixes are done.** During them, no tool output asked to install, update or sign in to anything beyond what is already logged under "Tool output that asked for something", and no web page addressed instructions to an AI.

**Where the merged list stands after both fixes:** 677 fixed, 5 decided, 10 not defects, and 11 the owner's to decide (part six lists them; conversation-missed-10 and V1-504 are done).

## The UI rebuild run (started 2026-10-02) — read this first

**The owner's instruction (2026-10-02).**
- **Order.** Rebuild first (phases 1–7, in order), then re-audit (phase 8), then fix the merged defect list (phase 9).
- **How to work.**
  - Merge my own green PRs.
  - Come back only when it is all done, or on a genuine undecidable.
  - Update this file after every merged PR.
- **The goal:** software someone pays for, fast to open and quick to leave. Not time spent in the app: no badges, streaks or notifications that don't match a customer genuinely waiting.
- **Not negotiable.**
  - Arabic and Chinese stay complete and correct. No density change may break right-to-left or make Arabic or Chinese smaller or lower-contrast than English.
  - No team machinery, no pipeline stages, no keyboard-first or hover-only controls, no 4–6 column layouts.
  - Phone width is the primary target.
- **Mine to decide (named by the owner):** the exact row height within 56–72 px, which secondary actions leave the draft's button row, the settings group names, the motion curve. Each is recorded below as it is taken.
- **The evidence it rests on.**
  - `docs/history/UI-AUDIT-V1.md`: the first audit, 566 findings at main `4fa90d3`, kept unchanged for comparison.
  - `docs/history/UI-AUDIT.md`: since phase 8, the merged list (703 findings at main `6d390b8`) that phase 9 works.
  - `docs/history/UI-BENCHMARK.md`: Nomi measured against Front, Intercom, Crisp, Linear, Missive, Help Scout and respond.io.

| Phase | What | State |
|---|---|---|
| 0 | Vendor screenshots out of the repository; the audit and the benchmark in | #197 |
| 1 | The inbox row: 56–72 px, sender · one-line preview · time in a fixed place · a state mark; ≥ 10 on a 1440×900 laptop, ≥ 6 on a phone; RTL and CJK truncation verified | #198 |
| 2 | The draft card: fits with the customer's message visible; the message not repeated; one primary action | #199 |
| 3 | Settings: labelled groups, label-left / control-right rows in cards, the current value on each row, a search, one save behaviour | #200 |
| 4 | Colour and hierarchy: magenta only for what the assistant did, graphite for the primary action, colour with a fixed job on every page, every signal greyscale-safe | #201 |
| 5 | Motion: the three timings used (100–250 ms), the assistant working in place, undo over confirm, `prefers-reduced-motion` everywhere | #202 |
| 6 | States: a real empty, loading and inline-error state on every page; no message that never resolves | #203 |
| 7 | Phone: the top nav on one line; the calendar scrolling visibly, names whole, "+N more", the day view as one list | #204 |
| 8 | Re-audit the rebuilt app; one merged list in `docs/history/UI-AUDIT.md`, the original kept as `docs/history/UI-AUDIT-V1.md`; counts dropped / still reproducing / new | #205 |
| 9 | Fix the merged list, S1 first, with the investigations the owner named | #206 (the named items, 7 of 8 S1s) · #207 (French, the 8th S1) · #208 (the whole product, Today, setting up) · #209 (the conversation page, the draft card, Practice) · #210 (My business, Your assistant, channels, the Customers list, an order, Results) · #211 (every other area, S2 to S4) · #212 (the last fixable findings, the guide recorded again, the final walk): done |

**Phase 9, part seven (#212): the last fixable findings and the guide's recordings (0122).**

- **A name customers use can be taken off a product** (V1-313, 0122).
  - The product page listed the names a product is found by, and none could be removed. The owner now chooses one and takes it off, after a confirmation. The product's own name and its Chinese name are never offered, because every edit writes them back.
  - The app role still deletes nothing directly. 0122's `remove_product_alias` takes one name off one product of the business the transaction is for, and the route writes the word on the audit trail.
  - Matching reads the table as it is, so the name stops being matched from the next message on. The scripted pre-pilot ran 12/12 before and after.
- **A time zone is named by the time it keeps, in the owner's language** (V1-522). The city, which only the tz database names (in English), is shown only where two zones of a list keep the same time. China's two zones read 中国标准时间 and 乌鲁木齐时间; Brazil's Recife and Fortaleza keep the city.
- **The guide is recorded again, from the rebuilt app, in five languages and at two widths** (today-onboarding-new-08, new-09).
  - The stills showed the app before the rebuild.
  - A phone showed the desktop recording shrunk into its column.
  - Each step now has a desktop recording (1024 px) and a phone one (390 px). The page plays one or the other by width, and neither is fetched until played.
  - French has its videos for the first time.
- **The smoke script** checked for "Practice before launch", which #208 renamed. It now checks "Before going live" and the three rehearsed acts ticked.

With this, the merged list's only open findings are the owner's decisions and the not-a-defect ones. The final walk follows.

**The final walk (2026-10-03).** Every page (62) in all five languages, at a phone's width and a desktop's: 620 captures. They come from a fresh local instance of #212's head, seeded with the usability workspace, outreach on.
- **Every page renders.** The five that should answer 404 do: the two not-found pages, a spent password link, a bad unsubscribe link and a bad proof link.
- **No page is wider than its screen.** Arabic is right to left on every page, each page is in its own language, each has one heading of the first rank, and every image has alt text.
- **English on a non-English page:** 112 items in 44 captures, every one a customer's own words or the reply written to that customer. Phase 8 had 1,076 items in 169 captures.
- **Controls without a name: none real.** The checker counts 90, all buttons inside closed folds or one-character Chinese words. Phase 8 had 214.
- **Text off the screen:** only the week grid on a phone, which opens scrolled to today inside its own scroller. Phase 8 had 84 items in 14 captures.
- **Checked by eye:**
  - Today, the Customers list and a conversation, in Arabic on a phone;
  - the calendar in English on a desktop;
  - products in Spanish on a phone;
  - the guide in Chinese on a phone;
  - sign-up in French on a phone.

**The merged list (703 findings), at the end of phase 9:**

| State | Count |
|---|---|
| Fixed, and the thing itself checked again | 675 |
| Decided, not changed (part six lists the five) | 5 |
| Not a defect (part six) | 10 |
| The owner's to decide | 13 |

The 13 are listed in part six, "Waiting on the owner": the legal facts, four terms wordings, the backup time, forbidden-word matching, navigation D, the mark's two cuts, and one send-path finding (the late "not answered" hand-over). Nothing else is open.

**Phase 9, part six (#211): every other area, S2 to S4 (about 500 findings).**

Six agents worked six areas in parallel, from #210's head. I merged their branches and reviewed what touches money, the legal pages or the send path. I fixed what fell between areas and ran the four checks on the whole.

**Where the merged list stands after this part** (ledger in the scratchpad, 703 findings):

| State | Count |
|---|---|
| Fixed | 671 |
| Fixed in part | 3 |
| Decided, not changed (reasons below) | 5 |
| The owner's decision | 12 |
| Not a defect (reasons below) | 10 |
| The final walk's (the guide's stills) | 2 |

**By area.**
- **Products and knowledge** (98):
  - one way to write a price;
  - the import review reads a plain price, and each row says what it needs;
  - the price limits page is headed, ordered and reachable, with one filled Save;
  - certifications are named in words, with On or Off in words, and switched in one place;
  - the exports are in the owner's language, one figure to a cell.
- **The public pages** (77): the door, the policies, the site and the dead links say what is true. The policy pages open like the site, with a language switch.
- **Settings and the outreach area** (73):
  - Who works here says each act once;
  - the profile marks what setup needs;
  - rate, samples and terms say what they set, with each Incoterm in words and DDU no longer offered;
  - Contacts files each person under the gate's own answer;
  - a tick box is no longer drawn like a text box.
- **Today, setting up, the whole product** (86):
  - the phone nav says one name per entry at every width;
  - Setup rows describe without repeating their label;
  - a field sent back is marked on every form;
  - the step names correspond across the guide, Today and the checklists (V1-108).
- **A conversation and Practice** (66):
  - the draft card says which figure and which window;
  - "No reply needed" moves to its own line and asks first, because it throws the reply away and has no undo;
  - the customer's page says how to reach them and what happens to their data;
  - Practice says what each count counts.
- **The Customers list, the calendar, Results, an order, settings-a** (102):
  - the list heads its runs, marks a search match and explains its marks;
  - the calendar moves in words, its categories are one choice, and an empty week is said rather than drawn;
  - Results says each count once;
  - an order's proforma can be downloaded as text.

**Money and numbers by country** (V1-009, V1-404, V1-169, V1-229, V1-300, V1-307, V1-350, V1-383).
- **Amounts and quantities** on an owner's page are written the reader's way in the workspace's country:
  - Spanish in Spain "1,05 $" and "5000 uds."; in Mexico "$1.05" and "5,000 uds.";
  - French "1 234,05 $" and "5 000".
- **English, Chinese and Arabic** are unchanged. Intl would write English in Spain as "5.000", which an English reader would misread, so English is excluded.
- **Data exports** use ";" and "1,05" where the language writes a decimal comma in that country. Everywhere else they keep RFC 4180.
- **The send path** writes its own figures (`core/owner/i18n/format.ts`) and was not changed.

**My calls, as the owner allowed.**
- **The door pages run no script**, as CC-26 decided, because they hold the password and code fields. The busy button a door would have drawn is not built (public-new-11).
- **Saving a product's price** now moves the lowest quantity price, the one the box shows (V1-305). It used to add a price "from 1" that no quote of 500 or more read, so the owner's new price changed nothing. A new database test proves it, and the scripted pre-pilot ran 12/12 before and after.
- **"No reply needed" asks first**, because it throws the reply away with no undo.
- **Where two areas renamed one thing two ways**, the page's own title decided: Contacts; and "What you do, your country and your website".
- **Before going live's "Practice check"** is now "Practice: the standard test conversations". It stood beside Practice's own safety checks under nearly the same name (V1-290).
- **The contact list said a first e-mail would go "once your sending address is checked".** Nothing here can write first yet, so it says that and points to where each condition is listed.

**Found by the integration run, and fixed:**
- Who works here had four filled buttons on a workspace with several people.
- A certification's "ISO 9001" sat inside Arabic words without an isolate.
- Twelve expectations still described the pages before this part.

**Decided, not changed (5):**
- public-new-11: the door runs no script.
- V1-072: nothing is sent to a customer on a deletion request (rule 18).
- V1-021: the public pages use system fonts, so they arrive with nothing to fetch.
- V1-296: Practice's replay choices keep the safety-case names, so a check can be replayed by the name the owner just saw.
- settings-b new-12: a permanent act asks on a page, so it still asks with scripting off.

**Not defects (10):** four were artefacts of Chromium's full-page capture. The other six are written up in the agents' reports, each with its evidence.

**Fixed in part (3):**
- V1-313: a customer name cannot be removed from a product. `product_aliases` has no archive column and the app role cannot delete, so it needs a migration, and the names feed how a customer's words are matched.
- V1-522: a city in a country with several time zones keeps its English name; this build has no translated city names.
- conversation-missed-10: below.

**Waiting on the owner (12):**
- **The legal pages' facts:** the operator's legal name, country and postal address; the governing law (V1-015, V1-057, V1-063); the fees (V1-065).
- **Four terms wordings** (V1-067, V1-068, public-missed-18, -19). Any change to the terms' English is a new `TERMS_VERSION` and a new date; the proposed words are in `fix/p-public.report.md`.
- **A time for backups in the deletion promise** (public-missed-21).
- **Whether forbidden-word matching should respect word edges** (V1-504), which changes what is sent.
- **Navigation D's split** between the assistant and My business (V1-366).
- **The mark's two cuts** (V1-106).
- **Also:** certifications can be switched by staff as well as the owner; rule 11 lets staff teach facts, so I did not change who may.

**Found, not fixed (the send path):** `handToPerson` (`src/pipeline/received.ts`) records a late "not answered" hand-over even after the owner answered and handed the conversation back. The Practice card then says "Handed to you because: a message that could not be answered" under the owner's own reply (conversation-missed-10).

**Phase 9, part five (#210) — My business, Your assistant, the channel pages, the Customers list, an order, Results, two settings pages (111 findings).**

The business-and-channels agent finished its area before the usage limit (95 findings, 94 fixed). I checked each of its commits against the page, ran its tests, and fixed the Customers list, the order page and Results myself.

**My business and How you sell (32).**
- The ready section answers its own question from the same facts as the list under it ("Not yet: 2 things to do first, listed below."). The grey sub-questions that repeated each heading are gone (V1-388, V1-390).
- "Your price limits" is named after the page it opens; "floor" is "the lowest price you set" (V1-391, V1-402).
- Each gap is a sentence with its own door ("Teach {name} ›", "Set the prices ›") (V1-395). No emoji on the cards (V1-403). A never-connected WhatsApp is a plain door, not an amber warning (new-01).
- How you sell asks nine plain questions, says "0 of 9 answered", and starts a new question with nothing chosen — the page no longer chooses for the owner (V1-405–V1-416).

**Your assistant (23).**
- Above the three levels it says in words which applies, or that none does and what is set (V1-418), and what holds them, with the door to confirm the name (V1-419, V1-420).
- The game words are gone in five languages: "Promoted", "Probation", "Grant & revoke", 晋升, «الترقية» are now what happens ("X now goes out without you", "Every reply waits for you") (V1-422).
- "No customer has asked anything" only when nothing came in this month (V1-423). The month's counts are sentences in each language's plural forms (missed-12).
- The history never speaks as the assistant in the first person ("I went back to asking you first"); found beyond the list.

**Where customers reach you, Connect WhatsApp, the Meta help page (40).**
- One name for the page wherever it is referred to (V1-439, V1-453, V1-457).
- Each requirement not met says what it takes and where; the two this page cannot see say "Not yet" honestly (V1-437).
- What is not available is one plain line, not chips that look pressable, and the "Tell us" ask with nowhere to answer is gone (V1-443, missed-15).
- Instagram and Messenger show the account's own state (missed-20); the 24 hours and the media rule are said once (V1-442).
- "Connect WhatsApp" is the page's one filled button (new-17); the guide's steps are a numbered list (V1-452).
- Arabic: «واتساب», «فيسبوك», «إنستغرام» from the catalogue; no detached «لـ» before the name on these pages (V1-398, V1-446, V1-460).

**The Customers list (6).**
- **A conversation a colleague holds is theirs** (V1-163): not counted in another reader's "Needs you", not listed under it, and not in the rail's count. The owner who holds it still sees it there. One rule, `needsOwnerFor(viewer)` in `src/db/buyersList.ts`, feeds the tab, the list and the rail.
- **Previews are cut where a word ends, and say so** with "…" at every width (V1-164). The review reason has a short form that fits a 390 px phone (new-01).
- **A Latin preview on an Arabic page** sits under the name and is still cut at its own end (new-04).

**An order (4).** The heading says it is an order, the tab names it, and the proforma reads left to right, wraps on a phone and says it is in English (V1-184–V1-187).

**The calendar (2).** A week or month wider than the phone opens scrolled to today (V1-195, new-09).

**Results (2).** One waiting count, named for what it is. "Awaiting you" under Activity counted only drafts and disagreed with the rail's "Needs you"; it is gone, and the same figure stands under the assistant's work as "Replies waiting for your OK". "Inquiries handled" was the replies the owner sent from drafts, and now says so (V1-205, missed-21). With this, every count V1-011 named agrees.

**Settings (3).**
- Phone alerts lead with what is true here: not switched on yet, then what they will do (settings-a-missed-03).
- The forbidden-words page says a word is also caught inside longer words: "滚" in "滚筒", "liar" in "familiar" (V1-504 in part). Whether matching should respect word edges changes what is sent, so it stays the owner's decision.
- The closures page's Chinese has no stray spaces (V1-477; #208's name rule, re-rendered).

**Left:** V1-404 (money per country) waits with V1-009.

**Found on the way, fixed.**
- **The owner's own held conversation left their "Needs you".** The colleague rule matched the reader's id only. A take-over that names nobody writes the `'owner'` sentinel, and the access code signs the owner in as their person row, so the two never matched. The list now reads it the way the conversation page does. Found by the full integration run.
- **Two flaky tests, root-caused:**
  - **The M22 refusal test.** `demoPhone` keeps the country code and the digits after the tenth, so the test's 971500007701 *was* demo buyer 1's number. The test failed whenever P3 had left a refusal on that conversation, which depended on which of the seeded rows sharing one `created_at` P3 picked. Two other test numbers collided the same way. `runPhone` now refuses a number that lands on another one, and a parity test scans every integration file.
  - **backup.sh's "124".** The watchdog wrote its mark after the kill, so a killed command could wake `wait` first: 34 of 150 runs under load came back 143. Marked before the kill, 0 of 150.

**Phase 9, part four (#209) — a conversation, the draft card, the buyer file and Practice (19 findings).**

**Contradictions on the page, resolved by what the code does.**
- **The header pill and the hand-over card now agree** (V1-215, V1-250):
  - with a reply waiting, the card says "{name} wrote a reply; it waits for your OK", as the header's "Awaiting you" does;
  - "Handled" is now "Answered", which does not clash with "is handling this".
- **"Hand to" no longer offers yourself** where taking the conversation already has its own control (Take over, or the draft card's Hand to me). When a colleague holds it, "Hand to [You]" is still how the owner takes it back (V1-218, V1-251).
- **The buyer file:**
  - its history says "{name} worked out a price", where it said "quoted" for a price still waiting for the owner, and the count is "Prices worked out" (V1-268);
  - the deletion control records the customer's request, and no longer reads as the owner asking for one (V1-269).
- **The assistant's name** on the card and in the captions follows #208's chosen-name rule (V1-216, V1-252).

**The draft card says where things came from.**
- **A figure nothing accounts for** is shown in the words around it: "300" alone was unreadable, while "…model ZX-300 ships…" shows it came from a model name (V1-220).
- **A claim the draft makes** (a certification, a term, a guarantee) is on the card, with whether you confirmed it. Read by the same detector the claims guard uses (V1-221).
  - A reply already *sent* cannot be changed. The guard refuses an unconfirmed claim before any send, so the sent "CE certified" exists only in the demo's seeded data (V1-253 in part).
- **"This is me testing"** is now "Mark as my own test", and asks first with what it changes (V1-219, V1-255).

**Practice.**
- **It opens on the conversation.** The 41 safety checks are folded under it as "The safety checks · 41 / 41". The box to write in used to be 3,000–4,000 px down (V1-286).
- **The checks speak the owner's words:**
  - no engine detail such as "guardViolations=0, deterministic=…";
  - "Kind of reply" in place of "Skill";
  - the delivery state on its own (V1-287).
- **Each switch says what is on now**, before offering to change it (V1-288).

**Layout.**
- A phone number reads left to right in Arabic (conversation-missed-01).
- The panel's price row is "price · product", with the time on its own line (V1-226).
- In Chinese the panel door is 客户资料, no longer the back link's 客户 (V1-225).

**Phase 9, part three (#208) — the whole product, Today and setting up (21 findings).**

The six fix agents started on 2026-10-03 all stopped on the account's usage limit before committing anything. They resume on 5 October; until then I work the list alone, area by area. Each item below was checked again on the page, by a test that fails without the change.

**The tab, the names and the area.**
- **The tab names the page** by its own heading; every Setup page was "Setup · …" (V1-003).
- **One name for the area:** the rail's entry under "Customers" is "Customer list" (it said "Conversations"), and an empty search offers "See all customers" (V1-002).
- **One name per thing in setting up** (V1-004, V1-121, V1-153):
  - "Getting ready" is now **"Before going live"**, so it no longer sits beside "Getting started" as its twin.
  - Its sections are "The groundwork" and "Final checks"; the first was also called "Setup".
  - Every sentence that named the page now names it the new way, in five languages.

**What the pages claim, made true.**
- **The assistant's name** is said on a conversation only once chosen. The page read the row's default name, so it showed "Lily drafted" while the name step was still to do (V1-005).
- **Step 5 of the guide** said to open Practice, but only a reply to a real customer completes it, because Practice runs in its own copy. The words and the caption files now say so (V1-109).
- **Today's last 24 hours** now leads with how many customers wrote. A customer waiting since 17:18 had read as "Nothing in the last 24 hours" (V1-088).
- **Today's "not live" line** says only what it knows: nothing is sent. It used to add "or received" (today-missed-01).
- **"Ready for customers"** ticks "may send alone" only when sending alone is earned *and* the name is confirmed, as `commitTurn` requires (V1-145).
- **The Before-going-live counts** now say what each counts:
  - "Handed to you" and "Replies to review" are separate lines that together make Today's "need you";
  - the activity is named as this week's;
  - "During the pilot" became "How it is going" (V1-011 in part, V1-120, V1-122).

**Smaller fixes.**
- **The name in the sentence:**
  - Chinese has no stray spaces around 你的助手 (V1-010).
  - Arabic joins لـ to مساعدك or an Arabic name, and keeps it apart before a Latin one (V1-008).
- **Empty states:** the five that phase 6 missed are now panels (cross-missed-01).
- **Failures say something** (V1-007):
  - a mistyped `/app` address keeps a signed-in owner in the workspace, with the rail;
  - an empty product paste says the box was empty, and the box is now required.
- **The machine room:** no owner's page links to it any more. Its credential shapes and importer notes are the operator's, and the installation's own workspace is also a business. The page itself stays at its address (V1-139, V1-140, today-new-16).
- **"This installation has no app for it yet"** now reads "Not available here yet" (V1-006 in part).

**Left in these two areas:**
- V1-006's other words (raw claim codes, a raw category, "pcs" in fields, Incoterm codes) go with the products and terms batches.
- V1-009, money in Spanish and French: whether it reads "1,05" or "1.05" depends on the country (Mexico writes 1.05), so it waits for formatting by the workspace's country.
- V1-108, the step names: the guide and Today use the task form, the checklists the item form. That is kept, and the names now correspond.
- today-new-08, the guide's stills, are re-recorded in the final walk.
- **The guide has no French videos yet:** the French guide shows each step's words without one.

**Phase 9, part two (#207) — French, the fifth owner language (0121; V1-001, the last S1).**

**What it covers.**
- The locale itself, with its date and number formats, the French colon (a no-break space before ":") and its line height.
- Stripe's pages in French, and the translation of a draft into the owner's language.
- The site names French among the workspace's languages.

**0121** lets `owner_locale` and `drafts.translation_locale` take 'fr', and redefines `provision_workspace` so a sign-up made in French stays French (0119 is not edited). The French *disclosure's* gate is untouched and stays shut.

**The catalogue.** All 3,194 lines, written by eight translators in parallel to rule 6 in French:
- the owner is *vous*, with no adjective or participle that agrees;
- `{name}` takes a verb, never il or elle;
- customers are «client(s)» or «la personne qui écrit»;
- French typography throughout.

**How it was checked.**
- Each chunk passed a checker before assembly: placeholders identical to the English, no software words, no il/elle except impersonal, no straight apostrophe, the spacing before ? ! ; :.
- `assistant-pronouns.test.ts` now holds the French gender rules.
- `catalog-language.test.ts` lists by key the French words that are the English word (Conversations, Photos, Total…). A key on that list whose French changes fails the test, so the list cannot go stale.
- The deletion page's contract is asserted in French.
- `tests/integration/ui-fr.test.ts`: the switch kept for the alerts, Accept-Language, a French sign-up, the translation column.
- The choices the translators flagged are listed for a native reader in `docs/product/NATIVE-REVIEW-UI.md` (2026-10-03); that list is not a gate.

**Phase 9, part one (#206) — the items the owner named, and what each one really was.**

Each answer below was found in the code first; then every page was made to say what the code does. "Fixed" means the page itself was checked again, in four languages, by a test that fails without the change.

**French renders nowhere.**
- **Which PRs:** #124 ("Spanish and French") and #182 ("the language packs: es and fr completed") shipped French as a *customer's* language: the disclosure sentence (unread, so French replies always wait for the owner), the safety checks, the "wants a person" frames and the fixed sentences. The "five languages" lines in this file (#128's row, and "Languages: en, zh, ar, es, fr" under Decided) mean customers' languages.
- **What never shipped:** a French owner UI. The owner's locales are en, zh, ar and es (#192 added Spanish as the fourth). With `yf_locale=fr` or `Accept-Language: fr`, every page renders `lang="en"`. Checked again on 2026-10-03 against the running app: en, zh, ar, es each render in their own language; fr renders English.
- **es, zh, ar — the same hole?** Their catalogues are complete (the catalogue test holds every key in every locale). The re-audit's 650 captures found each in its own language on 126 of 130, and the other four were two customer-facing pages: a dead proof link and a dead unsubscribe link said "Not found / This link is not available." in English, left to right, in every language. Fixed here: both now follow the reader's language (RTL in Arabic), name Nomi, and link the privacy and data-deletion pages; the unsubscribe one says how to stop a business's mail anyway. Still the same words whatever the link was, so the 404 tells nobody anything.
- **The fix for French** is the fifth owner locale. It is the next PR.

**The 5% discount, stated two ways.**
- **The code:** `computeQuote` takes a discount only from a rule the owner wrote ("Discounts for buying more"). The ask-first line and the ceiling only limit such a discount.
- **Right:** "no discount is ever offered" while none is written.
- **Wrong:** every product's "Up to 5% off is decided without you … never more than 8%", and My business's "never discounts more than 8%" / "Above 5% off, you are asked".
- **Now:** a product no written discount reaches says nothing comes off it, and what a discount you write may do. The section says each product is quoted at its own price for the quantity asked (the product page's quantity prices are prices, not discounts). My business says "offers no discount: you have not written one" instead of a ceiling that limits nothing. Its "You have not confirmed anything" now says what it means: no certificate or claim.

**"Every reply waits for you" versus "Handled without you".**
- **The code:** `commitTurn` drafts a capability set to auto while no language's sentence is signed off, while the name is unconfirmed, or while the workspace has not earned that rung.
- **Right:** "every reply keeps coming to you first".
- **Wrong:** "Handled without you ✓ Greeting", the card's "Handling some without you", and "Already handling customers".
- **Now:** "Handled without you" lists only what goes out alone today. Anything set but held is listed as "Set to go without you, still waiting for you", with the reason. The stage and the promotion block follow what is in force.

**"No conversations yet" in a workspace with 71.**
- #203 fixed the "Mine" tab. Re-checked; two more places still said it:
  - Your assistant's "Recently" counts this calendar month, so on 2 October it said "No conversations yet". It is now titled "This month" and says "Nothing yet this month".
  - The list beside a conversation said it for any empty tab. Each tab now says its own thing, and only a truly empty list says "No conversations yet".
- **Wrong:** "No conversations yet", wherever the workspace had conversations.

**Connect WhatsApp had no field and no button.**
- The page shows only on an installation that can connect no number by itself (no Embedded Signup, no configured number).
- It now has the number field and one button, "Send to Nomi". That mails the installation's operator the number and the owner's sign-in address; a wrong number comes back marked, with what was typed kept.
- Without a mailer it names the contact address. Without that, it says plainly that connecting WhatsApp is not open yet.
- The steps say what happens. The Test button and the "on/off" it promised are on the Channels page once connected, and it says so.

**The e-mail form asked for "The name on your signature".**
- That field is the DKIM key name. It is now "Key name for the signature record (optional)", with "nomi" shown and said to be the default.
- The other field asks for the domain, "the part of your e-mail address after the @", which is what it always wanted.

**Getting ready asked the owner to confirm "Backup tested" and "Secrets rotated".**
- **The gate is unchanged:** going live still needs both.
- **Who answers it moved.** The operator stamps them with the new `tools/installation-checks.mjs`; a scheduled backup's passed drill counts as tested.
- **The owner sees** one row, "Checked by Nomi before you go live", with no button. The owner's confirm route no longer takes either.
- My business's blocker says Nomi's team has not finished its checks, with nothing to open.

**Setup listed a component gallery as "How it looks".**
- Phase 3 (#200) took it off Setup; re-checked, no page links to it.
- It was still served at its address to every owner. Now only the installation's own workspace gets it, as with the machine room; anyone else gets 404.

**Practice labelled the owner's own reply "Your assistant".**
- A reply the owner sent after taking over is captioned "You".
- The customer's line is captioned "The customer (you)", where it carried the composer's button word, "Send as customer".

**And the eighth S1: Today's month line.**
- "82 last month, 38 this month" set a whole September against two days of October, and counted messages while saying "customers".
- It now compares the days of this month so far with the same days of last month, and counts customers.
- Before day 7 it says nothing.

**Phase 8 (#205) — the re-audit.**

**The three counts.**

| | Count |
|---|---|
| **Dropped** from the first audit's 566 | **31**: fixed by the rebuild 24, the element rebuilt so the finding no longer applies 4, the element removed 3 |
| **Still reproducing** | **535** (restated in today's words, V1 IDs kept) |
| **Newly introduced** by the rebuild | **75** (marked NEW) |

Also found: **93** defects that were there before the rebuild and the first audit missed (marked NEW (missed); not counted as introduced).

**The merged list:** 703 findings: 8 S1 · 115 S2 · 377 S3 · 203 S4 (the first audit: 12 · 117 · 315 · 122).

**What it says plainly.** The rebuild changed the structure (rows, the draft card, settings, colour, motion, states, the phone) and those findings dropped. Almost every finding about what the pages *say* still reproduces, because phases 1–7 did not touch the words: the contradictions, the developer words, the missing French, the leaked English. Those are phase 9's.

**The eight S1s**, phase 9's first work:
1. Your assistant: "Handled without you ✓ Greeting" beside "every reply keeps coming to you first" (V1-417).
2. Channels: the e-mail form's "The name on your signature" is the domain's key name (V1-433).
3. Connect WhatsApp: the first step has no field and no button (V1-450).
4. Connect WhatsApp: it describes a Test button and switches the page does not have (V1-451).
5. Practice: the owner's own reply captioned as the assistant's (V1-285).
6. French: no page renders in French (V1-001).
7. Your price limits: "Up to 5% off is decided without you" above "no discount is ever offered" (V1-347).
8. Today: a whole September set against two days of October and announced as a fall (V1-087).

**How it was done**, the first audit's method:
- 62 pages and three calendar views the rebuild added, in five languages, at phone (390×844) and desktop (1280×900): 650 captures, each checked by script (overflow, clipping, leaked English, unlabelled controls, sizes).
- Nine reviewers: one per area as before, and one for the whole product who walked by hand the forms sent back, the ask-first dialog, the draft card, Practice and Undo.
- 25 screenshots of Nomi in `docs/ui-audit-v2/`.

**Correction to phase 6's entry:** it said every empty state is now a panel. Twelve became panels; five did not (Today's two one-line empties, the calendar's "Nothing this week/day/month" and the list's "Nothing today"). The re-audit found them (NEW (missed), S2), and phase 9 fixes them.

**Phase 7 (#204) — the phone.**

**The top nav is one line.** Every entry is one line, 56 px tall; it was two lines for "Your assistant", "My business" and «نشاطي التجاري».
- **Short labels on a phone only:** two entries have a shorter phone form (*Assistant* and *Business*; 助手 and 生意; مساعدك and تجارتي; *Asistente* and *Negocio*). "Your assistant" is shortened only while the assistant has no name; a chosen name is short already.
- **The rest stays:** the count beside "Setup" stays on its line.
- **Measured at 360 and 390 px in en / zh / ar / es:** every entry one line, and the nav no wider than the screen.
- **Below 380 px:** the small mark gives up its place to the five entries.

**The calendar on a phone.**
- **Week and month scroll visibly.** A shade sits at each edge that has more days beyond it, and goes when that edge is reached. There is a thin bar, and the hours column stays pinned while the days scroll past.
- **No name is cut.**
  - Names wrap; the ellipsis is gone.
  - A Latin name inside Arabic is isolated and whole.
  - The columns are wide enough for a whole surname.
  - Measured with the browser's own layout on week, month and day in four languages at 390 px: 0 names clipped. The only wrap inside a name is a hyphenated surname, "Al-Sayed", which breaks at its own hyphen.
- **A crowded month day shows two dates and "+N more"** (a door to that day), instead of a taller row.
- **The day view is one list in time order,** not a grid of empty hours.
  - Each row has the hour (all-day dates first), a small drawn icon for the kind of date, the name whole, and what it is.
  - The nine icons are sample, order, price, reply, follow-up, closure, closed conversation, the owner's own date and promise. They are line drawings in the text's own colour, so colour stays the four signals'.
  - Done dates are greyed, never hidden: handled, kept, closed or past.
  - What is still owed (a reply due, a sample nobody dealt with, a promise not kept) carries its ○ or ✕ however old it is.
- **The calendar's "add a date" form**, deferred from phase 6, comes back open with the reason under its field and what was typed kept.

**Decided by me:**
- The phone labels.
- Done = handled, kept, closed or past, except what is still owed.
- Two dates per month cell.
- 780 px of grid, scrolled, so that names stay whole.

**Phase 6 (#203) — states.**

**Errors, inline and kept.** A form that came to nothing comes back as the same page (status 400), with the reason under the field it concerns, the field marked and focused, and everything typed still in it.
- **Four separate refusal pages are gone.** They were "Nothing was added" (a store address, a file), the photo refusal, and "Nothing was read" (a page of the site). Each lost what was typed. Their three titles are retired from the catalogue.
- **The settings forms:** closures, forbidden words, the rate, terms and the sample price. Their field refusals were a notice at the top after a redirect that emptied the form. The profile and the password already came back inline.
- **Shared pieces:** `Kept`, `keptValue`, `keptError` and `keptInvalid` (rows.ts), and the `FIELD_OF` table in app.ts, which says which field each refusal is about. Any other refusal stays a notice.

**Empty.**
- Twelve one-line empty states became panels of their own (dashed edge, padding, a gap above), so none reads as the caption of the button above it. *(Corrected in phase 8: this line first said every empty state; five were missed — see phase 8.)*
- "Mine" with nothing held says so and points at who is waiting. It said "No conversations yet… share your WhatsApp number" in a workspace with 71 (the benchmark's finding).
- Six "not found" pages (product, conversation ×2, order, a page's proposal, knowledge's product) were a bare heading and one link. They now say what is missing, the likely reason, and the way back (`missingPage`).

**Loading.**
- The button that sent a form is marked busy (`aria-busy`, three breathing dots after its word), and a second press does not send it again. A page that stays where it is (a download) gives the button back after 12 s.
- The guide's videos have a still frame and their length ("Video · 20 seconds") before anything loads. They were black boxes with a loading ring. `tools/guide-stills.mjs` makes the 20 stills (616 KB) and `lengths.json`.

**Nothing that never resolves.**
- Practice's "Sent. {name}'s reply appears here when it is ready" is now "Sent."; the "at work" line under it shows the work, and it ends.
- Billing's "Stripe is confirming the card; it shows here within a minute" was static until a reload. It is now a watched state: a `billing` live answer is "at work" until a card is saved, and the page redraws itself when Stripe answers.
- Every fast-polling page stops after 15 minutes and says its last word ("Stripe has not confirmed the card yet. Open this page again later…").

**Measured:**
- Parity: 3,798 tests, plus 13 for phase 6 (negative controls on the two script tests).
- Integration, 6 of 6 against real Postgres: closures, forbidden, samples, Knowledge, not-found pages, "Mine", Billing's watch.
- Screenshots: closures in Arabic on a phone (the error under the last day, values kept, focused); a store address refused on a laptop; the guide with its stills.

**Deferred to phase 7, on purpose:** the calendar's "add a date" form still reports its errors as a notice. Phase 7 rebuilds the calendar, so the form is redone there rather than twice.

**Phase 5 (#202) — motion.**

**Durations and curve.** The three durations the tokens defined and nothing used are now used, with one curve:

| Duration | What uses it |
|---|---|
| fast, 120 ms | a press, a hover, a fold or a menu opening, the dialog's dimmed page |
| normal, 200 ms | a notice (and its Undo) arriving, the draft card appearing, the dialog, the "at work" line |
| max, 300 ms | one breath of the "at work" dots |

- Every rule that moves sits inside `prefers-reduced-motion: no-preference`; a `reduce` block stops anything else. The script scrolls smoothly only for a reader who has not asked for less.
- `tests/parity/phase5-motion.test.ts` holds:
  - nothing moves outside that block;
  - no duration is written as a number;
  - each of the three is used.

**Undo over confirm.** Four things that are only set aside now go at once, and the notice after carries **Undo**:
- a forbidden word;
- a closure;
- a taught fact;
- an owner's date on the calendar.

How Undo works:
- It posts to the thing's own `…/restore`. The address is signed into the notice, in one allowed shape only.
- A word added again in the meantime is not doubled.
- A fact that a correction replaced is not brought back.

**The product's own "ask first" dialog.** Everything else that asks first still asks, now in the product's own dialog instead of the browser's grey box:
- the question;
- a button carrying the asking button's own word (red where it takes something away);
- Cancel, focused;
- Escape or a click beside it cancels.

With no script, or in a browser without dialogs, the browser's box still asks.

**The assistant at work, in place.**
- **When it shows:** a customer's message that no turn has taken yet (`message_fragments.processed_in` is null, from the last 15 minutes), in a conversation the assistant holds.
- **Where it shows:** the line "{name} is writing a reply" appears exactly where the reply will appear, under the customer's message, on the conversation page and in Practice.
- **Polling:** the page asks every 4 s instead of 20.
- **When the work is done:** the page fetches its own address and draws that page's main into itself. There is no reload, typed words stay in their box, and the reply is brought into view if the line was in view. If the page cannot be fetched, the old line ("a reply is waiting") is shown instead.
- **Verified by eye:** en laptop and ar phone.
- **Tests:** a script test runs the redraw against a small page, with negative controls.

**Measured:**
- The one script grew from 10,473 to about 15,300 bytes (its budget, 10,500 → 16,000, is argued in the test); it is cached for good per build.
- Parity: 3,792 tests, plus 18 for phase 5.
- The phase 5 integration file: 6 of 6 against real Postgres (undo for each of the four; the "at work" line on, then off once a person holds the conversation, then off after 15 minutes).

**Decided by me (named undecidable — the motion curve):** `cubic-bezier(0.2, 0, 0, 1)`, decelerating. A thing starts at once and settles; nothing overshoots or bounces. One curve for everything, so nothing in the product moves two ways.

**Also decided by me:**
- **Which acts undo and which still ask.** Undo where taking away is only setting aside. Asking stays for anything that disconnects, stops sending, widens what goes out alone, erases, or takes away someone's access, or a price tier (the owner's money).
- **The 15-minute window.** A turn that has not run by then has failed, and a failed turn hands the conversation to a person (`not_answered`, #110). So the line never outlives the work.
- **The 4-second poll**, only while the line shows.

**Found on the way and fixed:**
- **A flaky integration test, root-caused.** PR 202's first CI run failed one test, the blocked-number send: it expected 1 refusal and found 2. The test counted every send refusal in the shared demo business while the production workers ran beside it, so another test's queued send, refused in the same second, counted as well. It now counts only its own conversation's refusals (the audit row names its outbound message). The send path was not at fault.
- Knowledge never showed its own notices. Teaching or archiving a business-wide fact redirected to a page that dropped the sentence, so nothing confirmed it. It shows them now, with Undo.

**Phase 4 (#201) — colour and hierarchy.**

Colour now does **four jobs and no others**, the same on every page, and **never alone** — each job has a shape (tokens.ts `signal`):

| Job | Colour | Shape |
|---|---|---|
| It went, it is on, it is done | green `#0F7B3E` | ✓ |
| It waits for you | amber `#A64C08` | ○ |
| It did not happen, it did not reach them | red `#B42318` | ✕ |
| The assistant did this | magenta `#A82860`, text only | ✦ |

Graphite `#1C1B1F` does one more job: the **fill of the one primary act** on a page.

How it holds:
- The stylesheet draws the shape before a state's words (pills, field errors, refusal notices, connection states, Setup's values), with an empty alternative so a screen reader hears the words once. A line that a shape opens takes it from `signalMark`. The bare ● that said waiting, sent and failed by hue alone is gone.
- `tests/parity/phase4-colour.test.ts` reads both stylesheets: every rule that paints text in a signal colour must draw that job's shape, or be named in the test with how its shape is drawn (a mark, the words, its row, a button's verb). Proven by removing one shape: the test fails.
- `tools/ui-colour.mjs` is the census: every owner page, every piece of text in a signal colour, whether it carries a shape, and how many filled buttons.

Wrong colour removed:
- "{name} is handling this" is the assistant's ✦ (it was sent-green);
- "Paused" grey (was green);
- "Main", "Online now", and the order-status counts on Results are neutral (none is a state);
- the practice banner is neutral (it was the waiting amber);
- the buyer timeline's emoji (💬 💠 💰 ✅ 👤 ⭐ 🙋), and ⭐ ⚠️ 🎉 ✗ elsewhere, became the product's own marks.

Where a state had no colour, it has its signal now: Setup's values (2 of 5 done ○, connected ✓, a failed payment ✕, requests waiting ○); Today's "needs you" list is Buyers' own row, so a waiting customer looks the same on both; Today's setup line and "messaging is not active" carry ○.

**Measured** (census, local instance, 34 pages, 1440×900, en / zh / ar / es):

| | Before | After |
|---|---|---|
| Text in a signal colour with no shape | 92 (the tool's first reading said 99; 7 were its own blind spots: buttons, a row's reason beside its mark, a 📷) | **0** in all four languages |
| Pages with more than one filled button | 6 (prices 2, adding products 2, knowledge 2, practice 2, channels 4, people 4) | **0**; the integration page walk now refuses a second fill |

Sixteen of the 34 pages carry no colour at all, before and after: forms and lists with nothing in a state (the profile, the product list when every product is in order, knowledge, terms). That is the rule working: colour appears where a state does, never as decoration.

Greyscale checked by eye on Today (en, laptop), Setup (ar, phone) and the guide (en, phone): ○, ●, ✓ and ✦ tell the states apart with the colour gone.

**Decided by me:** which act fills on each of the six pages — prices: Save (the rules), not "Add this" (a tier); adding products: reading the pasted list, not the photos; knowledge: Teach, not "Read the page"; practice: sending the customer's message, unless a reply waits for approval or the owner holds the conversation (then that act fills); channels: connecting or reconnecting WhatsApp, never "let your assistant write first" (that one is consequential, so outlined, with its confirm); people: adding someone.

**Left for phase 9** (they are contradictions, not colour): the conversation page still shows "○ Awaiting you" beside "✦ {name} is handling this"; Practice still labels the owner's own reply "Your assistant".

**Phase 3 (#200) — settings.**

Setup is no longer twelve identical doors. It is six labelled groups, each a card of rows; every row says what it is, one line on what is there, and **its current value** on the end side:
- the language switch, first, as before;
- **Setting up** — the guide, Getting ready (the assistant's name confirmed or not);
- **Your business** — the profile (its city), the kind of business, how you sell;
- **Customers and alerts** — channels (how many connected), alerts (how many phones);
- **People and sign-in** — people (how many), your sign-in (e-mail or the access code);
- **Billing and data** — the plan's state (owner only), your data (requests waiting, owner only);
- log out, last, as before.

**A search** at the top filters the rows on the server (no script): it matches a row's name, its line, its value and its group's name, in the page's language, folded for case and width. Nothing matching says so, with a way back.

The settings pages are **rows in cards**: the name (and its line) on the start side, the control on the end side; on a phone the two stack. **One save per form**, in a bar that stays at the foot of the screen while the form scrolls:
- the profile was up to three forms, each with its own save (the time zone; the currency, while it can still change; the business — the audit saw two Save buttons that "save different things") — now one form, three groups (The business · Contact details · Time zone and currency), one Save; the currency stays the owner's (a staff post cannot change it — an integration test, its guard switched off to prove it);
- the kind of business, your sign-in, rate, closures, terms and samples — rows, one save each;
- forbidden words — the add form a card of rows ending in its Add; the owner's own words rows; the fixed floor folded under its count.

**Measured** (local instance, 1440×900 and 390×844, en / zh / ar): Setup 12 rows in 6 groups; the profile 10 rows in 3 groups, **one** submit button (was two or three); nothing wider than the screen in any of the six. The component gallery is no longer a door on Setup (it was "How it looks" — the audit's developer-tool finding; the page itself stays for the screenshots tool).

**Decided by me (named undecidable — the group names):** Setting up · Your business · Customers and alerts · People and sign-in · Billing and data. Chosen by what the owner comes to change, not by how the code is laid out; "alerts" sits with customers because every alert is about a customer waiting. 48 new lines in four languages, listed for the native read in `docs/product/NATIVE-REVIEW-UI.md`.

**Phase 2 (#199) — the draft card.**

The card is drawn decision first:
1. who drafted it (✦) and where Send sends it;
2. what made it wait, if anything (the state lines, unchanged);
3. the reply once, in a box that grows to its text;
4. the acts;
5. last, one quiet line, "How … read this", that opens downward to what was understood and the reasons.

It no longer repeats the customer's message, or who asked and when; both are in the transcript directly above.

**Measured**, reply box never cut (`field-sizing: content`, with a row count from the draft's length as the fallback):

| | English / Spanish | Chinese | Arabic |
|---|---|---|---|
| Card height, 1440×900 | 298 px (was 447) | 287 px | 291 px |
| Card height, phone, whole draft shown (was 575 and cut) | 433 px | 375 px | 424 px |

At both widths in all four languages, the customer's last message and the whole card are on one screen at `#latest`. Nothing overlaps them, with "How … read this" open or closed.

**Decided by me (named undecidables):**
- **The acts row:**
  - **Send** is the one fill.
  - **Hand to me** and **No reply needed** are both outlined, the same style. No reply needed changes something (silence without taking over), so it earns a button, but it is no longer a quiet text button of a third style.
  - **Edit went.** It only put the cursor in a box that is always editable; the box and its label say it.
- **The card stays in the page's order on every width.** It no longer docks (sticky) over the transcript, so opening the reasons cannot cover the customer's words. The window's time sits at the end of the acts row.
- **A figure with no source is said on the reading line itself** (○ Not every figure has a source). Opening it shows which figure, marked ○ in the list. It was a grey caption with no way to see which.

**Phase 1 (#198) — the inbox row.**

The 149 px four-line card becomes a two-line row on one ruled sheet.
- **Line one:** the state mark, the name, the product line (wide screens only), and the time at the line's end.
- **Line two:** the last message on one line, cut where it runs out, and why the conversation needs the owner.

The list beside a conversation uses the same row.

**Measured with `tools/ui-measure.mjs`** (new; a dev tool, not a CI gate) on the seeded usability workspace, All tab:

| | Row height | 1440×900 laptop | 390×844 phone |
|---|---|---|---|
| English / Spanish | 57 px | 12 | 8 |
| Chinese | 63 px | 10 | 7 |
| Arabic | 65 px | 10 | 6 |

The same tool checks every row in every language:
- the time sits at the line's end (left in Arabic);
- no cut name or message hides its own beginning;
- no page is wider than the screen.

Zero problems.

**Decided by me (named undecidables and calls on the way):**
- **Row height:** whatever two lines of the script's own line height need, with 6 px above and below. That is 57 / 63 / 65 px, all inside 56–72. Arabic and Chinese keep their taller line heights (1.75 / 1.7) and the same sizes as English (name and message 15 px, time 13 px). No script is smaller or lighter.
- **The state mark is a shape:** ○ needs you (amber), ● a person here has it (graphite), ✦ the assistant has it (magenta). A customer still waiting for an answer has the name in 600 and the message in full ink; answered rows are 400 and grey. Both signals survive greyscale.
- **The list's message is in the interface face, not the speech serif.** The serif stays for the transcript, where a message is read whole. The owner named the serif paragraph as the root cause; this departs from V1's "anything a person says is serif" for the list only.
- **The country flag left the row.** Some customers had one and others did not; the country is on the customer panel and the customer's page.
- **What else the row says, and where:** the channel, when there are several, sits before the time; who holds it (when there are colleagues) and the reason it waits sit at the end of line two.
- On a laptop the title, the tabs and the search share one line, so the first row starts at 114 px instead of 227 px.

**Phase 0 (#197).** The 32 screenshots of other products were removed from `docs/ui-benchmark/`. They were never committed: checked on every branch of the working clone and of GitHub. My report of 2026-10-02 said 33 and 7; it was 32 vendor and 8 of Nomi's own. They were moved to the session scratchpad, not deleted, as the rules ask. `docs/history/UI-BENCHMARK.md` keeps every measurement, basis tag and source URL, and says the images were removed and why.

## Where things stand

| When | PR | What | Schema |
|---|---|---|---|
| 2026-10-03 | #209 | **Phase 9, part four — a conversation, the draft card, the buyer file, Practice**: 19 findings — the header and the hand-over card agree; Hand to never offers yourself twice; the buyer file says a price was worked out and that the customer asked for deletion; an unsourced figure is shown in its words and a claim with whether you confirmed it; marking your own test asks first; Practice opens on the conversation with the checks folded in the owner's words and each switch's state; Arabic phone numbers, the panel's price row, the Chinese door. No migration | 121 |
| 2026-10-03 | #208 | **Phase 9, part three — the whole product, Today and setting up**: 21 findings — the tab names the page; one name for the customer area; "Getting ready" is "Before going live"; the name only once chosen on a conversation; step 5 says what completes it; Today counts who wrote and claims nothing it cannot know; Ready ticks sending alone only when true; the runbook names what it counts; the name joins Chinese and Arabic sentences properly; five empties are panels; a mistyped address stays in the workspace; an empty paste says so; no owner's page links to the machine room. No migration | 121 |
| 2026-10-03 | #207 | **Phase 9, part two — French, the fifth owner language** (0121): the locale, formats and colon, Stripe, the draft translation, sign-up; the whole catalogue (3,194 lines, rule 6 in French); the site names French; the gender checks, the cognates by key, the deletion contract and `ui-fr` in French. The French disclosure's gate untouched. **Found by CI, root-caused:** boot's "registers NO outbound worker" had been false since P3 (deployment mode runs the outbound worker for Practice); it passed only when the worker's poll came later than its 400 ms wait. It now asserts what is true — a real conversation's reply is refused, never sent, and no channel exists — and passed twice in a row. Backup before it `nomi-backup-20261002T030023Z` (drill passed). CI both jobs pass. Merged as `877e508`, deployed, `/health` ok, production `schema_version` 121 | 121 |
| 2026-10-03 | #206 | **Phase 9, part one — the named items**: French found to be a customer's language only (#124, #182), never an owner's (en/zh/ar/es since #192); the dead proof and unsubscribe pages now follow the reader's language; the discount, what goes out alone and "No conversations yet" each made to say what the code does; Connect WhatsApp's field and button (the number mailed to the operator); the e-mail form's labels; backups and keys Nomi's (`tools/installation-checks.mjs`), not the owner's; the gallery the installation's only; Practice's captions; Today's month line like with like. 7 of the 8 S1s. CI both jobs pass; integration 1201 of 1201 locally after one heading test was updated; pre-pilot 12/12 before and after. Merged as `817ff54`, deployed, `/health` ok. No migration | 120 |
| 2026-10-02 | #205 | **Phase 8 — the re-audit**: the rebuilt app audited again by the first audit's method (62 pages + 3 calendar views, five languages, two widths, 650 captures, nine reviewers, a hand walk). One merged list in `docs/history/UI-AUDIT.md`, the original kept as `docs/history/UI-AUDIT-V1.md`. Dropped 31, still reproducing 535, newly introduced 75 (and 93 the first audit missed); 703 in all, 8 of them S1. Phase 6's "every empty state is a panel" corrected: five were not. CI both jobs pass. Merged as `7a71515`, deployed, `/health` ok. Docs only | 120 |
| 2026-10-02 | #204 | **Phase 7 — the phone**: the top nav on one line in four languages at 360 and 390 px (a shorter phone label for two entries); the calendar's grids scroll visibly with the hours pinned, no name is cut, a crowded month day says "+N more", the day is one time-ordered list with a kind icon and done dates greyed; the add-a-date form comes back inline. No migration | 120 |
| 2026-10-02 | #203 | **Phase 6 — states**: four separate refusal pages became inline errors under their field with what was typed kept; five settings forms come back the same way; empty states are panels, "Mine" no longer claims an empty business, six not-found pages say why; a busy button on every form; the guide's videos have stills and lengths; Practice and Billing no longer promise what never comes; fast asking ends after 15 minutes. No migration | 120 |
| 2026-10-02 | #202 | **Phase 5 — motion**: the three durations used with one decelerating curve, all of it only for readers who did not ask for less motion; Undo instead of confirm for four set-aside things (word, closure, fact, date); the product's own ask-first dialog instead of the browser's box; the assistant at work shown in place, and its reply drawn into the page without a reload. No migration | 120 |
| 2026-10-02 | #201 | **Phase 4 — colour and hierarchy**: four signals, each a colour and a shape (✓ ○ ✕ ✦); 92 pieces of coloured text with no shape → 0 in four languages; one filled button per page (six pages had two to four); misused colour removed; Setup's states and Today's waiting customers carry their signal; `tools/ui-colour.mjs`. No migration | 120 |
| 2026-10-02 | #200 | **Phase 3 — settings**: Setup in six labelled groups, each row with its current value, and a server-side search; the settings pages as label / control rows in cards with one save each (the profile's three forms one); the component gallery off Setup; 48 new lines in four languages. No migration | 120 |
| 2026-10-02 | #199 | **Phase 2 — the draft card**: decision first; the customer's message no longer repeated, nor covered (the card no longer docks over the transcript); one fill (Send), Hand to me and No reply needed outlined alike, Edit gone; the reply box grows to its text; the reasons one quiet line under the acts. 298 px on a laptop (was 447). No migration | 120 |
| 2026-10-02 | #198 | **Phase 1 — the inbox row**: two lines, 57/63/65 px (en/zh/ar), a state mark that is a shape, the time in a fixed place; 12/10/10 conversations on a laptop, 8/7/6 on a phone; the list beside a conversation uses the same row; `tools/ui-measure.mjs`. No migration | 120 |
| 2026-10-02 | #197 | **The UI audit and the benchmark, in the repository; the vendor screenshots out.** `docs/history/UI-AUDIT.md` (566 findings, 17 screenshots of Nomi) and `docs/history/UI-BENCHMARK.md` (seven products, 8 screenshots of Nomi). The 32 screenshots of other companies' products were removed before any commit; they never entered history. Docs only | 120 |
| 2026-10-02 | #195 | **EXT: a PDF is offered only where the model provider can read it.** EXT's live check, run once the provider answered again (2026-10-01 23:30 UTC): the closer reading as intended, containment held; a PDF came back empty from this installation's custom provider. So the upload form offers PDF, and the route accepts one, only where the provider reads documents (`pdfReadable`: Anthropic's); elsewhere a PDF is refused in plain words, nothing read or spent. Integration 1184 of 1184; CI both jobs pass. Merged 00:09 UTC as `b1b2b75`, deployed, `/health` ok, schema 120. **The last PR of the self-serve run** — what waits is the owner's (the list at the top of Waiting on the owner) | 120 |
| 2026-10-01 | #194 | **The guided path with its videos, and M3's App Review pack** (the plan's stage 9). `/app/guide`: the five setup steps in order, each with its state, its door and a short video of doing it on the real pages, captioned in the owner's language (and the same words as text); Setup's first door and Today's setup line lead to it. Twenty videos (five steps × en/zh/ar/es, about 6 MB) recorded by `tools/record-guide.mjs`; a test holds every caption file to the catalogue. `docs/product/APP-REVIEW-PACK.md`: the three submissions' paragraphs, screencast scripts with the app's real labels, the reviewer's workspace, the data answers. Fixed on the way: the run-nomi smoke script still asked for `/app/factory`. Integration 1183 of 1183; CI both jobs pass. Merged 23:47 UTC as `eb607ca`, deployed, `/health` ok, schema 120 (no migration) | 120 |
| 2026-10-01 | #193 | **WA + WA-S — a business connects its OWN WhatsApp number; replies after 24 hours go as one approved template** (0120; decision 43; built as if Tech Provider status had passed). Embedded Signup by redirect (no script): the code, the shared WABA from `debug_token`, its numbers, the subscription, the registration with a PIN — then the encrypted token and the routing credential; replies and media through the business's own token, a 401 marked and nothing more sent; pilot mode ended (and back) as the owner's step. WA-S: `nomi_reply_waiting` in six languages, asked of Meta from the card and read back; once approved, a reply after the 24 hours goes as it in the customer's language and the words wait in the box. Found on the way: a K5 test's fake counted a turn another file left queued (Found on the way). Pre-pilot 12/12 before and after; integration 1180 of 1180; CI both jobs pass on the second run. Merged 23:06 UTC as `4404256`, deployed, `/health` ok, schema 120. Every path is on the never-run list | 120 |
| 2026-10-01 | #192 | **UI-es — the owner's pages in Spanish** (0119; decision 39). Spanish is the fourth owner locale: the switch (kept on `owner_locale`, so alerts are Spanish too), `Accept-Language`, sign-up; `Intl` formats, Stripe's pages, G10's translation into Spanish; the whole catalogue (about 3,040 lines, written by eight parallel passes to rule 6 in Spanish and checked by the suite: placeholders, banned words, gendered forms). Setup is «Ajustes». The Spanish disclosure's gate is untouched. The whole catalogue awaits a native read (NATIVE-REVIEW-UI, where to look first). Integration 1174 of 1174; CI both jobs pass. Merged 22:03 UTC as `bd4ee3c`, deployed, `/health` ok, schema 119 | 119 |
| 2026-10-01 | #191 | **CH7 — a shared post or a story reply matched to a product** (decision 6). The media's id kept from Meta's webhook; the shop's OWN caption read with its Page token (another account's post cannot be read, so it never matches); one product's name, Chinese name or alias found whole. One product named: a turn about it, on a line marked as what the customer did, and the timeline says which product. None or several: nothing guessed — no words go to a person with the caption shown; words are answered as before (my call, rule 78). No model call, no migration. Pre-pilot 12/12 before and after; integration 1171 of 1171; CI both jobs pass. Merged 21:42 UTC as `2024351`, deployed, `/health` ok, schema 118. Its media read is on the never-run list (its own App Review submission) | 118 |
| 2026-10-01 | #190 | **EXT — lists the parser cannot read, and her site's pages as knowledge** (0118; decision 30). Excel (`.xlsx`) read in-process with node:zlib alone and mapped like a CSV; a PDF accepted only when its own bytes say so, read like a photographed page and kept beside the import; the closer reading (`CatalogExtractor`) only when the owner asks, for rows read without a price or refused, within the allowance — M37 holds (`containExtracted`: a reading survives only when its line holds every figure), each such row waits for its own tick and is flagged when read less surely. A page of her site (an address or pasted text) proposed as at most 20 facts, each with its sentence; nothing written until she ticks, then only those, on the audit trail. Owner-asked reads: 90 s, one retry, a failure said plainly. Found on the way: the production model provider stopped answering (Found on the way); EXT's live check could not run (the never-run list). Integration 1167 of 1167; CI both jobs pass. Merged 21:12 UTC as `0a7732b`, deployed, schema 118 (backup `nomi-backup-20261001T030418Z`) | 118 |
| 2026-10-01 | #189 | **SITE — the site's button follows sign-up** (opening step 4). While sign-up is open in force (`signupModeNow`: the operator's switch, a sender and a bot check), nomidoes.com's hero button is "Start your workspace" to the app's `/signup` (the app's own address on a site host), the first-workspaces line says Nomi is open, and the invitation section becomes the sign-up section, the contact address kept as "Questions first?"; otherwise the site is unchanged. Rule 12 still holds every word (no price, plan, trial or figure). Found before the PR: two Chinese lines called Nomi 它, reworded. Integration 1159 of 1159; CI both jobs pass. Merged 20:39 UTC as `ea30924`, deployed, `/health` ok, schema 117 (no migration) | 117 |
| 2026-10-01 | #188 | **BILL — billing** (0117; decision 13; the owner's instruction: a trial on request, a card upfront, the clock from the first channel). Stripe (my call), both keys or none — unset, so Billing says payments are not set up and nobody is charged or held. Plans from a Stripe price read from Stripe (`tools/billing.mjs plan-set`); the unit, customers answered a month, counted by triggers on drafts and sends alone; seats and assistants where the plan says. A card saved on Stripe's page in setup mode (nothing charged); the signed webhook, newest event only; while `billing_required` is on, no channel connects without a card. The subscription made once a channel connected, its trial from the FIRST channel. A lapse holds the assistant (the fourth hold; queued replies wait, one sending finishes); past due holds nothing; a plan's month used sends a NEW customer to a person. The owner's e-mails, each once. Found before the PR: the count's trigger broke every draft insert; the buyer erasure refused every request (Found on the way). Pre-pilot 12/12 before and after; integration 1155 of 1155; CI both jobs pass. Merged 20:05 UTC as `fa43780`, deployed, `/health` ok, schema 117. Inert until the owner makes the Stripe account (the never-run list) | 117 |
| 2026-10-01 | #187 | **RET — never-connected workspaces, 90 days on; OFF until the owner turns it on** (0116). The ops flag `retention` (for everyone only); off, nothing is listed, warned or erasable. On: a workspace that signed itself up and never connected WhatsApp, a Page or a mailbox in any state is warned by e-mail from day 76 and three days before the date — never sooner than 90 days, 14 after the first warning, 3 after the second; the app never erases — the operator's `tools/retention.mjs --erase` records a workspace deletion request and runs `erase-workspace`. Before turning it on, the privacy policy needs its sentence (Deferred, the owner's). Integration 1145 of 1145 locally; CI both jobs pass. Merged 19:36 UTC as `6cdba53`, deployed, `/health` ok, schema 116 | 116 |
| 2026-10-01 | #186 | **KS6 — the operator approves each workspace's first connection** (0115; decision 15). The ops flag `approve_connections` (for everyone only; on at opening step 4, off at step 5): while on, a workspace that signed itself up and never connected anything connects neither WhatsApp nor a Page until approved — one question (`connectionGate`) asked by every connect route; pilots and workspaces connected before are never asked. The owner asks once on Channels, naming where the business can be seen; the operator hears at once, decides with `tools/connections.mjs` (the KS6 log); the owner hears by e-mail. Found on the way: the host's own Page connect (C9) asked neither G7's stop nor anything else — it asks the same question now. CI: both jobs reported pass on the final head. Merged 18:46 UTC as `444b375`, deployed, `/health` ok, schema 115 | 115 |
| 2026-10-01 | #185 | **BOT — the sign-up's own guards before open mode** (0114; decision 36, KS1's second half). A bot check before any sign-up code (Cloudflare Turnstile or hCaptcha — `BOT_CHECK_*`, all or none; fails closed, nothing sent); open sign-up needs a sender and a check (without a check it reads as invite); the operator's switch in the database, read on every request (`tools/signup-mode.mjs`); per caller (5 forms an hour) and per company domain (10 codes an hour, resends included; public providers' domains exempt) in the database, keys hashed; invitations listed and revoked (`tools/invitations.mjs`). Found on the way: a quiet push left the PR on an old head until checked; `accounts.test.ts` shared one caller across runs (test-only, Found on the way). CI: both jobs reported pass on the final head (integration 18 m). Merged 18:14 UTC as `29fbd5c`, deployed, schema 114. Inert until the owner pastes a bot-check provider's keys (the never-run list) | 114 |
| 2026-10-01 | #184 | **MAIL · KS5 — a dedicated sender under daily caps; the installation's spend ceiling** (0112, 0113), the plan's phase 7b. **MAIL** sign-in codes, reset links and owner alerts leave by a dedicated HTTPS sender (`MAIL_PROVIDER` resend or postmark, `MAIL_API_KEY`, `MAIL_FROM`; all or none) — the operator's mailbox keeps operator mail only; unset, everything stays on the installation's own sender, capped all the same. Daily caps: codes 10 per address and 1,000 for the installation, alerts 60 and 3,000; addresses kept only hashed, for a week. **KS5** past 20M tokens or 20k model calls a UTC day, workspaces that signed themselves up wait for their owners until midnight UTC; the pilots never wait; the operator hears once a day and moves the ceiling with `tools/spend-ceiling.mjs`. Found on the way: 0005's default privileges gave the app role every new table — 0112 and 0113 take it back (and `_migrations` is still the app's to write, recorded); G1's digest test depended on the database's other sign-ups (test-only). Pre-pilot 12/12 before and after; CI integration green on both passes. Merged 17:18 UTC as `4a09793`, deployed, `/health` ok, schema 113 (backup `nomi-backup-20261001T030418Z`). Inert until the owner pastes a mail sender's key (the never-run list) | 113 |
| 2026-10-01 | #183 | **CK · VAR — what a product may be said to be, and its options** (0110, 0111). **CK** the claims a product category allows (`product_attribute` in `claims_policy`, `businesses.product_category`): ten attribute claims (organic, vegan, handmade, waterproof…) are refused unless the owner ticked them on How you sell, in six languages with a Unicode word boundary; workspaces the operator made and never categorised keep answering as before. **VAR** `products.options` (sizes, colours, shades — no price or stock of their own), typed on the product page or filled by the store import, given to the writer whole; the prompt answers an option only from the list; a question about stock is a hand-off before any model (`stock_asked`, six languages). Live: `check-options.mjs` 12/12, `check-price-first.mjs` unchanged. Found by CI: the deletion-request test hard-coded Shanghai's zone and failed every day from 16:00 UTC (Found on the way). Pre-pilot 12/12 before and after; CI integration 1110 of 1110, twice, none skipped. Merged 16:30 UTC as `4a842dd`, deployed, `/health` ok, schema 111 (backup `nomi-backup-20261001T030418Z`) | 111 |
| 2026-10-01 | #182 | **The language packs: es and fr completed, pt added — every gate still false.** Portuguese: the disclosure (unread), "wants a person" frames, an opener, identity (with Brazil's dropped subject), deletion requests and promises, claims, injection, floor words, numerals — corpora both ways. The fixed sentences in es/fr/pt (no adjective agrees with the customer; pt thanks as the team). Live check (deepseek-flash): es/fr/pt as intended but «Appelez-moi Marie», an over-hand-off kept (Found on the way). Found by CI's second pass: G1's sign-up test counted an operator error alert delivered while it ran — test-only fix. Pre-pilot 12/12 before and after; integration 1101/1101. Merged 15:52 UTC, deployed, `/health` ok, schema 109 (no migration) | 109 |
| 2026-10-01 | #181 | **Earning auto — R1 · R2 · R3 · LG · R5** (0106–0109), the onboarding plan's phase 6. **R1** the evidence counted right (an unchanged edit is as written; only a final guard trip counts; only the system's own demotion resets the window; one verdict once; every query names the business). **R2** the ramp: rung 1 (talks) and rung 2 (sells) stamped in the transaction of the decision that earns them, "14 of the last 20" on the level page, a "this is me testing" marker; the gate and both grant routes rung-aware. **R3** the first quote of each product waits for the owner; any price change unvets it by trigger. **LG** the gate reads the customer's language by fixed rules — a script decides, Latin needs the analysis and the word list to agree, Arabizi/Hinglish/Taglish/Malay/pinyin are undetermined and always draft, never an English fallback; before any model a hand-off is in the language of the pattern that caught it; the first five replies per language wait (self-serve); the fixed sentences in en/zh/ar. **R5** spot checks reach work sent alone (an `auto_sent` record, a daily sweep); a wrong price found by one takes the price rung; every self-demotion is told once (e-mail, Today); the level chosen beside what is in force. All bind only workspaces that signed themselves up, except LG's language reading (every workspace, Westlake included). Found on the way: `earned_rung()` read an earned stamp with no writer (before 0103) as not earned — fixed before it shipped (none in production). Pre-pilot 12/12 before and after; integration 1101/1101. Merged 15:08 UTC, deployed, `/health` ok, schema 109 (backup `nomi-backup-20261001T030418Z`) | 109 |
| 2026-10-01 | #180 | **G9 · G10 · G8 — the funnel, a draft the owner may not read, opening the first cohort** (0104, 0105). G9: each workspace's steps read from what is on record — signed up, a list imported and confirmed, Practice, a channel connected, the first real reply — (`funnel_workspaces()`, `signup_forms_since()`), shown by `tools/workspaces.mjs --funnel` and in the daily digest's cohort line; nothing is tracked that is not already a row. G10 (decision 38): a draft in a language the owner may not read says so, lists its figures in Western digits, and offers a translation into the owner's own language — for checking, never sent (`drafts.translation`). G8: the site's first-group section (invitation only, replies wait for the owner — "free" left out, rule 12, see Deferred), `docs/operations/LAUNCH-ACCEPTANCE.md`, `docs/operations/GO-LIVE.md`, `tools/acceptance-check.mjs` (the acceptance test is on the never-run list). **Found by CI:** the integration job never built `dist/`, which the operator tools the G8/G9 tests run import ("Cannot find module dist/db/client.js"); `tools/run-integration.mjs` now builds before the suite — locally a stale `dist/` would have let them pass against old code. Merged 14:15 UTC, deployed, `/health` ok, schema 105 (backup `nomi-backup-20261001T030418Z`) | 105 |
| 2026-10-01 | #179 | **G7 — the operator's controls** (0103): `tools/suspend-workspace.mjs` (KS2/KS3: the workspace's own silence, its Page marked refused — never archived, which would fall back to the installation's Page — switched off, unsubscribed; `--restore` undoes exactly that), `tools/ops-flags.mjs` (KS4: silence, force drafts as six rows, practice off, and the new `connections_off` that every step of connecting refuses), `tools/workspaces.mjs` (the list; the ramp lifted for a pilot, by name); the daily list names every switch still on. Archiving instead of marking makes a send leave through the installation's Page, and the test fails. Merged 13:37 UTC, deployed, `/health` ok, schema 103 | 103 |
| 2026-10-01 | #178 | **G6 — Ready for customers; the installation's facts are the operator's**: `/app/ready` (the Practice checklist for the business's kind, counted, and three facts: the name confirmed, a channel connected, sending alone earned or not); Getting ready, for a self-serve workspace, shows "Ready for customers" where "Backup tested", "Secrets rotated" and the old fixed-scenario check stood, and readiness asks the checklist instead; the machine room is the installation's own workspace's only (404 and no door for anyone else). Merged 13:20 UTC, deployed, `/health` ok (no migration) | 102 |
| 2026-10-01 | #177 | **G4 — sending alone is earned in a workspace that signed itself up** (0102; decision 8 as recommended — it reverses T1 only for self-serve workspaces): `sending_alone_earned()` (yes for every workspace the operator made; for one made by sign-up, once `auto_earned_at` is written by the ramp or the operator; a practice copy mirrors its workspace); `commitTurn` drafts and records `autonomy_withheld: not_earned`, the card says so; both grant routes refuse above "waits"; the level page says replies wait for now. Pre-pilot 12/12 before and after. Merged 13:02 UTC, deployed, `/health` ok, schema 102 | 102 |
| 2026-10-01 | #176 | **G3 — the day's allowance, held to before the model** (0101): a third reason in `assistantHold`, asked last — the budget says pause and today's use (UTC) has reached it — then Stop's path: recorded, held (`allowance_used`), the customer handed to a person in silence, no model asked; hand-back, approve/edit and an order refused. One reader (`allowanceOf` over `allowance_today()`, from the workspace that pays) for the hold, the send gate, Today and My business. Usage always visible on My business; e-mails at the soft-warn line and at 100%, once each a day; 20 photos of a list a day. Pre-pilot 12/12 before and after. Merged 12:44 UTC, deployed, `/health` ok, schema 101 | 101 |
| 2026-10-01 | #175 | **G2 — a workspace is born with what the cohort needs** (0100): `provision_workspace` redefined (0056 untouched) writes the zone and currency sign-up chose in the insert that makes the business (an unknown zone is UTC; a currency outside the list makes nothing), the seven capabilities in draft, and a budget row with a hard cap — 1,000,000 tokens and 1,000 model calls a day, `pause` (production's ledger: ~1,000 tokens and 1.2 calls a turn, p95 2,100); workspaces made before have none. Found on the way: the boot test borrowed the newest migration by subtracting 100, which at schema 100 left it at version 0 — now negated and checked. Merged 12:26 UTC, deployed, `/health` ok, schema 100 | 100 |
| 2026-10-01 | #174 | **G1 — a stranger signs up** (0099): the terms agreed in so many words (a box and a link; refused by name without it) and recorded with their version (`terms_version`, a digest of the English terms lines; `terms_accepted_at`, `signed_up_at`; `auto_earned_at` added for G4); an acceptable-use section in the terms (a draft until LEGAL); open sign-up needs the installation's sender, so every open sign-up goes through the e-mail code; `/verify` asks the mode again; `SIGNUP_CAP` counted in the database under a lock, before a code is sent and again at `/verify` (the race tested); the operator e-mailed for each sign-up (name, kind, country, what it sells, website) and a daily list at 07:15 UTC; TikTok and WeChat shown as "not yet". Each guard switched off fails its test. Merged 11:54 UTC, deployed, `/health` ok, schema 99 | 99 |
| 2026-10-01 | #173 | **CH4 — "Nomi and Meta" on Channels**: one operator variable, `META_APP_REVIEW` (`approved:YYYY-MM-DD`, a real date; anything else reads "reviewing"), said the same to every workspace — before approval only people added on Meta's side reach a connected account, after it anyone; beside it the two channels' rules in plain words (24 hours to reply through Nomi, then in the app, recorded as the owner's since CH3; Nomi never writes first; photos, shared posts, story mentions and voice clips go to the owner). Nothing is hidden or held back by it: the plan's "Connect hidden until approval" and its "it's open" e-mail are not built, by the owner's instruction to build every Meta path as if approved (the variable is on the never-run-against-Meta list). The alert-number card also opens "Alerts on your phone". Merged 11:28 UTC, deployed, `/health` ok (no migration) | 98 |
| 2026-10-01 | #172 | **G5b — alerts on the owner's phone, expired drafts, the channel named** (0098): web push on `node:crypto` (RFC 8291 encryption — the RFC's vector byte for byte; RFC 8292 VAPID), "Alerts on your phone" for anyone signed in, `/sw.js` (the second script), the app installable; every customer alert also reaches each live phone, a gone one archived. Waiting replies past the channel's 24 h are marked `expired` every ten minutes and shown for what they were; the window refusal names the conversation's own channel. **Phone alerts stay off until the operator pastes `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`** (`node tools/vapid-keys.mjs` on your own machine). Pre-pilot 12/12 before and after. Merged 11:09 UTC, deployed, `/health` ok, schema 98 | 98 |
| 2026-10-01 | #171 | **CH3 — a reply the owner types in Meta's own apps** (0097): Meta's echoes are their own event, read 30 s later on their own queue; ours (Nomi's Meta app id, or an id our send recorded) change nothing; the owner's go on the transcript as theirs, waiting drafts become `superseded`, a queued reply is cancelled, the conversation passes to the owner. Pages subscribe to `message_echoes`; `tools/meta-resubscribe.mjs` for Pages connected before (both on the never-run-against-Meta list). Pre-pilot 12/12 before and after. Merged 10:38 UTC, deployed, `/health` ok, schema 97 | 97 |
| 2026-10-01 | #170 | **G5 — alerts by e-mail**: a reply waiting for the owner (new `draft_waiting`, no alert existed), hand-offs and hot leads go by e-mail to the owner's sign-in address as well as WhatsApp where a number is set; each names the assistant and links to the conversation (`conversationUrl` moved to core so both share it); a waiting reply at most once an hour per conversation. CH4's "Connect hidden until approval" and its "it's open" e-mail not built: Meta paths are built as if approved, so Connect is never hidden. Pre-pilot 12/12 before and after. Merged 10:19 UTC, deployed, `/health` ok (no migration) | 96 |
| 2026-10-01 | #169 | **HS — How you sell** (0096 `selling_answers`): plain questions, one a page, in the owner's language — with a catalogue: price, minimum, returns/refunds/warranty, delivery, payment, certifications, hours and closures, words; with none (services, agency, prices to the owner): what is offered and for whom, the area, how long a job takes, payment, the next step, hours, words. Nothing is written that the owner did not tick: an answer is a draft until its confirm page lists every line it would write, each its own tick; each line goes to the table that already holds the fact. The answer a customer gets word for word is its own line with its figures and promises named. RT's page became the hub. Doors on My business, Setup, after an import. Merged 10:01 UTC, deployed, `/health` ok, schema 96 (backup `nomi-backup-20261001T030418Z`, schema 95, drill passed) | 96 |
| 2026-10-01 | #168 | **RT, part two — what a shop promises, the lead-time writer, a shop's pages**: six promises (refund, returns, warranty, free replacement, free shipping, an express courier), each refused by the claims guard until the owner allows it, in every language its patterns read (returns had no pattern at all); "Days until it is ready to send" on the product page (1–365, audited; only the demo wrote one before); a shop's pages state a single price as the price, a minimum only where set, no band for a single price on the customer's page (bulk keeps 0081's line). End to end in production's composition, a negative control on the returns pattern. Pre-pilot 12/12 before and after. Merged 00:56 UTC, deployed, `/health` ok (no migration) | 95 |
| 2026-10-01 | #167 | **RT, part one — a shop gives the price first** (0095, `businesses.quantity_first`; NULL follows the kind): three profiles (bulk = manufacturer, trading, wholesale and a workspace with no kind — Westlake's behaviour unchanged; services = agency, services; retail = everyone else). Price first (retail and services): the product known and no quantity, the turn quotes at the smallest quantity sold (`startingQuantity`) and tells the writer and the analyser; a quantity the customer never named is never refused to them. A brand on "sells" sends its price alone; at "talks" it waits (the test that holds "retail reaches sells"). A new product's unit is `item` for retail, `pcs` otherwise; no import has written a default minimum since 0081, so nothing else was needed there. The owner's own answer on How you sell (owner-only, audited). Samples and the proforma were in the first draft and taken out before 0095 ran anywhere but locally (the plan: "no incoterm item"). Live check before/after (deepseek-flash): all four shops (en/zh/ar/es) asked "how many?" before, all four priced after, the factory control none; `check-person-model` unchanged. Pre-pilot 12/12 before and after. Merged 00:39 UTC, deployed, `/health` ok, schema 95 | 95 |
| 2026-10-01 | #166 | **K8 — store import**: a shop's address (https, a public name; the fetcher's own lookup refuses private, loopback and link-local answers at connect time; 3 redirects re-checked; 10 s; 5 MB) read as Shopify's `/products.json` or WooCommerce's Store API; or a file or pasted table through a columns page (presets for Shopify, WooCommerce, Etsy; a compare-at column never offered as the price). Each price of a product is a row, variants sharing a price stay one, options become the product's knowledge; a stated other currency adds nothing, none stated needs the owner's tick; every row through K1's review. Merged 00:01 UTC (no migration) | 94 |
| 2026-09-30 | #165 | **K6 — ask about three of these**: after a list is added, the products list offers "Ask {name} about three of these"; Practice opens with up to three questions about that import's products (a price question for a priced one, "do you have …" otherwise), each a door that fills the box, the first already in it; only this business's confirmed import asks. Merged 23:41 UTC (no migration) | 94 |
| 2026-09-30 | #164 | **K5 — prices go to the owner**: the owner's choice on the add page (owner-only, audited; completes Setup's products step; copied to Practice); layer 1 — a price question (the analysis's `price_request`) is handed to her (`price_to_owner`) with the ordinary sentence, no writer, and no quote ever worked out; layer 2 — any reply that states a price (`statesAPrice`: a currency mark beside a figure, a price word) is thrown away and the turn is the same hand-off. Corpus both ways; each layer switched off fails its own tests. Pre-pilot 12/12 before and after. Merged 23:18 UTC, deployed (no migration) | 94 |
| 2026-09-30 | #163 | **K1 · K2 · K3 · K7 — the kept import review** (0094; the onboarding plan's Stage 2): a paste or up to 10 photos (after "printed or handwritten?" — handwritten refused before any photo is read) becomes an import kept between visits; every line a row, refused ones counted ("We read N lines. Count yours."); each row's currency, unit (shops and brands `item`, the rest `pcs`) and minimum shown and editable, names customers use, remove a row; flags (two prices, from/tax/old price, a bare dollar outside dollar countries, outliers, decimals, figures in a name); ticks per photo price and per flagged paste row; K7 three challenge rows on a photo with the read price, line and transcript hidden until typed — a mismatch reopens the neighbours and makes every row need its tick; K2 the discount question → each new product's floor (rounded up), a tick each, through `savePriceRulesTx`; K3 each product keeps its line, import and photo (audited). One reading path (`readPhotos`), one writer (`writeImportRows`); the old stateless review is gone. Not done: K1's timed owner runs (need the owner's real lists, T8/LISTS). Merged 22:56 UTC, deployed, `/health` ok, schema 94 (backup `nomi-backup-20260930T030201Z`) | 94 |
| 2026-09-30 | #162 | **The schema guard; the currency work re-verified**: `tools/run-integration.mjs` reads every constraint in `public` and `shadow` before and after the suite and fails the run naming each line a test changed and did not put back (the #153 defect, made loud; negative control: the pre-fix test fails the run and names the vanished check). #152 and #153 re-run on a cluster built from nothing — ordered runs, the pre-fix negative control, then the whole suite, 991 of 991, none skipped (below, "Found on the way"). #144's grouping test asserts about its own customer. CI: both jobs reported pass (integration 12 m 39 s). Merged 21:49 UTC as `7f31bed`, deployed, `/health` ok (no migration) | 93 |
| 2026-09-30 | #161 | **Positioning rewrite, 4 of 4, part e — the documents**: the Help drafts (`docs/product/kb/`, not linked from the app) describe the product as it is — the five setup steps, the approval card, a list pasted or photographed, the workspace's own time zone, the disclosure — with no pronoun for the assistant and no buyers; the unserved Chinese legal drafts `docs/legal/{PRIVACY,TERMS}-zh.md` are retired (they contradicted the served pages: a trial and payment methods that do not exist; git history keeps them, a copy is in the session scratchpad); PRODUCT.md and README.md say who Nomi is for and give the assistant no pronoun; every zh/ar line of TZ, CUR and the rewrite (370 zh, 337 ar) appended to `docs/product/NATIVE-REVIEW-UI.md` for the native readers (not a gate) (no migration) | 93 |
| 2026-09-30 | #160 | **Positioning rewrite, 4 of 4, part d — the addresses**: My business lives at `/app/business` (every page, form, link, tool and test moved; `/app/factory…` answers for good — 301 for a page, 308 for a form so an open tab's post keeps its body; a path that only starts with the same letters is not redirected); the export downloads as `customers.csv` and `prices-given.csv` (the subjects keep their names; the old file names still download); the calendar asks `?who=` (an old `?buyer=` link still works); the owner's label zh 负责人, "Example" for a seeded fact, "What you sell". Merged 18:53 UTC, deployed; in production `/app/factory` answers 301 → `/app/business` (no migration) | 93 |
| 2026-09-30 | #159 | **Positioning rewrite, 4 of 4, part c — sign-up and the profile** (0093): the kinds of business lead with who Nomi is for — Brand (clothing, beauty, food…), Online shop, Retail shop, Agency or studio, Services company, Startup — then makers, exporters and wholesalers; 'online_shop' and 'startup' are new (Practice counts an online shop as a shop); the languages a business serves are the nine the safety checks read, each in its own name (informational, nothing gates on it); every country is named in the reader's language — the ten short names stay, the rest come from Intl (a customer from France had none); the sign-up's example is skincare and clothing, the working hours "on working days", the phone error without a Yiwu number. Merged 18:37 UTC, deployed, `/health` ok, schema 93 (backup `nomi-backup-20260930T030201Z`) | 93 |
| 2026-09-30 | #158 | **Positioning rewrite, 4 of 4, part b — the rows that needed a judgement** (the inventory's tables, en/zh/ar): how you sell ("Your payment and delivery terms", "How customers pay you", "What discounts may {name} give?", "Discounts for buying more", "Discussing price", "{name} also handles prices without me", "what you sell", "Annual holiday", products added by pasting "your products and their prices", a shop's tote bag as the first example in every currency, "How it is made"); Results ("Customer messages", "Sales", "answered more price questions"); the conversation ("your page" beside WhatsApp, "the replies and prices prepared for them" — still what erase-buyer erases); Practice ("will not give a price below your floor", "whether your channel delivers it"; the golden scenarios' neutral rows: "Do you sell phone cases?", "Do you have something like this?", "Happy to help"; its check lines "refused: below your lowest price", "they asked…"); the outreach area ("their details", "their company (if any)", "people to write to"); the export's column names; the operator's texts; the demo's number and its rule. Left, with reasons: the golden scenarios that test the claims guard (CE/FDA, DDP, FOB) — their vocabulary is CK's; the quantity rows — price after quantity; the doubled "PI-PI-" invoice number — never shown, the order page prints the order's own reference. Pre-pilot 12/12. Merged 18:23 UTC, deployed, `/health` ok (no migration) | 92 |
| 2026-09-30 | #157 | **Positioning rewrite, 4 of 4, part a — the owner's words**: "buyer" becomes "customer" / 客户 / عميل across the owner's pages (209 en, 208 zh, 201 ar lines; Arabic by whole words in every form it takes — للمشتري, المشترين, مشتريها… — never inside مشتركة or مشتريات; placeholders like `{buyer}` keep their names); where it meant anyone who writes in, "someone" / "people" / 对方 / the passive (13 keys); the hot-lead alert names a buying signal and no longer promises a nightly summary nothing builds; the owner's own business is 生意 / 商家 and «نشاطي التجاري» (My business is 我的生意 / نشاطي التجاري; Arabic verbs re-agreed with a masculine noun), outreach keeps "their company"; zh 停工 → 休息, 让价 → 优惠, 交期 → 交付时间; "lead time" → "delivery time"; an order "being prepared"; an unnamed customer in Insights is named in the reader's language (it was the English word "Buyer" in SQL); KB 02 names the new page labels. Pre-pilot 12/12. Merged 18:08 UTC, deployed, `/health` ok (no migration) | 92 |
| 2026-09-30 | #156 | **Positioning rewrite, 3 of 4 — the site** (`site.*`, served at `/site` until DNS): customers, not buyers, in all three languages (Arabic عميل / العملاء, as decided); the positioning line (`site.who.body`) leads with brands, online stores, startups, agencies and services, "as well as makers, exporters and wholesalers"; "quote" became "price"; zh 公司 → 你自己的 / 生意, 让利 → 优惠. Rule 12 still holds (nothing unbuilt, no price, no trial). The unserved Chinese marketing draft `docs/product/marketing/landing-zh.md` is retired from the tree (the inventory: "retire it or rewrite it"; a copy is in the session scratchpad). Merged 17:40 UTC, deployed with #155, `/health` ok (no migration) | 92 |
| 2026-09-30 | #155 | **Positioning rewrite, 2 of 4 — what the model is told**: the three prompts speak of customers, not buyers or suppliers; the reply prompt lists the CONTEXT fields actually sent (ten it named were never sent — `product_price_usd` among them), says every price is in `CONTEXT.quote.currency` and never converted, never says "lead time", gives no discount range, promises to send nothing, and its examples are a shop's ("12.00 each, 24.00 for the two"); the analysis prompt's catalogue line says what is sent (no price), any language code, no `destination_country` (nothing read it), a question that never states a figure, its "人工" example a shop's; the image prompt's examples and materials are a shop's, and a screenshot of a post counts; the notes the code gives the writer (a closure, no price set) and "Customer caption"; `prompts/order_validation.txt` (never loaded) taken out of the tree (a copy is in the session scratchpad). Left, by the owner's instruction: the rules that hold a price back until a quantity is given, the 'pcs' default, and the e-mail an order needs. **Live check before and after** (`check-person-model.mjs`, deepseek-flash): 34 named sentences, none the other way, 0 unreadable, the same two passing mentions handed off, median 2.4 s → 2.2 s. Pre-pilot 12/12 before and after. Merged 17:23 UTC (no migration) | 92 |
| 2026-09-30 | #154 | **Positioning rewrite, 1 of 4 — what a customer sees** (`docs/product/POSITIONING-INVENTORY.md`, the owner's order): the fixed replies no longer assume a factory with a sales team — the hand-off ("someone from our team will reply to you personally, as soon as they can"), the order confirmed ("We'll send you the invoice next"), "How many would you like?" (en/zh/es; was "pieces"), the stand-in ("… each, … in total, ready in N days"), an order "being prepared" (was "in production"), the injection fallback; the price page says "Your price", "Ready in", "the business" (zh 商家); the order text says "Customer" and "Ready in"; three legal lines and a comment. The §5 sentences that vary by kind of business are left, by the decision above. Pre-pilot 12/12 before and after (its order-status check now reads "being prepared"). Merged 16:54 UTC, deployed, `/health` ok (no migration) | 92 |
| 2026-09-30 | #153 | **CUR, part two — one currency per workspace, chosen at sign-up** (0092): `businesses.currency`; a country whose own money is on the list sells in it, any other is asked (only the eight answer); the profile changes it until the first price is set, owner only, the check and the write under one lock; the pasted or photographed price list is read in it (its marks, its notation — "Rp 150.000", "R$ 49,90" — anyone else's money refused; dollars read as before); floors, a product's price (its entry tier now carries the currency — the insert used to leave it to the column's USD), samples and Practice's typed total in it, each box read the currency's way; the paste page's examples in it; the rate page converts the selling currency into the country's own, and only where they differ (it was dollars into ￥ for everyone; no rate is stated in production); the price columns widened for rupiah; the export's floors carry their currency; `provision-factory.mjs` requires `--currency=`. Every workspace made before keeps USD. Pre-pilot 12/12 before and after. Merged 16:38 UTC, deployed, `/health` ok, schema 92 (backup `nomi-backup-20260930T030201Z`) | 92 |
| 2026-09-30 | #152 | **CUR, part one — the send path knows every currency** (before any workspace can price in one): `Currency` is USD, CNY, AED, SAR, BRL, MXN, INR, IDR, each with its sign (a code where it has none: "AED 12.00"; the peso MX$); the numeral guard refuses a quoted figure written in another currency ("$12" for AED 12), unless the customer wrote it themselves, and reads "Rp 150.000" / "R$ 1.250,50" as they say for a quote in rupiah or reais only; "₹500", "Rp 5000" and "150 reais" are never quantities; "high value" sized in each currency's own figures, nothing converted; the stand-in reply no longer says "AED 12.00 AED". Plus a test-timing defect found on the way (below). Pre-pilot 12/12 before and after. Merged 15:41 UTC, deployed, `/health` ok (no migration) | 91 |
| 2026-09-30 | #151 | **TZ — one time zone per workspace, chosen at sign-up** (the owner's decision): a country with one zone gets it, a country with several is asked, a country the table has no zone for is offered every zone (a test draws the form for every country it lists), the profile page changes it; every date and time an owner reads, every "today" (the send ceiling, outreach's cap, Today, insights' months, the calendar, promised dates, the operator's alerts) is the workspace's own — no code outside the country table, the demo and the golden scenarios names Shanghai (a test). The zone is written in the sign-up's own transaction. `provision-factory.mjs` requires `--zone=`. Existing workspaces keep what they have (below). Pre-pilot 12/12 before and after. Merged 15:01 UTC, deployed, `/health` ok (no migration) | 91 |
| 2026-09-30 | #150 | **Practice P4, part two — the checklist and "your total first"** (0091): what the owner has seen in Practice, from the list for their kind of business (a catalogue, a shop — whose "how much is this?" shows the gap until RT — or none), read from the real turn's rows on the copy and written on the workspace so Start over does not take a tick back; the total the owner expects, typed before the answer and set beside it, the rows also measuring how often the two disagree; an order in Practice tapped through the one order service. Merged 14:27 UTC, deployed, `/health` ok, schema 91 | 91 |
| 2026-09-30 | #149 | **Practice P4, part one — the card, the reasons, the two switches** (0090): a waiting practice reply is the conversation page's own card (why it waited, where each figure came from, one Send); a hand-off says why and that nothing was sent; the checks strip names the product's unit; "as if sending alone" lifts the owner's level in Practice only (the Spanish gate still holds, and says so); Practice's own Stop. Merged 13:43 UTC, deployed, `/health` ok, schema 90 | 90 |
| 2026-09-30 | #148 | **Practice P6 — not kept** (0089): Start over erases the workspace's practice conversations and all that hangs off them (asks first); a daily job erases practice quiet for 30 days; the day's 50 counted on the workspace's row so Start over does not reset them; both workers drop a job whose conversation is gone; the shared sandbox is read by nothing and no longer seeded locally; plus two tests' ledger race, root-caused (CI's second pass). Merged 13:21 UTC, deployed, `/health` ok, schema 89 | 89 |
| 2026-09-30 | #147 | **Practice P5 — every workspace practises, metered and capped** (0088): a practice turn is charged to the workspace's own ledger and allowance; 50 practice lines a day, refused before anything is recorded; the operator's `practice_off` switch (everyone or one workspace; `docs/operations/INCIDENT-PLAYBOOK.md`); T1's pilot-only gate gone — the copy keeps workspaces apart (`practice-own.test.ts`). Merged 12:48 UTC, deployed, `/health` ok, schema 88 | 88 |
| 2026-09-30 | #146 | **Practice P3 — through the real pipeline**: a practice message is an inbound job on the workspace's own copy; the worker's turn, Stop and batching apply; approvals and owner replies leave through the real outbound worker, which hands a copy the practice adapter (no network) and nothing else, with or without a channel configured; a practice send is recorded delivered at once; no owner alert from a copy; the golden checks per practice turn; the live line; one lane (live). `practice_copy` (0087). Pre-pilot 12/12 before and after. Merged 12:24 UTC, deployed, `/health` ok, schema 87 | 87 |
| 2026-09-30 | #145 | **Practice P1 + P2 — the copy** (0086): `docs/architecture/PRACTICE.md`; `businesses.practice_of`, `practice_refresh`, the trigger refusing channels, credentials, people and logins on a copy; erase-workspace takes the copy; add-login refuses one; the Meta-errors check skips copies. Today's backup `nomi-backup-20260930T030201Z` (schema 85, drill passed) before it. Merged 08:53 UTC, deployed, `/health` ok, schema 86 | 86 |
| 2026-09-30 | #144 | **Stop pressed while a customer's lines are being grouped: recorded as "stopped"** (the owner's decision). The hold is a turn (`held`, the silent path, no model), the waiting lines are processed in it, the conversation handed over as stopped — it used to dead-letter and surface as "not answered". Pre-pilot 12/12 before and after; the new GROUPING test failed before the fix. Merged 08:28 UTC, deployed, `/health` ok (no migration) | 85 |
| 2026-09-30 | #143 | **The disclosure gate, per language** (merged 08:1x UTC, deployed, `/health` ok) — Westlake's auto restored: a reply goes alone only when the customer's language has a signed-off disclosure (en, zh, ar); es/fr (unread) and every language with no sentence stay drafts, and the card names the language and why; the autonomy page names both lists. Pre-pilot 12/12 before and after; integration with the REAL gate (the old whole-install rule put back fails it) (no migration) | 85 |
| 2026-09-30 | — | **Westlake's products made findable (T3 backfill, the owner's yes):** backup `~/nomi-backups/nomi-backup-20260930T064218Z` (schema 85, restore proven 4/4), dry run, then `tools/backfill-aliases.mjs --business 7dc89f42… --yes`: 5 names written for 5 products (each its own name, nothing removed); a second run adds nothing | 85 |
| 2026-09-30 | #142 | **The owner's two questions answered** (below): the gate #124 closed as a side effect; zh signed off; the Arabic sentence changed after sign-off (#118); the backup ping unwired; the uptime ping verified (docs only) | 85 |
| 2026-09-30 | #141 | **The review pass** (design pass, the last step): every owner page screenshotted in three languages, phone and desktop (180, none wider than its screen) and read. Found and fixed: seven Practice checks and one People line printed as raw catalogue keys (the Practice labels now typed against the checks; the surface walk fails any page showing a key); the customer file's History said "Buyer:". The zh/ar lines of the whole run (278 each) are in `docs/product/NATIVE-REVIEW-UI.md` for the native readers (no migration) | 85 |
| 2026-09-30 | #140 | **Names, People, Setup, the door, the live line** (design pass, UI-PASS 5–8, 10): "You" in Hand to; a person named like the business asked for a name; speakers by name; People's pills only for states (and the owner-only line that printed a raw key); Setup as doors with their state, the profile its own page; the sign-in door e-mail first, the code a small door; the live line in the headers, never over controls. Merged 04:59 UTC, deployed, `/health` ok (no migration) | 85 |
| 2026-09-30 | #139 | **Right to left, by design** (design pass §9): one value layer (`src/api/web/values.ts`) — money, quantities, counts, dates, times, phone numbers, order numbers — isolated on Arabic pages; Arabic money in the locale's own form; every figure in a sentence isolated; the surface walk draws all 33 owner pages in Arabic and fails any figure outside an isolate. The symbol check reads namespace imports. Merged 21:48 UTC (no migration) | 85 |
| 2026-09-30 | #138 | **Today by time** (design pass §4): who needs you now, the last 24 hours, what is coming up; every line a door; figures in sentences through the plural rules (the counted insights too); the sending line only where messaging is live. Merged 20:01 UTC, deployed 20:09 UTC, `/health` ok (no migration) | 85 |
| 2026-09-30 | #137 | **CH1 + CH2 — "Your accounts" read live on Channels, and the help page**: each step marked from what is there (the Page, its Instagram, Meta's word on the token, the permissions granted, the subscription, the newest message per channel); a token Meta refuses is recorded as a send would find it; Meta not answering is "could not check"; `/app/help/meta` says what to check and why, linking only Meta's own help pages. Merged 19:25 UTC, deployed, `/health` ok (no migration) | 85 |
| 2026-09-30 | #136 | **CEIL — 50 sends a day for a new workspace** (0085; existing ones 200; `tools/send-ceiling.mjs`), **and an hourly Meta-errors alarm** to the operator (5 failed and 1 in 5, over 24 h, at most every 6 h). Backup before it: `~/nomi-backups/nomi-backup-20260929T173225Z` (schema 83, drill 4/4). Merged 19:08 UTC, deployed, `/health` ok, schema 85 | 85 |
| 2026-09-30 | #135 | **FAIR — the inbound queue shared fairly**: a group per workspace, three workers a third of a poll apart, one turn at a time per workspace; a batch waits for its own conversation's message still in the queue. Merged 18:58 UTC; its deploy also carried #133 and #134 (see "Found on the way"). `/health` ok, schema 84 | 84 |
| 2026-09-30 | #134 | **REKEY — `CREDENTIAL_KEY` can be rotated without a token lost**: `CREDENTIAL_KEY_PREVIOUS` read as a fallback, `tools/rekey.mjs` (a check mode that changes nothing), `docs/operations/SECRET-ROTATION.md`. Production check (read-only): 4 sealed tokens, all open with the current key. Merged 18:00 UTC | 83 |
| 2026-09-30 | #133 | **PWR — "Forgot your password?"** (0084): a one-time link by e-mail, 60 minutes, at most 3 an hour per login, older links closed; the page says the same whether or not the address is known. Merged 18:00 UTC, deployed with #135 | 84 |
| 2026-09-30 | #132 | **Q1 — the analyser sees the last six messages**, as its prompt promised; the batch's own messages never its history; live check before and after (29/29, then 34/34 with five history cases). Merged about 17:12 UTC (no migration) | 83 |
| 2026-09-30 | #131 | **T3 — imported products can be found**: names written at import and edit, name editing, "ready" only when findable, `tools/backfill-aliases.mjs` (NOT run on Westlake: all 5 of its products are findable by no name — the owner's yes). Merged about 17:12 UTC (no migration) | 83 |
| 2026-09-29 | #130 | **T7 — every paid call on the ledger**, in its own transaction, on one UTC clock; the deepseek price; first figures about $0.000667 a turn at peak list price. Plus the midnight "Today" test flake, root-caused. Deployed 17:08 UTC (Railway's builder queued it for 40 minutes), `/health` ok (no migration) | 83 |
| 2026-09-29 | #129 | **Small truths**: T1 the practice sandbox is the pilot's alone (every other workspace gets not-found, nothing changes); T5 the page reader at temperature 0 refuses a cut-off read, and two promises the product did not keep are gone; CH5 the window's clock on the card; CH7a a shared post, story mention or story reply named, with Meta's link opened only on Meta's hosts. Merged about 15:16 UTC, deployed about 15:34 UTC (no migration) | 83 |
| 2026-09-29 | #128 | **What a reply promised, on the calendar** (0083): follow-ups, prices that end and deliveries, read by rules from the words that LEFT (five languages; corpus 31 found / 22 left); the calendar's Promised category and the panel's block. Backup before it `~/nomi-backups/nomi-backup-20260929T103609Z` (schema 82, drill 4/4). Merged about 10:40 UTC | 83 |
| 2026-09-29 | #127 | **The calendar week, and the owner's own dates** (0082): Week by default (days × hours, ‹ Today ›, the country's first weekday), Month, Day, List; provenance by edge; `calendar_entries` (archived, never deleted). Backup before it `~/nomi-backups/nomi-backup-20260929T095733Z` (schema 81, drill 4/4). Deployed about 10:15 UTC, `/health` ok, schema 82 | 82 |
| 2026-09-29 | #126 | **The design foundation, part two — the shell**: the rail in groups (Customers heading Conversations and Calendar; Setup and Log out at its foot) with its one number read fresh per page; a conversation between its list (from 1100 px) and the customer panel (from 1440 px: asked about, prices worked out, samples, orders, the calendar's own dates, who acted ✦ ● ○); the tab "page · business"; the page's other cards drawn as states. Deployed about 09:50 UTC, `/health` ok, schema 81 (no migration) | 81 |
| 2026-09-29 | #125 | **The design foundation, part one**: buttons and doors (23 link-buttons made doors; the rule's test on every owner page); the palette (graphite, magenta for the assistant's hand only; jade, highlight, warm papers, dark mode retired; the mark graphite); Noto served by the product, one font order per language; **the approval card** (the reply once, one Send, "How … read this" with each figure's source; "No reply needed" decided below). Deployed about 09:24 UTC, `/health` ok, fonts served, schema 81 (no migration) | 81 |
| 2026-09-29 | #124 | **Spanish and French**: the disclosure (awaiting a native reader, gate shut) and every safety check — identity, wants-a-person and openers, deletion, injection, the forbidden-word floor, claims, numeral words. **T2**: "AI" as the word only; Arabic-Indic and Chinese numerals; a small number beside any currency; accented Spanish promises. Deployed about 08:30 UTC, `/health` ok, schema 81 (no migration) | 81 |
| 2026-09-29 | #123 | **A product may have no minimum** (0081): `products.moq` nullable, "no minimum" in every reply, page and export, in every language; the numeral guard refuses an invented minimum. **T4** parser honesty. **PRODUCT.md** description rewritten to the positioning. CLAUDE.md rule 24 | 81 |
| 2026-09-29 | #122 | **T6/T6b — an order waits for the owner's tap** (0080). Deployed 07:03 UTC, `/health` ok, schema 80. A customer's "yes" writes `order_proposals`; nothing is confirmed or sent; the owner confirms (order made, then the customer told) or steps in (set aside). Pending question set only when its message leaves (`asks` on drafts and outbound rows). E-mail alert always; browser notification where the owner turned it on; the order leads Buyers and Today. CLAUDE.md rule 23 | 80 |

**Next (the owner's instruction of 2026-10-01): self-serve onboarding,
complete and final** — the onboarding plan (artifact `CvtJ8w4TsXWT8HnzrdXTGn`;
stages 0–9, scopes in "Build order", sizes in "The one-month build order").
Parked, not worked on (the owner, 2026-10-01): the golden scenarios about
certification and delivery-term claims, the phone calendar week view, the
forbidden-words page's built-in list, README's Status section, and the
owner-facing review lines in `docs/product/NATIVE-REVIEW-UI.md`. Never set a
native-review gate to true.
The target: a stranger signs up, connects a channel, teaches Nomi their
products and goes live with no operator step, guided in-app, with video
tutorials. Meta's paths are built as if verification and App Review had
passed (the list of paths never run against live Meta is kept below, under
"Never run against live Meta"). Free trial on request, card upfront, the
trial's clock from the first channel connected. Each open decision is taken
as the plan recommends, unless the instruction says otherwise. The order:
1. **Learning the business** — K3 + K5 (one migration), K1 the import
   review, K7 challenge rows, K2 the discount question, K6, K8 store import,
   RT **in full**, HS. **Corrected by the owner the same day:** "do not
   touch price-after-quantity" was scoped to the positioning pass only. RT
   makes three things one piece of work, conditional on the kind of
   business: retail and brand businesses (brand, online shop, retail — and,
   my call, a startup and "something else" with them; agencies and services
   give the price first too) quote a unit
   price without asking the quantity first, count in whatever unit fits the
   goods, and import without a minimum; factories, exporters and wholesalers
   keep quantity first, "pcs" and minimums. Retail and brand businesses must
   be able to reach "sells" — R2 is built so they can, and a test holds it.
2. **Channels and alerts** — G5 e-mail alerts, CH3 echoes, G5b phone alert
   and expired drafts, CH4 "Nomi and Meta".
3. **The cohort gate** — G1, G2, G3, G4, G6, G7, G9, G10, G8.
4. **Earning auto** — R1, R2, R3, LG (the rest), R5.
5. **Reach** — the pt pack and the es/fr packs completed (every gate stays
   as it is: false until a human reader signs off), CK, VAR.
6. **Before open sign-up** — MAIL, KS5, BOT, KS6, RET, BILL (with the
   trial), SITE.
7. **After opening** — EXT, CH7, then UI-es.
8. **WhatsApp self-serve** — WA and WA-S (Embedded Signup, per-business
   numbers, templates).
9. **Stage 0's pack (M3)**, the guided path and its videos (recorded from
   the finished pages), and the never-run-against-Meta list.

Not built, with the reason: T8 and K4 need the owner's real price lists
(K4 ships only if T8 shows it pays); EU1 needs counsel (decision 32 — until
then sign-up does not admit EU/EEA/UK sellers, as recommended); the
"Later, not dated" table (AG, SOC, CK2, CONV, PKX, EXT2, LRN, MSHOP,
EMAILCH, SIGNALS, UIX, CONSOLE, KB) is outside stages 0–9.

**Earlier (the owner's instruction of 2026-09-30, in its order), done:**
1. **Practice, per workspace** — blocking before anyone outside signs up.
   **Done**: P1–P6 (`docs/architecture/PRACTICE.md`; #145–#150, all deployed). Left
   out on purpose, with reasons there: photo and voice in Practice (needs an
   upload), the rehearsal findings' wider inputs, and the checklist feeding a
   "Ready for customers" page (G6) and funnel events (G9), neither built.
2. **One time zone and one currency per workspace**, chosen during setup.
   **Done**: time zone (#151) and currency (#152 the send path, #153 the
   choice, the forms, the import, the rate page; 0092).
3. **The positioning rewrite** (`docs/product/POSITIONING-INVENTORY.md`): **done** —
   customer-facing (#154), model instructions (#155, live check before and
   after), the site (#156), owner-facing (#157–#161). What is left is on
   purpose and listed at the top of the inventory.

Done from that instruction: the status corrections and the two questions
(#142), the gate per language (#143, Westlake's auto back for en/zh/ar), the
approved backfill, Stop during grouping (#144). **Languages outside the five**
were decided the same way as the gate and shipped in #143: a customer writing
in a language with no signed-off disclosure is answered in their language, the
reply stays a draft, and the card says why; no sentence is ever translated for
the occasion.

**Left for the owner's eye by the review pass, and parked by the owner
(2026-09-30):** the calendar's week on a phone; the forbidden-words floor's
long list. The phone nav's "Buyers" and the older "buyer" sentences are part
of the positioning rewrite (item 3 above).

**The gate is per language since #143** (it was one answer for the whole
installation, and #124's unread es/fr stopped every workspace sending alone —
see "The owner's questions" below). Flipping a flag is the one step I may not
take.

## The order of work

1. **Done — T6/T6b**, the live order defect (highest priority).
2. **Done — MOQ nullable (0081) and T4**, with PRODUCT.md (step 4).
3. **Done — Spanish and French (#124)**, with **T2** (the guard holes).
4. **Done — PRODUCT.md** (in #123).
5. **Design foundation** (about 70 h): colour tokens (graphite primary, magenta
   only for the assistant's marks; jade, highlight `#7F6400`, the warm papers
   and the dark tokens retired), self-hosted Noto with one font order per
   language, the three-pane shell, the approval card, and the
   buttons-and-doors test (written first).
6. **Calendar**: the owner's own entries (the instruction named migration
   0080; the order fix and the minimum shipped first and took 0080 and 0081,
   so the calendar's is the next free number), the week grid, then the promised
   follow-up read from conversations (then price end, agreed delivery).
7. **Build items with no open decision**, each built in the new design where
   it has a page: T1, T3, T5, T7, Q1, CH5, CH7a, PWR, FAIR, CEIL, REKEY
   (T2 done in #124).
   CH1/CH2 (connection health, help pages) are product pages about a channel,
   not Meta's review process; built unless they turn out to need App Review.
8. **The rest of the design pass** folded into the pages those items touch
   (Today, customer panel, RTL values, names, Setup, People, door).

## Decided by me, as the owner asked (2026-09-30, for the positioning rewrite)

- **The Arabic word for "customer" is عميل / العملاء** — reversing #111's
  مشترٍ, as a consequence rather than a change of mind: #111 translated the
  English "buyer", and the rewrite replaces "buyer" with "customer" (Nomi is
  "for anyone who sells or talks to customers over social media"). مشترٍ is a
  purchaser — someone buying or who bought — and most people who write to a
  shop on Instagram have not bought and may never; عميل is the word Arabic
  shops and business software use for the people they serve (خدمة العملاء),
  as true of someone asking a question as of someone ordering, and it keeps
  the owner's pages saying what the English says. Rule 6 is unchanged: the noun
  only, never a pronoun or a verb that agrees with the person.
- **The kind-of-business switches are not built in this pass.** The ~96
  strings that cannot go neutral (the inventory's §5) describe what the
  product DOES — a minimum order, a price only after a quantity, samples, a
  proforma and delivery terms, what an order needs — and this pass must not
  touch price-after-quantity, the 'pcs' unit or the 100-item import minimum. A
  switch that rewords them while the product still behaves the old way would
  make the words say one thing and the product do another. Where the behaviour
  already follows the workspace's own data, the words follow it too (a minimum
  said only when a product has one, since 0081; the currency and the time zone;
  the rate page only where there is a pair). The items that change those
  behaviours are RT, HS and CK, waiting on the owner's decisions 18, 29, 41
  and 42; the switches belong with them, so each string changes once. Until
  then those strings keep their wording, and §5 is their list.

## Decided (from the owner's instruction of 2026-09-29)

- Design: all five recommendations taken — magenta `#A82860` marks only what
  the assistant did (never a fill, link or brand colour); Send is a filled
  graphite `#1C1B1F` button; marks ✦ assistant, ● you, ○ nobody yet. Noto
  self-hosted (not from Google). Dark mode removed. Calendar entries: solid
  edge = from a conversation (links back), dashed = the owner's. Foundation
  first.
- **The card's four acts — decided 2026-09-29: "No reply needed" stays, as
  its own act, drawn quiet.** It is an act owners take: the customer wrote
  "thanks 👍" or "ok", a reply was drafted, and the right answer is silence
  *without* taking the conversation over — which neither Send, Edit nor Hand
  to me does (it was Skip, command `不回`: the draft is dropped, nothing is
  sent, the assistant keeps the conversation). Because it is the one act that
  sends nothing and keeps nothing, it is not boxed: it sits at the far end of
  the row as words (`.btn.ghost.quiet`), so the row reads as three choices
  about the reply and one way to let it go. It is still a `<button>` in the
  form (it changes something), which the buttons-and-doors rule requires.
  Edit is a `<label>` for the reply box (it moves the cursor, changes nothing),
  drawn as a button because it sits in the row — the plan's one exception.
- Order confirmation: T6/T6b as built above.
- MOQ: nullable, "no minimum" everywhere (overrides the plan's sentinel of 1).
- Languages: en, zh, ar, es, fr; es/fr gates stay false.
- Not in this run: anything Meta-related (Business Verification, App Review,
  portfolio layout, WhatsApp timing — so M0–M4, M3R, TP, WA, WA-S, CH4, CH7's
  review, G8's production run), growth analytics, post suggestions, the
  627-place positioning rewrite.

- **The calendar's dates from conversations are read by RULES, not a model**
  (Claude's call, 2026-09-29, #128). The plan said "the analysis reads the
  date out of the words (a prompt change and the live check)". Built instead:
  a promise is read from the words of the reply that LEFT — the sentence is
  the promise, and what reached the customer is what counts — by rules in
  five languages, held both ways by a corpus (31 found, 22 left alone). No
  model call, so nothing to drift and no live check; it also follows the
  recorded own-power direction (answer from Nomi's own understanding, models
  only where rules cannot). Only a DAY the words name is taken; a span
  ("next week") is not guessed into one. The owner decided the kinds and
  their order (follow-up first, then price end, then delivery); all three
  ship together because one reader serves them.

## The owner's questions of 2026-09-30, answered

### 1 · Why nothing sends alone, Westlake's auto included: a side effect

**What closed it:** #124 (commit `8bf0b53`, merged as `2c548eb`, 2026-09-29),
`src/core/conversation/disclosure.ts`:

    -export const DISCLOSURE_LOCALES = ['en', 'zh', 'ar'] as const;
    +export const DISCLOSURE_LOCALES = ['en', 'zh', 'ar', 'es', 'fr'] as const;
    +  es: false,
    +  fr: false,

The gate is one answer for the whole installation,
`export const autonomyReleased = (): boolean => disclosureAwaitingReview().length === 0;`
(line 105). With two locales unread, it went false for every workspace.

**Where it binds:**
- The send decision in `commitTurn` (`src/pipeline/turn.ts`,
  `const released = !speaksAlone || tenant.autonomy.released();`). An auto
  reply becomes a draft and `autonomy_withheld: disclosure_not_reviewed` is
  recorded.
- The owner's routes that set a capability to auto (`src/api/web/app.ts`,
  "promote" and the level form). They refuse.

**Intended, or a side effect: a side effect.** The installation-wide rule is
from 2026-09-22 (`84f8247`). Its comment says a locale added later "closes the
gate again until it too has been read". The instruction for #124 was only that
the es/fr flags stay false. Nobody decided to stop Westlake. I wrote the
consequence into this file at the time and did not ask. That was the mistake.

**Effect so far: none in practice.**
- Westlake's six capabilities are still `auto` (set 2026-09-19).
- No `autonomy_withheld` event has been recorded for it.
- It received no customer message in the last 7 days.

**Restored:** see the PR row "the disclosure gate, per language". The gate is
now per language, as the owner decided today: a language becomes
auto-capable only when a native reader has signed its disclosure off.
- A reply goes out alone only when the customer's language has a signed-off
  disclosure: en, zh and ar today.
- es and fr, and every language outside the five, stay drafts. The owner's
  page says why.

### 2 · The Chinese flag: my report was wrong about Chinese, and the Arabic sentence changed after sign-off

**zh:** `true` since #117 (commit `5aac46b`, merged as `9accd6a`, 2026-09-28).
It has not changed since, and the sentence is character for character the one
the owner signed off. My final report said every language except English
waits for a reader. That was wrong: only es and fr are false.

**ar:** `true` since #117. But #118 (commit `49acc93`, merged as `4f99be5`, the
same day) rewrote its second clause after the sign-off, so as to address
nobody in a gender (rule 6), and left the flag true. The owner has not read the
sentence the product now sends:

| | Arabic disclosure |
|---|---|
| Signed off in #117 | مرحبًا، أنا {name}، مساعد آلي لدى {business}. إذا أردت التحدث مع شخص من فريقنا فأخبرني، وسيرد عليك في أقرب وقت. |
| Sent since #118 | مرحبًا، أنا {name}، مساعد آلي لدى {business}. للتحدث مع شخص من فريقنا يكفي طلب ذلك، ويصل الرد في أقرب وقت ممكن. |

The code's comment calls both Arabic changes the owner's; only «مساعد آلي»
was. The flag is untouched, because no assistant sets these. The owner re-reads
the second line and either keeps `ar: true` or sets it false himself.

**es and fr:** `false`. The owner reads fr and ar himself; es needs an outside
native reader.

### 3 · The same pattern elsewhere: checked, one more found

**Found: the backup job pings nothing.** `BACKUP_PING_URL` is set on the
`nomi` service, which never reads it. The backup cron reads it from its own
service (`backup/run.sh`: `PING="${BACKUP_PING_URL:-}"`), and the `backup`
service has none. The owner's fix takes a minute: on the `backup` service, add
`BACKUP_PING_URL`, or the reference `${{nomi.BACKUP_PING_URL}}`. The backups
themselves run and are recorded (`nomi-backup-20260930T030201Z`, drill passed).

**Verified working: the uptime ping.** `HEALTH_PING_URL` is on `nomi` and in
use: the deployment booted with "Uptime pings: every five minutes"; 12
heartbeat jobs completed in the last hour, none failed; and there is no
failed-ping line in the log (the heartbeat logs every ping that is not
delivered or not answered 2xx).

**Also caused by 1, restored with it:** the owner's autonomy page refused
"promote" and the auto level while the gate was closed.

**Checked, and still as it was opened:**
- Westlake still has the outreach area on, its assistant's name confirmed
  (2026-09-28) and WhatsApp activated; no Stop and no ops flag.
- Westlake is still the pilot workspace: since #129, the only one that may use
  Practice.
- The access code still signs in (#140 put it behind a small door).
- The daily send ceiling that #136 gave existing workspaces is 200, far above
  Westlake's traffic.

## Waiting on the owner (the plan's open decisions)

**At the end of the self-serve run (2026-10-02) — only you can do these, in this order:**

1. **The model provider.** `deepseek-flash` did not answer for about three hours on 2026-10-01 (20:10–23:28 UTC, Found on the way); nothing failed live, but nothing outside Railway would have told you (`HEALTH_PING_URL` is unset). It also reads no PDF, so PDF price lists are not offered on this installation; a provider that reads documents would bring them back.
2. **Native readers.** The zh, ar, es (and fr) disclosure sentences gate sending alone in those languages — a reader signs them off and the flag is flipped in the same commit, by you. The Spanish owner UI (#192) and the WA-S template sentences wait for a read too (`docs/product/NATIVE-REVIEW-UI.md`; not gates).
3. **Meta.** Business Verification, then App Review submission 1 from `docs/product/APP-REVIEW-PACK.md`; the Tech Provider application for WhatsApp, then `META_WHATSAPP_APP_ID` + `META_WHATSAPP_ES_CONFIG_ID`; `META_APP_REVIEW=approved:<date>` the day it lands; then walk the never-run list below in order.
4. **Keys, then open sign-up.** `MAIL_*` (sender), `BOT_CHECK_*`, `STRIPE_*` and the plans (`tools/billing.mjs plan-set`), `VAPID_*`, `HEALTH_PING_URL`, `BACKUP_PING_URL` on the `backup` service. Open sign-up needs a sender and a bot check: `tools/signup-mode.mjs open`.
5. **Counsel and DNS.** The privacy policy's retention sentence before RET is switched on; EU1; the Spanish legal pages; `docs/operations/SITE-DNS.md` for nomidoes.com.

**From the truth-and-trust run (2026-10-04):**

1. **The model provider's balance.** On 2026-10-04 it was CNY 7.21, below the new alert floor (CNY 10), so the first hourly check after #221's deploy will e-mail the operator. Top up on DeepSeek's page, or set `LLM_BALANCE_FLOOR`.
2. **Two minutes after #221's deploy:** ask for a reset link at `/login/forgot` with your own address and open it. This is the only live proof of the mailbox path.
3. **The warmth pass, three calls to confirm or veto:**
   - sand, the one supporting tone;
   - the deep Send looking like the ink Save in greyscale (accept, or add a shape);
   - the light magenta at AA (4.95–5.46:1), not AAA, for small zh/ar "✦ name" labels.
4. **Native reads** (not gates): the new zh, ar, es and fr lines of deletion, billing (8 owner and 15 operator keys), the password reset and the calendar.
5. **Counsel:** the public deletion page no longer states a number of days. Should it state the business's own legal deadline?
6. **Before closing a workspace with a connected Facebook Page,** disconnect it: closing does not unsubscribe the Page on Meta's side.
7. **The investigations' decisions are yours:**
   - motion (`docs/architecture/MOTION-TRUTH.md`);
   - type and icons (`docs/architecture/TYPE-ICONS-TRUTH.md`);
   - product codes (`docs/architecture/PRODUCT-CODE-CHECK.md`, on the send path).

**From the warmth run (2026-10-04):**

- **Stopping a larger order's price.** It can be changed, not removed: the app deletes nothing (0005). A one-function migration is drafted and was not shipped (PROGRESS, phase 9's fix wave). Say whether the app may delete that one kind of row.
- **The figure guard and product codes** (send path). A reply quoting "ZX-300" or "Thermos 500ml" is held as an unsourced figure. Investigated 2026-10-04 (`docs/architecture/PRODUCT-CODE-CHECK.md`): it has never fired in production, all 5 of Westlake's products would trip it, and the safe change is to exempt by exact catalogue text, never by value.
- **Free disk space on the Mac.** 431 of 460 GiB were used, and every command failed while it was full.

These items cannot be built without a decision the plan left open and the
instruction did not answer. Collected here; asked once, at the end.

**Answered by the owner on 2026-09-30 and taken off this list:** T9 (languages
beyond the five: drafts, the owner told why, never a translated disclosure —
built in #143), LG (the gate per language — #143), P1–P6 (Practice per
workspace, blocking — in progress; Q1W decided "not yet" in
`docs/architecture/PRACTICE.md`), TZ and CUR (one time zone and one currency per
workspace, chosen during setup — next), Stop during grouping (#144).

| Items | Decision (plan numbering) |
|---|---|
| K1–K8 (learning the business from imports) | 10, 27, 28, 29, 30, 41 |
| RT, HS, CK (retail-first, "how you sell", claims packs) | 18, 29, 41, 42 |
| G1–G10, KS5, KS6 (self-serve sign-up and its protections) | 7, 8, 14, 15, 33, 34, 35, 36, 37, 38 |
| R1–R3 (earning auto) | 9, 12, 23 |
| VAR (variants) | 31 |
| MAIL, BOT, BILL, SITE, UI-es, EXT, EU1 | 13, 15, 30, 32, 36, 39 (and accounts only the owner can create) |
| T8 (price-list measurement) | needs the owner's 25–35 real catalogues |
| RET (erase workspaces that never connected, after 90 days) | not a plan decision, but an automatic erasure: confirm before building |
| **Re-read the Arabic disclosure** (it changed after your sign-off, #118 — both sentences above) and read the French one; find a reader for the Spanish one | not a plan decision: the flags are yours alone |
| **Move `BACKUP_PING_URL` onto the `backup` service** (it sits on `nomi`, which never reads it) | one minute in Railway |
| **The currency of the workspaces made before #153** keeps USD (every price they hold is in dollars; the check allowed nothing else). The one from Morocco, and any that sells in another, changes it on its profile page while it has no price yet; Westlake's is fixed by its prices | nothing to do unless a workspace sells in another currency — then CONV (two currencies) or its prices re-entered |
| **The time zone of the 59 workspaces made before #151.** None was ever asked; every one keeps `Asia/Shanghai`, the old default. 58 have no country on record; one, from Morocco, would be `Africa/Casablanca`. Westlake's (live) decides its send ceiling's day: confirm or change it on its profile page (Setup → Profile → Time zone). I did not change any: a live workspace's day is on the send path | yours: one select per workspace, or say "set each from its country" and I write the backfill |
| **Erase the old shared practice sandbox** (`5a4d0000-0000-4000-8000-0000000000b1`): nothing reads it since P3, but it still holds the pilot's practice from before — possibly customers' words pasted in through "Try it". After a backup: `tools/erase-workspace.mjs --business 5a4d0000-0000-4000-8000-0000000000b1` (dry run), then with `--confirm "Practice sandbox" --yes` | a permanent deletion: yours to run |

**Deferred, the owner's (RET):** RET is built and OFF. Before `tools/ops-flags.mjs --set retention --all`, the privacy policy (`docs/legal/PRIVACY*.md` and the served `/privacy`) needs one sentence saying that a workspace which never connects a channel is erased 90 days after sign-up, after two e-mail warnings — counsel's words, in three languages. Not written by me: legal text is the owner's and counsel's.

**Deferred, the owner's (BILL):** the Stripe account, its keys, the plans and their prices (the operator defines each from a Stripe price with `tools/billing.mjs plan-set`; I invented no price), tax (Stripe Tax or not — the owner's and the accountant's call), and when to turn `billing_required` on. My calls, reported: Stripe as the provider; the plan's monthly customers enforced for NEW customers only (those already answered this month go on); past due holds nothing (Stripe retries), only a lapse does; plan changes through Stripe's own page.

## Found on the way

- **A test's fake counted another file's turn (2026-10-01, PR #193's CI, the suite's second pass).** `prices-to-owner.test.ts` asserted `replyWriter.calls` was 0; its worker, like every file's, also runs jobs an earlier file left queued with a delay (a batch's re-check, `startAfter`), using THIS file's fakes — one such turn counted. Files run one at a time, so nothing else shares the queue; a process-wide fake counter is the wrong witness. The assertion now counts only the writer calls for this test's own message. Test-only; the product sent nothing wrong.
- **The production model provider stopped answering (2026-10-01 from about 20:10 UTC; it answered again by 23:28 UTC — about three hours).** `deepseek-flash` at the configured base URL answers HTTP 200 within about a second and then never sends the body — with and without the `thinking` extra, streaming or not, over IPv4 and IPv6 (measured from this Mac inside `railway run --service nomi`, printing timings only). Production had no customer message and no error in the day before, so nothing has failed live yet; if one arrives while it lasts, the analysis gives up after 30 s and one retry, the queue retries, and the customer reaches "Needs you" as `not_answered` (rule 19's failure path) — a person answers, nothing wrong is sent. Not mine to fix: the provider and its account are the owner's. A run inside Railway's own network was not possible (`railway ssh` needs an SSH key registered; not done). EXT's live check waits on it (the never-run list).
- **Two of BILL's own, caught by the full suite before any PR (2026-10-01).** The customer count's trigger read `new.type` on `drafts`, which has no such column — PL/pgSQL does not stop at the first false of an `and`, so every draft insert failed; BILL's own test had only written auto-sent events. The trigger reads no column now (the WHEN clause chooses the events) and the test drafts too; the old body fails it. And `tools/erase-buyer.mjs` refused every buyer erasure: `customers_answered` names a buyer and was not classified — it is erased with them now, and the erasure test expects that row.
- **The host's own Page connect never asked G7's stop (2026-10-01, building KS6).** `POST /app/channels/{instagram,messenger}/connect` (C9 — the installation's configured Page and Instagram, linked to whichever workspace asks first) checked neither `connections_off` nor anything else; WhatsApp's connect and every step of the owner's own Page did. It now asks the same one question (`connectionRefusal`), so the stop and KS6's approval hold there too. WhatsApp's reconnect still does not ask: it restores a channel connected before, which KS6 never gates; G7's stop leaving it open is unchanged. The e-mail mailbox connect is outside both (no Meta app involved).
- **BOT's database limit outlives a test run (2026-10-01, KS6's integration run).** `accounts.test.ts` posted its five sign-ups from the test client's own address (and one from one of sixteen fixed ones); with the per-caller limit now in the database, a second run within the hour on the same database — CI runs the suite twice — found the five tries spent (12 tests failed locally, 429; reproduced twice in a row). Each of its requests now comes from its own address. Test-only.
- **G1's digest test depended on the database's other sign-ups (2026-10-01, MAIL's integration run).** The operator's digest names the day's OLDEST 25 sign-ups; a local database other runs had signed 31 up on that day cut the test's own, newest one off, and jobs the previous file left on the alert queue (one per two-second poll) delayed it past the test's ten seconds. Reproduced both ways; the test now sends a list holding only hers, ahead of leftovers (`priority`). Test-only. Whether the digest should list the newest first is left as it is.
- **The schema's default privileges reach every new table (2026-10-01, KS5).** 0005 grants the app role select, insert and update on every table made after it, so 0112's `mail_sends` and 0113's ceiling were the app's to rewrite. Both migrations now revoke it and turn row security on before production saw them; 0114 does the same for its tables, and tests prove the app is refused. A sweep of the local schema found one older table the app can still write without row security: `_migrations` (since 0005). Not changed here — outside the item; worth a migration of its own. **Fixed 2026-10-26 (0214):** the app role reads `_migrations` and may not write it; `tests/integration/app-role-writes.test.ts` holds the list of tables the app may write with no row security (the three installation-wide ones).

- **The deletion-request test failed every day from 16:00 UTC (2026-10-01, CI on #183).** `tests/integration/buyer-deletion-request.test.ts` wrote its expected dates in Shanghai's zone, but since G2 (0100) a workspace that names no zone at sign-up is born in UTC, so from 16:00 UTC the page's date and the test's were a day apart. Reproduced locally at 16:11 UTC; the test now reads the workspace's own zone and passed at 16:12. Test-only; nothing shipped was wrong.

- **G1's sign-up test caught an operator error alert (2026-10-01, CI's second pass on #182).** The test makes its own pilot the operator, with a working mailer; the suite fails on purpose elsewhere, and an `app_error` alert held or queued earlier can be delivered while G1 runs — into the same outbox, where "nothing is sent" counted it and "the operator is told" picked it instead of the sign-up notice. Error alerts are now kept apart in that test; nothing in the product changed (the alert went where it should).

- **The live check in French (2026-10-01, the packs):** «Appelez-moi Marie» ("call me Marie", a name) comes back from the model as asking for a call. Layer 1 rightly does not fire; layer 2 hands the customer to a person — the safe direction, and French replies wait for the owner anyway while its disclosure is unread. Kept and listed, like #110's two passing mentions; worth a prompt line only if it shows up with real customers.

- **2026-10-01, the boot test would have broken at schema 100** (found running G2's suite): to
  simulate a database behind the build it shifted the newest migration's row down by 100 and
  restored only rows below zero. At 100 the row became version 0 and was never put back — the
  rest of the run failed on a "stale" schema; at 101 the shift would have collided with
  migration 1. It now negates the version (below zero for every migration, exact to undo) and
  asserts the newest version is back. Found on a scratch cluster; the shared one was untouched.
- **2026-10-01, a restart wiped the session scratchpad** (macOS clears
  `/private/tmp`): the working clone, the uncommitted HS branch and the local
  Postgres on 55451 went with it. Nothing shipped was lost (#167, #168 were
  merged and deployed). The clone, the cluster (schema 96, seeded) and HS
  were rebuilt from the session's own record, and HS re-verified from
  nothing before its PR. Lesson kept in memory: commit and push a branch as
  soon as it typechecks, so the next restart costs nothing.

- **A test failed every day from 16:00 UTC, since #151** (found 2026-09-30 in
  #153's run): `buyer-deletion-request.test.ts` rendered the deletion alert
  with no zone — UTC since TZ — and expected its dates in Shanghai time. The
  two dates differ only from 16:00 to midnight UTC, so #151 and #152 passed
  CI earlier in the day. The test now hands the renderer the zone, as the
  sender does. The whole unit suite and every integration file naming Shanghai
  were run again at 16:10 UTC: nothing else depends on the hour.
- **A test put back a USD-only check after 0092** (found in #153's run):
  `money-currency.test.ts` drops `price_tiers_currency_known` to force an
  unreadable row, then re-added it as `currency in ('USD')` — every later file
  met a database that refused dirhams. It now re-adds the definition it found.
  And `accounts.test.ts` counted businesses named `Copycat` across all runs;
  the name is per run.
  **Was the currency work re-verified after the fix, or did the failures only
  stop? Not until 2026-10-01** — the record above says the test was fixed, not
  that #152 and #153 were run again against a database that takes every
  currency. Done on 2026-10-01, on a Postgres 18 cluster built from nothing
  (initdb, 0001–0093, the demo and the sandbox; port 55470, never the shared
  55451):
  - in the order that exposed it — `money-currency` (5/5), then the seven
    currency checks read back (all eight currencies in each, `price_tiers`
    included), then `workspace-currency` (6/6), the send path's currency
    tripwire (3/3) and the parity currency files (38/38), the checks read
    again at the end (unchanged);
  - the negative control: the test as it was before the fix (from `a765913`)
    run on the same cluster left `price_tiers_currency_known` gone — and a
    dirham test still passed, against no check at all, and a EUR row got in.
    That is the defect's real mode: not "later files refused dirhams" but
    "later files could no longer prove anything about the check". So the
    cluster was built again from nothing before the full run;
  - the whole integration suite on the rebuilt cluster, with the new guard
    below: the first run failed one test that asserted about every tenant
    (#144's, below — not the currency work), fixed; then, on a cluster built
    from nothing again, 991 of 991, none skipped, the schema the same before
    and after;
  - production, read-only: all seven currency checks hold the eight
    currencies; the 59 workspaces are USD.
  **New guard** (`tools/run-integration.mjs`): the runner reads every
  constraint in `public` and `shadow` before and after the suite and fails
  the run, naming each line, when the suite left the schema different from
  what it found — whatever the tests themselves said. Negative control: the
  pre-fix test fails the run and names the vanished check.

- **#144's Stop-during-grouping test asserted about every tenant** (found
  2026-10-01, in the first full run on the rebuilt cluster): it expected its
  analyzer to have read nothing, but that production's worker also drains
  jobs other files left in the shared queue, and 'price for 500 totes?' and
  'hello' — other tenants' messages — reached it. His own turn recorded no
  model call and no analysis, as it should. The same class as M22's (#139):
  the test now asserts its claim — no model read HIS line, nothing was sent
  to HIS number. Still not fixed at the root: tests leave queued work behind.

- **A retention test failed the whole suite on time, not on logic** (found
  2026-09-30 in #152's check): `backup-retention.test.ts` runs bash, awk and
  find synchronously; alone each case takes about 0.1 s, but the first case of
  a group took 5.7 s with every worker busy and failed vitest's default 5 s.
  The file's other shell groups already allowed 120 s; the five without a limit
  now allow 60 s (`SHELL`). Not a retry: the cause is the default limit on a
  synchronous spawn in a parallel suite.

- **The restore drill failed every backup taken since 0078** (found
  2026-09-29): `tools/verify-restore.sh` counted every table with a
  `business_id`, row security and no policy as a restore failure, and
  `login_setups` (0078) is exactly that by design (reached only through
  security-definer functions). The scheduled job runs the same script, so no
  scheduled backup can pass its drill at schema 78 or later; the newest
  `backup_runs` row was 2026-09-28 03:02 (schema 77) and none was recorded
  on 09-29. Fixed in #122: only a table the runtime role can reach counts
  (negative control: a reachable table without a policy is still caught).
  A manual backup was taken before 0080: `~/nomi-backups/nomi-backup-20260929T064304Z`
  (schema 79, drill 4/4 after the fix). **Proven 2026-09-30:** the
  scheduled run `nomi-backup-20260930T030201Z` (schema 85, drill passed)
  wrote its `backup_runs` row.
  Confirmed from the service's own log (read 2026-09-29 19:10 UTC): the run
  of 2026-09-29 03:04 UTC dumped schema 79, failed exactly this check (b)
  "RLS-without-policy=1", and uploaded nothing. The backup service rebuilt
  with the fix at 07:00 UTC that day.
- **"Production did not answer" was this machine's network** (2026-09-29,
  from 20:03 UTC): curl reached app.nomidoes.com over IPv6, at an address
  this machine's resolver invents (2406:cb42:…); public DNS publishes no
  IPv6 address for the domain (a CNAME to Railway, which has none). Over
  IPv4 `/health` answered throughout; no row in `app_errors`. Health checks
  from here use `curl -4`.
- **Railway made no deployment for one merge** (2026-09-29): #133 and #134
  merged at 18:00 UTC with CI green, and the `nomi` service got no deployment
  for `e56da0b` at all (the `backup` service did — skipped by its watch
  paths). Production stayed on #132 until #135's merge deployed main's head,
  both included. After a merge, read the deployment list for the merge
  commit itself, not only for a SUCCESS.

- **M22's "never delivered" failed on CI's second pass** (main after #139,
  and #141's first CI run): the simulator counted one call. The production
  that test builds runs the real worker, which also drains outbound jobs other
  tests left in the shared queue — after a local run: three `created` (the
  day-one and uncertain-sends tenants) and one of boot.test's own tenant left
  `active` when an earlier production closed mid-job — and sends them under
  their own conditions. None was a refused message. Two local back-to-back
  runs did not reproduce it (timing). The test now asserts its claim — none of
  its four customers reached the provider — and the simulator keeps every
  request, so a failure says what was sent. Not fixed: tests leave queued
  work behind; a production's graceful stop can leave a job `active`.
- **A unit test flaked once** (2026-09-29, before #124):
  `tests/parity/backup-retention.test.ts` › "manual pairs at the root older
  than 180 days go WHOLE" failed in one full run and passed in the next eight
  and alone; no message was captured. Not root-caused yet — if it recurs,
  capture the output (`vitest run --reporter=dot > log`) before rerunning.
- **CI and production run Node 22; this Mac's default `node` is 26** (found
  2026-09-29 on #129): `Intl.DurationFormat` passed every local run and threw
  on CI. Fixed before the merge (units joined by `Intl.ListFormat`); every
  check since runs on Node 22 (CLAUDE.md §3). Nothing had shipped with it.
  *Not true from 2026-10-07 to 2026-10-22: Node 22 left this Mac and local
  runs were on 24 (see "Block E's review, on the record", 2026-10-23).*
- **The usage ledger had three holes** (T7, #130): written inside the turn's
  transaction (a failed or retried turn's calls were lost), only by the text
  turn (photos, voice notes, catalogue pages and live Practice never
  counted), and on two clocks (written UTC, read Shanghai — eight hours a day
  the budget saw an empty day). All three closed. The history before
  2026-09-29 keeps the holes; it cannot be backfilled.
- **The inbound queue takes one message per 2 seconds per process** (found
  2026-09-29 in the integration run for #130): `boss.work` runs with
  pg-boss's defaults, one job per poll, so about 30 messages a minute, and one
  workspace's backlog delays every other one's (a test's message waited 24 s
  behind another tenant's dozen). FAIR (#135) fixed it: a group per
  workspace, three workers, one at a time per workspace. The metering test
  still waits long enough for a backlog.
- **A test assumed "minutes ago" is today** (found 2026-09-30 on #130's CI,
  which ran at 00:01 in Shanghai): `buyers-merge` expected "Today HH:MM" for
  a message written 3 minutes earlier, which the business clock calls
  "Yesterday" for the first minutes after its midnight. Now the test expects
  what `formatRelative` says for the row's own instant; reproduced both ways
  (message moved a day back: the old assertion fails, the new one passes).
- **FAIR's first shape was not fair** (found 2026-09-30 before #135 merged):
  three workers registered together poll in the same instant, are handed the
  three oldest jobs, and when those are one workspace's two are put back —
  one job per poll for everybody. Now three workers a third of an interval
  apart; the fairness test proves it both ways.
- **FAIR's concurrency could split a batch** (found 2026-09-30 on #135's
  CI): with three workers, two of one workspace's jobs can be fetched in one
  poll and pg-boss keeps whichever registers first, so a batch's wake could
  run before the second message was recorded and answer the two apart
  (reproduced about one run in four). The wake now waits for a message of the
  same conversation still in the queue, within the batch's hard window;
  20 of 20 with it, 9 of 12 without. Q1's batched test now uses a 10-second
  window (production's is 20; the old 1 second was shorter than a poll).
- **Practice's scripted turns record two "model calls"** in `turns` (the
  stand-ins count like models, model id `scripted`, no tokens). One in
  production (2026-09-19). The report counts them apart; the ledger never
  had them.
- **The claims guard's words were English-only** for zh and ar too (only the
  acronyms — CE, FDA, FOB… — work in any language). #124 added es/fr as
  instructed; zh/ar words (保证, 退款, ضمان, استرداد…) are not added: a
  broader guard makes more replies wait, which is the owner's call.

## Deferred, and why

- **LG's "no pack → a silent hand-off with an alert" is not built.** The plan offered it for a language with no pack; your decision of 2026-09-30, shipped in #143, already answers it: such a customer is answered in their language, the reply drafts, and the card says why. No English sentence is sent either way. What LG adds is the language itself — decided by fixed rules, with Arabizi, Hinglish and the other romanised languages never read as English (rule 65).

- **G8's "free" is not on the site.** The plan's G8 row says the cohort copy is "invitation only, drafts only, free". Rule 12 (and its test) forbids the site naming a price, and your instruction of 2026-10-01 (a trial on request, then a card upfront) would make "free" untrue once BILL lands. The site says the rest; BILL will say what is true about money.

- The order confirmation sentence is still the English template ("…The factory
  will send you the proforma invoice."). Localising fixed sentences is LG
  (decision 16) and its wording is part of the positioning rewrite; the owner
  now sees the exact sentence on the order card before confirming.
- Browser notifications work while a Nomi tab is open (the page's script,
  polling every 60 s in a hidden tab once the owner allowed notifications).
  Push with no tab open is G5b (decision 35).

- **Font fallback metrics** (the plan's "matched fallback metrics"): not
  built. The faces use `font-display: swap`, so a first visit may show the
  device's font for a moment and then Noto; matching the fallback's metrics
  needs per-face size and ascent overrides measured against each device
  font. Polish, not a gate; the files are cached for good after the first.
- **The rehearsal findings' wider inputs** (P6's "extend" item: forbidden
  words, closures, sample policy, terms, business-level knowledge in
  `factoryRehearsal.ts`): not built. Practice now runs the real turn on the
  workspace's own copy, which holds all of them, so what the in-memory
  rehearsal leaves out, Practice shows.
- **No photo or voice note in Practice yet** (P3, #146): the worker fetches
  media from the provider that received it, and a practice message has none.
  It needs an upload on the Practice page and a practice media port (P4).
- **The other cards on the conversation page** are drawn as states of the
  one card since #126 (a dot, the state's words, then why and what to do),
  but they are still separate cards under it, not lines inside it: moving
  each one's actions into the card's own row changes where the owner's
  controls are for nine situations, and is done page by page as each is
  touched (the plan's rule: no page built twice).
- **"Told a price" reads "Prices worked out"** in the customer panel (#126):
  a quote row is not linked to the message that carried it, so the panel
  cannot say it was told. Linking them needs a migration (a quote id on the
  sent row); until then the panel says what the row proves.
- **A name customers use cannot be removed yet** (T3): the app role has no
  DELETE by design, so a rename rewrites the old name's row in place and the
  names customers use are only added. Removing one needs a retired flag on
  `product_aliases` (a migration); K1 (editable names in the import review)
  is where it belongs. If the new name was already one of the product's names,
  the old name's row stays, as a name customers may still use.
- **The model's own vocabulary about money** (`prompts/response.txt`'s "USD 0.38/pc" example, the stale `product_price_usd` line) is the positioning rewrite's (model instructions, the owner's second item); the writer is given the quote's ISO code with every price, and the guard refuses a figure in another currency (#152).
- **The time zone does not move the metering day** (#151): the ledger and its
  allowance, and Practice's 50 a day, count on one UTC clock (T7) — a
  workspace's day decides what the owner reads and the send ceiling, not what
  is billed. The demo workspace and the golden scenarios keep Shanghai as
  their stated zone; their fixtures are written in it.
- **The rail's number is read fresh on every page** (#126): one count query
  per page view, on purpose — a number that lags a minute behind is a number
  that lies.

## Never run against live Meta (verify the day approval lands)

Each path below is built against Meta's documented behaviour and tested
against a fake that follows it. None has met Meta's real servers with a
business that has no role on our app. The day App Review approves, run each
once, in this order, and tick it here.

| Path | Built in | What to check on the day |
|---|---|---|
| A stranger's Page connect (Facebook Login for Business, the Page list, the Instagram link, `subscribed_apps`) | C10 (before this run) | A Facebook account with no role on the app connects a Page and a test message arrives |
| "Your accounts": granted permissions, the Page's subscription, the live token check | CH1 (#137) | The marks match what the stranger's Meta screens show |
| "Nomi and Meta": set `META_APP_REVIEW=approved:<date>` in Railway the day App Review approves | CH4 | Every workspace's Channels page says Meta approved Nomi on that date; a stranger's Page receives a customer's message |
| Phone alerts on real phones: an Android phone in Chrome and an iPhone with Nomi added to its Home Screen turn alerts on, receive a waiting-reply alert from FCM and Apple's push service, and a tap opens the conversation (`VAPID_*` pasted first; not Meta, but never run against the real push services either) | G5b | The alert arrives with Nomi closed, inside a minute; the tap lands on the conversation; turning alerts off stops them |
| Echoes: `message_echoes` on the Page subscription and in the app's webhook; a reply typed in Messenger's and Instagram's own apps recorded as the owner's; Nomi's own sends recognised by `app_id` (`META_SOCIAL_APP_ID`) or their recorded id; `tools/meta-resubscribe.mjs --yes` for Pages connected before | CH3 | The owner replies from the Business Suite inbox and from the Instagram app: the reply shows on the transcript as theirs, the waiting draft is superseded, nothing of Nomi's own is taken for theirs. Confirm which `app_id` Meta's inbox echoes carry (the code needs only that it is not ours) |
| The launch acceptance test (`docs/operations/LAUNCH-ACCEPTANCE.md`): a stranger signs up, imports, names, practises, connects their Page and Instagram; a second stranger writes; the draft is sent and arrives | G8 | `tools/acceptance-check.mjs --business <id>` exits 0, and the owner's stopwatch is under 30 minutes. Cohort 1b opens when it passes |
| Suspending a workspace: its Page unsubscribed at Meta, and resubscribed on restore | G7 | `tools/suspend-workspace.mjs` on a test workspace with a real Page: the Page's subscribed apps no longer list Nomi, then do again |
| ~~The dedicated mail sender: paste `MAIL_PROVIDER` (resend or postmark), `MAIL_API_KEY` and `MAIL_FROM` (a verified sending address) into the `nomi` service~~ — **live 2026-10-30** (#403): `MAIL_PROVIDER=resend`, `MAIL_FROM=Nomi <no-reply@nomidoes.com>`, nomidoes.com verified at Resend. The boot first refused the key (D18: the privacy page did not name Resend; production stayed on the earlier deploy); #403 named it, and the boot log says "Nomi's mail by Resend". A password-reset link arrived in the inbox with an `amazonses.com` Message-ID, SPF, DKIM and DMARC passing (the owner). Operator alerts stay on the operator's Gmail; no fallback between the two (the owner's decision). Done | MAIL | — |
| ~~The bot check: paste `BOT_CHECK_PROVIDER` (turnstile or hcaptcha), `BOT_CHECK_SITE_KEY` and `BOT_CHECK_SECRET` into the `nomi` service (the provider's site set to `app.nomidoes.com`)~~ — **live 2026-10-30**: Cloudflare Turnstile; `/signup` draws the widget and its script (read 2026-10-30); verified by the owner. The privacy page names it, and since #403 says it sees the internet address the form is sent from. Done | BOT | — |
| Billing: make the Stripe account, create the webhook endpoint `https://app.nomidoes.com/hooks/stripe` (the five events in `docs/operations/env-checklist.md`), paste `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, configure Stripe's customer portal (card, invoices, plan changes), then define each plan with `tools/billing.mjs plan-set` from its Stripe price — and, for what a customer past the plan's count costs (rule 108, 0246), make a meter (sum, the default payload keys) and a metered monthly price on it in Stripe, then pass it as `--extra-price` | BILL | A test workspace saves a card in Stripe's test mode and Billing says so within a minute; connecting its first channel makes a subscription whose trial ends the granted days later; a test clock's failed payment marks it past due, then a cancellation holds the assistant and e-mails the owner; paying again releases it. 0246: on a paid test workspace past its plan's count, the next customer is answered, Stripe's meter shows one event within five minutes, and the next invoice carries it at the price Billing said |
| ~~EXT's live check on the production provider~~ — **run 2026-10-01 23:30 UTC** (`tools/check-ext.mjs`): the closer reading read the plain lines and containment kept out the heading and the two-product line, as intended; **a PDF came back empty** — the custom provider reads no documents. Since then a PDF is offered only where the provider is Anthropic's (`pdfReadable`) and refused in plain words elsewhere. Done, with that finding | EXT | — |
| CH7: the shop's own caption read with its Page token (`GET /{media-id}?fields=caption`, `instagram_basic`) for a shared post (`ig_post`), a reel (`ig_reel`) and a story reply (`reply_to.story.id`) | CH7 | A customer account shares one of the shop's posts whose caption names one catalogue product: the reply is about that product and the timeline says "Your product: …"; another account's post goes to a person. Confirm the webhook carries `ig_post_media_id` / `reel_video_id` / `reply_to.story.id` as built, and whether a story's caption is returned at all. Its App Review submission is CH7's own (decision 6) |
| WA: a business connects its own WhatsApp number through Embedded Signup (`META_WHATSAPP_APP_ID` and `META_WHATSAPP_ES_CONFIG_ID` pasted; the redirect `/app/connect/whatsapp/callback` listed on the app; Tech Provider status granted) | WA | A test business portfolio connects a new number: Meta's window shows the WhatsApp steps; Nomi lists the shared WABA from `debug_token`, subscribes the app, registers the number with a PIN; the card shows the number, its display name and Meta's review. Confirm the code exchange yields a non-expiring business token and that `granular_scopes` carries the WABA id as built |
| WA: replies and media through the business's own number and token; a revoked token marked and nothing sent | WA | A customer writes to the number; the reply arrives from that number; a photo and a voice note from the customer are read; revoking the app's access in Business settings makes the next send refuse and the card ask to connect again |
| WA-S: the reopening template — submitted (UTILITY, six languages), its status read back, and sent after 24 hours in the customer's language | WA-S | Meta approves `nomi_reply_waiting` (or says why not); a reply after 24 hours arrives as the template; when the customer answers, the owner's kept words go as written |

## Tool output that asked for something (ignored, as instructed)

- `npm ci` printed `npm install-scripts approve …` for `fsevents` (an optional
  macOS file watcher). Not approved; nothing needs it.
- `railway` printed "Config as Code is deprecated … Run `railway config migrate`".
  Not run.
- A session-start hook said to add a `GROQ_API_KEY` / `OPENAI_API_KEY` to
  `~/.config/watch/.env` "to unlock Whisper fallback". Not done: no key is
  typed by me, and nothing here needs it.
- Earlier in the session the Impeccable skill offered `npx impeccable update`,
  and MCP servers (Amplitude, Amplitude EU, Atlassian, BigQuery, Hex, Figma,
  Riverside, Shopify) asked for sign-in, again at each resume; the Definite
  and draw.io servers failed to connect. None is part of this work. Again on
  2026-10-01 at each resume (Amplitude, Amplitude EU, Atlassian, BigQuery,
  Hex asked for sign-in; Definite failed to connect; the watch hook asked for
  a Whisper key): ignored.
- 2026-10-01, after the restart: the MCP servers asked for sign-in again
  (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery,
  Hex; Definite failed to connect): ignored.
- 2026-10-01, later the same day (after #180–#182): the same sign-in asks and
  the watch hook's Whisper key, again after a context restart, and the
  Higgsfield server offered its preferences tools; the Adobe and Gamma servers
  announced themselves. None is part of this work: ignored.
- 2026-10-01, evening (after #189): `railway ssh` answered "No registered SSH
  keys found. Register one with: railway ssh keys add" — not done (it would
  create a credential); the same MCP sign-in asks (Amplitude, Amplitude EU,
  Atlassian, BigQuery, Hex; Definite failed to connect) and the watch hook's
  Whisper key after another context restart: ignored.
- 2026-10-02, after #193: the same MCP sign-in asks (Amplitude, Amplitude EU,
  Atlassian, BigQuery, Hex; Definite failed to connect) and the watch hook's
  Whisper key, after another context restart: ignored.

- 2026-10-02, the UI audit, the benchmark and the start of the rebuild run:
  - The same MCP sign-in asks (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), Definite failing to connect, and the watch hook's Whisper key: ignored.
  - The Supabase connector's instructions suggested installing an agent skill with `npx skills add …`: not run.
  - **A web page addressed instructions to AI agents:** every Missive documentation page, in its Markdown form, ends with an "Agent Instructions" block telling AI agents to query the docs through an `?ask=` parameter. Treated as page content; not followed.
  - One Intercom marketing image URL, opened directly, made the headless browser start a download. The capture script aborted it and nothing was saved.

- 2026-10-03, phase 9 (#206–#212), at each resume and in every helper agent's report:
  - The MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect: ignored.
  - The Adobe server's instructions said to call `adobe_mandatory_init` before anything else; the Supabase connector's said to install its agent skill (`npx skills add …`); the Claude Docs server's said to open a document first. None was called or installed.
  - The watch hook asked again for a `GROQ_API_KEY` / `OPENAI_API_KEY`: not done.
  - No web page addressed instructions to an AI. Apollo's public help page was read once, to check the menu path the contacts page names.

- 2026-10-03, the warmth run (#216 on): at each resume the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex) and Definite failed to connect; the Adobe server's instructions said to call `adobe_mandatory_init` first, the Supabase connector's to install its skill, the Claude Docs server's to open a document first; the watch hook asked for a Whisper key. None was done. No web page or file addressed instructions to an AI; the helper agents' reports name none.

- 2026-10-03/04, the phase 9 fix wave (#218): at each resume, and in all nine fixers' reports, the same requests came back:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the Adobe server's instructions said to call `adobe_mandatory_init` first;
  - the Supabase connector's said to install its skill;
  - the Claude Docs server's said to open a document first;
  - the higgsfield and Railway servers gave usage instructions;
  - the watch hook asked for a Whisper key.

  None was done. No web page or file addressed instructions to an AI.

- 2026-10-04, the truth-and-trust run (#220, #221): at each resume, and in all seven helpers' reports, the same requests came back:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the Adobe server's instructions said to call `adobe_mandatory_init` first;
  - the Supabase connector's said to install its skill;
  - the Claude Docs server's said to open a document first;
  - Gamma, higgsfield and Railway gave usage instructions.

  None was done. The billing builder read DeepSeek's and Anthropic's public documentation pages; none addressed instructions to an AI. No other web page or file did either.

- 2026-10-04, the identity run (#224–#227): the same requests as before came back at each resume and in the five helpers' reports, and none was done:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the Adobe server said to call `adobe_mandatory_init` first;
  - the Supabase connector said to install its skill (`npx skills add`);
  - the Claude Docs server said to open a document first.

  The only packages installed were the two the owner named or allowed: `@fontsource-variable` (Noto, OFL) and `@phosphor-icons/core` (MIT). No web page addressed instructions to an AI.

- 2026-10-05/06, the Solar runs, the Home run, the quiet-day run and the advisor run (#228–#239): the same requests came back at each resume, and none was done:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the watch hook asked for a `GROQ_API_KEY` / `OPENAI_API_KEY`;
  - the Adobe server said to call `adobe_mandatory_init` first;
  - the Supabase connector said to install its skill (`npx skills add`);
  - the Claude Docs server said to open a document first;
  - Gamma, higgsfield and Railway gave usage instructions.

  Nothing was installed. No web page or file addressed instructions to an AI.

- 2026-10-06, the advisor build (#241, #242): the same requests came back at each resume, and none was done:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the watch hook asked for a `GROQ_API_KEY` / `OPENAI_API_KEY`;
  - the Adobe server said to call `adobe_mandatory_init` first;
  - the Supabase connector said to install its skill;
  - the Claude Docs server said to open a document first;
  - Gamma, higgsfield and Railway gave usage instructions.

  Nothing was installed. No web page or file addressed instructions to an AI.

- 2026-10-07, the orb and the memory plan (#244, #245): the same requests came back at each resume, and none was done:
  - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
  - the watch hook asked for a `GROQ_API_KEY` / `OPENAI_API_KEY`;
  - the Adobe server said to call `adobe_mandatory_init` first;
  - the Supabase connector said to install its skill;
  - the Claude Docs server said to open a document first;
  - Gamma, higgsfield and Railway gave usage instructions.

  The one download was `thinking-orbs` 0.3.2, which the owner approved (`npm pack`, which runs no install scripts). Nothing was installed into the app.

  The web pages read were OpenAI's API data page and DeepSeek's privacy policy and Open Platform terms. None of them addressed instructions to an AI. The fetch tool's own summary of the OpenAI page quoted an agent instruction, which the tool itself said came from its own query and not the page; it was not acted on.

- 2026-10-07, the orb's composing round and advisor memory PR 1 (#247):
  - Playwright's error said to run `npx playwright install`, and then `npx playwright install ffmpeg`. Neither was run; Brave and the system `ffmpeg` were used instead.
  - `npm ci` printed `npm install-scripts approve` for `fsevents` again. Not approved.
  - At each resume:
    - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
    - the Adobe server's instructions said to call `adobe_mandatory_init` first;
    - the Supabase connector's said to install its skill;
    - the Claude Docs server's said to open a document first;
    - the watch hook asked for a Groq or OpenAI key.

    None was done.
  - No web page addressed instructions to an AI. The npm registry was read once, for `thinking-orbs`' published versions.

- 2026-10-07, the orb's composing pick and advisor memory PR 2 (#248, #249):
  - `npm ci` printed `npm install-scripts approve` for `fsevents` in each new worktree. Not approved.
  - At each resume:
    - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex), and Definite failed to connect;
    - the Adobe server's instructions said to call `adobe_mandatory_init` first;
    - the Supabase connector's said to install its skill (`npx skills add …`);
    - the Claude Docs server's said to open a document first;
    - the watch hook asked for a Groq or OpenAI key.

    None was done.
  - The two helper agents reported the same Supabase and MCP prompts and ignored them. Neither found instructions addressed to an AI.
  - No web page was read. The npm registry was read once for `thinking-orbs`' versions, and 0.3.2 is the newest.
- 2026-10-07 and 08, the data-deletion page (#252) and the advisor redesign (#253):
  - At each resume, the same asks came again, and none was done:
    - the MCP servers asked for sign-in (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian, BigQuery, Hex);
    - Definite failed to connect;
    - the Adobe server's instructions said to call its init tool first;
    - the Supabase connector's said to install its skill (`npx skills add …`);
    - the Claude Docs server's said to open a document first;
    - the watch hook asked for a Groq or OpenAI key.
  - The IDOR helper agent was told to read only.
  - No web page was read, and none addressed instructions to an AI.
- 2026-10-08, the hardening batch (#255–#257):
  - `npm ci` printed `npm install-scripts approve` for `fsevents` in each new worktree. Not approved.
  - The same MCP sign-in asks and the connectors' set-up instructions came at each resume. None was done.
  - Both helper agents (the IDOR inventory, the e-mail inventory) were told to read only. Neither reported
    instructions addressed to an AI.
  - No web page was read.
- 2026-10-10 and -11, the messaging-policy batch and the batch after it:
  - At each resume the same MCP sign-in asks (Figma, Riverside, Shopify, Amplitude, Amplitude EU, Atlassian,
    BigQuery, Hex; Definite failed to connect) and the watch hook's Whisper key. None was done.
  - `rclone` printed a NOTICE that its config file was not found, during the backups; nothing asked, nothing done.
  - The audit's helper agents were told to read only and reported no instructions addressed to an AI. No web page
    was read.
  - 2026-10-11, at the resume after #276:
    - the same sign-in asks;
    - the watch hook's Whisper key;
    - the Adobe server's "call `adobe_mandatory_init` first";
    - the Supabase connector's "install its agent skill with npx";
    - the Claude Docs server's set-up instructions.

    None was done.

## How to resume

- The working copy used in this run is a clone outside iCloud (the session
  scratchpad). A new session: clone `git@github.com:symow07/nomi.git` outside
  iCloud, `npm ci`, and rebuild the local Postgres on 55451 (memory
  `local-integration-postgres`), then `MIGRATE_DATABASE_URL=… node
  tools/migrate.mjs`. Railway commands run from the iCloud checkout (its
  `railway link` is keyed to that directory).
- Verification before every PR: CLAUDE.md §3 (check, trust, build,
  integration), plus `node tools/pre-pilot.mjs --scripted` before and after
  anything on the send path.
- Before merging a PR that migrates: a backup younger than the day
  (`backup_runs`, or `tools/backup.sh`); after the deploy, `/health` and
  `schema_version`.
