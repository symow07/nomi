# Environment variables

Everything the running process reads. **The app validates these at boot and
exits with the names of anything missing or malformed; it never prints a value.**

> Rewritten in M25 against `validateEnv` and every `process.env` read
> in `src/`, and checked against both again in G21 (2026-09-12), which is when
> the `PORT` default here stopped saying 8080 and the pool settings stopped
> being undocumented.
>
> `tests/parity/g21-env-docs.test.ts` now fails if a variable the code reads is
> missing from this table, so the next drift is caught rather than noticed.

---

## Required, always

| Variable | Shape the boot check enforces | What it is |
|---|---|---|
| `DATABASE_URL` | starts with `postgres` | The **runtime** connection, as `nomi_app`. Boot refuses if this role is a superuser or bypasses RLS. |
| `ANTHROPIC_API_KEY` | ≥ 20 chars | Model calls. Never a source of prices or claims. **Required only when no other provider is configured** — set the `LLM_*` trio below and this may be removed entirely (and should be: a credential kept only to satisfy a check is one waiting to leak). The boot refuses when neither is present, and says so. |
| `LLM_BALANCE_FLOOR` | optional — a plain number, in the provider account's own currency | 0128 — the balance below which the operator is told (`provider_balance`, step "floor"), read hourly where the provider has a balance to read (DeepSeek's `/user/balance`; Anthropic has none). Unset: USD 1.50 or CNY 10 (about 2,000 turns at the measured price); no default for another currency, where only the "three days", "one day" and "unavailable" steps hold. The figures go to the operator only. |
| `LLM_BASE_URL` · `LLM_API_KEY` · `LLM_MODEL` | **all three or none** — an `https://` address, a key of ≥ 16 chars, a model name | N6a — another model provider that speaks Anthropic's message format at its own address. DeepSeek: `https://api.deepseek.com/anthropic` and `deepseek-flash`. A half-set trio is treated as unset: a warning names the missing part and Anthropic keeps being used. Unset, nothing changes. **Buyers' messages are then sent to that company, under its terms and in its country — the privacy notice must name it.** The cost estimate in `tools/answer-paths.mjs` reads *unknown* for a model with no listed price. **The `/privacy` page names this provider and the country it processes in**, derived from `LLM_BASE_URL` via `src/core/legal/processors.ts` — a host that module does not know is named without a country, and the boot warns. |
| `WEBHOOK_VERIFY_TOKEN` | ≥ 16 chars | The string the provider echoes back during webhook verification. You choose it. |
| `CREDENTIAL_KEY` | 64 hex chars | Encrypts stored channel credentials, and derives the owner session secret. **Boot refuses in production if this was generated rather than supplied** — see below. |
| `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET` | both or neither, optional | D9 — the installation's Intuit app (a web app: the client's secret), asking `com.intuit.quickbooks.accounting` only. Production keys need Intuit's app details and its App Assessment Questionnaire approved first. Unset: QuickBooks is not offered. Set: the boot refuses until the privacy page names Intuit (D18). Its redirect is `PUBLIC_BASE_URL/app/books/quickbooks/callback`. Free on Intuit's Builder tier: reads (GET and /query) capped at 500,000 a month, blocked above; writes uncapped. |
| `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET` | both or neither, optional | D8 — the installation's Xero app (a web app: the client's secret, no PKCE), asking `offline_access accounting.settings.read accounting.contacts.read accounting.manualjournals` (granular scopes: an app made after 2 March 2026). Unset: Xero is not offered. Set: the boot refuses until the privacy page names Xero (D18). Its redirect is `PUBLIC_BASE_URL/app/books/xero/callback`. Free on Xero's Starter tier (5 connections). |
| `SHEETS_CLIENT_ID`, `SHEETS_CLIENT_SECRET` | both or neither, optional | B3 — the installation's Google OAuth client for the books in Google Sheets, asking `drive.file` only (non-sensitive: no Google verification). Unset: Sheets is not offered. Set: the boot refuses until the privacy page names Google Sheets (D18). Its redirect is `PUBLIC_BASE_URL/app/books/sheets/callback`. |
| `CREDENTIAL_KEY_PREVIOUS` | 64 hex chars, optional | Only DURING a key rotation: the key `CREDENTIAL_KEY` replaced. Stored tokens sealed with it are still opened (never sealed) until `tools/rekey.mjs` re-seals them; then it is removed. Boot refuses a malformed value. See `docs/operations/SECRET-ROTATION.md`. |

