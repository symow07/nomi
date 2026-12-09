# 30-day learning plan — no new features, maximum evidence

Rewritten 2026-12-01 for the jury-fix run (jury fix L3). The persona is **a clothing or beauty seller who answers
customers on Instagram and WhatsApp**, anywhere: a brand, an online shop, a small boutique. The first version of this
plan was written for export factories; it is in git history, and nothing below assumes export trade.

Rule: every experiment is scored by learning per day. Talking beats building. Most experiments need no code.
Priority = (chance we are wrong × cost if wrong) / cost of the experiment, scored 1–10.

The stranger sessions (`docs/operations/USABILITY-SCRIPT.md`, `docs/operations/stranger-sessions/`) test whether the product can be used.
This plan tests whether it is wanted. Recruit for both at once: the same message works.

## Assumption zero (test before everything)

**A0. We can reach clothing and beauty sellers at all.** Every experiment below needs conversations with sellers.
If 10 cannot be booked within 2 weeks — through contacts, Instagram DMs to small brands, WhatsApp seller groups,
market stalls and pop-ups — then *distribution* is the problem, and the product questions wait until it is solved.
**Experiment:** book them with the recruiting kit (`docs/operations/stranger-sessions/RECRUITING-KIT.md`). **Success:** ≥10 booked
in 14 days. **Failure:** <5 → stop; solve access first. **Time:** starts today. **Priority: 10.**

## The ten assumptions

| # | Assumption (what the product believes) | Cheapest experiment that can kill it | Success | Failure → change of direction | Time | Priority |
|---|---|---|---|---|---|---|
| 1 | **Answering DMs is a real pain** (slow replies lose sales) | 10 seller interviews. Never pitch. Ask: how do customer messages reach you? Who answers in the evening? Tell me about a sale you lost to a slow reply | ≥5/10 describe lost sales or the evening load **unprompted** | Shrugs; "I answer between other things, it's fine" → the pain is elsewhere; find the one they name | Wk 1–2 | **10** |
| 2 | **Message volume per seller is meaningful** (≥20 customer messages a week) | In the same interviews: "Could you show me last week's DMs?" Count messages, languages, hours | Median ≥20/wk, ≥30% outside the seller's working hours | Median <10/wk → too little value per seller; aim at larger brands or agencies that answer for several | Wk 1–2 | **9** |
| 3 | **The owner answers** (our trust design targets the owner) | Same interviews: who replies today — the owner, a partner, an assistant, an agency? | Owner or family ≥60% | Mostly staff or an agency → the user is them; roles, the trust ladder and the hand-off change | Wk 1–2 | 8 |
| 4 | **The answers live somewhere** (a catalogue, a site, a price list) | Interviews: "Where would a new helper find your prices, shades, sizes, delivery times?" Ask to see it | ≥6/10 have a store, a site or a list the assistant could read | Mostly in the owner's head → onboarding must draw the facts out of conversations; the store import matters less | Wk 1–2 | 8 |
| 5 | **Someone will pay** (the placeholder price is USD 49 a month) | End of each good interview: a concierge pre-sell — "I'll set up an assistant for your DMs for a month; cancel any time". Ask for a card or a deposit, not a compliment | ≥3 yeses with a card from 10 asks | No yes although the pain is confirmed → the value story or the price is wrong; change the offer before building anything | Wk 2 | **9** |
| 6 | **Instagram and WhatsApp are the right first channels** | Free data from #2: where messages arrive (Instagram, WhatsApp, TikTok, Messenger, the site) | Instagram + WhatsApp ≥70% of messages | TikTok or the site leads → reorder the channel work | Wk 1–2 | 6 |
| 7 | **Drafts are good enough to send** | Offline replay: ask 2–3 sellers for 10 anonymised real threads; run them through the pipeline; show the drafts to the SAME sellers: "Would you send this?" | ≥70% "send" or a small edit | <50% → reply quality is the blocker; fix the prompts or the model before any pilot | Wk 2 | **9** |
| 8 | **A seller can connect their own accounts** (Meta review, business verification, a WhatsApp number of their own) | Walk 2 sellers through connecting on a call; note every refusal and wait | Both connected within a week | Blocked → pilot through web chat or a shared number while the Meta path resolves | Starts today | 8 |
| 9 | **Approving drafts fits a seller's day** | A concierge pilot with one paying seller: the assistant drafts, the seller approves from the phone | Still approving on day 7; approval time falling; asks for more | Drafts sit >24 h by day 4; "I'll just answer myself" → the surface is wrong, not the engine | Wk 3–4 | **10** |
| 10 | **Sending alone is earned at the right pace** | Inside the pilot: watch when the seller lets the assistant send greetings or stock answers alone; observe, do not push | Grants ≥1 kind of reply by day 14 | Never (fear) → the ladder is too steep; on day 2 without reading (complacency) → the guards matter more than the ladder | Wk 3–4 | 7 |

## Existential or inconvenient

**Existential (any one failing kills or turns the company):** A0 access, #1 pain, #2 volume, #5 willingness to pay,
#9 fit with the day. **Gates:** #7 draft quality, #8 connecting. **Inconvenient (change the design, not the
direction):** #3 who answers, #4 where the answers live, #6 channels, #10 pacing.

## Engineering before the first conversation

**None.** Interviews need a notebook, not a repository. Before the pilot (weeks 3–4): the production models answering
again, and one channel the pilot seller can connect.

## The 30-day calendar

- **Wk 1:** A0 (book the conversations) · #8 (two sellers connect on a call) · interviews begin (#1–#4, #6 data) ·
  the early stranger check, if its pages have merged.
- **Wk 2:** finish 10 interviews · #7 offline replay with real threads · #5 pre-sell.
- **Wk 3–4:** #9 and #10, the pilot with one paying seller. Daily notes into `docs/learnings/`. The final stranger gate.
- **Day 30 decision:** ≥3 cards and the pilot seller still engaged → open to the first small group (about 20
  workspaces). Pain unconfirmed or no cards → the notes say what to change; the engine stays.

Failing on day 30 costs a month. The same discovery after another quarter of building costs the quarter. That
asymmetry is the whole argument.
