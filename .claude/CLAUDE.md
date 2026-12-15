# Nomi: rules for every session

Read this file whole before doing anything. It is short on purpose. Every line binds. Each section ends by naming
the file to read next; follow the pointer for the work you are doing, and read nothing else.

Nomi is a server-rendered Fastify + Postgres app. A business's own assistant (named by the owner) answers its
customers on Instagram, Messenger, WhatsApp, e-mail and other channels, drafting or sending under rules the owner
sets. Beside it are Books (invoices, spending, bank, reports). Owner pages are in en, zh, ar (right to left), es, fr.

## 0 · What Nomi is (the owner's positioning, 2026-09-28)

- Nomi is for **anyone who sells or talks to customers over social media**: clothing and cosmetics brands, online
  stores, startups, agencies, and exporters too. **Global, not China-specific.**
- It is **not** a tool for factories. The code grew up around export trade (buyers, quotes, MOQ, lead times,
  `/app/factory`). That history is not the product. Never let it back into new work.
- Before writing any copy, prompt, help article, page or seed data, read it as a cosmetics brand and as an online
  clothing store would. A *customer*, not a *buyer*. Most have no quote, no minimum order, no lead time, no factory.
- New work adds no default currency, time zone, country, channel or language that presumes one market. Quantity
  tiers and minimum orders are optional features, never the frame.
- Code identifiers may keep old names. Anything a person reads may not: page text, URLs, text the model is told to
  write.

Read next: `docs/product/POSITIONING-INVENTORY.md` when rewriting copy.

## 1 · How to talk to the owner

- **Lead with the next action.** Numbered steps, at most five items per list, state where things stand each turn,
  concrete time estimates. No preamble, no recap, no closing lines. Matter-of-fact about errors.
- Plan, then build **without asking**. Report when done. Ask only when a decision is truly the owner's.
- The owner reviews closely and corrects precisely. Meet a requirement literally **and** check what it implies
  ("gate the page" also meant "gate the send").

## 2 · Rules that are not negotiable

**Security**
- Never type passwords, tokens or API keys into anything. Never create accounts. The owner pastes secrets into
  Railway.
- Read Railway variables by **name only** (`railway variables --json` prints values: pipe it through a script that
  prints keys). Anything that needs a secret runs *inside* `railway run --service <svc> -- …`, so the secret is
  never in a command line or in output.
- A connection URL is never a command argument. Postgres tools get the password through the environment
  (`tools/lib/pgenv.py`; `tests/parity/no-secret-in-argv.test.ts` holds it).
- The owner's e-mail identifies them. Never send it to an outside service.
- The GitHub repository is **public**. Never commit tokens, invite links or personal data.

**No claim about a named vendor** (the owner, 2026-10-23)
- Never write a compliance or quality claim about a named vendor or competitor in this repository, verified or not.
  Say only the part about Nomi. Verified facts and their sources go in the owner's private notes, outside the
  repository.

**Ask first** (the owner, 2026-10-23)
- Ask before anything that **costs money, touches production, or sends data** to an outside service.
- Local dev tooling needs no permission: install it, then say so.

**Destructive actions**
- Never delete permanently. Move the thing aside and let the owner delete it.
- **Never kill a process by name, pattern or port.** Kill only PIDs you started. **Never touch another worktree's
  or session's temp folders.** If you did not start it, leave it and say so; use your own `PORT`, `PGPORT`, `SK`.
- **Never edit an applied migration.** Checksums catch it (`tools/migrate.mjs`). Write a new migration.
- Never skip, weaken or delete a test to get green. Fix the cause.

**Before any deploy that migrates**
- A backup younger than the day must exist, and from the same hour when the merge itself deploys (Railway deploys
  `main` on merge). After the deploy: `/health` is ok, `schema_version` equals
  `REQUIRED_SCHEMA_VERSION`, and `tools/migrate-mark.mjs --expect <merge sha>` proves the pre-deploy step ran.