### `CREDENTIAL_KEY` must come from the host, not from `.env`

If it is unset, boot generates one and appends it to `.env`. That file does not
survive a deploy on an ephemeral host, so the next boot generates a **different**
key. At that moment, irreversibly:

- every credential in `channel_credentials` becomes undecryptable — the
  ciphertext is intact and nothing can ever read it again, so the channel goes
  dark until it is re-authorised with the provider;
- every owner session is invalidated, because the web session secret is derived
  from this key. The owner is logged out of a product that has just stopped
  working.

`validateEnv` cannot catch this. Generation runs first and always succeeds, so
by the time validation looks the variable is present and correctly shaped.
**Presence is not stability.** In production the boot guard therefore refuses to
serve; outside production it warns.

To fix an installation that is already in this state, take the value that boot
generated *before* redeploying:

```bash
grep ^CREDENTIAL_KEY= .env     # then set it in the host environment
```

If `.env` is already gone, the stored credentials cannot be recovered and the
channel must be re-authorised — see `SECRET-ROTATION.md`.

## Required for the owner surface

| Variable | What it is |
|---|---|
| `PILOT_BUSINESS_ID` | **The one factory the access code below opens.** Boot refuses if it is unset, names a business that does not exist, or names the practice sandbox. Get it from `tools/provision-factory.mjs`. Since A1 it is no longer the only factory: others sign themselves up (`SIGNUP_MODE`) and sign in with their own e-mail and password. |
| `OWNER_ACCESS_CODE` | The credential of THAT factory's owner, and only hers. If unset a random one is generated **per boot** and logged once — set it explicitly, or the code changes on every deploy. Factories that signed up never use it. |
| `SIGNUP_MODE` | A1 — who may create a workspace at `/signup`: `invite` (the default, and what unset or anything unrecognised means) needs a single-use link from `tools/invite-factory.mjs`; `open` lets anyone who reaches the page; `closed` shows a sentence and no form. Every workspace shares this installation's reply-writing key, so `open` is a decision about who may spend it. G1 — `open` asks every new address for an e-mailed code, so without the installation's own sender it reads as `closed`. BOT (0114) — `open` also needs a bot check (`BOT_CHECK_*` below): without one it reads as `invite`. The operator's switch in the database (`tools/signup-mode.mjs`) overrides this variable from the next request, without a deploy. |
| `SYSTEM_SMTP_HOST` · `SYSTEM_SMTP_PORT` · `SYSTEM_SMTP_USER` · `SYSTEM_SMTP_PASSWORD` · `SYSTEM_SMTP_FROM` | A3 — mail from the INSTALLATION: the six-digit code sent when an account is made and when an unknown browser signs in. **All five or none** (the port defaults to 587); a half-set sender is treated as unset and a warning names the missing part. **Unset, nothing ever asks for a code** and sign-in works as before. Never used for a business's outreach — that is `SMTP_*` or her connected mailbox. With Google Workspace: `smtp.gmail.com`, port `465`, a mailbox such as `no-reply@…` with 2-step verification on, and an **app password** as the password. **On a host that blocks outgoing SMTP (Railway's Free, Trial and Hobby plans do) SMTP can never connect**, so the code is tried FIRST over HTTPS through the operator's connected mailbox: the mailbox connected in the `PILOT_BUSINESS_ID` workspace, and only if its address equals `SYSTEM_SMTP_USER`; it is sent FROM `SYSTEM_SMTP_FROM`, which must then be an alias of that mailbox with a "Send mail as" entry. SMTP is the fallback. When neither can send, one log line (`system mail could not be sent`) names each way and why. |

## Messaging — off unless set

