import { type AskAnswer } from '../../pipeline/askAsCustomer.js';
import type { ShopifyApp } from '../../channels/shopify/install.js';
import type { FirstLookResult } from '../../pipeline/firstLook.js';
import type {ConnectConfig,ConnectClient} from '../../payments/stripeConnect.js';
import { type CatalogueWebDeps } from './waCatalogueRoutes.js';
import { assistantArea, assistantSection } from './assistantArea.js';
import { readBooksWaiting, type BooksOverviewOptions } from '../../db/booksOverview.js';
import { casesFor, startCheck } from '../../db/cases.js';
import { touchWords } from '../../core/owner/cases.js';
import { hasSavedCases, wouldApply, type StagedChange } from '../../pipeline/caseChecks.js';
import type { BooksSetupState } from './booksSetup.js';
import { BOOKS_SWITCH_PATH } from './booksSwitch.js';
import { startingBalancesDone } from '../../db/booksStart.js';
import { booksArea } from './booksArea.js';
import { settingsArea, settingsPageLinks } from './settingsArea.js';
import { settingsGroup } from './settingsNavigation.js';
import { renderGoLiveList, sellerSteps } from './goLive.js';
import { loadGoLiveList } from '../../db/goLive.js';
import { setupProgress } from '../../db/setup.js';
import { allowanceOf, allowanceUsed } from '../../db/allowance.js';
import { connectionGate, approvalState } from '../../db/connectionApproval.js';
import { type StripeClient } from '../../billing/stripe.js';
import { billingHoldReason } from '../../db/billing.js';
import { workspaceZone } from './zone.js';
import type { PendingQuestion } from '../../core/types/conversation.js';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { CUSTOMER_FILTER_KEYS } from '../../db/customers.js';
import { productReturnHref } from './productNavigation.js';
import { customerArea, customerReturnHref } from './customers.js';
import { loadOperationsSnapshot } from './operations.js';
import { profileMenu } from './profileMenu.js';
import { registerCompression } from './compress.js';
import { readSendingState, SENDING_PAGES } from './sendingStatus.js';
import { zoneOf } from '../../db/zone.js';
import { invoiceConversation, sendInvoice } from '../../outbound/invoiceSend.js';
import { metaLinkStatus } from './metaChannels.js';
import { type TikTokConnectDeps } from '../../channels/tiktok/connect.js';
import { liveTikTokAccount } from '../../db/tiktokAccounts.js';
import { type TikTokShopConnectDeps } from '../../channels/tiktok_shop/connect.js';
import { liveTikTokShopAccount } from '../../db/tiktokShopAccounts.js';
import { type WaConnectDeps } from '../../channels/whatsapp/connect.js';
import { type WaLogin } from '../../channels/whatsapp/embeddedSignup.js';
import { reopenFor } from '../../db/whatsappTemplates.js';
import {
  type MetaLogin,
  type MetaConnectDeps,
} from '../../channels/meta/connect.js';
import type { InboundLink } from './channels.js';
import { type LegalFacts } from './legal.js';
import { siteHostsInForce, hostOf, isAppPath, appAddress } from '../site/site.js';
import { DEFAULT_PROCESSOR, HOSTING, transcriberProcessor } from '../../core/legal/processors.js';
import type { AdvisorMemory } from '../../advisor/memory.js';
import type { OutreachChannel } from '../../core/channel/registry.js';
import {
  newestWaiting,
  railMomentOf,
} from './live.js';
import {
  loadChannels,
  hostChannelsFor,
} from './channels.js';
import type { CatalogExtractor } from '../../core/onboard/catalogImport.js';
import { type ShopifyTransport } from '../../net/shopifyAdmin.js';
import { loadSetupMilestones } from '../../db/setupMilestones.js';
import type { Kept } from './rows.js';
import { type StoreFetcher } from '../../net/publicFetch.js';
import {
  loadOrderStaleDays,
  ordersDoor,
  loadPromiseForms,
  renderPromiseForms,
  loadHub,
  renderHub,
} from './howYouSell.js';
import { notifyOperatorOfSignup } from '../../pipeline/notify.js';
import type { MetaReview } from '../../core/channel/metaReview.js';
import { type PushOut } from './phoneAlerts.js';
import {
  countUnauthoredPriceRules,
} from './priceRules.js';
import { workspaceFacts, type WorkspaceFacts } from '../../db/workspace.js';
import { readBuyerCounts } from '../../db/buyersList.js';
import { teamNewFor } from '../../db/teamTalk.js';
import { randomBytes } from 'node:crypto';
import {
  type OAuthClient,
  type OAuthClients,
  type OAuthFetch,
} from '../../connectors/oauth.js';
import { mailConnectable } from './connect.js';
import {
  type ProspectDeps,
} from '../../prospects/service.js';
import type { ProspectSourceFor } from '../../connectors/contract.js';
import { type Person, type OwnerOnlyAction, mayDo, LEAD_MAY, seesTeamReport, booksMay } from '../../core/conversation/people.js';
import { type HerContext } from './employee.js';
import {
  loadBusinessProfile,
  renderProfile,
  loadForbidden,
  forbiddenSection,
  loadSamples,
  loadTerms,
  sellingTermsSections,
  type ProfilePart,
  HOURS_PAGE,
  CURRENCY_PAGE,
} from './settings.js';
import { loadFactory, loadFactoryRehearsal, renderBusinessScreen, BUSINESS_SCREEN_PATH, type GoLiveExtras } from './factory.js';
import { channelSendPlan, type TemplateState } from '../../core/channel/window.js';
import { ownerSendFacts } from '../../db/channels.js';
import { standingOptOut } from '../../db/optOuts.js';
import { precheckOwnerSend } from '../../core/channel/lifecycle.js';
import {
  loadPilotFeedback,
} from './pilot.js';
import { readDeployment } from './deployment.js';
import { metered } from '../../llm/meter.js';
import { checkMetaReadiness } from '../../core/channel/metaReadiness.js';
import { loadKnowledgeOps } from './knowledge-insights.js';
import type { InboundJob } from '../../queue/boss.js';
import { asViewer } from '../../db/viewer.js';
import { asWorkspace } from '../../llm/ownKey.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import type { PageTranscriber, DocumentReader, DraftTranslator, ReplyRewriter, PageFactsReader, AdvisorModel } from '../../llm/ports.js';
import {
  shell,
  errorPage,
  isOutreachRoute,
  isExportRoute,
  isMoroccanBooksRoute,
  deeper,
  notFoundInside,
  hubFor,
} from './layout.js';
import { FLASH_COOKIE, FLASH_TTL_MS, mintFlash, readFlash, type Flash, type FlashPart, type FlashDoor } from './flash.js';
import type { SystemMail } from '../../channels/email/systemMail.js';
import { loadBusinessKind, type BusinessKindView } from './businessKind.js';
import { tradesForExport } from '../../core/owner/sellingStyle.js';
import { keepsMoroccanBooks } from '../../core/books/identifiers.js';
import { makeThrottle, callerKey } from './throttle.js';
import { ACCOUNTANT_ALSO, booksRouteOf } from './books.js';
import { type QboClient } from '../../books/connectors/quickbooks.js';
import { type XeroClient } from '../../books/connectors/xero.js';
import { type PublicPost } from '../../net/publicFetch.js';
import type { YonyouDeps } from '../../books/connectors/yonyou.js';
import { type WebChatDeps } from './webChat.js';
import { chatPageKey } from '../../db/webChat.js';
import { telegramCode } from '../../db/telegram.js';
import type { Suggestion } from '../../pipeline/suggestReply.js';
import { booksAccountsOf } from '../../db/booksOrders.js';
import { type AdsFetch, type AdsLogin } from '../../channels/meta/adSpend.js';
import { lastRead as lastAdRead, openRead as openAdRead, liveAdConnection, monthComparison, spendMonths } from '../../db/adSpend.js';
import { renderAdSpendCard, renderAdSpendSettings, chosenMonth, type AdSpendView } from './adSpend.js';
import { dayIn } from '../../core/ads/spend.js';
import { closeState } from '../../db/booksClose.js';
import { countryBooksOf, moneyAccountChoices } from '../../db/booksCountry.js';
import type { DocumentStores } from '../../db/documents.js';

/** The ids of ledger lines, as the erasure returned them. */
export const ledgerIds = (lines: readonly Record<string, unknown>[]): string[] => lines.map((l) => String(l['id'] ?? '')).filter((x) => x !== '');
import { dayKey } from '../../core/owner/i18n/format.js';
import { makeLivenessCache, readLiveness, livenessKey, sessionStands } from './liveness.js';
import { signupModeInForce, type SignupMode } from '../../core/owner/signup.js';
import { BOT_CHECK_WIDGET, type BotCheck, type SignupGuard } from './botCheck.js';
import { signupModeSet } from '../../db/signupGuard.js';
import { endSession, sessionEnded } from '../../db/endedSessions.js';
import { makeSessionCodec, parseCookies, SESSION_TTL_MS, type OwnerSession } from './session.js';
import { type Locale, resolveLocale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, makeNameCache, withWorkspace, withNeedsYou, outreachShown, booksShown, exportSettingsShown, setupState, assistantName } from './say.js';
import type { ReportError } from '../../core/ops/appErrors.js';
import * as show from './values.js';
import { registerPublicRoutes } from './routesPublic.js';
import { registerSignInRoutes } from './routesSignIn.js';
import { registerBillingRoutes } from './routesBilling.js';
import { registerBooksRoutes } from './routesBooks.js';
import { registerAccountRoutes } from './routesAccount.js';
import { registerInboxRoutes } from './routesInbox.js';
import { registerChannelsRoutes } from './routesChannels.js';
import { registerProductsRoutes } from './routesProducts.js';
import { registerAssistantRoutes } from './routesAssistant.js';
import { registerCustomersRoutes } from './routesCustomers.js';
import { registerSettingsRoutes } from './routesSettings.js';
import { registerConnectRoutes } from './routesConnect.js';
import { registerOutreachRoutes } from './routesOutreach.js';
import { registerKnowledgeRoutes } from './routesKnowledge.js';
import { registerTeamRoutes } from './routesTeam.js';
import { registerOperatorRoutes } from './routesOperator.js';


/**
 * M9 — Command Center web app. Server-rendered pages over the EXISTING
 * engine: every route reads through existing repos and acts through existing
 * services. No second messaging system, no duplicated business logic. Mounted
 * on the same Fastify instance in both provider and deployment modes.
 *
 * M9.1 delivers the shell + owner authentication; sections fill in from M9.2.
 */

export const COOKIE = 'yf_session';
const LOCALE_COOKIE = 'yf_locale';

