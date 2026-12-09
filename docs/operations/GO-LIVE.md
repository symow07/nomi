# Go-Live: switching WhatsApp on (M17.2)

Everything up to this point is **preparation** — Nomi currently runs with
`WHATSAPP_PROVIDER=disabled`, so no webhook is mounted and no message can be
sent or received. This document is the one deliberate step that changes that,
and how to undo it.

> **Nothing in the product performs this switch.** The readiness page reports
> what is missing; flipping the provider is a human decision made in the host's
> environment settings.

## Before you start

Confirm on `/app/onboarding` (owner login required):

- **Pilot readiness** — the before-launch checklist is ✓ (system-verified items
  and your own confirmations).
- **Practice before launch** — the rehearsal has been done at least once, so you
  have taken over a conversation, replied as yourself, and handed it back.
- **WhatsApp setup** — every credential shows ✓ *Set*.

The page shows only whether each credential is **set and correctly shaped** — it
never displays a value, and reading it contacts nobody.

### Rehearse the twelve, first

Before any of the above, run the pre-pilot walkthrough against a private copy of
the demo factory:

```bash
DATABASE_URL=… MIGRATE_DATABASE_URL=… npm run pre-pilot          # scripted replies
DATABASE_URL=… MIGRATE_DATABASE_URL=… npm run pre-pilot -- --live  # the real model writes them
```

It boots the real composition (`buildProduction`, the real ingress, worker, send
gate and owner routes) with the WhatsApp simulator in place of Meta, and drives
the twelve things a buyer can do on day one: a voice note, a photo, a sticker, a
PDF, a quote inside a closure, a price that contradicts one already given, a
discount past her ask-me line, a word she forbade, a reply that fails her rules
twice, a confirmed order followed by "where is my order?", two buyers with
different reply windows, and a number that is not on her list. Every scenario
must pass. The rendered conversation pages are kept in `pre-pilot/` for reading.

Two things it will not tell you: media CONTENT is simulated (the voice note and
the photo are stand-ins), and two scenarios force the reply text on purpose,
because a model cannot be asked to break a rule on cue.

## Credentials

Set these in the host environment (Railway → Variables). They are read at boot;
the app never stores them in the database.

The left column is what the **owner page** calls each item; the middle is the
env var to set. (The UI uses owner language — implementation vocabulary is
banned there by an ADR-0008 test — so the mapping is written down here instead.)

| Shown as | Env var | Shape |
|---|---|---|
| Access key | `META_WHATSAPP_ACCESS_TOKEN` | ≥ 20 chars |
| WhatsApp number id | `META_WHATSAPP_PHONE_NUMBER_ID` | digits, ≥ 5 |
| Business account id | `META_WHATSAPP_BUSINESS_ACCOUNT_ID` | digits, ≥ 5 |
| App secret | `META_APP_SECRET` | ≥ 16 chars |
| Callback password | `WEBHOOK_VERIFY_TOKEN` | ≥ 16 chars (you choose it) |
| Connection version | `META_GRAPH_API_VERSION` | e.g. `v23.0` |

These shapes are defined once, in `src/core/channel/metaReadiness.ts`, and are
used by **both** the readiness page and the fail-closed boot check — so the page
cannot say "ready" for a value the app would refuse to start with.

Setup of the Meta app itself (numbers, permissions, test recipients) is covered
in `META-CLOUD-API-SETUP.md`.

## The switch

> **M18 changed the order.** Two things now happen before the provider flip:
> the **security gate** (`M18-ACTIVATION-GATE.md` — rotate the compromised
> setup credentials; `activate()` refuses without the confirmation) and the
> **pilot allowlist** (`FIRST-FACTORY-WORKFLOW.md` §5 — add your own phone
> first). While the channel is in pilot mode, outbound reaches only listed
> numbers; everything else is refused at send time, canceled, and audited.
> `pilot_mode` defaults to **true**, so this holds whether or not you set it.

0. **Pass the security gate and add the allowlist** — your own number alone, to
   begin with.
1. **Set the credentials** (above) and redeploy. The provider is still
   `disabled`, so nothing changes yet — this only makes the readiness page ✓.
2. **Verify the deployment is healthy** before turning messaging on:
   ```bash
   bash .claude/skills/run-nomi/verify-remote.sh https://<host> "$OWNER_ACCESS_CODE"
   ```
   While messaging is disabled this asserts `/webhook/whatsapp` is **404**.
3. **Flip the provider**: set `WHATSAPP_PROVIDER=meta` and redeploy. The webhook
   routes now mount. `/health` reports `"provider":"active"`.
