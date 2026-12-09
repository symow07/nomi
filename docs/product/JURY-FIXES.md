# Jury fixes — tracking file

The run set by `nomi-master-prompt.md` v3.4 (2 December 2026): fix the product-side findings of the seven-person jury
that reviewed main at #502. Every finding is listed below with its owner thread, the item that closes it (§5 of the
prompt), its priority and its status. Nothing is dropped silently.

**Status words:** `open` · `done (PR, proof)` · `parked: <reason>` (§4) · `blocked: <outside thing>` ·
`won't fix: <decision>`. **Priority** is the covering item's mark in §5; a finding no item covers takes its severity
(Critical P1, Major P2, Minor P3, "missing entirely" P2).

**Sources:** the jury reports in the project's shared folder, `critique-2026-12-01/` (1-seller, 2-ia, 3-desk, 4-books,
5-design, 6-assistant, 7-strategy). Each row names its report and line.

## The count

The prompt says 312 findings. The seven reports hold **286 numbered findings** (seller 40, IA 36, desk 44, books 39,
design 50, assistant 40, strategy 37) and **99 "Missing entirely" items** (IDs ending `-M<n>`). All **385** are listed.


| Thread | Findings | open | parked | blocked | won't fix | done |
|---|---|---|---|---|---|---|
| L · Demo and seed | 4 | 0 | 0 | 0 | 0 | 4 |
| A · Patterns and build checks | 24 | 9 | 0 | 0 | 2 | 13 |
| S · Settings | 32 | 29 | 3 | 0 | 0 | 0 |
| D · Onboarding, going live, teaching, Practice | 63 | 63 | 0 | 0 | 0 | 0 |
| C · Inbox, conversation, Today, alerts | 66 | 58 | 4 | 0 | 1 | 3 |
| B · The assistant's brain | 17 | 14 | 2 | 0 | 1 | 0 |
| E · Navigation, search, help | 43 | 42 | 1 | 0 | 0 | 0 |
| J · Door, accounts, billing, public pages | 20 | 20 | 0 | 0 | 0 | 0 |
| G · Customers, Products, Orders, Calendar | 17 | 17 | 0 | 0 | 0 | 0 |
| F · Phone shell, languages, accessibility | 5 | 0 | 0 | 1 | 0 | 4 |
| H · Copilot | 4 | 4 | 0 | 0 | 0 | 0 |
| K · Reports | 7 | 7 | 0 | 0 | 0 | 0 |
| I · Books | 63 | 46 | 17 | 0 | 0 | 0 |
| Symow · Outside code (the owner) | 20 | 0 | 0 | 18 | 2 | 0 |
| **All** | **385** | 317 | 27 | 18 | 6 | 17 |

## §0 preconditions (2026-12-01, checked before any thread started)

1. **Jury reports:** all seven present (see "The count"). The summary is the Claude Doc linked from project memory
   (`full-critique-2026-12-01`).
2. **The model answers: NO.** Production log (deploy of d59de05, 19:31 UTC, and every check since):
   `OpenAI (primary): not_answering (billing)` and `Anthropic (fallback): not_answering (http_400)`; failover is off.
   Threads B, D (D9), H and J (J4) build, but none of their items may be marked done until a live check passes
   (`npm run build && railway run --service nomi -- node tools/check-person-model.mjs`, and `--fallback`).
3. **The rules:** `CLAUDE.md`, `PRODUCT.md` and `docs/team/rules.md` read; every UI rule stays in force (§2).
4. **This file.**
5. **Baseline:** see "Before and after" below.
6. **Alerts reach a phone: NO route works today.**
   - Web push: the VAPID keys are set (production starts without the "Phone alerts are off" warning) and `/sw.js` is
     served. Whether any phone saved a subscription needs a read-only count of `push_subscriptions` in production
     (not reachable from a cloud thread); C0 checks it.
   - E-mail alerts to the owner fail: `mailbox: provider 400 · smtp: smtp` on every try (app_error, deploy_unseen,
     provider_refusing), retried hourly.
   - WhatsApp alerts to the owner fail: Meta error 131037, "WhatsApp provided number needs display name approval".
   - So the heartbeat has been "unhealthy" for hours with three alerts that reached nobody. C0 starts from this.

## Questions for Symow

Answer any time; work goes on with the other items meanwhile.