export type WebDeps = {
  /** Rule 192 — the process's book of workspaces' own keys: a key saved or removed here is used at once. */
  readonly ownKeys?: import('../../llm/ownKey.js').KeyBook;
  /** Rule 192 — tests: the test call a key must answer before it is saved. Production asks the company itself. */
  readonly ownKeyTry?: typeof import('../../llm/ownKey.js').tryOwnKey;
  readonly catalogueClient?: NonNullable<CatalogueWebDeps['catalogueClient']>;
  readonly catalogueNow?: NonNullable<CatalogueWebDeps['catalogueNow']>;
  readonly db: Db;
  readonly sessionSecret: string;      // derived from CREDENTIAL_KEY
  readonly accessCode: string;         // owner login (env or generated)
  readonly businessId: string;         // the ONE business the environment's access code opens
  /** A1 — who may create a workspace here. Absent means 'invite'. */
  readonly signupMode?: SignupMode;
  /** G1 — how many self-serve workspaces may exist (`SIGNUP_CAP`); absent: no cap. */
  readonly signupCap?: number | null;
  /**
   * The EU, the EEA and the UK (`EU_UK_SIGNUP`, src/core/legal/transfer.ts): true only once the owner has flipped it,
   * counsel's checklist line cleared. Absent or false, a business there is held at sign-up.
   */
  readonly euUkSignupOpen?: boolean;
  /**
   * A3 — the installation's own sender. With one, a code is e-mailed when an
   * account is made and when an unknown browser signs in. WITHOUT ONE NOTHING
   * ASKS FOR A CODE: sign-up and sign-in work exactly as before, because a
   * product that demands a code it cannot send locks everyone out.
   */
  readonly systemMail?: SystemMail | null;
  /**
   * MAIL (decision 36) — the sender for mail strangers cause: sign-in codes and
   * password-reset links. The dedicated HTTPS sender with its daily caps when
   * one is set; absent, the installation's own (`systemMail`). The operator's
   * and the legal contact's mail always stay on `systemMail`.
   */
  readonly codeMail?: SystemMail | null;
  /**
   * BOT (decision 36) — the check the sign-up page draws and the route asks
   * before anything is spent. Absent: none, and open sign-up reads as invite.
   */
  readonly botCheck?: BotCheck | null;
  /** BOT (0114) — the database's limits on the door; absent (a test's app), only the process's own. */
  readonly signupGuard?: SignupGuard | null;
  readonly employeeName: string;
  /** Ignored since V1 step three (the assistant is named, never drawn); kept so callers need not change. */
  readonly avatar?: string;
  /**
   * D — how long the per-business facts (name, outreach area, setup count)
   * are remembered between look-ups. A minute in production; a test that
   * flips a switch and looks at once passes 0.
   */
  readonly factsTtlMs?: number;
  readonly provider: string;
  /**
   * Whether the outbound worker runs here and some channel can carry a message.
   * Absent, "a WhatsApp provider is selected" — the whole answer until
   * 2026-09-17. A social-only installation (Page configured, number not yet)
   * passes true while `provider` stays 'disabled'.
   */
  readonly messagingEnabled?: boolean;
  /**
   * The address named on the legal pages (`LEGAL_CONTACT_EMAIL`). Absent, the
   * pages say to write to the business from the account you used, which is
   * always true; they never show a blank where an address should be.
   */
  readonly legalContact?: string | null;
  /**
   * The person who runs Nomi until the company exists (`OPERATOR_PERSON`; the owner's decision at the Phase 4 gate,
   * 2026-10-14): each legal page says so at its top, and that "we" on it means them. Absent, it names nobody.
   */
  readonly operatorPerson?: string | null;
  /**
   * Who processes a buyer's words, and where. The privacy page states it, so it
   * is given the answer rather than repeating one — see core/legal/processors.
   */
  readonly legalFacts?: LegalFacts;
  /** M25 — the installation's real template capability, derived at boot.
   *  Absent = 'none', the fail-closed answer. */
  readonly templateState?: TemplateState;
  /**
   * The native-review gate on autonomy (core/conversation/disclosure.ts).
   * Production never passes this: it reads the product-wide flag. A test that
   * is about what the autonomy route does AFTER release passes `() => true`
   * and says so in its setup — rather than the gate being loosened for tests.
   */
  readonly autonomyReleased?: () => boolean;
  /**
   * G11 — the address buyers reach this installation at. Absent, the owner is
   * shown that a proof link cannot be sent yet rather than a path she would
   * have to assemble a host for.
   */
  readonly publicBaseUrl?: string | null;
  /** Rule 182 — the Shopify app (its client ID) whose theme app embed carries the website chat; absent: none. */
  readonly shopifyEmbedApp?: string | null;
  /** Rule 194 — this installation's own Shopify app: a store connects with one button. Absent: the pasted ways only. */
  readonly shopifyApp?: ShopifyApp | null;
  /**
   * Phase 5 — the hosts that are the public site (`SITE_HOSTS`, parsed). On
   * one of them `/` is the site and the app's addresses go to
   * `publicBaseUrl`. Absent or empty, no host is the site.
   */
  readonly siteHosts?: readonly string[];
  /**
   * M40.1 — the DNS lookup, injected so a test can drive it without the
   * network and so the resolver stays out of the web layer.
   */
  readonly resolveDns: import('../../outbound/dns.js').DnsLookup;
  /**
   * The `include:` mechanism her SPF record must carry — the sending provider's
   * own, when the host names one. NULL falls back to the mailbox she connected
   * (C6, `spfIncludeFor`); with neither, the check reads "cannot verify", which
   * refuses. Absence of a confirmation is not one.
   */
  readonly sendingInclude?: string | null;
  /**
   * M40.2 — the sending provider's webhook secret. ABSENT MOUNTS NO WEBHOOK:
   * an unverified endpoint that writes permanent suppressions is a way for
   * anyone to remove her buyers one address at a time.
   */
  readonly emailWebhookSecret?: string | null;
  /**
   * BILL (0117) — the payment provider: Stripe's client and its webhook secret,
   * from STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Absent: Billing says so,
   * no card can be saved, and /hooks/stripe does not exist.
   */
  readonly stripe?: { readonly client: StripeClient; readonly webhookSecret: string } | null;
  readonly stripeConnect?: {readonly config:ConnectConfig;readonly client:ConnectClient}|null;
  readonly kickStripePayments?: (businessId:string)=>Promise<void>;
  /**
   * G3 — the WhatsApp number this installation is configured with (Meta's
   * phone number id), or null when there is none. It is what "Connect this
   * number" connects: taken from the host's validated configuration, never
   * from anything a request supplies.
   */
  readonly connectableNumber?: string | null;
  readonly secureCookie: boolean;      // Secure flag (prod = true)
  /** S7 — the business's chat page (/chat/:key): its message, stored once and queued as a webhook's. Absent: no chat pages here. */
  readonly chatIngest?: WebChatDeps['ingest'];
  /** S7 — Nomi's Telegram bot, where this host has it (its public name, for each business's start link). */
  readonly telegramBot?: { readonly username: string };
  /** Block G (0255) — Nomi's Telegram bot for the team's own groups, wherever this host has the bot (its public name). */
  readonly teamGroupsBot?: { readonly username: string };
  /**
   * The EXISTING outbound path (main.ts: boss.send(QUEUES.outbound, …)).
   * 0080 — `asks`: the question the reply asks, stamped when it leaves.
   */
  /** Audit batch 1 (B7) — in the decision's own transaction (`tx`): see `ApplyDeps.kickOutbound`. */
  readonly kickOutbound: (businessId: string, conversationId: string, reply: string, asks: PendingQuestion | null, notice: 'handoff' | 'opt_out' | null, tx: Tx, quoteId?: string | null) => Promise<void>;
  /** M16.1: the bare re-drive tick (boss.send(QUEUES.outbound, {businessId, conversationId}))
   *  so an owner takeover reply, once enqueued, is delivered by the same worker. */
  readonly kickDrive?: (businessId: string, conversationId: string) => Promise<void>;
  /** 5.4 — the drive's job in the caller's own transaction: a row queued and its job commit together, or neither. */
  readonly queueOutboundDrive?: (tx: Tx, businessId: string, conversationId: string) => Promise<void>;
  /** 0230 — a check's job: the saved cases run against the staged change `checkId`. Absent: no check, changes go live at once. */
  readonly kickCaseCheck?: (businessId: string, checkId: string) => Promise<void>;
  /** Block 3 PR 4 — the words the assistant would write now, for a person to send themselves (src/pipeline/suggestReply.ts). */
  readonly suggestReply?: (businessId: string, conversationId: string) => Promise<Suggestion>;
  /** Jury fix D9 — "Ask it as a customer": the real turn for a question the owner types, rolled back (src/pipeline/askAsCustomer.ts). */
  readonly askAsCustomer?: (businessId: string, question: string) => Promise<AskAnswer>;
  /** Jury fix J4 — the free first look: pasted messages (and products) answered by the real turn, rolled back (src/pipeline/firstLook.ts). */
  readonly firstLook?: (businessId: string, input: { readonly messages: string; readonly products: string }) => Promise<FirstLookResult>;
  /**
   * C5 — the installation's CREDENTIAL_KEY, derived, so a connector key she
   * pastes is encrypted before it touches a row. Absent: keys cannot be kept,
   * and the prospects page says so rather than storing one in the clear.
   */
  readonly credentialKey?: Buffer;
  /** C5 — builds a prospect source from her key (Apollo in production). */
  readonly prospectSourceFor?: ProspectSourceFor;
  /**
   * C6 — this installation's OAuth apps, per provider. A provider with no client
   * here shows "not set up here", never a Connect button that can only fail.
   */
  readonly oauthClients?: OAuthClients;
  /** The address this installation's own mail server sends as, when it has one. */
  readonly smtpFrom?: string | null;
  /** C9 — the Instagram account and Page this installation can connect, if any. */
  readonly instagramAccountId?: string | null;
  readonly messengerPageId?: string | null;
  /**
   * C10 — Meta's login for a business to connect its OWN Page and Instagram.
   * Absent, the Connect button posts the host's account (C9) or is absent.
   */
  readonly metaLogin?: MetaLogin | null;
  readonly metaCommentsConfigId?: string | null;
  readonly metaConnect?: MetaConnectDeps;
  /**
   * 0238 — the ads login (a second configuration, `ads_read` only) and the fetch it reads Meta with. Absent:
   * ad spend is not offered, and every one of its routes refuses.
   */
  readonly adsLogin?: AdsLogin | null;
  readonly adsFetch?: AdsFetch;
  /** 0215 — a business connects its own TikTok account (docs/guides/TIKTOK-CHANNEL.md, surface A), where this host has the app. */
  readonly tiktokConnect?: TikTokConnectDeps;
  /** Rule 201 — a business connects its own TikTok Shop (docs/guides/TIKTOK-CHANNEL.md, surface B), where this host has the app. */
  readonly tiktokShopConnect?: TikTokShopConnectDeps;
  /** WA — Embedded Signup: a business connects its own WhatsApp number. Absent: not offered. */
  readonly waLogin?: WaLogin | null;
  /** EXT — the page reader can read a PDF (the model provider takes documents: Anthropic's does). Absent: it cannot. */
  readonly pdfReadable?: boolean;
  readonly waConnect?: WaConnectDeps;
  /** C6 — how the code exchange reaches the provider (tests pass a recording one). */
  readonly oauthFetch?: OAuthFetch;
  /** B3 — the installation's Google client for the books in Sheets (`drive.file`); absent, Sheets is not offered. */
  readonly sheetsClient?: OAuthClient;
  /** B4 — how Nomi posts to a shop's own Odoo (tests give a recorded fake); absent, the public-internet post. */
  readonly odooPost?: PublicPost;
  /** D8 — the installation's Xero client (wired only once the privacy page names Xero, D18); absent, Xero is not offered. */
  readonly xeroClient?: XeroClient;
  /** D9 — the installation's Intuit client (wired only once the privacy page names Intuit, D18); absent, QuickBooks is not offered. */
  readonly qboClient?: QboClient;
  /**
   * Rule 202 — how Nomi reaches a shop's own Yonyou (its token and gateway calls) and Kingdee (a public-internet
   * post). Each is wired only once the privacy page names it and its variable is set (YONYOU_BOOKS, KINGDEE_BOOKS);
   * absent, Settings does not offer it.
   */
  readonly chinaLedgers?: { readonly yonyou?: YonyouDeps; readonly kingdee?: { readonly post: PublicPost } };
  /**
   * G13 — ask the worker to answer words a person typed for a voice note. The
   * models live in the worker; this hands it the job, and everything after is
   * the ordinary turn.
   */
  readonly kickAnswer?: (
    businessId: string, conversationId: string, messageId: string, text: string,
  ) => Promise<void>;
  /**
   * G13 — the channel's audio fetcher, so the owner can PLAY the note she is
   * being asked to correct. Absent (no provider configured) → nothing to play,
   * and the page says so.
   */
  readonly audio?: import('../../channels/whatsapp/media.js').AudioFetcher;
  /** WA — the business's own number's fetcher, when it connected one. */
  readonly audioFor?: (businessId: string) => Promise<import('../../channels/whatsapp/media.js').AudioFetcher | undefined>;
  /**
   * P3 — Practice: a practice message joins the inbound queue, on the
   * workspace's own copy, like a customer's. Absent → Practice can be read,
   * and nothing typed there is answered (the page is not offered to write in).
   */
  readonly enqueueInbound?: (job: InboundJob) => Promise<void>;
  /**
   * M37 — reads a photographed price sheet. ABSENT IS A LEGITIMATE STATE:
   * without it, photographing a page refuses honestly and says so, while
   * everything else — including image MATCHING, which is a different port —
   * keeps working.
   */
  readonly pageTranscriber?: PageTranscriber;
  /** D6 — a receipt, invoice or bill read for the books; absent, the owner drafts by hand. */
  readonly documentReader?: DocumentReader;
  /** EXT — the model extractor, for the lines a list's parser could not make a product of; absent: the button is not offered. */
  readonly catalogExtractor?: CatalogExtractor;
  /** EXT — a page of her site read into facts she ticks; absent: the form is not offered. */
  readonly pageFactsReader?: PageFactsReader;
  /** G10 — translates a draft for its owner to check; never sent. Absent: the button says so. */
  readonly draftTranslator?: DraftTranslator;
  /** H4 (jury fix) — the reply box's tools (src/advisor/rewrite.ts); never sent. Absent: the tools are not drawn. */
  readonly replyRewriter?: ReplyRewriter;
  /** The advisor batch — the advisor's pool, read-only at the server (`createReadOnlyDb`). Absent: the advisor cannot answer here. */
  readonly advisorDb?: Db;
  /** The advisor batch — the model that words the advisor's facts. Absent: the advisor cannot answer here. */
  readonly advisorModel?: AdvisorModel;
  /** 0130 — each person's own advisor history (src/advisor/memory.ts). Absent: nothing is kept here. */
  readonly advisorMemory?: AdvisorMemory;
  /** A4 (0174) — the workspaces' documents, in each one's residency. The books pages use it (A6). */
  readonly documents?: DocumentStores;
  /** 0130 — who words the advisor's answers, recorded on each kept turn. */
  readonly advisorProvider?: { readonly name: string; readonly model: string };
  /** K8 — how a store's public product list is read; the public-internet-only fetcher unless a test gives a fake store. */
  readonly storeFetcher?: StoreFetcher;
  /**
   * Block 4.4 — the requests to a Shopify store: the owner's own app reading its products, and the storefront's
   * password check. The real one (src/net/shopifyAdmin.ts) unless a test gives one that records every request. A
   * composition that fakes the store (`storeFetcher`) and not this asks no storefront anything.
   */
  readonly shopifyTransport?: ShopifyTransport;
  /** G5b — the installation's push keys and the way out to a push service; absent: no phone alerts. */
  readonly push?: PushOut | null;
  /** CH4 — where Nomi stands with Meta (`META_APP_REVIEW`); absent: the panel is not drawn. */
  readonly metaReview?: MetaReview | null;
  /**
   * The warmth run, phase 9 (V1-006) — the component gallery is served at all:
   * a page for whoever builds the product, walked by the screenshots tool on a
   * local instance (`COMPONENT_GALLERY=on`, which the run-nomi smoke script
   * sets). Absent or false — every normal installation — it is no page.
   */
  readonly componentGallery?: boolean;
  /** The Split Today preview (`SPLIT_TODAY=on`): Today drawn as the Sales and Books panels. Off, Today is what it was. */
  readonly splitToday?: boolean;
  /**
   * CC-10 — where a crashed page is written down (`app_errors`, and the
   * operator's e-mail). Absent, a crash is only logged, as before.
   */
  readonly reportError?: ReportError;
  /** Rule 195 — the commit this process runs (`RAILWAY_GIT_COMMIT_SHA`), for the operator console. Absent: not deployed from git. */
  readonly runningCommit?: string | null;
};

/**
 * NOTHING IS PUBLIC EXCEPT WHAT IS DECLARED HERE.
 *
 * ONE list, in the module that registers the routes. It used to be two — a
 * `PUBLIC` array inside `tests/integration/public-routes.test.ts` and another
 * inside `tools/list-routes.mjs`, which `verify-remote.sh` uses to probe a
 * deployed host. M40.2 added two public routes, updated the first copy, and the
 * DEPLOY failed on the second: the remote check reported `/u` answering a
 * stranger with a 404 where it wanted a redirect.
 *
 * That is the transcription defect this repo keeps paying for, and the fix is
 * the same one every time. Both consumers now read this.
 *
 * Every entry is an argument, not an exception. Adding one is a decision about
 * what a stranger may reach.
 */
