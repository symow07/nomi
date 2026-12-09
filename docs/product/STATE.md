# Where Nomi stands

One page, kept current. Written 2026-12-09. It is a summary: the code and `git log` are the truth, and a line here
that disagrees with them is wrong. Change this page in the pull request that changes the state. Never let it grow
past one screen per section; a dated account belongs in `docs/history/`.

## What is built

- **The assistant.** Answers a business's customers on WhatsApp, Instagram, Messenger, e-mail, web chat, Telegram
  staff groups and TikTok; drafts or sends under the owner's rules; hands over to a person; follows procedures;
  finds products and taught facts by meaning in every language.
- **The owner's desk.** Today, Inbox and the conversation page, Customers, Products and orders, the calendar,
  Reports, Copilot, Settings, help written for each page. In en, zh, ar (right to left), es, fr.
- **Books.** Invoices and credit notes, spending, bank matching, reports, tax, year-end; country packs for Morocco,
  the United Kingdom and the United States.
- **Around it.** Sign-up and its guards, billing, the public site, backups with a restore drill, error reporting,
  the operator's tools.

## Numbers

| | |
|---|---|
| Schema | 270 (`REQUIRED_SCHEMA_VERSION`; next migration 0271) |
| Product rules | 149 in force, numbered to 148 ([`docs/team/rules.md`](../team/rules.md)) |
| Tests | about 10,600 unit, 53 safety scenarios, about 2,900 integration (CI, six shards) |
| Production | `app.nomidoes.com` on Railway; `main` deploys on merge |

## What waits on the owner

1. Opening sign-up to the public (off until the owner switches it on).
2. The price, and Stripe in live mode.
3. Meta's business verification and app review; the WhatsApp display name.
4. A lawyer's read of the privacy, retention and deletion wording.
5. Native readers for the Spanish, French, Arabic and Chinese sentences that gate sending alone.

## What is not proven yet

- The payment, shop, ad and channel connections have run against stand-ins and test modes, not yet against real
  live accounts.
- Phone alerts on real phones, and a timed set-up by people who have never seen Nomi.

## Read next

- The rules for working here: [`CLAUDE.md`](../../CLAUDE.md)
- Every document, one line each: [`docs/INDEX.md`](../INDEX.md)
- How it got here, as written at the time: [`PROGRESS.md`](../history/PROGRESS.md),
  [`ROADMAP.md`](../history/ROADMAP.md), [`PHASE-5.md`](../history/PHASE-5.md),
  [`JURY-FIXES.md`](../history/JURY-FIXES.md); every merged pull request: [`prs.md`](../team/prs.md)