- **Q-0 · A copy of production data (§2).** Every change to stored data must be tested on a copy of production with
  names, phone numbers, e-mail addresses and message text replaced by stand-ins. Please export one (or say "run the
  anonymised export on my Mac" and the steps will be given). Until it arrives, those items are tested on the demo and
  marked `blocked: data copy`.
- **Q-1 · Colour and the brand inside the app (DESIGN-7, DESIGN-46).** The designer says the app inside is colourless
  and every state is a dot; §2 says the UI base does not change. Kept as is for this run (state always gets a word,
  F6)? Recommended: yes, revisit after the stranger gate.
- **Q-2 · Per-channel rollout and per-channel Stop (AGENT-22, AGENT-M7).** Not in §5 or §4. Recommended: park for
  this run; Stop stays "everywhere" (rule 13).
- **Q-3 · A native phone app (DESK-M1, STRAT-30, STRAT-M12).** C0 makes web push and "Add to home screen" work.
  Recommended: park a native app until the stranger gate shows phones are the blocker.
- **Q-4 · SLA policies and breach alerts (DESK-M6).** C2 gives oldest-first and the wait time on every row.
  Recommended: park the rest (§4's "bigger desk features").
- **Q-5 · Where the final stranger gate runs (§8; from thread L).** A local instance has no model, no sending and no
  price, so the ten gate tasks cannot all pass there. Recommended: a hosted test copy (its own database and test
  channel, the model switched on), set up before the final gate. **Answered 2026-12-01: every session runs on this
  machine.** Tasks 4, 5 and 10 are run and scored on finding the place only; they do not count against the pass mark
  (`docs/operations/USABILITY-SCRIPT.md`).
- **Q-D3 · How long Nomi's team takes (SELLER-3, AGENT-31; thread D). Answered 2026-12-02: give no time.** Going
  live says, for each wait that is not the owner's, who it waits on and "Ask by e-mail" (to `LEGAL_CONTACT_EMAIL`);
  Nomi's team's waits carry no time (`goLive.wait.team.when` removed). Meta's review keeps "usually one to four
  weeks". Where the ask goes is still open ("we will decide that later").
- **Q-D8 · A workspace with no kind (AGENT-40; thread D). Answered 2026-12-02: yes.** Westlake gets its kind by
  hand, as a wholesaler (Settings › Business profile › What kind of business); the default for a workspace with no
  kind stays as rule 48 says.

- **Q-A1 · An empty state's next step: a door or a button? (DESIGN-23; thread A).** Recommended: a button when the
  step acts on this page (Add a label here), a door when it goes to another page, drawn larger than today's small door.
- **Q-A2 · Status: a word on a tone (`statusPill`) or a mark before a word (`shape`)? (thread A).** Recommended: the
  pill for a state that belongs to a thing (an order is Confirmed), the mark for a count that waits on the owner (3
  waiting). Both say the word.
- **Q-A3 · Number with a label: the Reports layout everywhere? (thread A).** Recommended: yes; where there is a door,
  the label itself is the door.
- **Q-A4 · The verb table (DESIGN-8; thread A, A6).** Five verbs, each with one job: **Save** (this page's fields),
  **Add** (one more in a list), **Create** (a new invoice, credit note, entry; its door says "New …"), **Apply** (a
  filter), **Remove** (out of a list). Delete, Discard, Record (books only), Confirm, Change, Search and the product's
  own acts (Send, Approve, Stop, Teach, Connect) keep one job each. The table is `docs/architecture/UI-PATTERNS.md` §13.
  Recommended: yes, as written. **Answered 2026-12-03: yes, as written.**

- **Q-B1 · A taught answer with an amount that is not a list price (thread B, B3).** "Free shipping over $50" names
  $50, which is no product's price, so that taught answer now always waits for you. Recommended: keep it (a stale
  price is worse than a draft); if it bothers you, a later item can let you mark one figure in a taught answer as
  "not a product price".
- **Answered 2026-12-07 (decision card, thread B): the "a person will reply" line goes out alone** even when replies
  wait for you, like the stop line (rule 126).
- **Answered 2026-12-08 (the owner asked the coordinator to decide): Q-B2 = 1, OpenAI's `text-embedding-3-small`**, the provider already on /privacy: no new processor or agreement. Built as B2 (rule 143, 0268).
- **Q-B2 · Meaning-based search (B2, Q9): which way to make the meaning of a message? (thread B, 2026-12-07).** Today a
  product or a taught fact is found by letter overlap only, so "rouge à lèvres" never finds "lipstick". Two ways, as
  Q9 asked:
  1. **The model provider already on /privacy (OpenAI, `text-embedding-3-small`)**: $0.02 per million tokens (pieces of words)
     (OpenAI's own model page, read 2026-12-07). About 30 tokens a customer message and ten messages a customer: some
     **$0.006 per 1,000 customers**, plus about $0.001 each time a 500-product catalogue is read again. No new
     processor. It needs the OpenAI top-up, like the replies do, and every call goes on the ledger (rule 29).
  2. **A small open model on Nomi's own server** (multilingual-e5-small, 384 numbers per text): no per-call cost and
     nothing leaves the server, but the server holds the model in memory and does the work on its processor. **Not
     measured**: this cloud session cannot download the model (the model host is blocked here). Published figures
     for models of its size suggest roughly 120 MB on disk and a few hundred MB of memory; on Railway that is a few
     dollars a month more, if the current plan has the room. It can be measured on your Mac or on a Railway test copy.
  Recommended: **1**: the cost is tiny, nothing new appears on /privacy, and it can be switched on the day OpenAI is
  topped up. Nothing is built that spends until you pick. The pick changes the database column's size (1,024 for 1,
  384 for 2), so the switch is built after it.
- **Q-H1 · Copilot's own allowance costs extra model calls (thread H, H3; §2 "Spending").** Copilot no longer spends
  the assistant's allowance; it has its own: 200 model calls a day per workspace (about 100 questions), on top of the
  assistant's. Worst case, a workspace whose team uses all of it: about 300,000 tokens a day, roughly US$0.15 a day
  (US$4.50 a month) at a small model's price; nearly every workspace will use a fraction. Recommended: keep 200 for
  launch and read the ledger's `copilot_calls` after the first month. The starting questions now cost nothing (H2).

### Answered (2026-12-02, in the project chat)

- **Follow-ups and invoice reminders do not count as customers past the plan's 300** (the owner: "no"). Built in
  migration 0251: a draft with `capability = 'follow_up'` no longer counts its customer; rule 108 amended.
- **Open, deferred by the owner ("we will decide that later"):** the price per further customer past the plan's count
  (rule 108 stays inert until it is named), and the homepage V8 questions (blank frames, how fast a trial request is
  answered, the price after 300).

## Named concepts before the first reply goes out alone

Target: at most 15 by the end (§3). The assistant juror's 37, in the UI's own words (AGENT-8):

1. Getting started (5 steps) · 2. Business profile · 3. Add your products (Paste / Photograph / Read your online
store / Add a file, then Check and Confirm) · 4. Names customers use / "Name missing" per language · 5. Your price
limits · 6. Discounts for buying more · 7. Send every price question to me · 8. How you sell (9 questions) ·
9. Ask how many first? · 10. Minimum order · 11. Returns, refunds or a warranty · 12. How orders reach customers ·
13. How customers pay + delivery term + proforma · 14. Sample policy · 15. Certifications · 16. What you sell and what
is true of it · 17. Hours and closures + time zone · 18. Words to avoid · 19. Taught facts and their Types ·
20. Read a page of your site / Readings · 21. Needs an answer / Answers people gave · 22. Procedures · 23. Name and
identity + Confirm the name · 24. Who answers your customers · 25. Channels + the operator's approval ·
26. Who your assistant may message + Answer every customer · 27. Practice, its checklist, Try a situation, Trust check,
Mark as my own test · 28. Checklist + "I'm ready to go live" · 29. Going live (Nomi's team's checks) · 30. Reply
permissions (3 levels, 6 kinds + 4 fixed) · 31. Earning sending alone (two rungs) · 32. The first quote of each
product waits · 33. Languages that send alone · 34. Before it goes live · 35. Review your assistant's reply ·
36. Stop your assistant everywhere · 37. Today's allowance.

Each thread's daily report says which of these its work removed, merged or added.

## Maps (written on day one by threads S and D)

- **Settings map** (thread S, written 2026-12-01; the plan for S1, S3 and S4 — E builds the rail and phone bar from it):

  **The menu.** Six groups named by the seller's jobs. Addresses do not move (no new redirects); only the menu, the
  labels and the home page change. Books off: **10 entries** (target ≤ 12). Books on: **16** (target ≤ 17).

  | Group | Entry (label = page h1) | Address | One-line description (en) | Status mark |
  |---|---|---|---|---|
  | Your business | Business profile | `/app/settings/business/profile` | What you sell, where you are, the languages your customers write in | **Needs you** while what you sell, the country or the languages are missing; else **Done** |
  | | Hours and holidays (was "Hours and closures") | `/app/settings/business/hours` | When you answer, day by day, and the days you are closed | **Needs you** until a week of hours is saved; else **Done** |
  | | Currency | `/app/settings/business/currency` | The value, e.g. "US dollar · fixed since your first price" | **Done** (asked at sign-up) |
  | Where customers reach you | Channels | `/app/settings/channels` (the switchboard, PR 502, kept) | "WhatsApp and Instagram connected" / "Nothing connected yet" | **Needs you** when nothing is connected or a connected channel needs a step; else **Done** |
  | Your assistant | Your assistant (Q8: one row) | `/app/assistant` (the Overview; D's map) | Name, what it may send alone, promises, prices, how you sell | From D1's `assistantSetupState` (`src/db/readiness.ts`): **Needs you** while a step is open; **Off** while stopped; else **Done** |
  | Your team | Team | `/app/settings/team` | "Just you" / "3 people" | **Done** (nothing here can block) |
  | Your plan | Plan and billing (was "Billing") | `/app/settings/billing` | Plan, price, trial end (data from J3); "No charge yet" until a price is set | **Needs you** when a payment failed or the trial ends within 3 days; else **Done** |
  | | Your data (was "Data and privacy") | `/app/settings/business/data` | Download everything, Copilot history, close the workspace | **Done** |
  | You | Account | `/app/settings/personal/account` | Your name, language, password, sign out | **Needs you** while the person has no name; else **Done** |
  | | Notifications | `/app/settings/personal/notifications` | Where alerts reach you: phone, e-mail, WhatsApp | **Needs you** when no route can deliver; **Off** when every alert is switched off; else **Done** |
  | Books (owner, Books on) | thread I's entries | `/app/settings/books/*` | thread I writes them | thread I; at most **6** entries (today 6) |

  - **Sub-pages, not menu entries** (reached from their parent and from search; they do not count): WhatsApp,
    Instagram and Messenger, E-mail and Shopify (each a place on the Channels board; Web chat, Telegram and TikTok
    only where connectable, rule 104 condition 3); WhatsApp test numbers; any part split off a long page (S5, e.g.
    Team › "What each role can do").
  - **Leaving Settings** (Q8, D's pages): Reply permissions, Name and identity, Promises and words, How you sell. Each
    keeps its address until D moves it; Settings search (S2) still finds each by name and field. Going live is
    already in the Assistant area.
  - **One home for Copilot history:** Your data. `/app/settings/personal/advisor-history` and
    `/app/settings/assistant/history-policy` become sections of it (one sentence each).
  - **Roles:** staff see Your business (read-only values with "Change" hidden), Channels, Your assistant, Account,
    Notifications. The accountant sees Books and Account. Team, Plan and billing, and Your data are the owner's.

  **The home page** (`/app/settings`, every width): the h1 "Settings" (IA-36), the search field (S2), then a
  **"Needs you"** group holding every row whose mark is Needs you, then the six groups without those rows, so each
  row is drawn once. Each row: icon, label, the one-line description, the mark as a word (rule 38's status mark,
  A2's pattern). **No sidebar on this page at desktop** (target 9); every other settings page keeps the sidebar, in
  the fixed group order, each row with its mark. Sign out stays on Account only.

  **One home per fact (S3).** Each fact below has one edit form; everywhere else it is a value with "Change".

  | Fact | Its one home | Other edit forms today → what they become | Who removes them |
  |---|---|---|---|
  | Opening hours | Hours and holidays | How you sell q8 → value + Change; Business profile's pointer box → removed (done, S3, 2026-12-02) | D (q8), S (profile) |
  | Holidays / closures | Hours and holidays ("Add a holiday") | How you sell q8 → value + Change | D |
  | Time zone | Hours and holidays (named by city) | none | — |
  | Words to avoid | Promises (D16) | How you sell q9 → value + Change | D |
  | Certifications and claims | each product (D7) | How you sell q6, Promises → value + Change | D |
  | The assistant's name | Name page (Assistant area) | Getting started, Reply permissions, Going live, Practice → value + Change | D |
  | Currency | Currency | Books › Country and tax → value + Change; Business profile's pointer box → removed (done, S3, 2026-12-02) | I (Books), S (profile) |
  | Country | Business profile ("where you are") | Books › Country and tax → value + Change | I |
  | What you sell | Business profile | sign-up keeps asking once (first value); How you sell's product-claims question → value + Change | J (sign-up wording only), D |
  | Languages customers write in | Business profile | none found yet; search for others in S3 | — |
  | Your language (the page language) | Account | `/app/settings/personal/language` already redirects there | — |
  | Notifications, monthly e-mail | Notifications | Reports › monthly e-mail switch → value + Change | K |

  A build check (A3, "one fact has two edit forms") holds the table once it runs.

  **The nine §3.10 tasks, from the Settings home:** hours → Hours and holidays (1 tap); holiday → Hours and
  holidays › Add a holiday (2); the assistant's name → Your assistant › Name (2, D); send alone → Your assistant ›
  Reply permissions (2, D); invite → Team › Invite (2); my language → Account (1, the field is first); download my
  customers → Your data › Download (2); connect Instagram → Channels › Instagram (2); plan and price → Plan and
  billing (1). Each also by one search.

  **Claude's calls, for the owner to overrule:** the "Needs you" group at the top of the home page (rather than
  reordering the groups); Channels as one entry whose places are sub-pages (the board already opens each); Team and
  Your data always "Done"; "Hours and holidays", "Plan and billing", "Your data" as the new labels (five locales,
  queued for native reading).

  **Requests to other threads** (also in their PRs when they come): D — remove the duplicate forms above on its pages
  and give Settings search the field list of each Assistant-area settings page; I — currency and country on Country
  and tax as values with Change, and keep Books ≤ 6 entries; J — Billing's plan, price, trial end and usage (J3);
  K — the monthly e-mail switch becomes a value with Change to Notifications; E — the Settings group of `sections.ts`
  is built by S in S1 (E is not running yet); E keeps it when it starts.
- **Assistant-area map** (thread D, 2026-12-01). The Assistant area holds the assistant's whole life (Q8, E2). Settings
  shows it as one row, "Your assistant", that opens `/app/assistant`; Settings search finds every page below (S supplies
  the entries). Every old address keeps working as a permanent move, and every link inside the app points at the new
  address (no link that redirects). Thread E builds the sidebar from this list.

  | Group | Page | Address (old address → new) | What it holds | Items |
  |---|---|---|---|---|
  | — | Overview | `/app/assistant` | One sentence of state (answering alone / waiting for your OK / stopped / not started), what waits now with its true count, Stop. While setup is open: the next step and a link to Go live. No readiness count. | D4 |
  | Teach | Knowledge | `/app/assistant/knowledge` | Taught facts, page readings, Procedures as its sub-page, and the "Ask it as a customer" box (answer + the facts used). | D9, D11 |
  | Teach | How you sell | `/app/settings/business/selling` → `/app/assistant/how-you-sell` | One question per step; questions 1 and 2 only for wholesale kinds; each answer written to its fact's one home, which the step names. No count. | D8 |
  | Teach | Promises | `/app/settings/assistant/promises` → `/app/assistant/promises` | Every promise the assistant may make: returns, refunds, warranty, delivery, free shipping, the price-floor sentence, words to avoid, the "stale order" days (B12). | D16 |
  | Teach | Prices | `/app/products/price-limits` + `/app/products/prices-to-me` → `/app/assistant/prices` | Shops and brands: "Never discount" (default) or "Allow up to …%", then only the products that differ. Wholesale kinds: the floor table, volume discounts, "ask quantity first". "Send price questions to me". | D13 |
  | Teach | (per product) | the merged product page (thread G) | "What the assistant knows" about this product, claims and certifications per product. Knowledge links to it; it is not a menu entry here. | D7 |
  | Try it | Practice | `/app/assistant/practice` | Five "Try this" buttons in plain words, cases from the seller's own catalogue (B5), tries left today. The 41 fixtures are not shown to owners. | D12 |
  | Try it | Did my change break anything? | `/app/assistant/review` ("Check replies" / "Before it goes live") | Re-run after a teaching change. | D14 |
  | Go live | Go live | `/app/settings/assistant/ready` + `/app/get-started` → `/app/assistant/go-live` | **The one readiness list with the one count** (time per step and in total; every step opens its own form), then one large "Start answering customers", Stop just below, "Answer every customer" (moved from the WhatsApp test-numbers page), and each outside blocker with who it waits on, an expected date and a way to ask. | D1, D2, D3, D17 |
  | Go live | Reply permissions | `/app/settings/assistant` → `/app/assistant/permissions` | One sentence of current state, one three-way choice, the ten kinds folded away, a progress line per kind for earning "send alone". | D6 |
  | Go live | Follow-ups | the follow-up form on Reply permissions → `/app/assistant/follow-ups` | The follow-up rule on its own page; the "Gone quiet" list (thread C) links here. | D6, D18 |
  | Results | Activity | `/app/assistant/activity` | What the assistant did, newest first. Results for the assistant stay in Reports (thread K), linked from here. | — |
  | — | Name | `/app/settings/assistant/name` → `/app/assistant/name` | The name (Save confirms it), the sentence customers read that says they are talking to an assistant, voice and tone; "Add another assistant" behind one closed button. | D15 |

  **The one readiness list** (D1), in this order, each with its own form and a time estimate: business profile ·
  products and prices · first answers taught · the name customers see · a channel connected · a practice run ·
  outside checks (Meta, Nomi's team: who, expected date, ask) · Start answering customers. Certifications appear only
  for factories and exporters (D7). It never says "Done" for a step another page still treats as blocking (one reader,
  `src/db/readiness.ts`, feeds every page).

  **Counters removed** (D1): Getting started's two lists (the page becomes the move to Go live), Practice's "N of 8" and
  "Trust check · 41 of 41", Going live's "Not yet: N", How you sell's "N of 9", Today's "N of 5" (Today's setup card
  names the next step and links to Go live, C8), Books' "N of 5", "Before it goes live" as a counter. The Home sidebar's
  "Getting started" points to Go live while setup is open (thread E).

  **Concepts** (§3, of the 37): merged into Go live: 1 Getting started, 27 Practice's checklist and Trust check,
  28 Checklist + "I'm ready to go live", 29 Going live, 26 Answer every customer; renamed: 34 → "Did my change break
  anything?"; folded into Prices: 5, 6, 7, 9; folded into Promises: 11, 18; hidden for shops and brands: 10, 14, 15.

## Before and after (§9)

Measured by `tools/jury-crawl.mjs` on main at d59de05 (#502), 2026-12-01, on a local instance (`smoke.sh` +
`tools/seed-usability.mjs`, Books switched on, country US), signed in as the owner. The walk reached 400 addresses from
/app (393 answered 200). Raw output: the project's shared folder, `jury-fixes/crawl-before/`. L4 re-runs the same tool.

| Measure | Before (#502) | After | Target |
|---|---|---|---|
| Settings menu entries | 23 | | ≤ 12 (≤ 17 with Books) |
| Settings pages (every address under /app/settings) | 36 | | |
| Settings inputs | 153 | | |
| Settings words | 6,289 | | ≤ about 2,400 (half the jury's 4,900) |
| Settings forms | 56 | | |
| Settings Save buttons | 12 | | |
| Settings phone screens (390 × 844, all 36 pages) | 66 | | |
| Settings pages longer than three phone screens | 5 (Team 5.0, Reply permissions 3.9, Books connections 3.6, Data and privacy 3.4, Name 3.1) | | 0 |
| Pages showing a readiness count | 17 (Today, Customers, Books, Getting started, Practice, Going live, How you sell and its 10 question pages, Import customers) | | 1 |
| Named concepts before the first reply goes out alone | 37 (the jury's count, AGENT-8) | | ≤ 15 |
| Retired place names in copy | "My business", "Who works here", "Setup" on Getting started; "Your data" on 122 pages (to be confirmed by A3) | | 0 |
| In-app links that redirect | 14 distinct links (e.g. /app/advisor, /app/onboarding, /app/knowledge, /app/ready, /app/settings/setup) | | 0 |
| Sidebar labels that differ from their page's h1 | 24 | | 0 |
| English strings on non-English owner pages (text of 3+ words identical to the English page) | zh 1,676 on 101 pages · ar 1,817 on 107 · es 1,911 on 107 · fr 1,910 on 107 | | 0 |
| Strings waiting for a native reader | `docs/product/NATIVE-REVIEW-UI.md` (the jury: about 7,800) | | |
| Clicks for the nine Settings tasks and ten common jobs | A4 measures; the jury's counts are in IA-34 | | ≤ 2 taps or one search |
| Findings by status | 332 open · 27 parked · 20 blocked · 6 won't fix · 0 done | | |

Instant switches were not counted in this first run (the shared switch is a `button role="switch"`); the tool now counts them, so the after column will include them.

## Shared notes between threads

- **Migration numbers:** thread C holds 0248, 0249 and 0250 (2026-12-01). 0251 is taken by the follow-ups fix
  (PR #509) and 0252 by thread D (D7c, product claims). The next free number is 0253 (2026-12-02).
- **The rail's notification list (E7):** C4 adds the kinds `replies_waiting`, `window_closing` and `delivery_failed`
  to `DESK_KINDS` in `src/pipeline/notify.ts`.
- **Thread S's hand-offs** (2026-12-02, after S3 in PR #504, "One home per fact"):
  - D: How you sell questions 8 and 9, and the claims question, become a value with "Change".
  - I: Country and tax becomes a value with "Change".
  - J: sign-up asks "what you sell" once.
  - K: Reports' monthly e-mail switch becomes a value with "Change".

## Daily reports

### 2026-12-07 · thread E

- PR 1 (the shell, no migration, rule 125): E1 words under every rail icon and Copilot's own sparkle, every sidebar
  headed with its area; E3 one Stop (Go live's), reached from the Assistant overview's status block, Reply
  permissions links to it; E4 the phone bar Today, Inbox, Assistant, Products, More, with You at the end of More;
  E5 `/app/search` (customers, conversations, products, orders, invoices, settings, help); E6 `/app/help` (search,
  every guide, What's new), the "?" as a side panel on a desktop, the 404's "Back to Today" with search; E7 the
  alerts list's place (`/app/alerts`, C4's three kinds read now); E14 in part: "Search customers" opens Customers.
- Changed an owner decision, said here for Symow: Reply permissions' own Stop form (rule 104, "Stop at the top")
  is now a door at the top to Go live's one control, as E3 asks ("every other mention links to it").
- Next (PR 2): E2, E8–E13, E15 and the rest of E14. Overlaps checked: PR 530 (D9/D14) adds a sidebar item in the
  Assistant area; PR 529 adds no navigation.
- PR 2 (no migration, rule 139): E2 the Assistant area holds the assistant's whole life, every page under
  `/app/assistant` with redirects from the old addresses; E8 one Apps and connections page, payment links under
  Books › Get paid; E9/E10 credit notes, orders into the books and the workbook are Books entries; E11 payment links
  listed only where live; E12 one-item groups merged, one meaning per label, profile menu in two blocks with Billing;
  E13 Labels, Possible same person, sample requests and the reply checks folded into their parent page with counts;
  E14 the count rule written (conversations in the Inbox, people in Customers); E15 one sending mark on Today, the
  Inbox, a conversation and the Assistant overview, one wording, one source.
- Left open: counts in the section sidebars (IA-M7), the Inbox sidebar's "With your team" (DESK-43, thread C's list),
  Block 5 tested only against fakes (STRAT-37, live tests), "Check replies" wording beside Today's (IA-15) and
  Today's "View all" doors (IA-32) — checked, not changed in this PR.

### 2026-12-08 · thread E

- PR 2 merged (ae98add). PR 3 (no migration, rule 140): E6 one short article per page, first in the "?" (28 pages,
  five languages; settings pages keep their guides); the books guides name Morocco's rules only for a workspace in
  Morocco; IA-M7 counts beside the Inbox's "Needs you" and Books' Get paid, Bank and Spending.
- Videos: only the recorded ones show; a guide with none shows no placeholder to the owner. Recording the rest is the
  owner's (the guide's steps, `guide.ts`).
- Still open: DESK-43 (thread C's list), IA-15, IA-32, "Ask a question" into Copilot (with thread H).
- PR 545 merged (21d9875). The navigation bundle (one PR, the owner's bundling rule): DESK-43 "With your team" in the
  Inbox sidebar; IA-15 drafts "waiting for your OK", sent replies "to check"; IA-32 Today's doors open their heading's
  page. "Ask a question" into Copilot was done by thread H (PR 544, H5): nothing more here. Thread E has nothing open.

### 2026-12-08 · thread I (Books)

- Bundle 1 (PR 548, migration 0266, rule 141): I1, tax right in each country — UK purchase VAT codes, Morocco's
  basis for TVA, US state and local rates that change, every report's period, the tax accounts' own figure.
- Bundle 2 (migration 0267, rule 142): I2 one customer with Sales (books customers linked to Sales customers, list,
  edit, archive, merge, made from Sales; an order's invoice for its own customer with its lines and usual tax), I3
  invoices by e-mail with the owner's terms, payment details and paper, in the customer's language, reminders by the
  due date, I4 the invoice form (product picker, discount, tax-inclusive prices, order number, terms, PDF preview).
- Changed an owner decision, said here for Symow: PHASE-5 decision 17 and his 2026-11-30 card (a stand-in customer
  for order drafts) give way to the master prompt's I2 for NEW workspaces; every workspace with books before 0267
  keeps the stand-in until he switches it on Settings › Books › Invoices.
- Not built: statements of account and late fees (BOOKS-M6), a payment link on the invoice until payment links have
  run live, Arabic and Chinese PDF labels (the PDF font cannot draw them).
- Next: bundle 3 (I5–I11, BOOKS-27).
- Bundle 3 (migration 0269, rule 144): I5 Books switched on by the owner from Settings and from Today; I6 the home
  shows setup steps only until the books have begun, then figures and one main action, orders not yet in the books
  counted; I7 starting balances asked and posted once, a mid-year start, year end honest about missing statements;
  I8 Spending list first, drop zone and phone camera, one form at a time, a read receipt proposes account and tax;
  I9 other currencies only with a stated rate; I10 "Profit and loss" one name, the period before beside the figures;
  I11 chart and custom fields behind "For your accountant", the period help by country. BOOKS-27 needed nothing more.
- Placed in another page: Today's Books door (C's page, one card). Left to its owner: the Sales label "confirmed
  orders". Parked (§4): balance sheet, aged payables, revaluation, e-mail-in receipts, accountant posting.

_Each thread adds a dated entry: merged (with PR links), blocked and on what, new questions, next items, new strings._

### 2026-12-01 · thread L

- Built, in PR #508: L1 (the demo is now a beauty brand, Verbena Beauty, with the factory kept as a second seed) and
  L2 (the hero draft on Today is a clean draft), each with tests; L3 (`tools/seed-usability.mjs` with five local
  invitation codes, the usability script and learning plan rewritten for the persona); L5 (the recruiting kit).
- Findings moved to "in PR #508": STRAT-1, STRAT-10, STRAT-12, STRAT-M11.
- New question: Q-5 (where the final stranger gate runs).
- For thread J when it starts: Billing shows no plan or price while Stripe is not configured; consider showing the
  plan's price before payments are on (S4, J3, Q12).

### 2026-12-01 · thread D

- **Open, not merged:** PR #507 (the Assistant-area map, D2, D1, D3), draft, waiting for Symow's "looks good" (visual)
  and CI. Pictures: `/mnt/project-files/jury-fixes/thread-d/` (1-getting-started, 2-today, 3-go-live).
- **D3:** Getting started and Going live are one page, `/app/assistant/go-live` (the old addresses redirect): the one
  list, one "Start answering customers" (switched off with its reasons while something is left), Stop just below,
  "Answer every customer" moved here from the test numbers' page, and "Waiting on others" with who, when and a way to
  ask. Home's sidebar lost "Getting started"; the Assistant sidebar's "Going live" opens the new address.
- **Concepts removed:** Getting started's two lists (one now); Going live's own blocker count; the separate Getting
  started page.
- **New question:** Q-D3. **Blocked:** nothing.
- **New strings:** 26 new, 3 reworded (queued in docs/product/NATIVE-REVIEW-UI.md).
- **Next:** D4 (honest states), D5, D8, then D6, D15, D16, D7; D9 after a live model check.

### 2026-12-02 · thread D

- **Open, not merged:** PR #507 now also holds D4 and D8. CI was green on D3 + D4; D8 is pushed for its run. It waits
  for Symow's "looks good" (visual).
- **D4:** the Assistant overview counts what really waits (replies to approve, customers waiting for a person) with a
  door to each; Send on a draft is switched off, with the reason in a sentence, when it would be refused (24-hour
  window closed, not a test number, the customer opted out).
- **D8 (SELLER-11, DESIGN-33, AGENT-14, AGENT-39; S3's part for How you sell):** price first and the minimum are asked
  only of wholesalers; hours, words to avoid and certifications are no longer questions: How you sell shows each as
  its value with "Change it on …" (Hours and closures, Promises); each question is one step saved by its own Save (no
  "check what will be saved" page) and says where its answer is kept; an answer that promises something switched off
  is saved, stays on its page and names the promise (the claims guard still keeps it from being sent). No count.
- **Concepts removed:** the confirm page and its ticks; "Question i of n"; three questions with homes elsewhere.
- **New question:** Q-D8 (AGENT-40 left open on purpose). **Blocked:** nothing.
- **New strings:** 15 (queued in docs/product/NATIVE-REVIEW-UI.md).
- **Next:** D5, then D6, D15, D16, D7; D9 after a live model check.

### 2026-12-01 · thread S

Merged: nothing yet. Written: the Settings map (above). Blocked: nothing; page layout
waits for A1/A2's helpers (§7.3), logic does not. Next: S1 (the menu, the home page, descriptions and status marks),
then S3's removals on S's own pages. New strings: 0. Concepts: none removed yet (S1 will drop "Data and privacy"
and "Billing" as names; "Your assistant" replaces four rows).

### 2026-12-02 · thread C

- Merged: PR #505 (C0's part: operator alerts go by the dedicated sender when the operator's mailbox cannot send).
- In PR #511 (C1–C5, C7–C9; migrations 0248–0250; rules 112–114), merged when CI is green: DESK-1, DESK-11,
  DESK-M6, DESK-13, DESIGN-14, DESIGN-M6, DESK-5, DESK-32, DESK-M15, DESK-2, DESK-3, DESK-4, DESK-14, DESK-M2,
  DESK-M3, SELLER-25, DESK-6, DESK-27, DESK-28. The owner said "looks good for now" on the screens (2026-12-02).
- Its first CI run found 21 older tests that the new rules touched: the accountant policy was missing on the two new
  tables, the owner's test conversations counted as unanswered, a reader mark could wait on a turn's row lock, and
  Today's decision card missed a draft past the first rows. All of them are fixed in the PR.
- Still open: C6 (DESK-8, DESK-M21; it waits until the production models answer), DESK-33, IA-19, DESIGN-18,
  STRAT-13, and C0's phone rows (SELLER-20, DESK-M1, STRAT-30, STRAT-M12: no owner alert route works in production).
- New strings in #511: 44 keys in five languages (C1–C3 4, C5 3, C7 13, C4 10, C9 8, C8 6), all queued in
  `docs/product/NATIVE-REVIEW-UI.md`.

### 2026-12-02 · thread S

- Merged: PR #504 (S1, the Settings menu by the seller's jobs, rule 111; and S3 on S's own pages: Business profile
  no longer points at hours and currency). The owner said "looks good for now" on 2026-12-02.
- Review fixes in it: Books rows carry marks (the three setup steps from Books › Overview's card); Channels counts the
  chat page, Telegram and TikTok.
- S3's other edit forms were handed to the coordinator for D, I, J and K.
- Next: thread D's go-live page in Settings once #507 merges; S4/S5 page by page when A's helpers land; S2 search.
- New strings: 0 (two pointer strings removed in five languages).

### 2026-12-08 · thread D (D9's live check)
- **Done:** D9. With OpenAI answering again in production, three questions were asked in "Ask it as a customer" on the
  live workspace: a price (two products fit: it asked which, by name), a person (it would come to the owner: "the
  customer asked for a person", and the fixed sentence), shipping to Canada (it said it did not know; nothing made up).
  Nothing was sent or kept.
- **Fixed on the way:** "Where the answer came from" said "no product" when the reply asked which of two products;
  it now links every product the reply names (`productsNamedIn`, `tests/parity/d9-ask-products.test.ts`).

### 2026-12-04 · thread D (round 3)
- **Built:** D9 — "Ask it as a customer" on Knowledge (the real turn rolled back: the reply, the product and the taught
  facts it was written from, or that it would come to the owner and why; nothing sent or kept; on the ledger); "Topics
  that come to you" (a topic is a one-step procedure whose step is the hand-off: no migration, no prompt change);
  Knowledge's doors as rows with chevrons (the header keeps two buttons and one door: a link is never a button). D14 — "Did my change break anything?",
  under Teach, in five languages. S5's report on thread D's pages: How you sell and the promises page fit a phone, and
  `settings-length` fails on them now (`assistant-sub` switched on for length and save).
- **Not done:** D9 is built, not done: the box and the topics need the live model check (§0, 2), which waits on the
  OpenAI top-up and the owner's OK. D14's "run it on demand" (AGENT-16) is not built: a check still starts after a change.
- **Concepts:** +2 ("Ask it as a customer", "Topics that come to you"); "Before it goes live" renamed, not added.

### 2026-12-04 · thread S

- Built: S4 and S5 on Team, Business profile and Your data (rule 116), the first of four small PRs. Team: the people
  first, then "Invite someone" (its own page); roles as three lines, the matrix behind "See exactly what each role
  can do". Business profile: what you sell, where you are, languages first; name, kind and website, and the address
  with contact details, are two pages of their own; the address marked "Needed for e-mail". Your data: "Everything,
  in one file" first (a .zip), the single files folded; Copilot history in one sentence; the danger zone holds only
  "Close this workspace".
- The phone checks (A3) now fail the build for Business, Team and Your data too.
- Next: Hours, Currency, Notifications, Account, Billing; then S2 search; then the channel pages.
- New strings: 17 (`src/core/owner/i18n/settingsPages.ts`), queued in NATIVE-REVIEW-UI.md.
- Built next, held for PR 2 (after PR 520 merges): Hours as a week, day by day, and "Add a holiday" on its own
  page (one date and a count of days); Currency without "the rate you will honour" and with no "Change the currency"
  once it is fixed, and sign-up's currency question says it locks; Notifications: an undeliverable morning summary
  is unticked and says why, and the monthly e-mail's switch moved here; Account: the person's own name; Billing: one
  sentence until a price is set, and this month's use (rule 117).
- Built next, held for PR 3: Settings search (S2, rule 118). One field at the top of Settings finds every page,
  field and option by its name or another word for it ("opening times" → Hours, "logo" → Business profile), in all
  five languages plus English, and goes straight to the field. 61 new strings, queued in NATIVE-REVIEW-UI.md.
- Merged: PR 520 (05:53 UTC) and PR 522 (08:18 UTC), on the owner's "looks good"; no migration.
- Built, PR 4a (rule 119): Channels says one word per place ("Connected", "Not connected", "Waiting for Meta") and
  the reason under it; a place that cannot be connected here is named once, "Coming soon"; WeChat, WeCom and RED are
  gone; the books' tools left the board ("Where you sell"). Nomi and Meta has a third state, "Not submitted yet",
  said on Instagram and Messenger's page, on the board and on Go live. What Instagram answers is said as rule 78 has
  it; Instagram comments no longer sends a seller to Meta's app dashboard. 7 new strings and 5 changed in five
  languages, queued in NATIVE-REVIEW-UI.md. The pink board stays (the owner's own design, rule 110); DESIGN-38's
  "use the shared list" is answered by one word per state and the reason in words, not by dropping the board.
- Built, PR 4b (rule 120): WhatsApp's requirements say "Done" or "Do this" with the step beside
  it; the opening warning about closed accounts is gone; what the number must be is said before Connect; "What Meta
  charges" says the reply fees Meta started on 1 October 2026 (1,000 replies a month per number free; read on
  Meta's pricing pages, 2026-12-04) and that a payment method is needed in WhatsApp Manager. E-mail: the sending
  domain and its records are behind "Advanced"; Gmail and Outlook not set up say "Coming soon". Shopify: the
  connect form is behind "This needs your Shopify admin: step by step", five numbered steps and Shopify's two
  pages; the help panel there is a Shopify guide. 12 new strings and 6 changed in five languages, queued.
- Not done: screenshots of Shopify's own admin (needs a Shopify account; never created by us). STRAT-17's site and
  onboarding halves are other threads'.
- Next: S5's remaining pages, then the old D follow-ups.
- Built, S5 (no page changed): the phone checks (A3, `settings-length.test.ts`) now walk every settings page that is
  not a menu entry too (each Channels place, Shopify, the parts split off Team, Business profile and Hours) and fail
  the build for them, and a third check fails the build anywhere: no switch that acts at once is drawn between a Save
  form's first field and its Save. Every thread-S page passes. Left for thread D (reported, not failed): How you sell
  (`/app/settings/business/selling`, "payment" 1.1 phone screens above its Save) and the assistant's promises page
  (3.8 phone screens).

### 2026-12-02 · thread L

- Merged: [#508](https://github.com/symow07/nomi/pull/508) (L1, L2, L3, L5), after Symow's "looks good for now". No
  migration. STRAT-1, STRAT-10, STRAT-12, STRAT-M11 are done.
- Q-5 answered: the sessions run on this machine.
- Next: L4, the full critique crawl, after every thread has merged.

### 2026-12-03 · thread A

- [#514](https://github.com/symow07/nomi/pull/514) (A7, layout bugs; Symow's "looks good"): Books › New entry no longer
  overlaps (BOOKS-23, DESIGN-1), Practice's box has no bare frame (part of DESIGN-30), Today's blocks end where Books
  ends (part of DESIGN-18). Calendar, Team and the customer record do not spill: that was a full-page capture of the
  screen-high shell. The French lone chevron is gone since #511. No migration.
- [#516](https://github.com/symow07/nomi/pull/516) (A6, the verb table; Q-A4 answered "yes, as written"): Save, Add,
  Create, Apply, Search, Remove, Record, one job each, in every language (DESIGN-8). No migration.
- [#517](https://github.com/symow07/nomi/pull/517) (A5, the patterns; Symow's "looks good"): filters apply on change,
  Save in one place, one switch, empty pages without filters, the Inbox column in the sidebar's shape (DESIGN-5,
  DESIGN-22, DESIGN-23, DESIGN-27). Counts in the section sidebar wait for E12. No migration.
- A8: two pages fold their main content, reported to thread C: a customer's "Conversations" and the first follow-up
  e-mail when none exists. Every other fold holds optional material.

### 2026-12-02 · thread A

- Merged: [#506](https://github.com/symow07/nomi/pull/506) (A1, the patterns and their helpers),
  [#510](https://github.com/symow07/nomi/pull/510) (A2, the six new patterns; Symow's "looks good"),
  [#513](https://github.com/symow07/nomi/pull/513) (A3, the build checks; A4, the tap counts). No migration.
- Done: SELLER-M12, DESIGN-M1, DESIGN-M3, DESIGN-M11, IA-M9, IA-34. The checks guard IA-1, IA-13, IA-25, DESIGN-17 and
  AGENT-38 where an area is clean; the rest are listed by owner thread in `docs/architecture/BUILD-CHECKS.md`.
- Questions: Q-A1 to Q-A3 (above). Work goes on with the recommended answers.
- Next: A5 to A8 (P2).

### 2026-12-07 · thread B

- Built (draft PR from `claude/project-thread-7xb8t0`, no migration, rule 126): **B1** (the writer reads the last six
  messages and knows a first message), **B3** (a taught price must be on today's list; word-for-word threshold 0.30 →
  0.45, measured), **B4** in part (every hand-off in a turn says when the business is open, and the line goes alone,
  the owner's choice). None is `done` until a live model check passes (OpenAI unfunded).
- PR 532 merged 18:45 UTC and deployed (0256 applied, backup first). Then **B4's allowance case**: a customer held by
  the day's allowance hears the hand-off line once, under the turn's own gates (`src/pipeline/holdLine.ts`). **B5**: Practice's "Try this" adds the questions
  a customer of this kind of business asks first (cosmetics: a shade, sensitive skin; clothing: a size, a return if it
  does not fit; services and agencies: an appointment, how long it takes), naming the seller's own product. B2 built with the provider's embeddings (Q-B2 answered 2026-12-08, rule 143); waits on a live model check.
- **B12** built on the same branch after PR 532 (migration 0256, rule 127): "where is my order?" is its own kind of
  reply (`order_status`, waits until the owner lets it go; no level moves it), answered from the recorded stage in the
  customer's language; no order on record or a stage older than the business's days (7, its own page from Promises) hands over.
  The three golden scenarios pass. The owner said looks good (2026-12-07).
- New questions: Q-B1. New strings: 29 (sandbox labels and the held-draft lines; hand-off sentences are fixed text in
  six languages and need a native read).

### 2026-12-07 · thread G

- Built in PR #537 (rule 132, migration 0259): **G1** (an "Add product" button first; one product typed in one form with its photo; the four imports as visible cards), **G2** (the row's status links to the field that fixes it; no "/item" or minimum for a shop; the product page is one form with one Save; the photo box uploads), and **G3** (order lines with options and prices, "#1001" numbers per workspace, the payment mark, an editable address, the order page shows its summary without folds, and the stage is recorded with buttons).
- Way back for 0259: `businesses.order_numbering = 'year'`; issued references are never rewritten.
- Next: G4 and G5 (Customers), then G6–G8.
- Later the same day: PR #537's first CI run found two faults, both fixed: the erasure did not count an order's kept lines (0259 now wraps `erase_customer_rows`; 0259 was applied nowhere yet), and the security walk did not reach the one-product form and the line remove (listed with their reasons).
- Built in the second PR (rule 134, migration 0261): **G4** (Customers: filters, sort, saved lists, CSV file, Add customer, Edit details, the business's own fields, the profile in two columns, compact phone rows), **G5** (the import reads e-mail, Instagram, country, labels and any column as a field; a phone is no longer required), **G6** (the WhatsApp catalogue as a list with a box per product, the counts, brand / availability / condition filled once for the ticked products, each product's details on its own page, the update button disabled until something is ready), **G7** (one list date, "14:02 / Yesterday / Sep 28", and one pager for Inbox, Customers and Orders), **G8** (a calendar cell says what the date is; closed conversations and samples dealt with stay off the calendar; "Add a date" is its own button; a follow-up says who does it).
- Way back for 0261: the three tables are new and nothing else reads them; hiding the pages takes the routes away and nothing else changes.
- New strings: 75, queued for native review.
### 2026-12-07 · thread F

- Built (PR from `claude/project-thread-ve45aw`, no migration, rule 128): **F1** the phone conversation is full screen
  (no tab bar; the band on the screen's edge), **F2** one phone header (every chooser drawn alike; the chooser is the
  title where the h1 says the page's or the area's name; the Settings chooser start-aligned, grouped, with the Settings
  search), **F3** Today's money pairs isolated in Arabic, **F4** the A3 "english" check ON in every area and a new walk
  over real rows in zh/ar/es/fr (0 failures: rule 122 had translated the areas; only data and two runs kept on purpose),
  the machine translations queued for native readers, **F5** measured: no lone chevron at 320/360 px in fr/es/ar, **F6**
  measured: every status dot has a word (tap targets and 200 % zoom were PR 526's).
- Reviewed F1 (thread C did not build it): built here, as above. The phone head of a conversation (about 230 px; Done and Snooze over the name, the assignee on its own row) was then
  handed back to F: fixed as **F7** (follow-up PR, two rows, 269 px to 135 px at 360/390 px in five languages).
- Not done: STRAT-32 waits on native readers (the owner's to find). The conversation's small green dot on the seal
  repeats the band's "In Lily's hands"; it has a title, no visible word of its own.
- Visual work: waits on the owner's "looks good" before merge.

### 2026-12-07 · thread K

- Built (draft PR from `claude/project-thread-276lg6`, no migration, rule 133): **K1** one Reports page
  (`/app/results`): Today so far, This week, This month and earlier months; four sections (At a glance, the
  assistant's work, Your desk, Sales). Sales results, the assistant's "This month", "How it is going" and the Monthly
  report are gone; their addresses redirect. "How it is going" left Going live. **K2** answered alone as "X of Y",
  hand-offs and held replies by reason, unanswered questions each with Teach, replies per channel and per language.
  **K3** the approved line chart (customers who wrote; the backlog; by hour) and "Before:" on every counted figure, the
  span before cut at the same point. **K4** in part: first reply by who answered, by channel and by hour; time to done;
  the backlog over time. **K5** Activity: what was sent alone, held (with the rule) and handed over (with the reason),
  who did it, and a door to the conversation or the setting.
- Waiting on the owner's "looks good" (visual). Screenshots: `/mnt/project-files/jury-fixes/k-reports/`.
- Not yet: satisfaction asked after a conversation closes (K4, PR 2; needs a migration number and a survey sentence
  the owner signs per language; on the send path). Time to done "by person" is not recorded (who marked a conversation
  done is not stored): a later item.
- Requests: thread E owns `sections.ts`: the Reports sidebar is now Reports, Assistant, Your desk, Sales (anchors) and
  Ad spend. Thread L owns the demo seed: it has no auto_sent or hand-off events, so "answered alone" shows 0 there.
- New strings: about 76 per language (`src/core/owner/i18n/reports.ts`) plus 9 `aaActivity.*`; native read listed in
  `docs/product/NATIVE-REVIEW-UI.md`.
- PR 1 merged under the owner's overnight rule after his "looks good". **K PR 2** (migration 0260, rule 133's last
  bullet): satisfaction asked after a conversation is marked done, built in five languages and switched OFF: the owner's
  switch is off by default and no sentence is signed (`SURVEY_CLOSED_SIGNED` is empty), so nobody is asked until the
  owner signs the words. Reports › Your desk shows answered "X of Y" and the average answer. Also fixed on the way:
  `tools/pre-pilot.mjs` scenario 10 had failed since #532 (the new `order_status` kind waits for the owner; the
  rehearsal's owner now lets it go): 14 of 14.

## Findings


### L · Demo and seed (4)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| STRAT-1 | L5 | P1 | done (#508) | Nothing has been validated with a stranger, and the only live workspace is answering newsletters |  | 7-strategy:50 |
| STRAT-10 | L1 | P1 | done (#508) | What the world sees is still a Chinese export factory, measured |  | 7-strategy:195 |
| STRAT-12 | L3 | P1 | done (#508) | Every validation plan in the repo targets the persona the founder has abandoned |  | 7-strategy:227 |
| STRAT-M11 | L5 | P1 | done (#508) | A record of any customer conversation: interviews, a pilot log, a churn reason, a quote from a seller. |  | 7-strategy:677 |

### A · Patterns and build checks (24)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-M12 | A1 | P1 | done (#506) | A "Saved" confirmation pattern that is the same on every page. | one notice after an act (`flashBanner`, pattern 6); pages move to it in their threads | 1-seller:613 |
| IA-1 | A3 | P1 | open | Live error messages and the setup guide send the owner to places that no longer exist | D2 fixes the guide; A3 check guards it (#513) in the areas where it is clean; failures listed by owner in `docs/architecture/BUILD-CHECKS.md` | 2-ia:63 |
| IA-13 | A3 | P1 | open | Seventeen sidebar labels do not match the title of the page they open | A3 titles check guards it (#513); the 60 mismatches go to D, G, I, K (`docs/architecture/BUILD-CHECKS.md`) | 2-ia:234 |
| IA-25 | A3 | P1 | open | Internal links still use retired addresses, and some of them change area on the way | A3 check guards it (#513) in the areas where it is clean; failures listed by owner in `docs/architecture/BUILD-CHECKS.md` | 2-ia:411 |
| IA-34 | A4 | P1 | done (#513) | Tap counts for the ten most common jobs (from Today, the landing page) | `tests/integration/task-taps.test.ts`; Stop held within two taps on every owner page | 2-ia:513 |
| IA-M9 | A3 | P1 | done (#513) | A test that labels equal titles outside Settings, and a test that copy names only places that exist. | the titles and places checks, `tests/parity/build-checks.test.ts` | 2-ia:728 |
| BOOKS-23 | A7 | P2 | done (#514) | The new-entry form is broken at desktop width | the line grid reads its column's width (container query); `layout-bugs.test.ts` at 390–1920 | 4-books:499 |
| DESIGN-1 | A7 | P2 | done (#514) | The New entry form overlaps its own fields at 1440 and 1920 wide | as BOOKS-23 | 5-design:40 |
| DESIGN-5 | A5 | P2 | done (#517) | The section sidebar is drawn four different ways | the Inbox list's column takes the sidebar's headings and icons; counts and "With your team" in the sidebar are E12 | 5-design:132 |
| DESIGN-7 | A5 | P2 | open | The hierarchy is flattened on purpose: colour removed, every state reduced to a dot | colour and hierarchy: question Q-1 | 5-design:182 |
| DESIGN-8 | A6 | P2 | done (#516) | Fourteen ways to say Save, eleven to say Add, six to say Filter | seven shared verbs `verb.*` + `common.save`; `verb-table.test.ts`; UI-PATTERNS §13 | 5-design:205 |
| DESIGN-17 | A3 | P1 | open | Page titles do not match the menu item that opened them | A3 titles check guards it (#513); the 60 mismatches go to D, G, I, K (`docs/architecture/BUILD-CHECKS.md`) | 5-design:364 |
| DESIGN-22 | A5 | P2 | done (#517) | On/off settings are drawn four different ways | the switch acts at once, a tick box waits for Save; Feedback is the switch; "Wait for my OK" stays (earned, rule 63) | 5-design:439 |
| DESIGN-23 | A5 | P2 | done (#517) | Every empty state is the same small grey card with no button, and some copy points nowhere | Invoices' empty page alone; Labels copy; TikTok, 404, Labels were already state blocks | 5-design:452 |
| DESIGN-27 | A5 | P2 | done (#517) | Filters wait for a submit button | `data-apply`, `applyOnChange`; button kept without a script | 5-design:528 |
| DESIGN-30 | A7 | P2 | built (padding #514; jargon and progress system round 2, waiting on the owner's look) | Practice: boxes with no padding, internal jargon, and the fourth progress system in the app | D12; the box with no padding fixed in #514 (A7); the jargon and the progress system stay D12's | 5-design:574 |
| DESIGN-46 |  | — | won't fix: §2, the UI base does not change in this run (question Q-1) | The brand lives on the site and the seal; the product inside is a different, colourless app |  | 5-design:807 |
| DESIGN-47 | A1 | P1 | open | The stylesheet is 590 KB with about 30 breakpoints: the inconsistency is structural | A1 (#506) gives one set of helpers; the sheet shrinks as pages move to them (A5) | 5-design:828 |
| DESIGN-50 | A8 | P2 | open | Folds are the default container; long pages are stacks of closed boxes |  | 5-design:882 |
| DESIGN-M1 | A1 | P1 | done (#506) | A component system. There is no shared button, list row, metric, empty state, switch, notice or sidebar | patterns 1–12 with helpers (`docs/architecture/UI-PATTERNS.md`); A5 moves the remaining pages | 5-design:900 |
| DESIGN-M2 |  | — | won't fix: rule 104 keeps one Save at the foot, not sticky; §3.6 splits long forms instead | A sticky or contextual save bar on any form page (finding 6). |  | 5-design:902 |
| DESIGN-M3 | A2 | P1 | done (#510) | Charts. No trend line, sparkline or comparison anywhere in Reports or Books (finding 26). | `lineChart`, pattern 13; Reports (K) and Books (I) draw it | 5-design:903 |
| DESIGN-M11 | A2 | P1 | done (#510) | One status vocabulary. There is no chip component for order, conversation or catalogue status (findings 14 and | `rowStatus` over `statusPill`, pattern 18 | 5-design:913 |
| AGENT-38 | A3 | P1 | open | Label and title disagree on every assistant page | A3 titles check guards it (#513); the 60 mismatches go to D, G, I, K (`docs/architecture/BUILD-CHECKS.md`) | 6-assistant:502 |

### S · Settings (32)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-4 | S4 | P1 | partly built (rule 120: said up front; coexistence parked) | WhatsApp wants a number that is NOT on my WhatsApp | coexistence parked (§4) | 1-seller:103 |
| SELLER-5 | S4 | P1 | partly built (rule 120: steps in a fold; screenshots open) | Shopify asks for developer credentials | one-click install parked (§4) | 1-seller:116 |
| SELLER-6 | S1 | P1 | done (#504) | The Settings list is 23 bare rows, shown twice on desktop, with no hint of what matters |  | 1-seller:129 |
| SELLER-7 | S5 | P1 | built for thread S's pages (the phone checks fail the build); How you sell and the promises page cleared by thread D (2026-12-04, the check fails on them now) | Two ways of saving, mixed on the same pages |  | 1-seller:143 |
| SELLER-12 | S3 | P1 | in part (#504: S's pages; D, I, J, K hold the rest) | The same fact lives in two or three places |  | 1-seller:212 |
| SELLER-13 | S4 | P1 | built (PR 2 of S4/S5, waiting on the owner's look) | Currency: "can no longer change", and a link that says "Change the currency" |  | 1-seller:231 |
| SELLER-18 | S4 | P1 | built (PR 4a, rule 119; waiting on the owner's look) | Channels: three statuses I can't tell apart, and 7 of 15 tiles that go nowhere |  | 1-seller:294 |
| SELLER-19 | S4 | P1 | built (rule 120) | E-mail asks for DNS work and threatens me |  | 1-seller:308 |
| SELLER-27 | S4 | P1 | built (PR 1 of S4/S5, waiting on the owner's look) | Business profile: three detour boxes, and contact details it says it won't use |  | 1-seller:401 |
| SELLER-29 | S4 | P1 | built (PR 2 of S4/S5, waiting on the owner's look) | Hours and closures leads with the rare case |  | 1-seller:425 |
| SELLER-30 | S4 | P1 | built (PR 1 of S4/S5, waiting on the owner's look) | Data and privacy: Copilot history in two places, with riddles |  | 1-seller:438 |
| SELLER-31 | S4 | P1 | built (PR 2 of S4/S5, waiting on the owner's look) | Billing tells me nothing, not even a price | data from J3 | 1-seller:449 |
| SELLER-33 | S1 | P1 | done (#504) | Look-alike menu names |  | 1-seller:466 |
| SELLER-37 | S4 | P1 | built (rule 120) | WhatsApp page statuses that mean nothing |  | 1-seller:498 |
| SELLER-38 |  | — | parked: Telegram through the seller's own bot (§4); S4 says so on the page | Telegram goes through Nomi's account, not mine |  | 1-seller:506 |
| SELLER-M3 | S1 | P1 | built (#504 lines and marks; search built in PR 3, rule 118) | Descriptions, status marks and search on the Settings list. | search is S2 | 1-seller:603 |
| SELLER-M4 |  | — | parked: WhatsApp coexistence (§4) | Using my existing WhatsApp Business app number. |  | 1-seller:604 |
| SELLER-M5 |  | — | parked: one-click Shopify, Gmail/Outlook (§4) | One-click Shopify install; Gmail / Outlook connect where it isn't offered. |  | 1-seller:605 |
| SELLER-M8 | S4 | P1 | built (PR 2 of S4/S5, waiting on the owner's look) | Working hours set per day of the week. |  | 1-seller:609 |
| SELLER-M9 | S4 | P1 | in part (PR 2: usage and the no-charge sentence; PR J3, rule 136: the trial's end as a date and the plan's price from Stripe once set; the price itself waits on the owner) | A visible price, plan and trial end date inside the app. | J3 | 1-seller:610 |
| IA-9 | S3 | P1 | in part (#504: S's pages; D, I, J, K hold the rest) | Rule 104 promises "a setting has ONE home"; three settings have two homes inside Settings itself |  | 2-ia:177 |
| IA-12 | S1 | P1 | done (#504) | The Settings sidebar is overloaded, and its labels collide |  | 2-ia:218 |
| IA-36 | S1 | P1 | done (#504) | Settings' area name never appears on screen; the chooser hides the business name only sometimes |  | 2-ia:547 |
| DESIGN-6 | S5 | P1 | built for thread S's pages (the phone checks fail the build); How you sell and the promises page cleared by thread D (2026-12-04, the check fails on them now) | Save is far from what it saves, and three commit models share one page |  | 5-design:156 |
| DESIGN-32 | S4 | P1 | built (PR 1 of S4/S5, waiting on the owner's look) | Business profile: three notices before any field, a different label layout, and help that points to itself |  | 5-design:606 |
| DESIGN-35 | S4 | P1 | built (PR 1 of S4/S5, waiting on the owner's look) | Team: the add form comes before the people, and the roles matrix floods the phone |  | 5-design:646 |
| DESIGN-36 | S4 | P1 | built (PR 2 of S4/S5, waiting on the owner's look) | Notifications: every delivery route unavailable, yet "Send the morning summary" is ticked |  | 5-design:659 |
| DESIGN-38 | S4 | P1 | built (PR 4a, rule 119: one word per state and its reason; the board stays, rule 110) | Channels is a one-off visual design, and its two "off" states are unexplained |  | 5-design:684 |
| AGENT-13 | S3 | P1 | in part (#504: S's pages; D, I, J, K hold the rest) | The same setting lives in two or three places, with different descriptions |  | 6-assistant:234 |
| STRAT-5 | S4 | P1 | built (PR 4a, rule 119: "Not submitted yet") | The app tells every owner that "Meta is still reviewing this connection", when nothing has been submitted |  | 7-strategy:118 |
| STRAT-17 | S4 | P1 | built on WhatsApp's page (rule 120); site/onboarding open | WhatsApp now charges for every reply; the repo, the site and onboarding do not know it |  | 7-strategy:322 |
| STRAT-20 | S4, B10 | P1 | B10 done: the page and rule 78 say the same thing (S4's #523 page; rule 78 now says a photo or voice clip on Instagram/Messenger reaches the owner; `b10-posts-page-agrees` pins page, parser and rule). Open: App Review; measuring a real brand's share of text DMs | Instagram, the core channel for clothing and beauty brands, cannot be used by any stranger, and much of what arrives there goes to the owner anyway | App Review is outside code | 7-strategy:363 |

### D · Onboarding, going live, teaching, Practice (63)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-1 | D2 | P1 | built (#507) | The Getting started guide sends me to menus that do not exist |  | 1-seller:50 |
| SELLER-2 | D1 | P1 | built (#507) | Five readiness checklists that count different things and disagree |  | 1-seller:67 |
| SELLER-3 | D3 | P1 | built (#507) | Going live is blocked by people who are not me, with no date |  | 1-seller:87 |
| SELLER-8 | D6 | P1 | built (D6; merged #512) | Reply permissions, the most important page, contradicts itself five times |  | 1-seller:156 |
| SELLER-9 | D7 | P1 | built (D7a: factory certifications only for factories; merged #512) | Industrial certifications are forced on every seller and block going live |  | 1-seller:174 |
| SELLER-10 | D2 | P1 | built (#507) | The "Open" button for certifications goes to a page with no certifications on it |  | 1-seller:191 |
| SELLER-11 | D8 | P1 | built (#507) | The first two questions every shop and brand meets are wholesale questions |  | 1-seller:202 |
| SELLER-22 | D3 | P1 | built (#507) | "Going live" opens with Stop, and the real start switch is hidden four levels down |  | 1-seller:345 |
| SELLER-23 | D12 | P2 | built (round 2; merged #521) | Practice is a test console, not a rehearsal |  | 1-seller:357 |
| SELLER-24 | D14 | P3 | built (D14: renamed "Did my change break anything?", under Teach, five languages; this PR; it still starts only after a change) | "Before it goes live" explains the machinery |  | 1-seller:371 |
| SELLER-28 | D15 | P1 | built (D15; merged #512) | Name and identity: two full forms and a confirm separate from save |  | 1-seller:414 |
| SELLER-32 | D16 | P1 | built (D16; merged #512) | "Promises and words" does not hold the promises |  | 1-seller:458 |
| SELLER-35 | D13 | P2 | built (round 2; merged #521) | Price limits: three numbers per product for a fixed-price shop |  | 1-seller:481 |
| SELLER-39 | D17 | P2 | built (round 2; merged #521) | Going live lists my whole catalogue as one grey paragraph |  | 1-seller:514 |
| SELLER-M1 | D3 | P1 | built (#507) | One "Start answering customers" button on one page, with one honest list of what is left. |  | 1-seller:601 |
| SELLER-M2 | D1 | P1 | built (#507) | A time estimate per setup step and for the whole setup. |  | 1-seller:602 |
| SELLER-M7 | D7 | P1 | built (D7c: claims ticked per product, migration 0252; merged #512) | Claims and certifications per product (and a cosmetics-first list: vegan, cruelty-free, halal… as the default for |  | 1-seller:607 |
| IA-3 | D1 | P1 | built (#507) | "Am I ready to go live?" is answered by five checklists with five different counts |  | 2-ia:93 |
| IA-7 | D13 | P2 | built (round 2; merged #521) | What the assistant may say about price lives in five places across three areas | the Prices page (E2) | 2-ia:148 |
| IA-23 | D18 | P2 | built (round 2; merged #521) | Follow-ups have four homes |  | 2-ia:386 |
| IA-M3 | D1 | P1 | built (#507) | A single readiness checklist with one count. |  | 2-ia:722 |
| DESK-29 | D5 | P1 | built (#512) | The draft card's warnings are cryptic, and Send stays the strongest button |  | 3-desk:413 |
| DESIGN-4 | D2 | P1 | built (#507) | Getting started sends the owner to menus that do not exist |  | 5-design:108 |
| DESIGN-13 | D13 | P2 | built (round 2; merged #521) | Price limits: percent symbols in headers, a fold for the main setting, and an unreadable phone layout |  | 5-design:308 |
| DESIGN-29 | D9 | P1 | done (#530; live check passed 2026-12-08) | Knowledge mixes three action styles in one header and hides links as body text |  | 5-design:561 |
| DESIGN-31 | D1 | P1 | built (#507) | Getting started: two checklists on one page and four ways to say "done" |  | 5-design:595 |
| DESIGN-33 | D8 | P1 | built (#507) | How you sell repeats other settings pages and speaks export trade |  | 5-design:620 |
| DESIGN-34 | D15 | P1 | built (D15; merged #512) | Name and identity: buttons on opposite sides, and an eight-field form always open |  | 5-design:635 |
| AGENT-5 | D12 | P2 | built (round 2; merged #521) | "Trust check · 41 of 41 pass" is the same canned test suite in every workspace, and the page says it proves things about the owner's setup |  | 6-assistant:94 |
| AGENT-6 | D5 | P1 | built (#512) | A draft with an unconfirmed claim is one tap from the customer, and the card gives no way to fix it |  | 6-assistant:109 |
| AGENT-7 | D1 | P1 | built (#507) | Seven "are you ready" surfaces, each with its own count, and they contradict each other |  | 6-assistant:126 |
| AGENT-8 | D1 | P1 | built (#507) | Count of concepts before the first reply goes out alone: 37 | every thread reports concepts removed or added (§3) | 6-assistant:145 |
| AGENT-9 | D3 | P1 | built (#507) | The actual "go live" switch is hidden in Settings › WhatsApp › Who your assistant may message; the Going live page says it has none |  | 6-assistant:172 |
| AGENT-10 | D6 | P1 | built (D6; merged #512) | Earning "send alone" takes weeks of real traffic, per rung, and the demo shows no progress at all |  | 6-assistant:185 |
| AGENT-12 | D11 | P2 | built (round 2; merged #521) | Knowledge intake is one web page at a time, by hand, and never refreshes |  | 6-assistant:215 |
| AGENT-14 | D8 | P1 | built (#507) | The assistant's training surfaces are still an export factory's |  | 6-assistant:247 |
| AGENT-15 | D12 | P2 | built (round 2: tries left today said, five buttons; the cap of 50 stays); merged #521 | Practice is manual roleplay, 8 items you must trigger yourself, capped at 50 a day, paid from the allowance |  | 6-assistant:262 |
| AGENT-16 | D14 | P3 | built (D14: renamed "Did my change break anything?", under Teach, five languages; this PR; it still starts only after a change) | "Before it goes live" cannot be run, only waited for, and it is English-only |  | 6-assistant:279 |
| AGENT-20 | D4 | P1 | built (#507) | The Overview is not an overview |  | 6-assistant:330 |
| AGENT-21 | D6 | P1 | built (D6; merged #512) | Reply permissions explains itself in riddles |  | 6-assistant:340 |
| AGENT-22 |  | P2 | open | No per-channel rollout and no audience targeting; Stop is all or nothing | per-channel rollout and per-channel stop: question Q-2 | 6-assistant:352 |
| AGENT-24 | D15 | P1 | built (D15; merged #512) | The owner never sees the sentence that tells customers they are talking to an assistant |  | 6-assistant:372 |
| AGENT-25 | D5 | P1 | built (#512) | The draft card's explanation is written for the engineer |  | 6-assistant:382 |
| AGENT-26 | D10 | P2 | built (D10: "Also save this as the answer" on the draft card; merged #512) | Correcting a draft does not teach anything at the moment of correction |  | 6-assistant:393 |
| AGENT-27 | D13 | P2 | built (round 2; merged #521) | Price limits: two floors and two percentages for one idea |  | 6-assistant:404 |
| AGENT-29 | D9 | P1 | done (#530; live check passed 2026-12-08) | No preview of "what will it answer, from where" before a customer asks |  | 6-assistant:425 |
| AGENT-31 | D3 | P1 | built (#507) | Going live covers WhatsApp only and depends on "Nomi's team" |  | 6-assistant:445 |
| AGENT-34 |  | P3 | open | The teach form gives no help on what to write or which Type to pick |  | 6-assistant:471 |
| AGENT-35 | D18 | P2 | built in part (round 2: one place; the text, its languages and its channels unchanged); merged #521 | Follow-ups: one fixed text, one language, only after a quote, and never alone |  | 6-assistant:479 |
| AGENT-36 | D15 | P1 | built (D15; merged #512) | Voice and tone settings exist, but in English only, and the full form is printed twice |  | 6-assistant:487 |
| AGENT-37 | D2 | P1 | built (#507) | Stale page names in the guide |  | 6-assistant:494 |
| AGENT-39 | D8 | P1 | built (#507) | "How you sell" is nine pages of questions with a review step each, plus a long form underneath |  | 6-assistant:509 |
| AGENT-40 | D8 | P1 | done: the owner set Westlake to Wholesale, 2026-12-02 (Q-D8) | The default for a business with no kind is "ask how many first" |  | 6-assistant:517 |
| AGENT-M1 | D11 | P2 | built in part (round 2: whole site with read again by hand, PDF, Word, spreadsheets; no schedule, no Notion or Google Docs); merged #521 | Website crawl with scheduled re-sync; file upload (PDF, Doc, CSV) as knowledge; help-centre / Notion / Google Docs |  | 6-assistant:526 |
| AGENT-M5 | D9 | P1 | done (#530; live check passed 2026-12-08) | A preview box: "ask as a customer, see the answer and its source". |  | 6-assistant:532 |
| AGENT-M6 | D12 | P2 | built in part (round 2: five saved cases on demand; no runs against past real conversations); merged #521 | Batch tests and saved simulations run on demand; tests against past real conversations. |  | 6-assistant:533 |
| AGENT-M7 |  | P2 | open | Per-channel rollout, audience targeting (new vs returning customers, hours), per-channel stop. | per-channel rollout: question Q-2 | 6-assistant:534 |
| AGENT-M8 | D9 | P1 | done (#530; live check passed 2026-12-08) | Owner-defined hand-off topics ("always hand to me for wholesale / complaints / custom orders"). |  | 6-assistant:535 |
| AGENT-M11 |  | P2 | open | Suggestions that detect contradictory and duplicate facts. |  | 6-assistant:540 |
| AGENT-M14 | D10 | P2 | built (D10: "Also save this as the answer" on the draft card; merged #512) | Teach-from-the-draft on the card. |  | 6-assistant:543 |
| STRAT-11 | D12 | P2 | built (round 2: cases from the seller's own product, merged #521; B5: cases by kind of business, rule 126) | Practice, the gate to sending alone, runs a bag factory's checks for every business | B5 | 7-strategy:212 |
| STRAT-34 | D18 | P2 | built in part (round 2: one place; channels unchanged); merged #521 | Follow-ups, the "claimed differentiator", cannot fire on the channels the new persona lives on |  | 7-strategy:522 |
| STRAT-M9 | D7 | P1 | built (D7b: starter packs on Knowledge; merged #512; Practice cases are thread B's) | Vertical starter packs (beauty: shades, ingredients, claims; clothing: size guide, exchanges) and Practice cases |  | 7-strategy:674 |

### C · Inbox, conversation, Today, alerts (66)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-20 | C0 | P1 | open | Nothing reaches my phone in the state the page shows |  | 1-seller:321 |
| SELLER-25 | C8 | P1 | done (#511) | Today puts setup last, below an empty Books block |  | 1-seller:381 |
| IA-19 | C9 | P1 | open | One area, four different Inbox navigations |  | 2-ia:340 |
| DESK-1 | C1 | P1 | done (#511) | Customers nobody answered are hidden, then filed as "Gone quiet" |  | 3-desk:24 |
| DESK-2 | C4 | P1 | done (#511) | A reply waiting for approval alerts nobody, while WhatsApp's 24-hour window runs |  | 3-desk:46 |
| DESK-3 | C9 | P1 | done (#511) | Three teammates in one inbox will answer the same customer twice |  | 3-desk:64 |
| DESK-4 | C9 | P1 | done (#511) | There is no "assigned to me" view; it is coded and then thrown away |  | 3-desk:82 |
| DESK-5 | C5 | P1 | done (#511) | You cannot reply to a customer the assistant holds without taking the conversation away from it |  | 3-desk:96 |
| DESK-6 | C8 | P1 | done (#511) | Approving from Today throws you into the conversation page, one card at a time |  | 3-desk:112 |
| DESK-8 | C6 | P1 | open | The hand-off summary exists in the code and is shown nowhere |  | 3-desk:147 |
| DESK-10 | C10 | P2 | open | Search cannot find a word anyone wrote |  | 3-desk:177 |
| DESK-11 | C2 | P1 | done (#511) | The list puts the newest first inside each group, so the longest wait sinks |  | 3-desk:188 |
| DESK-12 | C11 | P2 | open | One row per person: a second open conversation from the same customer has no row |  | 3-desk:201 |
| DESK-13 | C3 | P1 | done (#511) | No channel on a row and no channel filter |  | 3-desk:212 |
| DESK-14 | C9 | P1 | done (#511) | Assignment is buried in the reply box's "..." menu, and only sometimes |  | 3-desk:224 |
| DESK-15 | C13 | P2 | open | No bulk actions anywhere |  | 3-desk:237 |
| DESK-16 | C15 | P2 | open | Saved replies are text snippets, not macros |  | 3-desk:246 |
| DESK-17 | C20 | P3 | open | Keyboard: Ctrl+Enter and Escape, nothing else |  | 3-desk:262 |
| DESK-18 | C12 | P2 | open | The customer's facts are a different page, not beside the conversation |  | 3-desk:272 |
| DESK-19 |  | — | parked: Shopify order actions (§4) | Shopify is read-only: no refund, cancel, edit or "create order" from the conversation |  | 3-desk:286 |
| DESK-20 | C19 | P2 | open | No WhatsApp template library and no broadcasts; past 24 hours the page tells you to leave Nomi | templates and broadcasts parked (§4); C19 makes the words true | 3-desk:299 |
| DESK-21 | C20 | P3 | open | Recording "Shipped" with a tracking number tells the customer nothing |  | 3-desk:314 |
| DESK-22 | C18 | P2 | open | Labels sit on customers only; conversations have no tags or reasons |  | 3-desk:324 |
| DESK-23 | C17 | P2 | open | Notes have no @mentions, and the owner signs as the company |  | 3-desk:336 |
| DESK-25 |  | — | parked: assignment rules by channel, language and load (§4) | Routing is "hand-offs in turn", off by default, with no hours or capacity |  | 3-desk:363 |
| DESK-27 | C8 | P1 | done (#511) | Today is not a home for a busy desk |  | 3-desk:391 |
| DESK-28 | C8 | P1 | done (#511) | "New message" on Today does not start a message |  | 3-desk:403 |
| DESK-30 | C14 | P2 | open | Translation exists only for the assistant's draft |  | 3-desk:427 |
| DESK-31 | F1 | P1 | done (F PR, rule 128: tab bar off, band on the screen edge) | Phone conversation: the reply tools scroll away from the reply box, and Copilot replaces the conversation |  | 3-desk:440 |
| DESK-32 | C7 | P1 | done (#511) | No spam, block or "not a customer" |  | 3-desk:455 |
| DESK-33 | C8 | P1 | open | The Inbox's filters and Today's funnel are export-trade stages, not desk statuses |  | 3-desk:468 |
| DESK-34 | C20 | P3 | open | "Done" and "Snooze" are thin, and the snoozed and done views appear only when they have rows |  | 3-desk:478 |
| DESK-35 | C16 | P2 | open | The list does not refresh; a line asks you to reload, every 20 seconds at best |  | 3-desk:489 |
| DESK-40 | C21 | P3 | open | Instagram comments: price questions only, owner only, fixed public reply, and setup in Meta's developer dashboard |  | 3-desk:542 |
| DESK-41 | C19 | P2 | open | "Make the link" does not say what link |  | 3-desk:557 |
| DESK-42 | C19 | P2 | open | "Hand to me" means two things |  | 3-desk:564 |
| DESK-M1 | C0 | P1 | open | Push notifications to a native mobile app for new messages, assignments and waiting replies. There is no native app; | a native app is not in this run (question Q-3) | 3-desk:589 |
| DESK-M2 | C9 | P1 | done (#511) | "Assigned to me", "Unassigned" and "Mentions" views; assignee filter; assignment rules (by channel, language, load); | assignment rules parked (§4) | 3-desk:591 |
| DESK-M3 | C9 | P1 | done (#511) | Collision detection (viewing / typing), and send-time warnings when someone else holds the conversation. |  | 3-desk:593 |
| DESK-M4 | C13 | P2 | open | Bulk actions (close, snooze, assign, label, spam) on any list. |  | 3-desk:594 |
| DESK-M5 | C10 | P2 | open | Full-text search over messages and notes. |  | 3-desk:595 |
| DESK-M6 | C2 | P1 | done (#511) | SLA policies, first-response and resolution timers, "waiting longest" sort, breach alerts. | SLA policies beyond "oldest first" and the wait time: question Q-4 | 3-desk:596 |
| DESK-M7 | C15 | P2 | open | Macros with variables and actions; a typing shortcut for saved replies; any saved-reply language beyond five. |  | 3-desk:597 |
| DESK-M8 | C18 | P2 | open | Conversation tags or contact reasons, and reporting by tag. |  | 3-desk:598 |
| DESK-M10 | C20 | P3 | open | Keyboard shortcuts beyond send and Escape; command palette. | beyond the minimum set parked (§4) | 3-desk:600 |
| DESK-M11 |  | — | parked: WhatsApp templates and broadcasts (§4) | WhatsApp template library (create, submit, choose, fill variables) and opted-in broadcasts or campaigns. |  | 3-desk:601 |
| DESK-M12 |  | — | parked: Shopify order actions (§4) | Shopify actions in the conversation (list orders, refund, cancel, edit, draft order). |  | 3-desk:602 |
| DESK-M13 | C20 | P3 | open | Proactive order and shipping notifications to customers. | inside the window only while templates are parked | 3-desk:603 |
| DESK-M14 | C14 | P2 | open | Inline translation of inbound messages and of the agent's own reply. |  | 3-desk:604 |
| DESK-M15 | C7 | P1 | done (#511) | Spam and block controls. |  | 3-desk:605 |
| DESK-M18 | C20 | P3 | open | Out-of-hours auto-reply and structured business hours. | hours from S4 | 3-desk:609 |
| DESK-M19 | C17 | P2 | open | @mentions in notes. |  | 3-desk:610 |
| DESK-M21 | C6 | P1 | open | A hand-off summary on screen (built as JSON, never drawn). |  | 3-desk:612 |
| DESK-M22 | C20 | P3 | open | Custom snooze date and time; "snooze until the customer replies". |  | 3-desk:613 |
| DESIGN-2 | F1 | P1 | done (F PR, rule 128: the thread gains the bar's 69 px) | On the phone, the conversation gets a 341px window and cuts off the customer's message |  | 5-design:61 |
| DESIGN-14 | C3 | P1 | done (#511) | The Inbox list has no channel on its rows, one stray pill, and 50 rows at 3,215px |  | 5-design:329 |
| DESIGN-18 | C8 | P1 | open | Today: misaligned columns, cryptic markers, and a Send next to "Sending is not switched on" | the misaligned columns fixed in #514 (A7; `today-alignment.test.ts`); the rest is C8's | 5-design:382 |
| DESIGN-49 | C15 | P2 | open | The saved-reply form offers five fixed languages, not the business's own |  | 5-design:868 |
| DESIGN-M6 | C3 | P1 | done (#511) | Channel icons on conversation rows (finding 14). |  | 5-design:906 |
| DESIGN-M7 | C13 | P2 | open (catalogue part built in G6) | Bulk selection. No checkbox on Inbox, Products, Customers or the WhatsApp catalogue rows (the screens in findings 14, 9, 15 and 12). |  | 5-design:907 |
| DESIGN-M9 | F1 | P1 | done (F PR, rule 128) | A phone conversation layout. The phone uses the desktop page squeezed, not a full-screen thread (finding 2). |  | 5-design:911 |
| AGENT-28 | C21 | P3 | open | Instagram comments tells a shop owner to open Meta's developer dashboard, and never replies on its own |  | 6-assistant:414 |
| AGENT-M13 |  | — | won't fix: outreach is off by the owner's decision; broadcasts parked (§4) | Comment-to-DM by keyword; story-reply flows beyond caption matching; broadcasts (outreach off by decision). |  | 6-assistant:542 |
| STRAT-13 | C8 | P1 | open | The first screen shows the product breaking its own promise, with Send as the main button | D4 | 7-strategy:239 |
| STRAT-30 | C0 | P1 | open | The phone story is a web page, while every competitor ships a native app | a native app: question Q-3 | 7-strategy:480 |
| STRAT-M12 | C0 | P1 | open | A native or installable phone app for the approve-a-draft loop. | a native app: question Q-3 | 7-strategy:678 |

### B · The assistant's brain (17)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| AGENT-1 | B1 | P1 | built, merged #532 (rule 126); done after a live model check | The reply writer never sees the conversation |  | 6-assistant:23 |
| AGENT-2 | B2 | P1 | done, proven live 2026-12-08 19:40 UTC (rule 143, 0268, 0270; `tools/check-meaning-search.mjs` 13/13 on production's key: the weakest right match 0.396, the strongest wrong one 0.185, floor 0.30): products and taught facts found by meaning with OpenAI's embeddings (Q-B2 answered 2026-12-08). First live check 2026-12-08 failed 5/13 with the small model at 512 (cross-language scores 0.26–0.40); 0270 moved to `text-embedding-3-large` at 1,024 with a floor of 0.30 set in code | Knowledge and products are found by letter-trigram overlap with the latest message only |  | 6-assistant:39 |
| AGENT-3 | B6 | P2 | built and switched off: es / fr / pt go alone the day a named reader signs each disclosure (rule 67), proven by `tests/pipeline/b6-es-fr-pt-alone.test.ts`; until then their customers go to a person; the readings are the owner's | Sending alone works in English, Chinese and Arabic only; Spanish, French, Portuguese and every other language wait for ever |  | 6-assistant:58 |
| AGENT-4 | B12 | P1 | built, merged #532 and deployed 2026-12-07 (rule 127, migration 0256); done after a live model check | "Is it in stock?" and "Where is my order?" can never be answered alone | stock stays with the owner (rule 69 kept, Q5); "where is my order?" is its own kind, answered from the recorded stage, handed over with no order or a stage over 7 days old | 6-assistant:77 |
| AGENT-11 | B3 | P1 | built, merged #532 (rule 126); done after a live model check | A taught answer is sent word for word at a 0.30 trigram match, with its own figures licensed, and the suggestion loop invites stale prices into it |  | 6-assistant:201 |
| AGENT-17 | B9 | P2 | done (rule 100, B9): choices (If / Otherwise) chosen by the analyser, asking about a refund allowed, 12 lines; confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13) | Procedures: 8 straight-line steps, no branches, no actions, and the word "refund" is refused while the hint suggests "A return" |  | 6-assistant:291 |
| AGENT-19 | B4 | P1 | built, merged #532 + the allowance case (rule 126); waits on a live model check | The customer hits a dead end or silence when the assistant cannot help |  | 6-assistant:318 |
| AGENT-30 | B8 | P2 | done: confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13) | One product per conversation and no cart | Several products asked together are priced as one order: each line by the quote engine, the total their sum, held for the owner (`several_products`); rule 126 | 6-assistant:434 |
| AGENT-M2 |  | — | parked: live Shopify sync (§4) | Continuous Shopify sync of products, prices, stock and policies by OAuth (today: a one-time read, and an API token |  | 6-assistant:528 |
| AGENT-M3 |  | — | parked: Shopify order actions (§4) | Order actions: cancel, change address, exchange, refund within limits, reship. |  | 6-assistant:530 |
| AGENT-M4 |  | — | won't fix: rule 69 kept for stock in this run (Q5); stock sync parked | Stock answers of any kind. |  | 6-assistant:531 |
| AGENT-M9 | B4 | P1 | built, merged #532 + the allowance case (rule 126); waits on a live model check | A hand-off message to the customer with expected response time, in every hand-off case. |  | 6-assistant:536 |
| AGENT-M12 | B8 | P2 | part built: the cart confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13); cards and carousels not built | A cart with several products; product cards or carousels in DMs (one image only, `attach_product_image`). | The cart (up to five lines, one currency) is built (rule 126 B8); product cards and carousels in DMs are not | 6-assistant:541 |
| AGENT-M15 | B9 | P2 | built for procedures (B9): a return, a size exchange, a late delivery, in 5 languages; confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13); templates for facts not built | Templates for procedures and facts. |  | 6-assistant:544 |
| STRAT-16 | B11 | P2 | built; the cost split by kind and engine confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13); waits on a live week of figures | Unit economics were never modeled; the only cost measurement is nine turns on another provider in September |  | 7-strategy:296 |
| STRAT-21 | B7 | P2 | built in part (rule 126): Darija and Arabizi detected (`writesArabicInLatin`, Darija words added) and named on the card ("Arabic written in Latin letters") instead of "language unclear"; sending alone in it needs a sentence read by a native reader, as B6 | The repo's home market writes in the one script the product refuses to automate |  | 7-strategy:376 |
| STRAT-M7 | B11 | P2 | part built (B11): model cost per customer, confirmed live 2026-12-08 (gpt-6-luna, `tools/check-thread-b-model.mjs` 13/13); WhatsApp and Stripe fees not in it yet | A unit-economics sheet: cost per answered customer by model, with WhatsApp fees and Stripe fees. |  | 7-strategy:672 |

### E · Navigation, search, help (43)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-14 | E6 | P1 | built (thread E, PR 3) | The help button answers a different page |  | 1-seller:241 |
| SELLER-26 | E1 | P1 | built (thread E, PR 1) | The desktop rail is icons only, and two of them are speech bubbles |  | 1-seller:393 |
| SELLER-34 | E4 | P1 | built (thread E, PR 1) | The phone bar gives a slot to Books, not to Products or my assistant |  | 1-seller:474 |
| SELLER-M10 | E6 | P1 | built in part (thread E, PR 3: an article per page; asking a person stays "Write to us") | Help written for each page; a way to ask a person in the app other than "Write to us". |  | 1-seller:611 |
| IA-4 | E3 | P1 | built (thread E, PR 1) | The emergency Stop has three homes, none of them on Today, the rail or the phone bar |  | 2-ia:107 |
| IA-5 | E1 | P1 | built (thread E, PR 1) | The rail is unlabeled icons, and two of the icons are speech bubbles |  | 2-ia:121 |
| IA-6 | E14 | P1 | built (thread E, PRs 1–2) | Customers and Inbox are two lists of the same people with different totals, and "Search customers" lands in the Inbox |  | 2-ia:134 |
| IA-8 | E2 | P1 | built (thread E, PR 2) | "What your assistant knows" is spread over five places, and every product has two product pages |  | 2-ia:161 |
| IA-10 | E8 | P2 | built (thread E, PR 2) | Integrations are scattered over four areas; the "Channels" page lists accounting software |  | 2-ia:188 |
| IA-11 | E12 | P2 | built (thread E, PR 2) | The "shortcut" items throw the owner out of the area they were in |  | 2-ia:205 |
| IA-15 | E12 | P2 | built (thread E, bundle) | "Check replies", "Reply to review" and "Ready for your attention" contradict each other |  | 2-ia:279 |
| IA-16 | E4 | P1 | built (thread E, PR 1) | The phone bar spends a slot on Books and none on what the owner does daily |  | 2-ia:293 |
| IA-17 | E5 | P1 | built (thread E, PR 1) | There is no search, no notification list and no help centre; the utility corner holds a full-page chat | E6, E7 | 2-ia:306 |
| IA-18 | E12 | P2 | built (thread E, PR 2) | Sidebars never show where work waits; the rail has one badge |  | 2-ia:324 |
| IA-20 | E9 | P2 | built (thread E, PR 2) | Real work buried in Settings |  | 2-ia:351 |
| IA-21 | E9 | P2 | built (thread E, PR 2) | Settings hidden inside work areas |  | 2-ia:362 |
| IA-24 | E10 | P2 | built (thread E, PR 2) | Pages reachable only from a link inside another page |  | 2-ia:396 |
| IA-28 | E11 | P2 | built (thread E, PR 2) | Channel menu items follow the "only if connectable" rule for three channels and ignore it for four |  | 2-ia:450 |
| IA-29 | E12 | P2 | built (thread E, PR 2) | Groups with one item, and a Customers list with no groups |  | 2-ia:456 |
| IA-30 | E12 | P2 | built (thread E, PR 2) | One word, many meanings |  | 2-ia:466 |
| IA-31 | E12 | P2 | built (thread E, PR 2) | The profile menu repeats Settings › You and confuses the person with the business |  | 2-ia:481 |
| IA-32 | E12 | P2 | built (thread E, bundle) | Today's "View all" doors lead somewhere other than their heading |  | 2-ia:493 |
| IA-33 | E12 | P2 | built (thread E, PR 2) | The address bar contradicts the navigation |  | 2-ia:499 |
| IA-35 | E13 | P3 | built (thread E, PR 2) | Near-empty pages occupy full menu slots |  | 2-ia:533 |
| IA-M2 | E5 | P1 | built (thread E, PR 1) | Global search; notification centre; help centre; "What's new". |  | 2-ia:721 |
| IA-M4 | E8 | P2 | built (thread E, PR 2) | A single integrations page. |  | 2-ia:723 |
| IA-M5 | E10 | P2 | built (thread E, PR 2) | A list of credit notes. |  | 2-ia:724 |
| IA-M7 | E12 | P2 | built (thread E, PR 3) | Counts in section sidebars. |  | 2-ia:726 |
| IA-M8 | E4 | P1 | built (thread E, PR 1) | A phone profile/account entry; push notifications on phone or computer. | push is C0 | 2-ia:727 |
| DESK-43 | E12 | P2 | built (thread E, bundle; the labels line was already fixed) | The Inbox sidebar leaves out "With your team"; the labels page points to a panel that no longer exists |  | 3-desk:572 |
| DESK-M16 |  | — | parked: embeddable web chat widget (§4); E11 hides the page | An embeddable chat widget. The web chat is a hosted page at /chat/<key> that polls every 20 seconds |  | 3-desk:606 |
| BOOKS-31 | E8 | P2 | built (thread E, PR 2) | Payment links, the way chat sellers actually get paid, are not under "Get paid" |  | 4-books:614 |
| BOOKS-36 | E12 | P2 | built (thread E, PR 2) | Two different things are both called "Invoices" |  | 4-books:680 |
| DESIGN-19 | E15 | P1 | built (thread E, PR 2) | Whether the assistant can send is stated three ways in three places |  | 5-design:399 |
| DESIGN-21 | E4 | P1 | built (thread E, PR 1) | On the phone, Products is behind "More" while Books is in the tab bar |  | 5-design:427 |
| DESIGN-37 | E11 | P2 | built (thread E, PR 2) | Settings has pages that say there is nothing here |  | 5-design:670 |
| DESIGN-39 | E6 | P1 | built (thread E, PR 1) | The help panel covers what it explains, and the /app/help address is a 404 |  | 5-design:697 |
| DESIGN-40 | E6 | P1 | built (thread E, PR 1) | The 404 says "Back to Home"; no area is called Home |  | 5-design:713 |
| DESIGN-M8 | E5 | P1 | built (thread E, PR 1) | Search beyond customers. The only sidebar search box is "Search customers". Apart from it, the crawl found only |  | 5-design:908 |
| DESIGN-M10 | E6 | P1 | built (thread E, PR 1) | A help home. `/app/help` is a 404, and the help panel has no search (finding 39). |  | 5-design:912 |
| AGENT-23 | E3 | P1 | built (thread E, PR 1) | Stop is four to five taps from Today on a phone |  | 6-assistant:364 |
| AGENT-33 | E13 | P3 | built (thread E, PR 2) | "Check your assistant's work" says nine words and nothing about how it works |  | 6-assistant:464 |
| STRAT-37 | E11 | P2 | open | Block 5 (payment links, follow-ups, WhatsApp catalogue, Instagram comments, Shopify orders, ad spend) is built against fakes and presented as features |  | 7-strategy:551 |

### J · Door, accounts, billing, public pages (20)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-16 | J1 | P1 | done (PR 531) | Sign-up: 20 inputs, an unexplained age, and an invitation from a privacy@ address | six things and two ticks; "18 or older" tick; invitation asked on /request, not privacy@ (rule 129) | 1-seller:271 |
| SELLER-17 | J1 | P1 | open | Barred in the EU and UK, while the UI is in French and Spanish and Books has a UK pack | sign-up keeps the line under the country (owner, 2026-10-30); the site's first screen waits for PR 519 (J6) | 1-seller:284 |
| SELLER-21 | J2 | P1 | in review (PR J2, rule 130) | Team members get a code I must hand over myself |  | 1-seller:334 |
| SELLER-36 | J2 | P1 | in review (PR J2, rule 130) | Two sign-in systems |  | 1-seller:489 |
| SELLER-40 | J6 | P2 | open | The site sells an invitation, not a product |  | 1-seller:521 |
| SELLER-M6 | J2 | P1 | in review (PR J2, rule 130) | E-mail or link invitations for team members. |  | 1-seller:606 |
| SELLER-M11 | J1 | P1 | done (PR 531) | A preview of what changes when I pick "kind of business" at sign-up. | one line under the kind says what it changes (rule 128) | 1-seller:612 |
| DESK-24 | J7 | P2 | built | Roles cannot change, there is no team-lead role, and teammates are invited by a code you hand over | J2 invites by e-mail (PR J2, rule 130); a team lead and roles that change on Team (PR J7, rule 138) | 3-desk:349 |
| DESK-M20 | J7 | P2 | built | Editable roles, a team-lead role, e-mail invites for staff. | PR J7, rule 138 (and J2 for e-mail invites) | 3-desk:611 |
| BOOKS-35 | J2 | P1 | in part (PR J2, rule 130) | Accountant onboarding is a code handed over by hand, one workspace at a time | Invited by e-mail now; one address per workspace until a login can open several | 4-books:669 |
| DESIGN-48 | J5 | P1 | in part (PR J1) | Public pages: three doors into login, a long sign-up, and a privacy page that names a feature that is gone | privacy: Copilot and Team by today's names; login doors (J2) and the two-step sign-up still open | 5-design:849 |
| STRAT-8 | J5 | P1 | in part (PR 531) | The terms of service do not mention the Books, and have no governing law, no processing agreement and no named entity | Books section in the terms (rule 129); governing law, entity and DPA blocked: company | 7-strategy:164 |
| STRAT-14 | J3 | P1 | in review (PR J3, rule 136) | The billing unit charges the owner for noise: discarded drafts, newsletters and spam count as "customers answered" |  | 7-strategy:251 |
| STRAT-18 | J8 | P2 | in part | "Self-serve" is operator-gated in at least six places; at 20 workspaces the founder is the queue | PR J7/J8: each gate the owner meets says whose wait it is and offers "Ask by e-mail" (the first connection's approval card gained it; Going live had it since D). No promised time: the owner's Q-D3 (2026-12-02, "give no time") is later than the prompt's J8 wording, so it was followed. The gates themselves are switches the owner turns off on the opening plan (`approve_connections`, `billing_required`, sign-up mode); removing them is the owner's call. Left for the owner: the approval card still says "it usually takes a day" (rule 73's text, before Q-D3) | 7-strategy:338 |
| STRAT-28 | J4 | P1 | done (PR 531, rule 137; OpenAI live check passed 2026-12-08) | No free entry point, a card at connect, and an invitation code first |  | 7-strategy:460 |
| STRAT-29 | J1 | P1 | done (PR 531) | Sign-up asks twelve questions, including the owner's age, before showing anything | no age number, no sells/website/team/channels/name at sign-up (rule 129) | 7-strategy:470 |
| STRAT-35 | J6 | P2 | open | The public site sells half the product and proves none of it |  | 7-strategy:533 |
| STRAT-M5 | J6 | P2 | open | Any distribution channel: a public domain with sign-up, an app-store listing, a referral scheme, an agency | a public domain with sign-up waits on the company | 7-strategy:669 |
| STRAT-M6 | J4 | P1 | done (PR 531, rule 137; OpenAI live check passed 2026-12-08) | A free entry point that shows value from the seller's own messages before a card or a Meta connection. |  | 7-strategy:671 |
| STRAT-M8 | J3 | P1 | in review (PR J3, rule 136; the ceiling is built and left unset) | A pricing unit tied to delivered value (a reply sent, an order confirmed), and an owner-set overage cap. |  | 7-strategy:673 |

### G · Customers, Products, Orders, Calendar (17)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| IA-27 | G1 | P1 | built (#537 products; Customers' Add with G4 part 1) | Adding one product needs an import wizard; adding one customer has no button |  | 2-ia:439 |
| IA-M6 | G1 | P1 | built (#537 products; Customers with G4 part 1) | A single-product "Add" form, and "Add" buttons on the Products and Customers lists. |  | 2-ia:725 |
| DESK-37 | G4 | P2 | built (G4 part 1: filters, sort, add, edit details, export; rule 134) | Customers is a list, not a CRM |  | 3-desk:511 |
| DESK-38 | G5 | P2 | built (G5: any column; e-mail, Instagram, country, labels; phone not required; rule 134, 0261) | Import takes four columns: name, phone, language, notes |  | 3-desk:525 |
| DESK-39 | G3 | P1 | built (#537, migration 0259) | Orders are one product and one quantity, built for proformas |  | 3-desk:533 |
| DESK-44 | G8 | P3 | built (G4–G8 PR) | Calendar mixes tasks with dates, and nobody owns a reminder |  | 3-desk:580 |
| DESK-M17 | G4 | P2 | built (G4 part 2: own fields, saved lists, customer note; rule 134, 0261) | Custom customer fields, saved segments, and customer-level notes. |  | 3-desk:608 |
| DESIGN-9 | G2 | P1 | built (#537) | Products has no "Add product" button and shows "Name missing" on every row |  | 5-design:234 |
| DESIGN-10 | G2 | P1 | built (#537) | The product page splits editing into four folds, and the empty photo box does nothing |  | 5-design:251 |
| DESIGN-11 | G1 | P1 | built (#537) | Adding products: four hidden import methods and no way to type in one product |  | 5-design:271 |
| DESIGN-12 | G6 | P2 | built (G4–G8 PR) | The WhatsApp catalogue page is 3,700px of identical blocks, all forced into English and left-to-right |  | 5-design:286 |
| DESIGN-15 | G4 | P2 | built (G4 part 1: one compact row on a phone) | Customers on the phone: 7,561px of 140px cards that repeat empty labels |  | 5-design:344 |
| DESIGN-16 | G7 | P2 | built (G4–G8 PR) | Inbox and Customers disagree on dates and pagination for the same people |  | 5-design:354 |
| DESIGN-28 | G8 | P3 | built (G4–G8 PR) | The Calendar shows who, not what, and November is a log |  | 5-design:540 |
| DESIGN-41 | G4 | P2 | built (G4 part 1: timeline in the middle, facts beside it) | The customer profile is six folds with no conversation in sight |  | 5-design:723 |
| DESIGN-42 | G3 | P1 | built (#537) | Orders expose internal IDs and draw status as plain text; the order page is all folds |  | 5-design:737 |
| DESIGN-M4 | G1 | P1 | built (#537) | Product images in lists, and a single "Add product" form (findings 9 and 11). |  | 5-design:904 |

### F · Phone shell, languages, accessibility (5)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| DESIGN-20 | F2 | P1 | done (F PR, rule 128: one chooser look; Settings chooser grouped, start-aligned, with search) | Phone headers come in three patterns; the Settings chooser is a 23-item centred list |  | 5-design:411 |
| DESIGN-43 | F3 | P1 | done (F PR, rule 128: money pairs isolated; labels Arabic since rule 122; real icons) | Arabic: lines merge, money reads backwards, and Latin glyphs stand in for icons |  | 5-design:753 |
| DESIGN-44 | F4 | P1 | done (F PR, rule 128: "english" check ON in every area and on real rows) | The known "English on non-English pages" item is large on the key screens |  | 5-design:775 |
| DESIGN-45 | F5 | P2 | done (F PR: measured 0 lone chevrons at 320/360 px, fr/es/ar) | French wrapping leaves a lone chevron on its own line |  | 5-design:798 |
| STRAT-32 | F4 | P1 | blocked: native readers (queued in NATIVE-REVIEW-UI.md by F4) | About 7,800 UI strings wait for native readers in a product sold on trust | the native readers are the owner's to find | 7-strategy:502 |

### H · Copilot (4)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| IA-22 | H5 | P2 | built (PR 2 of H, rule 131: one Copilot as a side panel from the rail, the same conversation and history; Help's "Ask a question" goes to it; the conversation pane stays about its customer) | Copilot is a whole rail area that takes the owner off the page, and there are three different "ask" boxes |  | 2-ia:373 |
| DESK-7 | H4 | P2 | built: H1 merged (PR 538); PR 2 of H: a real summary (model-worded from the facts, checked, else the extract), any "Draft a reply" the advisor cannot write goes through the writer in the customer's language (the 5% one stays the fixed English sentence), and Warmer / Shorter / More formal / Customer's language / Write it out in the reply box, figures, currencies and links kept or the typed words stay. Waits on the live OpenAI check | "Copilot" in a conversation does exactly three canned things, and the "summary" is not a summary |  | 3-desk:126 |
| DESK-9 | H3 | P1 | merged (PR 538, 9f0af84, migration 0258 deployed 2026-12-08) | Copilot and translation spend the same daily allowance the assistant needs to answer customers |  | 3-desk:162 |
| DESK-36 | H2 | P1 | merged (PR 538, 9f0af84) | The Copilot page needs the model even for "Who is waiting for me?" |  | 3-desk:500 |

### K · Reports (7)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| IA-14 | K1 | P1 | built (K PR 1) | Reports repeats the same assistant counts four times, and one Reports item has the same name as a Today item |  | 2-ia:262 |
| DESK-26 | K4 | P2 | built (K PR 1, K PR 2; asking waits on the owner's signed words) | Reporting has no response time per agent or per day, and no resolution or CSAT for support |  | 3-desk:376 |
| DESK-M9 | K4 | P2 | built (K PR 1, K PR 2; asking waits on the owner's signed words) | Per-agent, per-channel and per-hour reporting; resolution time; CSAT after support conversations. |  | 3-desk:599 |
| DESIGN-26 | K3 | P2 | built (K PR 1) | Reports: no charts, three layouts for a number, and near-empty views |  | 5-design:505 |
| AGENT-18 | K2 | P1 | built (K PR 1) | Reports on the assistant are three numbers, and they contradict the Inbox |  | 6-assistant:303 |
| AGENT-32 | K5 | P2 | built (K PR 1) | Activity is a settings log with no links and no reasons |  | 6-assistant:456 |
| AGENT-M10 | K2 | P1 | built (K PR 1) | An assistant report: share handled alone, hand-off reasons, unanswered topics with Teach buttons, guard stops, |  | 6-assistant:537 |

### I · Books (63)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| SELLER-15 | I11 | P2 | built (thread I bundle 3) | The Books settings are accounting software inside my settings | rule 144 | 1-seller:254 |
| IA-2 | I5 | P1 | built (thread I bundle 3) | Books, half the product, cannot be found or switched on by a self-serve owner | rule 144 | 2-ia:82 |
| IA-26 | I2 | P1 | built (thread I bundle 2) | Books keeps its own customer list, separate from Customers | a books customer linked to its Sales customer, one each (0267, rule 142) | 2-ia:432 |
| IA-M1 | I5 | P1 | built (thread I bundle 3) | A visible way for an owner to turn on Books (and to learn that it exists). | rule 144 | 2-ia:720 |
| BOOKS-1 | I1 | P1 | built (thread I bundle 1) | UK sellers cannot reclaim VAT on purchases: the UK pack has no input-VAT codes | UK purchase VAT codes, back-filled (0266, rule 141) | 4-books:33 |
| BOOKS-2 | I1 | P1 | built in part (thread I bundle 1) | No country gets a tax return or a filing, and the tax report cannot show the quarter you actually file | filing (UK MTD) parked (§4); last month / last quarter / any two days on every report, the UK return's boxes 1, 4–7, "Nomi files nothing" said (rule 141) | 4-books:54 |
| BOOKS-3 | I1 | P1 | built (thread I bundle 1) | US sales tax is one flat rate per state, typed by the owner, and can never change | rates change from a day, local rates, exempt customers, called an estimate (rule 141) | 4-books:78 |
| BOOKS-4 | I1 | P1 | built (thread I bundle 1) | Morocco: TVA is counted when the invoice is posted, but the default Moroccan regime is cash basis | when TVA is due: cash by default, invoice by choice (0266, rule 141) | 4-books:100 |
| BOOKS-5 | I2 | P1 | built (thread I bundle 2) | The invoice drafted automatically from a confirmed order is legally and fiscally wrong as drawn | the order's own customer, its lines, the usual tax, tax inside the total, due on the terms; stand-in kept as a per-workspace choice (0267, rule 142) | 4-books:116 |
| BOOKS-6 | I2 | P1 | built (thread I bundle 2) | Books keeps a second customer list that the rest of Nomi never fills, and it cannot be edited | Customers and suppliers: list, edit, archive, merge, made from Sales (rule 142) | 4-books:147 |
| BOOKS-7 | I3 | P1 | built (thread I bundle 2) | An invoice typed by hand cannot be sent to anyone, and sending is off by default | any issued invoice goes by e-mail to its customer; the switch stays the owner's and is on the invoices page (rule 142) | 4-books:168 |
| BOOKS-8 |  | — | parked: accountant posting, period locks, year close by the accountant (§4) | Only the owner can post, so the accountant cannot adjust, lock or close the books |  | 4-books:194 |
| BOOKS-9 | I9 | P2 | built (thread I bundle 3) | The books' currency is simply the selling currency, and foreign-currency invoices are offered but cannot be posted | rule 144 | 4-books:217 |
| BOOKS-10 |  | — | parked: bank feeds, bank rules, many-to-one matching (§4); I says so on the page | "Bank reconciliation" has no bank feed, no bank rules, no balance check and exact one-to-one matching |  | 4-books:244 |
| BOOKS-11 | I7 | P2 | built (thread I bundle 3) | The year-end checklist reports "Clear" for bank lines when no statement was ever imported | rule 144 | 4-books:273 |
| BOOKS-12 | I7 | P2 | built (thread I bundle 3) | "Starting balances" contains no balances, yet the setup checklist marks it "Done" | rule 144 | 4-books:288 |
| BOOKS-13 | I7 | P2 | built (thread I bundle 3) | The books must start on the first day of a fiscal year, which makes a mid-year start a trap | rule 144 | 4-books:309 |
| BOOKS-14 | I10 | P2 | built (thread I bundle 3) | There is no balance sheet, profit has three names, and no report compares periods | one name; comparison on three reports; balance sheet parked (§4) | 4-books:330 |
| BOOKS-15 | I6 | P1 | built (thread I bundle 3) | Two answers to "how much did I sell?", and the Books home ignores orders not yet invoiced | orders not in the books counted on the home; Sales label left to its owner | 4-books:355 |
| BOOKS-16 | I4 | P1 | built (thread I bundle 2) | The invoice form shows a US seller Moroccan, French and Spanish ID fields and starts with "Code" | the country's own ID fields, the rest behind "Customer abroad"; codes made for the owner (rule 142) | 4-books:371 |
| BOOKS-17 | I4 | P1 | built (thread I bundle 2) | Invoices are always priced before tax while bills are entered with tax included | "prices include tax" per invoice (0267, rule 142) | 4-books:403 |
| BOOKS-18 | I1 | P1 | built (thread I bundle 1) | UK invoices cannot carry the seller's VAT number, and the company number is never printed | VAT number and company number on invoices (0266, rule 141) | 4-books:419 |
| BOOKS-19 | I3 | P1 | built (thread I bundle 2) | An invoice without a due date is never overdue, and the form leaves the due date blank by default | payment terms fill the due date (0267, rule 142) | 4-books:433 |
| BOOKS-20 | I3 | P1 | built (thread I bundle 2) | Reminders go 3 and 10 days after sending, regardless of the due date, and only in English | reminders the day after due and a week later; other languages drafted in the customer's language (rule 142) | 4-books:447 |
| BOOKS-21 | I11 | P2 | built (thread I bundle 3) | Accounting machinery leaks into the owner's everyday forms | chart and fields behind "For your accountant"; journal fields on forms left | 4-books:462 |
| BOOKS-22 |  | — | parked: new Books features (§4, Q10) | The chart of accounts cannot be edited in the app, and a credit card cannot pay a bill |  | 4-books:482 |
| BOOKS-24 | I8 | P2 | built (thread I bundle 3) | Spending is three forms on one 3,284 px page, with photo upload last | rule 144 | 4-books:513 |
| BOOKS-25 | I8 | P2 | built (thread I bundle 3) | Receipt reading proposes nothing: the owner still picks journal, accounts and tax per line | rule 144 | 4-books:532 |
| BOOKS-26 |  | — | parked: Xero, QuickBooks and Sheets export (§4) | Xero, QuickBooks and Google Sheets are "Not available here yet", and the sync design runs the wrong way |  | 4-books:548 |
| BOOKS-27 | I1 | P1 | built (thread I bundle 3) | Morocco is served in English | F4 translated it; only code words stay | 4-books:569 |
| BOOKS-28 | I6 | P1 | built (thread I bundle 3) | The setup step "Tax and business details" links to the wrong section | rule 144 | 4-books:586 |
| BOOKS-29 | I6 | P1 | built (thread I bundle 3) | A stale migration notice greets every new owner | rule 144 | 4-books:597 |
| BOOKS-30 | I6 | P1 | built (thread I bundle 3) | Before setup, the home's biggest figures read as instructions | rule 144 | 4-books:603 |
| BOOKS-32 |  | P3 | open | Invoice numbers are fixed as F-YYYY-NNNN and credit notes as A-YYYY-NNNN |  | 4-books:628 |
| BOOKS-33 |  | — | parked: inventory and cost of goods (§4) | There is no inventory and no cost of goods sold for a business that sells products |  | 4-books:638 |
| BOOKS-34 | I11 | P2 | built (thread I bundle 3) | The chart has accounts that no feature ever uses | chart pages behind "For your accountant"; unused accounts not hidden | 4-books:656 |
| BOOKS-37 | I11 | P2 | built (thread I bundle 3) | "For your accountant" offers Entries and Trial balance, which the accountant cannot use fully | group kept; the accountant reads both pages (posting parked, §4) | 4-books:689 |
| BOOKS-38 | I1 | P1 | built (thread I bundle 1) | "Tax you owe" recalculates tax instead of reading the tax account | the tax accounts' own figure beside the codes' (rule 141) | 4-books:698 |
| BOOKS-39 |  | — | parked: period locks (§4) | Bills cannot be backdated past a lock, and the Morocco auto-close removes the owner's choice |  | 4-books:709 |
| BOOKS-M1 |  | — | parked: tax filing (§4); I1 builds the VAT summary | Tax returns in any country (UK 9-box / MTD, US state returns, Moroccan TVA declaration). No filing. |  | 4-books:846 |
| BOOKS-M2 |  | — | parked: bank feeds and rules (§4) | Bank feeds, bank rules, balance-based reconciliation, many-to-one matching, PDF statements. |  | 4-books:847 |
| BOOKS-M3 | I10 | P2 | built (thread I bundle 3) | Balance sheet, a P&L under that name, aged payables, comparison periods, custom date ranges on owner reports. | comparison periods; balance sheet, aged payables parked (§4) | 4-books:848 |
| BOOKS-M4 | I2 | P1 | built (thread I bundle 2) | Contacts: list, edit, archive and merge for customers and suppliers. No link to Nomi's own customers. | Customers and suppliers, linked to Sales (rule 142) | 4-books:849 |
| BOOKS-M5 | I4 | P1 | built (thread I bundle 2) | Products on invoices: no item picker, discount, notes or terms, PO number, or tax-inclusive pricing. | product picker, discount, terms, order number, tax-inclusive prices (0267, rule 142) | 4-books:850 |
| BOOKS-M6 | I3 | P1 | built in part (thread I bundle 2) | Payment terms and default due dates; reminders keyed to the due date; statements of account; late fees. | terms, due dates, reminders by due date; statements of account and late fees not built (rule 142) | 4-books:851 |
| BOOKS-M7 |  | — | parked: recurring invoices and quotes (§4) | Recurring invoices (`recurring_invoice` finds nothing), quotes / estimates in Books, purchase orders. |  | 4-books:852 |
| BOOKS-M8 |  | — | parked: new Books features (§4, Q10) | Bad-debt write-off (`write_off`, `bad_debt`: nothing). |  | 4-books:853 |
| BOOKS-M9 |  | — | parked: inventory and cost of goods (§4) | Inventory and cost of goods sold; product cost. |  | 4-books:854 |
| BOOKS-M10 |  | — | parked: payroll and other new Books features (§4) | Fixed assets and depreciation, accruals and prepayments, payroll. |  | 4-books:855 |
| BOOKS-M11 | I9 | P2 | built (thread I bundle 3) | Multi-currency that works end to end (rates per pair at posting, revaluation). | offered only with a stated rate; revaluation not built | 4-books:856 |
| BOOKS-M12 |  | — | parked: live Shopify sync (§4) | Sales import from Shopify, marketplaces, PayPal or Square: the Shopify connection is order lookup only |  | 4-books:857 |
| BOOKS-M13 |  | — | parked: new Books features (§4, Q10) | Editable chart of accounts and editable tax codes (other than US states). |  | 4-books:859 |
| BOOKS-M14 | I8 | P2 | built (thread I bundle 3) | Mobile receipt capture: camera-first, multi-file, e-mail-in. | drop zone and camera; e-mail-in parked (§4) | 4-books:860 |
| BOOKS-M15 |  | — | parked: accountant posting (§4) | Accountant posting rights, accountant e-mail invite, multi-client view. |  | 4-books:861 |
| BOOKS-M16 |  | — | parked: new Books features (§4, Q10) | Duplicate bill detection. |  | 4-books:862 |
| BOOKS-M17 | I3 | P1 | built in part (thread I bundles 1–2) | US 1099, UK VAT registration number, US Letter paper. | UK VAT number (rule 141), US Letter paper (rule 142); US 1099 parked (Q10) | 4-books:863 |
| DESIGN-3 | I4 | P1 | built (thread I bundle 2) | New invoice shows a US seller every country's registry fields, and no live total or preview | the country's fields only, live total, a preview of the PDF (rule 142) | 5-design:83 |
| DESIGN-24 | I6 | P1 | built (thread I bundle 3) | The Books overview has no primary action and fills its numbers with instructions | rule 144 | 5-design:472 |
| DESIGN-25 | I8 | P2 | built (thread I bundle 3) | Spending opens three full forms at once and puts the receipts last | rule 144 | 5-design:488 |
| DESIGN-M5 | I4 | P1 | built (thread I bundle 2) | A live invoice preview and running total (finding 3). | live total and the PDF preview (rule 142) | 5-design:905 |
| STRAT-25 | I11 | P2 | open | Books is a double-entry ledger built for a user who has never kept one |  | 7-strategy:430 |
| STRAT-26 |  | — | parked: UK MTD filing (§4) | The UK pack cannot file a VAT return |  | 7-strategy:442 |
| STRAT-27 | I1 | P1 | built (thread I bundle 1) | US sales tax as one typed rate per state invites wrong "tax you owe" figures | estimate wording, rate changes, local rates, exempt customers (rule 141) | 7-strategy:451 |

### Symow · Outside code (the owner) (20)

| ID | Item | Pri | Status | Finding | Note | Source |
|---|---|---|---|---|---|---|
| STRAT-2 |  | P1 | blocked: the owner's one-sentence answer to Meta's free agent (outside code) | Meta has shipped the free version of Nomi's core job, inside the apps Nomi depends on, and the repo does not mention it |  | 7-strategy:68 |
| STRAT-3 |  | P1 | blocked: model account top-up (outside code) | The zero-spend rule has already taken the product down twice, and the work done during the outage was cosmetic |  | 7-strategy:85 |
| STRAT-4 |  | P1 | blocked: company, Meta approval, Stripe (outside code) | No stranger can reach the product: no company, no Meta approval, no payment account, no open sign-up, no public site, no listing |  | 7-strategy:101 |
| STRAT-6 |  | — | won't fix: Q10 decided (fix Books, park new Books features) | Two products, one founder: the ledger was built against the roadmap's own entry conditions |  | 7-strategy:130 |
| STRAT-7 |  | P1 | blocked: lawyer (outside code) | All three country packs are behind a legal gate, so the ledger has no launchable market |  | 7-strategy:151 |
| STRAT-9 |  | P2 | blocked: the owner chooses the first market (outside code) | "Every business, every size, global, five languages" is the absence of a position |  | 7-strategy:177 |
| STRAT-15 |  | P2 | blocked: the owner sets the price (Q12) | The price sits in no-man's-land: priced near resolution products while delivering drafts |  | 7-strategy:267 |
| STRAT-19 |  | P2 | blocked: the owner (outside code) | Bus factor one, carrying a rule set that already slows the work |  | 7-strategy:351 |
| STRAT-22 |  | P2 | blocked: the owner's launch list (outside code) | "100%" is undefined and grows weekly, so the launch date is undefined |  | 7-strategy:389 |
| STRAT-23 |  | P2 | blocked: the owner (competitive analysis, outside code) | The competitive research compares Nomi to abandoned GitHub repos and concludes "don't chase" |  | 7-strategy:405 |
| STRAT-24 |  | P2 | blocked: the owner (outside code) | "Accounting mode as the investor wedge" will not read as a wedge to an investor |  | 7-strategy:417 |
| STRAT-31 |  | P2 | blocked: the owner (outside code) | Three model providers in about two months, each a privacy-page rewrite in five languages |  | 7-strategy:491 |
| STRAT-33 |  | — | won't fix: already built; Q4 changes the unit (J3) | Billing machinery was built before a price, a Stripe account or a customer existed |  | 7-strategy:512 |
| STRAT-36 |  | P2 | blocked: model account top-up (outside code) | The demo cannot show Nomi working, because the model is not answering |  | 7-strategy:543 |
| STRAT-M1 |  | P2 | blocked: the owner (outside code) | A written beachhead: one kind of business × one channel × one country × one language, with a market size. |  | 7-strategy:665 |
| STRAT-M2 |  | P2 | blocked: the owner (outside code) | A competitive analysis against commercial products (price, channels, distribution, positioning), even a private one. |  | 7-strategy:666 |
| STRAT-M3 |  | P2 | blocked: the owner (outside code) | A funded operating budget, with automatic top-up for hosting, the model and Meta. |  | 7-strategy:667 |
| STRAT-M4 |  | P2 | blocked: company (outside code) | A legal entity, and with it Meta Business Verification, Stripe, a DPA, governing law, and a "we" on the pages. |  | 7-strategy:668 |
| STRAT-M10 |  | P2 | blocked: the owner's launch list (outside code) | A defined launch: a closed list with dates. |  | 7-strategy:676 |
| STRAT-M13 |  | P2 | blocked: needs real sellers first (outside code) | Social proof of any kind. |  | 7-strategy:679 |