| Variable | What it is |
|---|---|
| `WHATSAPP_PROVIDER` | `meta`, `360dialog`, or `disabled` (the default). While disabled there is no WhatsApp adapter and no `/webhook/whatsapp`. Deployment mode — no outbound worker at all — is only when no other channel is configured either; with `META_PAGE_*` set, Instagram and Messenger run without a number (2026-09-17). |
| `META_WHATSAPP_ACCESS_TOKEN` · `META_WHATSAPP_PHONE_NUMBER_ID` · `META_WHATSAPP_BUSINESS_ACCOUNT_ID` · `META_APP_SECRET` | Required when the provider is `meta`. Shapes are defined once in `core/channel/metaReadiness.ts`, so the boot check and the owner-facing readiness page cannot disagree. |
| `META_GRAPH_API_VERSION` | e.g. `v23.0`. Defaults to `v23.0`. |
| `RAILWAY_GIT_REPO_OWNER` / `RAILWAY_GIT_REPO_NAME` | Injected by Railway. 0167 — the repository whose `main` the deploy alarm compares with the commit this process runs (`RAILWAY_GIT_COMMIT_SHA`). Never set by hand; absent (local, a hand upload), the alarm is off and the boot says so. |
| `DEPLOY_WATCH_GITHUB_TOKEN` | 2026-10-29 — lets the deploy alarm read `main` of a **private** repository. A GitHub fine-grained personal access token: resource owner `symow07`, **only** the `nomi` repository, repository permission **Contents: Read-only** (Metadata: Read-only comes with it), nothing else; an expiry of up to a year, renewed before it lapses. Sent only in the `authorization` header of the one compare call every ten minutes; never logged. Unset, the alarm asks without a key, which a private repository answers with 404 — and an hour of not seeing `main` is then the `deploy_unseen` alert, with what to do. |
| `META_TEMPLATE_NAMES` | Comma-separated names of message templates Meta has **actually approved**. Empty (the default) means a conversation older than 24 hours goes back to the owner instead of being re-opened. Nothing in the product calls Meta to check this — an operator records what was granted. |
| `D360_API_KEY` · `D360_BASE_URL` · `WEBHOOK_SECRET` | Required only when the provider is `360dialog`. |
| `TELEGRAM_BOT_TOKEN` · `TELEGRAM_WEBHOOK_SECRET` · `TELEGRAM_BOT_USERNAME` | S7 — Nomi's one Telegram bot, for every business (the owner's choice, 2026-10-22). All three or none: the token from @BotFather (the owner creates the bot), a secret of 16 or more letters, digits, `_` or `-` that Telegram echoes on every update, and the bot's name ending in `bot`. After setting them, run `railway run --service nomi -- node tools/telegram-webhook.mjs` once to point the bot at `/webhook/telegram`. Each business then turns Telegram on and shares its own start link. Telegram is named on the privacy page (D18). |
| `TIKTOK_APP_ID` · `TIKTOK_APP_SECRET` · `TIKTOK_AUTH_URL` | 0215 — TikTok direct messages (docs/guides/TIKTOK-CHANNEL.md, surface A). All three or none: the developer app's App ID and Secret, and its "TikTok account holder authorization URL" copied from the app's page on TikTok API for Business (https, `www.tiktok.com`; its redirect URL must be `<PUBLIC_BASE_URL>/app/connect/tiktok/callback`). **The boot refuses them until the privacy page names TikTok** (`legal.privacy.who.tiktok` is written; `recipients.ts` `named: false` until the owner reads it). Then run `railway run --service nomi -- node tools/tiktok-webhook.mjs --yes` once to point the app's DIRECT_MESSAGE webhook at `/webhook/tiktok`. Each business then connects its own TikTok account on Where customers reach you › TikTok. Never run against TikTok until the access steps are done (the owner's). |
| `TIKTOK_SHOP_APP_KEY` · `TIKTOK_SHOP_APP_SECRET` · `TIKTOK_SHOP_AUTH_URL` | 0290 — TikTok Shop buyer chat (rule 201; docs/guides/TIKTOK-CHANNEL.md, surface B). All three or none: the Partner Center app's App key and App secret, and its authorization link copied from Partner Center (https, `services.tiktokshop.com`, `services.us.tiktokshop.com` or `auth.tiktok-shops.com`; the app's redirect URL must be `<PUBLIC_BASE_URL>/app/connect/tiktok-shop/callback`). The app needs the Customer Service scope (`seller.customer_service`), which TikTok grants only to partners it approves. In Partner Center set the webhook URL to `<PUBLIC_BASE_URL>/webhook/tiktok-shop` and subscribe to NEW_MESSAGE and SELLER_DEAUTHORIZATION. **The boot refuses them until the privacy page names TikTok Shop** (`legal.privacy.who.tiktok_shop`; `recipients.ts` `named: false` until the owner reads it). Never run against TikTok Shop until the access steps are done (the owner's). |
| `YONYOU_BOOKS` · `KINGDEE_BOOKS` | Rule 202 — offer the shop's own Yonyou YonSuite / Kingdee Cloud Galaxy on Settings › Books › Connections (any non-empty value switches it on; each business then connects with keys its own administrator makes; docs/guides/BOOKS-CHINA-LEDGERS.md). **The boot refuses each until the privacy page names it** (`legal.privacy.books.yonyou` / `.kingdee` are written; `recipients.ts` `named: false` until the owner reads them with counsel). Both run in China: a shop's books then go there. |

## Hearing voice notes and seeing photos

Voice notes and photos are downloaded with the **messaging provider's own
credential** — the Meta token or the 360dialog key above. There is no separate
media setting to keep in step with it.

| Variable | Shape the boot check enforces | What it is |
|---|---|---|
| `TRANSCRIBE_API_KEY` | ≥ 20 chars, when set | Speech-to-text (Whisper). **Unset, she refuses every voice note** and tells the owner she could not hear it — never an answer to a question nobody heard. The one media setting that is its own account. |
| `TRANSCRIBE_BASE_URL` | starts with `https://`, when set | Only for a Whisper-compatible provider other than OpenAI's. |
| `SENDING_SPF_INCLUDE` | not checked at boot | The sending provider's own SPF mechanism (M40.1). Unset, it is taken from the mailbox she connected (`_spf.google.com` for Gmail, `spf.protection.outlook.com` for Outlook, C6); with neither, SPF reads as `no_sender` — present but unconfirmable — and sending stays refused. |
| `GOOGLE_OAUTH_CLIENT_ID` | both or neither, warned at boot | The installation's Google Cloud OAuth client, for "Connect Gmail" (C6). Needs `PUBLIC_BASE_URL`: the redirect is `<PUBLIC_BASE_URL>/app/connect/google/callback`. Scopes asked: `openid email gmail.send` — nothing that reads her mailbox. **Unset, Gmail shows "not set up here yet"** and no Connect button. |
| `GOOGLE_OAUTH_CLIENT_SECRET` | both or neither, warned at boot | The secret of that client. Never shown; used only in the code exchange and token refresh. |
| `MICROSOFT_OAUTH_CLIENT_ID` | both or neither, warned at boot | The installation's Microsoft Entra app, for "Connect Outlook" (C6). Redirect `<PUBLIC_BASE_URL>/app/connect/microsoft/callback`; scopes `openid email offline_access Mail.Send`. **Unset, Outlook shows "not set up here yet".** |
| `MICROSOFT_OAUTH_CLIENT_SECRET` | both or neither, warned at boot | The secret of that app. |
| `META_SOCIAL_APP_ID` | digits | The id of the Meta app whose secret is `META_SOCIAL_APP_SECRET` (this installation: `nomi-social`). With `META_LOGIN_CONFIG_ID` it turns on **Connect your Facebook Page and Instagram** (C10): a business connects its OWN Page through Meta's login and answers as itself. Needs `PUBLIC_BASE_URL`: the redirect is `<PUBLIC_BASE_URL>/app/connect/meta/callback`, which must be listed under the app's *Facebook Login for Business → Settings → Valid OAuth Redirect URIs*. CH3 — also how Nomi knows its own messages when Meta echoes them back: an echo from this app is ours, any other is a reply the owner typed in Meta's own app. |
| `VAPID_PUBLIC_KEY` | base64url, 65 bytes | G5b — alerts on the owner's phone (web push). The public half of the installation's key pair; the page hands it to a phone when alerts are turned on. Make the pair with `node tools/vapid-keys.mjs` on your own machine and paste both halves into Railway yourself. All three unset: no phone alerts, and the page says so. Changing the pair later stops every phone's alerts until each turns them on again. |
| `VAPID_PRIVATE_KEY` | base64url, 32 bytes | G5b — the private half; it signs each alert to the push service. A secret: Railway only. |
| `VAPID_SUBJECT` | `mailto:` or `https:` | G5b — who the push services may contact about these alerts, e.g. `mailto:alerts@nomidoes.com`. |
| `META_APP_REVIEW` | `submitted:YYYY-MM-DD`, then `approved:YYYY-MM-DD` | CH4 — where Nomi stands with Meta, said on every workspace's Channels page ("Nomi and Meta"). Unset (or anything else): "Not submitted yet" — Nomi has not asked Meta (jury fix S4, rule 119). Set `submitted:<day>` the day App Review is submitted ("Waiting for Meta"), and `approved:<day>` the day it approves. Before approval, messages reach a connected account only from people added on Meta's side. Instagram comments also need the comments field turned on in the app's webhooks on Meta's side — the installation's step, never a seller's. It holds no customer's message back either way. Since the warmth run's phase 8 it also opens WhatsApp as a way out of Nomi: the two notifications (an order waiting, a customer handed over) reach anyone on the default by WhatsApp — the owner's alert number, on a live channel — instead of e-mail, with no data change. |
| `COMPONENT_GALLERY` | `on` or unset | V1-006 — serves the component gallery (`/app/settings/components`, every part of the product in every state) to the installation's own workspace, for the screenshots tool on a **local instance**; the run-nomi smoke script sets it. Unset — every real installation — the address is no page for anyone. Never set it in Railway. |
| `SPLIT_TODAY` | optional — `on` | The Split Today preview: Today drawn as the Sales and Books panels (`docs/architecture/DESIGN-SYSTEM.md`). Unset, Today is what it was. Only on the `design-split-today` branch; never set in production. |
| `EU_UK_SIGNUP` | `open` | A business in the EU, the EEA or the UK waits at sign-up (`src/core/legal/transfer.ts`) until counsel confirms the transfer basis for the model provider (LAUNCH-CHECKLIST). `open` lifts it — the owner's, once that line is cleared. Unset or anything else: held. |
| `SIGNUP_CAP` | whole number | G1 — how many self-serve workspaces may exist (cohort 1: 20), counted in the database under one lock. Past it, sign-up says it is full. Unset: no cap. |
| `MAIL_PROVIDER` | `resend` or `postmark` | MAIL (0112) — the dedicated sender for mail strangers cause (sign-in codes, reset links, owner alerts). All three `MAIL_*` or none; half-set, the boot names the missing part and everything stays on the operator's mailbox. |
| `MAIL_API_KEY` | secret | MAIL — the provider's key. Pasted into Railway by the owner; it travels only in a request header. |
| `MAIL_FROM` | address | MAIL — a sending address the provider has verified, bare or `Nomi <no-reply@…>`. |
| `MAIL_CAP_CODES_A_DAY` | whole number | MAIL — the installation's sign-in codes a UTC day (default 1,000; 10 per address always). |
| `MAIL_CAP_ALERTS_A_DAY` | whole number | MAIL — the installation's owner alerts a UTC day (default 3,000; 60 per address always). |
| `BOT_CHECK_PROVIDER` | `turnstile` or `hcaptcha` | BOT (0114) — the bot check the sign-up page draws and the route asks before any code is sent. All three `BOT_CHECK_*` or none; without one, open sign-up reads as invite. |
| `BOT_CHECK_SITE_KEY` | public key | BOT — printed into the sign-up page (letters, digits, `-` and `_` only). |
| `BOT_CHECK_SECRET` | secret | BOT — the provider's secret, sent only in the verification request's body. A provider that does not answer within five seconds is a refusal. |
| `STRIPE_SECRET_KEY` | secret (`sk_…` or a restricted `rk_…`) | BILL (0117) — Stripe, the payment provider. `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` together; unset, Billing says payments are not set up, no card is taken, nobody is charged or held. |
| `STRIPE_WEBHOOK_SECRET` | secret (`whsec_…`) | BILL — the signing secret of the webhook endpoint `https://app.nomidoes.com/hooks/stripe` (events: `checkout.session.completed`, `customer.subscription.created`, `.updated`, `.deleted`, `invoice.payment_failed`). |
| `STRIPE_CONNECT_CLIENT_ID` | installation identifier | Optional invoice payment links: the OAuth client for the owner’s existing Stripe account. Requires `STRIPE_SECRET_KEY` and the separate Connect signing secret below. Missing any of these leaves payment links unavailable. |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | secret | Signing secret for `/hooks/stripe/connect`, configured for connected-account events. It is separate from billing’s `/hooks/stripe` endpoint. The endpoint retains event identifiers for the reconciliation worker, not full customer payloads. |
| `META_LOGIN_CONFIG_ID` | digits | The *Facebook Login for Business* configuration (app dashboard → Facebook Login for Business → Configurations) carrying the seven scopes in `docs/guides/META-SOCIAL-SETUP.md` § 6, token type *User access token*. Unset (or `META_SOCIAL_APP_ID` unset), the channels page offers no login and the C9 host-account button is what remains. |
| `META_WHATSAPP_APP_ID` | digits | WA (0120) — the id of the Meta app whose secret is `META_APP_SECRET` (the WhatsApp app, `nomi`). With `META_WHATSAPP_ES_CONFIG_ID` it turns on **Connect your WhatsApp number** (Embedded Signup, the Tech Provider path): a business connects its OWN number and answers from it; the installation's number is no longer offered to anyone. Needs `PUBLIC_BASE_URL` and `CREDENTIAL_KEY`: the redirect is `<PUBLIC_BASE_URL>/app/connect/whatsapp/callback`, listed under the app's *Facebook Login for Business → Settings → Valid OAuth Redirect URIs*. Unset, WhatsApp is as before: the one number in `META_WHATSAPP_*`. Never run against Meta (PROGRESS, the never-run list). |
| `META_WHATSAPP_ES_CONFIG_ID` | digits | WA — the *Facebook Login for Business* configuration made for **WhatsApp Embedded Signup** (app dashboard → Facebook Login for Business → Configurations → *WhatsApp Embedded Signup*), with `whatsapp_business_management` and `whatsapp_business_messaging`. Both or neither with `META_WHATSAPP_APP_ID`. |
| `MICROSOFT_OAUTH_TENANT` | a tenant GUID or verified domain, warned at boot | The Entra directory the app is registered in. **Required when the app is single-tenant** ("Accounts in this organizational directory only"), which Microsoft refuses at `/common`. Unset uses `common`, which serves only a multitenant app. See `docs/guides/EMAIL-SETUP.md`. |
| `META_SOCIAL_APP_SECRET` | not checked at boot | The app secret of the Meta app that owns Instagram and Messenger, when that is a DIFFERENT app from WhatsApp's (this installation: `nomi-social` vs `nomi-pilot`). Each app signs its own webhooks, so the wrong secret rejects every payload with a 401. Unset, `META_APP_SECRET` is used — correct when one app carries all three. |
| `META_PAGE_ACCESS_TOKEN` | not checked at boot | The Page access token, which authorises BOTH Messenger and the Instagram account connected to that Page (C9). Unset, neither channel is built and both say "not connected". Set with `WHATSAPP_PROVIDER=disabled`, the service runs messaging for these two alone. |
| `META_PAGE_ID` | digits | The Facebook Page buyers message. With it (and the token) the Messenger webhook mounts at `/webhook/messenger` and the owner gets a Connect button. |
| `META_IG_ACCOUNT_ID` | digits | The Instagram professional account id. Same as above for `/webhook/instagram`, and it needs `META_PAGE_ID` too: Instagram replies leave through the Page. |
| `SMTP_HOST` | all five or none, warned at boot | Her own mail provider's submission host (`smtp.zoho.com`, `smtp.fastmail.com`, …). **Set, this is what sends, in place of a connected Gmail/Outlook mailbox** — an operator who names a server means that server. Unset, the mailbox path (C6) runs. |
| `SMTP_PORT` | 1–65535, default `587` | `587` connects and upgrades with STARTTLS; `465` connects already wrapped in TLS. A server on any other port must still offer STARTTLS, or the send is refused rather than downgraded. |
| `SMTP_USER` | all five or none | The login for that host — usually the full address. |
| `SMTP_PASSWORD` | all five or none | Its password, or an app-specific password where the host issues one. Sent only over TLS; never logged. |
| `SMTP_FROM` | an e-mail address | The address every mail leaves as. **It must be on the verified sending domain**, or each send is refused saying so, exactly as a mailbox off the domain is. |
| `EMAIL_WEBHOOK_SECRET` | not checked at boot | Shared secret for the provider's callbacks: bounce/complaint events at `/hooks/email` (M40.2) and buyers' replies at `/hooks/email/inbound` (C4.c). **Unset mounts neither.** The signature is HMAC-SHA256 over the raw bytes, base64url, in `x-webhook-signature` (G14). |
| `PUBLIC_BASE_URL` | starts with `https://`, when set | The address buyers reach this installation at. Every quote carries a proof link built on it (G11). **Unset, no link is attached** and the owner is told why on the conversation. https only: the link is forwarded to a stranger's phone. |
| `SITE_HOSTS` | comma list of host names, when set | Phase 5 — the hosts that are the public site, e.g. `nomidoes.com,www.nomidoes.com`. On one of them `/` is the site (`src/api/web/site.ts`), `/privacy` `/terms` `/data-deletion` are served as everywhere, and `/app…` `/login` `/signup` `/verify` answer 301 to the same path on `PUBLIC_BASE_URL` (which must then be set; without it they are served in place). The host of `PUBLIC_BASE_URL` is ignored if listed. **Unset, no host is the site** and `/` is the door everywhere. The page can be read on any host at `/site` (noindex). DNS steps: `docs/operations/SITE-DNS.md`. |

### Read by one feature, each optional

Found missing from this page on 2026-12-16: the check that keeps it complete looked for `process.env` only, and these
are read from an `env` handed to the feature. It looks for both now.

| Variable | Shape | What it is |
|---|---|---|
| `LLM_FALLBACK_BASE_URL` · `LLM_FALLBACK_API_KEY` · `LLM_FALLBACK_MODEL` | all three or none: an `https://` address, a key of ≥ 16 chars, a model name | A second model provider. Configured, it is checked every five minutes and `/health` says whether it answers. A half-set trio is warned about and unused. |
| `LLM_FALLBACK` | `on` | Only with this does the second provider answer customers when the first fails. Unset, it is checked and never used. |
| `SEARCH_BY_MEANING` | `off` | Switches off the search by meaning, which is on only when the model provider is OpenAI itself. |
| `ADVISOR_KEY` | 64 hex chars | Seals Copilot's kept conversations (`docs/architecture/ADVISOR-MEMORY.md`, D8). Unset or malformed: Copilot answers, and nothing is kept. |
| `ADVISOR_KEY_PREVIOUS` | 64 hex chars | Only during a rotation: the key `ADVISOR_KEY` replaced. |
| `DOCUMENT_STORES` | JSON, e.g. `{"default":"database"}` | Where each residency's papers are kept: `database` or `directory:/path`. Unset: the database. A map that cannot be read stops the boot. |
| `MONTH_REPORT_MAIL` | `on` | Sends each owner the month's report on the 1st. Unset: not sent. |
| `OPERATOR_PERSON` | a person's name | Who runs Nomi, named on the legal pages. Unset: they name nobody. |
| `META_ADS_LOGIN_CONFIG_ID` | digits | The Meta login configuration that asks for `ads_read` alone. Unset: connecting ad spend is not offered. |
| `META_COMMENTS_LOGIN_CONFIG_ID` | ≥ 5 digits | The Meta login configuration for Instagram comments. Unset: it is not offered. |
| `SHOPIFY_APP_CLIENT_ID` · `SHOPIFY_APP_CLIENT_SECRET` | both or neither | The Shopify app behind "Connect" for a store. Unset: the one-button connection is not offered. |
| `SHOPIFY_EMBED_APP` | 32 hex chars | The Shopify app that carries the website chat, when it is not the one above. |

> Until G2b (2026-09-10) the worker was never given these, however the host was
> configured, so she refused every voice note and every photo in production.

## Optional

| Variable | Default | What it is |
|---|---|---|
| `PORT` | `8787` | HTTP port. (`Number(env.PORT) || 8787` in `validateEnv` — this table said 8080 for four months, which is the shape of drift G21 exists to remove.) |
| `NODE_ENV` | unset | `production` makes the three boot guards **refuse** rather than warn. |
| `GITHUB_ACTIONS` | unset | Set by GitHub's runners, never here. Under CI a slow stop's `[stop]` line becomes a warning on the run's page (`src/queue/stopClock.ts`). |
| `SANDBOX_BUSINESS_ID` | the seeded sandbox | The practice tenant. Must never equal `PILOT_BUSINESS_ID`. |
| `EMPLOYEE_NAME` · `EMPLOYEE_AVATAR` | — | Neither is read any more. The name comes from the `assistants` table once the owner confirms it on Getting ready; the header shows no face since V1 step three (2026-09-24) — the assistant is named, never drawn. Leaving either set is harmless. |
| `LEGAL_CONTACT_EMAIL` | **REQUIRED — the boot refuses without it.** A plain address (`privacy@example.com`): no display name, no `mailto:`. `/privacy` and `/data-deletion` are public and tell a buyer to write in; unset, the contact block rendered nothing, so the pages promised a door that did not exist. | Named on the public `/privacy` and `/data-deletion` pages as where a person writes to ask what is kept or to have it removed.  Whoever reads that mailbox passes a buyer's deletion request on to the business they wrote to — the page promises the deletion within 30 days of the business recording it — and receives the notice each time a business records one (see `docs/product/LEGAL.md`). |
| `ENGINE_VERSION` | `dev` | Stamped into quote audit rows (`db/repos.ts`). |
| `DATABASE_POOL_MAX` | `10` | Connections in the pool (`db/client.ts`). |
| `ADVISOR_POOL_MAX` | `2` | Connections in the advisor's own pool (`createReadOnlyDb`, `db/client.ts`): every transaction on it is read-only at the server. |
| `DATABASE_CONNECT_TIMEOUT_MS` | `10000` | How long a connection attempt waits. |
| `DATABASE_QUERY_TIMEOUT_MS` | `30000` | Server-side `statement_timeout`: a hung query returns an error instead of holding a pool slot for ever. |
| `INBOUND_WORKERS` | `DATABASE_POOL_MAX` − 2, from 3 to 8 | How many customers' turns one worker process runs at once (1–24). Each holds one database connection while it writes, so keep it under `DATABASE_POOL_MAX`. Raise it, or add a worker process, when replies wait in line (`tools/rush.mjs` measures it). One workspace still runs one turn at a time. |
| `NOMI_ROLE` | `all` | Which work this process does. `all`: pages and background jobs in one process (one replica). `web`: pages only; it queues jobs and takes none, so it can run as several replicas behind Railway's balancer. `worker`: takes every queue's jobs and runs the timed work; its own pages answer only the health check. Run one `worker` beside any number of `web`. Any other value stops the boot. |
| `MIGRATE_DATABASE_URL` | — | **Not read by the app.** Used by `tools/migrate.mjs` and `tools/provision-factory.mjs`; an admin role that can run DDL. Runtime and migration credentials should differ. |
| `HEALTH_PING_URL` | unset | CC-10 — the uptime heartbeat: a Healthchecks.io check's ping URL (`https://hc-ping.com/<uuid>`). Checked at boot when set: `https://`, a host **and** a path. Every five minutes the app checks itself (the database answers; its own `/health` answers on loopback) and GETs this URL — or `<url>/fail` when a check failed. If the app, the database or the job queue dies, the pings stop and Healthchecks.io e-mails the owner. **Unset, nothing is pinged** and the boot logs one line saying so. Whoever has the URL can mark the check up, so it is never logged. Steps: `docs/operations/MONITORING.md`. |

---

## Verifying

```bash
npm run build && npm start          # exits listing anything missing or malformed
curl -s http://localhost:8787/health
```

`/health` reports `{ok, db, worker, provider}` and deliberately leaks nothing
about the build, the schema version or the tenant.

### Invoice payment links

The owner connects an existing account at `/app/payments/stripe`, chooses the clearing, transit, fee, general journal and bank accounts, then makes and sends a link from an issued invoice. GB and US are supported; Morocco is off. Invoice and connected-account currencies must match. Clearing and transit are not offered as bank or cash accounts in manual payment forms.

Payment confirmation is read from Stripe; the customer’s return page never records money. Fees that cannot be read remain pending. Payout posting covers only the owner-confirmed portion from Nomi payments. Mixed payout receipts and failed refunds or payouts require review in Books; the feature does not silently reverse their entries or record unrelated funds.

Local tests use an injected provider and do not contact Stripe. Real connection, webhook delivery, payment and payout proofs require separate owner authorization before release. Keep the two Connect settings unset until that review is complete.
