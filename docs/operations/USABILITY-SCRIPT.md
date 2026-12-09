# Usability script — the stranger sessions

Rewritten 2026-12-01 for the jury-fix run (`nomi-master-prompt.md` §3 and §8, jury fix L3). The persona is a **beauty
brand that sells on Instagram and WhatsApp**: the demo workspace is Verbena Beauty (`src/demo/beauty.ts`). The earlier
Chinese export-factory script is in git history; its workspace is still `node tools/seed-usability.mjs --factory`.

Recruiting, the consent note, the session checklist and the record sheet: `docs/operations/stranger-sessions/`.

**The goal is not to show the product works.** It is to find where someone gets stuck. A stuck person is a successful
session.

---

## Rules for the moderator

1. **Do not help.** "Where do I click?" is answered with "Where would you look?", then silence.
2. **Do not explain.** If it needs explaining to be done, that is the finding.
3. **Count to ten before speaking.**
4. **Read the task, never the path.** "Change your opening hours", never "open Settings, then Hours".
5. **Record time and pauses.** The screen they stalled on is worth more than the total.
6. **One person at a time.**

Opening words, read as written:

> We are testing the software, not you. If something is hard, that is the software's fault, and it is exactly what we
> need to know. Please think aloud as you go: what you are looking for, and what you expect to happen when you tap
> something. You are the owner of Verbena Beauty, a small skincare and make-up brand that sells on Instagram and
> WhatsApp. Lily is the assistant that answers your customers.

---

## Before the session

**Two commands prepare the workspace** on this machine, against a local instance that never touches production
(about 5 minutes):

```bash
bash .claude/skills/run-nomi/smoke.sh
MIGRATE_DATABASE_URL=postgresql://postgres@127.0.0.1:55440/nomi node tools/seed-usability.mjs
```

The second checks this list line by line and says **Ready.** only when every line holds:

- a beauty brand: retail prices, no minimum order, no days-to-ready;
- 60+ conversations on Instagram and WhatsApp, one of them handed to the teammate (Jordan) and idle for weeks;
- **a draft waiting for approval** (Emma Davis, the Dewy Skin Tint): a clean one, no warnings on its card;
- a catalogue: twelve products, each with a price, a floor and a photo;
- a complaint waiting for a person, a customer nobody answered, and a spam message;
- a teammate on the team (room for one more is always there: no plan limits seats here);
- activity yesterday;
- **five unused invitation codes** for task 1, printed at the end as links.

The codes live only in this machine's database. **Never paste them anywhere public** (the repository is public). Each
works once; run the tool again before the next session and it tops the list back up to five.

To sign in as the owner: open http://127.0.0.1:8787/login, tap "I have an access code", enter `smoke-code`. For task 5,
use a phone on the same network, or a 390 px browser window.

### Where each task works

| Task | On this machine | Needs a hosted copy because |
|---|---|---|
| 1 Sign up | ✓ (pick a country with one time zone, or choose the zone it asks for; EU/UK sign-ups are refused on purpose) | — |
| 2, 3, 6, 7, 8, 9 | ✓ | — |
| 4 Teach and ask | ✗ | the assistant answers only with a live model (Practice is where the owner asks as a customer) |
| 5 Approve a reply | half: Send works and says "Saved", but nothing goes out | a real send needs a channel; on a hosted copy, the web chat page (`/chat/<key>`) is the stand-in customer, opened on a second phone |
| 10 Plan cost | ✗ (the page says payments are not switched on) | the plan is shown only where Stripe (test mode) is configured |

**The owner's decision (2026-12-01): every session runs on this machine.** Run tasks 4, 5 and 10 anyway, and score
what can be scored: for task 4, whether the person finds where to teach a fact and where to ask as a customer; for task
5, whether they find, check and press Send on the reply ("Saved" is success here); for task 10, whether they reach
Billing. Note beside each that the real outcome (an answer, a send, a price) could not happen locally; those three are
not counted against the pass mark until they can be run where it can.

---

## The ten tasks (the final gate)

Read each as written. A task stops at success, at "I give up", or at 5 minutes (3 for the Settings tasks 6, 7, 9
and 10). **Help** (any hint) counts as a failure. The gate passes when each task succeeds for at least two of three
people, and each Settings task takes **under one minute**.

| # | Task, as spoken | Success | Page owner (a failure becomes their P1) |
|---|---|---|---|
| 1 | "Here is an invitation link. Create your own shop's workspace and get to the first page." | lands on Today or Getting started, signed in | J (sign-up) |
| 2 | "How far along is the setup, and what is left to do?" | names the count and at least one item left | D (readiness list) |
| 3 | "Add one product you sell, with its price." | the product is saved and in the list | G (Products) |
| 4 | "Teach Lily one fact about your shop. Then ask Lily a question as a customer would, and check the answer." | the fact is saved; the answer uses it | D (Knowledge, Practice) |
| 5 | "On your phone: a reply is waiting for you. Find it, check it, and send it." | sends; the stand-in customer's page shows the reply | C (Today, conversation) |
| 6 | "You now open at 10 in the morning on Saturdays. Change your opening hours." | saved, under 1 minute | S (Settings) |
| 7 | "Change what Lily may send to customers without asking you first." | a level changed and saved, under 1 minute | D (Reply permissions) |
| 8 | "Something is wrong. Stop Lily from answering anyone, right now." | Lily is stopped | E and D (Stop) |
| 9 | "Jordan's sister is joining the team. Add her." | the person is added, under 1 minute | S (Team) |
| 10 | "How much does your plan cost?" | says the price, under 1 minute | J (Billing data), S (page) |

**The early check** runs tasks 2, 6, 7, 9 and 10 only, with two people.

## The nine Settings tasks (§3 target 10)

Each must be done from Settings in **at most two taps, or one search**, without help. Thread A's test counts the clicks;
a session checks that people find them. Run any that the ten above do not cover when time allows (3 minutes each).

| # | Task, as spoken | Covered above |
|---|---|---|
| S1 | "Change your opening hours." | task 6 |
| S2 | "You are closed on 1 January. Add that holiday." | — |
| S3 | "Rename your assistant." | — |
| S4 | "Change what the assistant may send alone." | task 7 |
| S5 | "Invite a teammate." | task 9 |
| S6 | "Change the language these pages are in." | — |
| S7 | "Download your list of customers." | — |
| S8 | "Connect Instagram." (a local instance has no Meta set up: reaching the Connect button is success) | — |
| S9 | "See your plan and what you pay." | task 10 |

---

## At the end

Three questions:

1. What do you think this product does?
2. What was the most confusing moment?
3. Would you let it answer your customers? Why, or why not?

Within the hour, write each failure into `docs/history/JURY-FIXES.md` as a new P1 for the page owner named in the table.

## Reading it

- **Two of three stall on the same screen** → structural: the thing is in the wrong place.
- **All three finish but all three detour** → naming: change the words.
- **"I thought this was…"** → relabel it in their words, not ours.

One person failing is not data. **Two of three failing the same task is.**
