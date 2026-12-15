# The documents

Four folders, by what a reader comes for. Every file, one line each: [INDEX.md](INDEX.md). The instructions for working
on the code are a separate set that starts at [`CLAUDE.md`](../.claude/CLAUDE.md) and [`AGENTS.md`](../AGENTS.md);
[`team/`](team/) belongs to it.

| Folder | What is in it | Start with |
|---|---|---|
| [architecture/](architecture/) | How Nomi is built and why: the decision records, the design system (as designed, and as shipped), the UI patterns, the build checks | [OVERVIEW.md](architecture/OVERVIEW.md), [CONVENTIONS.md](architecture/CONVENTIONS.md), [adr/](architecture/adr/README.md), [DESIGN-SYSTEM.md](architecture/DESIGN-SYSTEM.md), [DESIGN-AS-SHIPPED.md](architecture/DESIGN-AS-SHIPPED.md), [BUILD-CHECKS.md](architecture/BUILD-CHECKS.md) |
| [operations/](operations/) | Running it: deployment, backups, monitoring, incidents, going live, the launch checklists | [DEPLOYMENT.md](operations/DEPLOYMENT.md), [BACKUP-RESTORE.md](operations/BACKUP-RESTORE.md), [LAUNCH-CHECKLIST.md](operations/LAUNCH-CHECKLIST.md) |
| [product/](product/) | What Nomi is and where it stands: the one-page state, positioning, legal, the help articles, the Moroccan chart of accounts | [STATE.md](product/STATE.md), [POSITIONING-INVENTORY.md](product/POSITIONING-INVENTORY.md) |
| [guides/](guides/) | Setting up each channel: Meta, WhatsApp, e-mail, TikTok | [META-CLOUD-API-SETUP.md](guides/META-CLOUD-API-SETUP.md) |
| [team/](team/) | Not Nomi's documents but the instructions for whoever works on it: the numbered product rules (an index, and a file per area), checking and merging, the record of pull requests | [rules.md](team/rules.md), [verify.md](team/verify.md) |

`node tools/check-doc-links.mjs` (part of `npm run check`) holds every link
between documents, and every `docs/` path that code or a test names, to the
tree.

## Where a document went

Until 2026-12-09 most of these files sat directly in `docs/`. Applied
migrations are never edited, so a comment in one may still name the old path:

| Named as | Now at |
|---|---|
| `docs/PRACTICE.md` | `docs/architecture/PRACTICE.md` |
| `docs/ADVISOR-MEMORY.md` | `docs/architecture/ADVISOR-MEMORY.md` |
| `docs/IA-PROPOSAL.md` | `docs/architecture/IA-PROPOSAL.md` |
| `docs/TIKTOK-CHANNEL.md` | `docs/guides/TIKTOK-CHANNEL.md` |
| `docs/POSITIONING-INVENTORY.md` | `docs/product/POSITIONING-INVENTORY.md` |
| `docs/DATA-DELETION-RUNBOOK.md` | `docs/operations/DATA-DELETION-RUNBOOK.md` |
| `docs/BACKUP-RESTORE.md` | `docs/operations/BACKUP-RESTORE.md` |
| `docs/cgnc/` | `docs/product/cgnc/` |
| `PROGRESS.md`, `ROADMAP.md`, `PHASE-5.md`, `JURY-FIXES.md` (in `docs/`, `docs/product/` or `docs/history/`) | Removed on 2026-12-09, the owner's order: the running logs of the build. [`product/STATE.md`](product/STATE.md) is their one page. Code and tests still cite their sections by name; the last text is in git: `git show c1f3fa4:docs/history/PHASE-5.md` |
| `docs/PRE-LAUNCH.md` | Kept outside the public repository since 2026-10-16 |

| `docs/history/` and `docs/architecture/design/` (the dated audits, reports and design rounds), `docs/product/TRUST-PLAYBOOK.md`, `TRUST-PSYCHOLOGY.md`, `GTM-READINESS.md`, `PLAN-OWN-POWER.md`, `PLAN-ACCOUNTS-TEAM-ASSISTANTS.md`, `UI-PASS-CANDIDATES.md` | Removed on 2026-12-16, the owner's order, at the end of V1: records, not instructions. A comment that gives its source may still name one; read it from git: `git show 59142c7f:docs/history/UI-AUDIT.md`. One was still true and was kept: `design/ui-correction/DESIGN-SYSTEM.md` is [`architecture/DESIGN-AS-SHIPPED.md`](architecture/DESIGN-AS-SHIPPED.md) |

Any other file: same name, inside one of the folders above.