export const PUBLIC_ROUTES: readonly {
  readonly method: 'GET' | 'POST'; readonly url: string; readonly why: string;
}[] = [
  { method: 'GET', url: '/', why: 'redirects to /login or /app; reveals nothing either way. On a SITE_HOSTS host it is the public site, which reads nothing and names no tenant' },
  { method: 'GET', url: '/site', why: 'Phase 5 — the public site, previewed on any host and marked noindex; reads nothing and names no tenant' },
  // The multi-page site (2026-12-04): each page at /site/<page> on any host (noindex), and at /<page> on a site host only.
  ...['inbox', 'replies', 'control', 'orders', 'copilot', 'books', 'channels', 'pricing', 'trust', 'help'].flatMap((page) => [
    { method: 'GET' as const, url: `/site/${page}`, why: 'the multi-page site: one of its pages, previewed on any host and marked noindex; fixed words, reads nothing, names no tenant' },
    { method: 'GET' as const, url: `/${page}`, why: 'the multi-page site: one of its pages on a SITE_HOSTS host; anywhere else not found. Fixed words, reads nothing, names no tenant' },
  ]),
  { method: 'GET', url: '/request', why: 'V9 (0253) — the site\'s invitation request form while sign-up is by invitation (sign-up itself when open); noindex, reads nothing, names no tenant' },
  { method: 'GET', url: '/request/sent', why: 'V9 (0253) — "Sent": a fixed page, nothing typed in its address' },
  { method: 'POST', url: '/request', why: 'V9 (0253) — keeps a request through keep_site_request: a trap field, the sign-up\'s per-caller limits and the bot check first; never signs anyone in' },
  { method: 'GET', url: '/login', why: 'the login form itself' },
  { method: 'POST', url: '/login', why: 'submitting an e-mail and password, or an access code' },
  { method: 'GET', url: '/login/set-password', why: '0078 — the one-time link tools/add-login.mjs prints: shows which e-mail it sets a password for, spends nothing' },
  { method: 'POST', url: '/login/set-password', why: '0078 — saves the password the owner chose and spends the link, once; throttled like the door' },
  { method: 'GET', url: '/login/forgot', why: 'PWR — asks which e-mail to send a link to; names no tenant; only where the installation sends system mail' },
  { method: 'POST', url: '/login/forgot', why: 'PWR — mails a one-time link (0084) if the address signs in here; the same words and the same answer time either way; throttled per caller, three links an hour per login in the database' },
  { method: 'GET', url: '/signup', why: 'A1 — how a factory gets a workspace; names no tenant, and says nothing about which e-mails have one' },
  { method: 'POST', url: '/signup', why: 'A1 — creates a tenant through provision_account only; throttled, and gated by SIGNUP_MODE' },
  { method: 'GET', url: '/verify', why: 'A3 — where the e-mailed code is typed; renders only for a browser holding the signed pending cookie, and shows the address masked' },
  { method: 'POST', url: '/verify', why: 'A3 — redeems a code: five tries and ten minutes per code, counted in the database' },
  { method: 'POST', url: '/verify/resend', why: 'A3 — a new code for the same waiting sign-up; six an hour per address, counted in the database' },
  { method: 'GET', url: '/locale', why: 'switching language before signing in' },
  { method: 'GET', url: '/payment/return', why: 'Invoice payment return information only: ignores query values, reveals no invoice or customer, and records no payment' },
  { method: 'POST', url: '/hooks/shopify', why: 'Rule 194 (0286) — Shopify\'s webhooks for Nomi\'s own app: the raw body\'s signature checked with the app\'s secret first; uninstalled or a store\'s redaction archives that store\'s connection, and nothing is returned' },
  { method: 'POST', url: '/hooks/stripe/connect', why: 'Connected-account event receipt: verifies the separate raw-body signature and mode before retaining minimal event identifiers' },
  { method: 'GET', url: '/p/:token', why: 'M35 — the buyer proof link. The unguessable token IS the credential' },
  { method: 'GET', url: '/pi/:token', why: 'Phase 2c — the proforma link. The unguessable token IS the credential; it opens the one order it names, as a document' },
  /*
   * 0235 — a catalogue photo Meta fetches with no session; the token is the only key. Its guards
   * (`wa_catalogue_image_business`, `catalogueImage`, `registerCatalogueRoutes`): a 256-bit random token, compared whole;
   * only for a batch item the owner ticked, while it is published or inside its 15-minute lease (expired, revoked,
   * unticked, replaced or since changed: 404); never for a practice copy or a switched-off workspace; the bytes re-read in the
   * workspace's own tenant transaction; no session is read or set, so signed in, signed out and another workspace get
   * the same answer; `private, no-store`, `noindex`, `no-referrer`, `nosniff`. Proven in `wa-catalogue.test.ts`.
   */
  { method: 'GET', url: '/catalogue-media/:token', why: '0235 — a photo of an owner-ticked catalogue item, fetched by Meta with no session. The unguessable token IS the credential and lapses with the publication; the bytes only, the same answer to anyone' },
  { method: 'GET', url: '/inv/:token/:name', why: '0226 — an invoice as a PDF, rendered on demand for the channel that fetches it (WhatsApp, Messenger, Telegram). The unguessable token IS the credential and expires; the bytes only — no business id, no customer beyond what the invoice names' },
  { method: 'GET', url: '/media/:token/:name', why: '0247 — a file, a voice message or a GIF a person sent in a chat: the channel fetches it by this unguessable address. The bytes, their type and their name only — no conversation, no business' },
  { method: 'GET', url: '/media/:token', why: 'Phase 2d — a product photo the owner sent in a chat: Meta and WhatsApp fetch it by this unguessable address. The bytes only — no product, no business' },
  { method: 'GET', url: '/chat/:key', why: 'S7 — a business\'s chat page. The unguessable key IS the address the owner shares; it shows only this browser\'s own conversation (its cookie), and nothing while the page is off' },
  { method: 'POST', url: '/chat/:key', why: 'S7 — a message to that page, stored once and queued like a webhook\'s; throttled per caller; refused while the page is off or the workspace frozen' },
  { method: 'GET', url: '/chat/:key/widget.js', why: 'S7 — the chat button for the business\'s own site: the same script for every visitor of that page, naming only its key; it makes the visitor\'s handle in their own browser' },
  { method: 'GET', url: '/chat/:key/logo', why: 'Rule 173 — the logo the business gave its invoices, shown in its chat window\'s head: the picture only, nothing else of the business; 404 while the page is off or there is none' },
  { method: 'GET', url: '/chat/:key/mark', why: 'S7 — the page\'s own newest-line mark, for this browser\'s conversation only: a number and an id, nothing said' },
  { method: 'GET', url: '/u', why: 'M40.2 — one-click unsubscribe. Renders only; the signed token is the credential' },
  { method: 'POST', url: '/u', why: 'M40.2 — one-click unsubscribe. Suppresses exactly the address the signature names' },
  { method: 'POST', url: '/hooks/email', why: 'M40.2 — provider bounce/complaint events, HMAC-verified before a byte of body is read' },
  { method: 'POST', url: '/hooks/email/inbound', why: 'C4.c — a buyer\'s reply to her e-mail, HMAC-verified; the tenant comes from the mail he quoted' },
  { method: 'GET', url: '/privacy', why: 'what is kept about the people who write in — Meta reads it before the app may go live; names no tenant' },
  { method: 'GET', url: '/data-deletion', why: 'how they have it removed — the page Meta requires beside the privacy one; names no tenant' },
  { method: 'GET', url: '/closed', why: '0126 — where an owner lands, signed out, after closing a workspace: says it was erased; reads nothing and names no tenant' },
  { method: 'GET', url: '/terms', why: 'the terms a business accepts by using this — Meta\'s Terms of Service URL; names no tenant' },
  { method: 'GET', url: '/cookies', why: 'PRE-LAUNCH item 5 — the cookie policy, the privacy page\'s own cookie section at its own address; names no tenant' },
  { method: 'GET', url: '/refunds', why: 'PRE-LAUNCH item 5 — the refund terms, linked beside the subscribe button; reads the installation\'s trial, names no tenant' },
  { method: 'GET', url: '/sw.js', why: 'G5b — the phone\'s own worker: shows an alert Nomi sent and opens the app when it is tapped. The same text for everyone; names no tenant' },
  { method: 'GET', url: '/offline', why: 'Rule 191 — what an installed Nomi shows when it opens with no connection; the phone\'s worker keeps it. Reads nothing and names no tenant' },
  { method: 'GET', url: '/manifest.webmanifest', why: 'G5b — what a phone needs to install the app on its home screen; names no tenant' },
  { method: 'GET', url: '/assets/icon-192.png', why: 'G5b — the app\'s home-screen icon; names no tenant' },
  { method: 'GET', url: '/assets/icon-512.png', why: 'G5b — the app\'s home-screen icon; names no tenant' },
  { method: 'GET', url: '/assets/icon-maskable-512.png', why: 'The seal (2026-10-31) — the home-screen icon a launcher may crop to its own shape; names no tenant' },
  { method: 'GET', url: '/assets/apple-touch-icon.png', why: 'The seal (2026-10-31) — the icon an iPhone puts on its home screen, at its own 180; names no tenant' },
  { method: 'GET', url: '/assets/mail-seal.png', why: 'Rule 169 (2026-12-12) — the seal at the head of Nomi\'s own mail, which is read signed out; names no tenant' },
  { method: 'GET', url: '/favicon.ico', why: 'The seal (2026-10-31) — the coin a browser asks for by name when a page names none it can draw; names no tenant' },
  { method: 'GET', url: '/assets/help/:file', why: 'Rule 81 — the eight Help lessons and their stills, recorded on a demo shop: the same files for everyone, read from the build, never from the database; names no tenant. Only names of the folder\'s one shape are served' },
  { method: 'GET', url: '/assets/:file', why: 'V1 close-out — the stylesheets, and (CC-26) the one script, addressed by their content. The door and the public pages are drawn before anyone signs in; the same text for everyone, read from the build, never from the database; names no tenant' },
];

/** My business's address before the positioning rewrite; it redirects (below). */
export const LEGACY_BUSINESS = '/app/' + 'factory';

/** G10 — the owner's language, as the model is asked to translate into it. */
export const TRANSLATE_INTO: Record<Locale, string> = { en: 'English', zh: 'Simplified Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French' };