4. **Register the webhook with Meta** — callback URL
   `https://<host>/webhook/whatsapp`, verify token = `WEBHOOK_VERIFY_TOKEN`.
   Meta issues a `GET` handshake; the app echoes the challenge only when the
   token matches.
5. **Connect the number** in the Command Center: `/app/channels` →
   **Connect this number** (the owner does this). It records the number set in
   `META_WHATSAPP_PHONE_NUMBER_ID` as this factory's, which is how an incoming
   message finds its factory. **Until this step, every message a buyer sends is
   acknowledged to Meta and dropped** — the webhook answers 200 and nothing is
   processed, so a test message from your phone will simply never appear. (G3,
   2026-09-10: before then nothing in the product could do this at all.)
   Connecting lets messages in; she still sends nothing. Then **activate** the
   pilot. Activation refuses unless readiness is complete, the allowlist is
   non-empty, and secrets are confirmed rotated — and it leaves pilot mode ON,
   because activation starts a controlled pilot rather than ending one.
6. **First contact — with your own number, not a customer's.** Send a WhatsApp
   message *to* the business number from your own phone and confirm:
   - it appears in `/app/inbox`
   - the employee's reply is held as a **draft** (draft-first is the default;
     nothing auto-sends until you grant a capability)
   - approving it delivers the message
7. **Watch the first real conversations.** `/app` (Operations Home) shows what
   needs you; `/app/onboarding` shows what the employee did.

## Reachability is verified here, not in code

The readiness check is deliberately offline: it validates shape only. Whether
the token is *accepted by Meta* is proven by step 4 (the handshake succeeds) and
step 6 (a real message round-trips). There is no automated probe against Meta —
adding one would mean live traffic, which is exactly what preparation must not do.

## Rollback

**The channel is the switch — reach for it before rolling back the app.**

| Situation | Action | Effect |
|---|---|---|
| Replies are wrong / buyer is upset | `/app/inbox` → **Take over** on that conversation | The employee goes silent there immediately; you reply as yourself |
| Something is broadly wrong | `/app/channels` → **Disconnect**, or `deactivate()` | `channels.status='disconnected'`; queued employee messages are **canceled at send time**, not delivered. The allowlist and all history survive — reconnecting resumes |
| A specific buyer must stop being reached | archive them from the allowlist | that number is refused at send time from the next message on |
| Full stop | Set `WHATSAPP_PROVIDER=disabled`, redeploy | Webhook unmounts; inbound stops being accepted |
| Bad build | Redeploy the previous commit (see `DEPLOYMENT.md`) | Schema is additive, so an older build runs against the newer schema |

Disconnecting is **not** destructive: no conversation, message, or draft is
deleted, and `/app/channels` → **Reconnect** resumes. The suppression happens in
the outbound worker's send gate, so a message already queued but not yet sent is
canceled rather than delivered late.

After any rollback, note what happened in `INCIDENT-PLAYBOOK.md`.

## What does not change at go-live

- **Draft-first stays the default.** Turning messaging on does not grant the
  employee permission to send on its own; capabilities are promoted deliberately
  in `/app/employee`.
- **The guards stay on.** Price floors, unauthorised-claim blocking, and handoff
  on a request for a human behave exactly as they did in the sandbox — the
  sandbox runs the same engine.
- **The sandbox stays isolated.** It has no channel credential and cannot send.

## Opening the first cohort of strangers (G8)

Separate from the WhatsApp switch above: cohort 1 is Instagram and Messenger,
drafts only, operator-assisted (decision 34). `docs/operations/FACTORY-PROVISIONING.md`
("The first cohort") says what each control does.

**Cohort 1a — invitation only, before Meta's approval.**

1. A backup younger than the day; the migrations deployed; `/health` ok.
2. In Railway (by name; values pasted by the owner): `SIGNUP_MODE=invite`,
   `SIGNUP_CAP=20`, the installation's sender set (sign-up codes and alerts),
   `META_APP_REVIEW` unset (Channels says Nomi is being reviewed). Optional:
   `VAPID_*` for phone alerts. `EU_UK_SIGNUP` stays unset (businesses in the
   EU, the EEA and the UK wait at sign-up) until LAUNCH-CHECKLIST's counsel
   line is cleared; then `EU_UK_SIGNUP=open`.
3. One invitation per business: `tools/invite-factory.mjs`. Agencies: at most
   two, one client workspace each.
4. Every day: read each sign-up e-mail and the 07:15 UTC list; act with
   `tools/workspaces.mjs`, `tools/ops-flags.mjs`, `tools/suspend-workspace.mjs`.

