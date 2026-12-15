# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## What it is

Nomi answers a business's customers where they write — Instagram, Messenger,
WhatsApp and e-mail — drafting or sending each reply under rules the owner
sets: it finds the product, answers from what the owner taught, prices within
the owner's rules, and never states a price, figure or claim the owner has not
given.

It is for anyone who sells or talks to customers over social media: clothing
and cosmetics brands, online stores, startups, agencies, and exporters too. Global, not tied to one country or one kind of trade.

Product name is **Nomi** — inside and out, one name everywhere.

## Primary user

**The owner or manager of the business, operating it themselves.** Confirmed: no
operator sits between them and the product. Design must be self-explanatory —
anything that requires someone to explain it has failed.

- Sells over social media, anywhere in the world; often reads Chinese or Arabic as
  well as English, and their customers write in their own languages.
- Not a software user by trade. Judges the product the way they'd judge a new hire:
  *can I trust this in front of a customer yet?*
- The founder is currently also an operator during the pilot, but the owner is the
  design target; operator-only surfaces are demoted, not first-class.

## The job

1. **What needs me?** — approve or correct replies, step into a conversation.
2. **Is my assistant ready?** — can it be trusted with real customers yet.
3. **How do I improve the assistant?** — teach a fact, correct a wrong answer.

## Operating context

**Both phone and desktop, split by task.** Confirmed:

- **Phone** — urgent, short: approving a reply, taking over a conversation, replying
  as themselves. Happens between other work, on the shop floor or on the move, one-thumb.
- **Desktop** — long, authoring: teaching knowledge, catalogue and prices, setup.

Neither is a fallback for the other. Navigation must work in both without a rewrite.

## Languages

**English, Chinese, Arabic, Spanish and French are all first-class.** Confirmed: the owner picks
whichever they are most comfortable with, so no single locale is the layout source
of truth. Every component must be proven in Chinese density, Arabic right to left, and the
longer words of Spanish and French before it ships. The i18n catalog is English-keyed (ADR-0008) — that is an
implementation detail, not a design hierarchy.

## Terminology (confirmed, load-bearing)

- The employee has a **name and a gender-neutral personhood** per locale:
  the owner chooses it (Lily / 小雅 / ياسمين are only the defaults). Owners use the name, never "the AI"; copy gives the assistant no pronoun (rule 6).
- **Banned in all owner-facing copy**, enforced by test: AI, LLM, model, token, API,
  webhook, database, confidence, automation, prompt, 模型, 人工智能, 数据库, 置信度, 接口.
- Existing owner vocabulary that must not churn: draft-first approval, take over,
  hand back, teach, correct, claims/certifications, night shift.

## Durable constraints future work must preserve

- **Draft-first is the default.** The employee proposes; the owner decides. Autonomy
  is granted per capability, never assumed. Order confirmation stays draft-forever.
- **One ownership model** (AI / waiting for a human / owner-controlled), **one send
  path**, **one approval path**. No second messaging or approval system.
- **No scores, ratings, percentages-as-performance, or invented metrics.** Every
  number shown must trace to a real database count. Enforced by tests.
- **Guards are structural**: price floors, unauthorised-claim blocking, no fabricated
  numbers, handoff on a request for a human.
- **Tenant isolation** via Postgres RLS; the runtime role must never bypass it.
- **Archive, never erase.** The application role holds no DELETE anywhere.
- **Pilot safety**: an allowlist gates who can be messaged; activation is explicit and
  refuses on unmet preconditions.
- **One name.** Nomi, everywhere: repository, database, migrations, i18n keys,
  runtime role, and the product the owner sees. A name means what it says.

  Applied history keeps what it was applied under — the early migrations,
  and `docs/architecture/adr/` — because rewriting a record of what happened
  is not renaming, it is falsifying. Everything else is Nomi.

## Accessibility

Five languages, Arabic right to left; readable in daylight on a phone;
keyboard focus visible; motion respects `prefers-reduced-motion`.

## Open decisions

- Whether the pilot readiness surface disappears once complete, or persists as a
  reachable "setup" area. (Proposed: disappears; operator details move behind a
  discreet system link.)
