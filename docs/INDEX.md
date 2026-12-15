# Every document, one line each

Written by `node tools/docs-index.mjs --write`; never edit it by hand. Each line is the file's own first heading.
**Long** marks a file too big to read whole: search it for what you need.

Start at [`CLAUDE.md`](../.claude/CLAUDE.md). The folders are explained in [`README.md`](README.md).

## Instructions for working on the code

Read first. Short on purpose; each ends with what to read next.

- [`.claude/CLAUDE.md`](../.claude/CLAUDE.md): Nomi: rules for every session.
- [`.claude/rules/books.md`](../.claude/rules/books.md): Books.
- [`.claude/rules/channels.md`](../.claude/rules/channels.md): src/channels: where customers write from.
- [`.claude/rules/core.md`](../.claude/rules/core.md): src/core: the pure rules.
- [`.claude/rules/db.md`](../.claude/rules/db.md): src/db: every query.
- [`.claude/rules/migrations.md`](../.claude/rules/migrations.md): migrations.
- [`.claude/rules/pipeline.md`](../.claude/rules/pipeline.md): src/pipeline: one customer turn, and the watchers.
- [`.claude/rules/tests.md`](../.claude/rules/tests.md): tests.
- [`.claude/rules/tools.md`](../.claude/rules/tools.md): tools.
- [`.claude/rules/web.md`](../.claude/rules/web.md): src/api/web: the owner's pages.
- [`AGENTS.md`](../AGENTS.md): Nomi: the map of the code.

## The product rules

In force. The index, then one file per area.

- [`docs/team/rules.md`](../docs/team/rules.md): The product rules in force.
- [`docs/team/rules/assistant.md`](../docs/team/rules/assistant.md): Rules: The assistant. **Long** (89 KB).
- [`docs/team/rules/books.md`](../docs/team/rules/books.md): Rules: Books.
- [`docs/team/rules/channels.md`](../docs/team/rules/channels.md): Rules: Channels and alerts.
- [`docs/team/rules/inbox.md`](../docs/team/rules/inbox.md): Rules: Inbox, conversations and customers.
- [`docs/team/rules/money.md`](../docs/team/rules/money.md): Rules: Money, billing, the site and legal.
- [`docs/team/rules/operations.md`](../docs/team/rules/operations.md): Rules: Running it.
- [`docs/team/rules/pages.md`](../docs/team/rules/pages.md): Rules: Pages and design. **Long** (76 KB).
- [`docs/team/rules/products.md`](../docs/team/rules/products.md): Rules: Products, orders and selling.
- [`docs/team/rules/sending.md`](../docs/team/rules/sending.md): Rules: Sending.
- [`docs/team/rules/settings.md`](../docs/team/rules/settings.md): Rules: Settings.
- [`docs/team/rules/words.md`](../docs/team/rules/words.md): Rules: Words and languages.
- [`docs/team/rules/workspaces.md`](../docs/team/rules/workspaces.md): Rules: Workspaces, sign-up and the operator.

## Working notes for the team

Checking and merging, the Mac, the record of pull requests.