**Cohort 1b — real customers, the day App Review approves (M4).**

1. Set `META_APP_REVIEW=approved:<YYYY-MM-DD>`. Owners on the default
   notification way (Notifications, 0124) then hear of an order waiting and a
   customer handed over by WhatsApp at their alert number, where a channel is
   live; e-mail stays the fallback. No template or App Review step is part of it.
2. Run the launch acceptance test on production (`docs/operations/LAUNCH-ACCEPTANCE.md`)
   and check it with `tools/acceptance-check.mjs`. 1b opens when it passes.
3. Watch `tools/workspaces.mjs --funnel` against decision 33's exit criteria;
   they gate cohort 2 and any rise of `SIGNUP_CAP`.

**In an incident:** `tools/ops-flags.mjs --set connections_off --all` stops new
connections at once; `--set global_silence` silences the assistant;
`tools/suspend-workspace.mjs` takes one workspace out completely
(`docs/operations/INCIDENT-PLAYBOOK.md`).

## Opening sign-up to anyone (Phase 1)

Built and tested (#314, #315; 0148, 0149); **not switched on.** The owner's hard order (the roadmap of
2026-10-13): open waits until a real card has gone through Stripe and the portal-cancellation check is done, and
both wait on the LLC. Nothing below is run before the owner says go.

**What open sign-up does** (`docs/product/LEGAL.md`, "Sign-up abuse check"): every form is scored on what it shares with
the workspaces signed up in the last 180 days — the same browser (a sign-up cookie), the same browser fingerprint
on the same network, the same network, the same mailbox (dots and "+tags" set aside), a throwaway mailbox — and
on a day's attempts (`src/core/owner/signupRisk.ts`). Low gets the installation's free trial; medium is asked for a
card before its first channel and has no free trial, and is told so on its first page; high is refused, in plain
words, with the legal contact to reach a person. An invitation vouches: an invited sign-up is never refused.

**The rule this rests on** (the owner, 2026-10-13): **nothing public may say "we" before a real customer can sign
up, and no real customer can sign up before the LLC.** So the pages' "we" is rewritten in ONE pass, at step 1
below — never earlier, or it is done twice.

**Before the switch** (each the owner's, in this order):

1. The LLC exists. Then, in one pass, one PR:
   - `OPERATOR` in `src/core/legal/operator.ts` gets the LLC's legal name and postal address (both, in one commit;
     until then no page names anybody);
   - the copyright agent's details go on the pages (`PRE-LAUNCH.md` (kept outside the repo since 2026-10-16) item 8);
   - every public line that says "we", "us" or "our" is rewritten to name the company or to say nothing of
     itself — about 76 English lines on 2026-10-13, in all five languages (the legal pages, the site, import,
     refusals, errors): `grep -inE "\b(we|us|our)\b"` over the catalogue's English block finds them;
   - the zh/ar/es/fr rewrites go on `docs/product/NATIVE-REVIEW-UI.md`.
2. A real card has gone through Stripe, and cancelling from Stripe's customer portal was checked end to end.
3. The plans are set from Stripe's prices (`tools/billing.mjs plan-set …`) — pricing is the owner's.
4. The free trial, if any: `tools/billing.mjs trial-default <days|off>` — the owner's. Unset, nobody has one.
5. Whether every workspace needs a card before its first channel: `tools/ops-flags.mjs --set billing_required --all`
   — the owner's. Medium sign-ups need one either way.

**The switch:**

1. A backup younger than the day; schema at least 149; `/health` ok.
2. In Railway, by name (values pasted by the owner): the installation's sender (without it open reads as
   closed), `BOT_CHECK_PROVIDER`, `BOT_CHECK_SITE_KEY`, `BOT_CHECK_SECRET` (without them open reads as invite —
   `tools/signup-mode.mjs` says which), `SIGNUP_CAP` as decided.
3. `railway run --service nomi -- node tools/signup-mode.mjs open --by "<you>" --yes`. Check: `/signup` has no
   invitation field; nomidoes.com's button says sign up (it follows the mode in force, #189).

**Every day after:** the 07:15 UTC sign-up list has a line for the check — how many were asked for a card first,
how many were refused, and each reason's count. A refusal that should not have been: the person writes to the
legal contact; answer with an invitation (`tools/invite-factory.mjs`), which vouches. Many wrong refusals for one
reason: the points and thresholds are in `src/core/owner/signupRisk.ts` (a code change, with its tests).

**To stop at once:** `tools/signup-mode.mjs closed --by "<you>" --yes` (or `invite`); `deployment` follows
`SIGNUP_MODE` again.
