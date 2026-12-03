# Build checks (jury fixes, A3)

Nine checks that fail the build when the product drifts back into what the jury found. Each runs on every owner page,
every time; each **fails the build only in the areas where it is switched on**. An area is switched on as soon as its
owner has cleared that area's failures, and it never goes off again, so nothing new slips in while other owners are
still working (master prompt §5, A3).

| Check | What fails | Where | Read over |
|---|---|---|---|
| places | copy names a place that is not drawn ("My business", "Who works here", "the advisor's page", "Setup ›", "Getting ready") | `tests/parity/build-checks.test.ts` | every owner page, the catalogue every e-mail and WhatsApp alert is written from, `/privacy`, `/terms` |
| redirects | an in-app link whose address redirects | same | every `/app` link on every owner page |
| titles | a sidebar label that differs from the h1 of the page it opens | same | every area, five languages |
| english | a zh / ar / es / fr page showing a run of three or more English words that the English page shows | same | every owner page |
| bidi | a figure on an Arabic page outside an isolate | same (and, on real rows, `tests/integration/surface-walk.test.ts`) | every owner page |
| facts | one fact with two edit forms (§3.4) | same (`FACT_FIELDS`) | every post form |
| words | a word a seller would not understand (§2: token, API, DNS, DKIM, posting, journal, trigram, fixture, installation, sweep…) outside a fold labelled "Advanced" or "For your accountant" | same (`BANNED_WORDS`) | en, es, fr pages |
| length | a Settings page longer than three phone screens (§3.5) | `tests/integration/settings-length.test.ts` (real Chromium, 390 × 844) | every Settings menu page |
| save | a field more than one phone screen above its Save (§3.6) | same | every form with a Save |

**How to switch an area on:** clear its failures (each run prints them, by check and area, and writes them to
`REPORT_DIR` when it is set), then add the area to `ON` in the test file, in the same PR.

The parity checks draw the pages over a workspace with nothing in it (`settings-harness.ts`): fast, no database. A
page that only says something when there are rows is read on real rows by the surface walk.

## Where each check stands (2026-12-01, first run)

Switched on today, because they are already clean:

- places: Inbox, Customers, Products, Assistant, Books, Reports, Ask Nomi, Settings
- redirects: Inbox, Customers, Products, Ask Nomi
- titles: Inbox, Ask Nomi, Settings
- english: Reports
- bidi: every area
- facts: every area but Settings and Products
- words: Today, Inbox, Customers, Reports, Ask Nomi
- length: Settings › Connections, Books, You
- save: Settings › Connections, Assistant, Books, You

Failures reported to their owners (not failing the build yet):

| Check | Failures | By area (owner thread) |
|---|---|---|
| places | 35 | other 33 (J (legal) and each block owner (catalogue)), home 2 (D (Getting started) / C (Today)) |
| redirects | 17 | home 6 (D (Getting started) / C (Today)), assistant 5 (D), settings 3 (S (I for Books settings)), reports 2 (K), books 1 (I) |
| titles | 60 | assistant 16 (D), products 15 (G), books 15 (I), reports 5 (K), customers 5 (G), home 4 (D (Getting started) / C (Today)) |
| english | 389 | settings 112 (S (I for Books settings)), products 76 (G), assistant 50 (D), inbox 44 (C), customers 43 (G), books 32 (I), home 24 (D (Getting started) / C (Today)), ask 8 (H) |
| bidi | 0 | — |
| facts | 5 | settings 3 (S (I for Books settings)), products 2 (G) |
| words | 27 | settings 18 (S (I for Books settings)), products 6 (G), books 2 (I), assistant 1 (D) |
| length | 3 | /app/settings/team 1, /app/settings/business/data 1, /app/settings/assistant/name 1 |
| save | 13 | /app/settings/business/profile 12, /app/settings/business/selling 1 |
Notes for the owners:

- **places:** the catalogue lines name "My business" (16), "Who works here" (4) and "the advisor's page" (2);
  `/privacy` names "Who works here" and "the advisor's page" (thread J); Getting started names "My business" and "Who
  works here" (thread D, D2). "Your data" is not on the list: since #504 it is a Settings menu item, drawn.
- **facts:** the country is edited on Business profile and on Books › Country and tax; the currency on Currency and in
  the two store-import forms of Products › Add (threads S, I and G decide which is the one home).
- **english:** most are lines that have no translation yet; a non-English page must never show one (§2).

## The task test (A4)

`tests/integration/task-taps.test.ts` counts the taps that bring each job's control on screen, by following the links
the real app draws over the run's seeded workspace (one channel answering, the books on). Pressing the control is the
job itself and is not counted. Held from now on:

- **From Settings**, each of the nine Settings tasks: 1 tap today (limit 2). Change opening hours, add a holiday,
  change the assistant's name, change what the assistant may send alone, invite a teammate, change my language,
  download my customers, connect Instagram, see my plan and what I pay.
- **From Today**: Stop 2, Add product 2 (limit 2 each).
- **From every owner page**: Stop at most 2 (83 of 83 pages hold it).

Measured from Today (2026-12-01), for the before-and-after table: approve a reply 2, find a customer 1, add a product
2, teach a fact 2, connect Instagram 2, see unpaid invoices 2, change what the assistant sends alone 2, invite a
teammate 2, see the bill 2, Stop 2. A search in Settings (thread S) is not counted yet.