/** Everything the routes share: the session, the guards, the page helpers. Built once per app. */
export function buildWebKit(app: FastifyInstance, deps: WebDeps) {
  const codec = makeSessionCodec(deps.sessionSecret);

  /**
   * M37 — multipart, from the maintainers of the framework already here.
   *
   * NOT HAND-ROLLED, on purpose. A multipart parser is a parser over untrusted
   * input with a known catalogue of DoS vectors — unbounded parts, filename
   * traversal, boundary confusion — and this repo declines to hand-roll that
   * class of thing everywhere else. The five-dependency discipline is about
   * frameworks, not about a first-party parser for a framework already in use.
   *
   * EVERY LIMIT IS SET EXPLICITLY, with the inherited default named, because
   * two of them are unbounded and one is too small for the actual photograph:
   *
   *   fileSize      8 MB   RAISED. The plugin falls back to Fastify's
   *                        bodyLimit, 1 MB — smaller than a phone photo of a
   *                        page, so the feature would refuse every real one.
   *                        Set here rather than left to bodyLimit, which is a
   *                        different setting someone will change for another
   *                        reason and silently move this.
   *   files         1      NO DEFAULT — unlimited. One page per review; a
   *                        second file is a request no form of ours makes.
   *   fields        4      NO DEFAULT — unlimited. This form posts none.
   *   parts         6      Down from 1000.
   *   fieldSize     1 KB   Down from 1 MB.
   *   fieldNameSize 100    The busboy default, stated so a change is visible.
   *   headerPairs   200    Down from 2000 — part headers are three or four in
   *                        every real request.
   *
   * The filename is never used: the upload becomes base64 in memory and is
   * never written to disk, so path traversal has nothing to traverse.
   */
  void app.register(multipart, {
    limits: {
      fileSize: 8 * 1024 * 1024,
      files: 1,
      parts: 6,
      fields: 4,
      fieldSize: 1024,
      fieldNameSize: 100,
      headerPairs: 200,
    },
  });

  // Owner login posts a form; parse urlencoded bodies (dependency-free).
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' },
    (_req, body, done) => {
      try { done(null, Object.fromEntries(new URLSearchParams(body as string))); }
      catch (e) { done(e as Error, undefined); }
    });

  const sessionOf = (req: FastifyRequest): OwnerSession | null =>
    codec.verify(parseCookies(req.headers.cookie)[COOKIE], Date.now());

  /**
   * M47 — WHO is this request, for the four things only the owner may do.
   *
   * A session signed before this milestone carries no person, and that is
   * read as the OWNER — which is what it could only have been when the access
   * code was a single owner. Nobody is logged out by a deploy, and nobody is
   * silently demoted either.
   */
  const personOf = (s: OwnerSession): Person =>
    s.person ?? { id: 'owner', name: 'Owner', isOwner: true };

  /**
   * The owner-only gate. One predicate (`mayDo`), one distinction, called at
   * every route in `OWNER_ONLY` — and a test walks those routes to prove none
   * of them forgot. It refuses with a redirect and a sentence rather than a
   * 403, because a sales assistant who taps the wrong thing is not an attacker.
   */
  /**
   * J7 (rule 138) — may this session do it NOW? The owner, or a team lead on one of the lead's three things. The
   * lead is read from the person's own row each time, never from the cookie: a role the owner changes on Team holds
   * at the next tap, both ways, without anyone signing in again.
   */
  const mayNow = async (s: OwnerSession, action: OwnerOnlyAction): Promise<boolean> => {
    const p = personOf(s);
    if (p.isOwner) return true;
    if (!(LEAD_MAY as readonly string[]).includes(action)) return false;
    return mayDo({ ...p, kind: await personKindOf(s.businessId, p.id) }, action);
  };
  /** J7 — reads the whole team's report: the owner, or a team lead (read live, as `mayNow`). */
  const seesTeamNow = async (s: OwnerSession): Promise<boolean> => {
    const p = personOf(s);
    return p.isOwner || seesTeamReport({ isOwner: false, kind: await personKindOf(s.businessId, p.id) });
  };
  const ownerOnly = async (
    req: FastifyRequest, reply: FastifyReply, action: OwnerOnlyAction, back: string,
  ): Promise<OwnerSession | null> => {
    const s = sessionOf(req);
    if (!s) { await reply.redirect('/login'); return null; }
    if (!(await mayNow(s, action))) {
      // Rule 121 — a page only opened is not an action refused: say whose the page is.
      await flashTo(reply, `${back}`, req.method === 'GET' || req.method === 'HEAD' ? 'staff.pageIsOwners' : 'staff.notAllowed');
      return null;
    }
    return s;
  };

  /**
   * G9a — one cookie writer, for any cookie, by NAME. It used to write only
   * the session cookie; a second secret-bearing cookie deserves the same
   * flags, not a hand-copied set that forgets `Secure` in production.
   */
  const writeCookie = (
    reply: FastifyReply, name: string, value: string, o: { readonly path: string; readonly maxAgeSec: number },
  ) => {
    const flags = ['HttpOnly', `Path=${o.path}`, 'SameSite=Lax', `Max-Age=${o.maxAgeSec}`];
    if (deps.secureCookie) flags.push('Secure');
    reply.header('set-cookie', `${name}=${value}; ${flags.join('; ')}`);
  };
  const setCookie = (reply: FastifyReply, token: string, maxAgeSec: number) =>
    writeCookie(reply, COOKIE, token, { path: '/', maxAgeSec });

  /**
   * A1 + D5 — the one sentence after a POST, and where it now travels.
   *
   * `flashTo` replaces `reply.redirect(`${path}?flash=${t(locale, key)}`)` at
   * every route that ends in a notice. It carries the KEY, not the sentence,
   * in a signed cookie rather than the address bar — the reasons are in
   * `flash.ts`. It returns whatever `reply.redirect` returns, so a caller that
   * wrote `return reply.redirect(…)` keeps writing `return flashTo(…)`.
   *
   * `takeFlash` is the other half: read once, clear, translate in the locale
   * of the page being DRAWN rather than the one that posted.
   */
  const noticeOnNextPage = (
    reply: FastifyReply, key: MessageKey | readonly FlashPart[], params?: Record<string, string | number>, undo?: string, door?: FlashDoor,
  ): void => {
    const parts = typeof key === 'string' ? [{ key, ...(params ? { params } : {}) }] : key;
    writeCookie(reply, FLASH_COOKIE, mintFlash(deps.sessionSecret, parts, Date.now(), undo, door),
      { path: '/', maxAgeSec: Math.ceil(FLASH_TTL_MS / 1000) });
  };

  /** Phase 5 — `undo`: the thing's own `…/restore`, offered on the notice instead of asking first. */
  const flashTo = (
    reply: FastifyReply, path: string, key: MessageKey | readonly FlashPart[], params?: Record<string, string | number>, undo?: string, door?: FlashDoor,
  ): FastifyReply => {
    noticeOnNextPage(reply, key, params, undo, door);
    return reply.redirect(path);
  };

  const takeFlash = (req: FastifyRequest, reply: FastifyReply): Flash | null => {
    const raw = parseCookies(req.headers.cookie)[FLASH_COOKIE];
    if (raw === undefined) return null;
    // Cleared whether or not it verified: a token this build cannot read is
    // still a cookie that would be presented on every page after this one.
    writeCookie(reply, FLASH_COOKIE, '', { path: '/', maxAgeSec: 0 });
    return readFlash(deps.sessionSecret, raw, localeOf(req), Date.now());
  };

  /**
   * S1 — A REMOVED PERSON IS SIGNED OUT, and so is every other session of
   * someone who changed her password.
   *
   * The cookie alone kept verifying for seven days whatever happened to the
   * person it named. Every workspace request now asks whether that person still
   * works here — once a minute at most, and at once in this process after a
   * removal or a password change (the cache entry is dropped there).
   *
   * THE TWO DIRECTIONS OF FAILURE ARE DIFFERENT, as they are at the door. If
   * the question cannot be asked, the OWNER still gets in: her way into her own
   * business must not depend on a query. Anyone else is sent to sign in again,
   * cookie intact, so they are back the moment the database is.
   *
   * The environment's owner before M47 has no person row ('owner'); there is
   * nothing to look up and her code is her credential, so she is let through.
   */
  const liveness = makeLivenessCache();
  /**
   * 0243 — which sessions were signed out of. One ended here is known at once (and for good: the id is never reused);
   * one that is not is asked of the database again after a minute, as liveness is, so a sign-out handled by another
   * process is honoured within a minute and a request costs no query in the common case. A failed read is null: the
   * gate then treats it as liveness treats one (the owner through, anyone else to sign in again).
   */
  const endedSessions = (() => {
    const endedHere = new Map<string, number>();
    const notEnded = new Map<string, number>();
    const AGAIN_MS = 60_000;
    const prune = (m: Map<string, number>, now: number) => { if (m.size > 10_000) for (const [k, t] of m) if (t < now) m.delete(k); };
    return {
      async ended(sid: string, now: number): Promise<boolean> {
        if (endedHere.has(sid)) return true;
        const until = notEnded.get(sid);
        if (until !== undefined && until > now) return false;
        if (await sessionEnded(deps.db, sid)) { endedHere.set(sid, now + SESSION_TTL_MS); prune(endedHere, now); return true; }
        notEnded.set(sid, now + AGAIN_MS); prune(notEnded, now);
        return false;
      },
      async end(sid: string, expMs: number, now: number): Promise<void> {
        endedHere.set(sid, expMs); notEnded.delete(sid); prune(endedHere, now);
        await endSession(deps.db, sid, expMs);
      },
    };
  })();
  const PERSON_ID =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  /**
   * R4 (Intuit's App Assessment, item 9) — NOTHING IS KEPT BY A BROWSER OR A PROXY unless its route says so: an
   * answer without its own cache-control is `no-store` (never merely no-cache or private). Where the deployment is
   * served over HTTPS (secure cookies), browsers are told to keep to it (HSTS, a year; subdomains not claimed).
   */
  app.addHook('onSend', async (_req, reply, payload) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    if (deps.secureCookie && !reply.hasHeader('strict-transport-security')) reply.header('strict-transport-security', 'max-age=31536000');
    return payload;
  });
  // Rule 156 — text travels compressed (compress.ts); after the hook above, so it sees each answer's cache-control.
  registerCompression(app);
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/app')) return;
    const s = sessionOf(req);
    // 0243 — a session its owner signed out of is over, whoever presents a copy of the cookie: the access code's
    // owner included, who has no person row for the check below.
    if (s?.sid) {
      const ended = await endedSessions.ended(s.sid, Date.now()).catch(() => null);
      if (ended === true) {
        setCookie(reply, '', 0);
        return reply.redirect('/login');
      }
      // A failed read is not an ended session: as liveness does below, the owner goes through and anyone else is sent
      // to sign in WITH the cookie kept, so the next request after the database is back still works.
      if (ended === null && !(s.person?.isOwner ?? true)) return reply.redirect('/login');
    }
    const person = s?.person;
    if (!s || !person || !PERSON_ID.test(person.id)) return;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return;
    const key = livenessKey(s.businessId, person.id);
    const now = Date.now();
    let v = liveness.get(key, now);
    if (!v) {
      try {
        v = await readLiveness(deps.db, bid.value, person.id, true);
        liveness.set(key, v, now);
      } catch {
        if (person.isOwner) return;
        return reply.redirect('/login');
      }
    }
    if (sessionStands(v, s.pv)) return;
    setCookie(reply, '', 0);
    return reply.redirect('/login');
  });

  /**
   * Phase 5 — the site host serves the site, never the app. An app address
   * asked there goes to the same path on `PUBLIC_BASE_URL` (301; 308 for a
   * form, so a POST stays a POST), which keeps every session cookie on the
   * app's host. The S1 hook above only acts on a session cookie, which the
   * site host never sets. Without `PUBLIC_BASE_URL` it does nothing: there is
   * no other host to send anyone to.
   */
  const siteHosts = siteHostsInForce(deps.siteHosts ?? [], deps.publicBaseUrl);
  const onSiteHost = (req: FastifyRequest): boolean =>
    siteHosts.size > 0 && siteHosts.has(hostOf(req.headers.host));
  /** Phase 9 — where a public page's "Nomi" leads: the site, at `/` on its own host, `/site` on the app's. */
  const siteOf = (req: FastifyRequest): string => (onSiteHost(req) ? '/' : '/site');
  app.addHook('onRequest', async (req, reply) => {
    if (!onSiteHost(req) || !isAppPath(req.url)) return;
    const to = appAddress(deps.publicBaseUrl, req.url);
    if (!to) return;
    return reply.redirect(to, req.method === 'GET' || req.method === 'HEAD' ? 301 : 308);
  });

  /**
   * The positioning rewrite (2026-09-30) — My business lives at /app/business;
   * "factory" was the export trade's word. The old address answers for good: a
   * page load moves (301), a form posted from a page open before the change is
   * carried over with its body (308). Page addresses never move without this.
   */
  app.addHook('onRequest', async (req, reply) => {
    const u = req.url;
    if (u !== LEGACY_BUSINESS && !u.startsWith(`${LEGACY_BUSINESS}/`) && !u.startsWith(`${LEGACY_BUSINESS}?`)) return;
    return reply.redirect(`/app/business${u.slice(LEGACY_BUSINESS.length)}`,
      req.method === 'GET' || req.method === 'HEAD' ? 301 : 308);
  });
  // No page posts to these two any more. An old link lands on the page where each lives now (rule 104: the time zone
  // on Hours and closures, the currency on Currency; and a stranger, from there, on the door). An old form saves
  // nothing and is not posted again: 303, not 308.
  app.addHook('onRequest', async (req, reply) => {
    const path = req.url.split('?')[0];
    if (path !== '/app/settings/zone' && path !== '/app/settings/currency') return;
    return reply.redirect(path === '/app/settings/zone' ? HOURS_PAGE : CURRENCY_PAGE, req.method === 'GET' || req.method === 'HEAD' ? 301 : 303);
  });

  /**
   * A5.2 — the assistant's name, for this request. Every sentence that says
   * `{name}` is filled from the MAIN assistant of the signed-in business; a
   * page about one conversation narrows it to that conversation's own.
   * D — and, from the same look-up, whether the outreach area is shown and how
   * far setup has come (`workspaceFacts`). Callback-style and on preHandler on
   * purpose: the handler must run INSIDE the scope, and a scope opened before
   * the body is read is lost by the time the handler is called. A failed
   * look-up leaves the page nameless and badgeless — never an error page.
   *
   * Cached for a minute per business; every write below that can change one
   * of the three facts calls `facts.evict`, so the badge and the name never
   * lag behind the thing the owner just did.
   *
   * CC-14 — and the business's own name, which the shell leads with: read in
   * the same transaction, and forgotten with the rest when the profile is
   * saved (`/app/settings` evicts).
   */
  const facts = makeNameCache<WorkspaceFacts & { readonly business: string | null; readonly exportTrade?: boolean }>(deps.factsTtlMs);
  /**
   * B0 (0177) — the signed-in person, for the DATABASE: every tenant transaction from here to the reply says who is
   * asking (`app.viewer_id`), and the database shows an accountant no row of the sales side, whatever a route forgets.
   * Callback-style and before the facts hook, for the reason above: the handler, and every hook after this one, run
   * inside it.
   */
  /**
   * B11 (0262) — the paid calls a page or a post makes are noted in a scope of its own, and written with the spend it
   * records, split by kind of call and model (src/llm/meter.ts). Callback-style, first, for the reason above.
   */
  app.addHook('preHandler', (req, _reply, done) => {
    if (!req.url.startsWith('/app')) return done();
    metered(done);
  });
  app.addHook('preHandler', (req, _reply, done) => {
    const s = req.url.startsWith('/app') ? sessionOf(req) : null;
    if (!s) return done();
    // Rule 192 — and every model call the request makes is its workspace's (its own key where it gave one).
    asViewer(personOf(s).id, () => asWorkspace(s.businessId, done));
  });
  app.addHook('preHandler', (req, _reply, done) => {
    if (!req.url.startsWith('/app')) return done();
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) return done();
    const now = Date.now();
    /**
     * The design pass — the rail's one number: how many customers need the
     * owner now (Buyers' "Needs you"). Read FRESH for every page, never from
     * the minute's cache: a count that lags is a count that lies. A page's own
     * requests (the live line's question, a post) do not need it.
     */
    // A6 — who is looking, for the mode switch the shell offers (never cached: it is this request's person).
    const who = personOf(s);
    const viewerRole = who.isOwner ? 'owner' as const : who.kind === 'accountant' ? 'accountant' as const : 'team' as const;
    const withNeeds = (f0: WorkspaceFacts & { readonly business: string | null; readonly exportTrade?: boolean }) => {
      const f = { ...f0, viewerRole, messagingEnabled, ads: adsReady() !== null,
        channelsHere: { chat: deps.chatIngest !== undefined, telegram: deps.telegramBot !== undefined, tiktok: tiktokReady() !== null, tiktokShop: tiktokShopReady() !== null },
        paymentLinks: deps.stripeConnect?.config.live === true };
      // An accountant has no "Needs you": the books' rail does not count customers, and the database shows them none.
      if (req.method !== 'GET' || req.url.startsWith('/app/live') || viewerRole === 'accountant') return withWorkspace(f, done);
      // Phase 9 (V1-163) — counted for this reader, as their "Needs you" tab is.
      // The warmth run (w4-whole-03) — and when the latest customer began to wait, for the rail's mark.
      Promise.all([
        withTenantTx(deps.db, bid.value, (tx) => readBuyerCounts(tx, personOf(s).id)),
        newestWaiting(deps.db, bid.value).catch(() => null),
        // D4 — frozen or not, read fresh like the count: a page must never say frozen after a renewal, or miss a lapse.
        withTenantTx(deps.db, bid.value, (tx) => billingHoldReason(tx)).catch(() => f.frozenWhy),
        // Jury fix E15 — the one sending mark, read fresh for the pages that show it (Today, the Inbox, a conversation).
        SENDING_PAGES.test(req.url) ? withTenantTx(deps.db, bid.value, (tx) => readSendingState(tx, bid.value)).catch(() => undefined) : undefined,
        // Jury fix IA-M7 — Books' section sidebar counts what waits on its pages, read only on Books' own pages.
        f.books && /^\/app\/books(?:[/?]|$)/.test(req.url)
          ? withTenantTx(deps.db, bid.value, (tx) => readBooksWaiting(tx, bid.value, dayKey(new Date(), f.zone ?? 'UTC'))).catch(() => undefined) : undefined,
        // Rule 178 — what waits from the team for this person, for Team on the rail.
        withTenantTx(deps.db, bid.value, (tx) => teamNewFor(tx, bid.value, who)).catch(() => 0),
      ]).then(
        ([c, newest, frozenWhy, sending, books, teamNew]) => withWorkspace({ ...f, needsYou: c.waiting, teamHolds: c.team, teamNew, needsYouAt: railMomentOf(newest?.at), frozen: frozenWhy !== null, frozenWhy,
          ...(sending ? { sending } : {}),
          ...(books ? { sideCounts: { '/app/books/invoices': books.overdue, '/app/books/bank': books.unmatched, '/app/books/spending': books.papers } } : {}) }, done),
        () => withWorkspace(f, done),
      );
    };
    const hit = facts.get(s.businessId, now);
    if (hit !== undefined) return withNeeds(hit);
    withTenantTx(deps.db, bid.value, async (tx) => ({
      ...(await workspaceFacts(tx, bid.value)),
      ...await (async()=>{const b=(await sql<{name:string|null;kind:string|null}>`select name,kind from businesses where id=${bid.value}::uuid`.execute(tx)).rows[0];return {business:b?.name??null,exportTrade:tradesForExport(b?.kind??null)};})(),
    })).then(
      // B0 — read as an accountant, the workspace's facts lack what the database keeps from them: never the cache's.
      (f) => { if (viewerRole !== 'accountant') facts.set(s.businessId, f, now); withNeeds(f); },
      () => done(),
    );
  });

  /**
   * D — the outreach area answers only where it is switched on. Hidden means
   * no route, not only no link: a page still reachable by URL is still
   * shipped. Runs after the facts hook, inside its scope; the answer is the
   * same not-found page as any wrong address.
   */
  app.addHook('preHandler', async (req, reply) => {
    // A stranger is not told what exists here: the route answers with the same
    // login redirect as every other address.
    if (req.is404) return; // Let the not-found handler draw the authenticated shell once.
    if (isOutreachRoute(req.url) && sessionOf(req) && !outreachShown()) return reply.callNotFound();
  });

  /** The business's kind, country and Moroccan identifiers: what B14's and B17's pages are shown by. */
  const kindAndCountryOf = async (bid: BusinessId) => (await withTenantTx(deps.db, bid, (tx) =>
    sql<{ kind: string | null; country: string | null; ice: string | null; taxId: string | null; rc: string | null }>`
      select kind, country, legal_ice as ice, legal_if as "taxId", legal_rc as rc from businesses where id = ${bid}::uuid`.execute(tx))).rows[0]
    ?? { kind: null, country: null, ice: null, taxId: null, rc: null };

  /**
   * Audit B14 and B17 — pages a business of another kind or country is not shown, answered like a wrong address:
   * the export trade's terms and samples (`tradesForExport`: a shop, a brand or an agency gets 404, its forms too),
   * and the Moroccan FEC and CGNC chart (`keepsMoroccanBooks`: books with no country, or another, get 404). Read only
   * on those addresses; a stranger still gets the login redirect.
   */
  app.addHook('preHandler', async (req, reply) => {
    if (req.is404) return;
    const exportRoute = isExportRoute(req.url);
    const moroccoRoute = !exportRoute && isMoroccanBooksRoute(req.url);
    if (!exportRoute && !moroccoRoute) return;
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!bid?.ok) return;
    const b = await kindAndCountryOf(bid.value);
    if (exportRoute ? !tradesForExport(b.kind) : !keepsMoroccanBooks(b)) return reply.callNotFound();
  });

  /**
   * A5 (decision 12) — THE BOOKS' THREE ROLES, at every route. A books route (`BOOKS_ROUTES`) is reached only by
   * whom `booksMay` lets do its action: the owner all, the accountant see and export, staff nothing. And an
   * ACCOUNTANT reaches the books and nothing else: any other page sends them to the books, any other write is
   * refused. tests/integration/books-roles.test.ts walks every route the app registers against this.
   */
  app.addHook('preHandler', async (req, reply) => {
    if (req.is404) return;
    if (!req.url.startsWith('/app')) return;
    const s = sessionOf(req);
    if (!s) return;
    const who = personOf(s);
    const route = req.routeOptions.url;
    // A6 (0176) — where the books are off, they are not there: not found, as the outreach area is.
    // B18 — except to an accountant, whose every page leads to the books: a 404 there was a loop with no way out.
    // They land on the books' home, which says the books are off (`renderBooksOff`), and keep their own sign-in.
    // Jury fix I5 (rule 144): the switch itself answers with the books off — it is how an owner turns them on.
    if ((req.url.startsWith('/app/books') || req.url.split('?')[0]==='/app/settings/books' || req.url.startsWith('/app/settings/books/')) && req.url.split('?')[0] !== BOOKS_SWITCH_PATH && !booksShown()) {
      if (who.kind !== 'accountant') return reply.callNotFound();
      if (req.method === 'GET' && route === '/app/books') return;
      if (req.method === 'GET' || req.method === 'HEAD') return reply.redirect('/app/books');
      return flashTo(reply, '/app/books', 'books.flash.onlyBooks');
    }
    const books = booksRouteOf(req.method, route);
    if (books) {
      if (booksMay(who, books.action)) return;
      return flashTo(reply, who.kind === 'accountant' ? '/app/books' : '/app',
        who.kind === 'accountant' ? 'books.flash.postIsOwners' : 'staff.booksNotYours');
    }
    if (who.kind !== 'accountant' || ACCOUNTANT_ALSO.has(`${req.method} ${route}`)) return;
    // Rule 121 — the accountant is told why they are on the books instead of the page they opened. The home link
    // (`/app`) refuses nothing: the books are their home, so it goes there without a word.
    if (req.method === 'HEAD' || (req.method === 'GET' && req.url.split('?')[0] === '/app')) return reply.redirect('/app/books');
    if (req.method === 'GET') return flashTo(reply, '/app/books', 'books.flash.accountantPage');
    return flashTo(reply, '/app/books', 'books.flash.onlyBooks');
  });

  /**
   * D4 (the owner's decision, 2026-10-12) — FROZEN ON LAPSE: THE DASHBOARD IS
   * READ-ONLY. While the subscription is lapsed (`billing_held`, read fresh for
   * every write, never from the minute's cache), every change is refused with
   * one notice, except what must stay possible in a frozen workspace: starting
   * the subscription again; closing the workspace (or asking Nomi to) and taking
   * that back; a customer's deletion request; the owner's own password; and
   * taking someone's access away — a team member, a phone, a connection. Pages
   * still open (GET), taking a copy included. Nothing is sent or received
   * meanwhile (the send gate's `frozen`; the webhooks, the reply hook and the
   * mailbox reader drop what arrives).
   */
  const FROZEN_STILL_OPEN: readonly RegExp[] = [
    /^\/app\/settings\/billing\//,
    /^\/app\/settings\/data\/(close|delete|withdraw)$/,
    /^\/app\/conversations\/[^/]+\/deletion(\/(erase|dismiss))?$/,
    /^\/app\/settings\/account\/password$/,
    // Rule 104 — Account's one Save carries the password (and the person's own language): still theirs when frozen.
    /^\/app\/settings\/personal\/account$/,
    /^\/app\/settings\/people\/[^/]+\/remove$/,
    /^\/app\/settings\/alerts\/phone\/[^/]+\/remove$/,
    /^\/app\/connect\/(mail|meta|whatsapp)\/disconnect$/,
    // Block 6.1 — writing to Nomi for help changes nothing in the workspace; a frozen one may need it most.
    /^\/app\/help\/write$/,
  ];
  app.addHook('preHandler', async (req, reply) => {
    if (req.method === 'GET' || req.method === 'HEAD' || !req.url.startsWith('/app')) return;
    const path = req.url.split('?')[0] ?? '';
    if (FROZEN_STILL_OPEN.some((p) => p.test(path))) return;
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) return;
    const why = await withTenantTx(deps.db, bid.value, (tx) => billingHoldReason(tx));
    if (!why) return;
    const back = String(req.headers['referer'] ?? '');
    const to = (() => { try { const u = new URL(back, 'http://x'); return u.pathname.startsWith('/app') ? u.pathname : '/app'; } catch { return '/app'; } })();
    return flashTo(reply, to, why === 'trial_over' ? 'frozen.refused.trialOver' : 'frozen.refused');
  });

  // ADR-0008: locale from the owner's cookie, else Accept-Language, else 'en'.
  const localeOf = (req: FastifyRequest): Locale =>
    resolveLocale(parseCookies(req.headers.cookie)[LOCALE_COOKIE], req.headers['accept-language'] ?? null);

  /**
   * Render a full page: fills locale + path + avatar from the request/deps.
   * CC-26 — `live` is the page's live region (`liveRegion`), for the pages
   * that watch for something new while they are open.
   */
  /** The Split rail's foot: who is signed in. */
  // The owner, 2026-11-30: the face opens a profile bubble (who, their own pages, Log out), not Settings.
  const splitRail = (person: { readonly id: string; readonly name: string }, locale: Locale, path: string | null = null): { readonly me: string } => ({
    me: profileMenu(locale, person, path),
  });
  const page = (req: FastifyRequest, o: { title: string; active: string; bodyHtml: string; booksPath?:string; live?: string; wide?: boolean; split?: { readonly me: string } }): string => {
    const locale = localeOf(req), s = sessionOf(req), path = o.booksPath??req.url.split('?')[0]!;
    const bodyHtml = s && booksShown() && (path === '/app/books' || path.startsWith('/app/books/'))
      ? booksArea(o.bodyHtml, locale, o.booksPath??path, personOf(s))
      // Rule 158: the assistant's setup pages are drawn in the Settings window too, keeping their own frame inside it.
      : s && (path === '/app/settings' || settingsGroup(path) || hubFor(path, o.active) === 'settings') && path !== '/app/settings/components'
        ? settingsArea((settingsGroup(path) ? settingsPageLinks(locale,settingsGroup(path)!,path,personOf(s)) : '') + (assistantSection(path) ? assistantArea(o.bodyHtml, locale, path) : o.bodyHtml), locale, path, personOf(s))
        : s && assistantSection(path) ? assistantArea(o.bodyHtml, locale, path) : o.bodyHtml;
    // UI correction, Block 5 (check 6) — on the Books pages and their settings, every option's words are isolated on a
    // right-to-left page (an option cannot hold a <bdi>; `isolateOptions`).
    const books = /^\/app\/(?:settings\/)?books(?:\/|$)/.test(path);
    // The rail's foot names who is signed in on every page, not only Today and the Inbox (the owner, 2026-11-25).
    // Rule 196: drawn for this page, so the pop-up's Help opens this page's help.
    const me = s ? splitRail(personOf(s), locale, o.booksPath ?? req.url).me : o.split?.me;
    return shell({ ...o, ...(me ? { me } : {}), bodyHtml: books ? show.isolateOptions(locale, bodyHtml) : bodyHtml, locale, path: o.booksPath??req.url });
  };

  /**
   * CC-19 / A13 — the wrong address and the broken page, in her language.
   *
   * These are set on the ROOT instance, which also carries `/hooks/*` and
   * `/health` (see `mountCommandCenter` in main.ts) — so they may not simply
   * answer HTML. A caller that did not ask for HTML keeps Fastify's own JSON
   * shape, byte for byte: Meta's webhook retries, the uptime probe and every
   * integration test that reads `.json()` see exactly what they saw before.
   */
  const wantsHtml = (req: FastifyRequest): boolean =>
    String(req.headers['accept'] ?? '').includes('text/html');

  /**
   * CC-10 — a page that broke is written down (`app_errors`) and the operator
   * hears of it: the route PATTERN, never the address asked (it can carry a
   * token), never the body. Not awaited — the page answers now, whatever the
   * recorder is doing — and never allowed to throw into the error handler.
   */
  const recordCrash = (err: FastifyError, req: FastifyRequest): void => {
    if (!deps.reportError) return;
    try {
      void deps.reportError(err, 'web', {
        route: `${req.method} ${req.routeOptions?.url ?? '(no route)'}`,
        businessId: sessionOf(req)?.businessId ?? null,
      });
    } catch { /* the reporter never throws; the page must not depend on that */ }
  };

  app.setNotFoundHandler(async (req, reply) => {
    if (!wantsHtml(req)) {
      return reply.code(404).send({ message: `Route ${req.method}:${req.url} not found`, error: 'Not Found', statusCode: 404 });
    }
    // Phase 9 (V1-007) — a signed-in owner who mistyped an /app address stays
    // in the workspace: the shell, the rail, a way back. It showed the
    // signed-out door page ("Your digital employee's workspace", no rail).
    const signedIn = sessionOf(req);
    if (signedIn && (req.url === '/app' || req.url.startsWith('/app/'))) {
      const locale = localeOf(req);
      return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'error.notfound.title'), active: 'none',   // w4-whole-19 — a mistyped address is no entry's page
        bodyHtml: notFoundInside(locale),
      }));
    }
    return reply.code(404).type('text/html; charset=utf-8')
      .send(errorPage({ locale: localeOf(req), path: req.url, kind: 'notfound', signedIn: Boolean(signedIn), site: siteOf(req) }));
  });

  app.setErrorHandler(async (err: FastifyError, req, reply) => {
    // A refusal the code MEANT — a 4xx a route threw on purpose, a body over
    // the limit, a malformed multipart — is the framework's answer to give.
    // Only a genuine fault becomes the page that admits nothing.
    const status = err.statusCode ?? 500;
    if (status < 500) return reply.code(status).send(err);
    // One reference, in the log beside the reason and on the page without it.
    const reference = randomBytes(4).toString('hex');
    req.log.error({ err, reference }, 'unhandled error');
    recordCrash(err, req);
    if (!wantsHtml(req)) {
      return reply.code(500).send({ message: 'Internal Server Error', error: 'Internal Server Error', statusCode: 500 });
    }
    return reply.code(500).type('text/html; charset=utf-8')
      .send(errorPage({ locale: localeOf(req), path: req.url, kind: 'crash', reference, signedIn: Boolean(sessionOf(req)), site: siteOf(req) }));
  });

  /**
   * G9a — an owner-only PAGE. Only the POSTs were gated, so the pages behind
   * them — her floor, her people and the form that issues a way in — opened
   * for anyone signed in. Same predicate, same sentence as the POST gate,
   * sent back to where the page is reached from.
   */
  const ownerPage = (
    action: OwnerOnlyAction, active: string, back: string,
    render: (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale) => Promise<string> | string,
  ) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = await ownerOnly(req, reply, action, back);
    if (!s) return reply;
    const locale = localeOf(req);
    const body = await render(s, req, reply, locale);
    return reply.type('text/html; charset=utf-8').send(
      page(req, { title: t(locale, `nav.${active}` as MessageKey), active, bodyHtml: body }),
    );
  };

  /**
   * G10 — would a message she sends to this buyer LEAVE? The same facts the
   * send gate reads, asked when she presses the button, because the gate runs
   * later in the worker and cannot answer her in time. Since G10 it includes
   * the buyer's own 24-hour window.
   */
  const ownerSendVerdict = async (bid: BusinessId, conversationId: string, opts: { readonly notice?: boolean } = {}) =>
    (await ownerSendWindow(bid, conversationId, opts)).verdict;
  /**
   * WA-S — the same answer, and whether it goes as the reopening template: on
   * WhatsApp, after the customer's 24 hours, a business with the template
   * APPROVED may still answer — the template goes, the words wait in the box.
   */
  const ownerSendWindow = async (bid: BusinessId, conversationId: string, opts: { readonly notice?: boolean } = {}) => {
    /**
     * 0135 — the buyer said stop on this channel. Until they write again,
     * nothing goes — the owner's own words included (the owner's decision,
     * 2026-10-10) — except the line that answers the stop (`notice`). After
     * they write, a reply may go, and never as the reopening template.
     */
    const stop = opts.notice ? null : await withTenantTx(deps.db, bid, (tx) => standingOptOut(tx, bid, conversationId));
    if (stop && !stop.repliedSince) return { verdict: 'opted_out' as const, reopening: false };
    const pre = await withTenantTx(deps.db, bid, (tx) => ownerSendFacts(tx, bid, conversationId, whatsappConfigured));
    const reopen = pre.channel === 'whatsapp'
      ? await withTenantTx(deps.db, bid, (tx) => reopenFor(tx, bid, null)).catch(() => null)
      : null;
    const templateState = reopen ? 'approved' as const : deps.templateState ?? 'none';
    /**
     * C4.c — an e-mail thread has no WhatsApp lifecycle to be in. Her answer to
     * his reply is refused only by what binds e-mail: messaging must be live
     * (the outbound worker runs only then), and the channel's own window — none,
     * for e-mail — asked through `channelSendPlan`, so an unknown channel still
     * reads as windowed. Everything else is the send gate's, at send time.
     */
    if (pre.channel !== 'whatsapp') {
      if (!messagingEnabled) return { verdict: 'not_connected' as const, reopening: false };
      return {
        verdict: channelSendPlan(pre.channel, pre.lastInboundAt, new Date(), deps.templateState ?? 'none').action
          === 'wait_for_buyer' ? 'window_closed' as const : 'ok' as const,
        reopening: false,
      };
    }
    // The worker's own plan (window.ts `channelSendPlan`): the 24 hours, and D4's seven days for the template.
    const windowAction = channelSendPlan(pre.channel, pre.lastInboundAt, new Date(), templateState).action;
    if (stop && windowAction === 'send_template') return { verdict: 'opted_out' as const, reopening: false };
    const verdict = precheckOwnerSend(pre.facts, { ...pre, windowAction });
    return { verdict, reopening: verdict === 'ok' && windowAction === 'send_template' && reopen !== null };
  };

  /**
   * Wrap an authed page: verify session or redirect to /login. A render hands
   * back its body — or its body and, CC-26, the live region it watches with.
   */
  type Drawn = string | { readonly bodyHtml: string; readonly live?: string; readonly title?: string; readonly wide?: boolean; readonly split?: { readonly me: string } };
  const authed = (active: string, render: (s: OwnerSession, req: FastifyRequest, locale: Locale, reply: FastifyReply) => Promise<Drawn> | Drawn) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const locale = localeOf(req);
      const drawn = await render(s, req, locale, reply);
      return reply.type('text/html; charset=utf-8').send(
        page(req, { title: t(locale, `nav.${active}` as MessageKey), active, ...(typeof drawn === 'string' ? { bodyHtml: drawn } : drawn) }),
      );
    };

  // Bookmarks retain their query and browser-managed fragment. Mutations keep their existing handlers.
  const movedPage = (to: string) => async (req: FastifyRequest, reply: FastifyReply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    const target = new URL(to, 'http://localhost');
    const oldQuery = new URLSearchParams(req.url.split('?')[1] ?? '');
    for (const [key, value] of target.searchParams) oldQuery.set(key, value);
    const query = oldQuery.toString();
    return reply.redirect(target.pathname + (query ? `?${query}` : '') + target.hash, 302);
  };

  const customerTool = (title: MessageKey, render: Parameters<typeof authed>[1]) =>
    authed('customers', async (s, req, locale, reply) => {
      const drawn = await render(s, req, locale, reply);
      return typeof drawn === 'string'
        ? { title: t(locale, title), bodyHtml: customerArea(drawn, locale, 'outreach') }
        : { ...drawn, title: drawn.title ?? t(locale, title), bodyHtml: customerArea(drawn.bodyHtml, locale, 'outreach') };
    });
  const customerQuery = (req: FastifyRequest) => {
    const raw = (req.query ?? {}) as Record<string, unknown>;
    const value = (key: string): string | undefined => typeof raw[key] === 'string' ? raw[key] as string : undefined;
    return Object.fromEntries(['q', 'label', 'client', 'state', 'after', 'before', 'conversation', 'from', ...CUSTOMER_FILTER_KEYS]
      .flatMap((key) => { const v = value(key); return v === undefined ? [] : [[key, v]]; })) as Partial<Record<'q'|'label'|'client'|'state'|'after'|'before'|'conversation'|'from'|(typeof CUSTOMER_FILTER_KEYS)[number], string>>;
  };
  // Presentation context only: the command still authorises its own record and keeps its original endpoint.
  // With no field, retain the exact legacy redirect (including conversation-origin order navigation).
  const customerActionHref = (req: FastifyRequest, path: string): string => {
    const from = (req.body as {from?:unknown} | undefined)?.from;
    return typeof from === 'string' ? `${path}?from=${encodeURIComponent(customerReturnHref(from))}` : path;
  };

  /**
   * PHASE 6 OF THE UI REBUILD (2026-10-02) — a form sent back: the same page
   * (status 400), the refusal under the field it is about, and what was typed
   * still in the form. Which field each refusal is about; any other refusal
   * stays a notice after a redirect, as before.
   */
  const FIELD_OF: Readonly<Record<string, string>> = {
    'forbidden.flash.empty': 'term', 'forbidden.flash.duplicate': 'term',
    'rate.flash.missing': 'rate', 'rate.flash.not_a_number': 'rate', 'rate.flash.ambiguous': 'rate', 'rate.flash.not_positive': 'rate', 'rate.flash.same_currency': 'rate',
    'closures.flash.label_missing': 'label', 'closures.flash.from_missing': 'from', 'closures.flash.not_a_date': 'from',
    'closures.flash.to_missing': 'to', 'closures.flash.ends_before_starts': 'to', 'hours.holiday.daysBad': 'to',
    'business.kind.bad.kind': 'kind', 'business.kind.bad.country': 'country', 'business.kind.bad.website': 'website',
    'terms.flash.payment_missing': 'payment', 'terms.flash.payment_too_long': 'payment', 'terms.flash.incoterm_invalid': 'incoterm',
    'samples.flash.price_missing': 'price', 'samples.flash.not_a_number': 'price', 'samples.flash.ambiguous': 'price', 'samples.flash.negative': 'price',
    // Phase 7 — the calendar's own date.
    'calendar.flash.title': 'title', 'calendar.flash.day': 'day', 'calendar.flash.time': 'from', 'calendar.flash.order': 'to',
  };
  const keptFrom = (locale: Locale, key: string, values: Record<string, unknown>): Kept | null => {
    const field = FIELD_OF[key];
    if (!field) return null;
    const typed: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) if (typeof v === 'string') typed[k] = v;
    return { values: typed, field, text: t(locale, key as MessageKey) };
  };
  /**
   * The warmth run, phase 9 (w4-settings-a-24) — a form sent back is a PAGE,
   * drawn from a POST: the request's look-up reads the rail's count for a GET
   * only, so it is read here, as fresh as any page's. Without it the rail lost
   * its waiting count, and with it the live check (`data-rail`) that brings the
   * marker and the toast while the owner corrects the form.
   */
  const sentBack = async (req: FastifyRequest, reply: FastifyReply, active: string, bodyHtml: string) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    const waiting = s && bid?.ok
      ? await withTenantTx(deps.db, bid.value, (tx) => readBuyerCounts(tx, personOf(s).id)).then((c) => c.waiting, () => null)
      : null;
    return withNeedsYou(waiting, () => reply.code(400).type('text/html; charset=utf-8')
      .send(page(req, { title: t(localeOf(req), `nav.${active}` as MessageKey), active, bodyHtml })));
  };

  // The legal pages. Public and indexable — Meta fetches them before the app
  // may leave development mode, and a buyer follows them from a Page. They
  // read nothing from the database and name no tenant, so there is nothing
  // here for a stranger to probe.
  // Absent (a test that builds the app by hand), the default processor is
  // Anthropic's own API — which is what an installation with no override calls.
  // The advisor's history (§9.3) — the "who" list also names the transcriber and
  // the sign-up bot check, each only when this installation runs one: the bot
  // check from the very check the sign-up route uses, the transcriber from the
  // two variables the media ports are built from (worker/mediaPorts.ts), unless
  // the composition says otherwise.
  const legalFacts: LegalFacts = {
    transcriber: transcriberProcessor(process.env),
    ...(deps.legalFacts ?? { processor: DEFAULT_PROCESSOR, hosting: HOSTING }),
    botCheck: deps.botCheck ? { name: BOT_CHECK_WIDGET[deps.botCheck.provider].name, country: null } : null,
    // D18 (2026-11-06) — Stripe and the push services, named where this installation runs them: the deps that carry
    // their keys are built only from the variables that switch them on (main.ts).
    stripe: Boolean(deps.stripe),
    webPush: Boolean(deps.push),
  };

  // G1 — open sign-up asks every new address for a code, so it needs the
  // installation's own sender: without one, open reads as closed. BOT — and a
  // bot check before the code: without one, invite.
  const codeMail = deps.codeMail ?? deps.systemMail ?? null;
  const botCheck = deps.botCheck ?? null;
  /**
   * BOT (0114) — the operator's switch in the database, read on every request,
   * so closing sign-up takes effect at once, without a deploy. A read that
   * fails leaves the deployment's SIGNUP_MODE: it opens nothing the database
   * would not also have to write (a code, a workspace).
   */
  const signupModeNow = async (): Promise<SignupMode> => {
    const set = await signupModeSet(deps.db).catch(() => null);
    return signupModeInForce(set, deps.signupMode ?? 'invite', { mail: Boolean(codeMail), botCheck: Boolean(botCheck) });
  };
  const botWidget = botCheck ? { ...BOT_CHECK_WIDGET[botCheck.provider], siteKey: botCheck.siteKey } : null;
  /** G1 — the operator hears of each sign-up at once (the daily digest is the worker's). */
  const toldOfSignup = (businessId: string) => {
    if (!deps.systemMail) return;
    void notifyOperatorOfSignup({ db: deps.db, mail: deps.systemMail }, deps.businessId, businessId).catch(() => undefined);
  };
  // The second line of defence; the first is the per-login lock in the database.
  const loginThrottle = makeThrottle({ max: 20, windowMs: 5 * 60_000 });
  /**
   * Audit batch 3 (B11, 2026-10-30) — FIVE WRONG TRIES LOCK AN ADDRESS FOR THE CALLER WHO MADE THEM, whether or not it
   * signs in here. The lock answered 429 only for a real login (an unknown address kept answering 401), so five tries
   * told anyone which addresses exist — and any stranger could lock the owner out for fifteen minutes. Counted per
   * caller and address, in memory, the same for every address: "locked" says nothing about the address, and binds
   * only the caller who earned it.
   */
  const signInFailures = makeThrottle({ max: 5, windowMs: 15 * 60_000 });
  /**
   * PWR — the door can e-mail a link only where the installation sends system
   * mail, and (PWR2) knows its own address: the link in the mail must be
   * whole, and it is never built from the request's Host header, which the
   * asker writes.
   */
  const recoveryOn = Boolean(codeMail) && Boolean(deps.publicBaseUrl);
  /**
   * PWR2 — "Forgot your password?" is on the door wherever it leads somewhere:
   * a link by e-mail, or else the page that says who sets a new password.
   */
  const forgotOnDoor = recoveryOn || Boolean(deps.legalContact);
  const signupThrottle = makeThrottle({ max: 5, windowMs: 60 * 60_000 });
  const callerOf = (req: FastifyRequest): string => callerKey(req.headers['x-forwarded-for'], req.ip);
  const html = (reply: FastifyReply, code: number, body: string) =>
    reply.code(code).type('text/html; charset=utf-8').send(body);
  /** The language chosen before signing in, for a year (the switcher's `/locale` and the reset link's `l`). */
  const setLocaleCookie = (reply: FastifyReply, l: Locale): void => {
    const flags = ['Path=/', 'SameSite=Lax', 'Max-Age=31536000'];
    if (deps.secureCookie) flags.push('Secure');
    reply.header('set-cookie', `${LOCALE_COOKIE}=${l}; ${flags.join('; ')}`);
  };
  /**
   * Opens a session. `pv` is WHICH password it was opened with (S1) — read
   * back from the row, so a later change can end this session by no longer
   * matching it. An access code has no password and passes none.
   */
  const passwordVersionOf = async (businessId: string, personId: string): Promise<number | undefined> => {
    const bid = parseBusinessId(businessId);
    if (!bid.ok) return undefined;
    return (await readLiveness(deps.db, bid.value, personId).catch(() => null))?.passwordChangedAt ?? undefined;
  };
  const personKindOf = async (businessId: string, personId: string): Promise<'team' | 'lead' | 'accountant'> => {
    const bid = parseBusinessId(businessId);
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(personId)) return 'team';
    return withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ kind: 'team' | 'lead' | 'accountant' }>`
      select kind from people where id = ${personId}::uuid`.execute(tx)).rows[0]?.kind ?? 'team');
  };

  /** Jury fix S4: the signed-in person's own name, read fresh (a sign-in without a person row has none to change). */
  const accountName = async (s: OwnerSession): Promise<{ readonly name?: string }> => {
    const id = personOf(s).id; const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return {};
    const r = await withTenantTx(deps.db, bid.value, (tx) => sql<{ name: string }>`select name from people where id = ${id}::uuid and archived_at is null`.execute(tx));
    return r.rows[0] ? { name: r.rows[0].name } : {};
  };

  /**
   * One file, streamed as an attachment.
   *
   * THE THROTTLE IS PER BUSINESS, not per caller: six links on a page that a
   * browser may prefetch, against six queries that each read a whole table.
   * The budget is generous enough that pressing every link twice is fine and
   * tight enough that a loop is not. In memory, so it does not survive a
   * restart — it is a brake on a hammering loop, not a quota anybody is owed.
   */
  const exportThrottle = makeThrottle({ max: 30, windowMs: 10 * 60_000 });
  /** A request id as the form carries it; anything else never reaches the query. */
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // A5 — the books' home, and the copy from it: the owner's and the accountant's (the guard above decides who).
  const booksScopeOf = (req:FastifyRequest):BooksOverviewOptions => {
    const q=req.query as Record<string,unknown>;
    const ids=(key:string):string[]=>{const v=q[key];return (Array.isArray(v)?v:typeof v==='string'?[v]:[]).filter((x):x is string=>typeof x==='string');};
    return {today:booksToday(),cashAccountIds:ids('cash'),payableAccountIds:ids('payable'),transferAccountIds:ids('transfer')};
  };
  function sheetsReady(): boolean { return Boolean(deps.sheetsClient && deps.publicBaseUrl && deps.credentialKey); }
  // Books dates are calendar days in this request's workspace, matching books_today in the command services.
  const booksToday = () => dayKey(new Date(), workspaceZone());
  const bidOf = (s: OwnerSession) => { const b = parseBusinessId(s.businessId); return b.ok ? b.value : null; };
  /** The books' checklist as the Overview draws it: each step's state read from what is saved. */
  const booksSetupOf=(bid:BusinessId):Promise<BooksSetupState>=>withTenantTx(deps.db,bid,async(tx)=>{const v=await countryBooksOf(tx,bid),c=await closeState(tx,bid),a=await booksAccountsOf(tx,bid),m=await moneyAccountChoices(tx,bid);
      return {country:v.country,chart:v.accounts,start:c.start?.day??null,years:c.years.length,opening:await startingBalancesDone(tx,bid),accounts:!!a.salesJournalId&&!!a.receivableAccountId&&!!a.salesAccountId,
        identifier:!!v.ein||!!v.companyNumber||v.moroccanIds,money:m.filter(x=>x.marked||x.byRule).length};});
  function xeroReady(): boolean { return Boolean(deps.xeroClient && deps.publicBaseUrl && deps.credentialKey); }
  function qboReady(): boolean { return Boolean(deps.qboClient && deps.publicBaseUrl && deps.credentialKey); }
  // Asked three times a minute by every open tab: its request lines would bury
  // the log. A fault is still written (an error is above `warn`).
  const quiet = { logLevel: 'warn' } as const;

  /**
   * 0226 — the invoice, sent from wherever the owner pressed: the window is asked first (`ownerSendWindow`, as for a
   * photo: a closed window is a refusal the owner reads at once, and the reopening template carries no document), then
   * the one path (outbound/invoiceSend.ts). The flash key for what happened.
   */
  const sendInvoiceFrom = async (bid: BusinessId, invoiceId: string, actor: string, via?: 'chat' | 'email'): Promise<MessageKey> => {
    const cid = via === 'email' ? null : await invoiceConversation(deps.db, bid, invoiceId);
    if (cid) {
      const { verdict, reopening } = await ownerSendWindow(bid, cid);
      if (verdict !== 'ok') return `inbox.blocked.${verdict}` as MessageKey;
      if (reopening) return 'invoice.flash.window';
    }
    const r = await sendInvoice(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}), publicBaseUrl: deps.publicBaseUrl },
      { businessId: bid, invoiceId, actor, ...(via ? { via } : {}) },
    );
    if (r.outcome === 'queued') return messagingEnabled ? (r.carried === 'pdf' ? 'invoice.flash.sentPdf' : 'invoice.flash.sentLink') : 'inbox.flash.sentNotLive';
    if (r.outcome === 'no_email') return 'booksSend.flash.noEmail';
    return `invoice.flash.${r.outcome}` as MessageKey;
  };

  // ── M9.4 Channel Center: connection state over the existing channel layer ──
  // Two questions that were one until 2026-09-17. `whatsappConfigured` is about
  // the NUMBER: its lifecycle, activation, the Connect button, the test action.
  // `messagingEnabled` is about the WORKER: whether anything queued from these
  // pages leaves. A social-only installation answers no to the first and yes to
  // the second; one flag for both told her messaging was off while buyers were
  // writing to her Page.
  const whatsappConfigured = deps.provider !== 'disabled';
  const messagingEnabled = deps.messagingEnabled ?? whatsappConfigured;
  // G3 — connect the number the HOST is configured with. Owner-only under the
  // same decision as activation: it is the step that lets buyers' messages in.
  // The number is never read from the form.
  /**
   * C9 — connect the Page or the Instagram account buyers write to. Owner-only,
   * on the same list as activating messaging: it decides whose conversations
   * land in this factory's inbox. The account comes from the host's settings,
   * never from the form.
   */
  /**
   * The installation's own WhatsApp number, Page and Instagram account, set in the host's settings, are the
   * installation's own workspace's. Any other workspace connects its own (Embedded Signup, the Meta login) and is
   * neither offered these nor able to claim them. Before the IDOR audit (2026-10-08), any workspace's owner could
   * press Connect on them, and that number's or Page's customers would then have reached that workspace.
   */
  const hostChannels = (businessId: string) => hostChannelsFor(businessId, deps.businessId,
    { number: deps.connectableNumber ?? null, instagram: deps.instagramAccountId ?? null, messenger: deps.messengerPageId ?? null });

  /**
   * C9 / C10 — which inbound channels this host can offer, and which she
   * connected. One builder, read by the Channels page and by My business
   * (Phase 4b), so the two can never state a channel differently.
   */
  const inboundLinks = async (businessId: string): Promise<Map<OutreachChannel, InboundLink>> => {
    const linked = await metaLinkStatus(deps.db, businessId);
    // C10 — the login is offered whenever this installation has one; a Page she
    // connected herself is named, and is hers to disconnect.
    const login = deps.metaLogin && deps.publicBaseUrl && deps.credentialKey && deps.metaConnect
      ? { connectHref: '/app/connect/meta/start' } : {};
    const own = linked.account;
    const inboundLink = (kind: 'instagram' | 'messenger', hostConfigured: boolean, connected: boolean): InboundLink => ({
      configured: hostConfigured || 'connectHref' in login, connected, ...login,
      ...(own ? {
        connectedAs: kind === 'instagram' && own.igUsername ? `${own.pageName} · @${own.igUsername}` : own.pageName,
        ...(own.needsAttention ? { needsAttention: true } : {}),
        ...(kind === 'instagram' && !own.hasInstagram ? { noInstagram: true } : {}),
      } : {}),
    });
    // S7 — the chat page: offered where this host serves chat pages, connected while it is on.
    const b = parseBusinessId(businessId);
    const chatOn = b.ok && deps.chatIngest ? (await withTenantTx(deps.db, b.value, (tx) => chatPageKey(tx, b.value))) !== null : false;
    const tgOn = b.ok && deps.telegramBot ? (await withTenantTx(deps.db, b.value, (tx) => telegramCode(tx, b.value))) !== null : false;
    // 0215 — TikTok: offered where this host has the app (and the privacy page names TikTok); hers once connected.
    const tt = b.ok && tiktokReady() ? await withTenantTx(deps.db, b.value, (tx) => liveTikTokAccount(tx, b.value)).catch(() => null) : null;
    // Rule 201 — TikTok Shop, the same way: offered where this host has the app; hers once connected.
    const tts = b.ok && tiktokShopReady() ? await withTenantTx(deps.db, b.value, (tx) => liveTikTokShopAccount(tx, b.value)).catch(() => null) : null;
    return new Map<OutreachChannel, InboundLink>([
      ['tiktok_shop', {
        configured: tiktokShopReady() !== null, connected: tts !== null,
        ...(tiktokShopReady() ? { connectHref: '/app/connect/tiktok-shop/start' } : {}),
        ...(tts?.shopName ? { connectedAs: tts.shopName } : {}),
        ...(tts?.needsAttention ? { needsAttention: true } : {}),
      }],
      ['tiktok', {
        configured: tiktokReady() !== null, connected: tt !== null,
        ...(tiktokReady() ? { connectHref: '/app/connect/tiktok/start' } : {}),
        ...(tt?.username ? { connectedAs: `@${tt.username}` } : {}),
        ...(tt?.needsAttention ? { needsAttention: true } : {}),
      }],
      ['instagram', inboundLink('instagram', hostChannels(businessId).instagram !== null, linked.instagram)],
      ['messenger', inboundLink('messenger', hostChannels(businessId).messenger !== null, linked.messenger)],
      ['web_chat', { configured: deps.chatIngest !== undefined, connected: chatOn }],
      ['telegram', { configured: deps.telegramBot !== undefined, connected: tgOn }],
    ]);
  };

  // ── Nomi Phase E · My factory ──────────────────────────────────────────────
  // One calm page over the EXISTING profile / products / claims / channel read
  // models. Read-only by design: every change still happens on the surface that
  // owns it, so there is exactly one place that writes each thing.
  // Phase 4b (CC-11) — every channel this installation offers, as /app/channels states it.
  const businessOffer = async (businessId: string) => ({
    inbound: await inboundLinks(businessId),
    mailConnectable: Object.values(mailConnectable(deps.oauthClients ?? {}, deps.publicBaseUrl ?? null)).some(Boolean),
  });
  /**
   * The settings overhaul (rule 104) — Settings › Assistant › Promises and words: the certifications and the price
   * promises (My business's own view) and, as a section, the words to avoid (`forbiddenSection`; `kept` when adding
   * a word was refused).
   */
  const WORDS = `${BUSINESS_SCREEN_PATH.promises}#words`;
  const promisesBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> => {
    const [view, words, forms] = await Promise.all([
      loadFactory(deps.db, s.businessId, whatsappConfigured, await businessOffer(s.businessId), { rehearse: false }),
      loadForbidden(deps.db, s.businessId),
      // Jury fix D16 — returns and delivery are answered here; the answers are the owner's (rule 11), like How you sell.
      personOf(s).isOwner ? loadPromiseForms(deps.db, s.businessId) : Promise.resolve(null),
    ]);
    // Jury fix D7 — factory certifications are a factory's; "None of these" stands until one is on or it was said.
    const bidP = parseBusinessId(s.businessId);
    const reviewed = bidP.ok ? await withTenantTx(deps.db, bidP.value, (tx) => sql<{ r: boolean }>`
      select claims_reviewed_at is not null as r from onboarding_state where business_id = ${bidP.value}`.execute(tx)).then((x) => x.rows[0]?.r ?? false) : false;
    return renderBusinessScreen('promises', view, locale, flash, personOf(s), { wordsHtml: forbiddenSection(words, locale, kept),
      // B12 — the "stale order" days: a line and a door, for the owner.
      ...(forms || personOf(s).isOwner ? { promisesHtml: `${forms ? renderPromiseForms(forms, locale) : ''}${personOf(s).isOwner
        ? ordersDoor(locale, await loadOrderStaleDays(deps.db, s.businessId)) : ''}` } : {}),
      certs: { kind: (await loadBusinessKind(deps.db, s.businessId)).kind, reviewed } });
  };

  const productFrom = (req: FastifyRequest): string | undefined => {
    const from = ((req.body ?? {}) as Record<string, unknown>)['from'];
    return typeof from === 'string' ? productReturnHref(from) : undefined;
  };
  /**
   * Rule 104 — How you sell as the owner sees it: the questions, and (only where the workspace keeps export settings)
   * the payment and delivery terms and the sample policy as its sections, with the page's one Save.
   */
  const sellingBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> => {
    const v = await loadHub(deps.db, s.businessId);
    if (!v) return '';
    return renderHub(v, locale, flash, exportSettingsShown()
      ? sellingTermsSections(await loadTerms(deps.db, s.businessId), await loadSamples(deps.db, s.businessId), locale, personOf(s), kept) : '');
  };

  // ── M9.6 Employee Profile: personnel file over the existing trust data ────
  // Phase C: "who is she today?" composes her profile with EXISTING read
  // models — M14 knowledge (gaps + report), the operations snapshot (activity)
  // and the pilot feedback loop. No new query, no new storage.
  const herContext = async (businessId: string): Promise<HerContext> => {
    const [ops, snapshot, feedback] = await Promise.all([
      loadKnowledgeOps(deps.db, businessId, 'month'),
      loadOperationsSnapshot(deps.db, businessId, 'month', deps.provider, messagingEnabled),
      loadPilotFeedback(deps.db, businessId, 'month'),
    ]);
    return {
      taughtRecently: ops.report.factsAdded,
      corrected: ops.report.answersCorrected,
      handled: snapshot.activity.handled,
      draftsPrepared: snapshot.activity.draftsCreated,
      neededYou: feedback.conversationsNeedingYou,
      gaps: ops.gaps.slice(0, 5).map((g) => ({ question: g.question, count: g.count })),
    };
  };
  /**
   * G7 — new connections stopped by the operator (`connections_off`); KS6 —
   * or this workspace's first connection waits for the operator's approval
   * (0115). Both connect routes ask this one question; a failure to read it
   * reads as stopped. Null: nothing stands in the way.
   */
  const connectionRefusal = async (businessIdRaw: string): Promise<MessageKey | null> => {
    const b = parseBusinessId(businessIdRaw);
    if (!b.ok) return 'connect.flash.paused';
    const gate = await withTenantTx(deps.db, b.value, (tx) => connectionGate(tx, b.value)).catch(() => 'stopped' as const);
    return gate === 'stopped' ? 'connect.flash.paused' : gate === 'approval' ? 'connect.flash.approval'
      : gate === 'card' ? 'connect.flash.card' : null;
  };
  /** What Go live draws besides the factory's facts: the one list (D1) and the waits that are not the owner's (D3). */
  async function goLiveExtras(s: OwnerSession, bid: BusinessId, locale: Locale): Promise<GoLiveExtras> {
    const list = await loadGoLiveList(deps.db, bid);
    const progress = setupState() ?? await withTenantTx(deps.db, bid, (tx) => setupProgress(tx, bid));
    // Block 4.4 — the four milestones, each when it was first reached (src/db/setupMilestones.ts).
    const milestones = await withTenantTx(deps.db, bid, (tx) => loadSetupMilestones(tx, bid));
    const approval = await withTenantTx(deps.db, bid, (tx) => approvalState(tx, bid)).catch(() => null);
    return {
      listHtml: renderGoLiveList({ list, viewer: personOf(s), names: progress?.names ?? [],
        milestones: { milestones, now: new Date(), canManage: personOf(s).isOwner } }, locale, assistantName(locale))
        + deeper('/app/results', t(locale, 'runbook.during.title')),
      listComplete: list.next === null,
      // Rule 73 — the operator approves each workspace's first connection: waiting while it is needed and not decided.
      approvalWaiting: approval !== null && approval.needed && approval.ask?.decision !== 'approved',
      // Meta's review is the installation's; the page says it only to a workspace that sells on Instagram or Messenger.
      metaReviewing: deps.metaReview != null && deps.metaReview.state !== 'approved',
      metaNotAsked: deps.metaReview?.state === 'not_submitted',
      contact: deps.legalContact ?? null,
    };
  }
  /** Who the technical details are for: the owner of the installation's own workspace. */
  function technicalFor(s: OwnerSession): boolean {
    return s.businessId === deps.businessId && mayDo(personOf(s), 'messaging_activation');
  }
  async function technicalParts(s: OwnerSession) {
    // M17.1: which build is running — owner-authenticated only, never on /health.
    const deployment = readDeployment(process.env, new Date(), process.uptime());
    // M17.2: go-live preparation status. Reads shapes only — never a value, and
    // never contacts Meta, so opening this page can switch nothing on.
    const meta = checkMetaReadiness({
      values: {
        accessToken: process.env['META_WHATSAPP_ACCESS_TOKEN'],
        phoneNumberId: process.env['META_WHATSAPP_PHONE_NUMBER_ID'],
        businessAccountId: process.env['META_WHATSAPP_BUSINESS_ACCOUNT_ID'],
        appSecret: process.env['META_APP_SECRET'],
        verifyToken: process.env['WEBHOOK_VERIFY_TOKEN'],
        graphVersion: process.env['META_GRAPH_API_VERSION'] ?? 'v23.0',
      },
      provider: deps.provider,
      ...(await (async () => {
        // D7 — connected AND started: the page said "Live" on the strength of
        // the wire alone, while every send was refused for want of the decision.
        const ch = (await loadChannels(deps.db, s.businessId, whatsappConfigured)).whatsapp;
        return { channelStatus: ch.status, activated: ch.activated };
      })()),
    });
    // M20.5: invariant violations on this factory's REAL rows are an engine
    // defect, so they surface here — beside the build version — and nowhere the
    // owner is asked to act. The findings from the same run stay in My factory.
    const rehearsal = await loadFactoryRehearsal(deps.db, s.businessId);
    // M29 follow-up — price rules the old importer fabricated. Operator-only:
    // the owner cannot fix it and did not cause it. Zero on any factory
    // provisioned after M29, which is the point.
    const unauthored = await countUnauthoredPriceRules(deps.db, s.businessId);
    return { deployment, meta, rehearsal, templateState: deps.templateState ?? 'none', unauthoredPriceRules: unauthored };
  }

  /**
   * Rule 104 — Business profile as it is drawn: the profile and, as its last section, the kind, the country and the
   * website. `o` is a refused save: what was typed, and each refusal under its field.
   */
  const profileBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, o: {
    readonly setup?: boolean; readonly draft?: Parameters<typeof renderProfile>[3]; readonly errors?: Parameters<typeof renderProfile>[4];
    readonly ids?: Parameters<typeof renderProfile>[8]; readonly kind?: { readonly view: BusinessKindView; readonly kept: Kept | null };
  } = {}, part: ProfilePart = 'main'): Promise<string> => {
    const bid = parseBusinessId(s.businessId);
    const steps = o.setup && bid.ok ? sellerSteps(await loadGoLiveList(deps.db, bid.value)) : null;
    return renderProfile(await loadBusinessProfile(deps.db, s.businessId), locale, flash, o.draft ?? {}, o.errors ?? {}, null, null, personOf(s), o.ids ?? {},
      o.kind ?? { view: await loadBusinessKind(deps.db, s.businessId) }, part, steps);
  };
  const adsReady = (): { login: AdsLogin; fetchImpl: AdsFetch; key: Buffer } | null =>
    deps.adsLogin && deps.adsFetch && deps.publicBaseUrl && deps.credentialKey
      ? { login: deps.adsLogin, fetchImpl: deps.adsFetch, key: deps.credentialKey } : null;

  /** The Results card: nothing without the ads login; staff told it is the owner's; the owner sees the month. */
  const adSpendCard = async (s: OwnerSession, locale: Locale, askedMonth: unknown): Promise<string> => {
    const view = await adSpendView(s, askedMonth);
    return view ? renderAdSpendCard(locale, view) : '';
  };
  /** Rule 203 — Settings' ad account page: null where this installation does not read ad spend. */
  const adSpendSettings = async (s: OwnerSession, locale: Locale): Promise<string | null> => {
    const view = await adSpendView(s, undefined);
    return view ? renderAdSpendSettings(locale, view) : null;
  };
  async function adSpendView(s: OwnerSession, askedMonth: unknown): Promise<AdSpendView | null> {
    if (!adsReady()) return null;
    if (!mayDo(personOf(s), 'messaging_activation')) return { kind: 'staff' };
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return null;
    const now = new Date();
    const view: AdSpendView = await withTenantTx(deps.db, bid.value, async (tx) => {
      const c = await liveAdConnection(tx, bid.value);
      if (!c) return { kind: 'off' as const };
      const month = chosenMonth(askedMonth, dayIn(now, c.timezone));
      return {
        kind: 'on' as const, connection: c, workspaceZone: await zoneOf(tx, bid.value), now,
        months: await spendMonths(tx, bid.value, c.adAccountId), month,
        comparison: await monthComparison(tx, bid.value, c, month), lastRead: await lastAdRead(tx, bid.value, c.id),
        openRead: await openAdRead(tx, bid.value, c.id),
      };
    });
    return view;
  }
  const waReady = () => (deps.waLogin && deps.publicBaseUrl && deps.credentialKey && deps.waConnect) ? deps.waConnect : null;
  function tiktokReady(): TikTokConnectDeps | null {
    return deps.tiktokConnect?.app && deps.tiktokConnect.credentialKey && deps.publicBaseUrl ? deps.tiktokConnect : null;
  }
  function tiktokShopReady(): TikTokShopConnectDeps | null {
    return deps.tiktokShopConnect?.app && deps.tiktokShopConnect.credentialKey && deps.publicBaseUrl ? deps.tiktokShopConnect : null;
  }

  /**
   * C5 — prospecting. The key is hers (owner-only, on the `outreach` action: it
   * is how she reaches people who never wrote first); searching, adding someone
   * and looking up a company are anyone's, with the name recorded — each costs a
   * credit only where its button says so.
   */
  const prospectDeps = (): ProspectDeps => ({
    db: deps.db, now: () => new Date(),
    credentialKey: deps.credentialKey ?? null, sourceFor: deps.prospectSourceFor ?? null,
  });
  // 0230 — BEFORE IT GOES LIVE. A change to what the assistant knows is staged when the workspace has saved cases, the
  // day's allowance is not used and the write would succeed: the cases run against it (a job), and the owner keeps or
  // reverts on the check's page. Otherwise the route writes as it always did. Never staged: a change that would fail.
  const CHECKS = '/app/assistant/knowledge/checks';
  const checkFirst = async (s: OwnerSession, change: StagedChange, summary: string, words: readonly string[]): Promise<string | null> => {
    if (!deps.kickCaseCheck) return null;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return null;
    const by = personOf(s).id;
    const id = await withTenantTx(deps.db, bid.value, async (tx) => {
      if (!(await hasSavedCases(tx, bid.value))) return null;
      if (allowanceUsed(await allowanceOf(tx))) return null;
      if (!(await wouldApply(tx, bid.value, by, change))) return null;
      const { cases, touching } = await casesFor(tx, bid.value, words);
      if (cases.length === 0) return null;
      return startCheck(tx, bid.value, by, change.kind, change, summary, cases, touching);
    });
    if (id) await deps.kickCaseCheck(s.businessId, id);
    return id;
  };
  /** F26 — the product's own name, for a staged check's line when the form that moved the price did not draw it. */
  const productNameOf = async (s: OwnerSession, productId: string): Promise<string | null> => {
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !UUID.test(productId)) return null;
    return withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ name: string }>`
      select name from products where business_id = ${bid.value} and id = ${productId}::uuid`.execute(tx)).rows[0]?.name ?? null);
  };
  const productWordsOf = async (s: OwnerSession, productId: string): Promise<string[]> => {
    // Read before the route has checked the id: anything that is not one names no product (a cast would throw).
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !UUID.test(productId)) return [];
    return withTenantTx(deps.db, bid.value, async (tx) => {
      const r = (await sql<{ w: string | null }>`select name as w from products where business_id = ${bid.value} and id = ${productId}::uuid
        union all select name_zh from products where business_id = ${bid.value} and id = ${productId}::uuid
        union all select alias from product_aliases where product_id = ${productId}::uuid`.execute(tx)).rows;
      return touchWords(r.map((x) => x.w));
    });
  };

  return {
    CHECKS,
    UUID,
    WORDS,
    accountName,
    adSpendCard,
    adSpendSettings,
    adsReady,
    authed,
    bidOf,
    booksScopeOf,
    booksSetupOf,
    booksToday,
    botCheck,
    botWidget,
    businessOffer,
    callerOf,
    checkFirst,
    codeMail,
    codec,
    connectionRefusal,
    customerActionHref,
    customerQuery,
    customerTool,
    endedSessions,
    exportThrottle,
    facts,
    flashTo,
    forgotOnDoor,
    goLiveExtras,
    herContext,
    hostChannels,
    html,
    inboundLinks,
    keptFrom,
    kindAndCountryOf,
    legalFacts,
    liveness,
    localeOf,
    loginThrottle,
    mayNow,
    messagingEnabled,
    movedPage,
    noticeOnNextPage,
    onSiteHost,
    ownerOnly,
    ownerPage,
    ownerSendVerdict,
    ownerSendWindow,
    page,
    passwordVersionOf,
    personKindOf,
    personOf,
    productFrom,
    productNameOf,
    productWordsOf,
    profileBody,
    promisesBody,
    prospectDeps,
    qboReady,
    quiet,
    recoveryOn,
    seesTeamNow,
    sellingBody,
    sendInvoiceFrom,
    sentBack,
    sessionOf,
    setCookie,
    setLocaleCookie,
    sheetsReady,
    signInFailures,
    signupModeNow,
    signupThrottle,
    siteOf,
    splitRail,
    takeFlash,
    technicalFor,
    technicalParts,
    tiktokReady,
    tiktokShopReady,
    toldOfSignup,
    waReady,
    whatsappConfigured,
    writeCookie,
    xeroReady,
  };
}
export type WebKit = ReturnType<typeof buildWebKit>;

export function registerWebApp(app: FastifyInstance, deps: WebDeps): void {
  const kit = buildWebKit(app, deps);
  registerPublicRoutes(app, deps, kit);
  registerSignInRoutes(app, deps, kit);
  registerBillingRoutes(app, deps, kit);
  registerBooksRoutes(app, deps, kit);
  registerAccountRoutes(app, deps, kit);
  registerInboxRoutes(app, deps, kit);
  registerChannelsRoutes(app, deps, kit);
  registerProductsRoutes(app, deps, kit);
  registerAssistantRoutes(app, deps, kit);
  registerCustomersRoutes(app, deps, kit);
  registerSettingsRoutes(app, deps, kit);
  registerConnectRoutes(app, deps, kit);
  registerOutreachRoutes(app, deps, kit);
  registerKnowledgeRoutes(app, deps, kit);
  registerTeamRoutes(app, deps, kit);
  registerOperatorRoutes(app, deps, kit);
}