- [`docs/team/history.md`](../docs/team/history.md): - Schema: 92 (deployed with #153, 2026-09-30 16:38 UTC); 93 with #159; 94 with K1 (0094 catalogimports); 95 wi.
- [`docs/team/mac.md`](../docs/team/mac.md): Working on the owner's Mac.
- [`docs/team/prs.md`](../docs/team/prs.md): Recent PRs, newest first:.
- [`docs/team/verify.md`](../docs/team/verify.md): Checking and merging: the detail.

## Product

What Nomi is and where it stands.

- [`docs/product/APP-REVIEW-PACK.md`](../docs/product/APP-REVIEW-PACK.md): Meta App Review — the pack (M3).
- [`docs/product/cgnc/README.md`](../docs/product/cgnc/README.md): The CGNC chart, as Nomi holds it.
- [`docs/product/INTUIT-QUESTIONNAIRE.md`](../docs/product/INTUIT-QUESTIONNAIRE.md): Intuit's App Assessment Questionnaire — what it asks, our draft answers, what is missing.
- [`docs/product/kb/01-first-ten-minutes.md`](../docs/product/kb/01-first-ten-minutes.md): 前10分钟：从注册到第一条回复.
- [`docs/product/kb/02-connect-whatsapp.md`](../docs/product/kb/02-connect-whatsapp.md): 连接 WhatsApp.
- [`docs/product/kb/03-approve-edit-skip.md`](../docs/product/kb/03-approve-edit-skip.md): 审批：发送、改、不用回.
- [`docs/product/kb/04-catalog-import.md`](../docs/product/kb/04-catalog-import.md): 让助手认识你的产品：怎么加都行.
- [`docs/product/kb/05-night-shift.md`](../docs/product/kb/05-night-shift.md): 你不在的时候.
- [`docs/product/kb/06-promotion-revoke.md`](../docs/product/kb/06-promotion-revoke.md): 晋升和收回：放权你说了算.
- [`docs/product/kb/07-mistakes-repair.md`](../docs/product/kb/07-mistakes-repair.md): 助手出错了怎么办：修复是怎么运作的.
- [`docs/product/kb/08-pricing-billing.md`](../docs/product/kb/08-pricing-billing.md): 价格、付款和发票.
- [`docs/product/kb/09-data-export.md`](../docs/product/kb/09-data-export.md): 你的数据：导出、删除、带走.
- [`docs/product/kb/10-buyer-privacy.md`](../docs/product/kb/10-buyer-privacy.md): 客户会知道在跟谁聊吗.
- [`docs/product/LEARNING-PLAN.md`](../docs/product/LEARNING-PLAN.md): 30-day learning plan — no new features, maximum evidence.
- [`docs/product/LEGAL.md`](../docs/product/LEGAL.md): The legal pages, and what they oblige the operator to do.
- [`docs/product/NATIVE-REVIEW-UI.md`](../docs/product/NATIVE-REVIEW-UI.md): Native review — reworded UI strings (zh, ar). **Long** (819 KB).
- [`docs/product/POSITIONING-INVENTORY.md`](../docs/product/POSITIONING-INVENTORY.md): Positioning inventory: words that assume export trade. **Long** (82 KB).
- [`docs/product/STATE.md`](../docs/product/STATE.md): Where Nomi stands.

## Architecture

How it is built and why.

- [`docs/architecture/A1-EXACT-MONEY.md`](../docs/architecture/A1-EXACT-MONEY.md): A1 · Exact money — the migration notes.
- [`docs/architecture/adr/0001-extract-core-from-n8n.md`](../docs/architecture/adr/0001-extract-core-from-n8n.md): ADR-001 — Core Runtime: extract the engine from n8n.
- [`docs/architecture/adr/0002-repository-and-service-boundaries.md`](../docs/architecture/adr/0002-repository-and-service-boundaries.md): ADR-0002 — Repository layout & service boundaries.
- [`docs/architecture/adr/0003-domain-model-and-typed-state.md`](../docs/architecture/adr/0003-domain-model-and-typed-state.md): ADR-0003 — Domain model & typed conversation state.
- [`docs/architecture/adr/0004-queues-and-execution-model.md`](../docs/architecture/adr/0004-queues-and-execution-model.md): ADR-0004 — Queues & execution model.
- [`docs/architecture/adr/0005-multi-tenancy-and-rls.md`](../docs/architecture/adr/0005-multi-tenancy-and-rls.md): ADR-0005 — Multi-tenancy enforced at the database.
- [`docs/architecture/adr/0006-deterministic-commercial-engine.md`](../docs/architecture/adr/0006-deterministic-commercial-engine.md): ADR-0006 — The deterministic commercial engine.
- [`docs/architecture/adr/0007-database-migrations.md`](../docs/architecture/adr/0007-database-migrations.md): ADR-0007 — Database migration strategy.
- [`docs/architecture/adr/0008-owner-surface-i18n.md`](../docs/architecture/adr/0008-owner-surface-i18n.md): ADR-0008 — Owner-surface internationalization (en / zh / ar).
- [`docs/architecture/adr/0009-shadow-run-cutover-rollback.md`](../docs/architecture/adr/0009-shadow-run-cutover-rollback.md): ADR-0009 — Shadow-run, cutover & rollback.
- [`docs/architecture/adr/0010-open-questions.md`](../docs/architecture/adr/0010-open-questions.md): ADR-0010 — Answers to the open architecture questions.
- [`docs/architecture/adr/0011-sales-operations-design.md`](../docs/architecture/adr/0011-sales-operations-design.md): ADR-0011 — Sales operations: follow-ups, handoff, metrics, dashboard.
- [`docs/architecture/adr/0012-external-review-response.md`](../docs/architecture/adr/0012-external-review-response.md): ADR-0012 — Response to the external architecture review ("Replacing n8n with a Self-Hosted YiwuFlow Platform").
- [`docs/architecture/adr/0013-testing-strategy.md`](../docs/architecture/adr/0013-testing-strategy.md): ADR-0013 — Testing strategy.
- [`docs/architecture/adr/README.md`](../docs/architecture/adr/README.md): Architecture Decision Records.
- [`docs/architecture/ADVISOR-GROUNDING.md`](../docs/architecture/ADVISOR-GROUNDING.md): The advisor's grounding: design for approval.
- [`docs/architecture/ADVISOR-MEMORY.md`](../docs/architecture/ADVISOR-MEMORY.md): The advisor's memory: the plan, as decided.
- [`docs/architecture/ASSUMPTIONS.md`](../docs/architecture/ASSUMPTIONS.md): Assumptions Register — what breaks when real buyers arrive.
- [`docs/architecture/BUILD-CHECKS.md`](../docs/architecture/BUILD-CHECKS.md): Build checks (jury fixes, A3).
- [`docs/architecture/CONVENTIONS.md`](../docs/architecture/CONVENTIONS.md): Conventions and traps.
- [`docs/architecture/DESIGN-AS-SHIPPED.md`](../docs/architecture/DESIGN-AS-SHIPPED.md): Nomi's design system, as shipped.
- [`docs/architecture/DESIGN-SYSTEM.md`](../docs/architecture/DESIGN-SYSTEM.md): Nomi design system.
- [`docs/architecture/EVALS.md`](../docs/architecture/EVALS.md): Evaluation Framework.
- [`docs/architecture/IA-PROPOSAL.md`](../docs/architecture/IA-PROPOSAL.md): Where things live — a proposal.
- [`docs/architecture/MESSAGING-POLICY.md`](../docs/architecture/MESSAGING-POLICY.md): Messaging policy: what every send obeys, and the audit of 2026-10-10.
- [`docs/architecture/MOTION-TRUTH.md`](../docs/architecture/MOTION-TRUTH.md): Motion: what actually moves when Nomi is used.
- [`docs/architecture/OVERVIEW.md`](../docs/architecture/OVERVIEW.md): Architecture overview.
- [`docs/architecture/PRACTICE.md`](../docs/architecture/PRACTICE.md): Practice, per workspace.
- [`docs/architecture/PRODUCT-CODE-CHECK.md`](../docs/architecture/PRODUCT-CODE-CHECK.md): The product-code check — what it is, what it has done, and whether codes can pass.
- [`docs/architecture/PROFORMA-LINK.md`](../docs/architecture/PROFORMA-LINK.md): The proforma link (Phase 2c, migration 0151).
- [`docs/architecture/TRUST-EMPLOYEE-DESIGN.md`](../docs/architecture/TRUST-EMPLOYEE-DESIGN.md): The Digital Employee — trust design, round two.
- [`docs/architecture/TYPE-ICONS-TRUTH.md`](../docs/architecture/TYPE-ICONS-TRUTH.md): Type and icons: what actually renders.
- [`docs/architecture/UI-PATTERNS.md`](../docs/architecture/UI-PATTERNS.md): UI patterns.

## Operations

Running it: deploys, backups, incidents, going live.

- [`docs/operations/BACKUP-RESTORE.md`](../docs/operations/BACKUP-RESTORE.md): Backup & Restore (M17.4).
- [`docs/operations/CAPABILITY-SWEEP.md`](../docs/operations/CAPABILITY-SWEEP.md): Does the kind of reply depend on the buyer's language?.
- [`docs/operations/DATA-DELETION-RUNBOOK.md`](../docs/operations/DATA-DELETION-RUNBOOK.md): Deleting someone's data.
- [`docs/operations/DEMO-SCRIPT.md`](../docs/operations/DEMO-SCRIPT.md): M4 — The Cold Demo (义乌宏发日用品厂, demo company).
- [`docs/operations/DEPLOY-DRIFT.md`](../docs/operations/DEPLOY-DRIFT.md): The outside deploy watcher.
- [`docs/operations/DEPLOYMENT.md`](../docs/operations/DEPLOYMENT.md): Deployment (M17.1).
- [`docs/operations/env-checklist.md`](../docs/operations/env-checklist.md): Environment variables.
- [`docs/operations/FACTORY-PROVISIONING.md`](../docs/operations/FACTORY-PROVISIONING.md): Provisioning a factory (M17.5).
- [`docs/operations/FIRST-CUSTOMER.md`](../docs/operations/FIRST-CUSTOMER.md): The First-Customer Experiment.
- [`docs/operations/GATE-A-KIT.md`](../docs/operations/GATE-A-KIT.md): Gate A — the pilot kit.
- [`docs/operations/GO-LIVE.md`](../docs/operations/GO-LIVE.md): Go-Live: switching WhatsApp on (M17.2).
- [`docs/operations/INCIDENT-PLAYBOOK.md`](../docs/operations/INCIDENT-PLAYBOOK.md): Incident Playbook.
- [`docs/operations/LAUNCH-ACCEPTANCE.md`](../docs/operations/LAUNCH-ACCEPTANCE.md): The launch acceptance test (G8).
- [`docs/operations/LAUNCH-CHECKLIST.md`](../docs/operations/LAUNCH-CHECKLIST.md): Launch checklist.
- [`docs/operations/LIVE-VERIFICATION.md`](../docs/operations/LIVE-VERIFICATION.md): Live verification — WhatsApp, on the path Nomi runs.
- [`docs/operations/MONITORING.md`](../docs/operations/MONITORING.md): Monitoring — how you hear that something is wrong.
- [`docs/operations/ONBOARDING-RUNBOOK.md`](../docs/operations/ONBOARDING-RUNBOOK.md): First-Customer Onboarding Runbook.
- [`docs/operations/OPS-RUNBOOK.md`](../docs/operations/OPS-RUNBOOK.md): Ops Runbook (M8).
- [`docs/operations/SECRET-ROTATION.md`](../docs/operations/SECRET-ROTATION.md): Secret Rotation Runbook (M10.1).
- [`docs/operations/SITE-DNS.md`](../docs/operations/SITE-DNS.md): nomidoes.com — putting the site live.
- [`docs/operations/stranger-sessions/RECORD-SHEET.md`](../docs/operations/stranger-sessions/RECORD-SHEET.md): Record sheet — one per person, one page.
- [`docs/operations/stranger-sessions/RECRUITING-KIT.md`](../docs/operations/stranger-sessions/RECRUITING-KIT.md): Stranger sessions — the recruiting kit (jury fix L5).
- [`docs/operations/USABILITY-SCRIPT.md`](../docs/operations/USABILITY-SCRIPT.md): Usability script — the stranger sessions.

## Guides

Setting up each channel.

- [`docs/guides/EMAIL-SETUP.md`](../docs/guides/EMAIL-SETUP.md): E-mail setup — from nothing to her first follow-up.
- [`docs/guides/META-CLOUD-API-SETUP.md`](../docs/guides/META-CLOUD-API-SETUP.md): Meta WhatsApp Cloud API Setup (Gate A pilot).
- [`docs/guides/META-SOCIAL-SETUP.md`](../docs/guides/META-SOCIAL-SETUP.md): Instagram and Messenger on Meta — the checklist that actually delivered.
- [`docs/guides/TIKTOK-CHANNEL.md`](../docs/guides/TIKTOK-CHANNEL.md): TikTok — the channel plan (PLAN ONLY, nothing built).
- [`docs/guides/WABA-RUNBOOK.md`](../docs/guides/WABA-RUNBOOK.md): WABA Operational Runbook.

## Elsewhere in the repository

Notes that sit beside the code they describe.

- [`.claude/skills/run-nomi/SKILL.md`](../.claude/skills/run-nomi/SKILL.md): Prerequisites.
- [`assets/brand/README.md`](../assets/brand/README.md): Brand assets.
- [`assets/vendor/thinking-orbs/0.3.2/README.md`](../assets/vendor/thinking-orbs/0.3.2/README.md): thinking-orbs 0.3.2: the drawing core only.
- [`backup/README.md`](../backup/README.md): The scheduled backup.
- [`docs/README.md`](../docs/README.md): The documents.
- [`integrations/shopify-theme/README.md`](../integrations/shopify-theme/README.md): The website chat's Shopify theme app embed (rule 182).
- [`PRODUCT.md`](../PRODUCT.md): Product.
- [`README.md`](../README.md): Nomi.
