# Nomi

**An assistant a business can trust in front of a real customer.**

Nomi is for anyone who sells or talks to customers over social media: clothing and beauty brands, online stores,
startups, agencies, makers and exporters. Its assistant answers customers on WhatsApp, Instagram, Messenger, e-mail and
the shop's own website. It finds the product, gives prices within the owner's rules, and never states a price, a figure
or a certification the owner has not given. When it cannot answer safely, it stops and hands the conversation to a
person.

## Local demo

After the [one-time setup](#5-running-it), run `npm run dev` with Node 22.
Open the sign-in link printed in Terminal and use the credentials for that run.
The university workspace uses a temporary PostgreSQL database with sample conversations.
Press Control-C to stop the server and database.

## Find a screen

| Screen | Start here |
|---|---|
| Website | [Public routes](src/api/web/routesPublic.ts) and [homepage](src/api/site/home.ts) |
| Sign-in and sign-up | [Account routes](src/api/web/routesSignIn.ts) |
| Onboarding | [Setup progress](src/db/setup.ts) and [links to each step](src/api/web/onboarding.ts) |
| Today and Inbox | [Today](src/api/web/today.ts) and [Inbox](src/api/web/inbox.ts) |
| Settings | [Settings routes](src/api/web/routesSettings.ts) and [navigation](src/api/web/settingsNavigation.ts) |
| Help | [Help panel](src/api/web/helpPanel.ts) and [page topics](src/api/web/helpTopics.ts) |

## Follow a request

1. [Server startup](src/main.ts) connects Fastify to PostgreSQL and starts background workers.
2. [Sign-in](src/api/web/routesSignIn.ts) handles login. [The web app](src/api/web/app.ts) registers routes.
3. [Page layout](src/api/web/layout.ts) renders HTML and links browser assets. [Inbox](src/api/web/inbox.ts) shows conversations.
4. [Database access](src/db/client.ts) sets the workspace for a transaction. [Migrations](migrations/) define the schema.
5. [Inbound processing](src/worker/main.ts) handles queued messages. [Outbound processing](src/outbound/worker.ts) checks and delivers replies.

| | |
|---|---|
| **Live** | [`app.nomidoes.com`](https://app.nomidoes.com), deployed from `main` |
| **Owner's languages** | English, 中文, العربية (right to left), Español, Français |
| **Built with** | TypeScript on Node 22, Fastify, Postgres. Pages are HTML made on the server |
| **Checked by** | About 11,600 unit tests, 3,000 tests against a real Postgres, and 53 scripted safety scenarios |

1. [What it is](#1-what-it-is)
2. [How it is built](#2-how-it-is-built)
3. [The rules that hold it](#3-the-rules-that-hold-it)
4. [The repository](#4-the-repository)
5. [Running it](#5-running-it)
6. [Testing](#6-testing)
7. [Deploying](#7-deploying)
8. [Where things are written down](#8-where-things-are-written-down)

---

## 1. What it is

Nomi is not "an AI that replies to customers". It is the control around one, built on four commitments.

**The owner decides.** The assistant drafts and the owner approves. Sending alone is granted for one kind of reply at a
time and taken back in one tap. Confirming an order always waits for the owner.

**It knows before it answers.** Every claim comes from something the owner taught or confirmed. A certification nobody
authorised is refused, however hard the customer insists. Prices come from the owner's catalogue and price rules, never
from the model.

**A person takes over.** A conversation belongs to the assistant, waits for a person, or is held by one. A customer who
asks for a person gets one, and the assistant stays silent while they hold it.

**Trust before scale.** Messaging is off until the owner turns it on. Going live is a decision made in the product,
recorded, and reversible in one tap.

Beside the conversations sit **Books**: invoices, credit notes, payments, spending, bank matching and reports, with
country packs for Morocco, the United Kingdom, the United States, France, Spain and China. A confirmed order drafts its
own invoice.

### What the owner sees

| Page | The question it answers |
|---|---|
| **Today** | What needs me now? |
| **Inbox** | Who is waiting, and what would the assistant say? |
| **Customers** | Who are they, and what have we agreed? |
| **Products** | What do I sell, at what price, under which rules? |
| **Books** | What came in, what went out, who owes me? |
| **Reports** | What did the month look like? |
| **Team** | Who works here, and what may each of them do? |
| **Copilot** | Anything, asked in the owner's own words, answered from the business's own records |
| **Settings** | The business, its channels, and how much the assistant does alone |

---

## 2. How it is built

One program. The same build serves the owner's pages and runs the background work, with its queue in the same Postgres.

```
   a customer writes, on WhatsApp, Instagram, Messenger, e-mail or the website
                                    │
                                    ▼
        src/channels ──► src/api/ingress.ts      the message is verified and stored
                                    │
                                    ▼
                          src/pipeline/turn.ts   one turn, from message to decision
                             │             │
                             ▼             ▼
                         src/core     src/retrieval
                    decide · guard ·   what the owner
                         price            taught
                             │
                ┌────────────┴────────────┐
                ▼                         ▼
     a draft for the owner         sent alone, where the
     (approve, edit, skip)         owner has allowed it
                └────────────┬────────────┘
                             ▼
                       src/outbound              the queue, and the one send gate
                             │
                             ▼
                       src/channels              to the customer
```

| Layer | Folder | What it may not do |
|---|---|---|
| Rules | `src/core/` | Read, write, look at the clock or use chance. `npm run boundaries` refuses it |
| Data | `src/db/` | Run a query outside one workspace's transaction |
| Turns | `src/pipeline/` | Send or approve by a second path |
| Sending | `src/outbound/` | Let anything past the gate |
| Channels | `src/channels/` | Decide whether to send |
| Models | `src/llm/` | Be the source of a price or a claim |
| Pages | `src/api/web/` | Call the database from a function that draws |

The full picture is in [docs/architecture/OVERVIEW.md](docs/architecture/OVERVIEW.md), and every decision with its
reasons in [docs/architecture/adr/](docs/architecture/adr/).

---

## 3. The rules that hold it

Tests enforce each of these. Breaking one is a defect, not a design choice.

- **One way to send.** One function decides a send, and one place calls the channel, behind one gate.
- **One way to approve.** Every draft is settled by one service under a lock, so a double tap cannot send twice.
- **One owner of a conversation.** One function says who holds it.
- **No invented numbers.** Every figure on a page is a real count. No scores and no ratings.
- **Archive, never erase.** The running app has no right to delete a row. Erasing a customer who asks is an operator's
  tool, with its own record.
- **The schema only moves forward.** An applied migration is never edited.

### The send gate

Nothing reaches a customer without passing every check, and a check that cannot be answered counts as "no". These are
the main refusals:

| Refusal | Meaning |
|---|---|
| `not_activated` | The owner has not turned messaging on for this channel |
| `not_allowlisted` | In a trial, this customer is not on the list. It binds the owner too |
| `opted_out` | The customer said stop |
| `handed_off` | A person holds this conversation |
| `paused` | Sending alone was taken back, or the workspace is paused |
| `language_not_reviewed` | No native reader has approved the wording that goes out alone in this language |
| `daily_ceiling` | The day's limit is reached |
| `window_closed` | The channel's reply window has passed, so it goes back to the owner |

The whole list is [`src/core/channel/sendGate.ts`](src/core/channel/sendGate.ts).

### One workspace never sees another

Each workspace's rows are separated by Postgres row security, not by a `where` the code has to remember. The app's role
cannot bypass it. At start the program refuses to serve if that role could, or if the database is behind the build.

---

## 4. The repository

| Path | What is there |
|---|---|
| `src/core/` | The rules: decisions, guards, prices, money, Books arithmetic, and every sentence in five languages |
| `src/db/` | Database connection, workspace transactions and shared queries |
| `src/pipeline/` | One customer turn, and the work that runs on a schedule |
| `src/outbound/` | The sending queue and its gate |
| `src/channels/` | One adapter for each place a customer writes from |
| `src/api/web/` | The owner's pages. `app.ts` holds what every route shares; `routes*.ts` hold the routes, one file an area |
| `src/api/site/` | The public site |
| `src/llm/`, `src/retrieval/`, `src/advisor/` | The model clients, the search over what was taught, and Copilot |
| `src/books/`, `src/payments/`, `src/billing/` | Connections to accounting tools, payment links, Nomi's own subscription |
| `src/security/`, `src/net/` | Passwords and sealed credentials; requests to the outside |
| `src/queue/`, `src/worker/` | The background jobs |
| `src/trust/` | The safety scenarios |
| `migrations/` | The schema, one numbered file a change, after `baseline.sql` |
| `prompts/` | The texts the model is given |
| `tests/` | `parity` (rules and pages, no database), `integration` (a real Postgres), `harness` (the safety scenarios), `shops` (the invented shops they and the local demo use) |
| `tests/fixtures/` | Sample data and test-only helpers, including the recording mail transport |
| `tools/` | Local launch scripts, build checks, database seeds and operator commands |
| `backup/` | The nightly backup, a service of its own |
| `integrations/` | The website chat inside a Shopify theme |
| `assets/` | Fonts, icons and the brand mark |
| `docs/` | The documents: architecture, operations, product, guides |

---

## 5. Running it

Use Node 22 and install PostgreSQL locally. Make sure `initdb`, `pg_ctl`, `createdb` and `psql` are on your PATH.

For the university demo, install the dependencies and browser once while online.

```bash
npm ci
npx playwright install chromium
```

Then run `npm run dev` from the project folder. The demo builds a fresh sample workspace on your computer with
customer sending disabled. The server listens only on this computer and ignores the project’s `.env`.
Open **Access-code sign-in** in Terminal and enter the demo login code. If you have a
local demo email, use **Email sign-in** with the separate password printed for this run. Press Control+C to stop the
server and database. Restarting resets the sample data.

For the shop walkthrough, run

```bash
bash tools/demo.sh
```

The script starts a Postgres of its own, migrates it, fills a demo shop, builds, starts the server and walks through
the owner's pages. It prints the address and the sign-in code, and leaves the server running.

By hand:

```bash
export MIGRATE_DATABASE_URL='postgresql://…'   # the admin role
npm run migrate
npm run seed:demo
npm run seed:sandbox
npm run build && npm start
```

Messaging is **off** unless `WHATSAPP_PROVIDER` is set: the owner's pages all work and nothing can leave. The settings
are listed in [docs/operations/env-checklist.md](docs/operations/env-checklist.md). At start the program names any that
is missing or malformed, and never prints a value.

---

## 6. Testing

```bash
npm run check     # types, layer boundaries, documents, unit tests
npm run trust     # the scripted safety scenarios
npm run build
node tools/run-integration-isolated.mjs     # against a Postgres it starts itself
```

GitHub runs all of them on every pull request. A few of the checks are about the product rather than the code:

- **A module is not built until the running program reaches it.** A passing test shows a function works, never that
  anything calls it, so `npm run check` fails on code that only tests reach.
- **A number with nothing to do about it is not drawn.** The owner's pages say what to do, not only how many.
- **Some words are banned from the owner's pages** in every language, so the product speaks as a colleague would and
  not as software.
- **The gate fails closed, and workspaces stay apart.** Both are tested against a real database.

How a change is checked and merged: [docs/operations/CHECKS.md](docs/operations/CHECKS.md).

---

## 7. Deploying

Railway builds `main` when it changes, applies the migrations, and starts the new build only if the database matches it.

```bash
bash tools/verify-remote.sh https://<host> "$OWNER_ACCESS_CODE"
```

That check only reads, so it is safe against production. Before a change to the schema, take a backup: a dump without
its roles file restores with row security on and no policies. See
[docs/operations/DEPLOYMENT.md](docs/operations/DEPLOYMENT.md) and
[docs/operations/BACKUP-RESTORE.md](docs/operations/BACKUP-RESTORE.md).

---

## 8. Where things are written down

| Document | What it answers |
|---|---|
| [docs/product/STATE.md](docs/product/STATE.md) | Where Nomi stands: what is built, what is not proven yet, what waits |
| [PRODUCT.md](PRODUCT.md) | Who the owner is, their devices, their languages |
| [docs/team/rules.md](docs/team/rules.md) | Every product rule in force, numbered, with the tests that hold it |
| [docs/architecture/](docs/architecture/OVERVIEW.md) | How it fits together, the decisions, the design system |
| [docs/operations/](docs/operations/OPS-RUNBOOK.md) | Running it: deploys, backups, monitoring, incidents, going live |
| [docs/guides/](docs/guides/META-CLOUD-API-SETUP.md) | Connecting each channel |
| [docs/INDEX.md](docs/INDEX.md) | Every document, one line each |
| [NOTICE](NOTICE) | Third-party material and its licences |

The icons are Solar by 480 Design (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/; the drawings unchanged), the
fonts Inter, Newsreader, Vazirmatn and Noto (OFL 1.1).
