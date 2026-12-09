# The documents

Five folders, by what a reader comes for.

| Folder | What is in it | Start with |
|---|---|---|
| [architecture/](architecture/) | How Nomi is built and why: the decision records, the design system, the UI patterns, the build checks | [OVERVIEW.md](architecture/OVERVIEW.md), [CONVENTIONS.md](architecture/CONVENTIONS.md), [adr/](architecture/adr/README.md), [DESIGN-SYSTEM.md](architecture/DESIGN-SYSTEM.md), [BUILD-CHECKS.md](architecture/BUILD-CHECKS.md) |
| [operations/](operations/) | Running it: deployment, backups, monitoring, incidents, going live, the launch checklists | [DEPLOYMENT.md](operations/DEPLOYMENT.md), [BACKUP-RESTORE.md](operations/BACKUP-RESTORE.md), [LAUNCH-CHECKLIST.md](operations/LAUNCH-CHECKLIST.md) |
| [product/](product/) | What Nomi is and where it is going: positioning, roadmap, progress, legal, the help articles, the Moroccan chart of accounts | [ROADMAP.md](product/ROADMAP.md), [PROGRESS.md](product/PROGRESS.md), [POSITIONING-INVENTORY.md](product/POSITIONING-INVENTORY.md) |
| [guides/](guides/) | Setting up each channel: Meta, WhatsApp, e-mail, TikTok | [META-CLOUD-API-SETUP.md](guides/META-CLOUD-API-SETUP.md) |
| [history/](history/) | Dated reports, audits and research, and the archive from before Nomi. Kept as written | [archive/](history/archive/README.md) |
| [team/](team/) | The numbered product rules in force, and the record of pull requests | [rules.md](team/rules.md) |

`node tools/check-doc-links.mjs` (part of `npm run check`) holds every link
between documents, and every `docs/` path that code or a test names, to the
tree.

## Where a document went

Until 2026-12-09 most of these files sat directly in `docs/`. Applied
migrations are never edited, so a comment in one may still name the old path:

| Named as | Now at |
|---|---|
| `docs/PHASE-5.md` | `docs/product/PHASE-5.md` |
| `docs/PRACTICE.md` | `docs/architecture/PRACTICE.md` |
| `docs/ADVISOR-MEMORY.md` | `docs/architecture/ADVISOR-MEMORY.md` |
| `docs/IA-PROPOSAL.md` | `docs/architecture/IA-PROPOSAL.md` |
| `docs/TIKTOK-CHANNEL.md` | `docs/guides/TIKTOK-CHANNEL.md` |
| `docs/POSITIONING-INVENTORY.md` | `docs/product/POSITIONING-INVENTORY.md` |
| `docs/DATA-DELETION-RUNBOOK.md` | `docs/operations/DATA-DELETION-RUNBOOK.md` |
| `docs/BACKUP-RESTORE.md` | `docs/operations/BACKUP-RESTORE.md` |
| `docs/cgnc/` | `docs/product/cgnc/` |
| `docs/PRE-LAUNCH.md` | Kept outside the public repository since 2026-10-16 |

Any other file: same name, inside one of the folders above.