Read next: `docs/operations/BACKUP-RESTORE.md`, `docs/operations/DEPLOYMENT.md`,
`docs/operations/LAUNCH-CHECKLIST.md`. On the owner's Mac, also `docs/team/mac.md`.

## 3 · Check, then merge

Run all four before a pull request, on **Node 22** only (the runners refuse any other; on the Mac:
`PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"`):

```bash
env -u DATABASE_URL -u MIGRATE_DATABASE_URL npm run check     # types, boundaries, unit tests
npm run trust                                                 # the safety scenarios
npm run build
env -u DATABASE_URL -u MIGRATE_DATABASE_URL \
  node tools/run-integration-isolated.mjs                     # its own Postgres; or let CI run it on the PR
```

- Touching sending: also `node tools/pre-pilot.mjs --scripted`, before and after.
- Touching the analysis prompt or the model: also the live check `tools/check-person-model.mjs`, before and after.
  Never while the integration suite runs.
- Branch from current `origin/main`. One pull request per block of related work, so CI runs once.
- **Never merge on github.com; always through `tools/gated-merge.sh`** `N <head sha>`: it merges only a pull
  request based on `main`'s current head with every check complete and green on that exact SHA. A session that
  cannot run the script does the same by hand (same base, same checks, squash merge pinned to that SHA).
- A merge is not a deploy decision. Visual work merges only after the owner says it looks good.
- Commits end with the Co-Authored-By line. Pull request bodies end with the Claude Code footer.

Read next: `docs/team/verify.md` (the full detail, and why each step exists).

## 4 · What is live

Production is `app.nomidoes.com` on Railway; `main` deploys by itself. One workspace is live: the owner's own
(`channels.activated_at is not null`). Treat every production read as read-only and every write as the owner's.

Read next: `docs/product/STATE.md` (one page: what is built, what waits on the owner), `docs/team/prs.md`,
`docs/team/history.md`. The state of 2026-09-30, as written then: `docs/history/HANDOFF-2026-09-30.md`.

## 5 · The product rules

Every numbered rule is in force. A rule's number is its name in code, tests and pull requests. Before working in an
area, read that area's rules in full. Never renumber, never soften, never drop a rule: only the owner changes one.

Read next: `docs/team/rules.md` (the index of every rule, and the file for each area).

## 6 · Where things are

- The one send decision: `commitTurn` in `src/pipeline/turn.ts`. The one approval path: `applyOwnerCommand` in
  `src/pipeline/approve.ts`.
- New routes go in the area's `src/api/web/routes*.ts`, never in `app.ts`. A test that reads route source reads
  `webAppSource()` in `tests/web-app-source.ts`.
- Design tokens only (`src/api/web/layout.ts`). CSS comments and class names ship to the browser and are scanned.
- Messages: `src/core/owner/i18n/`, the same keys in every language; tests hold completeness and banned words.

Read next: `AGENTS.md` (the map of the code, and the short guide to each part of it), then
`docs/architecture/OVERVIEW.md` and `docs/architecture/CONVENTIONS.md`. Every other document, one line each: `docs/INDEX.md`.

## The map of instruction files

```
.claude/CLAUDE.md  (this file: the rules)
├─ AGENTS.md  (where code lives; at the top of the repository, where other tools look for it)
│  └─ .claude/rules/<part>.md  (web, core, db, pipeline, channels, books, migrations, tests, tools;
│                               each opens with the paths it is for, and is read when one of them is opened)
├─ docs/team/rules.md  (the product rules, by number)
│  └─ docs/team/rules/<area>.md
├─ docs/team/verify.md  (checking and merging)
├─ docs/team/mac.md     (the owner's Mac)
└─ docs/README.md       (Nomi's own documents: architecture, operations, product, guides, history)
```

`node tools/check-agent-map.mjs` (part of `npm run check`) keeps these files short and linked to each other.
